import { selectKesslerSpriteFrame } from './kessler-sprite-atlas.js';

const SAWMILL_OBJECT_IDS = Object.freeze([
  'chapter1-sawmill-zone-trigger', 'chapter1-sawmill-main-workshop',
  'chapter1-sawmill-east-fence', 'chapter1-sawmill-west-fence',
  'chapter1-sawmill-bandsaw', 'chapter1-sawmill-resistance-traces',
  'chapter1-kessler-ludwig'
]);
const LOG_IDS = Object.freeze(['chapter1-sawmill-log-pile-west', 'chapter1-sawmill-log-pile-east']);
const isRectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Authored Story-only sawmill scene; actors stay in the shared environment renderer. */
export function createStorySawmillSystem({
  game, storyRuntime, width = 1280, ground = 590,
  getPlayerBox = () => ({ x: game.player?.x || 0, y: (game.player?.y || ground) - 70, w: game.player?.w || 42, h: 70 }),
  rectHit = isRectHit, setNotice = message => { game.notice = message; },
  playWoodSound = () => {}, playMechanismSound = () => {}, documentRef = globalThis.document,
  onStartKesslerScene = () => false
} = {}) {
  if (!game || !storyRuntime?.getCampaignSave || !storyRuntime?.debug?.dispatch) {
    throw new TypeError('StorySawmillSystem requires game state and StoryRuntime');
  }
  let zoneTrigger = null;
  let workshop = null;
  let eastFence = null;
  let westFence = null;
  let bandsaw = null;
  let resistanceTraces = null;
  let kessler = null;
  let sceneryCreated = false;
  let zoneHintShown = false;
  let npcHintShown = false;
  let turnTimer = 0;
  let gestureTimer = 0;
  let animationClock = 0;
  let ambientClock = 0;
  let ambientIndex = 0;
  let wasFarFromNpc = true;
  let autoStartRetry = 0;
  let autoSceneStarted = false;

  const campaign = () => storyRuntime.getCampaignSave() || {};
  const snapshot = () => storyRuntime.debug.getSnapshot?.() || campaign();
  const player = () => game.player || {};
  const playerCenter = () => (Number(player().x) || 0) + (Number(player().w) || 0) * .5;
  const sameGround = () => Math.max(0, Number(player().floorIndex) || 0) === 0 &&
    Math.abs((Number(player().y) || ground) - ground) <= 52;
  const npcDistance = () => kessler ? Math.abs(playerCenter() - (kessler.x + kessler.w * .5)) : Infinity;
  const nearKessler = () => !!kessler && !kessler.dead && sameGround() && npcDistance() <= 116;
  const sceneOwned = item => SAWMILL_OBJECT_IDS.includes(item?.id) || LOG_IDS.includes(item?.id);

  function updateHud(_state = snapshot(), showHint = false) {
    // The shared StoryMissionPanel owns the single primary objective label.
    if (game.mode !== 'story') return;
    if (showHint && kessler) setNotice('ЛЮДВИГ КЕССЛЕР · ПОДОЙДИТЕ ДЛЯ ВСТРЕЧИ', 2.4);
  }

  function removeScene() {
    game.obstacles = (game.obstacles || []).filter(item => !SAWMILL_OBJECT_IDS.includes(item?.id));
    game.covers = (game.covers || []).filter(item => !LOG_IDS.includes(item?.id));
    zoneTrigger = workshop = eastFence = westFence = bandsaw = resistanceTraces = kessler = null;
    sceneryCreated = false;
    zoneHintShown = false;
    npcHintShown = false;
    turnTimer = gestureTimer = animationClock = ambientClock = 0;
    wasFarFromNpc = true;
    autoStartRetry = 0;
    autoSceneStarted = false;
  }

  function addObstacle(data) {
    const existing = (game.obstacles || []).find(item => item.id === data.id);
    if (existing) return existing;
    game.obstacles.push(data);
    return data;
  }

  function createScenery() {
    if (sceneryCreated) return false;
    // Re-adopt a serialized scene before creating new instances.
    const existing = new Map((game.obstacles || []).filter(item => SAWMILL_OBJECT_IDS.includes(item?.id)).map(item => [item.id, item]));
    if (existing.size) {
      zoneTrigger = existing.get('chapter1-sawmill-zone-trigger') || null;
      workshop = existing.get('chapter1-sawmill-main-workshop') || null;
      eastFence = existing.get('chapter1-sawmill-east-fence') || null;
      westFence = existing.get('chapter1-sawmill-west-fence') || null;
      bandsaw = existing.get('chapter1-sawmill-bandsaw') || null;
      resistanceTraces = existing.get('chapter1-sawmill-resistance-traces') || null;
      kessler = existing.get('chapter1-kessler-ludwig') || null;
    }
    const startX = width + 210;
    zoneTrigger ||= addObstacle({
      id: 'chapter1-sawmill-zone-trigger', type: 'story_sawmill_trigger',
      x: startX, y: ground - 128, w: 58, h: 128, floorY: ground,
      storySawmill: true, decorative: true, keepInsideBuilding: true, dead: false
    });
    workshop ||= addObstacle({
      id: 'chapter1-sawmill-main-workshop', type: 'story_sawmill_workshop',
      x: startX + 120, y: ground - 448, w: 940, h: 448, worldY: true, floorY: ground,
      storySawmill: true, decorative: true, keepInsideBuilding: true, dead: false
    });
    // Upgrade geometry from checkpoint snapshots created before the larger
    // mill layout; preserve object identity so actor and renderer references
    // remain valid across load/restore.
    Object.assign(workshop, { x: startX + 120, y: ground - 448, w: 940, h: 448,
      worldY: true, floorY: ground, storySawmill: true, decorative: true,
      keepInsideBuilding: true, dead: false });
    westFence ||= addObstacle({
      id: 'chapter1-sawmill-west-fence', type: 'story_sawmill_fence',
      x: startX - 86, y: ground - 96, w: 206, h: 96, worldY: true,
      gateGap: true, storySawmill: true, decorative: true, keepInsideBuilding: true, dead: false
    });
    Object.assign(westFence, { x: startX - 86, y: ground - 96, w: 206, h: 96, worldY: true });
    eastFence ||= addObstacle({
      id: 'chapter1-sawmill-east-fence', type: 'story_sawmill_fence',
      x: startX + 1460, y: ground - 96, w: 220, h: 96, worldY: true,
      gateGap: false, storySawmill: true, decorative: true, keepInsideBuilding: true, dead: false
    });
    Object.assign(eastFence, { x: startX + 1460, y: ground - 96, w: 220, h: 96, worldY: true });
    bandsaw ||= addObstacle({
      id: 'chapter1-sawmill-bandsaw', type: 'story_sawmill_bandsaw',
      x: startX + 860, y: ground - 190, w: 210, h: 190, worldY: true,
      phase: .4, storySawmill: true, decorative: true, keepInsideBuilding: true, dead: false
    });
    Object.assign(bandsaw, { x: startX + 860, y: ground - 190, w: 210, h: 190, worldY: true });
    resistanceTraces ||= addObstacle({
      id: 'chapter1-sawmill-resistance-traces', type: 'story_sawmill_resistance_traces',
      x: startX + 1180, y: ground - 104, w: 210, h: 104, worldY: true,
      phase: .8, storySawmill: true, decorative: true, keepInsideBuilding: true, dead: false
    });
    Object.assign(resistanceTraces, { x: startX + 1180, y: ground - 104, w: 210, h: 104, worldY: true });
    const logs = new Set((game.covers || []).map(item => item.id));
    if (!logs.has('chapter1-sawmill-log-pile-west')) game.covers.push({
      id: 'chapter1-sawmill-log-pile-west', type: 'story_sawmill_logs',
      x: startX - 8, w: 170, h: 72, floorY: ground, decorative: true,
      storySawmill: true, blocksProjectiles: true
    });
    if (!logs.has('chapter1-sawmill-log-pile-east')) game.covers.push({
      id: 'chapter1-sawmill-log-pile-east', type: 'story_sawmill_logs',
      x: startX + 1240, w: 160, h: 62, floorY: ground, decorative: true,
      storySawmill: true, blocksProjectiles: true
    });
    const westLogs = game.covers.find(item => item.id === 'chapter1-sawmill-log-pile-west');
    const eastLogs = game.covers.find(item => item.id === 'chapter1-sawmill-log-pile-east');
    if (westLogs) Object.assign(westLogs, { x: startX - 8, w: 170, h: 72, floorY: ground });
    if (eastLogs) Object.assign(eastLogs, { x: startX + 1240, w: 160, h: 62, floorY: ground });
    sceneryCreated = true;
    if (campaign().sawmill?.kesslerSpawned || campaign().sawmill?.kesslerEncounterAvailable) createKessler();
    return true;
  }

  function createKessler({ dispatchObjective = true } = {}) {
    const saved = campaign().sawmill || {};
    if (!kessler || !(game.obstacles || []).includes(kessler)) {
      kessler = (game.obstacles || []).find(item => item.id === 'chapter1-kessler-ludwig') || null;
    }
    const bayX = (workshop?.x || (zoneTrigger?.x || width + 210) + 120) + (workshop?.w || 940) * .53;
    const safeSceneAnchor = { x: bayX, floorY: ground, floorIndex: 0 };
    if (!kessler) {
      // Fixed authored actor: floor anchor is shared with the environment sprite renderer.
      kessler = addObstacle({
        id: 'chapter1-kessler-ludwig', type: 'story_kessler_actor',
        // Place Kessler inside the workshop's open central loading bay, not
        // beyond the east wall. The bay is wide enough for the player and the
        // cinematic two-shot while preserving the visible hall silhouette.
        x: bayX,
        y: ground - 140, w: 62, h: 140,
        floorY: ground, floorAnchorY: ground, floorIndex: 0, pivotX: .5,
        worldY: true, storyNpcId: 'ludwig-kessler', visualMode: 'old-blood-reference-guided',
        animationState: 'idle', animationTime: 0, lookAtPlayer: false,
        safeSceneAnchor,
        storySawmill: true, decorative: true, keepInsideBuilding: true, dead: false
      });
    } else {
      // Older checkpoints serialized Kessler just outside the original small
      // shed. Re-anchor the same actor into the enlarged open loading bay so
      // the cutscene's two-shot can find a safe, unobstructed staging point.
      Object.assign(kessler, {
        x: bayX, y: ground - 140, w: 62, h: 140,
        floorY: ground, floorAnchorY: ground, floorIndex: 0,
        safeSceneAnchor, storySawmill: true, decorative: true, keepInsideBuilding: true
      });
    }
    if (dispatchObjective && !saved.kesslerSpawned) {
      storyRuntime.debug.dispatch('sawmill-npc-spawned', {
        actorId: 'ludwig-kessler', authoredSpawn: true, source: 'sawmill-workshop-bay',
        floorIndex: kessler.floorIndex, floorAnchorY: kessler.floorAnchorY
      });
    }
    return kessler;
  }

  function confirmZone() {
    if (!zoneTrigger || snapshot().sawmill?.approachReached) return false;
    const box = getPlayerBox();
    if (!sameGround() || !rectHit(box, { x: zoneTrigger.x, y: zoneTrigger.y, w: zoneTrigger.w, h: zoneTrigger.h })) return false;
    const accepted = storyRuntime.debug.dispatch('sawmill-zone-reached', {
      physical: true, source: 'sawmill-yard-entry', distance: game.distance,
      floorIndex: 0, playerY: player().y
    });
    if (!accepted) return false;
    zoneTrigger.dead = true;
    createKessler();
    storyRuntime.debug.activateCheckpoint('sawmill-arrival', { distance: game.distance, floorIndex: 0, playerY: player().y ?? ground });
    updateHud(snapshot());
    setNotice('ЛЕСОПИЛКА · ВПЕРЕДИ ВИДЕН ЧЕЛОВЕК · ПРОВЕРЬТЕ ЕГО ЛИЧНОСТЬ', 4.5);
    return true;
  }

  function updateKessler(dt) {
    if (!kessler || kessler.dead) return;
    const d = npcDistance();
    kessler.lookAtPlayer = d < 380;
    if (gestureTimer > 0) {
      gestureTimer = Math.max(0, gestureTimer - dt);
      kessler.animationState = gestureTimer > .25 ? 'gesturing' : 'talking';
    } else if (turnTimer > 0) {
      turnTimer = Math.max(0, turnTimer - dt);
      kessler.animationState = 'turning';
    } else if (d < 360) {
      kessler.animationState = 'alert';
    } else {
      kessler.animationState = 'idle';
    }
    kessler.animationTime = animationClock;
    if (d < 380 && wasFarFromNpc) { turnTimer = .55; wasFarFromNpc = false; }
    if (d > 440) wasFarFromNpc = true;
    kessler.facing = playerCenter() < kessler.x + kessler.w * .5 ? -1 : 1;
    if (d < 190 && !npcHintShown && !snapshot().sawmill?.kesslerEncounterAvailable) {
      npcHintShown = true;
      updateHud(snapshot(), true);
    } else if (d > 240) npcHintShown = false;
  }

  function tryAutoStartKesslerScene(dt = 0) {
    if (autoSceneStarted || game.mode !== 'story' || snapshot().phase !== 'sawmillApproach' || !nearKessler()) return false;
    autoStartRetry = Math.max(0, autoStartRetry - Math.max(0, dt));
    const state = snapshot();
    if (state.sawmill?.kesslerEncounterAvailable !== true) {
      if (autoStartRetry > 0) return false;
      const accepted = storyRuntime.debug.dispatch('kessler-encounter-available', {
        physical: true, npcPresent: true, actorId: 'ludwig-kessler',
        source: 'automatic-proximity', distance: npcDistance(), floorIndex: 0
      });
      if (accepted) {
        gestureTimer = .75;
        kessler.animationState = 'gesturing';
        updateHud(snapshot());
      }
      autoStartRetry = accepted ? .2 : .65;
    }
    if (snapshot().sawmill?.kesslerEncounterAvailable !== true) return false;
    if (onStartKesslerScene()) {
      autoSceneStarted = true;
      gestureTimer = 0;
      return true;
    }
    // Actor staging can be delayed by a nearby obstacle. Retry while the
    // player remains in the interaction radius rather than forcing an E key.
    autoStartRetry = .45;
    return false;
  }

  function updateAmbient(dt) {
    if (!sceneryCreated || !workshop) return;
    const sourceX = workshop.x + workshop.w * .6;
    const distance = Math.abs(sourceX - playerCenter());
    const gain = Math.max(0, 1 - distance / 1250);
    if (gain <= .025) { ambientClock = 0; return; }
    ambientClock += dt;
    if (ambientClock >= 6.2) {
      ambientClock = 0;
      if (ambientIndex++ % 2 === 0) playWoodSound(gain * .52);
      else playMechanismSound(gain * .42);
    }
  }

  function handleInteract() {
    if (game.mode !== 'story' || snapshot().phase !== 'sawmillApproach' || !nearKessler()) return false;
    const ready = snapshot().sawmill?.kesslerEncounterAvailable === true;
    if (ready) {
      const started = onStartKesslerScene();
      if (!started) setNotice('КЕССЛЕР ГОТОВ К ВСТРЕЧЕ · ПРОВЕРЬТЕ ПОЛОЖЕНИЕ И ДОСТУПНОСТЬ СЦЕНЫ', 3.2);
      return true;
    }
    const accepted = storyRuntime.debug.dispatch('kessler-encounter-available', {
      physical: true, npcPresent: true, actorId: 'ludwig-kessler',
      source: 'player-interaction', distance: npcDistance(), floorIndex: 0
    });
    if (accepted) {
      gestureTimer = 1.25;
      kessler.animationState = 'gesturing';
      updateHud(snapshot());
      // The physical interaction is the encounter trigger: do not require a
      // second key press or an unrelated HUD state refresh to start the scene.
      if (!onStartKesslerScene()) setNotice('КОНТАКТ УСТАНОВЛЕН · НАЖМИТЕ E ЕЩЁ РАЗ ДЛЯ ПРОДОЛЖЕНИЯ', 3.2);
    }
    return true;
  }

  function debugSpawn({ includeKessler = false } = {}) {
    if (game.mode !== 'story') throw new Error('Sawmill debug spawn is Story Mode only');
    createScenery();
    if (includeKessler) createKessler({ dispatchObjective: false });
    return Object.freeze({ workshop, zoneTrigger, eastFence, westFence, bandsaw, resistanceTraces, kessler });
  }

  function update(dt = 0) {
    if (game.mode !== 'story') {
      if (sceneryCreated || zoneTrigger || kessler) removeScene();
      return;
    }
    const state = snapshot();
    const saved = campaign();
    if (!state.escape?.riverCrossed || !saved.encounterFlags?.includes('sawmill-approach')) return;
    if (!sceneryCreated) createScenery();
    animationClock += Math.max(0, dt);
    confirmZone();
    updateKessler(dt);
    tryAutoStartKesslerScene(dt);
    updateAmbient(dt);
    updateHud(snapshot());
  }

  function adoptRestoredWorld() {
    sceneryCreated = false;
    zoneTrigger = workshop = eastFence = westFence = bandsaw = resistanceTraces = kessler = null;
    const save = campaign();
    if (game.mode !== 'story' || !save.escape?.riverCrossed || !save.encounterFlags?.includes('sawmill-approach')) return false;
    createScenery();
    if (save.sawmill?.kesslerSpawned || save.sawmill?.kesslerEncounterAvailable) createKessler();
    return true;
  }

  function getSnapshot() {
    return Object.freeze({
      sceneryCreated,
      objectCount: (game.obstacles || []).filter(sceneOwned).length + (game.covers || []).filter(sceneOwned).length,
      kesslerSpawned: !!kessler && !kessler.dead,
      kesslerNearby: nearKessler(),
      animationClock: Number(animationClock.toFixed(2))
    });
  }

  return Object.freeze({ update, handleInteract, debugSpawn, adoptRestoredWorld, removeScene, getSnapshot, tryAutoStartKesslerScene,
    getKessler: () => kessler,
    selectFrame: (actor = kessler) => selectKesslerSpriteFrame(actor || {}, animationClock),
    isNearKessler: nearKessler,
    dispose: removeScene });
}
