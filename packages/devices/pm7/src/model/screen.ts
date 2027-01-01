// What a touch on the two screens does (OM p.99-107, p.190-237). A button names itself 'verb|…' in `data-btn`; most are
// 'flip|<strip>|<switch>'. The open window is `ui.popup`: 'ch/<tab>/<page>' for CH PARAMETER, 'meter/<tab>' for METER;
// on top of it `ui.sub` holds a list, a question or a chooser. The panel's own keys on a screen are 'key|<key>'.

import { startBySel } from './midiMenu'
import { allOutputs, LOCAL_OUTS, RACK_OUT0 } from './patch'
import { outText } from './ports'
import type { Draft } from 'immer'
import { TC_SOURCES } from './events'
import { chooseBySel, openChooser } from './chooser'
import { clearCue, pressCue } from './cue'
import { exists, select, setLayer } from './layers'
import { isMenu, menuKnobs, pressMenu } from './menus'
import { pairChannels, tempLink } from './links'
import { openPort } from './ports'
import { RACK_LISTS, touched } from './rackMenu'
import { outOf, pressIo } from './io'
import { FS_FORMATS, RATES } from './ioState'
import { getPath, optionsOf, setPath } from './menuPath'
import { dynKnobs, pairOf, param, toggleGc, toggleSend } from './params'
import { dynHome,
  CHANNELS, createPm7State, DCAS, DELAY_POINTS, DELAY_SCALES, DIRECT_POINTS, DYN_TYPES, EQ_TYPES, FOLLOW, FRAME_RATES, HPF_SLOPES, INSERT_POINTS, LPF_SLOPES,
  MATRICES, METER_IN, METER_OUT, MIXES, MUTE_GROUPS, OFF_DB, OUT_INSERT_POINTS, repairPart, ST_POINTS, type Channel, type MixBus, type Pm7State, type Strip,
} from './state'
import { hasSends, isChannel, kindOf, laneIds, numOf, SELECTABLE, sendIndex, stripOf, toggleOn } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
/** Strip and parameter name of a knob. */
export type Knob = [string, string]

export const CH_TABS = ['gain', 'eq', 'dyn', 'ins', 'delay', 'to', 'from', 'st', 'dca', 'flow'] as const
/** The first page of a tab that has pages. */
const FIRST: Record<string, string> = { eq: '1ch', dyn: '1ch', ins: '1ch', delay: '12ch', dca: '1ch' }

// ---- the knobs over the screen encoders

/** SELECTED CHANNEL VIEW: the knobs over each of the twelve encoders, the first one theirs until another is touched. */
function selectedKnobs(s: S): string[][] {
  const x = stripOf(s, s.selected)
  const eq = (k: string) => [4, 3, 2, 1].map((n) => `eq-${k}-${n + (s.ui.eqHigh && !isChannel(x) ? 4 : 0)}`)
  // two rows of two under the ON button, then KNEE
  const cell = (i: number) => (x?.dyn ?? []).flatMap((d, n) => { const k = dynKnobs(d.type); return [i, i + 2].flatMap((j) => (k[j] && j < 5 ? [`dyn${n + 1}-${k[j][0]}`] : [])) })
  const knee = (x?.dyn ?? []).flatMap((d, n) => (dynKnobs(d.type).some(([k]) => k === 'knee') ? [`dyn${n + 1}-knee`] : []))
  return [[], ['pan', 'fader', 'csr'], ['gain', 'texture', 'dgain', 'delay'], ['dgain'], eq('q'), eq('f'), eq('g'), ['lpf', 'hpf', 'dyn1-threshold', 'dyn2-threshold'], cell(1), cell(2), knee, ['fader']]
}

export const popupPage = (s: S) => s.ui.popup.split('/')
/** The strips a window with twelve columns shows: those on the faders of its bay. */
const lanesOf = (s: S) => laneIds(s, s.ui.popupBay)
/** Buses of SENDS FROM: the bank of the bay's SENDS keys. */
export function fromBuses(s: S): string[] {
  const { sendKind, sendBank } = s.ui.bays[s.ui.popupBay]
  return Array.from({ length: 12 }, (_, i) => `${sendKind} ${sendBank * 12 + i + 1}`)
}
/** Level and pan knob of a send: a stereo bus has its level on the right column (OM p.107). */
function sendKnobs(s: S, id: string, bus: string): Knob[] {
  const i = sendIndex(s, id, bus)
  if (i < 0 || s.buses.fixed[pairOf(s, id, i)]) return []
  return s.buses.stereo[pairOf(s, id, i)] ? [[id, `send-${i | 1}`], [id, `send-${i & ~1}`]] : [[id, `send-${i}`]]
}
/** The encoders of the PARAMETER COPY and SET windows. */
const COPY_KNOBS: Record<string, [number, string][]> = { copy: [[2, 'from-bus'], [3, 'to-bus'], [7, 'from-ch'], [8, 'to-ch']], set: [[6, 'from-ch'], [7, 'to-ch']] }

