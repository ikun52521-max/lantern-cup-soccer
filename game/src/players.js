// players.js — the footballers: building a side, running, sprinting on stamina,
// and the controlled player's pass and shoot.
import { PLAYER_RADIUS, PITCH, FORMATION, SPEEDS, STAMINA, TEAMS, SQUAD, AWAY_SQUAD, BALL } from './config.js';
import { kickBall, carryBall, ballSpeed } from './ball.js';
import { playKick, playPass } from './audio.js';

export function buildSide(teamKey, attackingRight) {
  const team = TEAMS[teamKey];
  const squad = teamKey === 'home' ? SQUAD : AWAY_SQUAD;
  return squad.map((member, i) => {
    const f = FORMATION[i];
    // Away mirrors the formation so both sides line up against each other.
    const fx = attackingRight ? f.x : 1 - f.x;
    return {
      team: teamKey,
      num: member.num,
      name: member.name,
      role: member.role,
      x: PITCH.x + fx * PITCH.w,
      y: PITCH.y + f.y * PITCH.h,
      homeX: PITCH.x + fx * PITCH.w,
      homeY: PITCH.y + f.y * PITCH.h,
      faceX: attackingRight ? 1 : -1,
      faceY: 0,
      stamina: STAMINA.max,
      sprinting: false,
      tackleCooldown: 0,
      hasBall: false,
      speed: SPEEDS.walk,
    };
  });
}

export function movePlayerToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  const step = Math.min(d, speed * dt);
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  player.faceX = dx / d;
  player.faceY = dy / d;
  clampToPitch(player);
}

export function clampToPitch(player) {
  player.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.w - PLAYER_RADIUS, player.x));
  player.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.h - PLAYER_RADIUS, player.y));
}

// Move the controlled player with the keys; sprinting drains stamina.
export function stepControlled(player, mv, sprintKey, ball, dt) {
  const wantsSprint = sprintKey && player.stamina > STAMINA.lowAt;
  player.sprinting = wantsSprint && (mv.x !== 0 || mv.y !== 0);
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
  }
  const base = player.hasBall ? SPEEDS.dribble : SPEEDS.walk;
  const speed = player.sprinting ? SPEEDS.sprint : base;
  player.speed = speed;
  if (mv.x !== 0 || mv.y !== 0) {
    player.x += mv.x * speed * dt;
    player.y += mv.y * speed * dt;
    player.faceX = mv.x;
    player.faceY = mv.y;
    clampToPitch(player);
  }
  if (player.hasBall && ball.owner === player) carryBall(ball, player);
}

// Pick the teammate best placed to receive a pass in direction (dx, dy).
export function bestPassTarget(passer, teammates, dx, dy) {
  let best = null, bestScore = -Infinity;
  const dl = Math.hypot(dx, dy) || 1;
  for (const mate of teammates) {
    if (mate === passer || mate.role === 'gk') continue;
    const mx = mate.x - passer.x, my = mate.y - passer.y;
    const dist = Math.hypot(mx, my);
    if (dist < 30) continue;
    const align = (mx * dx + my * dy) / (dist * dl); // 1 = straight ahead
    const score = align * 2 - dist / 900 + (mate.role === 'fw' ? 0.15 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// Pass to a teammate; the receiver becomes the new controlled player.
export function doPass(passer, teammates, ball, aimX, aimY) {
  let target = null;
  if (aimX !== undefined) {
    target = bestPassTarget(passer, teammates, aimX - passer.x, aimY - passer.y);
  } else {
    target = bestPassTarget(passer, teammates, passer.faceX, passer.faceY);
  }
  if (!target) return null;
  // Lead the receiver slightly so the pass travels to where they are running.
  const leadX = target.x + target.faceX * 26;
  const leadY = target.y + target.faceY * 26;
  const dist = Math.hypot(leadX - ball.x, leadY - ball.y);
  const speed = Math.min(BALL.passSpeed, 300 + dist * 0.55);
  kickBall(ball, leadX, leadY, speed, 0);
  ball.lastTouch = passer.team;
  passer.hasBall = false;
  playPass();
  return target;
}

// Shoot at the opposing goal: aim for a corner, lift the ball a little.
export function doShoot(shooter, ball, attackingRight) {
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const dist = Math.hypot(goalX - ball.x, cy - ball.y);
  const corner = (Math.random() < 0.5 ? -1 : 1) * (38 + Math.random() * 26);
  const aimY = cy + corner;
  const power = Math.min(1, 0.55 + dist / 900);
  const lift = 120 + Math.random() * 130 + power * 90; // shots rise off the turf
  kickBall(ball, goalX, aimY, BALL.shootSpeed * (0.8 + power * 0.25), lift);
  ball.lastTouch = shooter.team;
  shooter.hasBall = false;
  playKick(power);
  return { x: goalX, y: aimY };
}

// A defender's tackle: win the ball only when close and the cooldown is clear.
export function tryTackle(defender, ball, dt) {
  defender.tackleCooldown = Math.max(0, defender.tackleCooldown - dt);
  if (!ball.owner || ball.owner.team === defender.team) return false;
  if (defender.tackleCooldown > 0) return false;
  const d = Math.hypot(ball.owner.x - defender.x, ball.owner.y - defender.y);
  if (d < PLAYER_RADIUS + 16) {
    defender.tackleCooldown = 0.9;
    const carrier = ball.owner;
    carrier.hasBall = false;
    ball.owner = defender;
    ball.lastTouch = defender.team;
    defender.hasBall = true;
    carryBall(ball, defender);
    playKick(0.4);
    return true;
  }
  return false;
}

// Give the ball to the nearest player when it is loose and slow.
export function collectLooseBall(ball, players) {
  if (ball.owner || ball.z > 20 || ballSpeed(ball) > 90) return null;
  let best = null, bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best && bestD < PLAYER_RADIUS + BALL_RADIUS + 4) {
    ball.owner = best;
    ball.lastTouch = best.team;
    best.hasBall = true;
    carryBall(ball, best);
    return best;
  }
  return null;
}
