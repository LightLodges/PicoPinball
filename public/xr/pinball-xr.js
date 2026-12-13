/**
 * Pinball XR layer for Evo's Arcade tables (Evoland Odyssey, SIGNAL, Lodger Pinball).
 *
 * Loaded beside a table's own bundle; it does not change the table's game code:
 *  - captures the table's renderer / scene / camera from its EffectComposer
 *  - adds an Enter VR button, runs the table's frame loop inside the XR session
 *  - renders without post-processing in the headset (bloom does not run in WebXR)
 *  - places you in one of the table's views (rig position + world scale), switchable
 *  - maps controllers and hand tracking onto the keyboard controls the table already reads
 *  - shows a floating score / help panel
 *
 * Comfort: views never move on their own (no ball-follow or camera shake in VR), view
 * changes blink through black, and nudging needs a deliberate shove.
 * Privacy: hand and controller poses are only read locally to drive input; nothing is sent anywhere.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';

const CFG = Object.assign(
  {
    title: 'Pinball',
    scoreSelector: '#hud-score',
    ballSelector: '',
    views: [{ label: 'Table', eye: [0, 15, 20], scale: 20 }],
    keys: { left: 'ShiftLeft', right: 'ShiftRight', launch: 'Space', nudge: 'KeyW', nudgeLeft: '', nudgeRight: '' },
  },
  window.PINBALL_XR || {},
);

const ctx = { renderer: null, scene: null, camera: null };
const state = {
  presenting: false,
  view: 0,
  heightOffset: 0,
  rig: null,
  hud: null,
  hudCanvas: null,
  hudTex: null,
  hudLast: 0,
  hudVisible: true,
  blink: null,
  blinkT: 0,
  controllers: { left: null, right: null },
  hands: { left: null, right: null },
  held: new Set(),
  prev: {},
  lastPos: { left: null, right: null },
  nudgeCooldown: 0,
  shadowFrame: 0,
  saved: null,
};

// ------------------------------------------------------------------ capture the table's renderer
const origRender = EffectComposer.prototype.render;
EffectComposer.prototype.render = function (dt) {
  if (!ctx.renderer) {
    const rp = this.passes.find((p) => p.scene && p.camera);
    if (rp) {
      ctx.renderer = this.renderer;
      ctx.scene = rp.scene;
      ctx.camera = rp.camera;
      onCaptured();
    }
  }
  if (state.presenting && ctx.renderer) {
    ctx.renderer.render(ctx.scene, ctx.camera);
    return;
  }
  return origRender.call(this, dt);
};

// ------------------------------------------------------------------ run the table's rAF loop inside XR
const nativeRAF = window.requestAnimationFrame.bind(window);
const nativeCAF = window.cancelAnimationFrame.bind(window);
let queue = new Map();
let nextId = 1e9;
// Only the table's own loop (its dist/bundle.js) is moved into the XR session. Runtimes and emulators
// that drive XR frames through window.requestAnimationFrame keep using it untouched.
const fromTable = () => /\/dist\/bundle\.js/.test(new Error().stack || '');
window.requestAnimationFrame = (cb) => {
  if (!state.presenting || !fromTable()) return nativeRAF(cb);
  const id = nextId++;
  queue.set(id, cb);
  return id;
};
window.cancelAnimationFrame = (id) => {
  if (queue.has(id)) queue.delete(id);
  else nativeCAF(id);
};

// ------------------------------------------------------------------ input bridge (synthetic keys the table already handles)
function key(code, down) {
  if (!code) return;
  if (down && state.held.has(code)) return;
  if (!down && !state.held.has(code)) return;
  if (down) state.held.add(code);
  else state.held.delete(code);
  const k = code === 'Space' ? ' ' : code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: k, bubbles: true }));
}
function tap(code) {
  key(code, true);
  setTimeout(() => key(code, false), 60);
}
function releaseAll() {
  for (const code of [...state.held]) key(code, false);
}

// ------------------------------------------------------------------ setup once the renderer exists
let button = null;
async function onCaptured() {
  if (!navigator.xr) return;
  let ok = false;
  try {
    ok = await navigator.xr.isSessionSupported('immersive-vr');
  } catch {
    ok = false;
  }
  if (!ok) return;
  ctx.renderer.xr.enabled = true;
  ctx.renderer.xr.setReferenceSpaceType('local');
  ctx.renderer.xr.setFoveation?.(1);
  ctx.renderer.xr.setFramebufferScaleFactor?.(0.9);
  makeButton();
}

function makeButton() {
  button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Enter VR';
  button.setAttribute('aria-label', `Play ${CFG.title} in VR`);
  Object.assign(button.style, {
    position: 'fixed', right: '16px', bottom: '16px', zIndex: '99999', padding: '14px 22px', borderRadius: '999px',
    border: '3px solid #c6ff1a', background: 'rgba(16,6,40,0.92)', color: '#fff', font: "700 16px 'ChakraPetch', system-ui, sans-serif",
    letterSpacing: '0.05em', cursor: 'pointer', boxShadow: '0 0 18px #c6ff1a88',
  });
  button.onclick = enterVR;
  document.body.appendChild(button);
  window.addEventListener('message', (e) => {
    if (e.origin === location.origin && e.data === 'pinball-xr:enter') enterVR();
  });
  try {
    window.parent?.postMessage({ type: 'pinball-xr:ready', title: CFG.title }, location.origin);
  } catch {}
}

async function enterVR() {
  if (state.presenting) return;
  // We are inside a click: let the table unlock its audio with a harmless key + tap
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft', key: 'Shift' }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft', key: 'Shift' }));
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
  } catch (err) {
    console.warn('[pinball-xr] could not start VR', err);
    return;
  }
  const r = ctx.renderer;
  buildRig();
  state.saved = { near: ctx.camera.near, far: ctx.camera.far, parent: ctx.camera.parent, shadowAuto: r.shadowMap.autoUpdate };
  ctx.camera.near = 0.02;
  ctx.camera.far = Math.max(ctx.camera.far, 400);
  ctx.camera.updateProjectionMatrix();
  state.rig.add(ctx.camera);
  ctx.scene.add(state.rig);
  applyView(state.view, false);
  r.shadowMap.autoUpdate = false;
  r.shadowMap.needsUpdate = true;
  r.setAnimationLoop(xrFrame);
  session.addEventListener('end', onEnd);
  await r.xr.setSession(session);
  // only now does three's own loop run on the session, so the table's rAF can be routed into it
  state.presenting = true;
  button.textContent = 'Exit VR';
  button.onclick = () => session.end();
  try {
    window.parent?.postMessage({ type: 'pinball-xr:presenting', on: true }, location.origin);
  } catch {}
}

function onEnd() {
  const r = ctx.renderer;
  state.presenting = false;
  releaseAll();
  r.setAnimationLoop(null);
  const pending = [...queue.values()];
  queue = new Map();
  for (const cb of pending) nativeRAF(cb);
  const s = state.saved;
  if (s) {
    (s.parent || ctx.scene).add(ctx.camera);
    ctx.camera.near = s.near;
    ctx.camera.far = s.far;
    ctx.camera.updateProjectionMatrix();
    r.shadowMap.autoUpdate = s.shadowAuto;
  }
  compensateScale(0);
  state.rig?.removeFromParent();
  button.textContent = 'Enter VR';
  button.onclick = enterVR;
  try {
    window.parent?.postMessage({ type: 'pinball-xr:presenting', on: false }, location.origin);
  } catch {}
}

// ------------------------------------------------------------------ rig, views, panel, hands
function buildRig() {
  if (state.rig) return;
  const rig = new THREE.Group();
  rig.name = 'pinball-xr-rig';
  state.rig = rig;
  // floating score / help panel (rig-local metres)
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  state.hudCanvas = c;
  state.hudTex = new THREE.CanvasTexture(c);
  state.hudTex.colorSpace = THREE.SRGBColorSpace;
  const hud = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.24),
    new THREE.MeshBasicMaterial({ map: state.hudTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }),
  );
  hud.renderOrder = 999;
  hud.position.set(0, 0.32, -0.85);
  hud.rotation.x = -0.22;
  rig.add(hud);
  state.hud = hud;
  // view-change blink
  const blink = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }),
  );
  blink.renderOrder = 1000;
  blink.visible = false;
  state.blink = blink;
  rig.add(blink);
  // controllers: small glowing pucks; hands: joint dots
  for (const side of ['left', 'right']) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.07, 4, 10), new THREE.MeshBasicMaterial({ color: side === 'left' ? 0xff2fa8 : 0x22f3ff, fog: false }));
    body.rotation.x = Math.PI / 2;
    g.add(body);
    g.visible = false;
    rig.add(g);
    state.controllers[side] = g;
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: side === 'left' ? 0xff8ad0 : 0x9af8ff, fog: false }), 25);
    dots.visible = false;
    dots.frustumCulled = false;
    rig.add(dots);
    state.hands[side] = dots;
  }
}

/**
 * In a scaled rig, view-space depth is world distance / scale. Point sprites and fog are computed
 * from view depth, so they are compensated here (and restored on exit).
 */
