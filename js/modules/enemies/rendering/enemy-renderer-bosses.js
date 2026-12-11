import { selectScribeSpriteFrame } from '../scribe-sprite-atlas.js';

/** Sprite-first Scribe model with a procedural Canvas fallback. No political insignia. */
export function drawScribeModel(e, scope = {}) {
  const { ctx, gameClock = 0, drawDynamicGroundShadow = () => {}, scribeSpriteAtlas = null } = scope;
  if (!ctx || !e) return;
  if (e.dead) {
    if (!scribeSpriteAtlas?.ready) return;
    const deadFrame = selectScribeSpriteFrame({ ...e, hp: 0 }, gameClock);
    drawDynamicGroundShadow(e);
    ctx.save(); ctx.globalAlpha = .9;
    const deadCenter = e.x + e.w * .5;
    ctx.translate(deadCenter, 0); ctx.scale(e.facingPlayer ? -1 : 1, 1); ctx.translate(-deadCenter, 0);
    scribeSpriteAtlas.draw(ctx, deadFrame, deadCenter - 64, e.y - deadFrame.groundAnchorY, 128, 192);
    ctx.restore();
    return;
  }
  const x = e.x, y = e.y, cx = x + e.w * .5;
  const phase = Number(e.attackPhase) || 0;
  const casting = (Number(e.scribeCastTimer) || 0) > 0;
  const shimmer = .5 + .5 * Math.sin(phase * 2.8);
  const phased = !!e.scribePhaseShiftActive;
  const alpha = phased ? .26 + shimmer * .14 : .94;
  drawDynamicGroundShadow(e);
  if (scribeSpriteAtlas?.ready) {
    const frame = selectScribeSpriteFrame(e, gameClock);
    const facing = e.facingPlayer ? -1 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, 0); ctx.scale(facing, 1); ctx.translate(-cx, 0);
    scribeSpriteAtlas.draw(ctx, frame, cx - 64, y - frame.groundAnchorY, 128, 192);
    ctx.restore();
    // Keep Veil shield and dash afterimages as independent effects layered over the sprite.
    if (e.scribeShieldActive) {
      ctx.save(); ctx.globalAlpha = alpha * .9; ctx.strokeStyle = '#6fc9ef'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, y - 92, 60 + shimmer * 3, 92 + shimmer * 3, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if ((Number(e.scribeAfterimageTimer) || 0) > 0) {
      ctx.save(); ctx.globalAlpha = .2; ctx.fillStyle = '#a64c4c'; ctx.fillRect(cx - 30, y - 174, 60, 170); ctx.restore();
    }
    const barW = 116, barX = cx - barW * .5, barY = y - 198;
    ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = '#080d12'; ctx.fillRect(barX - 2, barY - 2, barW + 4, 13);
    ctx.fillStyle = '#302323'; ctx.fillRect(barX, barY, barW, 9);
    ctx.fillStyle = '#b9574f'; ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, (Number(e.hp) || 0) / (Number(e.maxHp) || 60))), 9);
    ctx.strokeStyle = '#d1d1c1'; ctx.strokeRect(barX - 1, barY - 1, barW + 2, 11);
    ctx.fillStyle = '#e7edf0'; ctx.font = 'bold 9px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText(`КНИЖНИК · ${Math.round(100 * Math.max(0, Math.min(1, (Number(e.hp) || 0) / (Number(e.maxHp) || 60))))}%`, cx, barY - 6);
    if (e.scribeDialogue && e.dialogueTimer > 0) { ctx.font = 'bold 10px Georgia, serif'; ctx.fillStyle = '#f0b5a5'; ctx.fillText(String(e.scribeDialogue), cx, barY - 22); }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, 0);
  ctx.scale(e.facingPlayer ? -1 : 1, 1);
  ctx.translate(-cx, 0);
  // Long, layered dark robe and broad shoulders.
  ctx.fillStyle = '#111922'; ctx.beginPath();
  ctx.moveTo(cx - 28, y - 132); ctx.lineTo(cx + 27, y - 132);
  ctx.lineTo(cx + 38, y - 48); ctx.lineTo(cx + 54, y - 4);
  ctx.lineTo(cx - 53, y - 4); ctx.lineTo(cx - 37, y - 48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#253746'; ctx.beginPath(); ctx.moveTo(cx - 23, y - 124); ctx.lineTo(cx + 23, y - 124);
  ctx.lineTo(cx + 17, y - 52); ctx.lineTo(cx, y - 18); ctx.lineTo(cx - 17, y - 52); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5c8fa7'; ctx.lineWidth = 3; ctx.beginPath();
  ctx.moveTo(cx - 23, y - 122); ctx.lineTo(cx - 9, y - 60); ctx.lineTo(cx, y - 28);
  ctx.lineTo(cx + 9, y - 60); ctx.lineTo(cx + 23, y - 122); ctx.stroke();
  // Hood/head silhouette and pale, angular face.
  ctx.fillStyle = '#0a1219'; ctx.beginPath(); ctx.moveTo(cx - 31, y - 126);
  ctx.quadraticCurveTo(cx - 27, y - 175, cx, y - 178); ctx.quadraticCurveTo(cx + 27, y - 175, cx + 31, y - 126);
  ctx.lineTo(cx + 23, y - 108); ctx.lineTo(cx - 23, y - 108); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b7b2a1'; ctx.beginPath(); ctx.moveTo(cx - 17, y - 151);
  ctx.lineTo(cx - 13, y - 166); ctx.lineTo(cx + 13, y - 166); ctx.lineTo(cx + 18, y - 151);
  ctx.lineTo(cx + 12, y - 124); ctx.lineTo(cx, y - 116); ctx.lineTo(cx - 12, y - 124); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#26323a'; ctx.fillRect(cx - 13, y - 151, 9, 3); ctx.fillRect(cx + 4, y - 151, 9, 3);
  ctx.fillStyle = '#5ed4ff'; ctx.fillRect(cx - 10, y - 150, 4, 2); ctx.fillRect(cx + 6, y - 150, 4, 2);
  ctx.strokeStyle = '#5b5850'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, y - 147); ctx.lineTo(cx - 2, y - 133); ctx.lineTo(cx + 3, y - 130); ctx.stroke();
  ctx.strokeStyle = '#3a302e'; ctx.beginPath(); ctx.moveTo(cx - 8, y - 124); ctx.lineTo(cx + 8, y - 124); ctx.stroke();
  // Casting arm and blue-black Veil orb.
  ctx.strokeStyle = '#111922'; ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(cx + 23, y - 108); ctx.quadraticCurveTo(cx + 52, y - 110 + (casting ? -10 : 8), cx + 49, y - 82); ctx.stroke();
  ctx.fillStyle = '#b7b2a1'; ctx.beginPath(); ctx.arc(cx + 49, y - 80, 8, 0, Math.PI * 2); ctx.fill();
  if (casting) {
    const glow = ctx.createRadialGradient(cx + 62, y - 88, 2, cx + 62, y - 88, 27);
    glow.addColorStop(0, '#d4f7ff'); glow.addColorStop(.28, '#59d5ffcc'); glow.addColorStop(1, '#1e4f8a00');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx + 62, y - 88, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#74dfff'; ctx.beginPath(); ctx.arc(cx + 62, y - 88, 7 + shimmer * 2, 0, Math.PI * 2); ctx.fill();
  }
  // Shields appear as separate contour arcs, not as a solid silhouette.
  if (e.scribeShieldActive) {
    ctx.strokeStyle = '#67cfff'; ctx.lineWidth = 3; ctx.globalAlpha = alpha * .9;
    ctx.beginPath(); ctx.ellipse(cx, y - 92, 56 + shimmer * 3, 88 + shimmer * 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#c9f3ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, y - 92, 49, 80, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Afterimage left at the old coordinate during the Veil dash.
  if ((Number(e.scribeAfterimageTimer) || 0) > 0) {
    ctx.globalAlpha = .23; ctx.fillStyle = '#67d8ff'; ctx.fillRect(cx - 28, y - 165, 56, 160);
  }
  ctx.restore();
  // Overhead health bar is independent of sprite alpha.
  const barW = 116, barX = cx - barW * .5, barY = y - 198;
  ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = '#080d12'; ctx.fillRect(barX - 2, barY - 2, barW + 4, 13);
  ctx.fillStyle = '#24323a'; ctx.fillRect(barX, barY, barW, 9);
  ctx.fillStyle = '#54bde5'; ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, (Number(e.hp) || 0) / (Number(e.maxHp) || 60))), 9);
  ctx.strokeStyle = '#d1d1c1'; ctx.strokeRect(barX - 1, barY - 1, barW + 2, 11);
  ctx.fillStyle = '#e7edf0'; ctx.font = 'bold 9px Consolas, monospace'; ctx.textAlign = 'center'; ctx.fillText(`КНИЖНИК · ${Math.round(100 * Math.max(0, Math.min(1, (Number(e.hp) || 0) / (Number(e.maxHp) || 60))))}%`, cx, barY - 6);
  if (e.scribeDialogue && e.dialogueTimer > 0) {
    ctx.font = 'bold 10px Georgia, serif'; ctx.fillStyle = '#bceeff'; ctx.shadowColor = '#1c8cc2'; ctx.shadowBlur = 8;
    ctx.fillText(String(e.scribeDialogue), cx, barY - 22); ctx.shadowBlur = 0;
  }
  ctx.restore();
}
