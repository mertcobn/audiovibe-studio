// What a touch and a knob do in RACK&REC, the INSERT windows and the windows of a plug-in, GEQ or the Automixer (OM p.246-297).
//
// `ui.popup`: 'rack/send|insert|alloc|geq|rec' the pages; 'rack/unit', 'rack/gunit' and 'rack/auto' the windows of the plug-in `ui.rk.at`, of the
// GEQ `ui.rk.gat` and of the Automixer; 'ins/<0|1>/<0-3>' a block of the selected channel's INSERT. `ui.sub`: 'mount' and 'assign' choose
// what goes where (`ui.rk.to`), 'glink|<half>' links a pair of GEQs.

import type { Draft } from 'immer'
import { GEQ_HZ } from '@audiovibe/cl5/dsp/rackDsp'
import { AUTO_METERS, pressAuto } from './automix'
import { lin, log, type Param } from './params'
import { PLUG_TABS, plugParams, plugType } from './plugins'
import {
  blockOf, clearBlock, clearUnused, copyGeq, copyPlug, defaultGeq, defaultPlug, editPeq, fits, flatGeq, followTempo, geqAt, geqFits, geqPair, geqs, hasTempo, linkGeq, mountAuto, mountBoard, mounted, mountGeq,
  mountPlug, nextGeq, nextPlace, pasteGeq, pastePlug, pasteUnit, plugPos, plugValue, pressPlug, rackList, setBand, setGeqOn, setLimit, setPlug, sidesOf, specOf, stripBlock, toggleBlock, turnPlug, unitAt, unmount, type Block,
} from './rack'
import { AUTO_GROUPS, GEQ_HALVES, geqSize, PLUG_UNITS, TEMPOS, type GeqType, type PlugUnit } from './rackState'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
export const MOUNT_TABS = [...PLUG_TABS, 'GEQ / PEQ', 'OUTBOARD']
/** Whose INSERT the open window shows. */
export const insertOf = (s: S) => s.ui.popup.split('/')[3] ?? s.selected
/** Rows of a rack page, six to a column. */
export const ROWS = 6
export const GEQ_PAGES = 8
/** Encoders of the plug-in windows' bottom row: 3-10. */
export const CELLS = 8

/** What the open window shows: a block of an INSERT, or the unit chosen in the rack. */
export function openBlock(s: S): Block | null {
  const [a, n, k] = s.ui.popup.split('/')
  if (a === 'ins') {
    const b = stripBlock(s, insertOf(s), Number(n), Number(k)) ?? null
    // both sides of a stereo strip in a DUAL: A or B as chosen
    return b?.kind === 'plug' && s.rack.units[b.at].src.every((x) => x.startsWith(`ins ${n} ${k} ${insertOf(s)}`)) ? { ...b, side: Math.min(1, s.ui.rk.side) } : b
  }
  if (n === 'unit') return s.rack.units[s.ui.rk.at] ? { kind: 'plug', at: s.ui.rk.at, side: s.ui.rk.side } : null
  if (n === 'gunit') { const g = geqAt(s.rack, s.ui.rk.gat); return g ? { kind: 'geq', at: g[0], side: 0 } : null }
  if (n === 'auto' && s.rack.auto.size) return { kind: 'auto', at: s.ui.rk.auSel, side: 0 }
  return null
}
export const openUnit = (s: S): [number, PlugUnit] | null => { const b = openBlock(s); return b?.kind === 'plug' ? [b.at, s.rack.units[b.at] as PlugUnit] : null }
/** Side whose knobs the window shows: of a DUAL one A or B. */
export const shownSide = (s: S, u: PlugUnit) => (u.version === 'DUAL' ? openBlock(s)?.side ?? 0 : 0)

