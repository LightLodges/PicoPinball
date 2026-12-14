// Local stand-in for Pillowfort's hosted touch gamepad (www.gstatic.com/pillowfort/touch-gamepad/v1.js), so a
// table packaged for VIVERSE loads nothing from other sites. Same API: window.pillowfort.gamepad.setControls(controls | null).
// Buttons show only on touch screens and press the keys the table already reads (keydown / keyup on the focused element).
// Layout for pinball thumbs: b bottom-left, a bottom-right, x above b, y above a. Written for Evo's Arcade; MIT.
(function () {
  'use strict';
  const touch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const KEYS = {
    space: [' ', 'Space', 32], enter: ['Enter', 'Enter', 13], shift: ['Shift', 'ShiftLeft', 16],
    left: ['ArrowLeft', 'ArrowLeft', 37], right: ['ArrowRight', 'ArrowRight', 39],
    up: ['ArrowUp', 'ArrowUp', 38], down: ['ArrowDown', 'ArrowDown', 40],
  };
  const DEFAULT_KEY = { a: 'Space', b: 'Shift', x: 'X', y: 'Y' };
  function keyOf(name) {
    const n = String(name || '').trim().toLowerCase().replace(/^arrow/, '');
    if (KEYS[n]) return KEYS[n];
    if (n === 'shiftleft' || n === 'shiftright') return KEYS.shift;
    let m = /^(?:key)?([a-z])$/.exec(n);
    if (m) return [m[1], 'Key' + m[1].toUpperCase(), m[1].toUpperCase().charCodeAt(0)];
    m = /^(?:digit)?([0-9])$/.exec(n);
    if (m) return [m[1], 'Digit' + m[1], 48 + Number(m[1])];
    return null;
  }
  function send(k, down) {
    const e = new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k[0], code: k[1], bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { value: k[2] });
    Object.defineProperty(e, 'which', { value: k[2] });
    (document.activeElement || document.body).dispatchEvent(e);
  }
  const POS = {
    b: 'left:max(14px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom))',
    a: 'right:max(14px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom))',
    x: 'left:max(14px,env(safe-area-inset-left));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 92px)',
    y: 'right:max(14px,env(safe-area-inset-right));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 92px)',
  };
  let root = null;
  function clear() {
    if (root) root.remove();
    root = null;
  }
  function setControls(controls) {
    clear();
    if (!controls || !touch()) return;
    root = document.createElement('div');
    root.setAttribute('data-touch-gamepad', '');
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9000';
    for (const id of ['a', 'b', 'x', 'y']) {
      const def = controls[id];
      if (!def) continue;
      const label = typeof def === 'object' ? def.label : typeof def === 'string' ? def : id.toUpperCase();
      const k = keyOf(typeof def === 'object' ? def.key : DEFAULT_KEY[id]);
      if (!k) continue;
      const b = document.createElement('div');
      b.textContent = String(label).slice(0, 8);
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', String(label));
      b.style.cssText =
        'position:absolute;' + POS[id] + ';width:78px;height:78px;border-radius:50%;display:flex;align-items:center;' +
        'justify-content:center;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;' +
        'background:rgba(10,14,30,.55);border:2px solid rgba(255,255,255,.55);color:#fff;font:700 13px/1.1 system-ui,sans-serif;' +
        'text-align:center;backdrop-filter:blur(2px)';
      const active = new Set();
      const down = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (active.size === 0) send(k, true);
        active.add(e.pointerId);
        b.style.background = 'rgba(255,255,255,.35)';
        try { b.setPointerCapture(e.pointerId); } catch (_) { /* optional */ }
      };
      const up = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!active.delete(e.pointerId)) return;
        if (active.size === 0) {
          send(k, false);
          b.style.background = 'rgba(10,14,30,.55)';
        }
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      root.appendChild(b);
    }
    document.body.appendChild(root);
  }
  window.pillowfort = window.pillowfort || {};
  window.pillowfort.gamepad = { setControls };
})();