/** The knobs a window has over each encoder; an empty list where it has none. */
function windowKnobs(s: S): Knob[][] {
  const id = s.selected
  const lanes = lanesOf(s)
  const x = stripOf(s, id)
  const none: Knob[][] = Array.from({ length: 12 }, () => [])
  const copy = COPY_KNOBS[s.ui.sub.split('|')[0]]
  if (copy) return none.map((_, c) => copy.filter(([k]) => k === c).map(([, name]) => ['', name]))
  if (s.ui.over || s.ui.edit) return none
  if (/^(lib|port)\|/.test(s.ui.sub)) return menuKnobs(s).map((list) => list.map((n): Knob => ['', n]))
  if (s.ui.sub && !s.ui.sub.startsWith('list')) return none
  if (isMenu(s.ui.popup)) return menuKnobs(s).map((list) => list.map((n): Knob => n.includes('|') ? (n.split('|') as Knob) : ['', n]))
  if (s.ui.popup === 'sof') return lanes.map((l) => sofKnob(s, s.ui.popupBay, l))
  const [win, tab, page] = popupPage(s)
  if (win !== 'ch') return none
  const all = (...names: string[]) => lanes.map((l) => names.filter((n) => param(s, l, n)).map((n): Knob => [l, n]))
  switch (`${tab}/${page ?? ''}`) {
    case 'gain/': return all('gain', 'texture', 'dgain')
    case 'eq/1ch': {
      const high = s.ui.eqHigh && !isChannel(x) ? 4 : 0
      return none.map((_, c) => [...(c < 12 ? [[id, `eq-${'qfg'[c % 3]}-${Math.floor(c / 3) + 1 + high}`] as Knob] : []), ...(c === 0 ? [[id, 'hpf'] as Knob] : c === 1 ? [[id, 'lpf'] as Knob] : [])])
    }
    case 'dyn/1ch':
      return none.map((_, c) => {
        const n = Math.floor(c / 6)
        const d = x?.dyn[n]
        if (!d) return []
        const k = dynKnobs(d.type)[c % 6]
        const key = d.type === 'DE-ESSER' ? '' : c % 6 === 2 ? 'keyQ' : c % 6 === 3 ? 'keyFreq' : ''
        return [...(k ? [[id, `dyn${n + 1}-${k[0]}`] as Knob] : []), ...(key ? [[id, `dyn${n + 1}-${key}`] as Knob] : [])]
      })
    case 'ins/1ch': return none.map((_, c) => (c === 2 && isChannel(x) ? [[id, 'dout']] : []))
    case 'ins/do': return all('dout')
    case 'delay/12ch': return all('delay')
    case 'to/': return lanes.map((l) => sendKnobs(s, l, s.ui.sendTo))
    case 'from/': return fromBuses(s).map((b, c) => (numOf(b) % 2 && s.buses.stereo[pairOf(s, id, Math.max(0, sendIndex(s, id, b)))] ? [] : c < 12 ? sendKnobs(s, id, b) : []))
    case 'st/': return lanes.map((l) => { const y = stripOf(s, l); return [...(param(s, l, 'pan') ? [[l, 'pan'] as Knob] : []), ...(y && 'lcr' in y && (y as Channel).lcr.on ? [[l, 'csr'] as Knob] : [])] })
    case 'dca/mute': return none.map((_, c) => [['', `dimmer-${c}`]])
  }
  return none
}
/** The knob of a strip in the SENDS ON FADER window: what PREFERENCES shows there (OM p.223, 356); a mono send has no pan, a FIXED one no level. */
export function sofKnob(s: S, bay: number, id: string): Knob[] {
  const i = s.ui.bays[bay].sof ? sendIndex(s, id, s.ui.sendTo) : -1
  if (i < 0) return []
  const shows = s.prefs.sofShows
  if (shows === 'FADER LEVEL') return [[id, 'fader']]
  const [lv, pan] = sendKnobs(s, id, s.ui.sendTo)
  const knob = shows === 'SEND PAN' ? pan : lv
  return knob ? [knob] : []
}
/** Opened from SELECTED CHANNEL VIEW over the view itself: a library, NAME/ICON EDIT, INPUT PATCH, DELAY TIME. */
export const alone = (s: S) => s.ui.popup === '' && /^(lib|name|port|time)\|/.test(s.ui.sub)
/** What is open, for the knobs that belong to it. */
export const windowName = (s: S) => s.ui.popup || (alone(s) ? s.ui.sub.split('|')[0] : '')
const windowOn = (s: S, bay: number) => s.ui.popupBay === bay && (/^(ch\/|meter\/|sof$)/.test(s.ui.popup) || isMenu(s.ui.popup) || alone(s))

