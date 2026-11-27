// Keyboard, mouse and touch input. The plane answers four continuous
// controls: bank (-1 left .. 1 right), pitch (-1 down .. 1 up) and
// throttle (0..1), plus confirm / pause actions for the screens.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseActive = false;
  let touchX = 0;
  let touchActive = false;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
      if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    }
    keys.add(key);
    keys.add(event.key);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
    keys.delete(event.key);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / rect.width;
    mouseY = (event.clientY - rect.top) / rect.height;
    mouseActive = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / rect.width;
    mouseY = (event.clientY - rect.top) / rect.height;
    mouseActive = true;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('touchstart', (event) => {
    const rect = canvas.getBoundingClientRect();
    const touch = event.touches[0];
    touchX = (touch.clientX - rect.left) / rect.width;
    touchActive = true;
    actions |= ACTION_CONFIRM;
  }, { passive: true });
  canvas.addEventListener('touchmove', (event) => {
    const rect = canvas.getBoundingClientRect();
    touchX = (event.touches[0].clientX - rect.left) / rect.width;
    touchActive = true;
  }, { passive: true });
  canvas.addEventListener('touchend', () => { touchActive = false; });

  function held(...names) {
    return names.some((name) => keys.has(name));
  }

  // Read the continuous controls for this frame. Keyboard wins when it is
  // held; otherwise the pointer steers gently toward where it points.
  function controls() {
    let bank = 0;
    let pitch = 0;
    if (held('ArrowLeft', 'a', 'A')) bank -= 1;
    if (held('ArrowRight', 'd', 'D')) bank += 1;
    if (held('ArrowUp', 'w', 'W')) pitch += 1;
    if (held('ArrowDown', 's', 'S')) pitch -= 1;
    let throttleDelta = 0;
    if (held('Shift')) throttleDelta += 1;
    if (held('Control', 'c', 'C')) throttleDelta -= 1;
    if (bank === 0 && pitch === 0 && mouseActive) {
      bank = clamp((mouseX - 0.5) * 2.4, -1, 1);
      pitch = clamp((0.45 - mouseY) * 2.2, -1, 1);
    }
    if (bank === 0 && touchActive) bank = clamp((touchX - 0.5) * 2.4, -1, 1);
    return { bank, pitch, throttleDelta };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  return { controls, takeActions };
}