/** Parameters as the encoders reach them, eight at a time, BPM after them. */
export function unitPages(u: PlugUnit): string[][] {
  const names = plugParams(plugType(u.type)!, u.version).map((p) => p.name).filter((n) => !(u.type === 'H3000 Live' && n === 'PROGRAM'))
  const bal = names.at(-1) === 'MIX BAL' ? names.pop() : undefined
  const pages: string[][] = []
  // a LINK dial and the four bands it takes along are on five knobs (OM p.294)
  if (u.type === 'MBC4') return [...['GAIN', 'THRESH', 'RATIO', 'ATTACK', 'RELEASE'].map((p) => ['LINK', 'LOW', 'LOW MID', 'HIGH MID', 'HIGH'].map((b) => `${b} ${p}`)), ['XOVER LOW', 'XOVER MID', 'XOVER HIGH', 'MASTER', 'KNEE']]
  for (let i = 0; i < names.length; i += CELLS) pages.push(names.slice(i, i + CELLS))
  const last = [...(hasTempo(u) ? ['BPM'] : []), ...(bal ? [bal] : [])]
  if (last.length) pages.push([...Array<string>(CELLS - last.length).fill(''), ...last])
  return pages
}
/** The REV-X graph is this many seconds long. TODO(verify) all but 4, the picture's. */
export const ZOOMS = [0.5, 1, 2, 4, 10, 20, 50]
/** The EQUALIZER601 graph goes this far up and down, dB. TODO(verify) all but 16. */
export const EQ_ZOOMS = [32, 16, 8, 4]
export const H3_KNOBS = ['MIX', 'MOD', 'L SHIFT', 'L DELAY', 'L FEEDBACK', 'R SHIFT', 'R DELAY', 'R FEEDBACK']
/** A key of the H3000's pad: a value is typed and entered, CXL drops it, the arrows go by one. */
function pad(d: D, at: number, side: number, key: string): void {
  const rk = d.ui.rk
  const name = H3_KNOBS[rk.h3]
  const u = d.rack.units[at]
  const spec = specOf(u, name)
  if (spec?.kind !== 'num') return
  const put = (v: number) => setPlug(d, at, side, name, Math.min(spec.to, Math.max(spec.from, v)))
  if (key === 'CXL') rk.typed = ''
  else if (key === 'up' || key === 'down') { rk.typed = ''; put(Number(plugValue(u, side, name)) + (key === 'up' ? 1 : -1)) }
  else if (key === 'ENT') { if (/\d/.test(rk.typed)) put(Number(rk.typed)); rk.typed = '' }
  else if (key === 'plus' || key === 'minus') rk.typed = (key === 'minus' ? '-' : '') + rk.typed.replace('-', '')
  else if (rk.typed.replace('-', '').length < 4) rk.typed += key
}
export const knobName = (at: number, side: number, name: string) => `%${at}.${side}.${name}`

// ---- the faders on a GEQ (OM p.253)

export const FADER_BANDS = [0, 6, 11, 19]
/** The GEQ whose bands the faders of a bay hold, and the first of the twelve. */
export function geqFaders(s: S, bay: string): { half: number; from: number } | null {
  if (s.ui.rk.faders < 0 || !/^(ins|rack\/gunit)/.test(s.ui.popup) || bay !== 'lc'[s.ui.popupBay]) return null
  const b = openBlock(s)
  return b?.kind === 'geq' && !s.rack.geq[b.at].peq ? { half: b.at, from: FADER_BANDS[s.ui.rk.faders] } : null
}

/** The band a lane's fader and [ON] key hold: 'l-3' is the third fader of bay L. */
export function geqLane(s: S, lane: string): { half: number; band: number } | null {
  const g = s.ui.rk.faders < 0 ? null : geqFaders(s, lane[0])
  const band = g ? g.from + Number(lane.split('-')[1]) - 1 : -1
  return g && band in GEQ_HZ ? { half: g.half, band } : null
}

// ---- mounting

