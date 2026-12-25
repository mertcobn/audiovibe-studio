import { OFF_DB } from '../model/state'

/** 0.00, −12.5, −∞ as the displays write levels. */
export const fmtDb = (db: number) => (db <= OFF_DB ? '-∞' : db.toFixed(Math.abs(db) >= 10 ? 1 : 2))
/** 125, 3.55k, 10.0k */
export const fmtFreq = (f: number) => (f >= 10000 ? `${(f / 1000).toFixed(1)}k` : f >= 1000 ? `${(f / 1000).toFixed(2)}k` : f < 100 ? f.toFixed(1) : String(Math.round(f)))
/** 30m, 3.148m, 1.20s */
export const fmtMs = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Number(ms.toFixed(3))}m`)
/** 125 Hz, 3.55 K, 10.0 K on the panel's small displays. */
export const lcdFreq = (f: number) => (f >= 10000 ? `${(f / 1000).toFixed(1)} K` : f >= 1000 ? `${(f / 1000).toFixed(2)} K` : `${f < 100 ? f.toFixed(1) : Math.round(f)} Hz`)