/** The knob a screen encoder turns (columns 0…11 of bay L or C). */
export function activeKnob(s: S, bay: number, col: number): Knob {
  if (windowOn(s, bay)) {
    const list = windowKnobs(s)[col]
    const knob = list[s.ui.winPicks[col]] ?? list[0] ?? ['', '']
    // while a knob of KEY IN is touched, only that row turns (OM p.203)
    return s.ui.popup === 'ch/dyn/1ch' && /-key[QF]/.test(s.ui.touch) && !/-key/.test(knob[1]) ? ['', ''] : knob
  }
  if (s.ui.bays[bay].view === 'selected') { const list = selectedKnobs(s)[col]; return [s.selected, list[s.ui.picks[col]] ?? list[0] ?? ''] }
  return [laneIds(s, bay)[col], s.ui.touch]
}
/**
 * How each knob on a bay's screen is ringed: the one [TOUCH AND TURN] turns purple, those of the encoders under the screen white
 * (OM p.188, 198, 203). The pictures of SELECTED CHANNEL VIEW ring only the purple one (p.99).
 */
export function rings(s: S, bay: number): (id: string, name: string) => string | undefined {
  const active = new Set(windowOn(s, bay) || s.ui.bays[bay].view !== 'selected' ? Array.from({ length: 12 }, (_, c) => activeKnob(s, bay, c).join('|')) : [])
  return (id, name) => {
    if (s.ui.touch === name && (id === s.selected || id === '')) return '#b414c0'
    return active.has(`${id}|${name}`) ? '#f0f2f6' : undefined
  }
}

/** Windows whose encoders change rows together: a touch in one moves them all (OM p.105, 203). */
const LINKED = /^ch\/(gain|ins\/do|delay|to|from|st|dyn\/1ch)/
/** A touch on a knob gives it to [TOUCH AND TURN] and to the encoder under it; touched again it opens its window. */
export function touchKnob(d: D, turn: string, shift: boolean): void {
  const [tag, id, name] = turn.split('|')
  const bay = tag === 'l' ? 0 : 1
  const send = /^send-(\d+)$/.exec(name)
  if (shift && send && isChannel(stripOf(d, id))) return openCopy(d, d.buses.stereo[Number(send[1]) >> 1] && Number(send[1]) % 2 === 0 ? 'pan' : 'level', id, Number(send[1]))
  const again = d.ui.touch === name && (!id || d.selected === id)
  if (id) select(d, id)
  Object.assign(d.ui, { touch: name, touchIn: id ? '' : windowName(d), touchBay: bay })
  // SEND TO of SENDS ON FADER goes along with the send chosen here (OM p.223)
  if (send && id) {
    const [i, now] = [Number(send[1]), sendIndex(d, id, d.ui.sendTo)]
    if (i !== now && !(d.buses.stereo[pairOf(d, id, i)] && i >> 1 === now >> 1)) d.ui.sendTo = busOf(id, i)
  }
  if (/^[%&]/.test(name)) touched(d, name)
  if (windowOn(d, bay)) {
    windowKnobs(d).forEach((list, c) => {
      const at = list.findIndex(([l, n]) => l === id && n === name)
      if (at < 0) return
      if (LINKED.test(d.ui.popup)) d.ui.winPicks.fill(at)
      else d.ui.winPicks[c] = at
    })
    return
  }
  if (d.ui.bays[bay].view === 'selected') selectedKnobs(d).forEach((list, c) => { if (list.includes(name) && !(c === 3 || c === 11)) d.ui.picks[c] = list.indexOf(name) })
  if (!again) return
  const bus = send && busOf(id, Number(send[1]))
  if (bus) {
    d.ui.sendTo = bus
    return open(d, bay, 'ch/to')
  }
  const page = { gain: 'gain', texture: 'gain', dgain: 'gain', pan: 'st', csr: 'st', delay: 'delay' }[name] ?? (/^(eq|hpf|lpf)/.test(name) ? 'eq' : name.startsWith('dyn') ? 'dyn' : '')
  if (page && (page !== 'gain' || isChannel(stripOf(d, id)))) open(d, bay, `ch/${page}`)
}
/** The bus of send column `i` of a strip. */
export const busOf = (id: string, i: number) => { const n = i + (id.startsWith('ch') ? 0 : MIXES); return n < MIXES ? `mix ${n + 1}` : `mtx ${n - MIXES + 1}` }

/** A window on a bay's screen; a CH PARAMETER tab opens on its first page. */
export function open(d: D, bay: number, page: string): void {
  const [win, tab, sub] = page.split('/')
  d.ui.popup = win === 'ch' && !sub && FIRST[tab] ? `ch/${tab}/${FIRST[tab]}` : page
  d.ui.popupBay = Math.min(1, bay)
  d.ui.sub = d.ui.entry = d.cue.key = ''
  d.ui.winPicks.fill(0)
}

