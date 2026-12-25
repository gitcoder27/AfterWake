// A contact is owned by its pointer id, not the last button pressed. A button
// can have multiple contacts and stays held until its last contact leaves.
// Capture is best-effort; the window listeners also release contacts if the
// browser can't capture them or the finger finishes outside the control.
import {isControl} from './controls.js';

export function bindTouchControls(root, {send, reset = () => {}, enabled, windowTarget = window, documentTarget = document, orientation} = {}) {
  const contacts = new Map();
  const controller = new AbortController();
  const listen = (el, type, fn, options = {}) =>
    el.addEventListener(type, fn, {...options, signal:controller.signal});
  const held = code => [...contacts.values()].some(p => p.code === code);
  function releaseCapture(button,id) {
    try {
      if (button.hasPointerCapture?.(id)) button.releasePointerCapture(id);
    } catch { /* a detached or invalidated pointer can no longer be captured */ }
  }
  function release(e) {
    const contact = contacts.get(e.pointerId);
    if (!contact) return;
    const {button,code} = contact;
    contacts.delete(e.pointerId);
    if (!held(code)) {
      button.classList.remove('pressed');
      send(code, false, e.type !== 'pointerup');
    }
    releaseCapture(button,e.pointerId);
  }
  function clear() {
    const current = [...contacts.entries()];
    contacts.clear();
    const released = new Set();
    for (const [id,{button,code}] of current) {
      button.classList.remove('pressed');
      if (!released.has(code)) { released.add(code); send(code,false,true); }
      releaseCapture(button,id);
    }
    reset();
  }
  listen(root,'pointerdown',e => {
    const button = e.target.closest?.('button[data-code]');
    if (!button || button.disabled || e.button !== 0 || !enabled() || contacts.has(e.pointerId)) return;
    const code = button.dataset.code;
    if (!isControl(code)) return;
    e.preventDefault();
    const first = !held(code);
    contacts.set(e.pointerId,{button,code});
    button.classList.add('pressed');
    if (first) send(code,true);
    try { button.setPointerCapture?.(e.pointerId); } catch { /* use window releases */ }
  });
  // Unlike ordinary clicks, secondary touches are real independent pointers;
  // never filter them by isPrimary. Release regardless of focus or screen.
  listen(windowTarget,'pointerup',release,{capture:true});
  listen(windowTarget,'pointercancel',release,{capture:true});
  listen(root,'lostpointercapture',release);
  listen(root,'contextmenu',e=>{if (e.target.closest?.('button[data-code]')) e.preventDefault();});
  listen(windowTarget,'blur',clear);
  listen(windowTarget,'pagehide',clear);
  listen(documentTarget,'visibilitychange',()=>{if(documentTarget.hidden)clear();});
  if (orientation?.addEventListener) listen(orientation,'change',clear);
  return {clear, destroy(){clear();controller.abort();}};
}