function openMount(d: D, to: string): void {
  d.ui.rk.to = to
  d.ui.rk.pick = ''
  const old = /^unit (\d+)$/.exec(to)
  const b = /^ins (\d) (\d) (.+)$/.exec(to)
  const block = b ? blockOf(d.rack, Number(b[1]), Number(b[2]), b[3]) : undefined
  const at = old ? Number(old[1]) : block?.kind === 'plug' ? block.at : -1
  const u = d.rack.units[at]
  const g = /^geq (\d+)$/.exec(to) ? d.rack.geq[Number(to.slice(4))] : block?.kind === 'geq' ? d.rack.geq[block.at] : undefined
  if (to.startsWith('geq') || g) d.ui.rk.tab = 'GEQ / PEQ'
  else if (/^(GEQ|OUT)/.test(d.ui.rk.tab) && !b) d.ui.rk.tab = 'REVERB'
  if (u) Object.assign(d.ui.rk, { tab: plugType(u.type)!.tab, pick: u.type, ver: u.version })
  if (g) d.ui.rk.pick = g.type
  if (block?.kind === 'board') Object.assign(d.ui.rk, { tab: 'OUTBOARD', pick: 'OUTBOARD' })
  d.ui.sub = 'mount'
}
export const isGeqPick = (pick: string) => /^(31BandGEQ|Flex15GEQ|8BandPEQ)$/.test(pick)
/** Size of what is about to be placed. */
export const pickSize = (s: S) => (isGeqPick(s.ui.rk.pick) ? geqSize(s.ui.rk.pick) : plugType(s.ui.rk.pick)?.size ?? 0)
/** The one it takes the place of; −1 none. */
const replaced = (s: S) => { const m = /^(?:unit|geq) (\d+)$/.exec(s.ui.rk.to); return m && (s.rack.units[Number(m[1])] || s.rack.geq[Number(m[1])]) ? Number(m[1]) : -1 }
export const placeFits = (s: S) => (isGeqPick(s.ui.rk.pick) ? geqFits(s.rack, s.ui.rk.place, pickSize(s), replaced(s)) : fits(s.rack, s.ui.rk.place, pickSize(s), replaced(s)))
function mountOk(d: D): void {
  const { to, pick } = d.ui.rk
  const at = Number(/^(?:unit|geq) (\d+)$/.exec(to)?.[1] ?? -1)
  const ins = /^ins (\d) (\d) (.+)$/.exec(to)
  if (pick === '') {
    // BLANK takes off what is there; from the MOUNT button of a page there is nothing chosen to take off (OM p.263)
    if (to.startsWith('unit ')) { unmount(d, at); leave(d) }
    else if (to.startsWith('geq ')) { if (at < d.rack.auto.size) mountAuto(d, 0); else { const g = geqAt(d.rack, at); if (g) delete d.rack.geq[g[0]] } leave(d) }
    else if (ins) clearBlock(d, Number(ins[1]), Number(ins[2]), ins[3])
    d.ui.sub = ''
    return
  }
  if (pick === 'OUTBOARD') { if (ins) mountBoard(d, Number(ins[1]), Number(ins[2]), ins[3]); d.ui.sub = ''; return }
  if (/^(32|64)ch/.test(pick)) {
    if (mountAuto(d, pick.startsWith('32') ? 32 : 64)) { d.ui.sub = ''; if (d.ui.popup === 'rack/gunit') d.ui.popup = 'rack/auto' }
    else d.ui.over = 'CONFIRMATION|GEQ is mounted here already.|'
    return
  }
  const size = pickSize(d)
  if (!size) return
  const geq = isGeqPick(pick)
  const first = geq ? (at >= 0 ? at - (at % size) : 0) : at >= 0 ? at : ins ? d.rack.range * 16 : 0
  const old = replaced(d)
  const place = geq ? nextGeq(d.rack, first, size, 1, old) : nextPlace(d.rack, first, size, 1, old)
  const back = place >= 0 ? place : geq ? nextGeq(d.rack, 0, size, 1, old) : nextPlace(d.rack, 0, size, 1, old)
  d.ui.rk.place = Math.max(0, back)
  d.ui.sub = 'assign'
}
/** After its unit has gone a window closes. */
function leave(d: D): void { if (/^rack\/(unit|gunit|auto)$/.test(d.ui.popup)) d.ui.popup = d.ui.rk.back || 'rack/send' }
function assignOk(d: D): void {
  if (!placeFits(d)) return
  const { pick, ver, place, to } = d.ui.rk
  if (isGeqPick(pick)) mountGeq(d, place, pick as GeqType, to)
  else mountPlug(d, place, pick, ver, to)
  d.ui.sub = ''
  if (d.ui.popup === 'rack/alloc') d.ui.rk.at = place
}