function compensateScale(s) {
  ctx.scene.traverse((o) => {
    const m = o.material;
    if (o.isPoints && m && m.sizeAttenuation !== false) {
      if (m.userData.xrBaseSize === undefined) m.userData.xrBaseSize = m.size;
      m.size = s ? m.userData.xrBaseSize / s : m.userData.xrBaseSize;
    }
  });
  const f = ctx.scene.fog;
  if (f) {
    if (f.userData === undefined) f.userData = {};
    if (f.isFogExp2) {
      if (f.userData.xrBase === undefined) f.userData.xrBase = f.density;
      f.density = s ? f.userData.xrBase * s : f.userData.xrBase;
    } else if (f.isFog) {
      if (f.userData.xrBase === undefined) f.userData.xrBase = [f.near, f.far];
      f.near = s ? f.userData.xrBase[0] / s : f.userData.xrBase[0];
      f.far = s ? f.userData.xrBase[1] / s : f.userData.xrBase[1];
    }
  }
}

function applyView(i, withBlink = true) {
  const v = CFG.views[i % CFG.views.length];
  state.view = i % CFG.views.length;
  const s = v.scale;
  compensateScale(s);
  state.rig.scale.setScalar(s);
  state.rig.position.set(v.eye[0], v.eye[1] + state.heightOffset * s, v.eye[2]);
  state.rig.rotation.set(0, v.yaw || 0, 0);
  if (withBlink) {
    state.blinkT = 0.35;
    state.blink.visible = true;
  }
  state.hudLast = 0;
  // the panel gets a little closer in the giant view so it stays readable
  if (state.hud) state.hud.position.set(0, v.hudY ?? 0.32, v.hudZ ?? -0.85);
}

