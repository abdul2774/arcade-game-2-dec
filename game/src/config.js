// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 430,
  invulnerable: 1.5,
};

export const LIVES = 3;

export const RING = {
  radius: 26,
  /** Fly through the ring's heart to collect it: a little tighter than the drawn ring. */
  collectRadius: 30,
  drift: 55,
  driftJitter: 45,
  sway: 26,
  interval: 0.55,
  intervalScale: 0.92,
  minInterval: 0.26,
  points: 10,
};

export const WISP = {
  minRadius: 18,
  maxRadius: 30,
  speed: 120,
  speedPerWave: 16,
  interval: 2.0,
  intervalScale: 0.9,
  minInterval: 0.9,
  /** Points for a wisp that drifts off the field without touching the firefly. */
  dodgePoints: 2,
};

/** Rings to collect to clear a wave; the next wave's quota grows, the bonus too. */
export const WAVE = { quotaBase: 6, quotaPerWave: 2, clearBonus: 250, max: 12 };

/** A collect chains the combo while the timer holds; the multiplier caps at 3x. */
export const COMBO = { window: 4, step: 0.1, cap: 3 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 96;
/** Sparkles the pool holds; allocated once, at boot. */
export const PARTICLE_POOL = 128;

export const PALETTE = {
  backdrop: '#070a1a',
  skyTop: '#0b1026',
  skyBottom: '#1a1440',
  ground: '#131b36',
  grass: '#1d2b52',
  star: '#dfe6ff',
  firefly: '#ffe66d',
  fireflyGlow: '#ffb347',
  ringGold: '#ffd166',
  ringCyan: '#4de3ff',
  ringMagenta: '#ff5da2',
  wisp: '#5b3a8e',
  wispCore: '#2a1745',
  wispEye: '#ff4d5e',
  panel: '#171d33',
  text: '#eef1f5',
  muted: '#9aa3b8',
  banner: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-harvest-run.best';
