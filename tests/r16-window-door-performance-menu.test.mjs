import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnemySpatialIndex } from '../js/modules/enemies/enemy-spatial-index.js';
import { resolveEnemySeparation } from '../js/modules/enemies/enemy-separation.js';
import { BLAZKOWICZ_ARMED_SPRITE_LAYOUT, selectBlazkowiczArmedSpriteFrame, createPlayerSpriteAtlas } from '../js/modules/player/player-sprite-atlas.js';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createExteriorWindowObjects } from '../js/modules/world/exterior-window-system.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createWorldCollisionSystem } from '../js/modules/world/world-collision.js';

const GROUND = 590;
const quiet = () => {};

test('enemy spatial broad phase returns only nearby same-floor candidates and tracks movement', () => {
  const localA = { x: 110, y: GROUND, floorY: GROUND, w: 42, h: 82 };
  const localB = { x: 160, y: GROUND, floorY: GROUND, w: 42, h: 82 };
  const remote = { x: 1200, y: GROUND, floorY: GROUND, w: 42, h: 82 };
  const upper = { x: 130, y: 400, floorY: 400, w: 42, h: 82 };
  const index = createEnemySpatialIndex([localA, remote, upper, localB], { ground: GROUND, cellSize: 64 });
  assert.deepEqual(index.queryAabb({ left: 100, right: 220 }, { floorY: GROUND, floorTolerance: 32 }),
    [localA, localB], 'nearby actors retain deterministic insertion order and unrelated floors are excluded');
  localB.x = 900;
  index.update(localB);
  assert.deepEqual(index.queryAabb({ left: 100, right: 220 }, { floorY: GROUND, floorTolerance: 32 }),
    [localA], 'moved enemies are removed from stale cells');
  localB.dead = true;
  index.update(localB);
  assert.ok(!index.queryAabb({ left: 880, right: 980 }, { floorY: GROUND }).includes(localB),
    'dead actors do not remain in the broad phase');
});

test('armed player atlas supplies one body model and the same hand-ready pose for every locomotion state', () => {
  assert.deepEqual([BLAZKOWICZ_ARMED_SPRITE_LAYOUT.columns, BLAZKOWICZ_ARMED_SPRITE_LAYOUT.rows,
    BLAZKOWICZ_ARMED_SPRITE_LAYOUT.frameWidth, BLAZKOWICZ_ARMED_SPRITE_LAYOUT.frameHeight], [6,7,128,112]);
  const idle = selectBlazkowiczArmedSpriteFrame({ player: {}, worldSpeed: 0 });
  const walk = selectBlazkowiczArmedSpriteFrame({ player: { spriteWalkPhase: 1 }, worldSpeed: 8 });
  const run = selectBlazkowiczArmedSpriteFrame({ player: { spriteRunActive: true, spriteRunPhase: 2 }, worldSpeed: 15 });
  const crouch = selectBlazkowiczArmedSpriteFrame({ player: { crouch: true }, worldSpeed: 0, gameClock: 10 });
  assert.deepEqual([idle.sw,idle.sh,walk.sw,walk.sh,run.sw,run.sh,crouch.sw,crouch.sh],
    [128,112,128,112,128,112,128,112]);
  assert.equal(crouch.atlasFrame, 18, 'stationary crouch holds its one static low-ready image in the single atlas');
});

test('enemy separation broad phase does not issue collision probes for distant combatants', () => {
  const enemies = Array.from({length: 500}, (_, index) => ({
    type: 0, x: index * 260, y: GROUND, floorY: GROUND, w: 42, h: 82, buildingId: null
  }));
  let probes = 0;
  const corrections = resolveEnemySeparation(enemies, { ground: GROUND,
    isWorldBlocked: () => { probes += 1; return false; }, maxIterations: 2 });
  assert.equal(corrections, 0);
  assert.equal(probes, 0, 'distant enemies are pruned before any world-collision query');
});

test('the player sprite loader defaults to the full-body armed atlas rather than an alternate arm overlay', () => {
  const image = { src: '', onload: null, onerror: null };
  const atlas = createPlayerSpriteAtlas({ documentRef: { createElement: tag => tag === 'img' ? image : null } });
  assert.match(image.src, /blazkowicz-full-atlas\.png(?:\?v=\d+\.\d+\.\d+)?$/);
  assert.equal(atlas.failed, false);
});

