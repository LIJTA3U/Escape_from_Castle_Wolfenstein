const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

/**
 * Draw a restrained world-screen cue for player damage.
 * This deliberately does not touch either HUD or the Blazkowicz portrait.
 * Armor impacts use a warm brass tint; health impacts use a deeper red.
 */
export function drawPlayerDamageFeedback(ctx, player, width, height, gameClock = 0) {
  if (!ctx || !player || !(width > 0) || !(height > 0)) return false;

  const remaining = clamp(player.damagePulse, 0, 0.62);
  const maxHp = Math.max(1, Number(player.maxHp) || 1);
  const hp = clamp(player.hp, 0, maxHp);
  const lowHealth = hp > 0 && hp / maxHp <= 0.2;
  const lowHealthPulse = lowHealth
    ? 0.025 + 0.012 * (0.5 + 0.5 * Math.sin((Number(gameClock) || 0) * 3.2))
    : 0;
  if (remaining <= 0 && lowHealthPulse <= 0) return false;

  const armorImpact = player.damagePulseKind === 'armor';
  const rgb = armorImpact ? [207, 157, 83] : [173, 36, 34];
  const fade = remaining > 0 ? remaining / 0.62 : 0;
  const hitAlpha = remaining > 0
    ? (armorImpact ? 0.085 : lowHealth ? 0.18 : 0.145) * fade
    : 0;
  const alpha = Math.max(hitAlpha, lowHealthPulse);
  if (alpha <= 0) return false;

  ctx.save();
  ctx.globalAlpha = 1;
  const color = `rgba(${rgb.join(',')},`;
  const edgeSize = Math.max(24, Math.min(Math.min(width, height) * 0.24, Math.max(width, height) * 0.16));
  const transparent = `${color}0)`;
  const soft = `${color}${alpha * 0.58})`;
  const solid = `${color}${alpha})`;

  if (typeof ctx.createLinearGradient === 'function') {
    // Four edge gradients keep the cue even on wide screens; a radial vignette
    // tends to concentrate all of its contrast in the corners on 16:9 canvases.
    const edges = [
      { gradient: ctx.createLinearGradient(0, 0, 0, edgeSize), rect: [0, 0, width, edgeSize] },
      { gradient: ctx.createLinearGradient(0, height, 0, height - edgeSize), rect: [0, height - edgeSize, width, edgeSize] },
      { gradient: ctx.createLinearGradient(0, 0, edgeSize, 0), rect: [0, edgeSize, edgeSize, Math.max(0, height - edgeSize * 2)] },
      { gradient: ctx.createLinearGradient(width, 0, width - edgeSize, 0), rect: [width - edgeSize, edgeSize, edgeSize, Math.max(0, height - edgeSize * 2)] }
    ];
    for (const edge of edges) {
      edge.gradient.addColorStop(0, solid);
      edge.gradient.addColorStop(0.5, soft);
      edge.gradient.addColorStop(1, transparent);
      ctx.fillStyle = edge.gradient;
      ctx.fillRect(...edge.rect);
    }
  } else {
    // Lightweight fallback for minimal Canvas mocks and older embedded browsers.
    ctx.globalAlpha = alpha;
    ctx.fillStyle = armorImpact ? '#cf9d53' : '#ad2422';
    const edge = Math.max(8, Math.round(Math.min(width, height) * 0.035));
    ctx.fillRect(0, 0, width, edge);
    ctx.fillRect(0, height - edge, width, edge);
    ctx.fillRect(0, edge, edge, height - edge * 2);
    ctx.fillRect(width - edge, edge, edge, height - edge * 2);
  }
  ctx.restore();
  return true;
}
