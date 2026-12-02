const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, Number(value) || 0));
const FIXTURE_GLOW = Object.freeze({
  wall_torch: { radius: 150, color: [255, 157, 72] },
  candelabra: { radius: 132, color: [255, 181, 104] },
  chandelier: { radius: 205, color: [255, 190, 116] },
  signal_lamp: { radius: 185, color: [91, 220, 230] }
});

/** Canvas presentation for the same illumination state used by stealth perception. */
export function createStealthLightingRenderer({ ctx, game, getLightingState = () => null } = {}) {
  if (!ctx || !game || typeof getLightingState !== 'function') {
    throw new TypeError('StealthLightingRenderer requires a canvas, game state and lighting getter');
  }

  function glow(x, y, radius, color, strength = 1) {
    if (!(radius > 0) || strength <= 0) return;
    const [r, g, b] = color;
    const gradient = ctx.createRadialGradient(x, y, 2, x, y, radius);
    gradient.addColorStop(0, `rgba(${r},${g},${b},${0.19 * strength})`);
    gradient.addColorStop(.38, `rgba(${r},${g},${b},${0.075 * strength})`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function draw() {
    const player = game.player;
    if (!player) return false;
    const lighting = getLightingState() || {};
    const px = player.x + (player.w || 0) * .5;
    const py = player.y - (player.crouch ? 22 : 42);
    const floorIndex = Math.max(0, Math.floor(Number(player.floorIndex) || 0));
    const building = (game.buildings || []).find(item => !item.dead &&
      px > item.x + 20 && px < item.x + item.w - 20 &&
      Math.abs((item.floorYs?.[floorIndex] ?? player.y) - player.y) < 70);

    ctx.save();
    let rendered = false;
    if (building) {
      const floorY = building.floorYs?.[floorIndex] ?? player.y;
      const ceilingY = floorIndex < (building.floorYs?.length || 1) - 1
        ? (building.floorYs?.[floorIndex + 1] ?? floorY - 170) + 17
        : (building.top ?? floorY - 160) + 20;
      const x = building.x + 28;
      const y = ceilingY + 5;
      const width = Math.max(1, building.w - 56);
      const height = Math.max(1, floorY - y - 5);
      const exposure = clamp((lighting.exposure ?? 38) / 100, 0, 1) * 100;
      const darkness = clamp((43 - exposure) / 185, 0, .23);
      if (darkness > .004) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, width, height);
        ctx.clip();
        ctx.fillStyle = `rgba(4,8,14,${darkness})`;
        ctx.fillRect(x, y, width, height);
        ctx.globalCompositeOperation = 'screen';
        for (const decor of building.interiorLayout?.decor || []) {
          if (decor.floor !== floorIndex) continue;
          const fixture = FIXTURE_GLOW[decor.kind];
          if (!fixture) continue;
          const worldX = building.x + decor.center;
          const worldY = decor.kind === 'candelabra'
            ? floorY - 44
            : (building.floorYs?.[floorIndex + 1] != null
              ? building.floorYs[floorIndex + 1] + 57 : (building.top ?? floorY - 160) + 69);
          const flicker = .93 + Math.sin((game.gameClock || 0) * 7.1 + decor.index * 1.7) * .07;
          glow(worldX, worldY, fixture.radius, fixture.color, flicker);
        }
        for (const obstacle of game.obstacles || []) {
          if (!obstacle || obstacle.dead || !obstacle.active || !['flame', 'electric'].includes(obstacle.type)) continue;
          const obstacleFloor = obstacle.floorY ?? floorY;
          if (Math.abs(obstacleFloor - floorY) > 48) continue;
          const radius = obstacle.type === 'flame' ? 170 : 126;
          glow(obstacle.x + obstacle.w * .5, obstacleFloor - obstacle.h * .65, radius,
            obstacle.type === 'flame' ? [255, 130, 61] : [98, 202, 255], .8);
        }
        ctx.restore();
        rendered = true;
      }
    } else if (lighting.inShadow) {
      // A local low-contrast shadow pool communicates concealment without dimming the outdoor level.
      const gradient = ctx.createRadialGradient(px, py, 12, px, py, 165);
      gradient.addColorStop(0, 'rgba(4,8,12,.16)');
      gradient.addColorStop(1, 'rgba(4,8,12,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(px - 165, py - 165, 330, 330);
      rendered = true;
    }

    if (lighting.inSearchlight) {
      const gradient = ctx.createRadialGradient(px, py, 4, px, py, 190);
      gradient.addColorStop(0, 'rgba(214,239,235,.12)');
      gradient.addColorStop(.45, 'rgba(154,212,220,.055)');
      gradient.addColorStop(1, 'rgba(154,212,220,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(px - 190, py - 190, 380, 380);
      rendered = true;
    }
    ctx.restore();
    return rendered;
  }

  return Object.freeze({ draw });
}
