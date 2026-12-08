// Pocket Cup: everything the eye sees, drawn on one canvas. The pitch with
// its mowing stripes and marked areas, the goals with nets, the crowd in the
// stands (it jumps when a goal goes in), the players with their numbers and
// the ring on the one you control, the ball with its shadow (the shadow
// stays on the ground, so a rising shot reads), and the scoreboard with the
// clock, the stamina bar and the banners. Nothing here changes the game —
// it only shows the match state the other modules own.

import { BALL, CAMERA, MATCH, PITCH, PLAYER, TEAMS, VIEW, pitchToScreen } from './config.js';
import { PHASES, clockText } from './match.js';

const CROWD_COLORS = ['#f5d76e', '#e8b4b8', '#a8d8ea', '#ffd23e', '#ffffff', '#ff9f43', '#c8a2c8'];

export function makeCrowd(random) {
  // Fixed seats in the stands, each with a colour and a jump phase, so the
  // crowd looks the same every time a scene is rendered from a seed.
  const crowd = [];
  function row(y, x0, x1, step) {
    for (let x = x0; x <= x1; x += step) {
      crowd.push({
        x,
        y,
        color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
        phase: random() * Math.PI * 2,
      });
    }
  }
  row(28, 40, 1240, 16);
  row(52, 40, 1240, 16);
  row(74, 40, 1240, 16);
  row(778, 40, 1240, 16);
  for (let y = 120; y <= 740; y += 16) {
    crowd.push({ x: 26, y, color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)], phase: random() * Math.PI * 2 });
    crowd.push({ x: 1254, y, color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)], phase: random() * Math.PI * 2 });
    crowd.push({ x: 50, y, color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)], phase: random() * Math.PI * 2 });
    crowd.push({ x: 1230, y, color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)], phase: random() * Math.PI * 2 });
  }
  return crowd;
}

