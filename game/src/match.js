// Pocket Cup: the match. One state machine runs the whole game: title,
// kickoff, play, goal celebration, out-of-bounds restarts, and full time.
// It owns the score, the clock, possession, and switching the controlled
// player — the simulation (physics, players) lives in the other modules.

import { BALL, MATCH, PITCH, PLAYER, TEAMS, screenToPitch } from './config.js';
import { ballSpeed, kickBall, makeBall, placeBall, stepBall } from './physics.js';
import {
  closestPresser,
  keeperSave,
  makeTeam,
  stepAI,
  stepControlled,
  trySteal,
  tryTrap,
} from './players.js';

export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  OUT: 'out',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

export function makeMatch(random) {
  const home = makeTeam('home', true);
  const away = makeTeam('away', false);
  const ball = makeBall();
  return {
    random,
    home,
    away,
    ball,
    phase: PHASES.TITLE,
    phaseTime: 0, // seconds spent in the current phase
    clock: 0, // real seconds of play elapsed
    scoreHome: 0,
    scoreAway: 0,
    kickoffTeam: 'home', // who takes the next kickoff
    controlled: home[3], // the player you drive (a forward to start)
    controlledTeam: 'home',
    clickTarget: null,
    passTarget: null, // the teammate a pass is meant for; they run to meet it
    pausedFrom: null,
    goalScorer: null, // 'home' | 'away' while celebrating
    outKind: null, // 'kick-in' | 'goal-kick' | 'corner' while restarting
    outTeam: null, // who takes the restart
    outX: 0,
    outY: 0,
    switchCooldown: 0,
    message: '',
    messageTime: 0,
    particles: [], // confetti on a goal
    crowdExcite: 0, // 0..1, how hard the crowd is jumping
    stats: { passes: 0, shots: 0, steals: 0, goals: 0 },
  };
}

export function allPlayers(m) {
  return [...m.home, ...m.away];
}

export function teamOf(m, team) {
  return team === 'home' ? m.home : m.away;
}

export function otherTeam(team) {
  return team === 'home' ? 'away' : 'home';
}

// The clock the crowd sees: the real seconds map onto a 90-minute match.
export function clockText(m) {
  const total = (m.clock / MATCH.lengthSeconds) * MATCH.displayMinutes * 60;
  const mins = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function scoreText(m) {
  return `${m.scoreHome} - ${m.scoreAway}`;
}

function setPhase(m, phase) {
  m.phase = phase;
  m.phaseTime = 0;
}

function resetPositions(m, kickoffTeam) {
  // Everyone back to formation; the kickoff taker stands on the ball.
  for (const p of allPlayers(m)) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.min(100, p.stamina + 20);
    p.face = p.team === 'home' ? 0 : Math.PI;
  }
  placeBall(m.ball, PITCH.width / 2, PITCH.height / 2);
  const taker = kickoffTeam === 'home' ? m.home[3] : m.away[3];
  taker.x = PITCH.width / 2 - (kickoffTeam === 'home' ? 26 : -26);
  taker.y = PITCH.height / 2;
  taker.face = kickoffTeam === 'home' ? 0 : Math.PI;
  m.ball.owner = taker;
  m.ball.lastTouch = kickoffTeam;
  taker.hasBall = true;
  m.kickoffTeam = kickoffTeam;
  // You always play for the home team (Ember Foxes), even when the away
  // team kicks off — then you start as the forward nearest the ball.
  m.controlledTeam = 'home';
  m.controlled = kickoffTeam === 'home' ? taker : m.home[3];
  m.clickTarget = null;
}

export function startMatch(m) {
  m.scoreHome = 0;
  m.scoreAway = 0;
  m.clock = 0;
  m.stats = { passes: 0, shots: 0, steals: 0, goals: 0 };
  m.crowdExcite = 0;
  m.particles = [];
  resetPositions(m, 'home');
  setPhase(m, PHASES.KICKOFF);
  m.message = 'KICK OFF';
  m.messageTime = 1.4;
}