// ---- lists

interface List { options: (s: S, id: string) => readonly string[]; get: (s: S, id: string) => string; set: (d: D, id: string, v: string) => void }
const dynType = (n: number): List => ({
  options: () => DYN_TYPES, get: (s, id) => stripOf(s, id)?.dyn[n]?.type ?? '',
  set: (d, id, v) => { const x = stripOf(d, id)?.dyn[n]; if (x && x.type !== v) { Object.assign(x, dynHome(v), { type: v }); d.ui.dynPage[n] = 0 } },
})
const KEY_SOURCES = ['SELF PRE EQ', 'SELF POST EQ', 'OTHER PRE EQ', 'DIRECT INPUT']
const keySource = (n: number): List => ({
  options: () => KEY_SOURCES,
  get: (s, id) => { const v = stripOf(s, id)?.dyn[n]?.keySrc ?? ''; return KEY_SOURCES.includes(v) ? v : stripOf(s, v) ? 'OTHER PRE EQ' : 'DIRECT INPUT' },
  set: (d, id, v) => {
    if (v === 'OTHER PRE EQ') d.ui.sub = `choose|key|${id}|${n}|in`
    else if (v === 'DIRECT INPUT') openPort(d, 'in', `key ${id} ${n}`)
    else stripOf(d, id)!.dyn[n].keySrc = v
  },
})
const insertPoint = (n: number): List => ({
  options: (s, id) => (isChannel(stripOf(s, id)) ? INSERT_POINTS : OUT_INSERT_POINTS), get: (s, id) => shownPoint(stripOf(s, id), stripOf(s, id)?.insertPoint[n] ?? ''),
  set: (d, id, v) => { stripOf(d, id)!.insertPoint[n] = v },
})
/** The names of the points of an output: DYNA for DYN1, no DYN2. */
export const shownPoint = (x: Strip | undefined, p: string) => (isChannel(x) ? p : p === 'PRE DYN1' ? 'PRE DYNA' : p === 'PRE DYN2' ? 'PRE DELAY' : p)
const slope = (key: 'hpf' | 'lpf', slopes: readonly number[]): List => ({
  options: () => slopes.map((v) => `-${v}dB/oct`), get: (s, id) => `-${stripOf(s, id)?.[key].slope}dB/oct`, set: (d, id, v) => { stripOf(d, id)![key].slope = parseInt(v.slice(1)) },
})
const ui = <K extends 'meters' | 'meterIn' | 'meterOut' | 'frameRate'>(key: K, options: readonly string[]): List => ({ options: () => options, get: (s) => s.ui[key], set: (d, _, v) => { d.ui[key] = v } })
export const LISTS: Record<string, List> = {
  ...RACK_LISTS,
  // settings of the menus by their path (menuPath.ts)
  opt: { options: (_, path) => optionsOf(path), get: (s, path) => String(getPath(s, path) ?? ''), set: (d, path, v) => setPath(d, path, v) },
  'ev-source': { options: () => TC_SOURCES, get: (s) => s.events.source, set: (d, _, v) => { d.events.source = v; Object.assign(d.ui.ev, { play: false, tc: v === 'INTERNAL' ? d.events.offset : 0 }) } },
  'ev-rate': { options: () => FRAME_RATES, get: (s) => s.events.rate, set: (d, _, v) => { d.events.rate = v } },
  // the cards of the I/O racks (io.ts)
  iofs: { options: () => FS_FORMATS, get: (s, at) => s.io.fs[at] ?? FS_FORMATS[0], set: (d, at, v) => pressIo(d, 'fs', at, v) },
  iorate: { options: () => RATES, get: (s, at) => outOf(s, at).rate, set: (d, at, v) => pressIo(d, 'rate', at, v) },
  'eq-type': { options: () => EQ_TYPES, get: (s, id) => stripOf(s, id)?.eq.type ?? '', set: (d, id, v) => { stripOf(d, id)!.eq.type = v } },
  'dyn1-type': dynType(0), 'dyn2-type': dynType(1), 'dyn1-src': keySource(0), 'dyn2-src': keySource(1), 'ins1-point': insertPoint(0), 'ins2-point': insertPoint(1),
  hpf: slope('hpf', HPF_SLOPES), lpf: slope('lpf', LPF_SLOPES),
  'delay-point': { options: () => DELAY_POINTS, get: (s, id) => stripOf(s, id)?.delay.point ?? '', set: (d, id, v) => { stripOf(d, id)!.delay.point = v } },
  'dout-point': { options: () => DIRECT_POINTS, get: (s, id) => (stripOf(s, id) as Channel).direct.point, set: (d, id, v) => { (stripOf(d, id) as Channel).direct.point = v } },
  'st-point': { options: () => ST_POINTS, get: (s, id) => (stripOf(s, id) as MixBus).stPoint, set: (d, id, v) => { (stripOf(d, id) as MixBus).stPoint = v } },
  ballistics: { options: () => ['FAST', 'SLOW'], get: (s) => (s.ui.graph.slow ? 'SLOW' : 'FAST'), set: (d, _, v) => { d.ui.graph.slow = v === 'SLOW' } },
  meters: {
    options: () => ['INPUT', 'OUTPUT', 'IN/OUT', 'FULL SCREEN'], get: (s) => s.ui.meters,
    set: (d, id, v) => { if (v === 'FULL SCREEN') open(d, id === 'l' ? 0 : 1, 'meter/in'); else d.ui.meters = v },
  },
  meterIn: ui('meterIn', METER_IN), meterOut: ui('meterOut', METER_OUT), frameRate: ui('frameRate', FRAME_RATES),
  scale: { options: () => DELAY_SCALES, get: (s) => s.ui.delayScale, set: (d, _, v) => { d.ui.delayScale = v } },
}

