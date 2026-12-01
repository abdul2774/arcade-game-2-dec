// The game's rules and state, with no drawing and no browser in it: the firefly, the pool of neon
// rings and shadow wisps, spawning, collisions, waves, the combo, score and lives. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import { COMBO, FIELD, LIVES, PARTICLE_POOL, PLAYER, POOL_SIZE, RING, WAVE, WISP } from './config.js';

export const KIND_RING = 0;
export const KIND_WISP = 1;

export const EVENT_COLLECT = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;

export const RING_COLORS = ['gold', 'cyan', 'magenta'];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    radius: PLAYER.radius,
    invulnerable: 0,
    wing: 0,
    trail: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({
      active: false, kind: KIND_RING, x: 0, y: 0, vx: 0, vy: 0, radius: 0,
      color: 0, phase: 0, sway: 0, baseX: 0,
    });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: 0 });
  }
  const state = {
    player,
    items,
    particles,
    score: 0,
    lives: LIVES,
    wave: 1,
    ringsCollected: 0,
    ringsTotal: 0,
    quota: WAVE.quotaBase + WAVE.quotaPerWave,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    banner: '',
    bannerTimer: 0,
    elapsed: 0,
    ringTimer: 0,
    wispTimer: 0,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.invulnerable = 0;
    player.wing = 0;
    for (const item of items) item.active = false;
    for (const spark of particles) spark.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.ringsCollected = 0;
    state.ringsTotal = 0;
    state.quota = WAVE.quotaBase + WAVE.quotaPerWave;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.banner = '';
    state.bannerTimer = 0;
    state.elapsed = 0;
    state.ringTimer = 0.4;
    state.wispTimer = 2.0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) if (!particles[index].active) return particles[index];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const spark = freeParticle();
      if (spark === null) return;
      const angle = random() * Math.PI * 2;
      const push = speed * (0.4 + random() * 0.6);
      spark.active = true;
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(angle) * push;
      spark.vy = Math.sin(angle) * push;
      spark.max = 0.5 + random() * 0.4;
      spark.life = spark.max;
      spark.size = 2 + random() * 3;
      spark.color = color;
    }
  }

  function waveSpeed() {
    return Math.min(WAVE.max, state.wave);
  }

  function ringInterval() {
    return Math.max(RING.minInterval, RING.interval * RING.intervalScale ** (waveSpeed() - 1));
  }

  function wispInterval() {
    return Math.max(WISP.minInterval, WISP.interval * WISP.intervalScale ** (waveSpeed() - 1));
  }

  function spawnRing() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_RING;
    item.radius = RING.radius;
    item.baseX = 40 + random() * (FIELD.width - 80);
    item.x = item.baseX;
    item.y = -item.radius - 4;
    item.vx = 0;
    item.vy = RING.drift + random() * RING.driftJitter + waveSpeed() * 6;
    item.color = Math.floor(random() * RING_COLORS.length);
    item.phase = random() * Math.PI * 2;
    item.sway = RING.sway * (0.5 + random());
  }

  function spawnWisp() {
    const item = freeItem();
    if (item === null) return;
    const fromSide = random() < 0.3;
    item.active = true;
    item.kind = KIND_WISP;
    item.radius = WISP.minRadius + random() * (WISP.maxRadius - WISP.minRadius);
    item.color = 0;
    item.phase = random() * Math.PI * 2;
    item.sway = 0;
    const speed = WISP.speed + WISP.speedPerWave * (waveSpeed() - 1) + random() * 40;
    if (fromSide) {
      const left = random() < 0.5;
      item.x = left ? -item.radius : FIELD.width + item.radius;
      item.y = 80 + random() * (FIELD.height - 220);
      item.vx = (left ? 1 : -1) * speed;
      item.vy = (random() - 0.5) * 60;
    } else {
      item.x = 40 + random() * (FIELD.width - 80);
      item.y = -item.radius - 4;
      item.vx = (random() - 0.5) * 90;
      item.vy = speed;
    }
    item.baseX = item.x;
  }

  function clearWave() {
    state.score += WAVE.clearBonus;
    state.banner = `WAVE ${state.wave} CLEAR  +${WAVE.clearBonus}`;
    state.bannerTimer = 2.4;
    state.wave += 1;
    state.ringsCollected = 0;
    state.quota = WAVE.quotaBase + WAVE.quotaPerWave * state.wave;
    burst(player.x, player.y, 1, 26, 260);
  }

  /**
   * One fixed step. `move` is the firefly's direction (-1..1 on each axis). With `harmless` set
   * (the title screen's backdrop) things drift but nothing touches the firefly and nothing scores.
   */
  function step(dt, move, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }

    const speed = PLAYER.speed * (move.x !== 0 || move.y !== 0 ? 1 : 0);
    player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x + move.x * speed * dt));
    player.y = Math.min(FIELD.groundY - player.radius, Math.max(56 + player.radius, player.y + move.y * speed * dt));
    player.wing += dt * (move.x !== 0 || move.y !== 0 ? 26 : 14);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // A fading trail dot behind the firefly, every few steps.
    player.trail += dt;
    if (player.trail > 0.05) {
      player.trail = 0;
      const spark = freeParticle();
      if (spark !== null) {
        spark.active = true;
        spark.x = player.x;
        spark.y = player.y;
        spark.vx = 0;
        spark.vy = 12;
        spark.max = 0.45;
        spark.life = spark.max;
        spark.size = 3;
        spark.color = 3;
      }
    }

    state.ringTimer -= dt;
    if (state.ringTimer <= 0) {
      spawnRing();
      state.ringTimer += ringInterval();
    }
    state.wispTimer -= dt;
    if (state.wispTimer <= 0) {
      spawnWisp();
      state.wispTimer += wispInterval();
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.phase += dt * 3;
      if (item.kind === KIND_RING) {
        item.y += item.vy * dt;
        item.x = item.baseX + Math.sin(item.phase) * item.sway;
      } else {
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.x += Math.sin(item.phase) * 18 * dt;
      }
      const offField = item.y > FIELD.height + 60 || item.y < -80 || item.x < -80 || item.x > FIELD.width + 80;
      if (offField) {
        item.active = false;
        if (item.kind === KIND_WISP && !harmless) state.score += WISP.dodgePoints;
        continue;
      }
      if (harmless) continue;
      if (item.kind === KIND_RING) {
        if (distance(item.x, item.y, player.x, player.y) < RING.collectRadius + player.radius * 0.4) {
          item.active = false;
          state.combo += 1;
          state.comboTimer = COMBO.window;
          state.multiplier = Math.min(COMBO.cap, 1 + state.combo * COMBO.step);
          const gained = Math.round(RING.points * state.multiplier);
          state.score += gained;
          state.ringsCollected += 1;
          state.ringsTotal += 1;
          burst(item.x, item.y, item.color, 10, 170);
          events |= EVENT_COLLECT;
          if (state.ringsCollected >= state.quota) {
            clearWave();
            events |= EVENT_WAVE;
          }
        }
      } else if (player.invulnerable === 0) {
        if (distance(item.x, item.y, player.x, player.y) < item.radius * 0.85 + player.radius * 0.7) {
          item.active = false;
          state.lives -= 1;
          state.combo = 0;
          state.comboTimer = 0;
          state.multiplier = 1;
          player.invulnerable = PLAYER.invulnerable;
          burst(player.x, player.y, 4, 18, 240);
          events |= EVENT_HIT;
          if (state.lives === 0) {
            events |= EVENT_OVER;
            break;
          }
        }
      }
    }

    for (let index = 0; index < particles.length; index += 1) {
      const spark = particles[index];
      if (!spark.active) continue;
      spark.life -= dt;
      if (spark.life <= 0) {
        spark.active = false;
        continue;
      }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vx *= 0.98;
      spark.vy *= 0.98;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
