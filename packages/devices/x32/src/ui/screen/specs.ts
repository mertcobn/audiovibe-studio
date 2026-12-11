// What the X32's display pages show and what the six encoders under it do (UM p43-62): each page's tabs
// (PAGE ◀ ▶), the rows of its list (LAYER ▲ ▼), and per encoder a label, a value, a turn and a push.
// Pure: the front panel turns the physical encoders through it, the display draws the same boxes.

import type { Draft } from 'immer'
import { draftChannel } from '../../model/banks'
import { defaultParams, formatParam, FX_DEFS, FX_SEND_SLOTS, FX_TYPES, stepParam, type FxSlot } from '../../model/fx'
import { deleteScene, loadPreset, recallScene, saveScene, savePreset, sceneName, undoRecall } from '../../model/scenes'
import { BUSES, COLORS, EQ_TYPES, GAIN_MAX, GAIN_MIN, IN_SOURCES, LIBRARY_SLOTS, OFF_DB, OUT_SOURCES, RATIOS, SCENE_SLOTS, createStrip, stripId, stripIndex, type Bus, type Dyn, type Eq, type Master, type Page, type Strip, type X32State } from '../../model/state'
import { selection } from '../selection'

export interface Enc {
  label: string
  /** The value field. */
  text: string
  /** Position of the little dial, 0-1 (undefined: a push-only button). */
  t?: number
  /** Lit yellow tag under it. */
  on?: boolean
  /** One encoder turn of n detents. */
  turn?: (d: Draft<X32State>, n: number) => void
  push?: (d: Draft<X32State>) => void
  /** Whole-state actions (scenes, library) after a push. */
  act?: (s: X32State) => X32State
}

export const TABS: Record<Page, string[]> = {
  home: ['home', 'config', 'gate', 'dyn', 'eq', 'sends', 'main'],
  meters: ['channel', 'mix bus', 'aux/fx', 'in/out'],
  routing: ['home', 'out 1-16', 'aux out'],
  setup: ['global', 'config'],
  library: ['channel'],
  effects: ['home', 'edit'],
  mutegrp: ['home'],
  utility: ['home'],
  scenes: ['home'],
}

