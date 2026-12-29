// CONSOLE LOCK (OM p.399), INITIALIZATION (p.391), DATE/TIME (p.396), GPI (p.381-384) of the SETUP screen.

import type { Draft } from 'immer'
import { lin, type Param } from './params'
import { CHANNELS, createPm7State, CUES, DCAS, type Clock, type Pm7State } from './state'
import { udkLit } from './udk'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

// ---- lock: `ui.sub` 'pass|set' or, over the locked screen, 'pass|open'
const PASS_MAX = 8 // TODO(verify): the OM gives no length
function typePass(d: D, k: string): void {
  const u = d.ui.setup
  u.pass[u.passAt] = k === 'CLEAR' ? '' : (u.pass[u.passAt] + k).slice(0, PASS_MAX)
}
const openPass = (d: D, what: string, keep = '') => { d.ui.sub = `pass|${what}`; Object.assign(d.ui.setup, { pass: [keep, keep], passAt: 0 }) }
/** While locked only the lock screen and its password window answer. */
export function pressLocked(d: D, id: string): void {
  const [verb, a = ''] = id.split('|')
  if (verb === 'unlock') { if (d.setup.pass) openPass(d, 'open'); else open(d) } else if (verb === 'pass') typePass(d, a)
  else if (verb === 'pass-ok') { if (d.ui.setup.pass[0] === d.setup.pass) open(d) } else if (verb === 'close') d.ui.sub = ''
}
function open(d: D): void {
  Object.assign(d.ui, { locked: false, sub: '', popup: 'setup/main' })
  if (!d.setup.remember) d.setup.pass = ''
}

// ---- INITIALIZATION
function initialize(d: D): void {
  const [log, library, scene, other] = d.ui.setup.init
  const f = createPm7State()
  const { ui } = d
  if (log) d.log = []
  if (library) d.libs = f.libs
  if (scene) Object.assign(d, { scenes: [], scene: f.scene })
  if (other) { const { libs: _l, scenes: _s, scene: _c, ui: _u, log: _g, online: _o, racks: _r, usbFiles: _f, ...rest } = f; Object.assign(d, rest) }
  d.ui = ui
}

export function pressSystem(d: D, verb: string, a: string): boolean {
  const u = d.ui.setup
  switch (verb) {
    case 'lock': openPass(d, 'set', d.setup.remember ? d.setup.pass : ''); return true
    case 'pass': typePass(d, a); return true
    case 'pass-field': u.passAt = a === 'b' ? 1 : 0; return true
    case 'pass-ok':
      if (u.pass[0] !== u.pass[1]) return true
      d.setup.pass = u.pass[0]
      Object.assign(d.ui, { sub: '', locked: true })
      return true
    case 'init': u.init[Number(a)] = !u.init[Number(a)]; return true
    case 'init-go': if (a) initialize(d); else if (u.init.some(Boolean)) d.ui.over = 'INITIALIZE|Initialize this console?|init-go~ok'; return true
    case 'calib': u.calib[Number(a)] = !u.calib[Number(a)]; return true
    case 'dev': u.dev = a; return true
    case 'gpo-test': u.test[Number(a)] = !u.test[Number(a)]; return true
    case 'date-order': u.date.order = (u.date.order + 1) % 3; return true
    case 'date-hours': u.date.h12 = !u.date.h12; return true
    case 'date-ok': d.setup.date = { ...u.date }; d.ui.popup = 'setup/main'; return true
  }
  return false
}

// ---- the clock
const two = (n: number) => String(n).padStart(2, '0')
/** UTC fields of a time that is already the wall clock's. */
const parts = (ms: number) => { const t = new Date(ms); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds()] }
const stamp = ([y, m, d, ...t]: number[]) => Date.UTC(y, m - 1, Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate()), ...(t as [number, number, number]))
/** The computer's wall clock. */
export const wallNow = () => Date.now() - new Date().getTimezoneOffset() * 60000
export function clockText(c: Clock, wall: number): [string, string] {
  const [y, m, d, h, mi, s] = parts(wall + c.offset)
  const date = [[two(m), two(d), y], [two(d), two(m), y], [y, two(m), two(d)]][c.order].join(' / ')
  return [date, `${two(c.h12 ? h % 12 : h)} : ${two(mi)} : ${two(s)}${c.h12 ? (h < 12 ? ' am' : ' pm') : ''}`]
}
const SPAN = [[2017, 2099], [1, 12], [1, 31], [0, 23], [0, 59], [0, 59]]
export function dateParam(s: S, i: number): Param | undefined {
  if (s.ui.popup !== 'setup/date' || !SPAN[i]) return undefined
  const c = s.ui.setup.date
  const now = parts(wallNow() + c.offset)
  const max = i === 2 ? new Date(Date.UTC(now[0], now[1], 0)).getUTCDate() : SPAN[i][1]
  return lin(() => now[i], (v) => { c.offset += stamp(now.map((x, k) => (k === i ? Math.round(v) : x))) - stamp(now) }, SPAN[i][0], max, 1, 0, 'fill', 1)
}
export function datePart(c: Clock, i: number): string {
  const v = parts(wallNow() + c.offset)[i]
  return i === 3 && c.h12 ? `${two(v % 12)} ${v < 12 ? 'am' : 'pm'}` : two(v)
}

// ---- GPI OUT
/** Whether the function of a GPI OUT port, or its TEST, is on. */
export function gpoActive(s: S, i: number): boolean {
  if (s.ui.setup.test[i] || s.ui.gpo[i]) return true
  const [what, kind, side] = s.setup.gpi.out[i].split('|')
  if (what === 'USER DEF. KEY ACTIVE IND.') return udkLit(s, s.udk.keys[s.ui.udkBank][Number(side.split(' ').at(-1)) - 1])
  if (what !== 'CUE ACTIVE') return false
  const bit = side === 'B' ? 2 : 1
  const on = (from: number, to: number) => s.cue.on.slice(from, to).some((v, k) => v && s.cue.dest[from + k] & bit)
  return kind === 'INPUT ONLY' ? on(0, CHANNELS) : kind === 'DCA ONLY' ? on(CUES - DCAS, CUES) : kind === 'OUTPUT ONLY' ? on(CHANNELS, CUES - DCAS) : on(0, CUES)
}
