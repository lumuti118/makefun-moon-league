// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// shapes and canvas text for the HUD and the panels. Text that holds a number is rebuilt only
// when the number changes, so a frame allocates nothing.
import { BALL, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 134, line: 34, bottom: 70 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const homeLabel = cachedLabel('MOON ');
  const awayLabel = cachedLabel('RIVAL ');
  const clockLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawEarth(state) {
    // Earth hangs in the black sky, its lit fraction set by the match seed.
    const ex = 1080;
    const ey = 58;
    const r = 28;
    context.fillStyle = PALETTE.earth;
    context.beginPath();
    context.arc(ex, ey, r, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.earthLand;
    context.beginPath();
    context.arc(ex - 10, ey - 8, 10, 0, Math.PI * 2);
    context.arc(ex + 12, ey + 10, 8, 0, Math.PI * 2);
    context.fill();
    const phase = state.earthPhase;
    context.fillStyle = 'rgba(5, 7, 13, 0.85)';
    context.beginPath();
    context.arc(ex + (phase - 0.5) * 2 * r, ey, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(ex, ey, r, 0, Math.PI * 2);
    context.stroke();
  }

  function drawField(state) {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawEarth(state);
    // Regolith.
    context.fillStyle = PALETTE.regolith;
    context.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    context.fillStyle = PALETTE.regolithDark;
    context.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, 8);
    // Pitch lines.
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    context.beginPath();
    context.moveTo((PITCH.left + PITCH.right) / 2, PITCH.top);
    context.lineTo((PITCH.left + PITCH.right) / 2, PITCH.bottom);
    context.stroke();
    context.beginPath();
    context.arc((PITCH.left + PITCH.right) / 2, (PITCH.top + PITCH.bottom) / 2, 62, 0, Math.PI * 2);
    context.stroke();
    // Craters: dark bowls with a lit rim — the slingshot.
    for (const c of state.craters) {
      context.fillStyle = PALETTE.crater;
      context.beginPath();
      context.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.craterRim;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(238, 241, 245, 0.25)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(c.x, c.y, c.r * 0.62, 0, Math.PI * 2);
      context.stroke();
    }
    // Goals: white frames with nets, open toward the pitch.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? -1 : 1;
      context.strokeStyle = PALETTE.text;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(gx, GOAL.mouthTop);
      context.lineTo(gx + dir * GOAL.depth, GOAL.mouthTop);
      context.lineTo(gx + dir * GOAL.depth, GOAL.mouthBottom);
      context.lineTo(gx, GOAL.mouthBottom);
      context.stroke();
      context.strokeStyle = 'rgba(238, 241, 245, 0.35)';
      context.lineWidth = 1;
      for (let y = GOAL.mouthTop + 15; y < GOAL.mouthBottom; y += 15) {
        context.beginPath();
        context.moveTo(gx, y);
        context.lineTo(gx + dir * GOAL.depth, y);
        context.stroke();
      }
    }
    // Players: astronauts, Moon gold vs Rival red, the captain ringed.
    for (const p of state.players) {
      context.fillStyle = p.team === 0 ? PALETTE.moonTeam : PALETTE.rivalTeam;
      context.beginPath();
      context.arc(p.x, p.y, 16, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#10131a';
      context.beginPath();
      context.arc(p.x + (p.team === 0 ? 5 : -5), p.y - 2, 6, 0, Math.PI * 2);
      context.fill();
      if (p.controlled) {
        context.strokeStyle = PALETTE.text;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(p.x, p.y, 22, 0, Math.PI * 2);
        context.stroke();
      }
    }
    // Ball: a shadow on the regolith, then the ball itself, higher when it flies.
    const b = state.ball;
    const lift = Math.min(1, b.z / 120);
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.beginPath();
    context.ellipse(b.x, b.y, BALL.radius * (1 - lift * 0.4), BALL.radius * 0.6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(b.x, b.y - b.z * 0.55, BALL.radius + lift * 2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#10131a';
    context.beginPath();
    context.arc(b.x - 3, b.y - b.z * 0.55 - 2, 2.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // The score is three pieces in three colours; each piece starts where the one
    // before it ends, measured, so the numbers never run into each other.
    const homeText = homeLabel(state.score);
    text(homeText, 24, 18, 30, PALETTE.moonTeam, 'left');
    const homeW = context.measureText(homeText).width;
    const dashX = 24 + homeW + 12;
    text('–', dashX, 18, 30, PALETTE.text, 'left');
    const dashW = context.measureText('–').width;
    text(awayLabel(state.conceded), dashX + dashW + 12, 18, 30, PALETTE.rivalTeam, 'left');
    text(clockLabel(clockText(state.clock)), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    text('MOON LEAGUE', FIELD.width - 24, 18, 22, PALETTE.muted, 'right');
    if (state.ball.bent) {
      text('SLINGSHOT!', FIELD.width / 2, 56, 24, PALETTE.bent, 'center');
    } else if (state.shieldFlash > 0) {
      text('NO BEND — NO GOAL', FIELD.width / 2, 56, 24, PALETTE.rivalTeam, 'center');
    } else {
      text('Bend it round a crater to score', FIELD.width / 2, 56, 20, PALETTE.muted, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.moonTeam, 'center');
  }

  const TITLE_LINES = [
    'Soccer on the Moon, where the ball never lands.',
    'One rule: a goal only counts when the ball curves',
    'around a crater rim. Bend it, then bury it.',
    'Move with arrows or W A S D. Kick with Space.',
  ];
  const PAUSED_LINES = ['The ball hangs in the low gravity, waiting.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('MOON LEAGUE', TITLE_LINES, 'Press Space or click to kick off');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      const result = state.score > state.conceded ? 'You win the Moon!' : state.score < state.conceded ? 'The Rival takes the Moon.' : 'A draw under Earthlight.';
      OVER_LINES[0] = `${result}  MOON ${state.score} – ${state.conceded} RIVAL`;
      OVER_LINES[1] = `Best ${best} goal${best === 1 ? '' : 's'} in a match`;
      drawPanel('Full time', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
