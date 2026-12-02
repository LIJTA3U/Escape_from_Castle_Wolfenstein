import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createBuildingBlueprint } from '../js/modules/world/building-generation.js';
import { createBuildingUpdateSystem } from '../js/modules/world/building-update-system.js';
import { createBuildingLootSystem } from '../js/modules/world/building-loot.js';

const GROUND = 590;
const quiet = () => {};

function makeEntryScenario(type) {
  const building = createBuildingBlueprint(`r7-entry-${type}`, 300, type, GROUND, () => .99);
  const player = { x: 140, y: GROUND, w: 42, h: 86, crouch: false, floorIndex: 0,
    onGround: true, vy: 0, climbTargetY: null, climbBuildingId: null,
    verticalPlatformId: null, stairBuildingId: null, bypassRouteId: null };
  const game = { player, buildings: [building], obstacles: [], worldSpeed: 6, worldOffset: 0,
    distance: 0, score: 0, notice: '', covers: [], visualFx: [], pickups: [], enemies: [], bullets: [] };
  const update = createBuildingUpdateSystem({ game, ground: GROUND, width: 1280,
    playerBox: () => ({ x: player.x, y: player.y - (player.crouch ? 44 : player.h),
      w: player.w, h: player.crouch ? 44 : player.h }),
    getBuildingFloorY: (ground, floor) => building.floorYs[floor] ?? ground,
    updateStairTraversal: quiet });
  const loot = createBuildingLootSystem({ game, ground: GROUND, random: () => .5, sfxDoor: quiet });
  return { building, player, game, update, loot };
}

test('closed exterior door can be opened after the facade stops scroll, then the player enters the building', () => {
  for (const type of [0, 3, 6, 7, 8]) {
    const { building, player, game, update, loot } = makeEntryScenario(type);
    let stopped = false;
    for (let frameIndex = 0; frameIndex < 80; frameIndex += 1) {
      const frame = { dt: .016, scroll: 6, previousPlayerY: player.y };
      update.update(frame);
      if (frame.scroll === 0) { stopped = true; break; }
    }
    assert.ok(stopped, `archetype ${type}: the closed facade should stop world scroll`);
    assert.match(game.notice, /ДВЕРЬ ЗАКРЫТА/);
    const entryDoor = building.doors.find(door => door.outer && door.floor === player.floorIndex && door.x < building.w * .5);
    assert.ok(entryDoor && !entryDoor.open, `archetype ${type}: left exterior entry door exists and starts closed`);

    // A nearby chest must not steal E from the actual exterior entry door.
    building.chests = [{ id: `decoy-${type}`, x: entryDoor.x + 18, floor: 0, opened: false }];
    assert.equal(loot.interactDoor(), true, `archetype ${type}: E opens the entrance`);
    assert.equal(entryDoor.open, true, `archetype ${type}: the correct facade door opens`);
    assert.equal(building.chests[0].opened, false, `archetype ${type}: nearby chest is not opened instead`);

    let entered = false;
    for (let frameIndex = 0; frameIndex < 24; frameIndex += 1) {
      const frame = { dt: .016, scroll: 6, previousPlayerY: player.y };
      update.update(frame);
      assert.equal(frame.scroll, 6, `archetype ${type}: an open entry must release the scroll lock`);
      if (building.x < player.x + player.w && building.x + building.w > player.x) entered = true;
    }
    assert.ok(entered, `archetype ${type}: player reaches the interior footprint`);
  }
});

test('ordinary Wehrmacht appearance uses the original walk sway, hand anchors and face; SS variants remain isolated', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /const classicSway=Math\.sin\(\(e\.runPhase\|\|0\)\*1\.7\)\*1\.8\*gait/);
  assert.match(source, /const step=ss\?Math\.sin[\s\S]*?:Math\.sin\(\(e\.runPhase\|\|0\)\*3\.2\)\*6\*gait/);
  assert.match(source, /ctx\.arc\(x\+18,y-61,5,0,Math\.PI\*2\);ctx\.arc\(x\+48,y-65,5,0,Math\.PI\*2\)/);
  assert.match(source, /if\(!ss\)\{[\s\S]*?ctx\.fillStyle='#4b342d'/);
  assert.match(source, /const combatLean=ss&&/);
});

test('SS cap brim stays above the eyes and face is clean-shaven with compact Wolf3D facial proportions', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-humanoids.js', import.meta.url), 'utf8');
  assert.match(source, /Clean-shaven, square-jawed service-soldier face with compact Wolf3D proportions/);
  assert.match(source, /ctx\.ellipse\(x\+38,y-138,23,3\.2/);
  assert.match(source, /ctx\.fillRect\(x\+29,y-128,6,3\)/);
  assert.match(source, /ctx\.fillRect\(x\+32,y-128,2,3\)/);
  assert.doesNotMatch(source, /short jaw stubble|sideburn marks|facial hair/);
});

test('Grenadier has added armour plates on both shoulders without adding a launcher hand', async () => {
  const source = await readFile(new URL('../js/modules/enemies/rendering/enemy-renderer-mutants.js', import.meta.url), 'utf8');
  assert.match(source, /Asymmetric shoulder pauldrons break up the bare pink upper-arm silhouette/);
  assert.match(source, /ctx\.moveTo\(x\+9,y-84\);ctx\.lineTo\(x\+20,y-91\)/);
  assert.match(source, /Layered shoulder and forearm plates follow the launcher-side arm/);
  assert.match(source, /Raised shoulder-rim seams and fasteners/);
  assert.match(source, /\[61,-76\],\[68,-73\],\[71,-68\]/);
  const launcherStart = source.indexOf('The launcher arm terminates in the integrated cannon receiver');
  const launcherEnd = source.indexOf('Massive, broad mutant pelvis', launcherStart);
  const launcher = source.slice(launcherStart, launcherEnd);
  assert.doesNotMatch(launcher, /Mechanical gripping hand|roundRect\(x\+73,y-39/);
});

test('three domain graphs are independent modules and are exposed separately by the composition root', async () => {
  const root = await readFile(new URL('../js/modules/core/game-system-graph.js', import.meta.url), 'utf8');
  assert.match(root, /createWorldSystemGraph/);
  assert.match(root, /createCombatSystemGraph/);
  assert.match(root, /createAISystemGraph/);
  assert.match(root, /graphs: Object\.freeze\(\{ world: worldGraph, combat: combatGraph, ai: aiGraph \}\)/);
  const graphSources = {};
  for (const [file, path] of [['world-system-graph.js','world/world-system-graph.js'], ['combat-system-graph.js','combat/combat-system-graph.js'], ['ai-system-graph.js','enemies/ai-system-graph.js']]) {
    graphSources[file] = await readFile(new URL(`../js/modules/${path}`, import.meta.url), 'utf8');
    assert.match(graphSources[file], /export function create(?:World|Combat|AI)SystemGraph/);
    assert.doesNotMatch(graphSources[file], /from ['\"]\.\/(?:world|combat|ai)-system-graph\.js['\"]/,
      `${file} must not import a peer graph; cross-domain services are injected`);
  }
  assert.match(graphSources['combat-system-graph.js'], /worldGraph/,
    'combat consumes world services via explicit dependency injection');
  assert.match(graphSources['ai-system-graph.js'], /isWorldBlocked|segmentBlockedByClosedDoor/,
    'AI consumes world visibility/navigation services via callbacks');
  assert.doesNotMatch(root, /const (?:enemyUpdateSystem|playerProjectileSystem|buildingUpdateSystem) =/,
    'the composition root must not construct domain systems itself');
});