// ---- delay time in the DELAY SCALE's unit (OM p.217)

const perMs = (s: S) => ({ meter: 0.34359, feet: 1.12726, sample: 96, msec: 1, frame: parseFloat(s.ui.frameRate) / 1000 })[s.ui.delayScale] ?? 1
export const delayShown = (s: S, ms: number) => { const v = ms * perMs(s); return s.ui.delayScale === 'sample' ? String(Math.round(v)) : v.toFixed(s.ui.delayScale === 'msec' ? 2 : 1) }

// ---- switches of a strip

const flipIn = (list: boolean[], i: number) => { if (i in list) list[i] = !list[i] }
/** A switch of a strip by name: 'phantom', 'byp-3', 'send-on-12', 'dca-4'… */
export function flip(d: D, id: string, name: string): void {
  const x = stripOf(d, id)
  if (!x) return
  const ch = isChannel(x) ? x : undefined
  const [kind, a, b] = name.split('-')
  switch (kind) {
    case 'on': return toggleOn(d, id)
    case 'cue': return pressCue(d, id)
    case 'eq': x.eq.on = !x.eq.on; return
    case 'hpf': x.hpf.on = !x.hpf.on; return
    case 'lpf': x.lpf.on = !x.lpf.on; return
    case 'low': x.eq.lowShelf = !x.eq.lowShelf; return
    case 'high': x.eq.highShelf = !x.eq.highShelf; return
    case 'byp': { const k = x.eq.bands[Number(a) - 1]; if (k) k.bypass = !k.bypass; return }
    case 'dyn1': case 'dyn2': { const k = x.dyn[kind === 'dyn1' ? 0 : 1]; if (k) k.on = !k.on; return }
    case 'keyfilter': { const k = x.dyn[Number(a) - 1]; if (k) k.keyFilter = k.keyFilter === b ? '' : b; return }
    case 'keycue': { const key = `${id}|${Number(a) - 1}`; const on = d.cue.key !== key; clearCue(d); d.cue.key = on ? key : ''; return }
    case 'ins': flipIn(x.insert, Number(a) - 1); return
    case 'delay': x.delay.on = !x.delay.on; return
    case 'iso': x.isolate = !x.isolate; return
    case 'rcl': x.recallSafe = !x.recallSafe; return
    case 'mutesafe': x.muteSafe = !x.muteSafe; return
    case 'solosafe': x.soloSafe = !x.soloSafe; return
    case 'dca': flipIn(x.dca, Number(a) - 1); return
    case 'mute': flipIn(x.muteGroups, Number(a) - 1); return
    case 'st': { const to = (x as Partial<Channel>).toStereo; if (to) flipIn(to, a === 'a' ? 0 : 1); return }
    case 'lcr': { const l = (x as Partial<Channel>).lcr; if (l) { if (a === 'send') l.send = !l.send; else l.on = !l.on } return }
    case 'send': {
      const i = Number(b)
      if (a !== 'follow') return toggleSend(d, id, i, a as 'on' | 'pre')
      return
    }
    case 'follow': { if (hasSends(x)) followSend(d, id, Number(b), FOLLOW[a as 'fad']); return }
  }
  if (!ch) return
  switch (kind) {
    case 'phantom': ch.phantom = !ch.phantom; return
    case 'silk': ch.silk.on = !ch.silk.on; return
    case 'silkcolor': ch.silk.color = ch.silk.color === 'BLUE' ? 'RED' : 'BLUE'; return
    case 'gc': return toggleGc(d, id)
    case 'phase': ch.invert = !ch.invert; return
    case 'a': case 'b': d.patch.useB[numOf(id)] = kind === 'b'; return
    case 'dout': if (a) ch.direct.follow ^= FOLLOW[a as 'fad']; else ch.direct.on = !ch.direct.on
  }
}
/** Both sides of a stereo bus together. */
const sides = (s: S, id: string, i: number) => (s.buses.stereo[pairOf(s, id, i)] ? [i & ~1, i | 1] : [i])
function followSend(d: D, id: string, i: number, bit: number): void {
  const x = stripOf(d, id)
  if (!hasSends(x) || !(i in x.sends.follow)) return
  const v = x.sends.follow[i] ^ bit
  for (const k of sides(d, id, i)) x.sends.follow[k] = v
}

