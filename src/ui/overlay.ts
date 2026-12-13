/**
 * Flat-screen (desktop / mobile) UI for Evo's Arcade: splash + consent,
 * HUD, play prompt, game overlay, info cards, people & safety panel,
 * emotes and the touch joystick. In VR the world-space labels take over.
 */
import type { WorldDef } from '../arcade/portals.js';
import type { MachineDef } from '../arcade/machine-types.js';
import { cleanName, EMOTES, type Emote } from '../net/presence.js';

const SWATCHES = ['#ff2fa8', '#22f3ff', '#c6ff1a', '#ff8a1f', '#fff23a', '#8a3dff', '#ff5e5e', '#ffffff'];

const CSS = `
.ea { position: fixed; z-index: 20; font-family: 'ChakraPetch', system-ui, sans-serif; color: #f6f0ff; }
.ea * { box-sizing: border-box; }
.ea-btn { font: 700 15px 'ChakraPetch', system-ui, sans-serif; letter-spacing: .04em; border: 2px solid #c6ff1a; background: rgba(20,8,46,.88);
  color: #fff; border-radius: 999px; padding: 10px 18px; cursor: pointer; text-transform: uppercase; }
.ea-btn:hover, .ea-btn:focus-visible { background: #c6ff1a; color: #12062b; outline: none; }
.ea-btn.pink { border-color: #ff2fa8; } .ea-btn.pink:hover { background: #ff2fa8; color: #fff; }
.ea-btn.cyan { border-color: #22f3ff; } .ea-btn.cyan:hover { background: #22f3ff; color: #12062b; }
.ea-btn[disabled] { opacity: .4; cursor: not-allowed; }
#ea-splash { inset: 0; display: flex; align-items: center; justify-content: center; background: radial-gradient(ellipse at 50% 30%, #3a0f6e 0%, #0b0626 70%); z-index: 40; overflow: auto; padding: 16px; }
#ea-splash .card { width: min(560px, 100%); background: rgba(12,6,34,.9); border: 3px solid #ff2fa8; border-radius: 28px; padding: 26px 26px 20px; box-shadow: 0 0 40px #ff2fa866; }
#ea-splash h1 { font: 400 clamp(34px, 7vw, 56px) 'Audiowide', sans-serif; margin: 0; text-align: center; color: #fff; text-shadow: 0 0 18px #ff2fa8, 0 0 4px #ff2fa8; }
#ea-splash .tag { text-align: center; color: #22f3ff; letter-spacing: .2em; font-size: 13px; margin: 4px 0 18px; }
#ea-splash label { display: block; font-size: 13px; color: #c9bfff; margin: 12px 0 6px; text-transform: uppercase; letter-spacing: .1em; }
#ea-splash input[type=text] { width: 100%; font: 700 18px 'ChakraPetch', sans-serif; padding: 10px 14px; border-radius: 12px; border: 2px solid #8a3dff; background: #12062b; color: #fff; }
.ea-sw { display: flex; gap: 8px; flex-wrap: wrap; }
.ea-sw button { width: 34px; height: 34px; border-radius: 50%; border: 3px solid transparent; cursor: pointer; }
.ea-sw button[aria-pressed=true] { border-color: #fff; box-shadow: 0 0 10px #fff; }
.ea-mode { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ea-mode button { text-align: left; padding: 12px; border-radius: 16px; border: 2px solid #4b2c7a; background: #12062b; color: #fff; cursor: pointer; font: 700 15px 'ChakraPetch', sans-serif; }
.ea-mode button small { display: block; font-weight: 400; color: #c9bfff; margin-top: 4px; font-size: 12px; line-height: 1.35; }
.ea-mode button[aria-pressed=true] { border-color: #c6ff1a; box-shadow: 0 0 12px #c6ff1a55; }
.ea-disclose { font-size: 12px; line-height: 1.45; color: #d9d2f5; background: #1b0b40; border-radius: 12px; padding: 10px 12px; margin-top: 10px; }
.ea-row { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 18px; }
.ea-fine { text-align: center; font-size: 11px; color: #9d93c9; margin-top: 12px; }
#ea-hud { top: 12px; left: 12px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
#ea-hud .pill { background: rgba(12,6,34,.8); border: 2px solid #22f3ff; border-radius: 999px; padding: 6px 12px; font-size: 13px; }
#ea-status { top: 56px; left: 12px; font-size: 12px; color: #c9bfff; background: rgba(12,6,34,.7); padding: 4px 10px; border-radius: 8px; }
#ea-prompt { left: 50%; bottom: 26px; transform: translateX(-50%); }
#ea-prompt .ea-btn { font-size: 18px; padding: 14px 26px; box-shadow: 0 0 22px #c6ff1a88; }
#ea-emotes { right: 12px; bottom: 18px; display: flex; flex-direction: column; gap: 6px; }
#ea-emotes button { font-size: 22px; width: 46px; height: 46px; border-radius: 50%; border: 2px solid #8a3dff; background: rgba(12,6,34,.85); cursor: pointer; }
#ea-panel { top: 56px; left: 12px; width: min(340px, calc(100vw - 24px)); max-height: 70vh; overflow: auto; background: rgba(12,6,34,.95); border: 2px solid #22f3ff; border-radius: 18px; padding: 14px; }
#ea-panel h3 { margin: 4px 0 8px; font: 400 18px 'Audiowide', sans-serif; }
#ea-panel .person { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #2a1a55; }
#ea-panel .dot { width: 12px; height: 12px; border-radius: 50%; flex: none; }
#ea-panel .who { flex: 1; min-width: 0; }
#ea-panel .who small { display: block; color: #c6ff1a; }
#ea-panel .mini { font: 700 11px 'ChakraPetch', sans-serif; border: 1px solid #ff2fa8; background: transparent; color: #fff; border-radius: 999px; padding: 4px 8px; cursor: pointer; }
#ea-panel .opt { display: flex; align-items: center; gap: 8px; margin: 8px 0; font-size: 14px; }
#ea-game { inset: 0; background: #000; z-index: 50; display: flex; flex-direction: column; }
#ea-game .bar { display: flex; align-items: center; gap: 12px; padding: 6px 10px; background: #12062b; border-bottom: 2px solid #ff2fa8; }
#ea-game .bar b { font: 400 16px 'Audiowide', sans-serif; }
#ea-game iframe { flex: 1; width: 100%; border: 0; background: #000; }
#ea-info { inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(5,2,20,.6); z-index: 45; }
#ea-info .card { width: min(440px, calc(100vw - 32px)); background: #12062b; border: 3px solid #22f3ff; border-radius: 22px; padding: 22px; text-align: center; }
#ea-info h2 { font: 400 28px 'Audiowide', sans-serif; margin: 0 0 6px; }
#ea-joy { left: 22px; bottom: 22px; width: 130px; height: 130px; border-radius: 50%; border: 3px solid #22f3ff88; background: rgba(12,6,34,.35); touch-action: none; }
#ea-joy .nub { position: absolute; left: 50%; top: 50%; width: 56px; height: 56px; margin: -28px 0 0 -28px; border-radius: 50%; background: #22f3ffcc; box-shadow: 0 0 14px #22f3ff; }
#ea-tour { top: 56px; left: 12px; width: min(320px, calc(100vw - 24px)); max-height: 72vh; overflow: auto; background: rgba(12,6,34,.95); border: 2px solid #c6ff1a; border-radius: 18px; padding: 10px; }
#ea-tour button { display: block; width: 100%; text-align: left; font: 700 14px 'ChakraPetch', sans-serif; color: #fff; background: transparent; border: 0; border-radius: 10px; padding: 9px 10px; cursor: pointer; min-height: 40px; }
#ea-tour button:hover, #ea-tour button:focus-visible { background: #2a1a55; outline: none; }
#ea-tour b { color: #c6ff1a; display: inline-block; width: 2.2em; }
#ea-help { right: 12px; top: 12px; font-size: 12px; color: #c9bfff; background: rgba(12,6,34,.7); padding: 6px 10px; border-radius: 10px; max-width: 46vw; text-align: right; }
.ea-hidden { display: none !important; }
@media (max-width: 640px) {
  #ea-help { top: auto; bottom: 168px; left: 12px; right: 12px; max-width: none; text-align: center; }
  #ea-hud .ea-btn { padding: 8px 12px; font-size: 13px; }
}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html) e.innerHTML = html;
  return e;
}

function store(key: string, val?: string): string | null {
  try {
    if (val === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, val);
  } catch {
    /* storage unavailable (some hosts / private mode) */
  }
  return null;
}

export type SplashResult = { mode: 'with' | 'solo'; vr: boolean; name: string; color: string };
export type PersonRow = { id: string; name: string; color: string; status: string; hidden: boolean; blocked: boolean };

export { el, escapeHtml };

export class ArcadeUI {
  private hud = el('div', { id: 'ea-hud', class: 'ea ea-hidden' });
  private status = el('div', { id: 'ea-status', class: 'ea ea-hidden', role: 'status', 'aria-live': 'polite' });
  private prompt = el('div', { id: 'ea-prompt', class: 'ea ea-hidden' });
  private emotes = el('div', { id: 'ea-emotes', class: 'ea ea-hidden' });
  private panel = el('div', { id: 'ea-panel', class: 'ea ea-hidden' });
  private help = el('div', { id: 'ea-help', class: 'ea ea-hidden' });
  private tour = el('div', { id: 'ea-tour', class: 'ea ea-hidden', role: 'menu', 'aria-label': 'Tour stops' });
  private game: HTMLDivElement | null = null;
  private promptAction: (() => void) | null = null;
  private peopleCount = el('span', { class: 'pill' }, 'Solo');
  private vrBtn: HTMLButtonElement;
  private people: PersonRow[] = [];
  private mp = false;

  onEnterVR: () => void = () => {};
  onEmote: (e: Emote) => void = () => {};
  onHide: (id: string, hidden: boolean) => void = () => {};
  onBlock: (id: string) => void = () => {};
  onToggle: (key: 'hideAll' | 'bubble' | 'music' | 'hideSigns', value: boolean) => void = () => {};
  onMyArcade: () => void = () => {};
  onLeaveRoom: () => void = () => {};
  onGameClosed: () => void = () => {};
  settings = { hideAll: false, bubble: true, music: true, hideSigns: false };

  constructor(private xrSupported: boolean) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    this.vrBtn = el('button', { class: 'ea-btn pink', type: 'button' }, 'Enter VR');
    this.vrBtn.onclick = () => this.onEnterVR();
    if (!xrSupported) this.vrBtn.classList.add('ea-hidden');
    const peopleBtn = el('button', { class: 'ea-btn cyan', type: 'button', 'aria-expanded': 'false' }, 'People & Safety');
    peopleBtn.onclick = () => {
      const open = this.panel.classList.toggle('ea-hidden') === false;
      peopleBtn.setAttribute('aria-expanded', String(open));
      this.renderPanel();
    };
    const title = el('span', { class: 'pill', style: "font-family:'Audiowide';border-color:#ff2fa8" }, "Evo's Arcade");
    const mineBtn = el('button', { class: 'ea-btn pink', type: 'button' }, 'My Arcade');
    mineBtn.onclick = () => this.onMyArcade();
    this.hud.append(title, this.peopleCount, peopleBtn, mineBtn, this.vrBtn);
    for (const e of EMOTES) {
      const b = el('button', { type: 'button', 'aria-label': `Emote ${e}`, title: 'Send emote' }, e);
      b.onclick = () => this.onEmote(e);
      this.emotes.appendChild(b);
    }
    document.body.append(this.hud, this.status, this.prompt, this.emotes, this.panel, this.help, this.tour);
    window.addEventListener('keydown', (ev) => {
      if (this.game) return;
      if ((ev.code === 'KeyE' || ev.code === 'Enter') && this.promptAction && !(ev.target instanceof HTMLInputElement)) {
        ev.preventDefault();
        this.promptAction();
      }
    });
  }

  /** Numbered tour stops: jump to each area / machine (handy for reviews and new visitors). */
  setTour(stops: Array<{ label: string }>, go: (i: number) => void) {
    const btn = el('button', { class: 'ea-btn', type: 'button', 'aria-expanded': 'false' }, 'Tour');
    btn.onclick = () => {
      const open = this.tour.classList.toggle('ea-hidden') === false;
      btn.setAttribute('aria-expanded', String(open));
      this.panel.classList.add('ea-hidden');
    };
    this.hud.insertBefore(btn, this.vrBtn);
    this.tour.innerHTML = '';
    stops.forEach((s, i) => {
      const b = el('button', { type: 'button', role: 'menuitem' });
      b.innerHTML = `<b>${i + 1}</b>`;
      b.appendChild(document.createTextNode(s.label));
      b.onclick = () => {
        go(i);
        this.tour.classList.add('ea-hidden');
        btn.setAttribute('aria-expanded', 'false');
        this.setStatus(`Stop ${i + 1}: ${s.label}`);
      };
      this.tour.appendChild(b);
    });
  }

  /** First screen: name, colour, explicit choice of multiplayer or solo. */
  showSplash(): Promise<SplashResult> {
    return new Promise((resolve) => {
      const wrap = el('div', { id: 'ea-splash', class: 'ea' });
      const card = el('div', { class: 'card', role: 'dialog', 'aria-labelledby': 'ea-title' });
      const savedName = store('ea.name') ?? '';
      const savedColor = store('ea.color') ?? SWATCHES[Math.floor(Math.random() * SWATCHES.length)];
      card.innerHTML = `
        <h1 id="ea-title">Evo's Arcade</h1>
        <div class="tag">PINBALL ★ VIDEO GAMES ★ LOUNGE</div>
        <label for="ea-name">Your name</label>
        <input id="ea-name" type="text" maxlength="18" autocomplete="off" spellcheck="false" placeholder="Guest">
        <label>Avatar colour</label>
        <div class="ea-sw" role="group" aria-label="Avatar colour"></div>
        <label>How do you want to visit?</label>
        <div class="ea-mode" role="group" aria-label="Visit mode">
          <button type="button" data-mode="with" aria-pressed="false">Hang out with others<small>See other visitors in this room and send emotes.</small></button>
          <button type="button" data-mode="solo" aria-pressed="false">Solo<small>Just you. Nothing is shared.</small></button>
        </div>
        <div class="ea-disclose" id="ea-disc">
          <b>What "with others" shares:</b> the name and colour you pick, where you are in the arcade, which game you're playing, and the words on your neon sign if you light one in My Arcade.
          It goes straight to other visitors over encrypted peer-to-peer connections. Public relays only introduce you,
          and as with any peer-to-peer app, people in the room can see your IP address.
          No voice, camera or text chat, and nothing is kept on a server. Your name, colour and mode choice are remembered on this device only.
        </div>
        <div class="ea-row">
          <button class="ea-btn" type="button" id="ea-go" disabled>Enter arcade</button>
          <button class="ea-btn pink" type="button" id="ea-go-vr" disabled>Enter in VR</button>
        </div>
        <div class="ea-fine">Comfort: teleport + snap turn by default in VR. Gentle lights, no strobing.</div>`;
      wrap.appendChild(card);
      document.body.appendChild(wrap);
      const name = card.querySelector<HTMLInputElement>('#ea-name')!;
      name.value = savedName;
      let color = savedColor;
      let mode: 'with' | 'solo' | null = (store('ea.mode') as any) || null;
      const sw = card.querySelector('.ea-sw')!;
      for (const c of SWATCHES) {
        const b = el('button', { type: 'button', style: `background:${c}`, 'aria-label': `Colour ${c}`, 'aria-pressed': String(c === color) });
        b.onclick = () => {
          color = c;
          sw.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        };
        sw.appendChild(b);
      }
      const go = card.querySelector<HTMLButtonElement>('#ea-go')!;
      const goVr = card.querySelector<HTMLButtonElement>('#ea-go-vr')!;
      if (!this.xrSupported) goVr.classList.add('ea-hidden');
      if (import.meta.env.VITE_PREVIEW) {
        const withBtn = card.querySelector<HTMLButtonElement>('[data-mode=with]')!;
        withBtn.disabled = true;
        withBtn.style.opacity = '0.45';
        withBtn.querySelector('small')!.textContent = 'Works in the full build. This review preview is solo only.';
        if (mode === 'with') mode = null;
        goVr.classList.add('ea-hidden');
        card.querySelector('.ea-fine')!.textContent = 'Review preview: flat screen and solo only. VR and multiplayer run in the full build. Use Tour to jump to each stop.';
      }
      const sync = () => {
        card.querySelectorAll<HTMLButtonElement>('.ea-mode button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
        go.disabled = goVr.disabled = !mode;
      };
      card.querySelectorAll<HTMLButtonElement>('.ea-mode button').forEach((b) => {
        b.onclick = () => {
          mode = b.dataset.mode as 'with' | 'solo';
          sync();
        };
      });
      sync();
      const finish = (vr: boolean) => {
        if (!mode) return;
        const n = cleanName(name.value);
        store('ea.name', n);
        store('ea.color', color);
        store('ea.mode', mode);
        wrap.remove();
        resolve({ mode, vr, name: n, color });
      };
      go.onclick = () => finish(false);
      goVr.onclick = () => finish(true);
      name.addEventListener('keydown', (e) => e.key === 'Enter' && finish(false));
    });
  }

  showHud(multiplayer: boolean, touch: boolean) {
    this.mp = multiplayer;
    this.hud.classList.remove('ea-hidden');
    this.emotes.classList.toggle('ea-hidden', !multiplayer);
    this.peopleCount.textContent = multiplayer ? '1 here' : 'Solo';
    this.help.classList.remove('ea-hidden');
    this.help.textContent = touch ? 'Left stick: walk · Drag: look · Tap a machine to play' : 'WASD: walk · Drag: look · Click a machine or press E nearby to play';
    window.setTimeout(() => this.help.classList.add('ea-hidden'), 12000);
  }

  setStatus(msg: string) {
    this.status.textContent = msg;
    this.status.classList.toggle('ea-hidden', !msg);
    if (msg) window.setTimeout(() => this.status.textContent === msg && this.status.classList.add('ea-hidden'), 6000);
  }

  setPrompt(text: string | null, action: (() => void) | null) {
    this.promptAction = action;
    if (!text || this.game) {
      this.prompt.classList.add('ea-hidden');
      return;
    }
    this.prompt.innerHTML = '';
    const b = el('button', { class: 'ea-btn', type: 'button' }, text);
    b.onclick = () => action?.();
    this.prompt.appendChild(b);
    this.prompt.classList.remove('ea-hidden');
  }

  setXRVisible(inXR: boolean) {
    for (const n of [this.hud, this.emotes, this.prompt, this.help]) n.style.visibility = inXR ? 'hidden' : '';
  }

  /** Full-screen table with a Back to Arcade bar. */
  openGame(def: Pick<MachineDef, 'title' | 'url'>, onFrameLoad?: (frame: HTMLIFrameElement) => void) {
    if (!def.url) return;
    this.closeGame(false);
    const g = el('div', { id: 'ea-game', class: 'ea', role: 'dialog', 'aria-label': def.title });
    const bar = el('div', { class: 'bar' });
    const back = el('button', { class: 'ea-btn', type: 'button' }, '◀ Back to Arcade');
    back.onclick = () => this.closeGame(true);
    bar.append(back, el('b', {}, escapeHtml(def.title)));
    // Games hosted on another site (e.g. evo.ist) may refuse to be shown inside the arcade:
    // always offer a plain link that opens the game on its own page.
    let external = false;
    try {
      external = new URL(def.url, location.href).origin !== location.origin;
    } catch {
      external = false;
    }
    if (external) {
      const tab = el('a', { class: 'ea-btn cyan', href: def.url, target: '_blank', rel: 'noopener', style: 'margin-left:auto;text-decoration:none' }, 'Open in its own tab ↗');
      const note = el('span', { style: 'font-size:12px;color:#c9bfff' }, 'Blank screen? Open it in its own tab.');
      bar.append(note, tab);
    }
    const frame = el('iframe', { src: def.url, title: def.title, allow: 'autoplay; fullscreen; gamepad; screen-wake-lock; xr-spatial-tracking', allowfullscreen: 'true' });
    if (onFrameLoad) frame.addEventListener('load', () => onFrameLoad(frame), { once: true });
    g.append(bar, frame);
    document.body.appendChild(g);
    this.game = g;
    this.prompt.classList.add('ea-hidden');
    window.setTimeout(() => frame.focus(), 300);
  }

  closeGame(notify: boolean) {
    if (!this.game) return;
    const f = this.game.querySelector('iframe');
    if (f) f.src = 'about:blank';
    this.game.remove();
    this.game = null;
    if (notify) this.onGameClosed();
  }

  get gameOpen() {
    return this.game !== null;
  }

  showInfo(def: Pick<MachineDef, 'title' | 'status'> & { subtitle?: string }, note?: string) {
    const wrap = el('div', { id: 'ea-info', class: 'ea' });
    const lines = note
      ? `<p>${escapeHtml(note)}</p>`
      : def.status === 'coming-soon'
        ? `<p><b>${escapeHtml(def.title)}</b> is coming to Evo's Arcade soon.</p>${def.subtitle ? `<p>${escapeHtml(def.subtitle)}</p>` : ''}`
        : `<p>This bay is open. The next game lands here.</p>`;
    wrap.innerHTML = `<div class="card" role="dialog" aria-label="${escapeHtml(def.title)}"><h2>${escapeHtml(def.title)}</h2>${lines}<div class="ea-row"><button class="ea-btn" type="button">OK</button></div></div>`;
    const close = () => wrap.remove();
    wrap.querySelector('button')!.onclick = close;
    wrap.addEventListener('click', (e) => e.target === wrap && close());
    document.body.appendChild(wrap);
    wrap.querySelector<HTMLButtonElement>('button')!.focus();
  }

  /** "You're leaving the arcade" check for a world door. The world opens in a new tab. */
  showWorld(w: WorldDef) {
    document.getElementById('ea-info')?.remove();
    const wrap = el('div', { id: 'ea-info', class: 'ea' });
    let host = '';
    try {
      host = new URL(w.url).hostname;
    } catch {
      host = '';
    }
    const card = w.card ? `<img src="${escapeHtml(w.card)}" alt="" style="width:100%;border-radius:12px;margin:4px 0 10px;display:block">` : '';
    wrap.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="ea-world-t">
      ${card}<h2 id="ea-world-t">${escapeHtml(w.title)}</h2>
      ${w.subtitle ? `<p>${escapeHtml(w.subtitle)}</p>` : ''}
      <p>This door leads out of Evo's Arcade to a world on <b>${escapeHtml(w.host ?? host)}</b>. It opens in a new tab, so the arcade stays open here for when you come back.</p>
      <p style="font-size:12px;color:#c9bfff;word-break:break-all">${escapeHtml(w.url)}</p>
      <div class="ea-row">
        <a class="ea-btn pink" id="ea-world-go" href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Visit ${escapeHtml(w.title)} ↗</a>
        <button class="ea-btn" type="button" id="ea-world-stay">Stay in the arcade</button>
      </div></div>`;
    const close = () => {
      wrap.remove();
      document.removeEventListener('keydown', onKey);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    wrap.querySelector<HTMLButtonElement>('#ea-world-stay')!.onclick = close;
    wrap.querySelector<HTMLAnchorElement>('#ea-world-go')!.addEventListener('click', () => {
      this.setStatus(`Opened ${w.title} in a new tab`);
      window.setTimeout(close, 50);
    });
    wrap.addEventListener('click', (e) => e.target === wrap && close());
    document.body.appendChild(wrap);
    wrap.querySelector<HTMLAnchorElement>('#ea-world-go')!.focus();
  }

  setPeople(rows: PersonRow[]) {
    this.people = rows;
    const visible = rows.filter((r) => !r.blocked).length;
    this.peopleCount.textContent = this.mp ? `${visible + 1} here` : 'Solo';
    if (!this.panel.classList.contains('ea-hidden')) this.renderPanel();
  }

  private renderPanel() {
    const p = this.panel;
    p.innerHTML = '<h3>People here</h3>';
    if (!this.people.length) p.appendChild(el('div', { style: 'color:#c9bfff;font-size:13px' }, 'Nobody else right now.'));
    for (const r of this.people) {
      if (r.blocked) continue;
      const row = el('div', { class: 'person' });
      row.appendChild(el('span', { class: 'dot', style: `background:${r.color}` }));
      const who = el('div', { class: 'who' });
      who.textContent = r.name;
      if (r.status) who.appendChild(el('small', {}, escapeHtml(r.status)));
      const hide = el('button', { class: 'mini', type: 'button' }, r.hidden ? 'Show' : 'Hide');
      hide.onclick = () => this.onHide(r.id, !r.hidden);
      const block = el('button', { class: 'mini', type: 'button', title: 'Hide this person and ignore their emotes for this visit' }, 'Block');
      block.onclick = () => this.onBlock(r.id);
      row.append(who, hide, block);
      p.appendChild(row);
    }
    p.appendChild(el('h3', { style: 'margin-top:14px' }, 'Comfort & safety'));
    const opt = (key: 'hideAll' | 'bubble' | 'music' | 'hideSigns', label: string) => {
      const o = el('label', { class: 'opt' });
      const cb = el('input', { type: 'checkbox' }) as HTMLInputElement;
      cb.checked = this.settings[key];
      cb.onchange = () => {
        this.settings[key] = cb.checked;
        this.onToggle(key, cb.checked);
      };
      o.append(cb, document.createTextNode(label));
      p.appendChild(o);
    };
    opt('bubble', 'Personal space bubble (fade people who get too close)');
    opt('hideAll', 'Hide everyone');
    opt('hideSigns', "Hide visitors' neon signs");
    opt('music', 'Jukebox music');
    const leave = el('button', { class: 'ea-btn pink', type: 'button', style: 'margin-top:8px;width:100%' }, 'Leave room (go solo)');
    leave.onclick = () => this.onLeaveRoom();
    p.appendChild(leave);
    p.appendChild(el('p', { style: 'font-size:11px;color:#9d93c9;margin:10px 0 0' }, 'Blocks last for this visit. There is no text or voice chat, only preset emotes.'));
  }

  /** Virtual joystick for touch screens. Drives the same WASD actions IWSDK locomotion reads. */
  createJoystick() {
    const joy = el('div', { id: 'ea-joy', class: 'ea', 'aria-hidden': 'true' });
    const nub = el('div', { class: 'nub' });
    joy.appendChild(nub);
    document.body.appendChild(joy);
    const keys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false } as Record<string, boolean>;
    const setKey = (code: string, on: boolean) => {
      if (keys[code] === on) return;
      keys[code] = on;
      window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code.slice(3).toLowerCase() }));
    };
    let pid = -1;
    const move = (e: PointerEvent) => {
      const r = joy.getBoundingClientRect();
      let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      nub.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
      const th = 0.35;
      setKey('KeyW', dy < -th);
      setKey('KeyS', dy > th);
      setKey('KeyA', dx < -th);
      setKey('KeyD', dx > th);
    };
    const end = () => {
      pid = -1;
      nub.style.transform = '';
      for (const k of Object.keys(keys)) setKey(k, false);
    };
    joy.addEventListener('pointerdown', (e) => {
      pid = e.pointerId;
      joy.setPointerCapture(pid);
      move(e);
    });
    joy.addEventListener('pointermove', (e) => e.pointerId === pid && move(e));
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);
    return joy;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
