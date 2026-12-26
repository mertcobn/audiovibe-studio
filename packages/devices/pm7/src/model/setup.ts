// SETUP and its windows: PANEL SETTINGS (OM p.109), BUS SETUP (p.141-145), USER DEFINED KEYS and KNOBS (p.360-367), CUSTOM FADER BANK
// (p.357-359). Settings with nothing else to them go by their path (menuPath.ts).

import type { Draft } from 'immer'
import { lin, type Param } from './params'
import { CHANNELS, MATRICES, MIXES, OFF_DB, type Pm7State, type Sends } from './state'
import { hasSends, isChannel, kindOf, numOf, stripOf } from './strips'
import { CC_TREE, ENCODERS, GPO_TREE, KEY_TREE, KNOB_TREE, udkColumn, udkWords } from './udkMenu'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** BANK A-D: the one in use keeps what the knobs were left at. */
export function setBank(d: D, n: number): void {
  if (!(n in d.setup.banks)) return
  d.setup.banks[d.setup.bank] = { ...d.bright }
  d.setup.bank = n
  Object.assign(d.bright, d.setup.banks[n])
}

// ---- the window that gives a USER DEFINED key or knob its function: `ui.sub` 'udk|key|<bank>|<n>', 'udk|knob|…', 'udk|enc|0|<n>'

/** What each kind of assignment chooses from, and where it is kept. */
const TREES: Record<string, typeof KEY_TREE> = { key: KEY_TREE, gpi: KEY_TREE, knob: KNOB_TREE, gpo: GPO_TREE, cc: CC_TREE }
const listOf = (d: S, kind: string, bank: number) => (kind === 'enc' ? d.ui.encoders : kind === 'cc' ? d.setup.cc : kind === 'gpi' ? d.setup.gpi.in : kind === 'gpo' ? d.setup.gpi.out : (kind === 'key' ? d.udk.keys : d.udk.knobs)[bank])

export function openUdk(s: S) {
  const [verb, kind, bank = '0', n = '0'] = s.ui.sub.split('|')
  if (verb !== 'udk') return null
  const words = s.ui.setup.pick.split('|')
  const tree = TREES[kind] ?? KEY_TREE
  const columns = kind === 'enc' ? [ENCODERS] : [0, 1, 2, 3].map((i) => udkColumn(tree, words.slice(0, i)))
  return { kind, tree, bank: Number(bank), n: Number(n), words, columns }
}
function pickUdk(d: D, col: number, at: number): void {
  const o = openUdk(d)
  const word = o?.columns[col]?.[at]
  if (!o || word === undefined) return
  d.ui.setup.pick = o.kind === 'enc' ? word : udkWords(o.tree, [...o.words.slice(0, col), word].join('|')).join('|')
}
/** The knob under a column. */
export function udkColParam(s: S, col: number): Param | undefined {
  const o = openUdk(s)
  const list = o?.columns[col] ?? []
  if (!o || !list.length) return undefined
  return lin(() => Math.max(0, list.indexOf(o.words[col])), (v) => pickUdk(s as D, col, Math.round(v)), 0, Math.max(1, list.length - 1), 1, 0, 'fill', 1)
}

// ---- CUSTOM FADER BANK

const LANES = 12
/** The twelve faders of a layer in the order of the state: list and first index. `bay` 6: the two master faders. */
const bankOf = (s: S, bay: number, layer: number): [string[], number, number] => (bay === 6 ? [s.masters, 0, 2] : [s.custom[bay >> 1][bay & 1], layer * LANES, LANES])
export const bankIds = (s: S, bay: number, layer: number) => { const [list, from, n] = bankOf(s, bay, layer); return list.slice(from, from + n) }
function put(d: D, id: string): void {
  const { fbay, flayer, ffader } = d.ui.setup
  const [list, from, n] = bankOf(d, fbay, flayer)
  if (ffader < n) list[from + ffader] = id
}
/** [SEL] of a strip while the window is open puts it on the chosen fader (OM p.359). */
export function assignFader(d: D, id: string): boolean {
  if (d.ui.popup !== 'setup/custom' || d.ui.sub) return false
  put(d, id)
  return true
}

