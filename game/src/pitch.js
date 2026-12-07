// pitch.js — draws the marked pitch: stripes, lines, boxes, arcs and goals.
import { PITCH, GOAL_MOUTH, GOAL_DEPTH } from './config.js';

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  const cx = x + w / 2, cy = y + h / 2;

  // Turf with mowing stripes.
  ctx.fillStyle = '#1d7a3a';
  ctx.fillRect(x - 14, y - 14, w + 28, h + 28);
  const stripeW = w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f8540' : '#1a6f34';
    ctx.fillRect(x + i * stripeW, y, stripeW + 1, h);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;

  // Outer boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle + spot.
  ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    // Penalty box and six-yard box.
    ctx.strokeRect(side === 0 ? x : x + w - 168, cy - 190, 168, 380);
    ctx.strokeRect(side === 0 ? x : x + w - 72, cy - 108, 72, 216);
    // Penalty spot and arc.
    ctx.beginPath(); ctx.arc(gx + dir * 118, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 118, cy, 92, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cornerY of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGoal(ctx, x, cy, -1);
  drawGoal(ctx, x + w, cy, 1);
}

function drawGoal(ctx, lineX, cy, dir) {
  // Net: white frame and a meshed box sticking out past the line.
  const top = cy - GOAL_MOUTH / 2, bottom = cy + GOAL_MOUTH / 2;
  const outerX = lineX + dir * GOAL_DEPTH;
  ctx.fillStyle = 'rgba(240,244,255,0.16)';
  ctx.fillRect(Math.min(lineX, outerX), top, GOAL_DEPTH, GOAL_MOUTH);
  ctx.strokeStyle = '#f4f6ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lineX, top); ctx.lineTo(outerX, top); ctx.lineTo(outerX, bottom); ctx.lineTo(lineX, bottom);
  ctx.stroke();
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let mx = 0; mx <= GOAL_DEPTH; mx += 8) {
    ctx.beginPath(); ctx.moveTo(lineX + dir * mx, top); ctx.lineTo(lineX + dir * mx, bottom); ctx.stroke();
  }
  for (let my = top; my <= bottom; my += 10) {
    ctx.beginPath(); ctx.moveTo(lineX, my); ctx.lineTo(outerX, my); ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(lineX, top, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(lineX, bottom, 5, 0, Math.PI * 2); ctx.fill();
}
