// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A neon night
// garden: gradient sky, stars, glowing rings and wisps, a firefly with a light trail. Canvas text
// for the HUD and the panels; text that holds a number is rebuilt only when the number changes.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_RING, RING_COLORS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 16;
const LIFE_GAP = 10;

const RING_FILL = { gold: PALETTE.ringGold, cyan: PALETTE.ringCyan, magenta: PALETTE.ringMagenta };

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

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const bestWaveLabel = cachedLabel('BEST WAVE ');
  const ringsLabel = cachedLabel('RINGS ');
  let skyGradient = null;
  let groundGradient = null;

  // The stars are fixed at boot, so the night sky never shimmers between frames.
  const stars = [];
  let starSeed = 1234567;
  function nextStar() {
    starSeed = (starSeed * 1103515245 + 12345) & 0x7fffffff;
    return starSeed / 0x7fffffff;
  }
  for (let index = 0; index < 110; index += 1) {
    stars.push({ x: nextStar() * FIELD.width, y: nextStar() * 560, r: 0.6 + nextStar() * 1.5, tw: nextStar() * Math.PI * 2 });
  }
  // Grass blades along the ground, fixed at boot.
  const grass = [];
  for (let index = 0; index < 90; index += 1) {
    grass.push({ x: nextStar() * FIELD.width, h: 14 + nextStar() * 34, lean: (nextStar() - 0.5) * 18 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    skyGradient.addColorStop(0, PALETTE.skyTop);
    skyGradient.addColorStop(1, PALETTE.skyBottom);
    groundGradient = context.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    groundGradient.addColorStop(0, PALETTE.ground);
    groundGradient.addColorStop(1, '#0a0e22');
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, radius, color, alpha) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = alpha;
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawSky(now) {
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let index = 0; index < stars.length; index += 1) {
      const star = stars[index];
      context.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(now / 900 + star.tw));
      context.fillStyle = PALETTE.star;
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // A low moon, dim and far away, kept clear of the wave HUD at the top-right.
    glowCircle(1090, 205, 56, '#cfd8ff', 0.22);
    context.fillStyle = '#e8edff';
    context.beginPath();
    context.arc(1090, 205, 22, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.strokeStyle = PALETTE.grass;
    context.lineWidth = 2;
    context.beginPath();
    for (let index = 0; index < grass.length; index += 1) {
      const blade = grass[index];
      context.moveTo(blade.x, FIELD.height);
      context.quadraticCurveTo(blade.x + blade.lean, FIELD.height - blade.h * 0.6, blade.x + blade.lean * 1.6, FIELD.height - blade.h);
    }
    context.stroke();
  }

  function drawItems(state, now) {
    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_RING) {
        const color = RING_FILL[RING_COLORS[item.color]];
        const pulse = 1 + 0.08 * Math.sin(item.phase * 2);
        glowCircle(item.x, item.y, item.radius * 2.1, color, 0.35);
        context.strokeStyle = color;
        context.lineWidth = 5;
        context.beginPath();
        context.arc(item.x, item.y, item.radius * pulse, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = color;
        context.beginPath();
        context.arc(item.x, item.y, 5, 0, Math.PI * 2);
        context.fill();
      } else {
        glowCircle(item.x, item.y, item.radius * 2, '#8a5cf6', 0.3);
        const gradient = context.createRadialGradient(item.x, item.y, 0, item.x, item.y, item.radius);
        gradient.addColorStop(0, PALETTE.wisp);
        gradient.addColorStop(1, PALETTE.wispCore);
        context.fillStyle = gradient;
        context.beginPath();
        context.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        context.fill();
        // Two red eyes, watching the firefly.
        const look = Math.atan2(state.player.y - item.y, state.player.x - item.x);
        const ex = Math.cos(look) * 3;
        const ey = Math.sin(look) * 3;
        context.fillStyle = PALETTE.wispEye;
        context.beginPath();
        context.arc(item.x - item.radius * 0.38 + ex, item.y - item.radius * 0.25 + ey, 3.4, 0, Math.PI * 2);
        context.arc(item.x + item.radius * 0.38 + ex, item.y - item.radius * 0.25 + ey, 3.4, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawParticles(state) {
    const particles = state.particles;
    for (let index = 0; index < particles.length; index += 1) {
      const spark = particles[index];
      if (!spark.active) continue;
      const color = spark.color === 3 ? PALETTE.firefly : RING_FILL[RING_COLORS[spark.color]] ?? PALETTE.wispEye;
      context.globalAlpha = Math.max(0, spark.life / spark.max);
      context.fillStyle = color;
      context.beginPath();
      context.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlayer(state, now) {
    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable !== 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    glowCircle(player.x, player.y, 54, PALETTE.fireflyGlow, 0.5);
    // Wings, fluttering.
    const flap = Math.sin(player.wing) * 0.5;
    context.fillStyle = 'rgba(220, 240, 255, 0.55)';
    context.beginPath();
    context.ellipse(player.x - 8, player.y - 12 - flap * 4, 10, 5 + flap * 3, -0.6, 0, Math.PI * 2);
    context.ellipse(player.x + 8, player.y - 12 - flap * 4, 10, 5 + flap * 3, 0.6, 0, Math.PI * 2);
    context.fill();
    // Body: a warm glowing firefly.
    context.fillStyle = PALETTE.firefly;
    context.beginPath();
    context.ellipse(player.x, player.y, 11, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a5b00';
    context.beginPath();
    context.arc(player.x - 4, player.y - 4, 2, 0, Math.PI * 2);
    context.arc(player.x + 4, player.y - 4, 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score, big, at the top centre.
    text(scoreLabel(state.score), FIELD.width / 2, 16, 34, PALETTE.text, 'center');
    if (state.combo > 1) {
      text(`COMBO x${state.multiplier.toFixed(1)}`, FIELD.width / 2, 56, 20, PALETTE.banner, 'center');
      context.fillStyle = 'rgba(255, 209, 102, 0.35)';
      context.fillRect(FIELD.width / 2 - 60, 82, 120, 4);
      context.fillStyle = PALETTE.banner;
      context.fillRect(FIELD.width / 2 - 60, 82, 120 * (state.comboTimer / 4), 4);
    }
    // Lives, counted in the top-left corner.
    text('LIVES', 24, 20, 20, PALETTE.muted, 'left');
    for (let life = 0; life < LIVES; life += 1) {
      const x = 30 + life * (LIFE_SIZE + LIFE_GAP);
      const y = 52;
      if (life < state.lives) {
        glowCircle(x, y, LIFE_SIZE, PALETTE.fireflyGlow, 0.5);
        context.fillStyle = PALETTE.firefly;
      } else {
        context.fillStyle = '#2c3350';
      }
      context.beginPath();
      context.arc(x, y, LIFE_SIZE / 2, 0, Math.PI * 2);
      context.fill();
    }
    // Wave number and its progress, top-right.
    text(waveLabel(state.wave), FIELD.width - 24, 20, 28, PALETTE.text, 'right');
    const barWidth = 150;
    const barX = FIELD.width - 24 - barWidth;
    context.fillStyle = 'rgba(255, 255, 255, 0.14)';
    context.fillRect(barX, 56, barWidth, 8);
    context.fillStyle = PALETTE.ringCyan;
    context.fillRect(barX, 56, barWidth * Math.min(1, state.ringsCollected / state.quota), 8);
    text(`${state.ringsCollected}/${state.quota} rings`, FIELD.width - 24, 70, 16, PALETTE.muted, 'right');
    // A wave-clear banner, fading.
    if (state.bannerTimer > 0) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(state.banner, FIELD.width / 2, 120, 40, PALETTE.banner, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(7, 10, 26, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.ringGold;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.ringGold, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, bestWave) {
    const now = performance.now();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(now);
    drawItems(state, now);
    drawParticles(state);
    if (screen !== SCREEN_TITLE) drawPlayer(state, now);
    else drawPlayer(state, now);
    if (screen === SCREEN_TITLE) {
      drawPanel('NEON HARVEST RUN', [
        'Pilot the firefly through the neon rings.',
        'Dodge the shadow wisps — one touch costs a life.',
        'Move with ← → ↑ ↓ or WASD, or steer with the mouse.',
        '',
        bestLabel(best),
      ], 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The rings will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      context.textBaseline = 'alphabetic';
      const x = (FIELD.width - PANEL.width) / 2;
      const height = PANEL.top + 4 * PANEL.line + PANEL.bottom;
      const y = (FIELD.height - height) / 2;
      context.fillStyle = 'rgba(7, 10, 26, 0.78)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.fillStyle = PALETTE.panel;
      context.fillRect(x, y, PANEL.width, height);
      context.strokeStyle = PALETTE.wispEye;
      context.lineWidth = 2;
      context.strokeRect(x, y, PANEL.width, height);
      text('GAME OVER', FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
      text(finalLabel(state.score), FIELD.width / 2, y + PANEL.top + 6, 34, PALETTE.banner, 'center');
      text(bestWaveLabel(bestWave), FIELD.width / 2, y + PANEL.top + 52, 22, PALETTE.muted, 'center');
      text(ringsLabel(state.ringsTotal), FIELD.width / 2, y + PANEL.top + 86, 22, PALETTE.muted, 'center');
      text(bestLabel(best), FIELD.width / 2, y + PANEL.top + 120, 22, PALETTE.muted, 'center');
      text('Press Space or click to play again', FIELD.width / 2, y + height - 40, 24, PALETTE.ringGold, 'center');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
