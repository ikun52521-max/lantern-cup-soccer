// game.js — Lantern Cup Soccer: match state machine, main loop, kickoffs,
// goals, half time, full time, and the screenshot presets (?shot=...).
import { CANVAS_W, CANVAS_H, PITCH, MATCH_SECONDS, HALF_SECONDS, TEAMS } from './config.js';
import { makeBall, resetBallToCentre, stepBall, carryBall } from './ball.js';
import { buildSide, stepControlled, doPass, doShoot, collectLooseBall } from './players.js';
import { stepTeammate, stepOpponent, stepGoalkeeper, separatePlayers } from './ai.js';
import { attachInput, consumeClick, moveVector, wantsSprint, keys, mouse } from './input.js';
import { unlockAudio, playWhistle, playFullTimeWhistle, playGoalCheer, playClick, playPost, toggleMute } from './audio.js';
import { makeCrowd, renderAll } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  phase: 'title', // title | play | goal | paused | halftime | fulltime
  phaseT: 0, // seconds spent in the current phase
  elapsed: 0, // match seconds played (0..180)
  half: 1,
  score: { home: 0, away: 0 },
  shots: { home: 0, away: 0 },
  possession: { home: 50, away: 50 },
  possessionTicks: { home: 0, away: 0 },
  scorers: {},
  topScorer: '—',
  ball: makeBall(),
  home: [],
  away: [],
  controlled: null,
  excitement: 0,
  lastGoalTeam: null,
  ui: { startButton: null, restartButton: null },
  time: 0,
};

const crowd = makeCrowd();
let kickoffTeam = 'home';

function setupSides() {
  // Home attacks right in half 1, left in half 2; away mirrors.
  const homeRight = state.half === 1;
  state.home = buildSide('home', homeRight);
  state.away = buildSide('away', !homeRight);
  for (const p of [...state.home, ...state.away]) p.hasBall = false;
}

function kickoff(team) {
  setupSides();
  resetBallToCentre(state.ball);
  const side = team === 'home' ? state.home : state.away;
  const striker = side.find((p) => p.role === 'fw');
  state.ball.owner = striker;
  state.ball.lastTouch = team;
  striker.hasBall = true;
  state.ball.x = striker.x;
  state.ball.y = striker.y;
  carryBall(state.ball, striker);
  state.controlled = team === 'home' ? striker : nearestHomeOutfield();
  state.phase = 'play';
  state.phaseT = 0;
}

function nearestHomeOutfield() {
  let best = null, bestD = Infinity;
  for (const p of state.home) {
    if (p.role === 'gk') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best || state.home[0];
}

function startMatch() {
  state.score = { home: 0, away: 0 };
  state.shots = { home: 0, away: 0 };
  state.possessionTicks = { home: 0, away: 0 };
  state.scorers = {};
  state.topScorer = '—';
  state.elapsed = 0;
  state.half = 1;
  kickoffTeam = 'home';
  state.excitement = 0;
  playWhistle(1);
  kickoff('home');
}

function restartMatch() { startMatch(); }

function goalKick(defendingTeam) {
  // A shot over the bar is out: the defending keeper takes a goal kick and
  // play carries straight on, instead of the ball bouncing back into play.
  for (const p of [...state.home, ...state.away]) p.hasBall = false;
  const side = defendingTeam === 'home' ? state.home : state.away;
  const gk = side.find((p) => p.role === 'gk');
  state.ball.owner = gk;
  state.ball.lastTouch = defendingTeam;
  gk.hasBall = true;
  carryBall(state.ball, gk);
  state.controlled = defendingTeam === 'home' ? gk : nearestHomeOutfield();
  playWhistle(1);
}

function onGoal(team) {
  state.score[team]++;
  state.lastGoalTeam = team;
  state.excitement = 1;
  const scorer = state.ball.lastTouch === team && state.controlled && state.controlled.team === team
    ? state.controlled : null;
  const name = scorer ? scorer.name : (team === 'home' ? 'Lantern FC' : 'Tidepool Rovers');
  state.scorers[name] = (state.scorers[name] || 0) + 1;
  state.topScorer = Object.entries(state.scorers).sort((a, b) => b[1] - a[1])[0][0];
  playGoalCheer();
  state.phase = 'goal';
  state.phaseT = 0;
}

function endHalf() {
  if (state.half === 1) {
    state.half = 2;
    state.phase = 'halftime';
    state.phaseT = 0;
    playWhistle(2);
  } else {
    state.phase = 'fulltime';
    state.phaseT = 0;
    playFullTimeWhistle();
    computePossession();
  }
}

function computePossession() {
  const total = state.possessionTicks.home + state.possessionTicks.away || 1;
  state.possession.home = Math.round((state.possessionTicks.home / total) * 100);
  state.possession.away = 100 - state.possession.home;
}

function switchControlIfNeeded() {
  if (state.ball.owner && state.ball.owner.team === 'home') {
    state.controlled = state.ball.owner;
    return;
  }
  if (state.phase !== 'play') return;
  // Defending or loose ball: control the nearest home outfielder to the ball.
  state.controlled = nearestHomeOutfield();
}

function stepPlay(dt) {
  state.elapsed += dt;
  if (state.elapsed >= MATCH_SECONDS) { state.elapsed = MATCH_SECONDS; endHalf(); return; }
  if (state.half === 1 && state.elapsed >= HALF_SECONDS) { state.elapsed = HALF_SECONDS; endHalf(); return; }

  const all = [...state.home, ...state.away];
  // The player you control.
  if (state.controlled && state.controlled.team === 'home') {
    stepControlled(state.controlled, moveVector(), wantsSprint(), state.ball, dt);
  }
  // Everyone else thinks.
  for (const p of state.home) {
    if (p === state.controlled) continue;
    if (p.role === 'gk') stepGoalkeeper(p, state.ball, dt);
    else stepTeammate(p, state.ball, state.home, dt);
  }
  for (const p of state.away) {
    stepOpponent(p, state.ball, all, dt);
  }
  separatePlayers(all);
  collectLooseBall(state.ball, all);
  const result = stepBall(state.ball, dt);
  if (result === 'homeGoal') onGoal('away'); // ball crossed home's line: away scores
  else if (result === 'awayGoal') onGoal('home');
  else if (result === 'overBar') goalKick(state.ball.x < PITCH.x + PITCH.w / 2 ? 'home' : 'away');
  else if (result === 'post') playPost();
  // Possession ticks, for the full-time stats.
  if (state.ball.owner) state.possessionTicks[state.ball.owner.team]++;
  else if (state.ball.lastTouch) state.possessionTicks[state.ball.lastTouch]++;
  state.excitement = Math.max(0, state.excitement - dt * 0.25);
  switchControlIfNeeded();
}

function onAction(action) {
  unlockAudio();
  if (action === 'mute') { toggleMute(); return; }
  if (action === 'confirm') {
    if (state.phase === 'title') { playClick(); startMatch(); }
    else if (state.phase === 'fulltime') { playClick(); restartMatch(); }
    return;
  }
  if (action === 'restart') {
    if (state.phase !== 'title') { playClick(); restartMatch(); }
    return;
  }
  if (action === 'pause') {
    if (state.phase === 'play') { state.phase = 'paused'; state.phaseT = 0; }
    else if (state.phase === 'paused') { state.phase = 'play'; state.phaseT = 0; }
    return;
  }
  if (state.phase !== 'play') return;
  if (action === 'pass' && state.controlled && state.controlled.hasBall) {
    const target = doPass(state.controlled, state.home, state.ball);
    if (target) state.controlled = target;
  }
  if (action === 'shoot' && state.controlled && state.controlled.hasBall) {
    const homeRight = state.half === 1;
    doShoot(state.controlled, state.ball, homeRight);
    state.shots.home++;
    switchControlIfNeeded();
  }
  if (action === 'aimPass' && state.controlled && state.controlled.hasBall) {
    const target = doPass(state.controlled, state.home, state.ball, mouse.x, mouse.y);
    if (target) state.controlled = target;
  }
}

function onClick(point) {
  unlockAudio();
  if (state.phase === 'title' && state.ui.startButton) {
    const b = state.ui.startButton;
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      playClick(); startMatch(); return;
    }
  }
  if (state.phase === 'fulltime' && state.ui.restartButton) {
    const b = state.ui.restartButton;
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      playClick(); restartMatch(); return;
    }
  }
  if (state.phase === 'play' && state.controlled && state.controlled.hasBall) {
    const target = doPass(state.controlled, state.home, state.ball, point.x, point.y);
    if (target) state.controlled = target;
  }
}

