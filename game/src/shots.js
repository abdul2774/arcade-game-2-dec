// The screenshot scenes behind ?shot=cover|play|wave|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (toward the nearest
// ring, pushed away from close wisps), so the frame is what a short game really looks like and the
// same seed always gives the same frame. The end scene's pilot ignores wisps, so it is caught out
// once they speed up, as a hurried player is.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, EVENT_WAVE, KIND_RING, KIND_WISP } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 26;
const PLAY_SECONDS = 44;
const SCENE_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer toward the nearest ring; `cautious` pilots are also pushed away from close wisps. */
function autopilot(state, cautious) {
  const player = state.player;
  let ring = null;
  let ringDistance = Infinity;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || item.kind !== KIND_RING) continue;
    const distance = Math.hypot(item.x - player.x, item.y - player.y);
    if (distance < ringDistance) {
      ringDistance = distance;
      ring = item;
    }
  }
  let x = 0;
  let y = 0;
  if (ring === null) {
    x = FIELD.width / 2 - player.x;
    y = FIELD.height / 2 - player.y;
  } else {
    x = ring.x - player.x;
    y = ring.y - player.y;
  }
  if (cautious) {
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_WISP) continue;
      const dx = player.x - item.x;
      const dy = player.y - item.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 130 && distance > 0.01) {
        const push = (130 - distance) / 130 * 2.2;
        x += (dx / distance) * push * 120;
        y += (dy / distance) * push * 120;
      }
    }
  }
  const length = Math.hypot(x, y);
  if (length < 1) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

/**
 * Set `world` to the named scene (cover, play, wave or end; any other name is cover) and return
 * the screen to draw over it, the best score to show and the best wave reached.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < COVER_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, true), false);
    }
    return { screen: SCREEN_PLAY, best: world.state.score, bestWave: world.state.wave };
  }
  if (name === 'wave') {
    for (let index = 0; index < SCENE_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world.state, true), false);
      if (events & EVENT_WAVE) break;
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score, bestWave: world.state.wave };
  }
  if (name === 'end') {
    for (let index = 0; index < SCENE_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, false), false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score, bestWave: world.state.wave };
  }
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, true), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, bestWave: world.state.wave };
}
