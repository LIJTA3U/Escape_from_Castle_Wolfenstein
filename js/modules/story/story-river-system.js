
const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));
const BRIDGE_LOWER_SECONDS = 6.2;
// World distance uses 0.075 campaign metres per world pixel. The rebuilt
// span is 1,250 m (2.5x the previous 500 m bridge), plus long shore ramps.
const BRIDGE_MIN_LENGTH_METRES = 1250;
const BRIDGE_DECK_ELEVATION = 160;
const BRIDGE_RAMP_LENGTH = 420;
export const STORY_RIVER_BRIDGE_WATER_OFFSET = 24;
const BRIDGE_WATER_OFFSET = STORY_RIVER_BRIDGE_WATER_OFFSET;
const BRIDGE_WATER_DEPTH = 320;
const WORLD_DISTANCE_PER_PIXEL = .075;
const bridgeWorldLength = () => Math.ceil(BRIDGE_MIN_LENGTH_METRES / WORLD_DISTANCE_PER_PIXEL);

/** Authored river set-piece using shared world obstacles, platform traversal and CampaignSave. */
export function createStoryRiverSystem({
  game,
  storyRuntime,
  width = 1280,
  ground = 590,
  getPlayerBox = () => ({ x: game.player?.x || 0, y: (game.player?.y || ground) - 70, w: game.player?.w || 42, h: 70 }),
  rectHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
  tone = () => {},
  playWaterSound = () => {},
  playWindSound = () => {},
  playChainSound = () => {},
  setNotice = message => { game.notice = message; },
  documentRef = globalThis.document
} = {}) {
  if (!game || !storyRuntime?.debug?.getSnapshot || !storyRuntime.debug.dispatch) {
    throw new TypeError('StoryRiverSystem requires game state and StoryRuntime');
  }

  let approachTrigger = null;
  let water = null;
  let riverGap = null;
  let bridgePanel = null;
  let bridgeDeck = null;
  let alternateDeck = null;
  let spawned = false;
  let lowering = false;
  let motorDisabledHandled = false;
  let crossingStarted = false;
  let crossingRoute = null;
  let soundClock = 0;
  let ambientSoundClock = 0;
  let lastPanelHint = false;

  const campaign = () => storyRuntime.getCampaignSave?.() || {};
  const snapshot = () => storyRuntime.debug.getSnapshot();
  const player = () => game.player || {};
  const playerCenter = () => (Number(player().x) || 0) + (Number(player().w) || 0) * .5;
  const floorIndex = () => Math.max(0, Number(player().floorIndex) || 0);
  const sameGround = () => floorIndex() === 0 && Math.abs((Number(player().y) || ground) - ground) <= 52;
  const playerBox = () => getPlayerBox();
  const nearPanel = () => !!bridgePanel && !bridgePanel.dead && sameGround() &&
    Math.abs(playerCenter() - (bridgePanel.x + bridgePanel.w * .5)) <= 116;

  function updateHud(_state = snapshot(), showHint = false) {
    // The shared StoryMissionPanel is the only writer of objective text.
    if (showHint && bridgePanel) setNotice('ПАНЕЛЬ ПОДЪЁМНОГО МОСТА · E — ЗАПУСТИТЬ МЕХАНИЗМ', 1.8);
  }

  function removeAuthoredObjects() {
    const owned = new Set([approachTrigger, water, riverGap, bridgePanel, bridgeDeck, alternateDeck].filter(Boolean));
    if (owned.size) game.obstacles = (game.obstacles || []).filter(obstacle => !owned.has(obstacle));
    approachTrigger = water = riverGap = bridgePanel = bridgeDeck = alternateDeck = null;
    spawned = false;
    lowering = false;
    motorDisabledHandled = false;
    crossingStarted = false;
    crossingRoute = null;
    soundClock = 0;
    ambientSoundClock = 0;
  }

  function createApproachTrigger() {
    if (approachTrigger || snapshot().escape?.riverApproachReached) return false;
    approachTrigger = {
      id: 'chapter1-river-approach-trigger', type: 'story_river_approach_trigger',
      x: width + 210, y: ground - 126, w: 54, h: 126, floorY: ground,
      storyRiver: true, decorative: true, keepInsideBuilding: true, dead: false
    };
    game.obstacles.push(approachTrigger);
    return true;
  }

  function createRiver() {
    if (spawned) return false;
    const existing = new Map((game.obstacles || []).filter(item => typeof item?.id === 'string').map(item => [item.id, item]));
    const savedGap = existing.get('chapter1-river-gap');
    const savedWater = existing.get('chapter1-river-water');
    const savedPanel = existing.get('chapter1-bridge-control-panel');
    const savedBridge = existing.get('chapter1-bridge-deck');
    const savedAlternate = existing.get('chapter1-river-maintenance-bypass');
    if (savedGap && savedWater && savedPanel && savedBridge && savedAlternate) {
      riverGap = savedGap; water = savedWater; bridgePanel = savedPanel; bridgeDeck = savedBridge; alternateDeck = savedAlternate;
      // Upgrade older v1 snapshots in place: the former 850 px span put the far
      // bank outside the viewport, and its collision top did not match the deck.
      const restoredGapWidth = bridgeWorldLength();
      const restoredGapX = Number.isFinite(riverGap.x) ? riverGap.x : width + 250;
      riverGap.w = restoredGapWidth;
      riverGap.y = ground - 18;
      riverGap.h = 330;
      water.x = restoredGapX;
      water.y = ground + BRIDGE_WATER_OFFSET;
      water.h = BRIDGE_WATER_DEPTH;
      water.w = restoredGapWidth;
      bridgePanel.x = restoredGapX - 190;
      bridgePanel.y = ground - 112;
      bridgeDeck.x = restoredGapX - BRIDGE_RAMP_LENGTH;
      bridgeDeck.y = ground - BRIDGE_DECK_ELEVATION;
      bridgeDeck.w = restoredGapWidth + BRIDGE_RAMP_LENGTH * 2;
      bridgeDeck.h = 420;
      bridgeDeck.transitionRampLength = BRIDGE_RAMP_LENGTH;
      bridgeDeck.structureHeight = 168;
      alternateDeck.x = restoredGapX - BRIDGE_RAMP_LENGTH;
      alternateDeck.y = ground - BRIDGE_DECK_ELEVATION;
      alternateDeck.w = restoredGapWidth + BRIDGE_RAMP_LENGTH * 2;
      alternateDeck.h = 160;
      alternateDeck.transitionRampLength = BRIDGE_RAMP_LENGTH;
      const restoredProgress = clamp01(campaign().bridgeProgress ?? campaign().bridge?.deckProgress);
      bridgeDeck.bridgeProgress = restoredProgress;
      bridgeDeck.platformY = ground - BRIDGE_DECK_ELEVATION - (1 - restoredProgress) * 140;
      bridgeDeck.active = restoredProgress >= 1 && campaign().bridge?.deckLowered === true;
      alternateDeck.platformY = ground - BRIDGE_DECK_ELEVATION;
      alternateDeck.active = campaign().bridge?.motorAvailable === false;
      game.storyRiverState = { gapId: riverGap.id, bridgeDeckId: bridgeDeck.id, alternateDeckId: alternateDeck.id,
        bridgeProgress: restoredProgress, crossingAccess: bridgeDeck.active || alternateDeck.active, motorAvailable: campaign().bridge?.motorAvailable !== false };
      spawned = true;
      lowering = !!campaign().bridge?.mechanismActivated && restoredProgress < 1 && campaign().bridge?.motorAvailable !== false;
      return true;
    }
    // Remove partial/older set-piece fragments before rebuilding a coherent bridge state.
    game.obstacles = (game.obstacles || []).filter(item => !String(item?.id || '').startsWith('chapter1-river-') &&
      item?.id !== 'chapter1-bridge-control-panel' && item?.id !== 'chapter1-bridge-deck');
    const gapX = width + 250;
    // Keep the crossing proportionate to the 1280 px world view. The old 850 px
    // opening pushed the opposite bank off-screen, leaving only water and a stub dock.
    const gapWidth = Math.max(bridgeWorldLength(), Math.round(width * 5.2));
    const saved = campaign();
    const progress = clamp01(saved.bridgeProgress ?? saved.bridge?.deckProgress);
    water = {
      id: 'chapter1-river-water', type: 'story_river_water',
      x: gapX, y: ground + BRIDGE_WATER_OFFSET, w: gapWidth, h: BRIDGE_WATER_DEPTH,
      floorY: ground, phase: .4, storyRiver: true, decorative: true,
      keepInsideBuilding: true, dead: false
    };
    riverGap = {
      id: 'chapter1-river-gap', type: 'story_river_gap',
      x: gapX, y: ground - 18, w: gapWidth, h: 330,
      storyRiver: true, decorative: true, keepInsideBuilding: true, dead: false
    };
    bridgePanel = {
      id: 'chapter1-bridge-control-panel', type: 'story_bridge_panel',
      x: gapX - 190, y: ground - 112, w: 54, h: 112, floorY: ground,
      hp: 5, maxHp: 5, phase: 0, storyRiver: true, keepInsideBuilding: true,
      dead: false, disabled: saved.bridge?.motorAvailable === false
    };
    bridgeDeck = {
      id: 'chapter1-bridge-deck', type: 'bypass_route',
      x: gapX - BRIDGE_RAMP_LENGTH, y: ground - BRIDGE_DECK_ELEVATION - (1 - progress) * 140,
      w: gapWidth + BRIDGE_RAMP_LENGTH * 2, h: 420,
      platformY: ground - BRIDGE_DECK_ELEVATION - (1 - progress) * 140,
      bridgeProgress: progress, phase: .2, transitionRampLength: BRIDGE_RAMP_LENGTH, structureHeight: 168,
      active: progress >= 1, storyBridgeDeck: true, storyRiver: true,
      keepInsideBuilding: true, dead: false
    };
    alternateDeck = {
      id: 'chapter1-river-maintenance-bypass', type: 'bypass_route',
      x: gapX - BRIDGE_RAMP_LENGTH, y: ground - BRIDGE_DECK_ELEVATION,
      w: gapWidth + BRIDGE_RAMP_LENGTH * 2, h: 180,
      platformY: ground - BRIDGE_DECK_ELEVATION, transitionRampLength: BRIDGE_RAMP_LENGTH, phase: 1.4,
      active: saved.bridge?.motorAvailable === false, storyAlternateDeck: true,
      storyRiver: true, keepInsideBuilding: true, dead: false
    };
    game.obstacles.push(water, riverGap, bridgeDeck, alternateDeck, bridgePanel);
    game.storyRiverState = {
      gapId: riverGap.id, bridgeDeckId: bridgeDeck.id, alternateDeckId: alternateDeck.id,
      bridgeProgress: progress, crossingAccess: progress >= 1 || alternateDeck.active,
      motorAvailable: saved.bridge?.motorAvailable !== false
    };
    spawned = true;
    lowering = !!saved.bridge?.mechanismActivated && progress < 1 && saved.bridge?.motorAvailable !== false;
    if (progress >= 1 || saved.bridge?.deckLowered) {
      bridgeDeck.active = true;
      bridgeDeck.platformY = ground - BRIDGE_DECK_ELEVATION;
      bridgeDeck.y = bridgeDeck.platformY;
      game.storyRiverState.bridgeProgress = 1;
    }
    if (alternateDeck.active) setNotice('ПРИВОД МОСТА НЕДОСТУПЕН · ИЩИТЕ ТЕХНИЧЕСКИЙ БЕРЕГОВОЙ ОБХОД', 4.5);
    updateHud(snapshot());
    return true;
  }

  function confirmApproach() {
    if (!approachTrigger || snapshot().escape?.riverApproachReached) return false;
    if (!rectHit(playerBox(), { x: approachTrigger.x, y: approachTrigger.y, w: approachTrigger.w, h: approachTrigger.h })) return false;
    const confirmed = storyRuntime.debug.dispatch('river-approach-reached', {
      physical: true, source: 'river-bank-approach-trigger', distance: game.distance,
      floorIndex: floorIndex(), playerY: player().y
    });
    if (!confirmed) return false;
    approachTrigger.dead = true;
    game.obstacles = game.obstacles.filter(item => item !== approachTrigger);
    approachTrigger = null;
    createRiver();
    setNotice('РЕКА ВПЕРЕДИ · ПОДЪЁМНЫЙ МОСТ ПОДНЯТ · НАЙДИТЕ СПОСОБ ПЕРЕПРАВЫ', 5);
    return true;
  }

  function disableMotor(reason = 'mechanism-destroyed') {
    if (!spawned || motorDisabledHandled || !bridgePanel) return false;
    motorDisabledHandled = true;
    bridgePanel.disabled = true;
    bridgePanel.dead = true;
    storyRuntime.debug.dispatch('bridge-motor-disabled', { physical: true, source: reason, objectId: bridgePanel.id });
    alternateDeck.active = true;
    if (bridgeDeck) bridgeDeck.active = false;
    if (game.storyRiverState) {
      game.storyRiverState.motorAvailable = false;
      game.storyRiverState.crossingAccess = true;
    }
    setNotice('ПРИВОД МОСТА ПОВРЕЖДЁН · ИСПОЛЬЗУЙТЕ ТЕХНИЧЕСКИЙ БЕРЕГОВОЙ ОБХОД', 5);
    return true;
  }

  function handleInteract() {
    if (game.mode !== 'story' || !spawned || !nearPanel()) return false;
    const state = snapshot();
    if (bridgePanel.dead || bridgePanel.disabled || state.bridge?.motorAvailable === false) {
      setNotice('ПРИВОД НЕИСПРАВЕН · ПЕРЕПРАВА ЧЕРЕЗ ТЕХНИЧЕСКИЙ БЕРЕГОВОЙ ОБХОД', 3.2);
      return true;
    }
    if (state.bridgeProgress >= 1 || state.bridge?.deckLowered) {
      setNotice('ПОДЪЁМНЫЙ МОСТ ЗАКРЕПЛЁН В НИЖНЕМ ПОЛОЖЕНИИ', 2.8);
      return true;
    }
    if (!state.bridge?.mechanismActivated) {
      const accepted = storyRuntime.debug.dispatch('bridge-motor-activated', {
        physical: true, panelAccessible: true, source: 'bridge-control-panel',
        floorIndex: floorIndex(), playerY: player().y
      });
      if (!accepted) return true;
      lowering = true;
      playChainSound(1);
      setNotice('МЕХАНИЗМ ЗАПУЩЕН · НЕ ВЫХОДИТЕ НА НЕЗАФИКСИРОВАННЫЙ НАСТИЛ', 4);
    }
    return true;
  }

  function updateBridge(dt) {
    const state = snapshot();
    if (!spawned || !bridgeDeck || !bridgePanel) return;
    if (!state.bridge?.motorAvailable || bridgePanel.dead || bridgePanel.hp <= 0) {
      disableMotor(bridgePanel.dead || bridgePanel.hp <= 0 ? 'bridge-panel-destroyed' : 'saved-motor-unavailable');
    }
    const latest = snapshot();
    if (latest.bridge?.mechanismActivated && !latest.bridge?.deckLowered && latest.bridge?.motorAvailable !== false) lowering = true;
    if (lowering && latest.bridge?.motorAvailable !== false) {
      const next = Math.min(1, clamp01(latest.bridgeProgress) + Math.max(0, dt) / BRIDGE_LOWER_SECONDS);
      storyRuntime.debug.dispatch('bridge-progress', { progress: next, source: 'bridge-motor-animation' });
      const current = clamp01(snapshot().bridgeProgress);
      bridgeDeck.bridgeProgress = current;
      bridgeDeck.platformY = ground - BRIDGE_DECK_ELEVATION - (1 - current) * 140;
      bridgeDeck.y = bridgeDeck.platformY;
      bridgeDeck.phase += Math.max(0, dt) * 1.5;
      bridgeDeck.active = current >= 1;
      if (current >= 1) {
        bridgeDeck.platformY = ground - BRIDGE_DECK_ELEVATION;
        bridgeDeck.y = bridgeDeck.platformY;
        lowering = false;
        setNotice('ПОДЪЁМНЫЙ МОСТ ОПУЩЕН · ПЕРЕПРАВА ОТКРЫТА', 4);
      }
      if (current < 1) {
        soundClock += Math.max(0, dt);
        if (soundClock >= .85) {
          soundClock = 0;
          const distance = Math.abs((bridgePanel.x + bridgePanel.w * .5) - playerCenter());
          const gain = Math.max(0, 1 - distance / 1050);
          if (gain > .02) {
            tone(68 + current * 18, .16, 'sawtooth', .025 * gain);
            playChainSound(gain);
          }
        }
      }
    }
    if (alternateDeck) {
      alternateDeck.active = latest.bridge?.motorAvailable === false;
      alternateDeck.platformY = ground - BRIDGE_DECK_ELEVATION;
      alternateDeck.y = alternateDeck.platformY;
    }
    if (game.storyRiverState) {
      game.storyRiverState.bridgeProgress = clamp01(snapshot().bridgeProgress);
      game.storyRiverState.crossingAccess = !!bridgeDeck.active || !!alternateDeck?.active;
      game.storyRiverState.motorAvailable = snapshot().bridge?.motorAvailable !== false;
    }
  }

  function getRouteSurfaceY(route, worldX) {
    if (!route) return Infinity;
    const ramp = Math.max(1, Number(route.transitionRampLength) || BRIDGE_RAMP_LENGTH);
    const along = Number(worldX) - route.x;
    const span = Number(route.w) || 0;
    const t = clamp01(along < ramp ? along / ramp : along > span - ramp ? (span - along) / ramp : 1);
    const eased = t * t * (3 - 2 * t);
    return ground + ((Number(route.platformY) || ground) - ground) * eased;
  }

  function updateCrossing() {
    if (!spawned || !riverGap || snapshot().escape?.riverCrossed) return;
    const box = playerBox();
    const feetY = Number(player().y) || ground;
    const playerCenterX = box.x + box.w * .5;
    const candidates = [
      bridgeDeck?.active ? { route: bridgeDeck, kind: 'bridge' } : null,
      alternateDeck?.active ? { route: alternateDeck, kind: 'alternate' } : null
    ].filter(Boolean);
    const support = candidates.find(({ route }) => box.x + box.w > route.x + 4 && box.x < route.x + route.w - 4 &&
      Math.abs(feetY - getRouteSurfaceY(route, playerCenterX)) <= 30);
    if (!crossingStarted && support) {
      crossingStarted = true;
      crossingRoute = support.kind;
      if (crossingRoute === 'alternate') storyRuntime.debug.dispatch('river-alternate-route-started', {
        physical: true, source: 'maintenance-bank-catwalk', distance: game.distance,
        floorIndex: floorIndex(), playerY: player().y
      });
    }
    if (!crossingStarted) return;
    const activeRoute = crossingRoute === 'alternate' ? alternateDeck : bridgeDeck;
    // Complete only after Blazkowicz has reached the far bank and cleared the
    // descending ramp. Merely reaching the opposite edge of the water is not
    // a completed crossing: the character must be back on solid ground.
    const clearedFarBank = !!activeRoute && box.x > activeRoute.x + activeRoute.w + 4 &&
      Math.abs(feetY - ground) <= 34;
    if (clearedFarBank) {
      const crossed = storyRuntime.debug.dispatch('river-crossed', {
        physical: true, route: crossingRoute,
        source: crossingRoute === 'bridge' ? 'lowered-bridge-deck-and-far-ramp' : 'maintenance-bank-catwalk-and-far-ramp',
        distance: game.distance, floorIndex: floorIndex(), playerY: player().y
      });
      if (crossed) {
        if (game.storyRiverState) {
          game.storyRiverState.riverCrossed = true;
          game.storyRiverState.riverCrossedDistance = Number(game.distance) || 0;
        }
        setNotice('ПРОТИВОПОЛОЖНЫЙ БЕРЕГ ДОСТИГНУТ', 4.2);
        updateHud(snapshot());
      }
    }
  }

  function update(dt = 0) {
    if (game.mode !== 'story') {
      if (spawned || approachTrigger) removeAuthoredObjects();
      return;
    }
    const state = snapshot();
    if (state.escape?.riverCrossed) {
      const riverIds = new Set(['chapter1-river-water', 'chapter1-river-gap', 'chapter1-bridge-control-panel', 'chapter1-bridge-deck', 'chapter1-river-maintenance-bypass', 'chapter1-river-approach-trigger']);
      game.obstacles = (game.obstacles || []).filter(item => !riverIds.has(item?.id));
      removeAuthoredObjects();
      game.storyRiverState = { bridgeProgress: clamp01(state.bridgeProgress), crossingAccess: false, riverCrossed: true,
        riverCrossedDistance: Number(state.escape?.riverCrossedDistance) || Number(game.distance) || 0 };
      return;
    }
    if (!state.escape?.outerCompoundReached) return;
    if (!state.escape.riverApproachReached && !approachTrigger && game.distance >= 7000) createApproachTrigger();
    confirmApproach();
    if (state.escape.riverApproachReached && !spawned) createRiver();
    if (!spawned) return;
    const delta = Math.max(0, Number(dt) || 0);
    updateBridge(delta);
    ambientSoundClock += delta;
    if (ambientSoundClock >= 4.6) {
      ambientSoundClock = 0;
      const waterX = water ? Math.max(water.x, Math.min(water.x + water.w, playerCenter())) : width;
      const distance = Math.abs(waterX - playerCenter());
      const gain = Math.max(0, 1 - distance / 980);
      if (gain > .025) { playWaterSound(gain); playWindSound(gain * .72); }
    }
    if (nearPanel() && !lastPanelHint && !snapshot().bridge?.mechanismActivated && snapshot().bridge?.motorAvailable !== false) {
      updateHud(snapshot(), true);
      lastPanelHint = true;
    } else if (!nearPanel()) lastPanelHint = false;
    updateCrossing();
    updateHud(snapshot());
  }

  return Object.freeze({
    update,
    handleInteract,
    debugSpawn: () => { if (game.mode !== 'story') throw new Error('River debug spawn is Story Mode only'); createRiver(); return Object.freeze({ water, gap: riverGap, bridgePanel, bridgeDeck, alternateDeck }); },
    getSnapshot: () => Object.freeze({ spawned, lowering, crossingStarted, crossingRoute,
      bridgeProgress: clamp01(snapshot().bridgeProgress), motorAvailable: snapshot().bridge?.motorAvailable !== false,
      riverCrossed: snapshot().escape?.riverCrossed === true }),
    getBridgeScene: () => {
      const state = snapshot();
      const activeDeck = bridgeDeck?.active ? bridgeDeck : alternateDeck?.active ? alternateDeck : null;
      return Object.freeze({
        active: !!activeDeck,
        riverCrossed: state.escape?.riverCrossed === true,
        deck: activeDeck || bridgeDeck || alternateDeck || null,
        platformY: activeDeck?.platformY ?? bridgeDeck?.platformY ?? ground - 18,
        bridgeProgress: clamp01(state.bridgeProgress)
      });
    },
    dispose: removeAuthoredObjects
  });
}

export const STORY_RIVER_BRIDGE_LOWER_SECONDS = BRIDGE_LOWER_SECONDS;
export const STORY_RIVER_BRIDGE_MIN_LENGTH_METRES = BRIDGE_MIN_LENGTH_METRES;
