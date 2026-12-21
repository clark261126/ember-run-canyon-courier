// Keyboard + mouse input, normalised for the state stepper.
export function makeInput(canvas, onConfirm, onTogglePause, onToggleMute) {
  const keys = new Set();
  const mouse = { x: null, y: null, active: false };
  const press = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Enter') onConfirm();
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat && onTogglePause) onTogglePause();
    if (e.code === 'KeyM' && !e.repeat && onToggleMute) onToggleMute();
    keys.add(e.code);
  };
  window.addEventListener('keydown', press);
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => onConfirm());
  canvas.addEventListener('pointerleave', () => { mouse.active = false; });
  return {
    read() {
      const has = (...codes) => codes.some((c) => keys.has(c));
      const keySteer = has('KeyA', 'KeyD', 'KeyW', 'KeyS',
        'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      return {
        left: has('KeyA', 'ArrowLeft'), right: has('KeyD', 'ArrowRight'),
        up: has('KeyW', 'ArrowUp'), down: has('KeyS', 'ArrowDown'),
        boost: has('ShiftLeft', 'ShiftRight'), brake: has('Space'),
        mouseX: mouse.active && !keySteer ? mouse.x : null,
        mouseY: mouse.active && !keySteer ? mouse.y : null,
      };
    },
  };
}