/** GEQ FREQ BANK of a USER DEFINED key: the faders of the bay go to the next bands of the open GEQ (OM p.368). */
export function stepBands(d: D, bay: number, n: number): void {
  const b = openBlock(d)
  if (d.ui.popupBay !== bay || b?.kind !== 'geq' || d.rack.geq[b.at].peq) return
  d.ui.rk.faders = Math.min(FADER_BANDS.length - 1, Math.max(0, d.ui.rk.faders < 0 ? 0 : d.ui.rk.faders + n))
}
/** Opens a window over a page or a channel's window, where × goes back to. */
function windowOf(d: D, page: string, bay = d.ui.popupBay): void {
  if (!/^(ins\/|rack\/(unit|gunit|auto)$)/.test(d.ui.popup)) d.ui.rk.back = d.ui.popup === 'plugins' ? '' : d.ui.popup
  d.ui.popup = page
  d.ui.popupBay = bay
  d.ui.sub = d.ui.over = d.ui.edit = ''
  d.ui.rk.group = 0
  d.ui.rk.faders = -1
}
export function openInsert(d: D, n: number, k: number, bay?: number, id = ''): void {
  // MONITOR, CUE and PHONES have inserts, too, but are no selected channel
  if (/^(ch|mix|mtx|st) /.test(id)) d.selected = id
  windowOf(d, `ins/${n}/${k}${/^(mon|cue|ph) /.test(id) ? `/${id}` : ''}`, bay)
}
/** × of a window: back to where it was opened. The faders let go of the GEQ (OM p.253). */
export function closeUnit(d: D): void {
  d.ui.popup = d.ui.rk.back
  d.ui.sub = ''
  d.ui.rk.faders = -1
}

/** The window of what a source names, from anywhere. */
function openAny(d: D, kind: string, at: number, side = 0): void {
  if (kind === 'plug') { d.ui.rk.at = at; d.ui.rk.side = side; windowOf(d, 'rack/unit') }
  if (kind === 'geq') { d.ui.rk.gat = at; windowOf(d, 'rack/gunit') }
  if (kind === 'auto') { d.ui.rk.auSel = at; d.ui.rk.auTop = Math.floor(at / 12); windowOf(d, 'rack/auto') }
}