// ---- DEFAULT, COPY, PASTE, COMPARE and the A/B switches

let fresh: Pm7State | undefined
/** A strip as from the factory. */
const factoryOf = (id: string) => stripOf((fresh ??= createPm7State()), id)!
const parse = (text: string): unknown => { try { return JSON.parse(text) } catch { return null } }
/** `k`: 0 the EQ, 1 and 2 the dynamics. */
const part = (x: Strip, k: number) => (k ? x.dyn[k - 1] : x.eq)
function setPart(d: D, id: string, k: number, raw: unknown): void {
  const x = stripOf(d, id)!
  const base = part(factoryOf(id), k)
  if (!base) return
  const next = repairPart(base, raw)
  if (k) x.dyn[k - 1] = next as Strip['dyn'][number]
  else x.eq = next as Strip['eq']
}
function setBank(d: D, id: string, k: number, b: boolean): void {
  const x = stripOf(d, id)
  if (!x || !part(x, k) || x.banks.b[k] === b) return
  const now = JSON.stringify(part(x, k))
  setPart(d, id, k, parse(x.banks.other[k]))
  x.banks.other[k] = now
  x.banks.b[k] = b
}
function edit(d: D, what: string, id: string, k: number): void {
  const x = stripOf(d, id)
  if (!x) return
  if (what === 'default') {
    setPart(d, id, k, null)
    if (!k) { x.hpf = structuredClone(factoryOf(id).hpf); x.lpf = structuredClone(factoryOf(id).lpf) }
    return
  }
  if (what === 'flat') { x.eq.bands.forEach((b) => { b.gain = 0 }); return }
  const key = k ? 'dyn' : 'eq'
  if (what === 'copy') { d.ui.buffers[key] = JSON.stringify(part(x, k)); return }
  const held = parse(d.ui.buffers[key])
  if (!held) return
  if (what === 'compare') d.ui.buffers[key] = JSON.stringify(part(x, k))
  setPart(d, id, k, held)
}

// ---- PARAMETER COPY and SET (OM p.224-225)

/** What PARAMETER COPY can copy, as its window names it. */
export const COPY_NAMES: Record<string, string> = { level: 'SEND LEVEL', on: 'SEND ON', pan: 'SEND PAN', pre: 'SEND POINT', follow: 'FOLLOW' }
function openCopy(d: D, what: string, id: string, bus: number): void {
  d.ui.sub = `copy|${what}|${id}|${bus}`
  revert(d)
}
/** Both ranges back to the source. */
function revert(d: D, which = ''): void {
  const [, , id, bus] = d.ui.sub.split('|')
  if (which !== 'bus') d.ui.copy.ch = [numOf(id), numOf(id)]
  if (which !== 'ch') d.ui.copy.bus = [Number(bus) || 0, Number(bus) || 0]
}
function execute(d: D): void {
  const [verb, what, id, at] = d.ui.sub.split('|')
  const { ch, bus } = d.ui.copy
  const from = d.channels[numOf(id)]
  for (let c = ch[0]; c <= ch[1]; c++) {
    const to = d.channels[c]
    if (verb === 'set') {
      if (what === 'eq') to.eq.type = from.eq.type
      else if (what === 'dout') to.direct.follow = from.direct.follow
      else to.dyn[Number(what.slice(3)) - 1].type = from.dyn[Number(what.slice(3)) - 1].type
      continue
    }
    const i = Number(at)
    for (let b = bus[0]; b <= bus[1]; b++) {
      if (what === 'pan') to.sends.pan[b >> 1] = from.sends.pan[i >> 1]
      else to.sends[what as 'level' | 'on' | 'pre' | 'follow'][b] = from.sends[what as 'level'][i] as never
    }
  }
  d.ui.sub = ''
}

// ---- choosers

