/** Breakable street-facing glass windows attached to building blueprints. */
export function createExteriorWindowObjects(building) {
  if (!building || !Array.isArray(building.floorYs)) return [];
  const anchors = Array.isArray(building.exteriorWindowAnchors) ? building.exteriorWindowAnchors : [];
  return anchors.map(anchor => {
    const floorY = building.floorYs[anchor.floor];
    const width = Number.isFinite(anchor.width) ? anchor.width : 22;
    const height = Number.isFinite(anchor.height) ? anchor.height : 92;
    return {
      id: `exterior-window-${building.id}-${anchor.floor}-${anchor.index}`,
      type: 'exterior_window',
      x: building.x + anchor.center - width * 0.5,
      y: floorY - height - 50,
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
  });
}

export function createExteriorWindowSystem({ game, addParticles = () => {}, tone = () => {} } = {}) {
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
        const wallThickness = building.geometry?.outerWall ?? 28;
        // The visible pane is narrower than the masonry. Once the pane breaks,
        // remove the complete wall thickness behind it so actors and shots can
        // pass all the way through instead of hitting a thin invisible wall.
        const localX = windowObject.wallSide === 'left'
          ? 0
          : Math.max(0, building.w - wallThickness);
        building.brokenExteriorWindows.push({
          id: windowObject.id,
          wallSide: windowObject.wallSide,
          localX,
          y: windowObject.y,
          w: wallThickness,
          h: windowObject.h
        });
      }
    }
    game.score = (game.score || 0) + 25;
    game.notice = 'НАРУЖНОЕ ОКНО РАЗБИТО · +25';
    addParticles(x, y, '#c5edf3', 16);
    addParticles(x, y, '#829ba5', 8);
    game.visualFx?.push({ kind: 'glassShatter', x, y, life: 0.48, max: 0.48, radius: 34 });
    tone(430, 0.11, 'triangle', 0.035);
    return true;
  }

  return Object.freeze({ damageExteriorWindow });
}
