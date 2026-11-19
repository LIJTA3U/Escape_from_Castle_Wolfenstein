/** Stateless Canvas primitive for rooftop stone gargoyles. */
export function drawRoofGargoyle(ctx, gx, roofY, scale = 1) {
  ctx.save();
  ctx.translate(gx, roofY);
  ctx.scale(scale, scale);
  // A crouching winged stone grotesque perched on the roof coping.
  ctx.fillStyle = '#252d31';
  ctx.beginPath(); ctx.ellipse(0, -8, 25, 10, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#59635f';
  ctx.beginPath();
  ctx.moveTo(-20,-10); ctx.lineTo(-24,-28); ctx.lineTo(-13,-39);
  ctx.lineTo(-5,-32); ctx.lineTo(5,-38); ctx.lineTo(17,-25);
  ctx.lineTo(20,-10); ctx.closePath(); ctx.fill();
  // Folded, ribbed wings frame the body without reading as a bat in flight.
  ctx.fillStyle = '#3d4948'; ctx.strokeStyle = '#788078'; ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side*8,-20); ctx.lineTo(side*29,-43);
    ctx.lineTo(side*26,-19); ctx.lineTo(side*19,-8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side*10,-20); ctx.lineTo(side*25,-34);
    ctx.moveTo(side*13,-16); ctx.lineTo(side*23,-23); ctx.stroke();
  }
  // Horned head, brow, muzzle and recessed eyes.
  ctx.fillStyle = '#737d72'; ctx.beginPath(); ctx.moveTo(-10,-31);
  ctx.lineTo(-15,-46); ctx.lineTo(-5,-39); ctx.lineTo(0,-43);
  ctx.lineTo(9,-47); ctx.lineTo(7,-33); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#252c2d'; ctx.beginPath(); ctx.moveTo(-8,-31);
  ctx.lineTo(0,-36); ctx.lineTo(9,-31); ctx.lineTo(6,-23);
  ctx.lineTo(-5,-23); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d0a66a'; ctx.fillRect(-5,-31,3,2); ctx.fillRect(3,-31,3,2);
  ctx.strokeStyle = '#929b8c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14,-12); ctx.lineTo(-22,-3); ctx.lineTo(-27,-3);
  ctx.moveTo(13,-12); ctx.lineTo(21,-3); ctx.lineTo(26,-3); ctx.stroke();
  ctx.fillStyle = '#9da596';
  for (const tx of [-27,-21,21,27]) {
    ctx.beginPath(); ctx.moveTo(tx-2,-2); ctx.lineTo(tx,-8); ctx.lineTo(tx+2,-2); ctx.fill();
  }
  ctx.fillStyle = '#858d80'; ctx.fillRect(-31,0,62,4);
  ctx.restore();
}

