// Keyboard and pointer input. Held keys give a movement vector (WASD / arrows, Shift to run);
// one-shot presses (Enter to start/continue, E to interact, M to open the map) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost or double-counted.

export const ACTION_CONFIRM = 1;
export const ACTION_INTERACT = 2;
export const ACTION_MAP = 4;
export const ACTION_CLOSE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const RUN = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const INTERACT = new Set(['KeyE']);
const MAP = new Set(['KeyM']);
const CLOSE = new Set(['Escape']);

export function createInput(target) {
 const held = { up: false, down: false, left: false, right: false, run: false };
 let actions = 0;

 window.addEventListener('keydown', (event) => {
  if (UP.has(event.code)) held.up = true;
  else if (DOWN.has(event.code)) held.down = true;
  else if (LEFT.has(event.code)) held.left = true;
  else if (RIGHT.has(event.code)) held.right = true;
  else if (RUN.has(event.code)) held.run = true;
  else if (CONFIRM.has(event.code)) {
   if (!event.repeat) actions |= ACTION_CONFIRM;
  } else if (INTERACT.has(event.code)) {
   if (!event.repeat) actions |= ACTION_INTERACT;
  } else if (MAP.has(event.code)) {
   if (!event.repeat) actions |= ACTION_MAP;
  } else if (CLOSE.has(event.code)) {
   if (!event.repeat) actions |= ACTION_CLOSE;
  } else return;
  event.preventDefault();
 });
 window.addEventListener('keyup', (event) => {
  if (UP.has(event.code)) held.up = false;
  else if (DOWN.has(event.code)) held.down = false;
  else if (LEFT.has(event.code)) held.left = false;
  else if (RIGHT.has(event.code)) held.right = false;
  else if (RUN.has(event.code)) held.run = false;
 });
 // A key released while the tab is hidden never sends keyup: let go of everything on blur.
 window.addEventListener('blur', () => {
  held.up = false; held.down = false;
  held.left = false; held.right = false;
  held.run = false;
 });
 target.addEventListener('pointerdown', () => {
  actions |= ACTION_CONFIRM;
 });

 return {
  /** The held movement keys, as booleans. */
  move() {
   return { up: held.up, down: held.down, left: held.left, right: held.right, run: held.run };
  },
  /** The one-shot presses since the last call, as ACTION_* flags. */
  takeActions() {
   const taken = actions; actions = 0;
   return taken;
  },
 };
}
