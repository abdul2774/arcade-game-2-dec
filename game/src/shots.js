// The screenshot scenes behind ?shot=cover|play|wave|end. Each one plays the real rules forward
// from a fresh world for a fixed time, steered by a simple autopilot (steer toward the nearest
// ring, pushed away from close wisps when cautious), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_RING, KIND_WISP } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 26;
const PLAY_SECONDS = 44;
const WAVE_LIMIT_SECONDS = 180;
const END_LIMIT_SECONDS = 600;
/** How close a wisp must be before the cautious pilot steers away from it. */
const AVOID_RADIUS = 150;

/** Steer toward the nearest ring; the cautious pilot is pushed away from close wisps. */
function autopilot(state, cautious) {
  const fly = state.firefly;
  let ring = null;
  let bestDist = Infinity;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || item.kind !== KIND_RING) continue;
    const dx = item.x - fly.x;
    const dy = item.y - fly.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < bestDist) {
      bestDist = dist;
      ring = item;
    }
  }
  let dx = ring === null ? FIELD.width / 2 - fly.x : ring.x - fly.x;
  let dy = ring === null ? 300 - fly.y : ring.y - fly.y;
  if (cautious) {
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_WISP) continue;
      const ox = fly.x - item.x;
      const oy = fly.y - item.y;
      const dist = Math.sqrt(ox * ox + oy * oy);
      if (dist < AVOID_RADIUS && dist > 1) {
        const push = ((AVOID_RADIUS - dist) / AVOID_RADIUS) * 3;
        dx += (ox / dist) * push * 160;
        dy += (oy / dist) * push * 160;
      }
    }
  }
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 6) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

/**
 * Set `world` to the named scene (cover, play, wave or end; any other name is the title backdrop)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'cover' || name === 'play') {
    const seconds = name === 'cover' ? COVER_SECONDS : PLAY_SECONDS;
    for (let index = 0; index < seconds / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, true), false);
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    for (let index = 0; index < WAVE_LIMIT_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, true), false);
      if (world.state.banner !== null) break;
      if (world.state.lives === 0) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, false), false) & EVENT_OVER) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < 5 / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