function textOf(sel) {
  if (!sel) return '';
  const el = document.querySelector(sel);
  return el ? (el.textContent || '').trim() : '';
}

function drawHud() {
  const c = state.hudCanvas;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(12,6,34,0.82)';
  roundRect(g, 8, 8, c.width - 16, c.height - 16, 40);
  g.fill();
  g.strokeStyle = '#c6ff1a';
  g.lineWidth = 6;
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ff7ad1';
  g.font = "700 40px 'Audiowide','ChakraPetch',sans-serif";
  g.fillText(CFG.title.toUpperCase(), c.width / 2, 56);
  g.fillStyle = '#ffffff';
  g.font = "700 92px 'ChakraPetch','Audiowide',sans-serif";
  g.fillText(textOf(CFG.scoreSelector) || '0', c.width / 2, 150);
  const ball = textOf(CFG.ballSelector);
  const v = CFG.views[state.view];
  g.fillStyle = '#22f3ff';
  g.font = "700 34px 'ChakraPetch',sans-serif";
  g.fillText(`${ball ? ball + '   ·   ' : ''}VIEW ${state.view + 1}/${CFG.views.length}: ${v.label.toUpperCase()}`, c.width / 2, 228);
  g.fillStyle = '#d8cfff';
  g.font = "600 25px 'ChakraPetch',sans-serif";
  const hands = state.hands.left?.visible || state.hands.right?.visible;
  const help = hands
    ? ['Pinch: flippers  ·  Right middle-finger pinch: start / launch', 'Left middle-finger pinch: change view  ·  Shove a hand: nudge']
    : ['Triggers: flippers  ·  A or pull right stick back, release: start / launch', 'B / Y: change view  ·  Click a stick or shake: nudge  ·  Left stick up/down: height'];
  g.fillText(help[0], c.width / 2, 290);
  g.fillText(help[1], c.width / 2, 328);
  state.hudTex.needsUpdate = true;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ------------------------------------------------------------------ per-frame XR
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpM = new THREE.Matrix4();
const JOINTS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', 'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip', 'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip', 'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip', 'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'];

function edge(id, now) {
  const was = !!state.prev[id];
  state.prev[id] = now;
  return now && !was ? 1 : !now && was ? -1 : 0;
}

function pulse(source, strength = 0.5, ms = 25) {
  try {
    source.gamepad?.hapticActuators?.[0]?.pulse?.(strength, ms);
  } catch {}
}

function nudgeFrom(dx) {
  if (state.nudgeCooldown > 0) return;
  state.nudgeCooldown = 0.6;
  const k = CFG.keys;
  if (dx < -0.4 && k.nudgeLeft) tap(k.nudgeLeft);
  else if (dx > 0.4 && k.nudgeRight) tap(k.nudgeRight);
  else tap(k.nudge);
}

let lastT = 0;
function xrFrame(t, frame) {
  const r = ctx.renderer;
  if (!state.presenting) return;
  const dt = lastT ? Math.min(0.1, Math.max(0.001, (t - lastT) / 1000)) : 1 / 72;
  lastT = t;
  state.nudgeCooldown = Math.max(0, state.nudgeCooldown - dt);
  if (frame) handleInput(frame, dt);
  // keep shadows cheap: refresh the shadow map every 4th frame
  if (++state.shadowFrame % 4 === 0) r.shadowMap.needsUpdate = true;
  if (state.blinkT > 0) {
    state.blinkT -= dt;
    state.blink.material.opacity = Math.min(1, Math.sin(Math.max(0, state.blinkT) / 0.35 * Math.PI) * 1.6);
    if (state.blinkT <= 0) state.blink.visible = false;
  }
  if (state.hud && t - state.hudLast > 160) {
    state.hudLast = t;
    state.hud.visible = state.hudVisible;
    if (state.hudVisible) drawHud();
  }
  // run the table's own frame (it renders through the patched composer)
  const cbs = [...queue.values()];
  queue = new Map();
  if (cbs.length) for (const cb of cbs) cb(t);
  else r.render(ctx.scene, ctx.camera);
}

function handleInput(frame, dt) {
  const ref = ctx.renderer.xr.getReferenceSpace();
  if (!ref) return;
  const k = CFG.keys;
  let anyHand = false;
  const want = { left: false, right: false, launch: false };
  for (const source of frame.session.inputSources) {
    const side = source.handedness === 'left' ? 'left' : source.handedness === 'right' ? 'right' : null;
    if (!side) continue;
    // ---------------- hands
    if (source.hand) {
      anyHand = true;
      const dots = state.hands[side];
      state.controllers[side].visible = false;
      dots.visible = true;
      const pos = {};
      let n = 0;
      for (const name of JOINTS) {
        const space = source.hand.get(name);
        const pose = space && frame.getJointPose(space, ref);
        if (!pose) continue;
        const p = pose.transform.position;
        pos[name] = tmpV.set(p.x, p.y, p.z).clone();
        tmpM.makeTranslation(p.x, p.y, p.z);
        dots.setMatrixAt(n++, tmpM);
      }
      dots.count = n;
      dots.instanceMatrix.needsUpdate = true;
      const thumb = pos['thumb-tip'];
      if (thumb) {
        const idx = pos['index-finger-tip'];
        const mid = pos['middle-finger-tip'];
        const prevPinch = !!state.prev[`${side}-pinch`];
        const pinch = idx ? thumb.distanceTo(idx) < (prevPinch ? 0.03 : 0.018) : false;
        const prevMid = !!state.prev[`${side}-mid`];
        const midPinch = !pinch && mid ? thumb.distanceTo(mid) < (prevMid ? 0.03 : 0.02) : false;
        state.prev[`${side}-pinch`] = pinch;
        if (pinch) want[side] = true;
        const e = edge(`${side}-mid-edge`, midPinch);
        state.prev[`${side}-mid`] = midPinch;
        if (side === 'right' && midPinch) want.launch = true;
        if (side === 'left' && e === 1) applyView(state.view + 1);
      }
      const wrist = pos.wrist;
      if (wrist) trackShove(side, wrist, dt);
      continue;
    }
    // ---------------- controllers
    state.hands[side].visible = false;
    const grip = source.gripSpace && frame.getPose(source.gripSpace, ref);
    const ctl = state.controllers[side];
    if (grip) {
      const p = grip.transform.position;
      const o = grip.transform.orientation;
      ctl.position.set(p.x, p.y, p.z);
      ctl.quaternion.set(o.x, o.y, o.z, o.w);
      ctl.visible = true;
      trackShove(side, tmpV.set(p.x, p.y, p.z), dt);
    }
    const gp = source.gamepad;
    if (!gp) continue;
    const b = (i) => !!gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5);
    const ax = (i) => gp.axes[i] ?? 0;
    const flip = b(0) || b(1);
    if (flip) want[side] = true;
    if (edge(`${side}-flip`, flip) === 1) pulse(source, 0.7, 22);
    if (side === 'right' && (b(4) || ax(3) > 0.6)) want.launch = true;
    if (side === 'left' && b(4)) want.launch = true;
    if (edge(`${side}-view`, b(5)) === 1) applyView(state.view + 1);
    if (edge(`${side}-stick`, b(3)) === 1) nudgeFrom(side === 'left' ? -0.6 : 0.6);
    if (side === 'left') {
      const y = ax(3);
      const e = edge('left-height', Math.abs(y) > 0.7);
      if (e === 1) {
        state.heightOffset = Math.max(-0.5, Math.min(0.5, state.heightOffset + (y < 0 ? 0.05 : -0.05)));
        applyView(state.view, false);
      }
    }
  }
  key(k.left, want.left);
  key(k.right, want.right);
  key(k.launch, want.launch);
  void anyHand;
}

/** A quick deliberate shove (> 1.6 m/s) with a hand or controller nudges the table. */
function trackShove(side, p, dt) {
  const last = state.lastPos[side];
  if (last) {
    const vx = (p.x - last.x) / dt;
    const vz = (p.z - last.z) / dt;
    const speed = Math.hypot(vx, vz);
    if (speed > 1.6) nudgeFrom(Math.abs(vx) > Math.abs(vz) ? Math.sign(vx) : 0);
    last.copy(p);
  } else {
    state.lastPos[side] = p.clone();
  }
}

void tmpQ;
