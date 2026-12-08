// Pocket Cup: the ball. It rolls on the ground with friction, and it can
// lift off it: a shot or a chipped pass gives it height (z), gravity pulls
// it back, and its shadow stays on the ground so a rising shot reads. The
// ball only counts as touchable while it is low; a ball over the crossbar
// height that crosses the goal line is not a goal.

import { BALL, PITCH } from './config.js';

export function makeBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    z: 0, // height above the ground
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it is loose
    lastTouch: null, // 'home' | 'away' | null, for kick-ins and corners
    spin: 0,
    shotId: 0, // counts kicks, so the keeper rolls one save per shot
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function isTouchable(ball) {
  return ball.z < 42;
}

// A kick: direction in radians, ground speed, and an upward lift for shots
// and chips. The ball leaves its owner and flies free.
export function kickBall(ball, angle, speed, lift) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift || 0;
  if (ball.z > BALL.maxZ) ball.z = BALL.maxZ;
  ball.shotId++;
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
}

// One simulation step. Returns 'goal-home' | 'goal-away' | 'out' | null:
// a goal when the ball crosses a goal line inside the mouth and under the
// bar, 'out' when it leaves the pitch anywhere else.
export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's feet, and never
    // past the lines — a carrier cannot push it out of bounds.
    const p = ball.owner;
    const a = p.face;
    ball.x = Math.max(0, Math.min(PITCH.width, p.x + Math.cos(a) * 20));
    ball.y = Math.max(0, Math.min(PITCH.height, p.y + Math.sin(a) * 20));
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -140) {
        ball.vz = -ball.vz * 0.32; // a small bounce off the turf
      } else {
        ball.vz = 0;
      }
    }
  }
  // Rolling friction on the ground only.
  if (ball.z === 0) {
    const sp = ballSpeed(ball);
    if (sp > 0) {
      const ns = Math.max(0, sp - BALL.friction * dt);
      ball.vx *= ns / sp;
      ball.vy *= ns / sp;
    }
  }
  ball.spin += ballSpeed(ball) * dt * 0.02;

  const half = PITCH.goalWidth / 2;
  const cy = PITCH.height / 2;
  const inMouth = Math.abs(ball.y - cy) < half;

  // Goal lines: the goal counts the instant the ball's centre crosses the
  // line inside the mouth and under the bar — not 38 units later, by which
  // time a ball aimed at the far post has drifted to the woodwork. Outside
  // the mouth the ball is out (goal kick or corner, decided by last touch).
  if (ball.x < 0) {
    if (inMouth && ball.z < PITCH.crossbarHeight) return 'goal-away';
    return 'out';
  }
  if (ball.x > PITCH.width) {
    if (inMouth && ball.z < PITCH.crossbarHeight) return 'goal-home';
    return 'out';
  }
  if (ball.y < 0 || ball.y > PITCH.height) return 'out';

  // The posts: two small circles at each mouth that knock the ball away.
  for (const gx of [0, PITCH.width]) {
    for (const gy of [cy - half, cy + half]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      if (d < BALL.radius + 6 && d > 0.01 && ball.z < 70) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.72;
          ball.vy *= 0.72;
        }
        ball.x = gx + nx * (BALL.radius + 6);
        ball.y = gy + ny * (BALL.radius + 6);
      }
    }
  }
  return null;
}
