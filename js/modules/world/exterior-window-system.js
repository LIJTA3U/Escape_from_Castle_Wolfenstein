/** Breakable street-facing glass windows attached to building blueprints. */
export function createExteriorWindowObjects(building) {
  if (!building || !Array.isArray(building.floorYs) || building.floorYs.length < 2 ||
      !Number.isFinite(building.x) || !Number.isFinite(building.w) || building.w <= 0) return [];
  const anchors = Array.isArray(building.exteriorWindowAnchors) ? building.exteriorWindowAnchors : [];
  return anchors.map(anchor => {
    if (!anchor || !Number.isInteger(anchor.floor) || anchor.floor < 1 || anchor.floor >= building.floorYs.length ||
        (anchor.side !== 'left' && anchor.side !== 'right')) return null;
    const floorY = building.floorYs[anchor.floor];
    if (!Number.isFinite(floorY)) return null;
    const outerWall = Math.max(8, Math.min(building.w * .5, Number(building.geometry?.outerWall) || 28));
    const width = Math.max(6, Math.min(Number.isFinite(anchor.width) ? anchor.width : 22, outerWall - 4));
    // The top edge is raised while the sill stays put. The 108px opening gives
    // the crouched collision profile room to pass through a shattered pane.
    const requestedHeight = Number.isFinite(anchor.height) ? anchor.height : 108;
    // The visible pane is narrow and stays on the facade; after shattering,
    // its frame opens into a 44px traversal aperture for the player's 42px body.
    const passageWidth = Math.max(52, Number(anchor.passageWidth) || 52);
    // Pane X is derived from the owning facade, never blindly trusted from a
    // blueprint offset. This prevents a malformed/stale anchor from placing a
    // street window in empty space or outside the building silhouette.
    const minLocalX = anchor.side === 'left' ? 2 : building.w - outerWall + 2;
    const maxLocalX = anchor.side === 'left' ? outerWall - width - 2 : building.w - width - 2;
    const proposedLocalX = Number.isFinite(anchor.center) ? anchor.center - width * .5
      : anchor.side === 'left' ? minLocalX : maxLocalX;
    const localX = Math.max(minLocalX, Math.min(maxLocalX, proposedLocalX));
    const passageCenterLocalX = localX + width * 0.5;
    const passageLocalX = passageCenterLocalX - passageWidth * 0.5;
    const ceilingY = anchor.floor < building.floorYs.length - 1
      ? building.floorYs[anchor.floor + 1] + 17
      : (building.top ?? floorY - 160) + 20;
    const availableHeight = Math.max(44, floorY - ceilingY - 8);
    const height = Math.min(requestedHeight, availableHeight);
    // Lower the sill to within 4px of the floor: the old 50px gap left no
    // vertical overlap with the crouched 44px collision box, so exits were impossible.
    const y = floorY - height - 4;
    if (y < ceilingY + 4 || y + height > floorY - 4) return null;
    return {
      id: `exterior-window-${building.id}-${anchor.floor}-${anchor.index}`,
      type: 'exterior_window',
      x: building.x + localX,
      localX,
      y,
      w: width,
      h: height,
      passageWidth,
      passageLocalX,
      hp: 2,
      maxHp: 2,
      floorY,
      floorIndex: anchor.floor,
      buildingId: building.id,
      anchorIndex: anchor.index,
      wallSide: anchor.side,
      dead: false,
      deadTimer: 0,
      external: true
    };
  }).filter(Boolean);
}


/** Find an exterior pane whose centre crosses the player's swept body this frame.
 * A pane elsewhere on the same facade is not a doorway: traversal is granted
 * only when this exact pane intersects the player on the same storey.
 */