/** Rows of the page's list (0: none). */
export function rows(s: X32State): number {
  const { page, tab } = s.ui
  if (page === 'routing') return tab === 0 ? 40 : tab === 1 ? 16 : 6
  if (page === 'setup' && tab === 1) return BUSES
  if (page === 'library') return LIBRARY_SLOTS
  if (page === 'effects' && tab === 0) return 8
  if (page === 'scenes') return SCENE_SLOTS
  return 0
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const db = (v: number) => (v <= OFF_DB ? '-∞' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`)
const lvlT = (v: number) => (v <= OFF_DB ? 0 : clamp((v + 60) / 70, 0, 1))
/** Level detents: 0.5 dB, coarser down low; from −∞ the first detent lands on −60. */
const stepLevel = (v: number, n: number) => {
  if (v <= OFF_DB) return n > 0 ? -60 : OFF_DB
  const x = v + n * (v < -30 ? 2 : 0.5)
  return x < -60 ? OFF_DB : Math.min(10, x)
}
const cycle = <T>(list: readonly T[], v: T, n: number): T => list[(((list.indexOf(v) + n) % list.length) + list.length) % list.length]
const hz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(2)}k` : `${Math.round(f)}`)
const logT = (v: number, lo: number, hi: number) => Math.log(v / lo) / Math.log(hi / lo)
const logStep = (v: number, n: number, lo: number, hi: number) => clamp(v * Math.pow(hi / lo, n / 100), lo, hi)
export const panText = (p: number): string => (Math.abs(p) < 1 ? 'C' : p < 0 ? `L${Math.round(-p)}` : `R${Math.round(p)}`)
const blank: Enc = { label: '', text: '' }

type Proc = { eq: Eq; dyn: Dyn }
const selDraft = (d: Draft<X32State>) => draftChannel(d, d.ui.selected) as unknown as Draft<Strip & Bus & Master>
const selStrip = (d: Draft<X32State>): Draft<Strip> | null => {
  const k = stripIndex(d.ui.selected)
  return k >= 0 ? d.strips[k] : null
}

/** The name of a strip source / output source as the ROUTING page prints it. */
export function sourceName(v: string): string {
  if (v === 'OFF' || v === 'off') return 'OFF'
  if (/^IN\d+$/.test(v)) return `Local ${v.slice(2)}`
  if (/^AUXIN\d+$/.test(v)) return `Aux In ${v.slice(5)}`
  if (/^bus\d+$/.test(v)) return `MixBus ${v.slice(3).padStart(2, '0')}`
  if (/^mtx\d+$/.test(v)) return `Matrix ${v.slice(3)}`
  return { mainL: 'Main L', mainR: 'Main R', mainC: 'M/C', monL: 'Mon L', monR: 'Mon R' }[v] ?? v
}

// ---- HOME ----

function homeTab(s: X32State): Enc[] {
  const sel = selection(s)
  const c = sel.c as Strip & Bus & Master
  const strip = sel.kind === 'strip' ? sel.c : null
  const hasPan = sel.kind !== 'mainc' && sel.kind !== 'mtx'
  const hasIns = sel.kind === 'strip' || sel.kind === 'bus'
  return [
    strip
      ? { label: 'Gain', text: db(strip.gain), t: (strip.gain - GAIN_MIN) / (GAIN_MAX - GAIN_MIN), on: strip.phantom, turn: (d, n) => void (selStrip(d)!.gain = clamp(strip.gain + n * 0.5, GAIN_MIN, GAIN_MAX)), push: (d) => void (selStrip(d)!.phantom = !strip.phantom) }
      : blank,
    strip
      ? { label: 'Gate', text: strip.gate.threshold.toFixed(1), t: (strip.gate.threshold + 80) / 80, on: strip.gate.on, turn: (d, n) => void (selStrip(d)!.gate.threshold = clamp(strip.gate.threshold + n * 0.5, -80, 0)), push: (d) => void (selStrip(d)!.gate.on = !strip.gate.on) }
      : blank,
    hasIns
      ? { label: 'Insert', text: c.insert ? `FX${c.insert}` : 'OFF', t: c.insert ? (c.insert - 4) / 4 : 0, on: c.insert > 0, turn: (d, n) => void (selDraft(d).insert = cycle([0, 5, 6, 7, 8], c.insert, n)), push: (d) => void (selDraft(d).insert = c.insert ? 0 : 5) }
      : blank,
    { label: 'EQ', text: c.eq.on ? 'ON' : 'OFF', on: c.eq.on, push: (d) => void (selDraft(d).eq.on = !c.eq.on) },
    { label: 'Dynamics', text: c.dyn.threshold.toFixed(1), t: (c.dyn.threshold + 60) / 60, on: c.dyn.on, turn: (d, n) => void (selDraft(d).dyn.threshold = clamp(c.dyn.threshold + n * 0.5, -60, 0)), push: (d) => void (selDraft(d).dyn.on = !c.dyn.on) },
    hasPan
      ? { label: 'Pan', text: panText(c.pan), t: (c.pan + 100) / 200, on: 'lr' in c ? c.lr : true, turn: (d, n) => void (selDraft(d).pan = clamp(c.pan + n * 2, -100, 100)), push: sel.kind === 'main' ? undefined : (d) => void (selDraft(d).lr = !c.lr) }
      : blank,
  ]
}

function configTab(s: X32State): Enc[] {
  const sel = selection(s)
  const color: Enc = { label: 'Color', text: sel.c.color, t: COLORS.indexOf(sel.c.color) / (COLORS.length - 1), turn: (d, n) => void (selDraft(d).color = cycle(COLORS, sel.c.color, n)) }
  if (sel.kind !== 'strip') return [color, blank, blank, blank, blank, blank]
  const c = sel.c
  const fxRet = sel.k >= 40
  return [
    fxRet ? { label: 'Source', text: `FX ${((sel.k - 40) >> 1) + 1}` } : { label: 'Source', text: sourceName(c.source), t: IN_SOURCES.indexOf(c.source) / (IN_SOURCES.length - 1), turn: (d, n) => void (selStrip(d)!.source = cycle(IN_SOURCES, c.source, n)) },
    { label: 'Gain', text: db(c.gain), t: (c.gain - GAIN_MIN) / (GAIN_MAX - GAIN_MIN), turn: (d, n) => void (selStrip(d)!.gain = clamp(c.gain + n * 0.5, GAIN_MIN, GAIN_MAX)) },
    { label: '48V', text: c.phantom ? 'ON' : 'OFF', on: c.phantom, push: (d) => void (selStrip(d)!.phantom = !c.phantom) },
    { label: 'Phase', text: c.invert ? 'INV' : 'NORM', on: c.invert, push: (d) => void (selStrip(d)!.invert = !c.invert) },
    { label: 'Lo Cut', text: hz(c.lowCut.freq), t: logT(c.lowCut.freq, 20, 400), on: c.lowCut.on, turn: (d, n) => void (selStrip(d)!.lowCut.freq = Math.round(logStep(c.lowCut.freq, n, 20, 400))), push: (d) => void (selStrip(d)!.lowCut.on = !c.lowCut.on) },
    color,
  ]
}

function gateTab(s: X32State): Enc[] {
  const sel = selection(s)
  if (sel.kind !== 'strip') return [blank, blank, blank, blank, blank, blank]
  const g = sel.c.gate
  const ms = (label: 'attack' | 'hold' | 'release', lo: number, hi: number): Enc => ({
    label: label[0].toUpperCase() + label.slice(1), text: `${g[label] < 10 ? g[label].toFixed(1) : Math.round(g[label])} ms`, t: logT(Math.max(lo, g[label]), lo, hi),
    turn: (d, n) => void (selStrip(d)!.gate[label] = logStep(Math.max(lo, g[label]), n, lo, hi)),
  })
  return [
    { label: 'Thresh', text: g.threshold.toFixed(1), t: (g.threshold + 80) / 80, on: g.on, turn: (d, n) => void (selStrip(d)!.gate.threshold = clamp(g.threshold + n * 0.5, -80, 0)), push: (d) => void (selStrip(d)!.gate.on = !g.on) },
    { label: 'Range', text: `${g.range.toFixed(0)} dB`, t: (g.range - 3) / 57, turn: (d, n) => void (selStrip(d)!.gate.range = clamp(g.range + n, 3, 60)) },
    ms('attack', 0.1, 120),
    ms('hold', 0.02, 2000),
    ms('release', 5, 4000),
    { label: 'Mode', text: g.mode, turn: (d, n) => void (selStrip(d)!.gate.mode = cycle(['GATE', 'DUCK', 'EXP'] as const, g.mode, n)) },
  ]
}

function dynTab(s: X32State): Enc[] {
  const c = selection(s).c as Proc
  const y = c.dyn
  const dyn = (d: Draft<X32State>) => (selDraft(d) as unknown as Draft<Proc>).dyn
  return [
    { label: 'Thresh', text: y.threshold.toFixed(1), t: (y.threshold + 60) / 60, on: y.on, turn: (d, n) => void (dyn(d).threshold = clamp(y.threshold + n * 0.5, -60, 0)), push: (d) => void (dyn(d).on = !y.on) },
    { label: 'Ratio', text: `${RATIOS[y.ratio]}`, t: y.ratio / (RATIOS.length - 1), on: y.mode === 'EXP', turn: (d, n) => void (dyn(d).ratio = clamp(y.ratio + n, 0, RATIOS.length - 1)), push: (d) => void (dyn(d).mode = y.mode === 'COMP' ? 'EXP' : 'COMP') },
    { label: 'Knee', text: y.knee.toFixed(0), t: y.knee / 5, turn: (d, n) => void (dyn(d).knee = clamp(y.knee + n, 0, 5)) },
    { label: 'Attack', text: `${Math.round(y.attack)} ms`, t: y.attack / 120, turn: (d, n) => void (dyn(d).attack = clamp(y.attack + n, 0, 120)) },
    { label: 'Release', text: `${Math.round(y.release)} ms`, t: logT(y.release, 5, 4000), turn: (d, n) => void (dyn(d).release = logStep(y.release, n, 5, 4000)) },
    { label: 'Gain', text: `${y.makeup.toFixed(1)} dB`, t: y.makeup / 24, turn: (d, n) => void (dyn(d).makeup = clamp(y.makeup + n * 0.5, 0, 24)) },
  ]
}

function eqTab(s: X32State): Enc[] {
  const c = selection(s).c as Proc
  const k = Math.min(s.ui.eqBand, c.eq.bands.length - 1)
  const b = c.eq.bands[k]
  const band = (d: Draft<X32State>) => (selDraft(d) as unknown as Draft<Proc>).eq.bands[k]
  return [
    { label: 'Band', text: `${k + 1}`, t: k / (c.eq.bands.length - 1), turn: (d, n) => void (d.ui.eqBand = clamp(k + n, 0, c.eq.bands.length - 1)) },
    { label: 'Type', text: b.type, turn: (d, n) => void (band(d).type = cycle(EQ_TYPES, b.type, n)) },
    { label: 'Freq', text: hz(b.freq), t: logT(b.freq, 20, 20000), turn: (d, n) => void (band(d).freq = Math.round(logStep(b.freq, n * 0.5, 20, 20000))) },
    { label: 'Gain', text: `${b.gain > 0 ? '+' : ''}${b.gain.toFixed(1)}`, t: (b.gain + 15) / 30, turn: (d, n) => void (band(d).gain = clamp(b.gain + n * 0.25, -15, 15)) },
    { label: 'Q', text: b.q.toFixed(1), t: logT(b.q, 0.3, 10), turn: (d, n) => void (band(d).q = logStep(b.q, n, 0.3, 10)) },
    { label: 'EQ', text: c.eq.on ? 'ON' : 'OFF', on: c.eq.on, push: (d) => void ((selDraft(d) as unknown as Draft<Proc>).eq.on = !c.eq.on) },
  ]
}

function sendsTab(s: X32State): Enc[] {
  const sel = selection(s)
  const list = sel.kind === 'strip' ? sel.c.sends : sel.kind === 'bus' || sel.kind === 'main' ? sel.c.matrix : null
  if (!list) return [blank, blank, blank, blank, blank, blank]
  const strip = sel.kind === 'strip'
  const first = strip ? s.ui.sendBank * 4 : 0
  const send = (i: number): Enc => {
    const n0 = first + i
    const x = list[n0]
    if (!x) return blank
    const draft = (d: Draft<X32State>) => (strip ? selStrip(d)!.sends[n0] : selDraft(d).matrix[n0])
    return { label: strip ? `Bus ${n0 + 1}` : `Mtx ${n0 + 1}`, text: db(x.level), t: lvlT(x.level), on: x.on, turn: (d, n) => void (draft(d).level = stepLevel(x.level, n)), push: (d) => void (draft(d).on = !x.on) }
  }
  if (!strip) return [0, 1, 2, 3, 4, 5].map(send)
  const bus = s.buses[first]
  return [
    send(0), send(1), send(2), send(3),
    { label: 'Bank', text: `${first + 1}-${first + 4}`, t: s.ui.sendBank / 3, turn: (d, n) => void (d.ui.sendBank = clamp(s.ui.sendBank + n, 0, 3)) },
    { label: `Bus ${first + 1} Tap`, text: bus.tap.toUpperCase(), on: bus.tap === 'pre', push: (d) => void (d.buses[first].tap = bus.tap === 'pre' ? 'post' : 'pre') },
  ]
}

function mainTab(s: X32State): Enc[] {
  const sel = selection(s)
  const c = sel.c as Strip & Bus & Master
  const mono = sel.kind === 'strip' || sel.kind === 'bus'
  const pan = sel.kind !== 'mainc' && sel.kind !== 'mtx'
  return [
    pan ? { label: 'Pan', text: panText(c.pan), t: (c.pan + 100) / 200, turn: (d, n) => void (selDraft(d).pan = clamp(c.pan + n * 2, -100, 100)) } : blank,
    mono ? { label: 'LR', text: c.lr ? 'ON' : 'OFF', on: c.lr, push: (d) => void (selDraft(d).lr = !c.lr) } : blank,
    mono ? { label: 'Mono', text: db(c.monoLevel), t: lvlT(c.monoLevel), on: c.mono, turn: (d, n) => void (selDraft(d).monoLevel = stepLevel(c.monoLevel, n)), push: (d) => void (selDraft(d).mono = !c.mono) } : blank,
    { label: 'Fader', text: db(c.fader), t: lvlT(c.fader), turn: (d, n) => void (selDraft(d).fader = stepLevel(c.fader, n)) },
    { label: 'Mute', text: c.mute ? 'MUTED' : 'ON', on: c.mute, push: (d) => void (selDraft(d).mute = !c.mute) },
    blank,
  ]
}

// ---- the other pages ----

const rowEnc = (s: X32State, label = 'Select', name?: (r: number) => string): Enc => {
  const n = rows(s)
  return { label, text: name ? name(s.ui.row) : `${s.ui.row + 1}`, t: n > 1 ? s.ui.row / (n - 1) : 0, turn: (d, k) => void (d.ui.row = clamp(s.ui.row + k, 0, n - 1)) }
}

function routing(s: X32State): Enc[] {
  const r = s.ui.row
  if (s.ui.tab === 0) {
    const c = s.strips[r]
    return [
      rowEnc(s, 'Channel', (k) => stripId(k).toUpperCase()),
      { label: 'Source', text: sourceName(c.source), t: IN_SOURCES.indexOf(c.source) / (IN_SOURCES.length - 1), turn: (d, n) => void (d.strips[r].source = cycle(IN_SOURCES, c.source, n)) },
      blank, blank, blank,
      { label: 'Reset', text: 'all', push: (d) => d.strips.forEach((x, k) => void (x.source = createStrip(k).source)) },
    ]
  }
  const list = s.ui.tab === 1 ? 'out' : 'aux'
  const v = s.routing[list][r] ?? 'off'
  return [
    rowEnc(s, 'Output', (k) => (list === 'out' ? `Out ${k + 1}` : `Aux Out ${k + 1}`)),
    { label: 'Source', text: sourceName(v), t: OUT_SOURCES.indexOf(v as (typeof OUT_SOURCES)[number]) / (OUT_SOURCES.length - 1), turn: (d, n) => void (d.routing[list][r] = cycle(OUT_SOURCES, v as (typeof OUT_SOURCES)[number], n)) },
    blank, blank, blank, blank,
  ]
}

function setup(s: X32State): Enc[] {
  if (s.ui.tab === 1) {
    const b = s.buses[s.ui.row]
    return [rowEnc(s, 'Mix Bus', (k) => `MixBus ${String(k + 1).padStart(2, '0')}`), { label: 'Tap', text: b.tap.toUpperCase(), on: b.tap === 'pre', push: (d) => void (d.buses[s.ui.row].tap = b.tap === 'pre' ? 'post' : 'pre') }, blank, blank, blank, blank]
  }
  return [
    { label: 'Dim', text: `${s.setup.dim} dB`, t: (s.setup.dim + 40) / 40, turn: (d, n) => void (d.setup.dim = clamp(s.setup.dim + n, -40, 0)) },
    { label: 'Excl. Solo', text: s.setup.soloExclusive ? 'ON' : 'OFF', on: s.setup.soloExclusive, push: (d) => void (d.setup.soloExclusive = !s.setup.soloExclusive) },
    { label: 'Mon Mono', text: s.monitor.mono ? 'ON' : 'OFF', on: s.monitor.mono, push: (d) => void (d.monitor.mono = !s.monitor.mono) },
    { label: 'Monitor', text: db(s.monitor.level), t: lvlT(s.monitor.level), turn: (d, n) => void (d.monitor.level = stepLevel(s.monitor.level, n)) },
    { label: 'Phones', text: db(s.monitor.phones), t: lvlT(s.monitor.phones), turn: (d, n) => void (d.monitor.phones = stepLevel(s.monitor.phones, n)) },
    { label: 'Talk', text: db(s.talk.level), t: lvlT(s.talk.level), turn: (d, n) => void (d.talk.level = stepLevel(s.talk.level, n)) },
  ]
}

function library(s: X32State): Enc[] {
  const r = s.ui.row
  const id = s.ui.selected
  const strip = stripIndex(id) >= 0
  return [
    rowEnc(s, 'Preset', (k) => `${k + 1}: ${s.library[k]?.name ?? '—'}`),
    strip ? { label: 'Save', text: id.toUpperCase(), push: (d) => savePreset(d, r, id) } : blank,
    strip && s.library[r] ? { label: 'Load', text: id.toUpperCase(), act: (x) => loadPreset(x, r, id) } : blank,
    s.library[r] ? { label: 'Delete', text: '', push: (d) => void (d.library[r] = null) } : blank,
    blank, blank,
  ]
}

function effects(s: X32State): Enc[] {
  const k = s.ui.fxSlot
  const f: FxSlot = s.fx[k]
  if (s.ui.tab === 1) {
    return FX_DEFS[f.type].params.concat(Array(6).fill(null)).slice(0, 6).map((p, i): Enc => {
      if (!p) return blank
      const v = f.params[i]
      return { label: p.name, text: formatParam(p, v), t: p.log ? logT(v, p.min, p.max) : (v - p.min) / (p.max - p.min), turn: (d, n) => void (d.fx[k].params[i] = stepParam(p, v, n)) }
    })
  }
  return [
    { label: 'FX', text: `FX ${k + 1}`, t: k / 7, turn: (d, n) => void (d.ui.fxSlot = d.ui.row = clamp(k + n, 0, 7)) },
    { label: 'Type', text: FX_DEFS[f.type].name, turn: (d, n) => {
      const t = cycle(FX_TYPES, f.type, n)
      d.fx[k].type = t
      d.fx[k].params = defaultParams(t)
    } },
    k < FX_SEND_SLOTS ? { label: 'Source', text: `MixBus ${String(f.source + 1).padStart(2, '0')}`, t: f.source / 15, turn: (d, n) => void (d.fx[k].source = clamp(f.source + n, 0, 15)) } : { label: 'Insert', text: 'INS' },
    blank, blank,
    { label: 'Edit', text: '', push: (d) => void (d.ui.tab = 1) },
  ]
}

function mutegrp(s: X32State): Enc[] {
  return s.muteGroups.map((on, i): Enc => ({ label: `Mute ${i + 1}`, text: on ? 'MUTED' : '', on, push: (d) => void (d.muteGroups[i] = !on) }))
}

let clipboard: Strip | null = null

function utility(s: X32State): Enc[] {
  const k = stripIndex(s.ui.selected)
  if (k < 0) return [blank, blank, blank, blank, blank, blank]
  return [
    { label: 'Copy', text: s.ui.selected.toUpperCase(), push: () => void (clipboard = JSON.parse(JSON.stringify(s.strips[k]))) },
    clipboard ? { label: 'Paste', text: s.ui.selected.toUpperCase(), push: (d) => {
      const src = clipboard!
      const c = d.strips[k]
      d.strips[k] = { ...JSON.parse(JSON.stringify(src)), name: c.name, source: c.source, fader: c.fader, mute: c.mute, solo: c.solo }
    } } : blank,
    { label: 'Reset', text: s.ui.selected.toUpperCase(), push: (d) => {
      const c = d.strips[k]
      d.strips[k] = { ...createStrip(k), source: c.source }
    } },
    blank, blank, blank,
  ]
}

function scenes(s: X32State): Enc[] {
  const r = s.ui.scene
  const sc = s.scenes[r]
  return [
    { label: 'Scene', text: `${String(r).padStart(2, '0')}`, t: r / (SCENE_SLOTS - 1), turn: (d, n) => void (d.ui.scene = d.ui.row = clamp(r + n, 0, SCENE_SLOTS - 1)) },
    { label: 'Save', text: sc ? 'overwrite' : 'new', act: (x) => saveScene(x, r, sc?.name ?? sceneName(r)) },
    sc ? { label: 'Load', text: 'GO', act: (x) => recallScene(x, r) } : blank,
    sc ? { label: 'Delete', text: '', act: (x) => deleteScene(x, r) } : blank,
    { label: 'Undo', text: '', act: (x) => undoRecall(x) },
    blank,
  ]
}

/** The six encoders of the page on screen. */
export function encoders(s: X32State): Enc[] {
  const { page, tab } = s.ui
  switch (page) {
    case 'home':
      return [homeTab, configTab, gateTab, dynTab, eqTab, sendsTab, mainTab][tab]?.(s) ?? homeTab(s)
    case 'routing':
      return routing(s)
    case 'setup':
      return setup(s)
    case 'library':
      return library(s)
    case 'effects':
      return effects(s)
    case 'mutegrp':
      return mutegrp(s)
    case 'utility':
      return utility(s)
    case 'scenes':
      return scenes(s)
    default:
      return [blank, blank, blank, blank, blank, blank]
  }
}

/** A key of the eight beside the display, SCENES' VIEW or a channel strip VIEW. */
export function openPage(d: Draft<X32State>, page: Page, tab = 0): void {
  d.ui.page = page
  d.ui.tab = tab
  d.ui.row = page === 'effects' ? d.ui.fxSlot : page === 'scenes' ? d.ui.scene : 0
}

/** PAGE ◀ ▶. */
export function pageStep(d: Draft<X32State>, n: number): void {
  const tabs = TABS[d.ui.page].length
  d.ui.tab = clamp(d.ui.tab + n, 0, tabs - 1)
  d.ui.row = Math.min(d.ui.row, Math.max(0, rows(d as X32State) - 1))
}

/** LAYER ▲ ▼: the cursor row on list pages. */
export function rowStep(d: Draft<X32State>, n: number): void {
  const count = rows(d as X32State)
  if (!count) return
  d.ui.row = clamp(d.ui.row + n, 0, count - 1)
  if (d.ui.page === 'effects') d.ui.fxSlot = d.ui.row
  if (d.ui.page === 'scenes') d.ui.scene = d.ui.row
}

