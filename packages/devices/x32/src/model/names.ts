// SETUP › Scribble strip (UM 7.5.5): the name, colour of every channel, bus, matrix, main and DCA
// scribble strip, and the name edit pop-up: the 4th encoder moves the cursor (push: backspace), the
// 5th picks a character (push: insert), the 6th picks capitals / small letters / numbers and symbols
// (push: done). On the site the computer keyboard types into the pop-up too.

import { defaultName, NAME_LEN, stripId, type X32State } from './state'

export const NAME_MAX = NAME_LEN

/** Capitals, small letters, numbers and symbols (the pop-up's three keyboards). */
export const CHARSETS: readonly string[] = [
  ' ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  ' abcdefghijklmnopqrstuvwxyz',
  ' 0123456789-_.,:;!?+*/#&()[]<>=@\'"',
]

/** Common names offered by the 4th encoder (the console's preset names, a short list). */
export const PRESET_NAMES: readonly string[] = [
  'Kick', 'Snare', 'HiHat', 'Tom 1', 'Tom 2', 'Floor Tom', 'OH L', 'OH R', 'Bass', 'Bass DI', 'Gtr', 'Gtr L', 'Gtr R', 'Keys L', 'Keys R',
  'Piano', 'Vox', 'Lead Vox', 'BV 1', 'BV 2', 'Choir', 'Sax', 'Trumpet', 'Click', 'Talkback', 'Playback L', 'Playback R', 'FOH', 'Mon',
  'IEM 1', 'IEM 2', 'Wedge 1', 'Wedge 2', 'Sub', 'Fill', 'Delay', 'Reverb', 'Drums', 'Band', 'Vocals',
]

/** Everything with a scribble strip: CH 1-32, AUX 1-8, FX RTN, BUS 1-16, MAIN LR, M/C, MTX 1-6, DCA 1-8. */
export function scribbleTargets(): string[] {
  return [
    ...Array.from({ length: 48 }, (_, k) => stripId(k)),
    ...Array.from({ length: 16 }, (_, i) => `bus${i + 1}`),
    'main', 'mainc',
    ...Array.from({ length: 6 }, (_, i) => `mtx${i + 1}`),
    ...Array.from({ length: 8 }, (_, i) => `dca${i + 1}`),
  ]
}

/** The thing a scribble target names (its name and colour live there). */
export function namedOf<T extends X32State>(s: T, id: string): T['strips'][number] | T['dcas'][number] | T['main'] | T['buses'][number] | null {
  const n = Number(/\d+$/.exec(id)?.[0] ?? 0) - 1
  if (/^(ch|aux|fx)\d+$/.test(id)) {
    const k = id.startsWith('ch') ? n : id.startsWith('aux') ? 32 + n : 40 + n
    return s.strips[k] ?? null
  }
  if (id.startsWith('bus')) return s.buses[n] ?? null
  if (id.startsWith('mtx')) return s.matrices[n] ?? null
  if (id.startsWith('dca')) return s.dcas[n] ?? null
  if (id === 'main') return s.main
  if (id === 'mainc') return s.mainC
  return null
}

/** The name a scribble strip shows: the user's or the console's default. */
export function targetName(s: X32State, id: string): string {
  return namedOf(s, id)?.name || defaultName(id)
}

/** Inserts a character at the cursor (names stop at 12 characters). */
export function insertChar(name: string, cursor: number, ch: string): { name: string; cursor: number } {
  const c = Math.max(0, Math.min(name.length, cursor))
  if (name.length >= NAME_MAX) return { name, cursor: c }
  return { name: name.slice(0, c) + ch + name.slice(c), cursor: c + 1 }
}

/** Deletes the character before the cursor. */
export function backspace(name: string, cursor: number): { name: string; cursor: number } {
  const c = Math.max(0, Math.min(name.length, cursor))
  if (c === 0) return { name, cursor: 0 }
  return { name: name.slice(0, c - 1) + name.slice(c), cursor: c - 1 }
}
