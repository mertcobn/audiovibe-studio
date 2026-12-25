// Settings of the menu screens by where they stand in the state: 'monitor.on.0', 'cue.inPoint.1', 'talk.hpf.freq'. A button
// 'tog|<path>' switches one, 'put|<path>|<value>' sets it, a list 'opt|<path>' chooses and a knob '@<path>' turns it.

import type { Draft } from 'immer'
import { level, lin, log, type Param } from './params'
import {
  CUE_MODES, DCA_CUE_POINTS, GAIN_MAX, GAIN_MIN, IN_CUE_POINTS, MIDI_CH, MONITOR_MODES, OUT_CUE_POINTS, PHONES_POINTS, PREF_LISTS, type Pm7State,
} from './state'

type S = Pm7State | Draft<Pm7State>
type Value = string | number | boolean
/** The parts of the state the menus may set this way. */
const ROOTS = new Set(['prefs', 'setup', 'monitor', 'cue', 'phones', 'osc', 'talk', 'rta'])

function place(s: S, path: string): [Record<string, Value>, string] | null {
  const keys = path.split('.')
  if (!ROOTS.has(keys[0])) return null
  let at = s as unknown as Record<string, unknown>
  for (const k of keys.slice(0, -1)) {
    if (!Object.hasOwn(at, k)) return null
    at = at[k] as Record<string, unknown>
    if (at === null || typeof at !== 'object') return null
  }
  const last = keys.at(-1)!
  return Object.hasOwn(at, last) && typeof at[last] !== 'object' ? [at as Record<string, Value>, last] : null
}
export function getPath(s: S, path: string): Value | undefined {
  const p = place(s, path)
  return p?.[0][p[1]]
}
/** Sets it when the value is of its kind. */
export function setPath(d: Draft<Pm7State>, path: string, v: Value): void {
  const p = place(d, path)
  if (!p) return
  const now = p[0][p[1]]
  const next = typeof now === 'number' ? Number(v) : typeof now === 'boolean' ? v === true || v === 'true' : String(v)
  if (typeof next !== 'number' || Number.isFinite(next)) p[0][p[1]] = next
}
export const togglePath = (d: Draft<Pm7State>, path: string) => { const v = getPath(d, path); if (typeof v === 'boolean') setPath(d, path, !v) }

/** The name of the setting: the last word of the path that is no number. */
const nameOf = (path: string) => path.split('.').filter((k) => Number.isNaN(Number(k))).at(-1) ?? ''
const OPTIONS: Record<string, readonly string[]> = {
  txCh: MIDI_CH, rxCh: MIDI_CH, 'cue.outMode': CUE_MODES, 'monitor.outMode': MONITOR_MODES, inPoint: IN_CUE_POINTS, dcaPoint: DCA_CUE_POINTS, outPoint: OUT_CUE_POINTS, mon: PHONES_POINTS, cue: PHONES_POINTS,
}
export const optionsOf = (path: string): readonly string[] => (path.startsWith('prefs.') ? PREF_LISTS[path.slice(6) as 'fn'] : undefined) ?? OPTIONS[nameOf(path)] ?? OPTIONS[`${path.split('.')[0]}.${nameOf(path)}`] ?? []

/** How a path's knob turns; undefined where it has none. */
export function pathParam(s: S, path: string): Param | undefined {
  if (typeof getPath(s, path) !== 'number') return undefined
  const get = () => getPath(s, path) as number
  const set = (v: number) => setPath(s as Draft<Pm7State>, path, v)
  const name = nameOf(path)
  if (path.includes('.bands.')) {
    if (name === 'gain') return lin(get, set, -18, 18, 0.5, 0, 'bar', 0.1)
    if (name === 'freq') return log(get, set, 20, 20000, 24, 1000)
    // to the right the band widens, as in the channel's EQ
    const p = log(get, set, 0.1, 16, 8, 1.4)
    return { ...p, ring: 'spread', pos: 1 - p.pos, step: (n, fine) => p.step(-n, fine) }
  }
  if (path.startsWith('osc.freq')) return log(get, set, 20, 20000, 24, 1000)
  if (path.startsWith('osc.level')) return lin(get, set, -96, 0, 0.5, -14, 'fill', 0.1)
  switch (name) {
    case 'ip': case 'mask': case 'gw': return lin(get, set, 0, 255, 1, 0, 'fill', 1)
    case 'fader': case 'level': return level(get, set, 0)
    case 'dimLevel': case 'dimCue': case 'dimTalk': case 'dimBus': return lin(get, set, -96, 0, 0.5, -20, 'fill', 0.1)
    // TODO(verify) the range: read from where the picture's knobs stand at 0.00 (OM p.172)
    case 'inTrim': case 'dcaTrim': case 'outTrim': return lin(get, set, -20, 10, 0.5, 0, 'fill', 0.1)
    case 'ms': return lin(get, set, 0, 1000, get() < 10 ? 0.1 : get() < 100 ? 1 : 10, 0, 'fill', 0.02)
    case 'gain': return lin(get, set, GAIN_MIN, GAIN_MAX, 1, GAIN_MIN, 'fill', 1)
    case 'texture': return lin(get, set, 0, 10, 0.1, 0, 'fill', 0.1)
    case 'freq': return path.includes('lpf') ? log(get, set, 1000, 20000, 24, 20000) : log(get, set, 20, path.startsWith('osc') ? 20000 : 600, 24, 80)
    case 'width': return lin(get, set, 0.1, 10, 0.1, 0.5, 'fill', 0.1)
    case 'interval': return lin(get, set, 1, 30, 0.5, 1, 'fill', 0.1)
  }
}
/** Its value as the menus write it. */
export function pathText(s: S, path: string): string {
  const v = getPath(s, path)
  if (typeof v !== 'number') return ''
  const name = nameOf(path)
  if (name === 'gain' && path.includes('.bands.')) return (v > 0 ? '+' : '') + v.toFixed(1)
  if (/^(ip|mask|gw)$/.test(name)) return String(v)
  if (name === 'gain') return v > 0 ? `+${Math.round(v)}` : String(Math.round(v))
  if (name === 'freq') return v >= 10000 ? `${(v / 1000).toFixed(1)}k` : v >= 1000 ? `${(v / 1000).toFixed(2)}k` : v < 100 ? v.toFixed(1) : String(Math.round(v))
  if (name === 'texture') return v.toFixed(1)
  if (name === 'width' || name === 'interval') return `${v.toFixed(1)}s`
  return v <= -138 ? '-∞' : v.toFixed(2)
}
