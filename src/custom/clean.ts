/**
 * Cleaning for anything a player types or adds that others might see.
 * The sign filter is a starter list: a public launch still needs real moderation
 * (report button wired to a person, server-side checks). People can always hide or
 * block a visitor, which also hides that visitor's sign.
 */
export type SignStyle = 'neon' | 'script' | 'retro' | 'serif';
export const SIGN_STYLES: SignStyle[] = ['neon', 'script', 'retro', 'serif'];
export type SignSpec = { text: string; color: string; style: SignStyle };

export const SIGN_MAX = 22;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const URLISH = /(https?:|www\.|\.com|\.net|\.org|\.gg|\.io|\/\/)/gi;
// base64 so the list isn't plain text in the source; matched on letters only (so "f.u.c.k" is caught too)
const BLOCK_B64 =
  'ZnVjayxzaGl0LGN1bnQsYml0Y2gsYXNzaG9sZSxkaWNrLGNvY2sscHVzc3ksd2hvcmUsc2x1dCxmYWcsbmlnZ2VyLG5pZ2dhLHJldGFyZCxrayxuYXppLHJhcGUsa2lsbHlvdXJzZWxmLGt5cyxjaGluayxzcGljLGt5a2UsdHJhbm55LGR5a2UscGVkbyxwb3Ju';
let blockList: string[] | null = null;
function blocked(): string[] {
  if (!blockList) {
    try {
      blockList = atob(BLOCK_B64).split(',');
    } catch {
      blockList = [];
    }
  }
  return blockList;
}

/** True when the text holds a blocked word (letters compared without spaces, dots or digits-for-letters). */
export function isBlockedText(text: string): boolean {
  const flat = text
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/[^a-z]/g, '');
  return blocked().some((w) => w.length > 2 && flat.includes(w)) || /\bkk\b/i.test(text);
}

export function cleanSignText(raw: unknown): string {
  let s = typeof raw === 'string' ? raw : '';
  s = s.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '');
  s = s.replace(URLISH, '').replace(/\s+/g, ' ').trim().slice(0, SIGN_MAX);
  return s;
}

/** A sign from another visitor: cleaned, and dropped entirely if it trips the filter. */
export function cleanSign(raw: any): SignSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const text = cleanSignText(raw.text);
  if (!text || isBlockedText(text)) return null;
  return {
    text,
    color: COLOR_RE.test(raw.color) ? raw.color : '#ff2fa8',
    style: SIGN_STYLES.includes(raw.style) ? raw.style : 'neon',
  };
}

/** Game links: https only (or a page on this same site). */
export function cleanGameUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim(), location.href);
    if (u.protocol === 'https:' || u.origin === location.origin) return u.href;
  } catch {
    /* not a URL */
  }
  return null;
}
