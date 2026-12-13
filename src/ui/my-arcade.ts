/**
 * "My Arcade": the player's own setup. A neon sign with their name, their own
 * music on the jukebox, their own art on the walls, and their own games
 * (web links, Visual Pinball X tables from files or a tables folder).
 * Everything is kept in this browser. Only the sign is shown to others in a room.
 */
import { cleanGameUrl, cleanSignText, isBlockedText, SIGN_MAX, SIGN_STYLES, type SignStyle } from '../custom/clean.js';
import { isTableFile, LIMITS, newId, saveSetup, scanFolder, type MyGame, type MySetup } from '../custom/store.js';
import { el } from './overlay.js';

const SWATCHES = ['#ff2fa8', '#22f3ff', '#c6ff1a', '#ff8a1f', '#fff23a', '#8a3dff', '#ff5e5e', '#ffffff'];
const STYLE_LABEL: Record<SignStyle, string> = { neon: 'Neon', script: 'Comic', retro: 'Tech', serif: 'Serif' };

const CSS = `
#ea-mine { top: 56px; right: 12px; width: min(400px, calc(100vw - 24px)); max-height: calc(100vh - 80px); overflow: auto; background: rgba(12,6,34,.96);
  border: 2px solid #ff2fa8; border-radius: 18px; padding: 14px 16px 16px; z-index: 30; }
#ea-mine h3 { margin: 0; font: 400 20px 'Audiowide', sans-serif; }
#ea-mine h4 { margin: 16px 0 6px; font: 700 14px 'ChakraPetch', sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #22f3ff; }
#ea-mine .note { font-size: 12px; color: #c9bfff; line-height: 1.4; margin: 6px 0; }
#ea-mine input[type=text], #ea-mine input[type=url] { width: 100%; font: 700 15px 'ChakraPetch', sans-serif; padding: 8px 10px; border-radius: 10px; border: 2px solid #8a3dff; background: #12062b; color: #fff; margin: 4px 0; }
#ea-mine .row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin: 6px 0; }
#ea-mine .mini { font: 700 12px 'ChakraPetch', sans-serif; border: 1px solid #c6ff1a; background: transparent; color: #fff; border-radius: 999px; padding: 6px 10px; cursor: pointer; min-height: 32px; }
#ea-mine .mini:hover, #ea-mine .mini:focus-visible { background: #c6ff1a; color: #12062b; outline: none; }
#ea-mine .mini[aria-pressed=true] { background: #ff2fa8; border-color: #ff2fa8; }
#ea-mine .item { display: flex; gap: 8px; align-items: center; padding: 6px 0; border-bottom: 1px solid #2a1a55; font-size: 14px; }
#ea-mine .item span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#ea-mine .badge { font-size: 10px; letter-spacing: .1em; border: 1px solid #8a3dff; border-radius: 999px; padding: 2px 6px; color: #c9bfff; text-transform: uppercase; }
#ea-mine .msg { font-size: 12px; color: #ffd23f; min-height: 1em; }
#ea-mine .sw button { width: 28px; height: 28px; border-radius: 50%; border: 3px solid transparent; cursor: pointer; }
#ea-mine .sw button[aria-pressed=true] { border-color: #fff; box-shadow: 0 0 8px #fff; }
`;

export type MyArcadeHooks = {
  /** Apply the setup to the room (signs, art, jukebox, presence). */
  onChange: (s: MySetup) => void;
  /** Play one of the player's games. */
  onPlay: (g: MyGame) => void;
};

export class MyArcadePanel {
  private root = el('div', { id: 'ea-mine', class: 'ea ea-hidden', role: 'dialog', 'aria-label': 'My Arcade' });
  private msg = el('div', { class: 'msg', role: 'status', 'aria-live': 'polite' });
  private signText = '';
  private signColor = SWATCHES[0];
  private signStyle: SignStyle = 'neon';

