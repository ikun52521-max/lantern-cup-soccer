// input.js — keyboard and mouse state, read fresh every frame by the game loop.
export const keys = new Set();
export const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'pass', KeyJ: 'pass',
  KeyK: 'shoot', KeyX: 'shoot',
  KeyL: 'aimPass',
  Enter: 'confirm',
  KeyP: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
};

export function attachInput(canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      e.preventDefault();
      if (!e.repeat) {
        keys.add(action);
        if (onKey) onKey(action);
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    mouse.clicked = true;
  });
}

export function consumeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}

export function moveVector() {
  let x = 0, y = 0;
  if (keys.has('left')) x -= 1;
  if (keys.has('right')) x += 1;
  if (keys.has('up')) y -= 1;
  if (keys.has('down')) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}
export function wantsSprint() { return keys.has('sprint'); }
