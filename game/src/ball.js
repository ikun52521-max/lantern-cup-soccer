// ball.js — the ball: position, lift (z), velocity, rolling friction and bounces.
import { BALL, PITCH, GOAL_MOUTH, CROSSBAR_Z, BALL_RADIUS } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0, // height above the turf; a shot that rises has z > 0
    vz: 0,
    vx: 0,
    vy: 0,
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null, // team key of the last player to touch it
    spin: 0,
  };
}

export function resetBallToCentre(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.z = 0; ball.vz = 0; ball.vx = 0; ball.vy = 0;
  ball.owner = null;
}

export function ballSpeed(ball) { return Math.hypot(ball.vx, ball.vy); }

export function kickBall(ball, tx, ty, speed, lift = 0) {
  const dx = tx - ball.x, dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const s = Math.min(speed, BALL.maxSpeed);
  ball.vx = (dx / d) * s;
  ball.vy = (dy / d) * s;
  ball.vz = lift;
  ball.owner = null;
}

// Roll the ball, apply lift gravity, and bounce it off the pitch edges.
// Returns 'homeGoal' | 'awayGoal' | 'overBar' | 'post' | null.
export function stepBall(ball, dt) {
  if (ball.owner) return null;
  const friction = Math.pow(BALL.friction, dt);
  ball.vx *= friction;
  ball.vy *= friction;
  if (ballSpeed(ball) < BALL.stopSpeed && ball.z === 0) { ball.vx = 0; ball.vy = 0; }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 120) { ball.vz = -ball.vz * BALL.bounceKeep; }
      else ball.vz = 0;
    }
  }
  ball.spin += ballSpeed(ball) * dt * 0.02;

  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL_MOUTH / 2 - BALL_RADIUS;
  const top = PITCH.y + BALL_RADIUS, bottom = PITCH.y + PITCH.h - BALL_RADIUS;
  const left = PITCH.x + BALL_RADIUS, right = PITCH.x + PITCH.w - BALL_RADIUS;

  // Goal mouths: a low ball crossing the line is a goal.
  if (ball.x < PITCH.x - 6 && inMouth && ball.z < CROSSBAR_Z) return 'homeGoal';
  if (ball.x > PITCH.x + PITCH.w + 6 && inMouth && ball.z < CROSSBAR_Z) return 'awayGoal';
  // Over the bar: a ball that crosses the line above the crossbar is out for
  // a goal kick — without this it fell through to the line clamp below and
  // bounced back into play, so a shot over the bar came back in.
  if (inMouth && ball.z >= CROSSBAR_Z &&
      (ball.x < PITCH.x - 6 || ball.x > PITCH.x + PITCH.w + 6)) return 'overBar';
  // Crossbar: a ball at bar height in the mouth clangs off the frame.
  if (inMouth && ball.z >= CROSSBAR_Z - 8 && ball.z < CROSSBAR_Z + 22 &&
      (ball.x < PITCH.x + 14 || ball.x > PITCH.x + PITCH.w - 14)) {
    ball.vx = -ball.vx * 0.4;
    ball.vz = Math.abs(ball.vz) * 0.5 + 60;
    return 'post';
  }
  // Goal posts: the two uprights at each mouth deflect the ball.
  for (const gy of [cy - GOAL_MOUTH / 2, cy + GOAL_MOUTH / 2]) {
    for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
      const dx = ball.x - gx, dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      if (d < BALL_RADIUS + 5 && d > 0.01) {
        ball.vx = (dx / d) * Math.max(120, ballSpeed(ball) * 0.5);
        ball.vy = (dy / d) * Math.max(120, ballSpeed(ball) * 0.5);
        return 'post';
      }
    }
  }
  // Touchlines and the goal line outside the mouth: bounce back in.
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.55; }
  if (ball.x < left && !inMouth) { ball.x = left; ball.vx = Math.abs(ball.vx) * 0.55; }
  if (ball.x > right && !inMouth) { ball.x = right; ball.vx = -Math.abs(ball.vx) * 0.55; }
  // A ball behind the line but outside the mouth (goal area) is pushed back out.
  if (ball.x < PITCH.x - BALL_RADIUS) { ball.x = PITCH.x - BALL_RADIUS; ball.vx = Math.abs(ball.vx) * 0.4; }
  if (ball.x > PITCH.x + PITCH.w + BALL_RADIUS) { ball.x = PITCH.x + PITCH.w + BALL_RADIUS; ball.vx = -Math.abs(ball.vx) * 0.4; }
  return null;
}

// While a player dribbles, the ball rides just ahead of their run.
export function carryBall(ball, player) {
  ball.x = player.x + player.faceX * (BALL_RADIUS + 12);
  ball.y = player.y + player.faceY * (BALL_RADIUS + 12);
  ball.z = 0; ball.vx = 0; ball.vy = 0;
}
