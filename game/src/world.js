// The game's rules and state, with no drawing and no browser in it: the firefly, the pools of
// neon rings and shadow wisps, spawning, collisions, score, combo, lives and waves. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after createWorld returns.
import { COMBO, FIELD, FIREFLY, LIVES, PARTICLE_POOL, POOL_SIZE, RING, WAVE, WISP } from './config.js';

export const KIND_RING = 0;
export const KIND_WISP = 1;

export const EVENT_HIT = 1;
export const EVENT_COLLECT = 2;
export const EVENT_WAVE = 4;
export const EVENT_OVER = 8;

/** The wave's ring quota: more rings each wave. */
export function quotaFor(wave) {
  return WAVE.quotaBase + WAVE.quotaPerWave * wave;
}

/** The wave the difficulty uses: speeds and spawn rates stop growing at the cap. */
function difficultyWave(wave) {
  return Math.min(wave, WAVE.max);
}

function ringInterval(wave) {
  return Math.max(RING.minInterval, RING.interval * RING.intervalPerWave ** (difficultyWave(wave) - 1));
}

function wispInterval(wave) {
  return Math.max(WISP.minInterval, WISP.interval * WISP.intervalPerWave ** (difficultyWave(wave) - 1));
}

export function createWorld(random) {
  const firefly = { x: 0, y: 0, radius: FIREFLY.radius, invulnerable: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_RING, x: 0, y: 0, vx: 0, vy: 0, r: 0, phase: 0, color: 0 });
  }
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: 0 });
  }
  const state = {
    firefly,
    items,
    particles,
    score: 0,
    lives: LIVES,
    wave: 1,
    collected: 0,
    quota: quotaFor(1),
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    totalRings: 0,
    totalDodged: 0,
    bestWave: 1,
    banner: null,
    elapsed: 0,
    ringTimer: 0,
    wispTimer: 0,
  };

  function reset() {
    firefly.x = FIELD.width / 2;
    firefly.y = 440;
    firefly.invulnerable = 0;
    for (const item of items) item.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.collected = 0;
    state.quota = quotaFor(1);
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.totalRings = 0;
    state.totalDodged = 0;
    state.bestWave = 1;
    state.banner = null;
    state.elapsed = 0;
    state.ringTimer = 0.35;
    state.wispTimer = 1.4;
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
    for (let n = 0; n < count; n += 1) {
      const p = freeParticle();
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.max = 0.45 + random() * 0.35;
      p.life = p.max;
      p.size = 2 + random() * 3;
      p.color = color;
    }
  }

  function spawnRing() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_RING;
    item.r = RING.radius;
    item.x = 40 + random() * (FIELD.width - 80);
    item.y = -item.r - 4;
    item.vy = RING.driftMin + random() * (RING.driftMax - RING.driftMin);
    item.vx = 0;
    item.phase = random() * Math.PI * 2;
    item.color = Math.floor(random() * 3);
  }

  function spawnWisp() {
    const item = freeItem();
    if (item === null) return;
    const speed = WISP.speed + WISP.speedPerWave * (difficultyWave(state.wave) - 1);
    item.active = true;
    item.kind = KIND_WISP;
    item.r = WISP.minRadius + random() * (WISP.maxRadius - WISP.minRadius);
    item.phase = 0;
    item.color = 0;
    if (random() < 0.3) {
      // Across the field, from one side to the other.
      const fromLeft = random() < 0.5;
      item.x = fromLeft ? -item.r - 4 : FIELD.width + item.r + 4;
      item.y = 140 + random() * (FIELD.height - 260);
      item.vx = (fromLeft ? 1 : -1) * speed * (0.7 + random() * 0.5);
      item.vy = (random() - 0.5) * 30;
    } else {
      item.x = 40 + random() * (FIELD.width - 80);
      item.y = -item.r - 4;
      item.vx = (random() - 0.5) * 36;
      item.vy = speed * (0.85 + random() * 0.4);
    }
  }

  /**
   * One fixed step. `steer` is the firefly's direction vector (a keyboard vector, or a unit
   * vector toward the pointer; 0, 0 to hover). With `harmless` set (the title screen's backdrop)
   * things drift but nothing touches the firefly and nothing scores.
   */
  function step(dt, steer, harmless) {
    let events = 0;
    state.elapsed += dt;

    // The firefly: keyboard vector or pointer seek, clamped inside the garden.
    firefly.x = Math.min(FIELD.width - 16, Math.max(16, firefly.x + steer.x * FIREFLY.speed * dt));
    firefly.y = Math.min(FIELD.height - 20, Math.max(64, firefly.y + steer.y * FIREFLY.speed * dt));
    if (firefly.invulnerable > 0) firefly.invulnerable = Math.max(0, firefly.invulnerable - dt);

    // A faint trail mote each step while playing.
    if (!harmless) {
      const mote = freeParticle();
      if (mote !== null) {
        mote.active = true;
        mote.x = firefly.x + (random() - 0.5) * 10;
        mote.y = firefly.y + (random() - 0.5) * 10;
        mote.vx = (random() - 0.5) * 12;
        mote.vy = (random() - 0.5) * 12;
        mote.max = 0.5;
        mote.life = 0.5;
        mote.size = 2;
        mote.color = 3;
      }
    }

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }
    if (state.banner !== null) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }

    state.ringTimer -= dt;
    if (state.ringTimer <= 0) {
      spawnRing();
      state.ringTimer += ringInterval(state.wave);
    }
    state.wispTimer -= dt;
    if (state.wispTimer <= 0) {
      spawnWisp();
      state.wispTimer += wispInterval(state.wave);
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_RING) {
        item.y += item.vy * dt;
        item.x += Math.cos(state.elapsed * RING.swayFreq + item.phase) * RING.swayAmp * dt;
      } else {
        item.x += item.vx * dt;
        item.y += item.vy * dt;
      }
      const offField =
        item.y > FIELD.height + 50 || item.y < -80 || item.x < -80 || item.x > FIELD.width + 80;
      if (offField) {
        item.active = false;
        if (item.kind === KIND_WISP && !harmless) {
          state.score += WISP.dodgePoints;
          state.totalDodged += 1;
        }
        continue;
      }
      if (harmless) continue;
      const dx = item.x - firefly.x;
      const dy = item.y - firefly.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (item.kind === KIND_RING) {
        if (dist < RING.collect) {
          item.active = false;
          state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
          state.comboTimer = COMBO.window;
          state.multiplier = Math.min(COMBO.max, 1 + (state.combo - 1) * COMBO.step);
          const gained = Math.round(RING.points * state.multiplier);
          state.score += gained;
          state.collected += 1;
          state.totalRings += 1;
          burst(item.x, item.y, item.color, 10, 190);
          events |= EVENT_COLLECT;
          if (state.collected >= state.quota) {
            state.score += WAVE.clearBonus;
            state.banner = { text: `WAVE ${state.wave} CLEAR  +${WAVE.clearBonus}`, t: 2.2 };
            state.wave += 1;
            state.bestWave = Math.max(state.bestWave, state.wave);
            state.collected = 0;
            state.quota = quotaFor(state.wave);
            events |= EVENT_WAVE;
          }
        }
      } else if (firefly.invulnerable === 0 && dist < item.r + firefly.radius - 4) {
        item.active = false;
        state.lives -= 1;
        state.combo = 0;
        state.comboTimer = 0;
        state.multiplier = 1;
        firefly.invulnerable = FIREFLY.invulnerable;
        burst(firefly.x, firefly.y, 4, 14, 240);
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }

    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
