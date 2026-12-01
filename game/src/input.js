// Keyboard and mouse, read as one movement vector. Arrows or WASD steer the firefly; the mouse
// steers it too, toward the pointer, whenever no key is held. Space or a click confirms, P pauses.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  // The pointer in field coordinates, and when it last moved: the firefly follows it only while
  // it is fresh, so a parked mouse never drags the firefly after the keys take over.
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, at: 0, down: false };

  function fieldPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    return {
      x: (clientX - rect.left - (rect.width - FIELD.width * scale) / 2) / scale,
      y: (clientY - rect.top - (rect.height - FIELD.height * scale) / 2) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (KEYS[event.code] !== undefined) {
      held.add(event.code);
      event.preventDefault();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = fieldPoint(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.at = performance.now();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = fieldPoint(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.at = performance.now();
    pointer.down = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  /** The movement vector for this frame: keys first, else toward a fresh pointer. */
  function direction(player) {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const step = KEYS[code];
      if (step !== undefined) {
        x += step[0];
        y += step[1];
      }
    }
    if (x !== 0 || y !== 0) {
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    }
    if (performance.now() - pointer.at < 2000) {
      const dx = pointer.x - player.x;
      const dy = pointer.y - player.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 10) return { x: dx / distance, y: dy / distance };
    }
    return { x: 0, y: 0 };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { direction, takeActions };
}
