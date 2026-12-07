// config.js — every constant that shapes Lantern Cup Soccer: pitch, teams, timing.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch rectangle, in canvas pixels. The top strip holds the scoreboard.
export const PITCH = { x: 70, y: 110, w: 1140, h: 610 };
export const GOAL_MOUTH = 170; // height of the goal mouth, in pixels
export const GOAL_DEPTH = 34; // how deep the net sticks out past the line
export const CROSSBAR_Z = 46; // a ball above this height flies over the bar

export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 9;

// A full match lasts 180 real seconds, shown on the clock as 90 match minutes.
export const MATCH_SECONDS = 180;
export const HALF_SECONDS = MATCH_SECONDS / 2;
export const CLOCK_MINUTES = 90;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Lantern FC',
    short: 'LAN',
    kit: '#f5b301', // lantern gold
    trim: '#7a4d00',
    socks: '#f5b301',
    skinTones: ['#f2c89b', '#c98d5f', '#8a5a33', '#e8b98a'],
  },
  away: {
    key: 'away',
    name: 'Tidepool Rovers',
    short: 'TID',
    kit: '#0fa3a3', // tidepool teal
    trim: '#063f4d',
    socks: '#0fa3a3',
    skinTones: ['#f2c89b', '#c98d5f', '#8a5a33', '#e8b98a'],
  },
};

// Squad numbers and names (original, invented for this game).
export const SQUAD = [
  { num: 1, name: 'Ash', role: 'gk' },
  { num: 4, name: 'Bramble', role: 'df' },
  { num: 5, name: 'Wren', role: 'df' },
  { num: 9, name: 'Ember', role: 'fw' },
  { num: 11, name: 'Lumen', role: 'fw' },
];
export const AWAY_SQUAD = [
  { num: 1, name: 'Marlow', role: 'gk' },
  { num: 3, name: 'Kelp', role: 'df' },
  { num: 6, name: 'Pebble', role: 'df' },
  { num: 8, name: 'Current', role: 'fw' },
  { num: 10, name: 'Riptide', role: 'fw' },
];

// Formation home spots, as fractions of the pitch (x from own goal, y from top).
// Home attacks right in the first half; the away side mirrors this.
export const FORMATION = [
  { x: 0.06, y: 0.50 }, // GK
  { x: 0.28, y: 0.24 }, // DF
  { x: 0.28, y: 0.76 }, // DF
  { x: 0.58, y: 0.32 }, // FW
  { x: 0.58, y: 0.68 }, // FW
];

export const SPEEDS = {
  walk: 175,
  sprint: 265,
  dribble: 165,
  aiChase: 205,
  gk: 230,
};
export const STAMINA = {
  max: 100,
  sprintDrain: 26, // per second of sprinting
  regen: 13, // per second while not sprinting
  lowAt: 22, // below this, sprinting is refused
};
export const BALL = {
  friction: 0.62, // velocity kept per second while rolling
  stopSpeed: 12,
  passSpeed: 430,
  shootSpeed: 640,
  maxSpeed: 780,
  gravity: 900, // pulls a lifted ball back down
  bounceKeep: 0.45,
};
