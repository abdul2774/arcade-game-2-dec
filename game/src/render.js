// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A deep
// indigo night garden: twinkling stars, a small moon kept clear of the top-right HUD, grass
// silhouettes along the bottom, glowing neon rings, a firefly with a light trail, shadow wisps
// with red eyes. Canvas text for the HUD and the panels.
import { COMBO, FIELD, FONT, LIVES, MOON, PALETTE } from './config.js';
import { KIND_RING } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 660, line: 34, bottom: 76 };
const RING_COLORS = [PALETTE.ringGold, PALETTE.ringCyan, PALETTE.ringMagenta];
const PARTICLE_COLORS = [PALETTE.ringGold, PALETTE.ringCyan, PALETTE.ringMagenta, PALETTE.firefly, '#ff5f7a'];

/** Fixed stars and grass blades from a tiny local generator, so the sky never moves. */
function localRand(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const STAR_RAND = localRand(20261202);
const STARS = [];
for (let i = 0; i < 90; i += 1) {
  STARS.push({ x: STAR_RAND() * FIELD.width, y: STAR_RAND() * 560, r: 0.8 + STAR_RAND() * 1.6, phase: STAR_RAND() * Math.PI * 2 });
}
const BLADE_RAND = localRand(77);
const BLADES = [];
for (let x = 0; x < FIELD.width; x += 14) {
  BLADES.push({ x, h: 14 + BLADE_RAND() * 34, lean: (BLADE_RAND() - 0.5) * 16 });
}

function formatNumber(value) {
  return value.toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    view.ratio = ratio;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  /** CSS pixels over the canvas (what pointer events report) into field coordinates. */
  function toField(cssX, cssY) {
    return {
      x: (cssX * view.ratio - view.x) / view.scale,
      y: (cssY * view.ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function measure(value, size, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    return context.measureText(value).width;
  }

  /** A dark plate behind a HUD element, so a ring or wisp drifting past the top never sits on the text. */
  function plate(x, y, w, h) {
    context.fillStyle = 'rgba(6, 9, 26, 0.8)';
    context.fillRect(x, y, w, h);
  }

  /** A soft dark strip across the top of the sky, behind the field, so the HUD reads over the stars. */
  function drawHudStrip() {
    const strip = context.createLinearGradient(0, 0, 0, 104);
    strip.addColorStop(0, 'rgba(7, 10, 30, 0.55)');
    strip.addColorStop(1, 'rgba(7, 10, 30, 0)');
    context.fillStyle = strip;
    context.fillRect(0, 0, FIELD.width, 104);
  }

  function drawSky() {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawStars(elapsed) {
    for (let i = 0; i < STARS.length; i += 1) {
      const star = STARS[i];
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 1.4 + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe6ff';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawMoon() {
    context.save();
    context.shadowColor = '#cfd8ff';
    context.shadowBlur = 26;
    context.fillStyle = '#e8ecff';
    context.beginPath();
    context.arc(MOON.x, MOON.y, MOON.radius, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.fillStyle = 'rgba(160, 170, 210, 0.5)';
    context.beginPath();
    context.arc(MOON.x - 7, MOON.y - 4, 5, 0, Math.PI * 2);
    context.arc(MOON.x + 6, MOON.y + 7, 3.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawGrass() {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.grass;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let i = 0; i < BLADES.length; i += 1) {
      const blade = BLADES[i];
      context.lineTo(blade.x + blade.lean, FIELD.groundY - blade.h);
      context.lineTo(blade.x + 14, FIELD.groundY);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.lineTo(FIELD.width, FIELD.height);
    context.lineTo(0, FIELD.height);
    context.closePath();
    context.fill();
  }

  function drawItems(state) {
    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_RING) {
        const color = RING_COLORS[item.color];
        context.save();
        context.shadowColor = color;
        context.shadowBlur = 18;
        context.strokeStyle = color;
        context.lineWidth = 5;
        context.beginPath();
        context.arc(item.x, item.y, item.r, 0, Math.PI * 2);
        context.stroke();
        context.restore();
        context.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(item.x, item.y, item.r - 7, 0, Math.PI * 2);
        context.stroke();
      } else {
        context.save();
        context.shadowColor = '#7a3cff';
        context.shadowBlur = 16;
        context.fillStyle = PALETTE.wisp;
        context.beginPath();
        context.arc(item.x, item.y, item.r, 0, Math.PI * 2);
        context.fill();
        context.restore();
        const eyeY = item.y - item.r * 0.2;
        const eyeDX = item.r * 0.38;
        context.fillStyle = PALETTE.wispEye;
        context.beginPath();
        context.arc(item.x - eyeDX, eyeY, 3.4, 0, Math.PI * 2);
        context.arc(item.x + eyeDX, eyeY, 3.4, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#ffd7de';
        context.beginPath();
        context.arc(item.x - eyeDX + 1, eyeY - 1, 1.2, 0, Math.PI * 2);
        context.arc(item.x + eyeDX + 1, eyeY - 1, 1.2, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawParticles(state) {
    const particles = state.particles;
    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = PARTICLE_COLORS[p.color];
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawFirefly(state) {
    const fly = state.firefly;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (fly.invulnerable > 0 && Math.floor(fly.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.shadowColor = PALETTE.firefly;
    context.shadowBlur = 24;
    context.fillStyle = PALETTE.firefly;
    context.beginPath();
    context.arc(fly.x, fly.y, fly.radius, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.fillStyle = PALETTE.fireflyCore;
    context.beginPath();
    context.arc(fly.x, fly.y, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 255, 255, 0.9)';
    context.beginPath();
    context.arc(fly.x - 2, fly.y - 2, 2.2, 0, Math.PI * 2);
    context.fill();
  }

  function drawField(state) {
    drawSky();
    drawStars(state.elapsed);
    drawMoon();
    drawGrass();
    drawHudStrip();
    drawItems(state);
    drawParticles(state);
    drawFirefly(state);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score big at top-centre, combo beneath it.
    const scoreText = `SCORE ${formatNumber(state.score)}`;
    const scoreW = measure(scoreText, 34, '700') + 28;
    plate(FIELD.width / 2 - scoreW / 2, 10, scoreW, 46);
    text(scoreText, FIELD.width / 2, 14, 34, PALETTE.gold, 'center', '700');
    const comboText = `COMBO ×${state.multiplier.toFixed(1)}`;
    const comboW = measure(comboText, 20, '700') + 24;
    plate(FIELD.width / 2 - comboW / 2, 54, comboW, 28);
    text(comboText, FIELD.width / 2, 58, 20, state.multiplier > 1 ? PALETTE.ringCyan : PALETTE.muted, 'center', '700');
    if (state.comboTimer > 0) {
      const barW = 130;
      const barX = (FIELD.width - barW) / 2;
      context.fillStyle = 'rgba(255, 255, 255, 0.18)';
      context.fillRect(barX, 86, barW, 6);
      context.fillStyle = PALETTE.ringCyan;
      context.fillRect(barX, 86, barW * Math.max(0, state.comboTimer / COMBO.window), 6);
    }
    // Lives top-left as glowing dots; lost lives dim.
    plate(14, 10, 132, 60);
    text('LIVES', 24, 16, 17, PALETTE.muted, 'left', '700');
    for (let life = 0; life < LIVES; life += 1) {
      const cx = 36 + life * 28;
      const cy = 52;
      if (life < state.lives) {
        context.save();
        context.shadowColor = PALETTE.firefly;
        context.shadowBlur = 12;
        context.fillStyle = PALETTE.firefly;
        context.beginPath();
        context.arc(cx, cy, 9, 0, Math.PI * 2);
        context.fill();
        context.restore();
      } else {
        context.strokeStyle = 'rgba(154, 163, 199, 0.5)';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(cx, cy, 9, 0, Math.PI * 2);
        context.stroke();
      }
    }
    // Wave top-right with a progress bar and the ring count beneath it.
    const waveText = `WAVE ${state.wave}`;
    const waveW = measure(waveText, 28, '700') + 28;
    const barW = 150;
    const barX = FIELD.width - 24 - barW;
    const plateLeft = Math.min(FIELD.width - 24 - waveW, barX) - 10;
    plate(plateLeft, 8, FIELD.width - 14 - plateLeft, 88);
    text(waveText, FIELD.width - 24, 14, 28, PALETTE.text, 'right', '700');
    context.fillStyle = 'rgba(255, 255, 255, 0.18)';
    context.fillRect(barX, 52, barW, 8);
    context.fillStyle = PALETTE.ringGold;
    context.fillRect(barX, 52, barW * Math.min(1, state.collected / state.quota), 8);
    text(`${state.collected}/${state.quota} RINGS`, FIELD.width - 24, 66, 16, PALETTE.muted, 'right', '700');
  }

  function drawBanner(state) {
    if (state.banner === null) return;
    context.textBaseline = 'alphabetic';
    context.save();
    context.globalAlpha = Math.min(1, state.banner.t);
    context.shadowColor = PALETTE.ringGold;
    context.shadowBlur = 22;
    text(state.banner.text, FIELD.width / 2, 200, 40, PALETTE.gold, 'center', '800');
    context.restore();
  }

  function drawPanel(title, lines, prompt, titleColor, bigIndex) {
    const bigExtra = bigIndex === undefined ? 0 : 20;
    const height = 96 + lines.length * PANEL.line + bigExtra + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4, 6, 20, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, titleColor || PALETTE.text, 'center', '800');
    let lineY = y + 118;
    for (let index = 0; index < lines.length; index += 1) {
      if (index === bigIndex) {
        text(lines[index], FIELD.width / 2, lineY, 40, PALETTE.gold, 'center', '800');
        lineY += PANEL.line + 20;
      } else {
        text(lines[index], FIELD.width / 2, lineY, 21, PALETTE.muted, 'center');
        lineY += PANEL.line;
      }
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.ringGold, 'center', '700');
  }

  const TITLE_LINES = [
    'Fly the firefly through the neon rings — each one scores.',
    'Arrows / WASD or mouse to steer. Space to start, P to pause.',
    'Shadow wisps cost a life. Clear each wave\u2019s ring quota.',
    '',
  ];
  const PAUSED_LINES = ['The rings will wait for you.'];
  const OVER_LINES = ['', '', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = `Best score ${formatNumber(best)}`;
      drawPanel('NEON HARVEST RUN', TITLE_LINES, 'Press Space or click to start', PALETTE.gold);
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `FINAL SCORE  ${formatNumber(state.score)}`;
      OVER_LINES[1] = `Best wave ${state.bestWave}   •   Rings collected ${state.totalRings}`;
      OVER_LINES[2] = `Best score ${formatNumber(Math.max(best, state.score))}`;
      OVER_LINES[3] = '';
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to play again', '#ff5f7a', 0);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