export function findExteriorWindowCrossing({ building, obstacles = [], floorIndex = 0, playerBox, scroll = 0, side = null } = {}) {
  if (!building || !Array.isArray(building.floorYs) || building.floorYs.length < 2 ||
      !Number.isInteger(floorIndex) || floorIndex < 0 || floorIndex >= building.floorYs.length ||
      !playerBox || !Number.isFinite(scroll)) return null;
  const playerTop = playerBox.y;
  const playerBottom = playerBox.y + playerBox.h;
  const candidates = [
    ...obstacles.filter(item => item?.type === 'exterior_window' && item.buildingId === building.id),
    ...(building.brokenExteriorWindows || []).map(item => ({ ...item,
      x: building.x + (Number(item.localX) || 0), type: 'broken_exterior_window', dead: true }))
  ];
  const outerWall = Math.max(8, Math.min(building.w * .5, Number(building.geometry?.outerWall) || 28));
  for (const window of candidates) {
    if (!Number.isInteger(window.floorIndex) || window.floorIndex < 1 ||
        !window.wallSide || (side && window.wallSide !== side) || !Number.isFinite(window.x)) continue;
    const width = Number(window.w) || 0;
    if (width <= 0 || (window.wallSide !== 'left' && window.wallSide !== 'right')) continue;
    const localX = Number.isFinite(window.localX) ? window.localX : window.x - building.x;
    const bandLeft = window.wallSide === 'left' ? 0 : building.w - outerWall;
    const bandRight = window.wallSide === 'left' ? outerWall : building.w;
    if (localX < bandLeft + 1 || localX + width > bandRight - 1) continue;

    const broken = !!window.dead || window.type === 'broken_exterior_window';
    // Intact glass is a real barrier for the player, standing or crouched.
    if (!broken) continue;
    const passageWidth = Math.max(width, Number(window.passageWidth) || 44);
    if (playerBox.w > passageWidth + 0.5) continue;
    const passageLocalX = Number.isFinite(window.passageLocalX)
      ? window.passageLocalX : localX + width * 0.5 - passageWidth * 0.5;
    const oldCenter = building.x + passageLocalX + passageWidth * 0.5;
    const nextCenter = oldCenter - scroll;
    // Test the swept aperture against the complete player box, not only the
    // pane centre. This catches high-speed scroll steps and gives the body a
    // small clearance before the wall collision phase commits the crossing.
    const sweptLeft = Math.min(oldCenter, nextCenter) - passageWidth * .5;
    const sweptRight = Math.max(oldCenter, nextCenter) + passageWidth * .5;
    const currentOverlap = playerBox.x + playerBox.w >= oldCenter - passageWidth * .5 - 8 &&
      playerBox.x <= oldCenter + passageWidth * .5 + 8;
    const sweptOverlap = sweptRight >= playerBox.x - 8 && sweptLeft <= playerBox.x + playerBox.w + 8;
    if (!currentOverlap && !sweptOverlap) continue;

    const top = Number(window.y);
    const bottom = top + (Number(window.h) || 0);
    const verticalFit = playerTop >= top - 18 && playerBottom <= bottom + 18;
    const supportFloor = Number.isFinite(window.floorY) ? window.floorY : building.floorYs[window.floorIndex];
    const standingOnThisStorey = Number.isFinite(supportFloor) && Math.abs(playerBottom - supportFloor) <= 76;
    const requestedFloorMatches = window.floorIndex === floorIndex;
    if (!verticalFit || (!requestedFloorMatches && !standingOnThisStorey)) continue;
    return { window, side: window.wallSide, floorIndex: window.floorIndex, broken, passageWidth,
      passageLocalX, oldCenter, nextCenter };
  }
  return null;
}

export function createExteriorWindowSystem({ game, addParticles = () => {}, tone = () => {}, onNoise = () => {} } = {}) {
  if (!game) throw new TypeError('ExteriorWindowSystem requires game state');
  game.obstacles ||= [];

  function damageExteriorWindow(windowObject, projectile = {}, impact = {}) {
    if (!windowObject || windowObject.type !== 'exterior_window' || windowObject.dead) return false;
    const damage = Math.max(0.5, Number(projectile.damage) || (projectile.kind === 'panzerRocket' ? 3 : 1));
    windowObject.hp = Math.max(0, (Number(windowObject.hp) || windowObject.maxHp || 2) - damage);
    windowObject.hitFlash = 0.14;
    const x = Number.isFinite(impact.x) ? impact.x : windowObject.x + windowObject.w * 0.5;
    const y = Number.isFinite(impact.y) ? impact.y : windowObject.y + windowObject.h * 0.5;
    addParticles(x, y, '#bdeaf2', 5);
    game.visualFx?.push({ kind: 'glassCrack', x, y, life: 0.2, max: 0.2, radius: 18 });

    if (windowObject.hp > 0) {
      game.notice = 'СТЕКЛО ПОВРЕЖДЕНО';
      tone(720, 0.035, 'triangle', 0.018);
      return true;
    }

    windowObject.dead = true;
    windowObject.deadTimer = 0.48;
    const building = (game.buildings || []).find(item => item.id === windowObject.buildingId);
    if (building && windowObject.wallSide) {
      building.brokenExteriorWindows ||= [];
      if (!building.brokenExteriorWindows.some(opening => opening.id === windowObject.id)) {
        // Keep the broken pane co-located with the intact frame. Traversal is
        // handled by the window portal itself, so destruction never creates a
        // second, offset opening in the wall or paints over the doorway below.
        building.brokenExteriorWindows.push({
          id: windowObject.id,
          wallSide: windowObject.wallSide,
          localX: windowObject.x - building.x,
          passageLocalX: Number.isFinite(windowObject.passageLocalX) ? windowObject.passageLocalX : windowObject.x - building.x,
          passageWidth: Number(windowObject.passageWidth) || windowObject.w,
          y: windowObject.y,
          w: windowObject.w,
          h: windowObject.h,
          floorIndex: windowObject.floorIndex,
          floorY: windowObject.floorY
        });
      }
    }
    game.score = (game.score || 0) + 25;
    game.notice = 'НАРУЖНОЕ ОКНО РАЗБИТО · +25';
    addParticles(x, y, '#c5edf3', 16);
    addParticles(x, y, '#829ba5', 8);
    game.visualFx?.push({ kind: 'glassShatter', x, y, life: 0.48, max: 0.48, radius: 34 });
    tone(430, 0.11, 'triangle', 0.035);
    onNoise({ x, y, floorY: windowObject.floorY ?? game.player?.y ?? 590, radius: 820, intensity: 1,
      kind: 'glass-break', life: 4.2, buildingId: building?.id ?? windowObject.buildingId ?? null,
      floorIndex: windowObject.floorIndex ?? game.player?.floorIndex ?? 0 });
    return true;
  }

  return Object.freeze({ damageExteriorWindow });
}