attachInput(canvas, onAction);

// ---- Screenshot presets: ?shot=title|play|goal|fulltime renders a real game state.
function applyShotPreset() {
  const shot = new URLSearchParams(location.search).get('shot');
  if (!shot) return;
  setupSides();
  if (shot === 'title') {
    state.phase = 'title';
    resetBallToCentre(state.ball);
    return;
  }
  if (shot === 'play') {
    state.phase = 'play';
    state.elapsed = 68.4; // 34:12 on the clock
    state.score = { home: 1, away: 0 };
    state.shots = { home: 4, away: 2 };
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w * 0.58;
    state.ball.y = PITCH.y + PITCH.h * 0.42;
    state.ball.vx = 260; state.ball.vy = -90; state.ball.vz = 60;
    const ember = state.home.find((p) => p.name === 'Ember');
    ember.x = state.ball.x - 40; ember.y = state.ball.y + 26;
    state.controlled = ember;
    return;
  }
  if (shot === 'goal') {
    state.phase = 'goal';
    state.phaseT = 0.6;
    state.half = 2;
    state.elapsed = 121; // 60:30 on the clock
    state.score = { home: 2, away: 1 };
    state.shots = { home: 7, away: 5 };
    state.lastGoalTeam = 'home';
    state.excitement = 1;
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w + 12;
    state.ball.y = PITCH.y + PITCH.h / 2 - 20;
    state.ball.z = 0;
    const ember = state.home.find((p) => p.name === 'Ember');
    ember.x = PITCH.x + PITCH.w - 120; ember.y = PITCH.y + PITCH.h / 2 - 30;
    state.controlled = ember;
    return;
  }
  if (shot === 'fulltime') {
    state.phase = 'fulltime';
    state.half = 2;
    state.elapsed = MATCH_SECONDS;
    state.score = { home: 3, away: 2 };
    state.shots = { home: 11, away: 8 };
    state.possession = { home: 54, away: 46 };
    state.topScorer = 'Ember (2)';
    resetBallToCentre(state.ball);
  }
}
setupSides();
state.controlled = state.home.find((p) => p.role === 'fw');
applyShotPreset();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  const click = consumeClick();
  if (click) onClick(click);
  if (state.phase === 'play') stepPlay(dt);
  else if (state.phase === 'goal') {
    state.phaseT += dt;
    state.excitement = Math.max(0.4, state.excitement - dt * 0.12);
    if (state.phaseT > 2.6) {
      kickoffTeam = state.lastGoalTeam === 'home' ? 'away' : 'home';
      kickoff(kickoffTeam);
    }
  } else if (state.phase === 'halftime') {
    state.phaseT += dt;
    if (state.phaseT > 3) kickoff(state.half === 2 ? 'away' : 'home');
  }
  renderAll(ctx, state, crowd, state.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