/** True when the touch was the rack's. Block names: '<kind> <at> <side>'. */
export function pressRack(d: D, btn: string): boolean {
  const [verb, a = '', b = '', c = '', id = ''] = btn.split('|')
  if (!verb.startsWith('rk-')) return false
  const r = d.rack
  const rk = d.ui.rk
  const n = Number(a)
  switch (verb) {
    case 'rk-ins': openInsert(d, n, Number(b), c === 'l' ? 0 : c === 'c' ? 1 : undefined, id); break
    case 'rk-open': openAny(d, a, Number(b), Number(c)); break
    // − and + of a window's title
    case 'rk-go': {
      const auto = d.ui.popup === 'rack/auto'
      if (auto) break
      if (d.ui.popup === 'rack/gunit') { const list = geqs(r).map(([k]) => k); rk.gat = list[Math.min(list.length - 1, Math.max(0, list.indexOf(rk.gat) + n))] ?? 0; break }
      // through A and B of a DUAL. TODO(verify)
      const list = mounted(r).flatMap(([at, u]) => (u.version === 'DUAL' ? [[at, 0], [at, 1]] : [[at, 0]]))
      const now = list.findIndex(([at, side]) => at === rk.at && (side === rk.side || r.units[at].version !== 'DUAL'))
      const [at, side] = list[Math.min(list.length - 1, Math.max(0, now + n))] ?? [0, 0]
      Object.assign(rk, { at, side, group: 0 })
      break
    }
    case 'rk-mount': openMount(d, a); break
    case 'rk-tab': rk.tab = a; break
    case 'rk-pick': rk.pick = a; rk.ver = b; break
    case 'rk-mount-ok': mountOk(d); break
    case 'rk-cancel': d.ui.sub = d.ui.sub === 'assign' ? 'mount' : ''; break
    case 'rk-place': rk.place = d.ui.sub === 'assign' && isGeqPick(rk.pick) ? n - (n % pickSize(d)) : n; break
    case 'rk-assign-ok': assignOk(d); break
    // PLUG-IN ALLOCATION
    case 'rk-at': { const u = unitAt(r, n); rk.at = u ? u[0] : n; break }
    case 'rk-safe-alloc': r.safeAlloc = !r.safeAlloc; break
    case 'rk-clear-unused': if (a) clearUnused(d); else d.ui.over = 'CONFIRMATION|Clear unused patch / safe?|rk-clear-unused~ok'; break
    case 'rk-unit': if (a === 'copy') copyPlug(d, rk.at, 0); if (a === 'paste') pasteUnit(d, rk.at); if (a === 'unmount') unmount(d, rk.at); break
    case 'rk-top': rk[a as 'top' | 'insTop' | 'geqTop'] = Number(b); break
    // a plate in a rack or the frame of its window
    case 'rk-safe': { const at = Number(b); if (a === 'plug' && r.units[at]) flip(r.units[at].safe, Number(c)); if (a === 'geq' && r.geq[at]) r.geq[at].safe = !r.geq[at].safe; if (a === 'auto' && r.auto.ch[at]) r.auto.ch[at].safe = !r.auto.ch[at].safe; break }
    case 'rk-byp': toggleBlock(d, { kind: a as Block['kind'], at: Number(b), side: Number(c) }); break
    case 'rk-side': rk.side = n; break
    case 'rk-group': rk.group = n; break
    case 'rk-assist': rk.assist = !rk.assist; break
    case 'rk-press': { const u = openUnit(d); if (u) pressPlug(d, u[0], shownSide(d, u[1]), a, b); break }
    // the REV-X graph's time and the EQUALIZER601 graph's gain, and the pad of the H3000 (OM p.275)
    case 'rk-zoom': rk.zoom = Math.min(ZOOMS.length - 1, Math.max(0, rk.zoom + n)); break
    case 'rk-eqzoom': rk.eqZoom = Math.min(EQ_ZOOMS.length - 1, Math.max(0, rk.eqZoom + n)); break
    case 'rk-flat': { const u = openUnit(d); if (u) for (const b of ['LO', 'MID1', 'MID2', 'MID3', 'MID4', 'HI']) setPlug(d, u[0], shownSide(d, u[1]), `${b} G`, 0); break }
    case 'rk-h3': rk.h3 = n; rk.typed = ''; break
    case 'rk-pad': { const u = openUnit(d); if (u?.[1].type === 'H3000 Live') pad(d, u[0], shownSide(d, u[1]), a); break }
    case 'rk-tempo': { const u = openUnit(d); if (u) followTempo(d, u[0], a); d.ui.sub = ''; break }
    case 'rk-edit': {
      const o = openBlock(d)
      if (o?.kind === 'plug') { const k = shownSide(d, r.units[o.at] as PlugUnit); if (a === 'default') defaultPlug(d, o.at, k); if (a === 'copy') copyPlug(d, o.at, k); if (a === 'paste') pastePlug(d, o.at, k); if (a === 'compare') pastePlug(d, o.at, k, true) }
      if (o?.kind === 'geq') { if (a === 'default') defaultGeq(d, o.at); if (a === 'copy') copyGeq(d, o.at); if (a === 'paste') pasteGeq(d, o.at); if (a === 'compare') pasteGeq(d, o.at, true) }
      break
    }
    // CUE A or B of the plug-in
    case 'rk-cue': rk.cue[n] = rk.cue[n] === b ? '' : b; break
    case 'rk-geq': {
      const o = openBlock(d)
      if (o?.kind !== 'geq') break
      const u = r.geq[o.at]
      if (a === 'on') setGeqOn(d, o.at, !u.on)
      if (a === 'flat') flatGeq(d, o.at)
      if (a === 'limit') setLimit(d, o.at, Number(b))
      if (a === 'faders') rk.faders = rk.faders === Number(b) ? -1 : Number(b)
      if (a === 'band') rk.links = Number(b)
      if (a === 'link') d.ui.sub = `glink|${o.at}`
      if (a === 'make') { linkGeq(d, o.at, b as 'A'); d.ui.sub = '' }
      if (a === 'type') { editPeq(d, o.at, (p) => { p.type = b }); d.ui.sub = '' }
      if (a === 'low') editPeq(d, o.at, (p) => { p.lowShelf = !p.lowShelf })
      if (a === 'high') editPeq(d, o.at, (p) => { p.highShelf = !p.highShelf })
      if (a === 'byp') { const on = u.peq?.bands[Number(b)]?.bypass; editPeq(d, o.at, (p) => { p.bands[Number(b)].bypass = !on }) }
      if (a === 'notch') { const on = u.peq?.notch[Number(b)]?.on; editPeq(d, o.at, (p) => { p.notch[Number(b)].on = !on }) }
      break
    }
    case 'rk-auto':
      if (a === 'page') rk.auTop = Number(b)
      else if (a === 'sel') rk.auSel = Number(b)
      else pressAuto(d, a as 'meters', Number(b), c)
  }
  return true
}
const flip = (list: boolean[], i: number) => { if (i in list) list[i] = !list[i] }