// ---- BUS SETUP

/** Both buses of a stereo one, or the bus alone: places in a strip's sends. */
const places = (s: S, i: number, to: number) => (s.buses.stereo[to >> 1] ? [i & ~1, i | 1] : [i])
export const SP_ROWS = 12
/** The strips a page of SEND POINT lists. */
export const spStrips = (s: S, out: boolean): string[] => {
  const top = s.ui.setup.spTop[out ? 1 : 0] * SP_ROWS
  if (out && top >= MIXES) return ['st a', 'st b']
  return Array.from({ length: Math.min(SP_ROWS, (out ? MIXES : CHANNELS) - top) }, (_, i) => `${out ? 'mix' : 'ch'} ${top + i + 1}`)
}
/** Columns: five PRE points, two POST points and, for channels, FOLLOW ON, FADER, DCA. */
const FOLLOWS = [2, 1, 4]
const spPlace = (s: S, id: string): { x: Sends; at: number[] } | null => {
  const x = stripOf(s, id)
  const bus = s.ui.setup.spTo[isChannel(x) ? 0 : 1]
  const all = (kindOf(bus) === 'mtx' ? MIXES : 0) + numOf(bus)
  if (!hasSends(x)) return null
  return { x: x.sends, at: places(s, isChannel(x) ? all : all - MIXES, all) }
}
export function spLit(s: S, id: string, col: number): boolean {
  const p = spPlace(s, id)
  if (!p) return false
  const i = p.at[0]
  return col < 5 ? p.x.prePoint[i] === col : col < 7 ? p.x.postPoint[i] === col - 5 : (p.x.follow[i] & FOLLOWS[col - 7]) > 0
}
function spSet(d: D, id: string, col: number, on: boolean): void {
  const p = spPlace(d, id)
  p?.at.forEach((i) => {
    if (col < 5) p.x.prePoint[i] = col
    else if (col < 7) p.x.postPoint[i] = col - 5
    else p.x.follow[i] = on ? p.x.follow[i] | FOLLOWS[col - 7] : p.x.follow[i] & ~FOLLOWS[col - 7]
  })
}
const spAll = (out: boolean) => (out ? [...Array.from({ length: MIXES }, (_, i) => `mix ${i + 1}`), 'st a', 'st b'] : Array.from({ length: CHANNELS }, (_, i) => `ch ${i + 1}`))
/** 'all', 'some' or '' of a column's strips. */
export const spState = (s: S, out: boolean, col: number) => { const list = spAll(out).map((id) => spLit(s, id, col)); return list.every(Boolean) ? 'all' : list.some(Boolean) ? 'some' : '' }

/** Buses side by side in pairs: MIX, then MATRIX. */
export const busName = (i: number) => (i < MIXES ? `mix ${i + 1}` : `mtx ${i - MIXES + 1}`)
function setOwner(d: D, bus: number, id: string): void {
  d.buses.owner[bus] = id
  if (!id) return
  // every channel at 0 dB, POST and on; the owner's own send off (OM p.145)
  d.channels.forEach((c, i) => {
    const own = `ch ${i + 1}` === id
    c.sends.level[bus] = own ? OFF_DB : 0
    c.sends.on[bus] = !own
    c.sends.pre[bus] = false
  })
}

