// render.js — draws everything on the canvas: crowd, players, the ball, the
// scoreboard and clock, and the title / goal / pause / full-time overlays.
import { CANVAS_W, CANVAS_H, PITCH, PLAYER_RADIUS, BALL_RADIUS, TEAMS, MATCH_SECONDS, CLOCK_MINUTES, STAMINA } from './config.js';
import { drawPitch } from './pitch.js';

// The crowd: fixed seats around the pitch, each a dot that jumps when excited.
export function makeCrowd() {
  const dots = [];
  let seed = 1234567;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const palette = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#8ecae6', '#ffb703', '#ff8fa3'];
  for (let x = PITCH.x - 8; x <= PITCH.x + PITCH.w + 8; x += 17) {
    for (const yy of [PITCH.y - 34, PITCH.y - 56]) dots.push({ x, y: yy, c: palette[Math.floor(rnd() * palette.length)], p: rnd() * 6.28 });
    for (const yy of [PITCH.y + PITCH.h + 26, PITCH.y + PITCH.h + 48]) dots.push({ x, y: yy, c: palette[Math.floor(rnd() * palette.length)], p: rnd() * 6.28 });
  }
  for (let y = PITCH.y; y <= PITCH.y + PITCH.h; y += 17) {
    for (const xx of [PITCH.x - 34, PITCH.x - 56]) dots.push({ x: xx, y, c: palette[Math.floor(rnd() * palette.length)], p: rnd() * 6.28 });
    for (const xx of [PITCH.x + PITCH.w + 28, PITCH.x + PITCH.w + 50]) dots.push({ x: xx, y, c: palette[Math.floor(rnd() * palette.length)], p: rnd() * 6.28 });
  }
  return dots;
}

export function drawCrowd(ctx, crowd, excitement, time) {
  for (const d of crowd) {
    const wave = Math.sin(time * 2.2 + d.p) * 1.6;
    const jump = excitement * Math.abs(Math.sin(time * 9 + d.p)) * 12;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y + wave - jump, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, controlled, time) {
  const team = TEAMS[p.team];
  // Selection ring + stamina arc for the player you control.
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_RADIUS + 7, 0, Math.PI * 2); ctx.stroke();
    // Stamina arc: green while fresh, amber when tired, red once sprinting
    // is refused below STAMINA.lowAt — the old two-colour version never
    // showed red, so the refusal point was invisible.
    ctx.strokeStyle = p.stamina > 40 ? '#7CFC00' : p.stamina >= STAMINA.lowAt ? '#ffcf3f' : '#ff5347';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 11, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
    // Little marker above the controlled player.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 20);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 29);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 29);
    ctx.closePath(); ctx.fill();
  }
  // Shadow, kit disc, face direction tick, number.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 4, PLAYER_RADIUS, PLAYER_RADIUS * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.faceX * 10, p.y + p.faceY * 10); ctx.stroke();
  ctx.fillStyle = team.trim;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
}