/** A drop-down of the windows: TEMPO and the EQ type (`LISTS` of model/screen.ts). */
export const RACK_LISTS = {
  // a value of the open plug-in, by its name with _ for the spaces
  plug: {
    options: (s: S, id: string) => { const u = openUnit(s); const spec = u && specOf(u[1], id.replaceAll('_', ' ')); return spec?.kind === 'list' ? spec.values : [] },
    get: (s: S, id: string) => { const u = openUnit(s); return u ? String(plugValue(u[1], shownSide(s, u[1]), id.replaceAll('_', ' '))) : '' },
    set: (d: D, id: string, v: string) => { const u = openUnit(d); if (u) setPlug(d, u[0], shownSide(d, u[1]), id.replaceAll('_', ' '), v) },
  },
  tempo: { options: () => TEMPOS, get: (s: S) => openUnit(s)?.[1].tempo ?? 'OFF', set: (d: D, _: string, v: string) => { const u = openUnit(d); if (u) followTempo(d, u[0], v) } },
  'peq-type': { options: () => ['PRECISE', 'AGGRESSIVE', 'SMOOTH', 'LEGACY'], get: (s: S) => { const b = openBlock(s); return b?.kind === 'geq' ? s.rack.geq[b.at].peq?.type ?? '' : '' }, set: (d: D, _: string, v: string) => { const b = openBlock(d); if (b) editPeq(d, b.at, (p) => { p.type = v }) } },
}

// ---- knobs

const purple = (k: string) => ({ 11: [k] })
const PEQ_AT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
/** Over each of the twelve encoders of the open page or window. */
export function rackKnobs(s: S): Record<number, string[]> {
  const page = s.ui.popup.split('/')[1]
  if (s.ui.edit || s.ui.over || s.ui.sub.startsWith('recfmt')) return {}
  if (s.ui.sub === 'assign') return purple('rk-place')
  if (s.ui.sub.startsWith('port|')) return { 1: ['port-group'] }
  if (s.ui.sub.startsWith('lib|')) return { 3: ['lib-no'] }
  if (s.ui.sub) return {}
  if (s.ui.popup.startsWith('rack/')) {
    if (page === 'send') return purple('rk-top')
    if (page === 'insert') return purple('rk-insTop')
    if (page === 'geq') return purple('rk-geqTop')
    if (page === 'alloc') return { 0: ['rk-range'], 11: ['rk-at'] }
    if (page === 'rec') return { 1: ['rec-in'], 5: ['rec-file'], 10: ['rec-out'] }
  }
  const b = openBlock(s)
  if (b?.kind === 'plug') {
    const u = s.rack.units[b.at] as PlugUnit
    const names = unitPages(u)[s.ui.rk.group] ?? []
    return Object.fromEntries(names.map((n, i) => [i + 2, n ? [knobName(b.at, shownSide(s, u), n)] : []]))
  }
  if (b?.kind === 'geq') {
    if (!s.rack.geq[b.at].peq) return { 11: [`&${b.at}.gain.${s.ui.rk.links}`] }
    // Q, FREQUENCY and GAIN of the bands over one another: 5-8, 1-4 and the notches
    return Object.fromEntries(PEQ_AT.map((c) => {
      const k = Math.floor(c / 3)
      const p = ['q', 'freq', 'gain'][c % 3]
      return [c, [`&${b.at}.${p}.${k}`, `&${b.at}.${p}.${k + 4}`, ...(c % 3 < 2 ? [`&${b.at}.n${p}.${k}`] : [])]]
    }))
  }
  return b?.kind === 'auto' ? purple(`&auto.weight.${s.ui.rk.auSel}`) : {}
}