export function pressSetup(d: D, verb: string, a: string, b: string, c: string): boolean {
  const u = d.ui.setup
  switch (verb) {
    case 'panel-bank': setBank(d, Number(a)); return true
    case 'udk-tab': u.udkTab = Number(a); return true
    case 'udk': {
      d.ui.sub = `udk|${a}|${b}|${c}`
      const now = listOf(d, a, Number(b))[Number(c)]
      u.pick = a === 'enc' ? now : udkWords(TREES[a], now).join('|')
      return true
    }
    case 'udk-pick': pickUdk(d, Number(a), Number(b)); return true
    case 'udk-ok': {
      const o = openUdk(d)
      if (!o) return true
      const value = u.pick === 'NO ASSIGN' ? '' : u.pick
      listOf(d, o.kind, o.bank)[o.n] = value
      if (o.kind === 'key') d.ui.marks[o.bank * 12 + o.n] = ''
      d.ui.sub = ''
      return true
    }
    case 'fb-bay': u.fbay = Number(a); u.ffader = 0; if (u.fbay === 6) u.flayer = 0; return true
    case 'fb-layer': u.flayer = Number(a); return true
    case 'fb-fader': u.ffader = Number(a); return true
    case 'fb-open': u.ffader = Number(a); d.ui.sub = 'grid|custom|0|in'; return true
    case 'fb-clear': put(d, ''); return true
    case 'fb-clear-bank': {
      if (!a) { d.ui.over = 'CONFIRMATION|Clear the bank?|fb-clear-bank~ok'; return true }
      const [list, from, n] = bankOf(d, u.fbay, u.flayer)
      list.fill('', from, from + n)
      return true
    }
    case 'fb-copy': u.fclip = bankIds(d, u.fbay, u.flayer).join('|'); return true
    case 'fb-paste': {
      const [list, from, n] = bankOf(d, u.fbay, u.flayer)
      if (u.fclip.includes('|')) u.fclip.split('|').slice(0, n).forEach((id, i) => { list[from + i] = id })
      return true
    }
    case 'bus-tab': u.busTab = Number(a); return true
    case 'bus-signal': {
      const p = Number(a)
      d.buses.stereo[p] = b === 'STEREO'
      if (!d.buses.stereo[p]) return true
      // the right side takes the left side's settings: they go together from now on
      const list = (p * 2 < MIXES ? d.mixes : d.matrices) as D['mixes']
      const at = p * 2 < MIXES ? p * 2 : p * 2 - MIXES
      const { name, ...rest } = JSON.parse(JSON.stringify(list[at])) as D['mixes'][number]
      Object.assign(list[at + 1], rest)
      void name
      for (const ch of d.channels) for (const k of ['level', 'on', 'pre', 'follow', 'prePoint', 'postPoint'] as const) ch.sends[k][p * 2 + 1] = ch.sends[k][p * 2]
      return true
    }
    case 'bus-type': {
      const p = Number(a)
      d.buses.fixed[p] = b === 'FIXED'
      d.buses.minus[p] = b === 'MIX MINUS'
      if (b !== 'MIX MINUS') d.buses.owner[p * 2] = d.buses.owner[p * 2 + 1] = ''
      return true
    }
    case 'bus-pan': d.buses.panLink[Number(a)] = !d.buses.panLink[Number(a)]; return true
    case 'sp-page': u.spTop[a === 'in' ? 0 : 1] = Number(b); return true
    case 'sp-to': {
      const k = a === 'in' ? 0 : 1
      const [from, to] = k ? [MIXES, MIXES + MATRICES - 1] : [0, MIXES + MATRICES - 1]
      const now = (kindOf(u.spTo[k]) === 'mtx' ? MIXES : 0) + numOf(u.spTo[k])
      u.spTo[k] = busName(clamp(now + Number(b), from, to))
      return true
    }
    case 'sp': spSet(d, a, Number(b), !spLit(d, a, Number(b))); return true
    case 'sp-all': { const out = a === 'out'; const on = spState(d, out, Number(b)) !== 'all'; spAll(out).forEach((id) => spSet(d, id, Number(b), on)); return true }
  }
  return false
}
/** The chooser windows of SETUP (chooser.ts): CH SELECT of a custom fader, MIX MINUS OWNER. */
export const customHas = (s: S, id: string) => bankIds(s, s.ui.setup.fbay, s.ui.setup.flayer)[s.ui.setup.ffader] === id
export const customFlip = (d: D, id: string) => put(d, customHas(d, id) ? '' : id)
export const ownerHas = (s: S, id: string, bus: number) => s.buses.owner[bus] === id
export const ownerFlip = (d: D, id: string, bus: number) => setOwner(d, bus, ownerHas(d, id, bus) ? '' : id)