function goalScored(m, team) {
  if (team === 'home') m.scoreHome++;
  else m.scoreAway++;
  m.stats.goals++;
  m.goalScorer = team;
  m.crowdExcite = 1;
  m.message = 'GOAL!';
  m.messageTime = MATCH.goalPause;
  spawnConfetti(m, team);
  setPhase(m, PHASES.GOAL);
  if (m.scoreHome >= MATCH.winScore || m.scoreAway >= MATCH.winScore) {
    m.message = 'MERCY RULE — FULL TIME';
  }
}

function spawnConfetti(m, team) {
  const gx = team === 'home' ? PITCH.width - 30 : 30;
  const colors = ['#ffd23e', '#ffffff', TEAMS[team].shirt, '#7ec8ff', '#ff7ab8'];
  for (let i = 0; i < 90; i++) {
    m.particles.push({
      x: gx + (m.random() - 0.5) * 160,
      y: PITCH.height / 2 + (m.random() - 0.5) * 220,
      vx: (m.random() - 0.5) * 260,
      vy: -60 - m.random() * 220,
      life: 1.6 + m.random() * 0.9,
      color: colors[i % colors.length],
      size: 3 + m.random() * 4,
    });
  }
}

function stepParticles(m, dt) {
  for (const p of m.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    p.life -= dt;
  }
  m.particles = m.particles.filter((p) => p.life > 0);
  m.crowdExcite = Math.max(0, m.crowdExcite - dt * 0.35);
}

// The ball left the pitch without a goal: work out the restart from where
// it crossed and who touched it last.
function outOfBounds(m, ball) {
  const last = ball.lastTouch || 'home';
  const crossedLeft = ball.x < 0;
  const crossedRight = ball.x > PITCH.width;
  const crossedEnd = crossedLeft || crossedRight;
  const cy = PITCH.height / 2;
  const inMouthY = Math.abs(ball.y - cy) < PITCH.goalWidth / 2;
  if (crossedEnd && !inMouthY) {
    // Past the goal line but outside the mouth: a corner if the defence
    // touched it last, a goal kick if the attack did.
    const defending = crossedLeft ? 'home' : 'away';
    if (last === defending) {
      m.outKind = 'corner';
      m.outTeam = otherTeam(defending);
      m.outX = crossedLeft ? 30 : PITCH.width - 30;
      m.outY = ball.y < cy ? 30 : PITCH.height - 30;
    } else {
      m.outKind = 'goal-kick';
      m.outTeam = defending;
      m.outX = crossedLeft ? 150 : PITCH.width - 150;
      m.outY = cy + (ball.y < cy ? -60 : 60);
    }
  } else if (crossedEnd) {
    // Over the line inside the mouth but above the bar: a goal kick.
    const defending = crossedLeft ? 'home' : 'away';
    m.outKind = 'goal-kick';
    m.outTeam = defending;
    m.outX = crossedLeft ? 150 : PITCH.width - 150;
    m.outY = cy;
  } else {
    // A touchline: a kick-in to the team that did not touch it last.
    m.outKind = 'kick-in';
    m.outTeam = otherTeam(last);
    m.outX = Math.max(60, Math.min(PITCH.width - 60, ball.x));
    m.outY = ball.y < 0 ? PITCH.wallInset : PITCH.height - PITCH.wallInset;
  }
  m.message = m.outKind === 'kick-in' ? 'KICK-IN' : m.outKind === 'corner' ? 'CORNER' : 'GOAL KICK';
  m.messageTime = MATCH.outPause;
  placeBall(m.ball, m.outX, m.outY);
  // The restart taker jogs to the ball; play resumes on their touch.
  const taker = closestTo(teamOf(m, m.outTeam), m.outX, m.outY);
  taker.x = m.outX + (m.outTeam === 'home' ? -26 : 26);
  taker.y = m.outY;
  setPhase(m, PHASES.OUT);
}

