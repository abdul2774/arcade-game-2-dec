// Neon Harvest Run — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. A firefly flies freely in a night garden, collects neon rings and dodges shadow
// wisps; each wave asks for more rings than the last.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The firefly: free 2D flight, steered by arrows/WASD or by the mouse pointer. */
export const FIREFLY = {
  speed: 430,
  radius: 14,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** Neon rings drift down from the top with a gentle sideways sway. */
export const RING = {
  radius: 26,
  /** Centres closer than this count as collected. */
  collect: 34,
  driftMin: 55,
  driftMax: 100,
  swayAmp: 46,
  swayFreq: 0.9,
  interval: 0.55,
  intervalPerWave: 0.94,
  minInterval: 0.26,
  /** Points for one ring before the combo multiplier. */
  points: 10,
};

/** Shadow wisps drift down (some across); touching one costs a life. */
export const WISP = {
  minRadius: 18,
  maxRadius: 30,
  speed: 120,
  speedPerWave: 16,
  interval: 2.0,
  intervalPerWave: 0.94,
  minInterval: 0.9,
  /** Points when a wisp drifts off the field unhit. */
  dodgePoints: 2,
};

/** Combo: each collect within the window raises the multiplier; a hit resets it. */
export const COMBO = { window: 4, step: 0.1, max: 3.0 };

/** Waves: the quota grows, the clear bonus is flat, difficulty stops growing at the cap. */
export const WAVE = { quotaBase: 6, quotaPerWave: 2, clearBonus: 250, max: 12 };

/** How many falling things and particles can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 96;
export const PARTICLE_POOL = 128;

/** The moon is kept clear of the top-right HUD (wave number and progress sit above it). */
export const MOON = { x: 1090, y: 205, radius: 22 };

export const PALETTE = {
  backdrop: '#070a1e',
  skyTop: '#0b1030',
  skyBottom: '#1a1440',
  ground: '#0d1f16',
  grass: '#12291d',
  firefly: '#d8ff6a',
  fireflyCore: '#fff7ae',
  ringGold: '#ffd76a',
  ringCyan: '#4de3ff',
  ringMagenta: '#ff5fd0',
  wisp: '#3a2350',
  wispEye: '#ff3b4e',
  panel: '#141a38',
  panelEdge: '#3d4a7a',
  text: '#eef1ff',
  muted: '#9aa3c7',
  gold: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-harvest-run.best';
