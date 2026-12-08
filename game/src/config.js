// Pocket Cup: every tuning number in one place, so the match can be tuned
// without hunting through the simulation. Units are pitch units; the pitch
// is 1050 wide (x) by 680 tall (y), goals on the left and right ends.

export const PITCH = {
  width: 1050,
  height: 680,
  goalWidth: 132, // mouth, in pitch units
  goalDepth: 38, // how far the net sticks out past the line
  crossbarHeight: 64, // a ball higher than this over the line is not a goal
  wallInset: 22, // kick-ins are taken this far inside the touchline
};

export const MATCH = {
  lengthSeconds: 120, // real seconds of play = a full 90-minute match clock
  displayMinutes: 90, // the clock maps lengthSeconds onto 90:00
  kickoffPause: 1.2, // seconds the whistle holds before play restarts
  goalPause: 2.6, // celebration time after a goal before the next kickoff
  outPause: 0.9, // pause for a kick-in / goal kick / corner
  winScore: 5, // mercy rule: first to 5 ends the match early
};

export const PLAYER = {
  radius: 15,
  runSpeed: 235, // pitch units per second
  sprintSpeed: 330,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRecover: 13, // stamina per second while not sprinting
  exhaustedBelow: 15, // under this, sprinting barely helps
  dribbleSpeed: 218, // top speed while carrying the ball
  trapRadius: 20, // how close the ball must be to trap it
  stealTime: 0.8, // seconds pressed on a carrier before the ball pops loose
  stealRadius: 30, // a steal only counts this close to the ball itself
  stealCooldown: 0.9,
  pressSpeed: 265, // a pressing defender is quick, but cannot sprint through a carrier
  aiReaction: 0.12, // seconds between AI decisions
};

export const BALL = {
  radius: 10,
  friction: 430, // ground deceleration, units per second squared
  passSpeed: 560,
  shotSpeed: 820,
  chipSpeed: 480, // a lobbed pass travels slower but lifts the ball
  gravity: 980, // pulls a lifted ball back to the ground
  shotLift: 235, // upward velocity of a shot, so it rises over defenders
  chipLift: 300,
  maxZ: 170,
};

export const TEAMS = {
  home: {
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#e8491d',
    shorts: '#ffffff',
    socks: '#e8491d',
    trim: '#ffd23e',
  },
  away: {
    name: 'Harbor Gulls',
    short: 'GULL',
    shirt: '#1d6fe8',
    shorts: '#0d2b52',
    socks: '#ffffff',
    trim: '#7ec8ff',
  },
};

// View: the canvas is 1280x800; the pitch is drawn with stands around it.
// One camera maps pitch units to screen pixels, shared by the renderer and
// by the mouse (click-to-pass), so the two can never drift apart.
export const VIEW = { width: 1280, height: 800 };
const _scale = Math.min((VIEW.width - 140) / PITCH.width, (VIEW.height - 160) / PITCH.height);
export const CAMERA = {
  scale: _scale,
  ox: (VIEW.width - PITCH.width * _scale) / 2,
  oy: 90,
};
export function pitchToScreen(px, py) {
  return { x: CAMERA.ox + px * CAMERA.scale, y: CAMERA.oy + py * CAMERA.scale };
}
export function screenToPitch(sx, sy) {
  return { x: (sx - CAMERA.ox) / CAMERA.scale, y: (sy - CAMERA.oy) / CAMERA.scale };
}
