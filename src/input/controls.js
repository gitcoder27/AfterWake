// Shared input mask for keyboard and multi-contact touch controls. Keep the
// dash edge until one simulation/network input has observed it (even on a tap
// that starts and ends between two frames).
const bits = new Map([
  ['KeyA',1],['ArrowLeft',1],['KeyD',2],['ArrowRight',2],
  ['KeyW',4],['ArrowUp',4],['KeyS',8],['ArrowDown',8],['Space',16],
]);
export const isControl = code => bits.has(code);

export function createControls() {
  const keyboard = new Set(), touch = new Set();
  const sourceFor = source => source === 'keyboard' ? keyboard : touch;
  let dashQueued = null;
  function heldMask() {
    let mask = 0;
    for (const source of [keyboard,touch]) for (const code of source) mask |= bits.get(code);
    return mask;
  }
  return {
    set(source, code, down, cancel = false) {
      if (!isControl(code)) return false;
      const set = sourceFor(source);
      if (!down) {
        if (cancel && code === 'Space' && dashQueued === source) dashQueued = null;
        return set.delete(code);
      }
      if (set.has(code)) return false;
      if (code === 'Space' && !(heldMask() & 16)) dashQueued = source;
      set.add(code);
      return true;
    },
    has(source, code) { return sourceFor(source).has(code); },
    mask() { return heldMask() | (dashQueued ? 16 : 0); },
    consumeDash() { dashQueued = null; },
    clearSource(source) { sourceFor(source).clear(); if (dashQueued === source) dashQueued = null; },
    clear() { keyboard.clear(); touch.clear(); dashQueued = null; },
  };
}
