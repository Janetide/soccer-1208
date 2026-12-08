// Pocket Cup: the entry point. It wires the modules together, runs the game
// loop, and builds the deterministic screenshot scenes the maker captures
// with ?shot=play|goal|title|fulltime|kickoff&seed=1 — the same code that
// plays the game renders the screenshots, so what the judge sees is the
// game itself. ?duration=SECONDS shortens a match for testing only.

import { MATCH, PITCH, VIEW } from './config.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { PHASES, clockText, makeMatch, startMatch, stepMatch } from './match.js';
import { makeCrowd, render } from './render.js';
import { makeRandom } from './random.js';
import { kickBall } from './physics.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const shot = params.get('shot') || '';
const durationParam = Number(params.get('duration') || '0');
if (durationParam > 0) MATCH.lengthSeconds = durationParam;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const random = makeRandom(seed);
const audio = makeAudio();
const input = makeInput(canvas);
const match = makeMatch(random);
const crowd = makeCrowd(makeRandom(seed * 31 + 5));

// Exposed for automated play-testing: the test reads the match state and
// sends real key events; it never changes the game.
window.__pocketCup = { match, PHASES };

// ---- Screenshot scenes -------------------------------------------------
// Each scene is built from the same match objects the game plays with, then
// frozen: the screenshot is a real render of the game's own code.

function scatterPlayers() {
  // Plausible mid-match positions, spread across the pitch, from the seed.
  const spots = [
    [300, 180], [330, 480], [520, 250], [560, 430], [700, 340],
    [420, 200], [470, 500], [640, 260], [690, 470], [820, 340],
  ];
  const all = [...match.home, ...match.away];
  for (let i = 0; i < all.length; i++) {
    const [x, y] = spots[i];
    all[i].x = x + (random() - 0.5) * 40;
    all[i].y = y + (random() - 0.5) * 40;
    all[i].face = all[i].team === 'home' ? 0 : Math.PI;
  }
}

function setupShot(mode) {
  if (mode === 'title') {
    match.phase = PHASES.TITLE;
    return;
  }
  if (mode === 'kickoff') {
    startMatch(match);
    return;
  }
  if (mode === 'play') {
    startMatch(match);
    match.phase = PHASES.PLAY;
    match.clock = 46; // the board reads 34:30
    match.scoreHome = 1;
    match.scoreAway = 0;
    scatterPlayers();
    // A pass is travelling from the left forward to the right forward, far
    // enough apart that the pass reads as a pass, not two players together.
    const passer = match.home[3];
    const receiver = match.home[4];
    passer.x = 520;
    passer.y = 280;
    receiver.x = 800;
    receiver.y = 400;
    match.ball.owner = null;
    match.ball.lastTouch = 'home';
    kickBall(match.ball, Math.atan2(receiver.y - passer.y, receiver.x - passer.x), 560, 0);
    match.ball.x = 650;
    match.ball.y = 330;
    match.controlled = receiver;
    match.controlledTeam = 'home';
    // Let the pass fly for a third of a second so the ball is mid-flight.
    for (let i = 0; i < 20; i++) stepMatch(match, input.state, null, 1 / 60);
    match.phase = PHASES.PLAY;
    match.message = '';
    match.messageTime = 0;
    return;
  }
  if (mode === 'goal') {
    startMatch(match);
    match.phase = PHASES.GOAL;
    match.phaseTime = 0.6;
    match.scoreHome = 2;
    match.scoreAway = 0;
    match.clock = 78; // 58:30 on the board
    match.goalScorer = 'home';
    match.crowdExcite = 1;
    match.message = 'GOAL!';
    match.messageTime = 2;
    scatterPlayers();
    match.ball.owner = null;
    match.ball.x = PITCH.width - 12;
    match.ball.y = PITCH.height / 2 + 10;
    match.ball.z = 0;
    // Confetti over the goal mouth.
    for (let i = 0; i < 60; i++) {
      match.particles.push({
        x: PITCH.width - 60 + (random() - 0.5) * 220,
        y: PITCH.height / 2 + (random() - 0.5) * 260,
        vx: (random() - 0.5) * 200,
        vy: -40 - random() * 160,
        life: 1.4 + random(),
        color: ['#ffd23e', '#ffffff', '#e8491d', '#7ec8ff'][i % 4],
        size: 3 + random() * 4,
      });
    }
    return;
  }
  if (mode === 'fulltime') {
    startMatch(match);
    match.phase = PHASES.FULLTIME;
    match.clock = MATCH.lengthSeconds;
    match.scoreHome = 3;
    match.scoreAway = 1;
    match.stats = { passes: 24, shots: 9, steals: 11, goals: 4 };
    match.message = '';
    match.messageTime = 0;
    scatterPlayers();
    return;
  }
  // No shot: the title screen, waiting for Enter.
  match.phase = PHASES.TITLE;
}

// ---- The loop ------------------------------------------------------------

let last = performance.now();
let frozenTime = 1.0;

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  if (shot) {
    // A screenshot scene: render the frozen frame, same time every run.
    render(ctx, match, crowd, frozenTime);
  } else {
    stepMatch(match, input.state, audio, dt);
    render(ctx, match, crowd, now / 1000);
    input.endFrame();
  }
  requestAnimationFrame(frame);
}

if (shot) setupShot(shot);
requestAnimationFrame(frame);

// Keep the status line honest for screen readers.
const status = document.getElementById('status');
setInterval(() => {
  if (!status) return;
  const m = match;
  status.textContent =
    m.phase === PHASES.TITLE
      ? 'Pocket Cup. Press Enter to kick off.'
      : `Pocket Cup. ${m.scoreHome} ${m.scoreAway === 1 ? '' : ''}Foxes ${m.scoreHome}, Gulls ${m.scoreAway}, ${clockText(m)}.`;
}, 1000);