/** What a strip chooser marks or picks: members of a DCA or mute group, or the key source. */
export function chosen(s: S, id: string): boolean {
  const [, what, of, n] = s.ui.sub.split('|')
  if (what === 'key') return stripOf(s, of)?.dyn[Number(n)]?.keySrc === id
  return inGroup(s, id, what === 'dca')
}
/** In the shown DCA or mute group (MUTE_GROUPS: MUTE SAFE, OM p.235). */
export function inGroup(s: S, id: string, dca: boolean): boolean {
  const x = stripOf(s, id)
  const n = s.ui.assign.mute
  return !!x && (dca ? x.dca[s.ui.assign.dca] : n === MUTE_GROUPS ? x.muteSafe : x.muteGroups[n])
}
const flipGroup = (d: D, id: string, dca: boolean) => flip(d, id, dca ? `dca-${d.ui.assign.dca + 1}` : d.ui.assign.mute === MUTE_GROUPS ? 'mutesafe' : `mute-${d.ui.assign.mute + 1}`)
/** An output port of DIRECT OUT PATCH as the screens write it. */
export const directOutPort = (i: number) => (i >= LOCAL_OUTS && i < RACK_OUT0 ? `DANTE${i - LOCAL_OUTS + 1}` : outText(i))
/** The ports a channel's DIRECT OUT plays. */
export const directPorts = (s: S, id: string) => { const me = `dout ${numOf(id) + 1}`; return allOutputs(s).flatMap((v, i) => (v === me ? [i] : [])) }

/** With SET BY SEL on, a [SEL] key puts its channel into the shown group or takes it out (OM p.231). */
export function onSelKey(d: D, id: string): void {
  if (startBySel(d, id)) return
  if (d.ui.assign.bySel && openChooser(d)) return chooseBySel(d, id)
  if (!d.ui.assign.bySel || !windowOn(d, d.ui.popupBay)) return
  const page = popupPage(d)[2]
  if (page === 'dca' || page === 'mute') flipGroup(d, id, page === 'dca')
}

/** The layer a block of the meter area stands for, and the send buses it shows. */
const LAYER_OF: Record<string, (n: number) => [string, number]> = {
  ch: (n) => (n < 6 ? ['in1', n] : ['in2', n - 6]), mix: (n) => ['mix', n], mtx: (n) => ['mtx', n], dca: (n) => ['dca', n], st: () => ['mtx', 3],
}

const step = (list: readonly string[], now: string, n: number) => list[Math.min(list.length - 1, Math.max(0, list.indexOf(now) + n))]
const BUS_IDS = [...Array.from({ length: MIXES }, (_, i) => `mix ${i + 1}`), ...Array.from({ length: MATRICES }, (_, i) => `mtx ${i + 1}`)]

