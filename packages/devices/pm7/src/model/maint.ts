// MAINTENANCE (OM p.387-394): FADER CALIB (MOTOR DRIVE and POSITIONING), PORT TRIM and the SYSTEM LOG.

import type { Draft } from 'immer'
import { cardOf, CS_CARDS, RY_CARDS } from './io'
import { lin, type Param } from './params'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

export const LOG_TYPES = ['FATAL', 'WARNING', 'CAUTION', 'INFO']
/** About 400 items are kept (OM p.393). */
const LOG_MAX = 400
/** PORT TRIM: an analog input port in 0.1 dB steps, an output port in 0.01 dB steps (OM p.393), both -1.50 to +1.50 dB (Data List p.66). */
export const TRIM_MAX = 1.5
/** Lines of the SYSTEM LOG page. */
export const LOG_ROWS = 18
/** The positions of POSITIONING (OM p.389). */
export const CAL_POSITIONS = ['−∞ dB', '−20 dB', '0 dB', '+10 dB']

/** A line of the SYSTEM LOG. */
export function logLine(d: D, type: string, text: string, at = Date.now()): void {
  d.log.push({ at, type, text })
  if (d.log.length > LOG_MAX) d.log.splice(0, d.log.length - LOG_MAX)
}
export const shownLog = (s: S) => s.log.filter((x) => s.setup.logShow[LOG_TYPES.indexOf(x.type)] ?? true)
/** The rows on the page, the newest at the bottom; `logTop` rows back from there. */
export const logPage = (s: S) => { const all = shownLog(s); const end = Math.max(Math.min(LOG_ROWS, all.length), all.length - s.ui.setup.logTop); return all.slice(Math.max(0, end - LOG_ROWS), end) }
const two = (n: number) => String(n).padStart(2, '0')
/** 'MM / DD / YYYY  hh : mm : ss' of the page (online manual p.1032). */
export const logTime = (at: number) => { const c = new Date(at); return `${two(c.getMonth() + 1)} / ${two(c.getDate())} / ${c.getFullYear()}  ${two(c.getHours())} : ${two(c.getMinutes())} : ${two(c.getSeconds())}` }
/** What the page calls a type: reference information is SYSINFO there. */
export const logWord = (type: string) => (type === 'INFO' ? 'SYSINFO' : type)
/** The log as the text file EXPORT LOGS TO USB writes. */
export const logText = (s: S) => s.log.map((x) => `${logTime(x.at).replaceAll(' ', '').replace(/(\d{4})/, '$1 ')}\tCSD-R7\t1\t${logWord(x.type)}\t${x.text}`).join('\r\n')
/** Its name (online manual p.1031). */
export const logName = (at: number) => { const c = new Date(at); return `rivage_systemlog_${c.getFullYear()}${[c.getMonth() + 1, c.getDate(), c.getHours(), c.getMinutes(), c.getSeconds()].map(two).join('')}_user.txt` }

/** PORT TRIM's components: CS1 and the racks on TWINLANe; and the cards of one. */
export const trimComps = (s: S) => ['CS1', ...s.racks.map((r) => `M${r.unit}`)]
export const trimCards = (comp: string) => (comp === 'CS1' ? CS_CARDS : RY_CARDS.map((_, i) => `${comp}:RY${i + 1}`))
/** The ports of the card PORT TRIM shows: input ports of a card with head amps, output places otherwise. */
export function trimPorts(s: S): { key: string; label: string; out: boolean }[] {
  const card = cardOf(s.ui.setup.trimCard)
  if (!card) return []
  if (card.kind === 'ha') return card.ins.map((p, i) => ({ key: `in:${p}`, label: String(i + 1), out: false }))
  return [...new Set(card.outs)].map((o, i) => ({ key: `out:${o}`, label: card.kind === 'aes' ? `${i * 2 + 1}/${i * 2 + 2}` : String(i + 1), out: true }))
}
export const trimOf = (s: S, key: string) => s.setup.trim[key] ?? 0
/** The knob of a port on the page. */
export function trimParam(s: S, n: number): Param | undefined {
  const p = trimPorts(s)[n]
  if (!p) return undefined
  return lin(() => trimOf(s, p.key), (v) => { const r = Math.round(v * (p.out ? 100 : 10)) / (p.out ? 100 : 10); if (r) (s as D).setup.trim[p.key] = r; else delete (s as D).setup.trim[p.key] }, -TRIM_MAX, TRIM_MAX, p.out ? 0.01 : 0.1, 0, 'bar', p.out ? 0.01 : 0.1)
}
/** The trim of an input port, dB (the head amp's gain takes it). */
export const inputTrim = (s: S, port: string) => s.setup.trim[`in:${port}`] ?? 0
/** The trim of each output place that has one, dB. */
export const outputTrims = (s: S): Record<number, number> => Object.fromEntries(Object.entries(s.setup.trim).filter(([k]) => k.startsWith('out:')).map(([k, v]) => [Number(k.slice(4)), v]))

export function pressMaint(d: D, verb: string, a: string): boolean {
  const u = d.ui.setup
  switch (verb) {
    case 'trim-comp': u.trimComp = a; u.trimCard = trimCards(a)[0]; return true
    case 'trim-card': u.trimCard = a; return true
    case 'cal-tab': if (u.cal[1] < 0) u.cal = [Number(a), -1, u.cal[2]]; return true
    // TOUCH CALIB (OM p.390): four crosses to touch, then FINISH
    case 'tcal-go': if (d.ui.setup.calib.some(Boolean)) u.cal = [u.cal[0], u.cal[1], 0]; return true
    case 'tcal-hit': if (u.cal[2] >= 0 && u.cal[2] < 4) u.cal = [u.cal[0], u.cal[1], u.cal[2] + 1]; return true
    case 'tcal-finish': u.cal = [u.cal[0], u.cal[1], -1]; logLine(d, 'INFO', 'Touch screen calibration finished'); return true
    case 'cal-go': u.cal = [u.cal[0], u.cal[0] ? 1 : 0, u.cal[2]]; logLine(d, 'INFO', `Fader calibration (${u.cal[0] ? 'positioning' : 'motor drive'}) started`); return true
    case 'cal-next': if (u.cal[1] >= 1 && u.cal[1] < 4) u.cal = [u.cal[0], u.cal[1] + 1, u.cal[2]]; else if (u.cal[1] === 4) u.cal = [u.cal[0], 5, u.cal[2]]; return true
    case 'cal-stop': u.cal = [u.cal[0], -1, u.cal[2]]; logLine(d, 'CAUTION', 'Fader calibration stopped'); return true
    case 'cal-finish': u.cal = [u.cal[0], -1, u.cal[2]]; logLine(d, 'INFO', 'Fader calibration finished'); return true
    case 'log-type': { const i = LOG_TYPES.indexOf(a); if (i >= 0) d.setup.logShow[i] = !d.setup.logShow[i]; u.logTop = 0; return true }
    case 'log-export': d.ui.file = `${(Number.parseInt(d.ui.file) || 0) + 1} log`; return true
  }
  return false
}
/** The scroll knob: right goes to the newest. */
export const logParam = (s: S): Param => {
  const last = Math.max(1, shownLog(s).length - LOG_ROWS)
  return lin(() => last - Math.min(last, s.ui.setup.logTop), (v) => { (s as D).ui.setup.logTop = last - Math.round(v) }, 0, last, 1, last, 'fill', 1)
}
