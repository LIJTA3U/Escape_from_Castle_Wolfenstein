/** Breakable street-facing glass windows attached to building blueprints. */
export function createExteriorWindowObjects(building) {
  if (!building || !Array.isArray(building.floorYs)) return [];
  const anchors = Array.isArray(building.exteriorWindowAnchors) ? building.exteriorWindowAnchors : [];
  return anchors.map(anchor => {
    const floorY = building.floorYs[anchor.floor];
    const width = Number.isFinite(anchor.width) ? anchor.width : 22;
    const height = Number.isFinite(anchor.height) ? anchor.height : 92;
    const ceilingY = anchor.floor < building.floorYs.length - 1
      ? building.floorYs[anchor.floor + 1] + 17
      : (building.top ?? floorY - 160) + 20;
    // Ground-storey panes retain the original 50px sill. On a tighter upper
    // storey they move up only as far as the required ceiling clearance allows.
    const y = Math.max(floorY - height - 50, ceilingY + 4);
    if (y + height > floorY - 4) return null;
    return {
      id: `exterior-window-${building.id}-${anchor.floor}-${anchor.index}`,
      type: 'exterior_window',
      x: building.x + anchor.center - width * 0.5,
      y,
      w: width,
      h: height,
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
export function findExteriorWindowCrossing({ building, obstacles = [], floorIndex = 0, playerBox, scroll = 0 } = {}) {
  if (!building || !playerBox || !Number.isFinite(scroll) || Math.abs(scroll) < 1e-6) return null;
  const playerCenterX = playerBox.x + playerBox.w * .5;
  const playerTop = playerBox.y;
  const playerBottom = playerBox.y + playerBox.h;
  const candidates = [
    ...obstacles.filter(item => item?.type === 'exterior_window' && item.buildingId === building.id),
    ...(building.brokenExteriorWindows || []).map(item => ({ ...item,
      x: building.x + (Number(item.localX) || 0), type: 'broken_exterior_window', dead: true }))
  ];
  for (const window of candidates) {
    if (window.floorIndex !== floorIndex || !window.wallSide || !Number.isFinite(window.x)) continue;
    const width = Number(window.w) || 0;
    const oldCenter = window.x + width * .5;
    const nextCenter = oldCenter - scroll;
    const crossed = scroll > 0
      ? oldCenter >= playerCenterX - .01 && nextCenter <= playerCenterX + .01
      : oldCenter <= playerCenterX + .01 && nextCenter >= playerCenterX - .01;
    if (!crossed) continue;
    const top = Number(window.y);
    const bottom = top + (Number(window.h) || 0);
    const verticalOverlap = Math.max(0, Math.min(playerBottom, bottom) - Math.max(playerTop, top));
    if (verticalOverlap < Math.min(24, playerBox.h * .28)) continue;
    return { window, side: window.wallSide, floorIndex, broken: !!window.dead || window.type === 'broken_exterior_window' };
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
    onNoise({ x, y, floorY: windowObject.floorY ?? game.player?.y ?? 590, radius: 820, kind: 'glass-break', life: 4.2 });
    return true;
  }

  return Object.freeze({ damageExteriorWindow });
}