function closestTo(players, x, y) {
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function switchToNearest(m) {
  // You always play for the home team: control switches to the home player
  // nearest the ball (never to an away player).
  const players = m.home.filter((p) => p.role !== 'gk');
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - m.ball.x, p.y - m.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  m.controlled = best;
  m.controlledTeam = 'home';
  m.switchCooldown = 0.5;
}

// Passing: pick the teammate best aligned with the direction you are
// moving or facing, and weight it toward players ahead of you.
export function bestPassTarget(m, passer) {
  const teammates = teamOf(m, passer.team).filter((p) => p !== passer);
  const dirX = Math.cos(passer.face);
  const dirY = Math.sin(passer.face);
  let best = null;
  let bestScore = -Infinity;
  for (const t of teammates) {
    const dx = t.x - passer.x;
    const dy = t.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * dirX + dy * dirY) / d; // 1 = straight ahead
    const lead = 0.55 + 0.45 * Math.max(0, align);
    const score = lead * 220 - d * 0.35 + (t.role === 'fw' ? 25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best || teammates[0];
}

function doPass(m, passer, targetX, targetY) {
  const aimed = targetX !== undefined;
  const target = aimed ? { x: targetX, y: targetY } : bestPassTarget(m, passer);
  const dx = target.x - passer.x;
  const dy = target.y - passer.y;
  const d = Math.hypot(dx, dy) || 1;
  // A chip lifts the ball over a defender's feet when the target is far.
  const chip = d > 320;
  kickBall(m.ball, Math.atan2(dy, dx), chip ? BALL.chipSpeed : BALL.passSpeed, chip ? BALL.chipLift : 0);
  m.ball.lastTouch = passer.team;
  passer.hasBall = false;
  m.stats.passes++;
  // A named teammate runs to meet the pass; a clicked spot has no receiver.
  m.passTarget = aimed ? null : target;
}

function doShoot(m, shooter) {
  const goalX = shooter.team === 'home' ? PITCH.width : 0;
  const cy = PITCH.height / 2;
  // Aim at the far post, biased by which way the shooter is moving.
  const aimY = cy + (shooter.face > 0 ? 34 : -34) * (Math.abs(Math.sin(shooter.face)) > 0.3 ? 1 : 0.4);
  const dx = goalX - shooter.x;
  const dy = aimY - shooter.y;
  kickBall(m.ball, Math.atan2(dy, dx), BALL.shotSpeed, BALL.shotLift);
  m.ball.lastTouch = shooter.team;
  shooter.hasBall = false;
  m.stats.shots++;
}

// The controlled player's actions, only while the match is live.
function handleActions(m, input) {
  const p = m.controlled;
  if (!p) return;
  if (input.switchPressed) {
    const mates = m.home.filter((q) => q.role !== 'gk' && q !== p);
    let best = mates[0];
    let bestD = Infinity;
    for (const q of mates) {
      const d = Math.hypot(q.x - m.ball.x, q.y - m.ball.y);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    m.controlled = best;
    return;
  }
  if (input.click) {
    m.clickTarget = screenToPitch(input.click.x, input.click.y);
    if (p.hasBall) {
      const tx = Math.max(30, Math.min(PITCH.width - 30, m.clickTarget.x));
      const ty = Math.max(30, Math.min(PITCH.height - 30, m.clickTarget.y));
      doPass(m, p, tx, ty);
      m.clickTarget = null;
    }
  }
  if (input.clickRight && p.hasBall) doShoot(m, p);
  if (input.shootPressed && p.hasBall) doShoot(m, p);
  if (input.passPressed && p.hasBall && !input.click) doPass(m, p);
}

// One frame of the match. `input` is the input state, `audio` the sounds.
export function stepMatch(m, input, audio, dt) {
  m.phaseTime += dt;
  if (m.messageTime > 0) m.messageTime -= dt;
  stepParticles(m, dt);
  if (m.switchCooldown > 0) m.switchCooldown -= dt;

  if (input.mutePressed && audio) audio.toggleMute();
  if (input.pausePressed && (m.phase === PHASES.PLAY || m.phase === PHASES.PAUSED)) {
    if (m.phase === PHASES.PLAY) {
      m.pausedFrom = PHASES.PLAY;
      setPhase(m, PHASES.PAUSED);
    } else {
      setPhase(m, m.pausedFrom || PHASES.PLAY);
    }
    if (audio) audio.click();
  }

  switch (m.phase) {
    case PHASES.TITLE: {
      // The title screen idles with the teams in formation and the ball
      // at the centre spot; Enter starts the match.
      if (input.enterPressed || input.passPressed) {
        startMatch(m);
        if (audio) {
          audio.unlock();
          audio.whistle(false);
        }
      }
      break;
    }
    case PHASES.KICKOFF: {
      if (m.phaseTime >= MATCH.kickoffPause) setPhase(m, PHASES.PLAY);
      break;
    }
    case PHASES.PLAY: {
      m.clock += dt;
      if (m.clock >= MATCH.lengthSeconds || m.scoreHome >= MATCH.winScore || m.scoreAway >= MATCH.winScore) {
        setPhase(m, PHASES.FULLTIME);
        m.message = m.scoreHome === m.scoreAway ? 'FULL TIME — A DRAW' : 'FULL TIME';
        m.messageTime = 0;
        if (audio) audio.whistle(true);
        break;
      }
      playStep(m, input, audio, dt);
      break;
    }
    case PHASES.GOAL: {
      if (m.scoreHome >= MATCH.winScore || m.scoreAway >= MATCH.winScore) {
        setPhase(m, PHASES.FULLTIME);
        m.message = 'FULL TIME';
        m.messageTime = 0;
        if (audio) audio.whistle(true);
        break;
      }
      if (m.phaseTime >= MATCH.goalPause) {
        const conceding = otherTeam(m.goalScorer);
        resetPositions(m, conceding);
        setPhase(m, PHASES.KICKOFF);
        m.message = 'KICK OFF';
        m.messageTime = 1.2;
      }
      break;
    }
    case PHASES.OUT: {
      // The taker jogs to the ball, then play resumes on their touch.
      const taker = closestTo(teamOf(m, m.outTeam), m.outX, m.outY);
      const d = Math.hypot(taker.x - m.outX, taker.y - m.outY);
      if (d > 30) {
        taker.x += ((m.outX - taker.x) / d) * PLAYER.runSpeed * dt;
        taker.y += ((m.outY - taker.y) / d) * PLAYER.runSpeed * dt;
        taker.face = Math.atan2(m.outY - taker.y, m.outX - taker.x);
      } else if (m.phaseTime >= MATCH.outPause) {
        taker.hasBall = true;
        m.ball.owner = taker;
        m.ball.lastTouch = m.outTeam;
        // You always play for the home team; after an away restart you take
        // the home player nearest the ball.
        m.controlledTeam = 'home';
        m.controlled = closestTo(m.home.filter((p) => p.role !== 'gk'), m.outX, m.outY);
        setPhase(m, PHASES.PLAY);
      }
      break;
    }
    case PHASES.FULLTIME: {
      if (input.enterPressed || input.passPressed) {
        startMatch(m);
        if (audio) audio.whistle(false);
      }
      break;
    }
    case PHASES.PAUSED: {
      break;
    }
  }
}

function playStep(m, input, audio, dt) {
  const ball = m.ball;
  const carrier = ball.owner;

  // Control stays with the home team: when you win the ball you drive the
  // carrier, when you lose it you switch to the home player nearest the ball.
  if (carrier && carrier.team === 'home' && carrier !== m.controlled && m.switchCooldown <= 0) {
    m.controlled = carrier;
    m.switchCooldown = 0.5;
  } else if ((!carrier || carrier.team === 'away') && m.switchCooldown <= 0) {
    const nearest = closestPresser(m.home, ball);
    if (nearest && nearest !== m.controlled && Math.hypot(nearest.x - ball.x, nearest.y - ball.y) < 160) {
      m.controlled = nearest;
      m.switchCooldown = 0.5;
    }
  }

  handleActions(m, input);

  // Move everyone: you drive one player, the other nine are AI. The
  // pressing defender is never the player you control — they hold where you
  // left them while a teammate does the pressing.
  const presserHome = closestPresser(m.home, ball, m.controlled);
  const presserAway = closestPresser(m.away, ball, null);
  for (const p of m.home) {
    if (p === m.controlled) stepControlled(p, input, dt, m.clickTarget);
    else stepAI(p, ball, carrier, 0, PITCH.width, dt, p === presserHome, m.passTarget);
  }
  for (const p of m.away) {
    if (p === m.controlled) stepControlled(p, input, dt, m.clickTarget);
    else stepAI(p, ball, carrier, PITCH.width, 0, dt, p === presserAway, m.passTarget);
  }

  // Steals and traps.
  if (carrier) {
    const foes = carrier.team === 'home' ? m.away : m.home;
    const thief = trySteal(carrier, foes, ball, dt);
    if (thief) {
      carrier.hasBall = false;
      ball.owner = thief;
      ball.lastTouch = thief.team;
      thief.hasBall = true;
      m.stats.steals++;
      m.passTarget = null;
      if (audio) audio.kick(0.5);
      if (m.switchCooldown <= 0) switchToNearest(m);
    }
  } else {
    const trapper = tryTrap(allPlayers(m), ball);
    if (trapper) {
      ball.owner = trapper;
      ball.lastTouch = trapper.team;
      trapper.hasBall = true;
      m.passTarget = null;
      if (audio) audio.bounce();
    }
  }

  // AI carriers make decisions too: a goalkeeper with the ball distributes
  // it at once instead of dribbling upfield, others shoot when close to
  // goal and pass when a defender is right on them. Without this they would
  // only dribble into the nearest defender and never threaten the goal.
  for (const p of allPlayers(m)) {
    if (p === m.controlled || !p.hasBall) continue;
    if (p.role === 'gk') {
      doPass(m, p);
      continue;
    }
    const goalX = p.team === 'home' ? PITCH.width : 0;
    const distGoal = Math.hypot(goalX - p.x, PITCH.height / 2 - p.y);
    const foes = p.team === 'home' ? m.away : m.home;
    const nearestFoe = closestTo(foes, p.x, p.y);
    const foeD = Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y);
    if (distGoal < 190) doShoot(m, p);
    else if (foeD < 42) doPass(m, p);
  }

  // The goalkeepers dive at fast shots.
  if (!ball.owner && ballSpeed(ball) > 430) {
    for (const gk of [m.home[0], m.away[0]]) {
      if (keeperSave(gk, ball)) {
        // Parried: the ball spills loose to the side, up in the air.
        const side = ball.y < PITCH.height / 2 ? 1 : -1;
        kickBall(ball, side > 0 ? Math.PI / 2.4 : -Math.PI / 2.4, 300, 160);
        m.stats.steals++;
        if (audio) audio.kick(0.7);
        break;
      }
    }
  }

  const result = stepBall(ball, dt);
  if (result === 'goal-home' || result === 'goal-away') {
    const team = result === 'goal-home' ? 'home' : 'away';
    if (ball.owner) ball.owner.hasBall = false;
    ball.owner = null;
    m.passTarget = null;
    goalScored(m, team);
    if (audio) {
      audio.cheer();
      audio.goalHorn();
      audio.whistle(true);
    }
  } else if (result === 'out') {
    if (ball.owner) ball.owner.hasBall = false;
    ball.owner = null;
    m.passTarget = null;
    outOfBounds(m, ball);
    if (audio) audio.whistle(false);
  }
}