  constructor(
    private setup: MySetup,
    private hooks: MyArcadeHooks,
  ) {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    document.body.appendChild(this.root);
    if (setup.sign) {
      this.signText = setup.sign.text;
      this.signColor = setup.sign.color;
      this.signStyle = setup.sign.style;
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.root.classList.contains('ea-hidden')) this.close();
    });
  }

  get isOpen() {
    return !this.root.classList.contains('ea-hidden');
  }

  toggle(section?: 'sign' | 'music' | 'art' | 'games') {
    if (this.isOpen && !section) return this.close();
    this.render();
    this.root.classList.remove('ea-hidden');
    const target = section ? this.root.querySelector<HTMLElement>(`#mine-${section}`) : null;
    (target ?? this.root.querySelector<HTMLElement>('h3'))?.scrollIntoView({ block: 'start' });
  }

  close() {
    this.root.classList.add('ea-hidden');
  }

  private say(text: string) {
    this.msg.textContent = text;
  }

  private async commit(msg?: string) {
    const ok = await saveSetup(this.setup);
    this.hooks.onChange(this.setup);
    this.say(ok ? (msg ?? 'Saved on this device.') : 'Applied for this visit, but this browser would not save it (private browsing?).');
    this.render();
  }

  private render() {
    const r = this.root;
    const keepMsg = this.msg.textContent ?? '';
    r.innerHTML = '';
    const head = el('div', { class: 'row', style: 'justify-content:space-between;margin:0' });
    const close = el('button', { class: 'mini', type: 'button', 'aria-label': 'Close My Arcade' }, 'Close');
    close.onclick = () => this.close();
    head.append(el('h3', {}, 'My Arcade'), close);
    r.append(head);
    r.append(el('p', { class: 'note' }, 'Your music, art and games stay in this browser on this device. Your neon sign (its words and colour) is shown to people in your room.'));
    this.msg.textContent = keepMsg;
    r.append(this.msg);

    // ---------------------------------------------------------------- sign
    r.append(el('h4', { id: 'mine-sign' }, 'Neon sign'));
    const input = el('input', { type: 'text', maxlength: String(SIGN_MAX), placeholder: 'Your name or a few words', 'aria-label': 'Sign words' }) as HTMLInputElement;
    input.value = this.signText;
    input.oninput = () => (this.signText = input.value);
    r.append(input);
    const sw = el('div', { class: 'row sw', role: 'group', 'aria-label': 'Sign colour' });
    for (const c of SWATCHES) {
      const b = el('button', { type: 'button', style: `background:${c}`, 'aria-label': `Colour ${c}`, 'aria-pressed': String(c === this.signColor) });
      b.onclick = () => {
        this.signColor = c;
        sw.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      };
      sw.append(b);
    }
    r.append(sw);
    const styles = el('div', { class: 'row', role: 'group', 'aria-label': 'Lettering' });
    for (const s of SIGN_STYLES) {
      const b = el('button', { class: 'mini', type: 'button', 'aria-pressed': String(s === this.signStyle) }, STYLE_LABEL[s]);
      b.onclick = () => {
        this.signStyle = s;
        styles.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      };
      styles.append(b);
    }
    r.append(styles);
    const signRow = el('div', { class: 'row' });
    const save = el('button', { class: 'ea-btn', type: 'button' }, 'Light it up');
    save.onclick = () => {
      const text = cleanSignText(this.signText);
      if (!text) return this.say('Type a few words for your sign first.');
      if (isBlockedText(text)) return this.say('Please choose different words for your sign.');
      this.setup.sign = { text, color: this.signColor, style: this.signStyle };
      void this.commit('Your sign is lit, on the back wall above the booths.');
    };
    signRow.append(save);
    if (this.setup.sign) {
      const off = el('button', { class: 'mini', type: 'button' }, 'Turn off');
      off.onclick = () => {
        this.setup.sign = null;
        void this.commit('Sign turned off.');
      };
      signRow.append(off);
    }
    r.append(signRow);

    // ---------------------------------------------------------------- music
    r.append(el('h4', { id: 'mine-music' }, 'My music'));
    r.append(el('p', { class: 'note' }, 'Adds your songs to the jukebox. Only you hear them. Use music you own or have the rights to play.'));
    r.append(this.filePicker('Add music files', 'audio/*', true, async (files) => {
      let added = 0;
      for (const f of files) {
        if (this.setup.tracks.length >= LIMITS.tracks) break;
        if (f.size > LIMITS.trackBytes) {
          this.say(`${f.name} is too large (max ${LIMITS.trackBytes / 1048576} MB).`);
          continue;
        }
        this.setup.tracks.push({ id: newId(), name: f.name.replace(/\.[^.]+$/, ''), blob: f });
        added++;
      }
      if (added) await this.commit(`Added ${added} song${added > 1 ? 's' : ''}. Click the jukebox to switch tracks.`);
    }));
    for (const t of this.setup.tracks) r.append(this.item(t.name, 'song', () => (this.setup.tracks = this.setup.tracks.filter((x) => x !== t))));

    // ---------------------------------------------------------------- art
    r.append(el('h4', { id: 'mine-art' }, 'My art'));
    r.append(el('p', { class: 'note' }, `Up to ${LIMITS.art} pictures, framed by the entrance. Only you see them.`));
    r.append(this.filePicker('Add pictures', 'image/png,image/jpeg,image/webp,image/gif', true, async (files) => {
      let added = 0;
      for (const f of files) {
        if (this.setup.art.length >= LIMITS.art) {
          this.say(`The walls hold ${LIMITS.art} pictures. Remove one to add another.`);
          break;
        }
        if (f.size > LIMITS.artBytes) {
          this.say(`${f.name} is too large (max ${LIMITS.artBytes / 1048576} MB).`);
          continue;
        }
        this.setup.art.push({ id: newId(), name: f.name, blob: f });
        added++;
      }
      if (added) await this.commit('Your art is up by the entrance.');
    }));
    for (const a of this.setup.art) r.append(this.item(a.name, 'art', () => (this.setup.art = this.setup.art.filter((x) => x !== a))));

    // ---------------------------------------------------------------- games
    r.append(el('h4', { id: 'mine-games' }, 'My games'));
    r.append(el('p', { class: 'note' }, 'Add a web game by its link, or Visual Pinball X tables (.vpx, .vpz or .vpxz). Add only games you have the right to use.'));
    const t = el('input', { type: 'text', placeholder: 'Game title', 'aria-label': 'Game title', maxlength: '40' }) as HTMLInputElement;
    const u = el('input', { type: 'url', placeholder: 'https://… link to the game', 'aria-label': 'Game link' }) as HTMLInputElement;
    const addLink = el('button', { class: 'mini', type: 'button' }, 'Add web game');
    addLink.onclick = () => {
      const url = cleanGameUrl(u.value);
      if (!url) return this.say('Use a full https:// link.');
      if (this.setup.games.length >= LIMITS.games) return this.say('Your game list is full.');
      const title = t.value.trim().slice(0, 40) || new URL(url).hostname;
      this.setup.games.push({ id: newId(), kind: 'link', title, url });
      void this.commit(`Added ${title}.`);
    };
    r.append(t, u, el('div', { class: 'row' }, ''));
    (r.lastElementChild as HTMLElement).append(addLink);
    const tableRow = el('div', { class: 'row' });
    tableRow.append(
      this.filePicker('Add table files', '.vpx,.vpz,.vpxz', true, async (files) => {
        let added = 0;
        for (const f of files) {
          if (!isTableFile(f.name)) continue;
          if (f.size > LIMITS.tableBytes) {
            this.say(`${f.name} is too large to keep in the browser. Use "Open my tables folder" instead.`);
            continue;
          }
          this.setup.games.push({ id: newId(), kind: 'table', title: f.name.replace(/\.(vpx|vpz|vpxz)$/i, ''), file: f.name, blob: f });
          added++;
        }
        if (added) await this.commit(`Added ${added} table${added > 1 ? 's' : ''}.`);
      }),
    );
    if ('showDirectoryPicker' in window) {
      const folder = el('button', { class: 'mini', type: 'button', title: 'Finds every .vpx, .vpz and .vpxz table in a folder on this device' }, this.setup.folder ? 'Re-scan my tables folder' : 'Open my tables folder');
      folder.onclick = () => void this.scan();
      tableRow.append(folder);
    }
    r.append(tableRow);
    if (!('showDirectoryPicker' in window)) r.append(el('p', { class: 'note' }, 'Folder scanning works in Chrome and Edge on a computer. Here, add table files one by one.'));
    for (const g of this.setup.games) {
      const row = this.item(g.title, g.kind === 'link' ? 'web' : 'vpx', () => (this.setup.games = this.setup.games.filter((x) => x !== g)));
      const play = el('button', { class: 'mini', type: 'button' }, 'Play');
      play.onclick = () => this.hooks.onPlay(g);
      row.insertBefore(play, row.lastElementChild);
      r.append(row);
    }
  }

  private async scan() {
    try {
      let dir = this.setup.folder ?? null;
      if (dir && (dir as any).requestPermission) {
        const perm = await (dir as any).requestPermission({ mode: 'read' });
        if (perm !== 'granted') dir = null;
      }
      if (!dir) dir = await (window as any).showDirectoryPicker({ id: 'vpx-tables', mode: 'read' });
      if (!dir) return;
      this.say('Looking for tables…');
      const found = await scanFolder(dir);
      this.setup.folder = dir;
      const keep = this.setup.games.filter((g) => g.kind !== 'folder');
      const fromFolder: MyGame[] = found.slice(0, LIMITS.games - keep.length).map((f) => ({ id: newId(), kind: 'folder', title: f.title, file: f.file, path: f.path }));
      this.setup.games = [...keep, ...fromFolder];
      await this.commit(found.length ? `Found ${found.length} table${found.length > 1 ? 's' : ''} in ${dir.name}.` : `No .vpx, .vpz or .vpxz tables in ${dir.name}.`);
    } catch (err: any) {
      if (err?.name !== 'AbortError') this.say('Could not read that folder.');
    }
  }

  private filePicker(label: string, accept: string, multiple: boolean, onFiles: (f: File[]) => Promise<void>) {
    const wrap = el('span', {});
    const inp = el('input', { type: 'file', accept, hidden: '' }) as HTMLInputElement;
    inp.multiple = multiple;
    inp.onchange = () => {
      const files = [...(inp.files ?? [])];
      inp.value = '';
      if (files.length) void onFiles(files);
    };
    const b = el('button', { class: 'mini', type: 'button' }, label);
    b.onclick = () => inp.click();
    wrap.append(b, inp);
    return wrap;
  }

  private item(name: string, badge: string, remove: () => void) {
    const row = el('div', { class: 'item' });
    const n = el('span', { title: name });
    n.textContent = name;
    const x = el('button', { class: 'mini', type: 'button', 'aria-label': `Remove ${name}` }, 'Remove');
    x.onclick = () => {
      remove();
      void this.commit('Removed.');
    };
    row.append(n, el('span', { class: 'badge', style: 'flex:none' }, badge), x);
    return row;
  }
}
