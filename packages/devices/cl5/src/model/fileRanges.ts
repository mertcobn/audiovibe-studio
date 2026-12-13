// Ranges of the numbers in a CL5 save file (security scan, 13 Dec 2026). A loaded number outside
// its range takes the factory value back: a damaged or hand-edited file must not take the console
// down, nor feed the audio nonsense. Ranges are generous (the console's own limits sit inside).

/** Keys whose value may be ±∞ (DIMMER -∞, GATE RANGE -∞, RATIO ∞:1, levels in dB). */
const INFINITE_OK = new Set(['dimmer', 'talkbackDimmer', 'range', 'ratio', 'db'])

/** [min, max, whole numbers only]. Keyed by the last name of the path. */
const RANGES: Record<string, [number, number, boolean?]> = {
  // USER DEFINED KEYS bank A/B: an index (a damaged one crashed the console, scan 13 Dec 2026)
  keyBank: [0, 1, true],
  freq: [1, 24000],
  q: [0.01, 100],
  gain: [-200, 100],
  threshold: [-200, 50],
  pan: [-63, 63],
  attack: [0, 1000],
  hold: [0, 10000],
  release: [0, 100000],
  decay: [0, 100000],
  ratio: [1, Infinity],
  knee: [0, 10],
  width: [0, 100],
  delayMs: [0, 2000],
}

const lastKey = (path: string) => path.slice(path.lastIndexOf('.') + 1).replace(/\[\d+\]$/, '')

export function fixNumber(def: number, got: number, path: string): number {
  if (Number.isNaN(got)) return def
  const params = /\.params\.|\.units\[/.test(path)
  const key = lastKey(path)
  if (!Number.isFinite(got)) return params || INFINITE_OK.has(key) ? got : def
  const r = RANGES[key]
  if (r && (got < r[0] || got > r[1] || (r[2] && !Number.isInteger(got)))) return def
  return got
}
