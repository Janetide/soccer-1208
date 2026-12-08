// Pocket Cup: the players. Five a side: a goalkeeper, two defenders, two
// forwards. One outfield player is yours (the ring and arrow); the rest are
// driven by simple, readable AI: teammates spread into space and support the
// carrier, opponents press the carrier and fall back goal-side, goalkeepers
// track the ball along their line and dive at shots.

import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { ballSpeed, isTouchable } from './physics.js';

let NEXT_ID = 1;

export function makePlayer(team, role, x, y, number) {
  return {
    id: NEXT_ID++,
    team, // 'home' | 'away'
    role, // 'gk' | 'df' | 'fw'
    number,
    x,
    y,
    vx: 0,
    vy: 0,
    face: team === 'home' ? 0 : Math.PI, // which way the player is looking
    homeX: x, // formation anchor: the spot the player drifts back to
    homeY: y,
    stamina: 100,
    sprinting: false,
    stealTimer: 0,
    stealCooldown: 0,
    saveShot: -1, // the shotId the keeper already rolled a save for
    thinkTimer: Math.random() * PLAYER.aiReaction,
    targetX: x,
    targetY: y,
    hasBall: false,
  };
}

// The 5-a-side formation for one team. `attackRight` is true for the team
// attacking the right-hand goal (home) and false for the other.
export function makeTeam(team, attackRight) {
  const dir = attackRight ? 1 : -1;
  const cx = PITCH.width / 2;
  const cy = PITCH.height / 2;
  const gkX = attackRight ? 34 : PITCH.width - 34;
  const dfX = attackRight ? cx - 300 : cx + 300;
  const fwX = attackRight ? cx - 130 : cx + 130;
  const players = [
    makePlayer(team, 'gk', gkX, cy, 1),
    makePlayer(team, 'df', dfX, cy - 150, 4),
    makePlayer(team, 'df', dfX, cy + 150, 5),
    makePlayer(team, 'fw', fwX, cy - 110, 9),
    makePlayer(team, 'fw', fwX, cy + 110, 10),
  ];
  for (const p of players) {
    p.face = dir > 0 ? 0 : Math.PI;
  }
  return players;
}

export function formationSpots(team, attackRight) {
  return makeTeam(team, attackRight).map((p) => ({ x: p.homeX, y: p.homeY, role: p.role }));
}

function clampToPitch(p) {
  p.x = Math.max(18, Math.min(PITCH.width - 18, p.x));
  p.y = Math.max(18, Math.min(PITCH.height - 18, p.y));
}

function moveToward(p, tx, ty, dt, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return 0;
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.face = Math.atan2(dy, dx);
  return step;
}

function playerSpeed(p, sprinting, pressing) {
  let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.runSpeed;
  if (pressing) speed = Math.min(speed, PLAYER.pressSpeed);
  if (p.hasBall) speed = Math.min(speed, PLAYER.dribbleSpeed);
  if (p.stamina < PLAYER.exhaustedBelow && sprinting) speed *= 0.82;
  return speed;
}

function updateStamina(p, dt, sprinting) {
  p.sprinting = sprinting && p.stamina > 0;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRecover * dt);
}

// The controlled player: keyboard movement, sprint with stamina, and a
// click-to-run target from the mouse.
export function stepControlled(p, input, dt, clickTarget) {
  const wantSprint = input.sprint && (input.moveX !== 0 || input.moveY !== 0);
  updateStamina(p, dt, wantSprint);
  const speed = playerSpeed(p, wantSprint);
  if (input.moveX !== 0 || input.moveY !== 0) {
    p.x += input.moveX * speed * dt;
    p.y += input.moveY * speed * dt;
    p.face = Math.atan2(input.moveY, input.moveX);
    p.targetX = p.x;
    p.targetY = p.y;
  } else if (clickTarget) {
    const moved = moveToward(p, clickTarget.x, clickTarget.y, dt, speed);
    if (moved === 0) p.targetX = p.x;
  }
  clampToPitch(p);
}