export function drawBall(ctx, ball) {
  const lift = ball.z;
  const scale = 1 + lift / 260;
  // Shadow stays on the turf and shrinks as the ball rises.
  const shadowR = BALL_RADIUS * (1 - Math.min(0.45, lift / 500));
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 3, shadowR, shadowR * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  const bx = ball.x, by = ball.y - lift * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(bx, by, BALL_RADIUS * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(bx, by, BALL_RADIUS * scale, 0, Math.PI * 2); ctx.stroke();
  // Pentagon + seams, spinning with the roll.
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(bx, by, 3.2 * scale, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 6.5 * scale, by + Math.sin(a) * 6.5 * scale, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Motion streak when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.lineTo(bx - (ball.vx / speed) * 8, by - (ball.vy / speed) * 8);
    ctx.stroke();
  }
}

export function formatClock(elapsedSeconds) {
  const mins = Math.min(CLOCK_MINUTES, Math.floor((elapsedSeconds / MATCH_SECONDS) * CLOCK_MINUTES));
  const secs = Math.floor(((elapsedSeconds / MATCH_SECONDS) * CLOCK_MINUTES * 60) % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, state) {
  const w = 560, h = 52, x = (CANVAS_W - w) / 2, y = 18;
  ctx.fillStyle = 'rgba(8,20,12,0.88)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText('LAN', x + 108, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillText('TID', x + w - 108, y + h / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, x + w / 2, y + h / 2 + 1);
  // Clock + half on a dark chip: they used to sit bare over the crowd dots
  // and the half label straddled the pitch's top touchline.
  ctx.fillStyle = 'rgba(8,20,12,0.88)';
  roundRect(ctx, x + w / 2 - 72, y + h + 6, 144, 44, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + w / 2 - 72, y + h + 6, 144, 44, 8); ctx.stroke();
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(formatClock(state.elapsed), x + w / 2, y + h + 22);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(state.half === 1 ? '1ST HALF' : '2ND HALF', x + w / 2, y + h + 41);
  // Competition tag, top-left; controls hint, top-right.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('🏮 LANTERN CUP', 24, 40);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('WASD move · J pass · K shoot · Shift sprint · P pause', 24, 62);
  ctx.textAlign = 'right';
  ctx.fillText('Click pitch: pass there', CANVAS_W - 24, 40);
  ctx.fillText('M mute · R restart', CANVAS_W - 24, 62);
}

export function drawHintBar(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = '14px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const p = state.controlled;
  const label = p ? `${p.name} #${p.num} — ${TEAMS[p.team].name}` : '';
  ctx.fillText(`You control ${label}   ·   Shots LAN ${state.shots.home} – ${state.shots.away} TID`, CANVAS_W / 2, CANVAS_H - 14);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dimPitch(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(6,18,10,${alpha})`;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

export function drawTitle(ctx, state) {
  dimPitch(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('🏮 LANTERN CUP', CANVAS_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('Lantern FC  vs  Tidepool Rovers', CANVAS_W / 2, 268);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('A 5-a-side street-soccer final under the lanterns. First to the whistle wins.', CANVAS_W / 2, 308);
  ctx.fillText('Two 45-minute halves, squeezed into three real minutes.', CANVAS_W / 2, 334);
  // Start button.
  const bx = CANVAS_W / 2 - 150, by = 400, bw = 300, bh = 64;
  ctx.fillStyle = '#f5b301';
  roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
  ctx.fillStyle = '#3a2500';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('▶  KICK OFF', CANVAS_W / 2, by + bh / 2 + 1);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('or press ENTER', CANVAS_W / 2, by + bh + 30);
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD / arrows — move      J / Space — pass      K — shoot      Shift — sprint (stamina)', CANVAS_W / 2, 540);
  ctx.fillText('Click the pitch to pass there  ·  P pause  ·  R restart  ·  M mute', CANVAS_W / 2, 566);
  ctx.fillText('You control the gold player with the white ring. Pass, press, shoot — shape the move.', CANVAS_W / 2, 606);
  state.ui.startButton = { x: bx, y: by, w: bw, h: bh };
}

export function drawGoalBanner(ctx, state) {
  const scorer = state.lastGoalTeam === 'home' ? TEAMS.home : TEAMS.away;
  dimPitch(ctx, 0.25);
  ctx.textAlign = 'center';
  ctx.fillStyle = scorer.kit;
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('GOAL!', CANVAS_W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${scorer.name} score — ${state.score.home} : ${state.score.away}`, CANVAS_W / 2, 392);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('The crowd is on its feet.', CANVAS_W / 2, 428);
}

export function drawPause(ctx) {
  dimPitch(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('PAUSED', CANVAS_W / 2, 360);
  ctx.font = '20px sans-serif';
  ctx.fillText('Press P to resume · R to restart the match', CANVAS_W / 2, 410);
}

export function drawHalfTime(ctx, state) {
  dimPitch(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('HALF TIME', CANVAS_W / 2, 340);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${state.score.home}  –  ${state.score.away} ${TEAMS.away.short}`, CANVAS_W / 2, 400);
  ctx.font = '18px sans-serif';
  ctx.fillText('Second half kicks off shortly…', CANVAS_W / 2, 440);
}

export function drawFullTime(ctx, state) {
  dimPitch(ctx, 0.68);
  const w = 640, h = 380, x = (CANVAS_W - w) / 2, y = 190;
  ctx.fillStyle = 'rgba(10,24,14,0.95)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, y + 66);
  const winner = state.score.home > state.score.away ? TEAMS.home : state.score.away > state.score.home ? TEAMS.away : null;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(
    winner ? `${winner.name} win ${state.score.home} – ${state.score.away}!` : `Dead level at ${state.score.home} – ${state.score.away}`,
    CANVAS_W / 2, y + 122,
  );
  ctx.font = '20px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(`Lantern FC ${state.score.home}  –  ${state.score.away} Tidepool Rovers`, CANVAS_W / 2, y + 168);
  ctx.fillText(`Shots: ${state.shots.home} – ${state.shots.away}      Possession: ${state.possession.home}% – ${state.possession.away}%`, CANVAS_W / 2, y + 206);
  ctx.fillText(`Top scorer: ${state.topScorer}`, CANVAS_W / 2, y + 242);
  // Restart button.
  const bx = CANVAS_W / 2 - 150, by = y + 278, bw = 300, bh = 56;
  ctx.fillStyle = '#f5b301';
  roundRect(ctx, bx, by, bw, bh, 12); ctx.fill();
  ctx.fillStyle = '#3a2500';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('↻  PLAY AGAIN', CANVAS_W / 2, by + bh / 2 + 1);
  state.ui.restartButton = { x: bx, y: by, w: bw, h: bh };
}

export function renderAll(ctx, state, crowd, time) {
  ctx.fillStyle = '#0b1f14';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, crowd, state.excitement, time);
  drawPitch(ctx);
  // Ball shadow and players under the ball: draw players first, then the ball.
  const all = [...state.home, ...state.away];
  for (const p of all) drawPlayer(ctx, p, p === state.controlled, time);
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);
  drawHintBar(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'goal') drawGoalBanner(ctx, state);
  else if (state.phase === 'paused') drawPause(ctx);
  else if (state.phase === 'halftime') drawHalfTime(ctx, state);
  else if (state.phase === 'fulltime') drawFullTime(ctx, state);
}
