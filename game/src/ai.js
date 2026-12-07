// ai.js — the brains off the ball: teammates hold shape, opponents press the
// carrier, and the goalkeeper guards the line and dives at shots.
import { PITCH, GOAL_MOUTH, SPEEDS, PLAYER_RADIUS } from './config.js';
import { movePlayerToward, tryTackle } from './players.js';
import { ballSpeed } from './ball.js';

// Where a player stands when the ball is elsewhere: their formation spot,
// pulled toward the ball so the shape shifts with play.
export function shapePosition(player, ball, attackingRight) {
  const pull = player.role === 'gk' ? 0.12 : 0.34;
  const shift = attackingRight ? 1 : -1;
  const ballPullX = (ball.x - (PITCH.x + PITCH.w / 2)) * pull * 0.45;
  const ballPullY = (ball.y - (PITCH.y + PITCH.h / 2)) * pull * 0.55;
  return {
    x: player.homeX + ballPullX * shift * 0 + ballPullX,
    y: player.homeY + ballPullY,
  };
}

// A teammate without the ball: make a run ahead of the carrier, or hold shape.
export function stepTeammate(player, ball, teammates, dt) {
  if (player.hasBall) return;
  const carrier = ball.owner;
  if (carrier && carrier.team === player.team && player.role === 'fw') {
    // Forwards push up beyond the carrier to offer the through ball.
    const dir = carrier.faceX >= 0 ? 1 : -1;
    const tx = Math.max(PITCH.x + 60, Math.min(PITCH.x + PITCH.w - 60, carrier.x + dir * 190));
    const ty = player.homeY + (ball.y - player.homeY) * 0.25;
    movePlayerToward(player, tx, ty, SPEEDS.walk * 0.9, dt);
    return;
  }
  const spot = shapePosition(player, ball, true);
  movePlayerToward(player, spot.x, spot.y, SPEEDS.walk * 0.8, dt);
}

// An opponent: the nearest outfield player presses the carrier, the rest mark
// up and hold a compact shape; defenders drop when the ball comes close.
export function stepOpponent(player, ball, allPlayers, dt) {
  if (player.hasBall) return;
  if (player.role === 'gk') { stepGoalkeeper(player, ball, dt); return; }
  const carrier = ball.owner;
  if (tryTackle(player, ball, dt)) return;
  if (carrier && carrier.team !== player.team) {
    // Who presses? The closest opponent to the carrier.
    let closest = null, closestD = Infinity;
    for (const p of allPlayers) {
      if (p.team !== player.team || p.role === 'gk' || p.hasBall) continue;
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      if (d < closestD) { closestD = d; closest = p; }
    }
    if (closest === player) {
      movePlayerToward(player, carrier.x, carrier.y, SPEEDS.aiChase, dt);
      return;
    }
    // The rest close the passing lanes: stand between carrier and a teammate.
    const mates = allPlayers.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'gk');
    let mark = mates[0];
    let markD = Infinity;
    for (const m of mates) {
      const d = Math.hypot(m.x - player.x, m.y - player.y);
      if (d < markD) { markD = d; mark = m; }
    }
    if (mark) {
      const tx = (carrier.x + mark.x) / 2, ty = (carrier.y + mark.y) / 2;
      movePlayerToward(player, tx, ty, SPEEDS.walk, dt);
      return;
    }
  }
  // Loose ball: the nearest opponent chases it.
  if (!carrier) {
    let closest = null, closestD = Infinity;
    for (const p of allPlayers) {
      if (p.team !== player.team || p.role === 'gk') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < closestD) { closestD = d; closest = p; }
    }
    if (closest === player) {
      movePlayerToward(player, ball.x, ball.y, SPEEDS.aiChase, dt);
      return;
    }
  }
  const spot = shapePosition(player, ball, false);
  movePlayerToward(player, spot.x, spot.y, SPEEDS.walk * 0.8, dt);
}

// The goalkeeper: shuffle along the line tracking the ball, come out for a
// slow ball in the box, and dive across when a shot is flying at the goal.
export function stepGoalkeeper(gk, ball, dt) {
  const ownGoalX = gk.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  const inOwnHalf = gk.team === 'home' ? ball.x < PITCH.x + PITCH.w * 0.4 : ball.x > PITCH.x + PITCH.w * 0.6;
  const ballComing = ball.owner === null && ballSpeed(ball) > 260 &&
    ((gk.team === 'home' && ball.vx < 0) || (gk.team === 'away' && ball.vx > 0));
  if (ballComing && inOwnHalf) {
    // Dive: race the ball's line to cut it off.
    const t = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
    const interceptY = ball.y + ball.vy * Math.min(t, 0.8);
    movePlayerToward(gk, ownGoalX + (gk.team === 'home' ? 26 : -26), interceptY, SPEEDS.gk * 1.15, dt);
    return;
  }
  if (!ball.owner && inOwnHalf && Math.abs(ball.x - ownGoalX) < 190 && ball.z < 10) {
    movePlayerToward(gk, ball.x, ball.y, SPEEDS.gk, dt);
    return;
  }
  // Shuffle on the line: a step out, tracking the ball's height on the pitch.
  const lineX = ownGoalX + (gk.team === 'home' ? 24 : -24);
  const trackY = cy + (ball.y - cy) * 0.42;
  movePlayerToward(gk, lineX, trackY, SPEEDS.gk * 0.85, dt);
}

// Keep two players from standing inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