function drawPitch(ctx) {
  const tl = pitchToScreen(0, 0);
  const br = pitchToScreen(PITCH.width, PITCH.height);
  const w = br.x - tl.x;
  const h = br.y - tl.y;
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(tl.x + (w / stripes) * i, tl.y, w / stripes + 1, h);
  }
  // Touchlines and halfway line.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(tl.x, tl.y, w, h);
  ctx.beginPath();
  ctx.moveTo(tl.x + w / 2, tl.y);
  ctx.lineTo(tl.x + w / 2, tl.y + h);
  ctx.stroke();
  // Centre circle and spot.
  const c = pitchToScreen(PITCH.width / 2, PITCH.height / 2);
  ctx.beginPath();
  ctx.arc(c.x, c.y, 78 * CAMERA.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
  for (const left of [true, false]) {
    const x0 = left ? 0 : PITCH.width;
    const s = left ? 1 : -1;
    const box = (bw, bh) => {
      const a = pitchToScreen(Math.min(x0, x0 + s * bw), PITCH.height / 2 - bh / 2);
      const b = pitchToScreen(Math.max(x0, x0 + s * bw), PITCH.height / 2 + bh / 2);
      ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    };
    box(150, 340);
    box(62, 190);
    const spot = pitchToScreen(x0 + s * 105, PITCH.height / 2);
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    for (const cy of [0, PITCH.height]) {
      const corner = pitchToScreen(x0, cy);
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, 14, left ? (cy === 0 ? 0 : -Math.PI / 2) : (cy === 0 ? Math.PI / 2 : Math.PI), left ? (cy === 0 ? Math.PI / 2 : 0) : (cy === 0 ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = PITCH.height / 2;
  const half = PITCH.goalWidth / 2;
  for (const left of [true, false]) {
    const gx = left ? 0 : PITCH.width;
    const s = left ? -1 : 1;
    const a = pitchToScreen(gx, cy - half);
    const b = pitchToScreen(gx, cy + half);
    const depth = pitchToScreen(gx + s * PITCH.goalDepth, cy);
    // The net: a light mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    const nx = Math.min(a.x, depth.x);
    ctx.fillRect(nx, a.y, Math.abs(depth.x - a.x), b.y - a.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = a.y + ((b.y - a.y) / 5) * i;
      ctx.beginPath();
      ctx.moveTo(nx, y);
      ctx.lineTo(Math.max(a.x, depth.x), y);
      ctx.stroke();
    }
    // The posts and crossbar, bright white so the mouth reads at a glance.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x, b.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function drawCrowd(ctx, crowd, excite, time) {
  for (const fan of crowd) {
    const jump = excite > 0 ? Math.abs(Math.sin(time * 9 + fan.phase)) * 9 * excite : 0;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, controlled, time) {
  const team = TEAMS[p.team];
  const s = pitchToScreen(p.x, p.y);
  const r = PLAYER.radius * CAMERA.scale;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(s.x + 2, s.y + r * 0.75, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ring and arrow on the player you control.
  if (p === controlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - r - 16 + bob);
    ctx.lineTo(s.x - 7, s.y - r - 27 + bob);
    ctx.lineTo(s.x + 7, s.y - r - 27 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt, shorts, head, number.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(s.x + Math.cos(p.face) * r * 0.32, s.y + Math.sin(p.face) * r * 0.32, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(r * 0.95)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), s.x, s.y + r * 0.02);
  // A tired player shows a small puff when sprinting on empty stamina.
  if (p.sprinting && p.stamina < PLAYER.exhaustedBelow) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `bold 11px Arial, sans-serif`;
    ctx.fillText('…', s.x, s.y - r - 8);
  }
}

function drawBall(ctx, ball) {
  const s = pitchToScreen(ball.x, ball.y);
  const r = BALL.radius * CAMERA.scale;
  const lift = ball.z * CAMERA.scale * 0.9;
  // A faint halo so the ball reads at a glance, even shrunk on a contact sheet.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(s.x, s.y - lift, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // The shadow stays on the ground: a shot that rises still reads.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 3, r * (1 - Math.min(0.5, ball.z / 300)), r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s.x, s.y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(s.x, s.y - lift, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  // Spin marks, so a rolling ball looks alive.
  ctx.strokeStyle = 'rgba(34,34,34,0.55)';
  ctx.beginPath();
  ctx.arc(s.x, s.y - lift, r * 0.68, ball.spin, ball.spin + 1.8);
  ctx.stroke();
}

function drawScoreboard(ctx, m) {
  const cx = VIEW.width / 2;
  const top = 8;
  ctx.fillStyle = 'rgba(10,16,28,0.88)';
  const w = 460;
  const h = 62;
  const x = cx - w / 2;
  ctx.beginPath();
  ctx.roundRect(x, top, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('FOX', x + 62, top + 22);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('GULL', x + w - 62, top + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(`${m.scoreHome}  :  ${m.scoreAway}`, cx, top + 24);
  ctx.font = '16px Arial, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(clockText(m), cx, top + 50);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('Ember Foxes', x + 62, top + 46);
  ctx.fillText('Harbor Gulls', x + w - 62, top + 46);
}

function drawStamina(ctx, m) {
  if (!m.controlled) return;
  const p = m.controlled;
  const x = 24;
  const y = VIEW.height - 34;
  const w = 210;
  const h = 12;
  ctx.fillStyle = 'rgba(10,16,28,0.75)';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 18, w + 16, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`YOU  #${p.number}   STAMINA`, x, y - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.roundRect(x, y + 2, w, h, 6);
  ctx.fill();
  const frac = Math.max(0, p.stamina / 100);
  ctx.fillStyle = frac > 0.4 ? '#37d67a' : frac > 0.15 ? '#ffd23e' : '#ff5a5a';
  ctx.beginPath();
  ctx.roundRect(x, y + 2, Math.max(8, w * frac), h, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '12px Arial, sans-serif';
  ctx.textAlign = 'right';
  // The hint sits over the bottom crowd row: give it a dark pill of its own
  // or the dots swallow the letters.
  const hint = 'WASD move · Space pass · X shoot · Shift sprint · Click pass · P pause';
  const hintW = ctx.measureText(hint).width;
  ctx.fillStyle = 'rgba(10,16,28,0.75)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 24 - hintW - 16, VIEW.height - 34, hintW + 16, 24, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(hint, VIEW.width - 32, VIEW.height - 22);
}

function drawBanner(ctx, m) {
  if (m.messageTime <= 0 || !m.message) return;
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2 - 40;
  ctx.save();
  ctx.globalAlpha = Math.min(1, m.messageTime * 2);
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,16,28,0.9)';
  ctx.strokeText(m.message, cx, cy);
  ctx.fillStyle = m.message === 'GOAL!' ? '#ffd23e' : '#ffffff';
  ctx.fillText(m.message, cx, cy);
  ctx.restore();
}

function drawTitle(ctx, m, time) {
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = VIEW.width / 2;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText('POCKET CUP', cx, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('Ember Foxes  vs  Harbor Gulls', cx, 320);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Five-a-side soccer. Two minutes, one cup. First to 5 wins early.', cx, 372);
  ctx.fillText('WASD / Arrows — move     Space — pass     X — shoot     Shift — sprint', cx, 420);
  ctx.fillText('Click the pitch — pass there     Right-click — shoot     Tab — switch player', cx, 452);
  ctx.fillText('P — pause     M — mute', cx, 484);
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('PRESS ENTER TO KICK OFF', cx, 570);
  ctx.globalAlpha = 1;
}

function drawFullTime(ctx, m) {
  ctx.fillStyle = 'rgba(8,12,24,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = VIEW.width / 2;
  const homeWon = m.scoreHome > m.scoreAway;
  const draw = m.scoreHome === m.scoreAway;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('FULL TIME', cx, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(`Ember Foxes  ${m.scoreHome} — ${m.scoreAway}  Harbor Gulls`, cx, 330);
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillStyle = draw ? '#ffffff' : homeWon ? '#ff8a5c' : '#7ec8ff';
  ctx.fillText(
    draw ? 'A draw — the cup is shared.' : homeWon ? 'The Foxes lift the cup!' : 'The Gulls take the cup.',
    cx,
    400,
  );
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText(
    `Passes ${m.stats.passes}   Shots ${m.stats.shots}   Steals ${m.stats.steals}   Goals ${m.stats.goals}`,
    cx,
    452,
  );
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', cx, 540);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,24,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 40);
}

// The whole frame: stands, pitch, goals, players, ball, confetti, HUD.
export function render(ctx, m, crowd, time) {
  ctx.fillStyle = '#12351d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, crowd, m.crowdExcite, time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Confetti falls behind the players so the pitch stays readable.
  for (const p of m.particles) {
    const s = pitchToScreen(p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillRect(s.x - p.size / 2, s.y - p.size / 2, p.size, p.size);
  }
  // Goalkeepers first so outfield players draw over them near the line.
  const players = [...m.home, ...m.away].sort((a, b) => (a.role === 'gk' ? -1 : 1) - (b.role === 'gk' ? -1 : 1));
  for (const p of players) drawPlayer(ctx, p, m.controlled, time);
  drawBall(ctx, m.ball);
  drawScoreboard(ctx, m);
  drawStamina(ctx, m);
  drawBanner(ctx, m);
  if (m.phase === PHASES.TITLE) drawTitle(ctx, m, time);
  if (m.phase === PHASES.FULLTIME) drawFullTime(ctx, m);
  if (m.phase === PHASES.PAUSED) drawPaused(ctx);
}