// One AI player. `ball` is the ball, `carrier` the player who has it (or
// null), `myGoalX` the x of the goal this player defends, `theirGoalX` the
// goal it attacks, `isPresser` true when this player is the closest outfield
// player of its team to the ball, `passTarget` the teammate a pass is meant
// for (they run to meet it). Teammates and opponents share the same brain;
// the only difference is which side has the ball.
export function stepAI(p, ball, carrier, myGoalX, theirGoalX, dt, isPresser, passTarget) {
  p.thinkTimer -= dt;
  const myTeamHasBall = carrier && carrier.team === p.team;
  const iAmCarrier = carrier === p;

  if (p.thinkTimer <= 0) {
    p.thinkTimer = PLAYER.aiReaction;
    if (p.role === 'gk') {
      // The keeper lives on an arc in front of the goal and tracks the ball.
      const guardX = myGoalX < PITCH.width / 2 ? 52 : PITCH.width - 52;
      const trackY = PITCH.height / 2 + (ball.y - PITCH.height / 2) * 0.32;
      const press = ball.x < 330 || ball.x > PITCH.width - 330;
      p.targetX = press ? guardX + (myGoalX < PITCH.width / 2 ? 26 : -26) : guardX;
      p.targetY = Math.max(PITCH.height / 2 - 90, Math.min(PITCH.height / 2 + 90, trackY));
    } else if (iAmCarrier) {
      // With the ball: drive at the goal, veering away from the nearest foe.
      p.targetX = theirGoalX;
      p.targetY = PITCH.height / 2 + (p.y - PITCH.height / 2) * 0.4;
    } else if (myTeamHasBall) {
      // Support: push up into space, one runner ahead of the ball.
      const ahead = p.role === 'fw' ? 0.62 : 0.42;
      const spread = p.number % 2 === 0 ? -1 : 1;
      p.targetX = ball.x + (theirGoalX - ball.x) * ahead;
      p.targetY = Math.max(70, Math.min(PITCH.height - 70, ball.y + spread * 170));
    } else {
      // Defending: the closest outfield player presses, the rest go goal-side.
      p.targetX = p.homeX * 0.55 + myGoalX * 0.18 + ball.x * 0.27;
      p.targetY = p.homeY * 0.5 + ball.y * 0.5;
    }
  }

  // The pressing defender is the closest outfield player to the ball. A
  // loose ball is chased at where it will be, not where it is, and the
  // teammate a pass is meant for runs to meet it.
  const pressing = !myTeamHasBall && p.role !== 'gk' && isPresser;
  if (p === passTarget && !ball.owner) {
    p.targetX = ball.x + ball.vx * 0.35;
    p.targetY = ball.y + ball.vy * 0.35;
  } else if (pressing) {
    p.targetX = ball.x + ball.vx * 0.25;
    p.targetY = ball.y + ball.vy * 0.25;
  }
  const sprint = pressing || (iAmCarrier && Math.abs(theirGoalX - p.x) > 260);
  updateStamina(p, dt, sprint && p.stamina > 25);
  const speed = playerSpeed(p, p.sprinting, pressing);
  moveToward(p, p.targetX, p.targetY, dt, speed);
  clampToPitch(p);
}

// The closest outfield player of a team to the ball: the pressing defender.
// `exclude` is skipped — the player the human controls never presses on
// their own, or they would run off while the human is deciding.
export function closestPresser(teamPlayers, ball, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of teamPlayers) {
    if (p.role === 'gk' || p === exclude) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Stealing: an opponent pressed on the ball itself for long enough knocks
// it loose toward the presser's facing. The presser must reach the ball,
// not just the carrier's back — a dribbler can shield it. Returns the
// player who stole, or null.
export function trySteal(carrier, opponents, ball, dt) {
  if (!carrier) return null;
  for (const o of opponents) {
    if (o.stealCooldown > 0) {
      o.stealCooldown -= dt;
      continue;
    }
    const d = Math.hypot(o.x - carrier.x, o.y - carrier.y);
    if (d < PLAYER.stealRadius && isTouchable(ball)) {
      o.stealTimer += dt;
      if (o.stealTimer >= PLAYER.stealTime) {
        o.stealTimer = 0;
        o.stealCooldown = PLAYER.stealCooldown;
        return o;
      }
    } else {
      o.stealTimer = 0;
    }
  }
  return null;
}

// Trapping: a loose ball that reaches a player at low height and low speed
// is controlled by them. Returns the player who trapped it, or null.
export function tryTrap(players, ball) {
  if (ball.owner || !isTouchable(ball)) return null;
  if (ballSpeed(ball) > 640) return null;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PLAYER.trapRadius + BALL.radius) return p;
  }
  return null;
}

// A goalkeeper dive: when a fast shot arrives at the keeper's goal line,
// the keeper gets ONE roll at it. The odds come from how far the ball will
// cross the line from where the keeper stands: a ball straight at the
// keeper is saved often, one heading for the far post rarely is. Rolling
// at the line (not when the ball first comes near) is what makes that
// true — a keeper who stands on the ball's path still has to reach the
// corner it is heading for. Returns true when the keeper got a hand to it.
export function keeperSave(gk, ball) {
  if (!gk || gk.role !== 'gk') return false;
  if (ball.owner || !isTouchable(ball)) return false;
  if (ballSpeed(ball) < 430) return false;
  if (gk.saveShot === ball.shotId) return false; // already rolled this shot
  // Only the keeper of the goal the ball is heading for can save it.
  const goalX = gk.team === 'home' ? 0 : PITCH.width;
  const headingToGoal = (goalX === 0 && ball.vx < 0) || (goalX === PITCH.width && ball.vx > 0);
  if (!headingToGoal) return false;
  const distToLine = Math.abs(goalX - ball.x);
  if (distToLine > 70 || distToLine < 8) return false; // not there yet / past
  // Where the ball will cross the line, and how far across the keeper is.
  const t = distToLine / Math.abs(ball.vx);
  const crossY = ball.y + ball.vy * t;
  const reach = Math.abs(crossY - gk.y);
  gk.saveShot = ball.shotId;
  const saveChance = Math.max(0.08, 0.85 - reach / 55 - ballSpeed(ball) / 3000);
  return Math.random() < saveChance;
}

export { TEAMS };