/** A knob touched in a window: its eight go to the encoders, a band or a channel is the chosen one. */
export function touched(d: D, name: string): void {
  const u = name[0] === '%' ? openUnit(d)?.[1] : null
  const page = u ? unitPages(u).findIndex((p) => p.includes(name.replace(/^%\d+\.\d\./, ''))) : -1
  if (page >= 0) d.ui.rk.group = page
  const m = /^&(\d+|auto)\.(gain|weight)\.(\d+)$/.exec(name)
  if (m) d.ui.rk[m[2] === 'gain' ? 'links' : 'auSel'] = Number(m[3])
}
const count = (get: () => number, set: (v: number) => void, max: number) => lin(get, (v) => set(Math.round(v)), 0, Math.max(0, max), 1, 0, 'fill', 1)
/** Rows a page can start at, a column of six at a time. */
export const pagesOf = (s: S, insert: boolean) => Math.max(1, Math.ceil(rackList(s.rack, insert).length / ROWS))
/** 'rk-…', '%<at>.<side>.<NAME>' of a plug-in and '&<half>.<what>.<i>' of a GEQ, PEQ or the Automixer. */
export function rackParam(s: S, name: string): Param | undefined {
  const d = s as D
  const rk = s.ui.rk
  if (name[0] === '%') {
    const m = /^%(\d+)\.([01])\.(.+)$/.exec(name)
    const at = Number(m?.[1])
    const u = m && (s.rack.units[at] as PlugUnit | undefined)
    if (!u || plugValue(u, Number(m[2]), m[3]) === undefined) return undefined
    // its values may be words: it is turned, never set. `v`: detents × 2, + 1 fine
    return { value: plugPos(u, Number(m[2]), m[3]), pos: plugPos(u, Number(m[2]), m[3]), home: 0, ring: 'fill', step: (n, fine) => n * 2 + (fine ? 1 : 0), set: (v) => { if (v) turnPlug(d, at, Number(m[2]), m[3], Math.floor(v / 2), v % 2 !== 0) } }
  }
  if (name[0] === '&') {
    const [half, what, i] = name.slice(1).split('.')
    const k = Number(i)
    if (half === 'auto') { const c = s.rack.auto.ch[k]; return c && lin(() => c.weight, (v) => { c.weight = Math.max(-100, v) }, -30, 15, 0.5, 0, 'fill', 0.1) }
    const u = s.rack.geq[half]
    if (!u) return undefined
    const h = Number(half)
    if (what === 'gain' && !u.peq) return k in GEQ_HZ ? lin(() => u.gain[k], (v) => setBand(d, h, k, v), u.limit < 0 ? u.limit : -u.limit, u.limit < 0 ? 0 : u.limit, 0.5, 0, 'bar', 0.5) : undefined
    const band = what[0] === 'n' ? u.peq?.notch[k] : u.peq?.bands[k]
    if (!band) return undefined
    const p = what.replace(/^n/, '') as 'q' | 'freq' | 'gain'
    const get = () => (band as unknown as Record<string, number>)[p]
    const set = (v: number) => editPeq(d, h, (x) => { ((what[0] === 'n' ? x.notch : x.bands)[k] as unknown as Record<string, number>)[p] = v })
    if (p === 'gain') return lin(get, set, -18, 18, 0.5, 0, 'bar', 0.1)
    if (p === 'freq') return log(get, set, 20, 20000, 24, 1000)
    const q = log(get, set, 0.1, what[0] === 'n' ? 63 : 16, 8, 4)
    return { ...q, ring: 'spread', pos: 1 - q.pos, step: (n, fine) => q.step(-n, fine) }
  }
  switch (name) {
    case 'rk-top': return count(() => rk.top, (v) => { rk.top = v }, pagesOf(s, false) - 1)
    case 'rk-insTop': return count(() => rk.insTop, (v) => { rk.insTop = v }, pagesOf(s, true) - 1)
    case 'rk-geqTop': return count(() => rk.geqTop, (v) => { rk.geqTop = v }, GEQ_PAGES - 2)
    // RANGE for INSERT: from this rack to x. TODO(verify) that it moves by one rack
    case 'rk-range': return count(() => s.rack.range, (v) => { d.rack.range = v }, 23)
    case 'rk-at': return count(() => rk.at, (v) => { const u = unitAt(s.rack, v); d.ui.rk.at = u && v > rk.at && u[0] <= rk.at ? Math.min(PLUG_UNITS - 1, rk.at + plugType(u[1].type)!.size) : u ? u[0] : v }, PLUG_UNITS - 1)
    case 'rk-place': {
      const size = pickSize(s)
      return isGeqPick(rk.pick) ? count(() => rk.place / size, (v) => { rk.place = v * size }, GEQ_HALVES / size - 1) : count(() => rk.place, (v) => { rk.place = v }, PLUG_UNITS - 1)
    }
  }
}
export { AUTO_GROUPS, AUTO_METERS, geqPair, sidesOf }