test('a broken exterior window remains traversable on the zero-scroll contact frame', () => {
  const building = createBuildingBlueprint('zero-scroll-pane', 0, 0, GROUND, () => .99);
  const pane = createExteriorWindowObjects(building).find(item => item.wallSide === 'right' && item.floorIndex === 1);
  assert.ok(pane);
  pane.dead = true;
  const floorY = building.floorYs[1];
  const player = { x: 210, y: floorY, w: 42, h: 86, floorIndex: 1, facing: 1,
    onGround: true, vy: 0, crouch: false, climbTargetY: null, climbBuildingId: null,
    stairBuildingId: null, verticalPlatformId: null, bypassRouteId: null };
  // Place the pane opening exactly over the body, while the previous frame has
  // already stopped world scroll at the masonry edge.
  building.x = player.x + player.w * .5 - pane.passageLocalX - pane.passageWidth * .5;
  pane.x = building.x + pane.localX;
  const game = { player, buildings: [building], obstacles: [pane], covers: [], worldSpeed: 0,
    worldOffset: 0, distance: 0, score: 0, notice: '' };
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (ground, floor) => building.floorYs[floor] ?? ground,
    updateStairTraversal: quiet });
  const frame = { dt: 1 / 60, scroll: 0, previousPlayerY: player.y };
  update.update(frame);
  assert.equal(frame.scroll, 0, 'the contact frame does not invent world movement');
  assert.equal(player.lastWindowTraversal?.side, 'right', 'the broken aperture is registered from body overlap');
  assert.equal(player.windowExitTransit?.buildingId, building.id, 'the player enters the exit transit instead of remaining pinned');
  assert.equal(player.windowExitTransit?.floorIndex, 1);
  assert.equal(player.onGround, false);
});

test('an open exterior doorway clears a player body touching the facade jamb', () => {
  const building = createBuildingBlueprint('open-door-jamb', 0, 0, GROUND, () => .99);
  const door = building.doors.find(item => item.outer && item.x < building.w * .5);
  assert.ok(door);
  door.open = true;
  const player = { x: 210, y: GROUND, w: 42, h: 86, floorIndex: 0, facing: 1,
    onGround: true, crouch: false, climbTargetY: null, climbBuildingId: null,
    stairBuildingId: null, verticalPlatformId: null, bypassRouteId: null };
  // Outer wall centre is aligned with the player's centre. Door centre is 52px
  // inside the wall, so only a swept body/jamb allowance makes this passable.
  building.x = player.x + player.w * .5 - (building.geometry.outerWall || 28) * .5;
  const game = { player, buildings: [building], obstacles: [], covers: [], worldSpeed: 0,
    worldOffset: 0, distance: 0, score: 0, notice: '' };
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox: () => ({ x: player.x, y: player.y - player.h, w: player.w, h: player.h }),
    getBuildingFloorY: (ground, floor) => building.floorYs[floor] ?? ground,
    updateStairTraversal: quiet });
  const frame = { dt: 1 / 60, scroll: 10, previousPlayerY: player.y };
  update.update(frame);
  assert.equal(frame.scroll, 10, 'open door jamb contact must not cancel forward world scroll');
  assert.equal(game.notice, '', 'the door is not reported as closed or as a solid wall');
});

test('open exterior doors also clear the world-collision facade query', () => {
  const building = createBuildingBlueprint('door-ray-clearance', 100, 0, GROUND, () => .99);
  const door = building.doors.find(item => item.outer && item.x < building.w * .5);
  door.open = true;
  const game = { buildings: [building], obstacles: [], covers: [] };
  const collision = createWorldCollisionSystem({ game, ground: GROUND, pointBlockedByCover: () => false });
  const x = building.x + building.geometry.outerWall * .5;
  const y = GROUND - 44;
  assert.equal(collision.pointBlockedByBuildingGeometry(x, y, 21, 42), false,
    'the collision body has the jamb allowance that the rendered open door needs');
});

test('PC main menu is a dedicated fullscreen entry with separate Story and Endless actions', async () => {
  const { readFile } = await import('node:fs/promises');
  const menu = await readFile(new URL('../js/modules/ui/menu-controller.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(menu, /classList\.toggle\('pcMenuOverlay', kind === 'start'\)/);
  assert.match(menu, /panel\.className = kind === 'start' \? 'pcMainMenu'/);
  assert.match(menu, /continueStoryBtn/);
  assert.match(menu, /newCampaignBtn/);
  assert.match(menu, /startBtn/);
  assert.match(menu, /recordsBtn/);
  assert.match(menu, /introReplayBtn/);
  assert.match(menu, /assets\/ui\/escape-from-castle-wolfenstein-logo\.svg\?v=4\.56\.0/);
  assert.match(menu, /getGameLifecycle\(\)\?\.toMenu\?\.\(\)/);
  assert.match(menu, /recordsBtn[\s\S]*?showOverlay\('records'\)/);
  assert.match(menu, /Мёртвая голова готовит запуск ракеты V2/);
  assert.doesNotMatch(menu, /остановил ритуал Генриха I/);
  assert.match(html, /id=\"recordsBtn\"/);
  assert.match(html, /id=\"storyMissionToggle\"/);
  assert.match(css, /\.pcMenuOverlay/);
  assert.match(css, /\.pcMainMenu/);
});