export function pressScreen(d: D, btn: string, shift: boolean): void {
  const [verb, a = '', b = '', c = ''] = btn.split('|')
  // a touch beside a list closes it
  if (d.ui.sub.startsWith('list|') && verb !== 'pick' && verb !== 'list') d.ui.sub = ''
  if (pressMenu(d, btn, shift)) return
  switch (verb) {
    case 'win': if (c) select(d, c); return open(d, a === 'l' ? 0 : 1, b)
    // a MIX or MATRIX field: SENDS FROM with its twelve buses
    case 'sends':
      Object.assign(d.ui.bays[a === 'l' ? 0 : 1], { sendKind: b, sendBank: Number(c) })
      return open(d, a === 'l' ? 0 : 1, 'ch/from')
    case 'tab': return open(d, d.ui.popupBay, a)
    case 'sel': tempLink(d, a, shift); return select(d, a)
    // the pair button (OM p.97): CHANNEL PAIRING to choose the neighbour; on a paired channel it defeats the pairing
    case 'pair-open': {
      if (kindOf(d.selected) !== 'ch') return
      const n = numOf(d.selected)
      if (d.buses.chMate[n] >= 0) return pairChannels(d, n, -1)
      d.ui.popup = 'pair'
      d.ui.popupBay = a === 'l' ? 0 : 1
      d.ui.popupNum = -1
      return
    }
    case 'pair-to': d.ui.popupNum = Number(a); return
    case 'pair-gang': d.buses.chGang[Number(a)] = !d.buses.chGang[Number(a)]; return
    case 'step': return select(d, step(SELECTABLE, d.selected, Number(a)))
    case 'flip': {
      const m = /^(send|follow)-(\w+)-(\d+)$/.exec(b)
      if (shift && m && isChannel(stripOf(d, a))) return openCopy(d, m[1] === 'follow' ? 'follow' : m[2], a, Number(m[3]))
      if (shift && b.startsWith('dout-')) { d.ui.sub = `set|dout|${a}`; return revert(d) }
      return flip(d, a, b)
    }
    // list|name|strip|x|y|width|bay: where it drops down
    case 'list':
      if (shift && isChannel(stripOf(d, b)) && a.endsWith('-type')) { d.ui.sub = `set|${a.slice(0, -5)}|${b}`; return revert(d) }
      d.ui.sub = d.ui.sub === btn ? '' : btn
      return
    case 'pick':
      if (d.ui.sub !== 'scale') d.ui.sub = ''
      LISTS[a].set(d, b, c)
      return
    case 'point': {
      const x = stripOf(d, a)
      if (b === 'ins1' || b === 'ins2') { if (x) x.insertPoint[b === 'ins1' ? 0 : 1] = c } else LISTS[`${b}-point`].set(d, a, c)
      return
    }
    case 'bank': return setBank(d, a, Number(b), c === 'b')
    case 'edit': return edit(d, a, b, Number(c))
    case 'delay-copy': { const x = stripOf(d, d.selected); if (x) d.ui.buffers.delay = JSON.stringify(x.delay); return }
    case 'delay-paste': { const x = stripOf(d, d.selected); const v = parse(d.ui.buffers.delay); if (x && v) x.delay = repairPart(factoryOf(d.selected).delay, v); return }
    case 'graph': d.ui.graph[a as 'rta'] = !d.ui.graph[a as 'rta']; return
    case 'eq-tab': d.ui.eqHigh = a === '1'; return
    case 'send-to': d.ui.sendTo = step(BUS_IDS, d.ui.sendTo, Number(a)); return
    case 'all-pre': case 'all-post': {
      for (const id of SELECTABLE) {
        const i = sendIndex(d, id, d.ui.sendTo)
        const x = stripOf(d, id)
        if (i < 0 || !hasSends(x) || d.buses.fixed[pairOf(d, id, i)]) continue
        for (const k of sides(d, id, i)) x.sends.pre[k] = verb === 'all-pre'
      }
      return
    }
    // DELAY SCALE and DELAY TIME
    // from SELECTED CHANNEL VIEW: a window over the view itself
    case 'over': Object.assign(d.ui, { popup: '', sub: '', popupBay: a === 'l' ? 0 : 1 }); pressScreen(d, btn.split('|').slice(2).join('|'), shift); return
    case 'ask': d.ui.sub = a === 'time' ? `time|${b}` : a; d.ui.entry = ''; return
    case 'digit': d.ui.entry = a === 'CLEAR' ? '' : (d.ui.entry + a).slice(0, 8); return
    case 'time': {
      const id = d.ui.sub.split('|')[1]
      if (a === 'ok' || a === 'next') { const x = stripOf(d, id); const v = parseFloat(d.ui.entry); if (x && Number.isFinite(v)) x.delay.ms = Math.min(1000, Math.max(0, v / perMs(d))) }
      if (a === 'ok') { d.ui.sub = ''; return }
      const next = step(SELECTABLE, id, a === '-1' ? -1 : 1)
      select(d, next)
      d.ui.sub = `time|${next}`
      d.ui.entry = ''
      return
    }
    case 'group': d.ui.assign[a as 'dca' | 'mute'] = Math.min(a === 'dca' ? DCAS - 1 : MUTE_GROUPS, Number(b)); return
    case 'master': d.muteGroups[Number(a)] = !d.muteGroups[Number(a)]; d.override = {}; return
    case 'by-sel': d.ui.assign.bySel = !d.ui.assign.bySel; return
    case 'clear-group': for (const id of SELECTABLE) if (inGroup(d, id, a === 'dca')) flipGroup(d, id, a === 'dca')
      return
    case 'choose': d.ui.sub = btn; return
    case 'member': {
      const [, what, of, n] = d.ui.sub.split('|')
      if (what === 'key') { stripOf(d, of)!.dyn[Number(n)].keySrc = a; d.ui.sub = '' }
      else flipGroup(d, a, what === 'dca')
      return
    }
    case 'range': {
      const key = b as 'ch' | 'bus'
      if (a === 'revert') revert(d, key)
      else d.ui.copy[key] = [0, (key === 'ch' ? CHANNELS : MIXES + MATRICES) - 1]
      return
    }
    case 'execute': return execute(d)
    // the meter area: bay, kind of strip, number of its block of twelve
    case 'bridge': {
      if (b === 'cue') return clearCue(d, c === '0' ? 1 : 2)
      const bay = a === 'l' ? 0 : 1
      const [bank, layer] = LAYER_OF[b](Number(c))
      if (shift && (b === 'mix' || (b === 'mtx'))) {
        Object.assign(d.ui.bays[bay], { sendKind: b, sendBank: Number(c) })
        d.ui.sendTo = `${b} ${Number(c) * 12 + 1}`
      } else if (exists(d, bay, bank, layer)) setLayer(d, bay, bank, layer)
      return
    }
    case 'peak-hold': d.ui.peakHold = !d.ui.peakHold
  }
}

/** Any send that is heard: what the buttons of the MIX and MATRIX fields count. */
export const sendIsOn = (x: { sends: { on: boolean[]; level: number[] } }, i: number) => x.sends.on[i] && x.sends.level[i] > OFF_DB
