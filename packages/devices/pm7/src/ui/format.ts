import { ioText } from '../model/io'
import { pathText } from '../model/menuPath'
import { param } from '../model/params'
import { plugText } from '../model/rack'
import { OFF_DB, type Pm7State } from '../model/state'

/** 0.00, −12.5, −∞ as the displays write levels. */
export const fmtDb = (db: number) => (db <= OFF_DB ? '-∞' : db.toFixed(Math.abs(db) >= 10 ? 1 : 2))
/** 125, 3.55k, 10.0k */
export const fmtFreq = (f: number) => (f >= 10000 ? `${(f / 1000).toFixed(1)}k` : f >= 1000 ? `${(f / 1000).toFixed(2)}k` : f < 100 ? f.toFixed(1) : String(Math.round(f)))
/** 30m, 3.148m, 1.20s */
export const fmtMs = (ms: number) => (!ms ? '0' : ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : ms >= 100 && ms % 1 ? ms.toFixed(1) : `${Number(ms.toFixed(3))}m`)
/** 0.7, 0.56, 1.25, 4.0. */
const fmtQ = (q: number) => { const v = Number(q.toFixed(2)); return Number.isInteger(v * 10) || v >= 10 ? v.toFixed(1) : v.toFixed(2) }
/** 125 Hz, 3.55 K, 10.0 K on the panel's small displays. */
export const lcdFreq = (f: number) => (f >= 10000 ? `${(f / 1000).toFixed(1)} K` : f >= 1000 ? `${(f / 1000).toFixed(2)} K` : `${f < 100 ? f.toFixed(1) : Math.round(f)} Hz`)

const pan = (v: number) => (v === 0 ? 'C' : `${v < 0 ? 'L' : 'R'}${Math.abs(v)}`)
/** A parameter's value as the screens write it. */
export function valueText(s: Pm7State, id: string, name: string): string {
  if (name[0] === '@') return pathText(s, name.slice(1))
  if (name.startsWith('io:')) return ioText(s, name)
  if (name[0] === '%') { const m = /^%(\d+)\.([01])\.(.+)$/.exec(name); const u = m && s.rack.units[m[1]]; return u ? plugText(u, Number(m[2]), m[3]) : '' }
  const v = param(s, id, name)?.value ?? 0
  if (name[0] === '&') { const what = name.split('.')[1]; return /freq/.test(what) ? fmtFreq(v) : /q$/.test(what) ? fmtQ(v) : what === 'weight' && v <= -100 ? '-∞' : v.toFixed(1) }
  const last = name.split('-').at(-1)!
  if (name === 'pan') return pan(v)
  if (name.startsWith('dt-') || name === 'logtop') return String(Math.round(v))
  if (name === 'gain' || name === 'csr') return `${name === 'gain' && v > 0 ? '+' : ''}${Math.round(v)}`
  if (name === 'dgain' || name.startsWith('rec-') || name === 'texture') return v.toFixed(1)
  if (name === 'delay') return v.toFixed(2)
  if (name.startsWith('send-') && param(s, id, name)?.ring === 'bar') return pan(v)
  if (/^(hpf|lpf|eq-f|dyn.-(freq|keyFreq))/.test(name)) return fmtFreq(v)
  if (name.startsWith('eq-g')) return v.toFixed(1)
  if (name.startsWith('eq-q') || last === 'q' || last === 'keyQ') return fmtQ(v)
  switch (last) {
    case 'threshold': return v.toFixed(1)
    case 'range': return v < -72 ? '-∞' : String(Math.round(v))
    case 'ratio': return v >= 1000 ? '∞:1' : `${v.toFixed(1)}:1`
    case 'attack': case 'hold': case 'release': return fmtMs(v)
    case 'gain': return v === 0 ? '±0.0' : v.toFixed(1)
    case 'knee': return v ? `Soft-${v}` : 'Hard'
  }
  return fmtDb(v)
}

