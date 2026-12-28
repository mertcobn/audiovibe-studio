// What the X32's display pages show and what the six encoders under it do (UM p43-62): each page's tabs
// (PAGE ◀ ▶), the rows of its list (LAYER ▲ ▼), and per encoder a label, a value, a turn and a push.
// Pure: the front panel turns the physical encoders through it, the display draws the same boxes.

import { current, type Draft } from 'immer'
import { draftChannel } from '../../model/banks'
import { defaultParams, formatParam, FX_DEFS, FX_INSERT, FX_SEND_SLOTS, fxTypesOf, stepParam, type FxSlot } from '../../model/fx'
import { loadFxPreset, loadPreset, loadRoutePreset, recallScene, saveFxPreset, saveRoutePreset, saveScene, savePreset, recallSnippet, saveSnippet, sceneName, snippetName, undoRecall } from '../../model/scenes'
import { backspace, CHARSETS, insertChar, namedOf, PRESET_NAMES, scribbleTargets, targetName } from '../../model/names'
import { BUTTON_TARGETS, KNOB_TARGETS, assignKnobs, targetLabel } from '../../model/assign'
import { midiTargets } from '../../model/midi'
import { isMidiTarget, SCREEN_TABS } from '../../model/targets'
import { oscDestName } from '../../model/osc'
import { usbJump, usbPick, usbPlay, usbPlayPicked, usbRecord, usbStop, usbDownload, usbDelete, usbStore, clock } from '../../audio/usb'
import { KEY_SRCS, OUT_SOURCES, SEND_TAPS, SEND_TAP_NAMES, CARD_CONFIGS, CONFIG_PREFS, CUE_MIDI_TYPES, SHOW_CONTROLS, USER_IN_CATS, USER_OUT_CATS, LINK_PREFS, RTA_OPTIONS, RTA_SOURCES, CHAN_SAFE_IDS, COLORS, createStrip, createX32State, defaultName, isSelectable, EQ_TYPES, GATE_MODES, ICONS, KEY_TYPES, LIB_CH_SCOPE, LIB_ROUTE_SCOPE, MIDI_OPTIONS, MON_SOURCES, OSC_DESTS, OSC_TYPES, OUT_BLOCKS, OUT_TAPS, PARAM_SAFE, REMOTE_PROTOCOLS, TALK_DESTS, GAIN_MAX, GAIN_MIN, IN_SOURCES, LIBRARY_SLOTS, OFF_DB, RATIOS, SCENE_SLOTS, stripId, stripIndex, xlrBlocks, type Bus, type Dyn, type Eq, type Key, type Master, type Page, type Strip, type X32State } from '../../model/state'
import { selection } from '../selection'
import { headAmp } from '../../model/patch'
import { addCue, CUE_LEVELS, cueNumber, deleteCue, recallCue } from '../../model/cues'

export interface Enc {
  label: string
  /** The value field. */
  text: string
  /** Position of the little dial, 0-1 (undefined: a push-only button). */
  t?: number
  /** Lit yellow tag under it. */
  on?: boolean
  /** What a push does, printed in the tag (UM 7.1.2: "Link", "Lo Cut", "Insert"…). */
  pushLabel?: string
  /** One encoder turn of n detents. */
  turn?: (d: Draft<X32State>, n: number) => void
  push?: (d: Draft<X32State>) => void
  /** Whole-state actions (scenes, library) after a push. */
  act?: (s: X32State) => X32State
  /** Actions outside the state (the USB recorder) on a push or a turn. */
  run?: () => void
  spin?: (n: number) => void
}

/** Each page's tabs as the X32 (firmware 4.x) labels them (UM 7.2-7.13; FW 4.00 notes). */
export const TABS = SCREEN_TABS as unknown as Record<Page, string[]>

/** Tab numbers the code names. */
export const SETUP_TAB = { global: 0, config: 1, remote: 2, network: 3, scribble: 4, preamps: 5, card: 6 } as const

/** ROUTING › user (firmware 4). */
export const USER_TAB = 8

/** Pages whose tab has a second row of encoders (LAYER ▲▼; UM 7.1.3). */
export function layers(s: X32State): number {
  const { page, tab } = s.ui
  if (page === 'home' && (tab === 0 || tab === 2 || tab === 3 || tab === 5)) return selection(s).kind === 'strip' || tab === 0 || tab === 3 || tab === 5 ? 2 : 1
  if (page === 'setup' && tab === SETUP_TAB.preamps) return 2
  if (page === 'effects' && tab > 0) return Math.max(1, Math.ceil(FX_DEFS[s.fx[tab - 1].type].params.length / 6))
  return 1
}

/** Rows of the page's list (0: none). */
export function rows(s: X32State): number {
  const { page, tab } = s.ui
  if (page === 'routing') return tab === USER_TAB ? (pk(s, 0) ? 48 : 32) : [40, 16, 6, 16][tab] ?? 0
  if (page === 'setup' && tab === SETUP_TAB.config) return PREF_ROWS.length
  if (page === 'setup' && tab === SETUP_TAB.scribble) return SCRIBBLE.length
  if (page === 'setup' && tab === SETUP_TAB.preamps) return PREAMP_BLOCKS
  if (page === 'library') return LIBRARY_SLOTS
  if (page === 'monitor' && (tab === 1 || tab === 2)) return TALK_DESTS
  if (page === 'usb' && tab === 1) return USB_ACTIONS.length
  if (page === 'assign' && tab > 0) return 12
  if (page === 'effects' && tab === 0) return 8
  if (page === 'scenes' && ((tab === 0 && s.setup.showControl === 'Cues') || tab === 5)) return s.cues.length
  if (page === 'scenes' && tab <= 2) return SCENE_SLOTS
  if (page === 'utility') return SCENE_SLOTS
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
  if (/^UIN\d+$/.test(v)) return `User In ${v.slice(3)}`
  if (/^[ABC]\d+$/.test(v)) return `${{ A: 'AES50 A', B: 'AES50 B', C: 'Card' }[v[0]]} ${v.slice(1)}`
  if (/^OUT\d+$/.test(v)) return `Out ${v.slice(3)}`
  if (/^P16-\d+$/.test(v)) return `P16 ${v.slice(4)}`
  if (/^AUXOUT\d+$/.test(v)) return `Aux Out ${v.slice(6)}`
  if (v === 'TBINT' || v === 'TBEXT') return v === 'TBINT' ? 'TB Internal' : 'TB External'
  if (/^AUXIN\d+$/.test(v)) return `Aux In ${v.slice(5)}`
  if (v === 'USBL') return 'USB L'
  if (v === 'USBR') return 'USB R'
  if (/^bus\d+$/.test(v)) return `MixBus ${v.slice(3).padStart(2, '0')}`
  if (/^mtx\d+$/.test(v)) return `Matrix ${v.slice(3)}`
  if (/^ch\d+$/.test(v)) return `Ch ${v.slice(2).padStart(2, '0')}`
  if (/^aux\d+$/.test(v)) return `Aux ${v.slice(3)}`
  if (/^fx\d+$/.test(v)) return defaultName(v)
  return { mainL: 'Main L', mainR: 'Main R', mainC: 'M/C', monL: 'Mon L', monR: 'Mon R' }[v] ?? v
}

// ---- HOME (UM 7.2) ----

const pk = (s: X32State, i: number) => s.ui.picks[i] ?? 0
const setPick = (d: Draft<X32State>, i: number, v: number) => void (d.ui.picks[i] = v)
const onOff = (v: boolean) => (v ? 'ON' : 'OFF')
/** Every channel HOME can edit, in the order the 1st encoder (layer 2) steps through them. */
export const SELECTABLE: string[] = [
  ...Array.from({ length: 48 }, (_, k) => stripId(k)),
  ...Array.from({ length: 16 }, (_, i) => `bus${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `mtx${i + 1}`),
  'main', 'mainc',
]
const dynOf = (d: Draft<X32State>) => (selDraft(d) as unknown as Draft<Proc>).dyn
const insPos = (c: { insertPos?: 'pre' | 'post' }) => (c.insertPos === 'post' ? 'POST' : 'PRE')
const gain = (s: X32State, k: number): Enc => {
  // the knob turns the head amp of the input the channel plays
  const ha = headAmp(s, k)
  const v = s.strips[ha].gain
  return {
    label: 'Gain', text: db(v), t: (v - GAIN_MIN) / (GAIN_MAX - GAIN_MIN), on: s.strips[k].link, pushLabel: 'Link',
    turn: (d, n) => void (d.strips[ha].gain = clamp(v + n * 0.5, GAIN_MIN, GAIN_MAX)), push: (d) => void (d.strips[k].link = !s.strips[k].link),
  }
}
const insertPosEnc = (c: Strip | Bus): Enc => ({
  label: 'Ins Pos', text: insPos(c), on: c.insert > 0, pushLabel: 'Insert',
  turn: (d) => void (selDraft(d).insertPos = c.insertPos === 'post' ? 'pre' : 'post'),
  push: (d) => void (selDraft(d).insert = c.insert ? 0 : c.insertSlot),
})

function homeTab(s: X32State): Enc[] {
  const sel = selection(s)
  const c = sel.c as Strip & Bus & Master
  const strip = sel.kind === 'strip' ? sel.c : null
  const ha = sel.kind === 'strip' ? headAmp(s, sel.k) : 0
  const hasPan = sel.kind !== 'mainc' && sel.kind !== 'mtx'
  const hasIns = sel.kind === 'strip' || sel.kind === 'bus'
  if (s.ui.layer === 1) {
    const groups = sel.kind === 'strip' || sel.kind === 'bus'
    const dca = pk(s, 2)
    const mg = pk(s, 3)
    return [
      { label: 'Channel', text: s.ui.selected.toUpperCase(), t: SELECTABLE.indexOf(s.ui.selected) / (SELECTABLE.length - 1), on: strip ? s.strips[ha].phantom : undefined, pushLabel: strip ? '48V' : undefined,
        turn: (d, n) => void (d.ui.selected = cycle(SELECTABLE, s.ui.selected, n)), push: strip ? (d) => void (d.strips[ha].phantom = !s.strips[ha].phantom) : undefined },
      strip ? { label: 'Phase', text: strip.invert ? 'INV' : 'NORM', on: strip.invert, pushLabel: 'Phase', push: (d) => void (selStrip(d)!.invert = !strip.invert) } : blank,
      groups ? { label: 'DCA', text: `DCA ${dca + 1}`, t: dca / 7, on: c.dca[dca], pushLabel: 'Assign', turn: (d, n) => setPick(d, 2, clamp(dca + n, 0, 7)), push: (d) => void (selDraft(d).dca[dca] = !c.dca[dca]) } : blank,
      groups ? { label: 'Mute Grp', text: `Grp ${mg + 1}`, t: mg / 5, on: c.muteGroups[mg], pushLabel: 'Assign', turn: (d, n) => setPick(d, 3, clamp(mg + n, 0, 5)), push: (d) => void (selDraft(d).muteGroups[mg] = !c.muteGroups[mg]) } : blank,
      { label: 'Solo', text: onOff(c.solo), on: c.solo, pushLabel: 'Solo', push: (d) => void (selDraft(d).solo = !c.solo) },
      { label: 'Fader', text: db(c.fader), t: lvlT(c.fader), on: c.mute, pushLabel: 'Mute', turn: (d, n) => void (selDraft(d).fader = stepLevel(c.fader, n)), push: (d) => void (selDraft(d).mute = !c.mute) },
    ]
  }
  return [
    sel.kind === 'strip' ? gain(s, sel.k) : blank,
    strip
      ? { label: 'Gate', text: strip.gate.threshold.toFixed(1), t: (strip.gate.threshold + 80) / 80, on: strip.gate.on, pushLabel: 'Gate', turn: (d, n) => void (selStrip(d)!.gate.threshold = clamp(strip.gate.threshold + n * 0.5, -80, 0)), push: (d) => void (selStrip(d)!.gate.on = !strip.gate.on) }
      : blank,
    hasIns ? insertPosEnc(c) : blank,
    { label: 'Dyn Pos', text: c.dyn.pos === 'pre' ? 'PRE' : 'POST', on: c.eq.on, pushLabel: 'EQ', turn: (d) => void (dynOf(d).pos = c.dyn.pos === 'pre' ? 'post' : 'pre'), push: (d) => void (selDraft(d).eq.on = !c.eq.on) },
    { label: 'Dynamics', text: c.dyn.threshold.toFixed(1), t: (c.dyn.threshold + 60) / 60, on: c.dyn.on, pushLabel: 'Comp', turn: (d, n) => void (selDraft(d).dyn.threshold = clamp(c.dyn.threshold + n * 0.5, -60, 0)), push: (d) => void (selDraft(d).dyn.on = !c.dyn.on) },
    hasPan
      ? { label: 'Pan', text: panText(c.pan), t: (c.pan + 100) / 200, on: 'lr' in c ? c.lr : true, pushLabel: sel.kind === 'main' ? undefined : 'LR', turn: (d, n) => void (selDraft(d).pan = clamp(c.pan + n * 2, -100, 100)), push: sel.kind === 'main' ? undefined : (d) => void (selDraft(d).lr = !c.lr) }
      : blank,
  ]
}

function configTab(s: X32State): Enc[] {
  const sel = selection(s)
  const c = sel.c as Strip & Bus
  const hasIns = sel.kind === 'strip' || sel.kind === 'bus'
  const insert: Enc[] = hasIns
    ? [
        insertPosEnc(c),
        { label: 'Insert', text: `FX${c.insertSlot}`, t: (c.insertSlot - 1) / 7, on: c.insert > 0, pushLabel: 'Connect',
          turn: (d, n) => {
            const x = selDraft(d)
            x.insertSlot = clamp(c.insertSlot + n, 1, 8)
            if (x.insert) x.insert = x.insertSlot
          },
          push: (d) => void (selDraft(d).insert = c.insert ? 0 : c.insertSlot) },
      ]
    : [blank, blank]
  // buses link in pairs (UM 5.2); a linked pair's sends have a pan
  if (sel.kind !== 'strip') return [sel.kind === 'bus' ? { label: 'Link', text: onOff(c.link), on: c.link, pushLabel: 'Link', push: (d) => void (selDraft(d).link = !c.link) } : blank, blank, blank, blank, ...insert]
  const k = sel.c
  const fxRet = sel.k >= 40
  return [
    gain(s, sel.k),
    { label: 'Lo Cut', text: `${hz(k.lowCut.freq)} Hz`, t: logT(k.lowCut.freq, 20, 400), on: k.lowCut.on, pushLabel: 'Lo Cut', turn: (d, n) => void (selStrip(d)!.lowCut.freq = Math.round(logStep(k.lowCut.freq, n, 20, 400))), push: (d) => void (selStrip(d)!.lowCut.on = !k.lowCut.on) },
    fxRet ? { label: 'Source', text: `FX ${((sel.k - 40) >> 1) + 1}` } : sourceEnc(s, k),
    { label: 'Delay', text: `${k.delay.ms.toFixed(1)} ms`, t: logT(k.delay.ms, 0.3, 500), on: k.delay.on, pushLabel: 'Delay', turn: (d, n) => void (selStrip(d)!.delay.ms = Math.round(logStep(k.delay.ms, n, 0.3, 500) * 10) / 10), push: (d) => void (selStrip(d)!.delay.on = !k.delay.on) },
    ...insert,
  ]
}

/** HOME › config 3rd encoder (UM 7.2.2): turning highlights a source, a push connects it. */
function sourceEnc(s: X32State, k: Strip): Enc {
  const i = clamp(pk(s, 2), 0, IN_SOURCES.length - 1)
  const v = IN_SOURCES[i]
  return { label: 'Source', text: sourceName(v), t: i / (IN_SOURCES.length - 1), on: k.source === v, pushLabel: 'Connect', turn: (d, n) => setPick(d, 2, clamp(i + n, 0, IN_SOURCES.length - 1)), push: (d) => void (selStrip(d)!.source = v) }
}

/** Layer 2 of gate and dyn: the side chain (key filter, key solo, key source). */
function keyEncs(s: X32State, key: Key, draft: (d: Draft<X32State>) => Draft<Key>): Enc[] {
  const ki = clamp(pk(s, 5), 0, KEY_SRCS.length - 1)
  const src = KEY_SRCS[ki]
  return [
    { label: 'Filter', text: `${hz(key.freq)} Hz`, t: logT(key.freq, 20, 20000), on: key.on, pushLabel: 'Filter', turn: (d, n) => void (draft(d).freq = Math.round(logStep(key.freq, n * 0.5, 20, 20000))), push: (d) => void (draft(d).on = !key.on) },
    { label: 'Type', text: key.type, t: KEY_TYPES.indexOf(key.type) / (KEY_TYPES.length - 1), on: key.solo, pushLabel: 'Key Solo', turn: (d, n) => void (draft(d).type = cycle(KEY_TYPES, key.type, n)), push: (d) => void (draft(d).solo = !key.solo) },
    { label: 'Key Src', text: src === 'self' ? 'Self' : src.toUpperCase(), t: ki / (KEY_SRCS.length - 1), on: key.src === src, pushLabel: 'Assign', turn: (d, n) => setPick(d, 5, clamp(ki + n, 0, KEY_SRCS.length - 1)), push: (d) => void (draft(d).src = src) },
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
  const thresh: Enc = { label: 'Thresh', text: g.threshold.toFixed(1), t: (g.threshold + 80) / 80, on: g.on, pushLabel: 'Gate', turn: (d, n) => void (selStrip(d)!.gate.threshold = clamp(g.threshold + n * 0.5, -80, 0)), push: (d) => void (selStrip(d)!.gate.on = !g.on) }
  const mode: Enc = { label: 'Mode', text: g.mode, t: GATE_MODES.indexOf(g.mode) / (GATE_MODES.length - 1), turn: (d, n) => void (selStrip(d)!.gate.mode = cycle(GATE_MODES, g.mode, n)) }
  if (s.ui.layer === 1) return [thresh, mode, blank, ...keyEncs(s, g.key, (d) => selStrip(d)!.gate.key)]
  return [
    thresh,
    mode,
    ms('attack', 0.1, 120),
    ms('hold', 0.02, 2000),
    ms('release', 5, 4000),
    { label: 'Range', text: `${g.range.toFixed(0)} dB`, t: (g.range - 3) / 57, turn: (d, n) => void (selStrip(d)!.gate.range = clamp(g.range + n, 3, 60)) },
  ]
}

function dynTab(s: X32State): Enc[] {
  const c = selection(s).c as Proc
  const y = c.dyn
  const thresh: Enc = { label: 'Thresh', text: y.threshold.toFixed(1), t: (y.threshold + 60) / 60, on: y.on, pushLabel: 'Comp', turn: (d, n) => void (dynOf(d).threshold = clamp(y.threshold + n * 0.5, -60, 0)), push: (d) => void (dynOf(d).on = !y.on) }
  if (s.ui.layer === 1) {
    return [
      thresh,
      { label: 'Mix', text: `${Math.round(y.mix)} %`, t: y.mix / 100, turn: (d, n) => void (dynOf(d).mix = clamp(y.mix + n * 5, 0, 100)) },
      { label: 'Knee', text: y.knee.toFixed(0), t: y.knee / 5, on: y.pos === 'pre', pushLabel: y.pos === 'pre' ? 'Pre EQ' : 'Post EQ', turn: (d, n) => void (dynOf(d).knee = clamp(y.knee + n, 0, 5)), push: (d) => void (dynOf(d).pos = y.pos === 'pre' ? 'post' : 'pre') },
      ...keyEncs(s, y.key, (d) => dynOf(d).key),
    ]
  }
  return [
    thresh,
    { label: 'Ratio', text: `${RATIOS[y.ratio]}`, t: y.ratio / (RATIOS.length - 1), on: y.mode === 'EXP', pushLabel: y.mode, turn: (d, n) => void (dynOf(d).ratio = clamp(y.ratio + n, 0, RATIOS.length - 1)), push: (d) => void (dynOf(d).mode = y.mode === 'COMP' ? 'EXP' : 'COMP') },
    { label: 'Attack', text: `${Math.round(y.attack)} ms`, t: y.attack / 120, on: y.det === 'RMS', pushLabel: y.det, turn: (d, n) => void (dynOf(d).attack = clamp(y.attack + n, 0, 120)), push: (d) => void (dynOf(d).det = y.det === 'PEAK' ? 'RMS' : 'PEAK') },
    { label: 'Hold', text: `${y.hold < 10 ? y.hold.toFixed(1) : Math.round(y.hold)} ms`, t: logT(Math.max(0.02, y.hold), 0.02, 2000), on: y.env === 'LIN', pushLabel: y.env, turn: (d, n) => void (dynOf(d).hold = logStep(Math.max(0.02, y.hold), n, 0.02, 2000)), push: (d) => void (dynOf(d).env = y.env === 'LOG' ? 'LIN' : 'LOG') },
    { label: 'Release', text: `${Math.round(y.release)} ms`, t: logT(y.release, 5, 4000), on: y.auto, pushLabel: 'Auto', turn: (d, n) => void (dynOf(d).release = logStep(y.release, n, 5, 4000)), push: (d) => void (dynOf(d).auto = !y.auto) },
    { label: 'Gain', text: `${y.makeup.toFixed(1)} dB`, t: y.makeup / 24, turn: (d, n) => void (dynOf(d).makeup = clamp(y.makeup + n * 0.5, 0, 24)) },
  ]
}

function eqTab(s: X32State): Enc[] {
  const sel = selection(s)
  const c = sel.c as Proc
  const k = Math.min(s.ui.eqBand, c.eq.bands.length - 1)
  const b = c.eq.bands[k]
  const eq = (d: Draft<X32State>) => (selDraft(d) as unknown as Draft<Proc>).eq
  const band = (d: Draft<X32State>) => eq(d).bands[k]
  const strip = sel.kind === 'strip' ? sel.c : null
  const fresh = (strip ? createStrip(0).eq : createX32State().buses[0].eq).bands
  return [
    strip
      ? { label: 'Lo Cut', text: `${hz(strip.lowCut.freq)} Hz`, t: logT(strip.lowCut.freq, 20, 400), on: strip.lowCut.on, pushLabel: 'Lo Cut', turn: (d, n) => void (selStrip(d)!.lowCut.freq = Math.round(logStep(strip.lowCut.freq, n, 20, 400))), push: (d) => void (selStrip(d)!.lowCut.on = !strip.lowCut.on) }
      : blank,
    { label: 'Freq', text: hz(b.freq), t: logT(b.freq, 20, 20000), on: s.rta.options[4], pushLabel: 'Spectro', turn: (d, n) => void (band(d).freq = Math.round(logStep(b.freq, n * 0.5, 20, 20000))), push: (d) => void (d.rta.options[4] = !s.rta.options[4]) },
    { label: 'Gain', text: `${b.gain > 0 ? '+' : ''}${b.gain.toFixed(1)}`, t: (b.gain + 15) / 30, on: !s.rta.options[3], pushLabel: s.rta.options[3] ? 'RTA Pre' : 'RTA Post', turn: (d, n) => void (band(d).gain = clamp(b.gain + n * 0.25, -15, 15)), push: (d) => void (d.rta.options[3] = !s.rta.options[3]) },
    { label: 'Q', text: b.q.toFixed(1), t: logT(b.q, 0.3, 10), pushLabel: 'Reset', turn: (d, n) => void (band(d).q = logStep(b.q, n, 0.3, 10)), push: (d) => void (eq(d).bands[k] = { ...fresh[k] }) },
    { label: 'Type', text: b.type, t: EQ_TYPES.indexOf(b.type) / (EQ_TYPES.length - 1), pushLabel: 'Reset All', turn: (d, n) => void (band(d).type = cycle(EQ_TYPES, b.type, n)), push: (d) => void (eq(d).bands = fresh.map((x) => ({ ...x }))) },
    { label: 'Band', text: `${k + 1}`, t: k / (c.eq.bands.length - 1), on: c.eq.on, pushLabel: 'EQ', turn: (d, n) => void (d.ui.eqBand = clamp(k + n, 0, c.eq.bands.length - 1)), push: (d) => void (eq(d).on = !c.eq.on) },
  ]
}

function sendsTab(s: X32State): Enc[] {
  const sel = selection(s)
  const list = sel.kind === 'strip' ? sel.c.sends : sel.kind === 'bus' || sel.kind === 'main' ? sel.c.matrix : null
  if (!list) return [blank, blank, blank, blank, blank, blank]
  const strip = sel.kind === 'strip'
  const max = list.length - 4
  const first = Math.min(pk(s, 5), max)
  const send = (i: number): Enc => {
    const n0 = first + i
    const x = list[n0]
    if (!x) return blank
    const draft = (d: Draft<X32State>) => (strip ? selStrip(d)!.sends[n0] : selDraft(d).matrix[n0])
    // into a linked bus pair: the odd encoder is the pair's level, the even one its pan (UM 5.2)
    if (strip && s.buses[n0 & ~1].link) {
      const odd = n0 & ~1
      const y = list[odd]
      const to = (d: Draft<X32State>) => selStrip(d)!.sends[odd]
      const pan = y.pan ?? (sel.c as Strip).pan
      return n0 === odd
        ? { label: `Bus ${odd + 1}-${odd + 2}`, text: db(y.level), t: lvlT(y.level), on: y.on, pushLabel: 'On', turn: (d, n) => void (to(d).level = stepLevel(y.level, n)), push: (d) => void (to(d).on = !y.on) }
        : { label: `Pan ${odd + 1}-${odd + 2}`, text: panText(pan), t: (pan + 100) / 200, on: y.pan === undefined, pushLabel: 'Pan Follow', turn: (d, n) => void (to(d).pan = clamp(pan + n * 2, -100, 100)), push: (d) => void (y.pan === undefined ? (to(d).pan = pan) : delete to(d).pan) }
    }
    return { label: strip ? `Bus ${n0 + 1}` : `Mtx ${n0 + 1}`, text: db(x.level), t: lvlT(x.level), on: x.on, pushLabel: 'On', turn: (d, n) => void (draft(d).level = stepLevel(x.level, n)), push: (d) => void (draft(d).on = !x.on) }
  }
  const bank: Enc = {
    label: 'Sends', text: `${first + 1}-${first + 4}`, t: max > 0 ? first / max : 0, pushLabel: '+4',
    turn: (d, n) => setPick(d, 5, clamp(first + n * 2, 0, max)), push: (d) => setPick(d, 5, first + 4 > max ? 0 : first + 4),
  }
  if (strip && s.ui.layer === 1) {
    const tap = (i: number): Enc => {
      // a channel has one tap per bus pair (X32 /ch/xx/mix/01/type: odd buses only)
      const odd = (first + i) & ~1
      const own = (sel.c as Strip).sends[odd].tap ?? s.buses[odd].tap
      return { label: `Tap ${odd + 1}-${odd + 2}`, text: SEND_TAP_NAMES[own], t: SEND_TAPS.indexOf(own) / (SEND_TAPS.length - 1), turn: (d, n) => [odd, odd + 1].forEach((j) => void (selStrip(d)!.sends[j].tap = SEND_TAPS[clamp(SEND_TAPS.indexOf(own) + n, 0, SEND_TAPS.length - 1)])) }
    }
    return [tap(0), blank, tap(2), blank, blank, bank]
  }
  return [send(0), send(1), send(2), send(3), blank, bank]
}

function mainTab(s: X32State): Enc[] {
  const sel = selection(s)
  const c = sel.c as Strip & Bus & Master
  const mono = sel.kind === 'strip' || sel.kind === 'bus'
  const pan = sel.kind !== 'mainc' && sel.kind !== 'mtx'
  return [
    pan ? { label: 'Pan', text: panText(c.pan), t: (c.pan + 100) / 200, on: mono ? c.lr : undefined, pushLabel: mono ? 'LR' : undefined, turn: (d, n) => void (selDraft(d).pan = clamp(c.pan + n * 2, -100, 100)), push: mono ? (d) => void (selDraft(d).lr = !c.lr) : undefined } : blank,
    mono ? { label: 'M/C', text: db(c.monoLevel), t: lvlT(c.monoLevel), on: c.mono, pushLabel: 'Mono', turn: (d, n) => void (selDraft(d).monoLevel = stepLevel(c.monoLevel, n)), push: (d) => void (selDraft(d).mono = !c.mono) } : blank,
    blank,
    blank,
    { label: 'Solo', text: onOff(c.solo), on: c.solo, pushLabel: 'Solo', push: (d) => void (selDraft(d).solo = !c.solo) },
    { label: 'Fader', text: db(c.fader), t: lvlT(c.fader), on: c.mute, pushLabel: 'Mute', turn: (d, n) => void (selDraft(d).fader = stepLevel(c.fader, n)), push: (d) => void (selDraft(d).mute = !c.mute) },
  ]
}

// ---- the other pages ----

const rowEnc = (s: X32State, label = 'Select', name?: (r: number) => string): Enc => {
  const n = rows(s)
  return { label, text: name ? name(s.ui.row) : `${s.ui.row + 1}`, t: n > 1 ? s.ui.row / (n - 1) : 0, turn: (d, k) => void (d.ui.row = clamp(s.ui.row + k, 0, n - 1)) }
}

/** Output source categories (UM 7.4.2, 3rd encoder) and what each holds (4th encoder). */
export const OUT_CATS: [string, string[]][] = [
  ['Off', ['off']],
  ['Main', ['mainL', 'mainR', 'mainC']],
  ['MixBus', Array.from({ length: 16 }, (_, i) => `bus${i + 1}`)],
  ['Matrix', Array.from({ length: 6 }, (_, i) => `mtx${i + 1}`)],
  ['Direct Out', OUT_SOURCES.filter((v) => /^(ch|aux|fx)\d+$/.test(v))],
  ['Monitor', ['monL', 'monR']],
]
const catOf = (v: string) => Math.max(0, OUT_CATS.findIndex(([, l]) => l.includes(v)))

/** Category (pick 2) and source (pick 3) encoders that connect a source to `set` on a push. */
function sourcePicker(s: X32State, cur: string, set: (d: Draft<X32State>, v: string) => void, cats = OUT_CATS): Enc[] {
  const c = clamp(pk(s, 2), 0, cats.length - 1)
  const list = cats[c][1]
  const i = clamp(pk(s, 3), 0, list.length - 1)
  const v = list[i]
  return [
    { label: 'Category', text: cats[c][0], t: cats.length > 1 ? c / (cats.length - 1) : 0, turn: (d, n) => {
      const nc = clamp(c + n, 0, cats.length - 1)
      setPick(d, 2, nc)
      setPick(d, 3, Math.max(0, cats[nc][1].indexOf(cur)))
    } },
    { label: 'Source', text: sourceName(v), t: list.length > 1 ? i / (list.length - 1) : 0, on: v === cur, pushLabel: 'Connect', turn: (d, n) => setPick(d, 3, clamp(i + n, 0, list.length - 1)), push: (d) => set(d, v) },
  ]
}

/** The 8-channel inputs that feed channels 1-8 … 25-32 (UM 7.4.1; the site has no AES50 or card inputs). */
export const IN_BLOCKS = ['Local 1-8', 'Local 9-16', 'Local 17-24', 'Local 25-32', 'User 1-8', 'User 9-16', 'User 17-24', 'User 25-32'] as const
const blockSource = (v: string, j: number): string => {
  const i = IN_BLOCKS.indexOf(v as (typeof IN_BLOCKS)[number])
  return `${i < 4 ? 'IN' : 'UIN'}${(i % 4) * 8 + j + 1}`
}
/** The block feeding channels b*8+1…: a Local block when all eight follow it, else 'User def'. */
export function inBlock(s: X32State, b: number): string {
  return IN_BLOCKS.find((v) => s.strips.slice(b * 8, b * 8 + 8).every((c, j) => c.source === blockSource(v, j))) ?? 'User def'
}
const AUX_BLOCKS = ['Aux 1-4', 'Local 1-4'] as const
export const auxBlock = (s: X32State): string => (s.strips.slice(32, 36).every((c, j) => c.source === `AUXIN${j + 1}`) ? AUX_BLOCKS[0] : s.strips.slice(32, 36).every((c, j) => c.source === `IN${j + 1}`) ? AUX_BLOCKS[1] : 'User')

/** A block encoder: turning points at a choice, a push connects it. */
function blockEnc(s: X32State, i: number, label: string, choices: readonly string[], cur: string, set: (d: Draft<X32State>, v: string) => void): Enc {
  const p = clamp(pk(s, i), 0, choices.length - 1)
  return { label, text: choices[p], t: choices.length > 1 ? p / (choices.length - 1) : 0, on: choices[p] === cur, pushLabel: 'Connect', turn: (d, n) => setPick(d, i, clamp(p + n, 0, choices.length - 1)), push: (d) => set(d, choices[p]) }
}

function routing(s: X32State): Enc[] {
  const r = s.ui.row
  const tab = s.ui.tab
  if (tab === 0) {
    return [
      ...[0, 1, 2, 3].map((b) => blockEnc(s, b, `Inputs ${b * 8 + 1}-${b * 8 + 8}`, IN_BLOCKS, inBlock(s, b), (d, v) => {
        for (let j = 0; j < 8; j++) d.strips[b * 8 + j].source = blockSource(v, j)
      })),
      blockEnc(s, 4, 'Aux 1-4', AUX_BLOCKS, auxBlock(s), (d, v) => {
        for (let j = 0; j < 4; j++) d.strips[32 + j].source = v === AUX_BLOCKS[0] ? `AUXIN${j + 1}` : `IN${j + 1}`
      }),
      blank,
    ]
  }
  if (tab === 1 || tab === 2 || tab === 3) {
    const list = tab === 1 ? 'out' : tab === 2 ? 'aux' : 'p16'
    const taps = tab === 1 ? 'outTap' : tab === 2 ? 'auxTap' : 'p16Tap'
    const v = s.routing[list][r] ?? 'off'
    const tap = s.routing[taps][r] ?? 'Post Fader'
    const name = (k: number) => (tab === 1 ? `Out ${k + 1}` : tab === 2 ? `Aux Out ${k + 1}` : `P16 ${k + 1}`)
    const dl = s.routing.outDelay[r]
    return [
      { ...rowEnc(s, 'Output', name), turn: (d, k) => {
        const nr = clamp(r + k, 0, rows(s) - 1)
        d.ui.row = nr
        const nv = d.routing[list][nr] ?? 'off'
        setPick(d, 2, catOf(nv))
        setPick(d, 3, Math.max(0, OUT_CATS[catOf(nv)][1].indexOf(nv)))
      } },
      blank,
      ...sourcePicker(s, v, (d, x) => void (d.routing[list][r] = x)),
      { label: 'Tap', text: tap, t: OUT_TAPS.indexOf(tap as (typeof OUT_TAPS)[number]) / (OUT_TAPS.length - 1), turn: (d, n) => void (d.routing[taps][r] = cycle(OUT_TAPS, tap as (typeof OUT_TAPS)[number], n)) },
      tab === 1 && dl
        ? { label: 'Delay', text: `${dl.ms.toFixed(1)} ms`, t: logT(dl.ms, 0.3, 500), on: dl.on, pushLabel: 'Delay', turn: (d, n) => void (d.routing.outDelay[r].ms = Math.round(logStep(dl.ms, n, 0.3, 500) * 10) / 10), push: (d) => void (d.routing.outDelay[r].on = !dl.on) }
        : blank,
    ]
  }
  if (tab === 4) return [...[0, 1, 2, 3].map((b) => blockEnc(s, b, `Card ${b * 8 + 1}-${b * 8 + 8}`, OUT_BLOCKS, s.routing.card[b], (d, v) => void (d.routing.card[b] = v))), blank, blank]
  if (tab === 5 || tab === 6) {
    const k = tab === 5 ? 'aes50a' : 'aes50b'
    return [0, 1, 2, 3, 4, 5].map((b) => blockEnc(s, b, `${b * 8 + 1}-${b * 8 + 8}`, OUT_BLOCKS, s.routing[k][b], (d, v) => void (d.routing[k][b] = v)))
  }
  if (tab === USER_TAB) return userRouting(s)
  return [...[0, 1, 2, 3].map((b) => blockEnc(s, b, `Out ${b * 4 + 1}-${b * 4 + 4}`, xlrBlocks(b), s.routing.xlr[b], (d, v) => void (d.routing.xlr[b] = v))), blank, blank]
}

/** ROUTING › user: 32 User In slots or 48 User Out slots, each with its own source. */
function userRouting(s: X32State): Enc[] {
  const out = pk(s, 0) === 1
  const key = out ? 'userOut' : 'userIn'
  const cats = out ? USER_OUT_CATS : USER_IN_CATS
  const r = clamp(s.ui.row, 0, s.routing[key].length - 1)
  const go = (d: Draft<X32State>, dir: number, row: number) => {
    d.ui.picks[0] = dir
    d.ui.row = row
    initPicks(d)
  }
  return [
    { label: 'Direction', text: out ? 'Outputs' : 'Inputs', t: out ? 1 : 0, pushLabel: out ? 'Out' : 'In', turn: (d, n) => go(d, n > 0 ? 1 : 0, 0), push: (d) => go(d, out ? 0 : 1, 0) },
    { ...rowEnc(s, out ? 'User Out' : 'User In'), turn: (d, n) => go(d, out ? 1 : 0, clamp(r + n, 0, s.routing[key].length - 1)) },
    ...sourcePicker(s, s.routing[key][r], (d, v) => void (d.routing[key][r] = v), cats),
    blank,
    blank,
  ]
}

export const SYSTEM = ['Shutdown', 'Reboot', 'Update', 'Lock Console'] as const
export const INIT_ITEMS = ['Console', 'Show Data', 'Libraries'] as const
export const NET_FIELDS = ['IP Address', 'Subnet Mask', 'Gateway'] as const
const NET_KEYS = ['ip', 'mask', 'gw'] as const

/** SETUP › config, 1st encoder: the check boxes, then the three choices of Show Control. */
export const PREF_ROWS: string[] = [...CONFIG_PREFS, ...SHOW_CONTROLS.map((c) => `Show Control: ${c}`)]
export const prefOn = (s: X32State, r: number): boolean => (r < CONFIG_PREFS.length ? s.setup.prefs[r] : s.setup.showControl === SHOW_CONTROLS[r - CONFIG_PREFS.length])

function setup(s: X32State): Enc[] {
  const tab = s.ui.tab
  if (tab === SETUP_TAB.scribble) return scribble(s)
  if (tab === SETUP_TAB.preamps) return preamps(s)
  if (tab === SETUP_TAB.config) {
    // UM 7.5.2: preferences (1st), link and pan preferences (4th), bus pre-configuration (5th)
    const r = clamp(s.ui.row, 0, PREF_ROWS.length - 1)
    const show = r < CONFIG_PREFS.length ? null : SHOW_CONTROLS[r - CONFIG_PREFS.length]
    const lk = clamp(pk(s, 3), 0, LINK_PREFS.length - 1)
    const scheme = clamp(pk(s, 4), 0, 1)
    return [
      { label: 'Preferences', text: PREF_ROWS[r], t: r / (PREF_ROWS.length - 1), on: prefOn(s, r), pushLabel: show ? 'Select' : onOff(prefOn(s, r)), turn: (d, n) => void (d.ui.row = clamp(r + n, 0, PREF_ROWS.length - 1)), push: (d) => void (show ? (d.setup.showControl = show) : (d.setup.prefs[r] = !s.setup.prefs[r])) },
      blank,
      blank,
      { label: 'Link', text: LINK_PREFS[lk], t: lk / (LINK_PREFS.length - 1), on: s.setup.linkPrefs[lk], pushLabel: onOff(s.setup.linkPrefs[lk]), turn: (d, n) => setPick(d, 3, clamp(lk + n, 0, LINK_PREFS.length - 1)), push: (d) => void (d.setup.linkPrefs[lk] = !s.setup.linkPrefs[lk]) },
      { label: 'Bus Config', text: ['All Post', 'All Pre'][scheme], t: scheme, pushLabel: 'Set', turn: (d, n) => setPick(d, 4, clamp(scheme + n, 0, 1)), push: (d) => {
        d.buses.forEach((x) => void (x.tap = scheme ? 'pre' : 'post'))
        // every channel's own tap goes back to its bus
        d.strips.forEach((c) => c.sends.forEach((x) => void delete x.tap))
      } },
      blank,
    ]
  }
  if (tab === SETUP_TAB.remote) {
    const r = s.setup.remote
    const pr = clamp(pk(s, 1), 0, REMOTE_PROTOCOLS.length - 1)
    const m = clamp(pk(s, 5), 0, MIDI_OPTIONS.length - 1)
    return [
      { label: 'Remote', text: onOff(r.on), on: r.on, pushLabel: 'Enable', push: (d) => void (d.setup.remote.on = !r.on) },
      { label: 'Protocol', text: REMOTE_PROTOCOLS[pr], t: pr / (REMOTE_PROTOCOLS.length - 1), on: r.protocol === REMOTE_PROTOCOLS[pr], pushLabel: 'Set', turn: (d, n) => setPick(d, 1, clamp(pr + n, 0, REMOTE_PROTOCOLS.length - 1)), push: (d) => void (d.setup.remote.protocol = REMOTE_PROTOCOLS[pr]) },
      blank,
      blank,
      { label: 'Port', text: r.port, pushLabel: 'Set', push: (d) => void (d.setup.remote.port = r.port === 'MIDI' ? 'Card' : 'MIDI') },
      { label: 'MIDI', text: MIDI_OPTIONS[m], t: m / (MIDI_OPTIONS.length - 1), on: r.midi[m], pushLabel: onOff(r.midi[m]), turn: (d, n) => setPick(d, 5, clamp(m + n, 0, MIDI_OPTIONS.length - 1)), push: (d) => void (d.setup.remote.midi[m] = !r.midi[m]) },
    ]
  }
  if (tab === SETUP_TAB.network) {
    const f = clamp(pk(s, 0), 0, 2)
    const key = NET_KEYS[f]
    const field = s.setup.net[key]
    return [
      { label: 'Field', text: NET_FIELDS[f], t: f / 2, turn: (d, n) => setPick(d, 0, clamp(f + n, 0, 2)) },
      ...[0, 1, 2, 3].map((i): Enc => ({ label: `${i + 1}`, text: `${field[i]}`, t: field[i] / 255, turn: (d, n) => void (d.setup.net[key][i] = clamp(field[i] + n, 0, 255)) })),
      blank,
    ]
  }
  if (tab === SETUP_TAB.card) {
    const c = s.setup.card
    const cf = clamp(pk(s, 1), 0, CARD_CONFIGS.length - 1)
    return [
      { label: 'Port', text: c.port, pushLabel: 'Set', push: (d) => void (d.setup.card.port = c.port === 'USB' ? 'FireWire' : 'USB') },
      { label: 'Config', text: CARD_CONFIGS[cf], t: cf / (CARD_CONFIGS.length - 1), on: c.config === CARD_CONFIGS[cf], pushLabel: 'Set', turn: (d, n) => setPick(d, 1, clamp(cf + n, 0, CARD_CONFIGS.length - 1)), push: (d) => void (d.setup.card.config = CARD_CONFIGS[cf]) },
      blank, blank, blank, blank,
    ]
  }
  // global (UM 7.5.1)
  const sys = clamp(pk(s, 0), 0, SYSTEM.length - 1)
  const rate = clamp(pk(s, 1), 0, 1)
  const init = clamp(pk(s, 3), 0, INIT_ITEMS.length - 1)
  const led = pk(s, 5) === 1
  const bright = led ? s.setup.led : s.setup.lcd
  return [
    { label: 'System', text: SYSTEM[sys], t: sys / (SYSTEM.length - 1), pushLabel: 'Select', turn: (d, n) => setPick(d, 0, clamp(sys + n, 0, SYSTEM.length - 1)), push: (d) => void (d.ui.confirm = `sys:${sys}`) },
    { label: 'Rate', text: ['48K', '44.1K'][rate], t: rate, on: s.setup.rate === ['48K', '44.1K'][rate], pushLabel: 'Set', turn: (d, n) => setPick(d, 1, clamp(rate + n, 0, 1)), push: (d) => void (d.setup.rate = rate ? '44.1K' : '48K') },
    blank,
    { label: 'Initialize', text: INIT_ITEMS[init], t: init / (INIT_ITEMS.length - 1), pushLabel: 'Init', turn: (d, n) => setPick(d, 3, clamp(init + n, 0, INIT_ITEMS.length - 1)), push: (d) => void (d.ui.confirm = `init:${init}`) },
    timeEnc(s),
    { label: led ? 'LED' : 'LCD', text: `${Math.round(bright)} %`, t: bright / 100, pushLabel: led ? 'LCD' : 'LED', turn: (d, n) => void (led ? (d.setup.led = clamp(bright + n * 5, 0, 100)) : (d.setup.lcd = clamp(bright + n * 5, 10, 100))), push: (d) => setPick(d, 5, led ? 0 : 1) },
  ]
}

/** SETUP › global 5th encoder (UM 7.5.1): a push picks the figure, a turn changes it (the clock runs off the computer's). */
export const TIME_FIELDS = [['Hour', 3600_000], ['Minute', 60_000], ['Day', 86400_000], ['Month', 30 * 86400_000], ['Year', 365 * 86400_000]] as const
function timeEnc(s: X32State): Enc {
  const f = clamp(pk(s, 4), 0, TIME_FIELDS.length - 1)
  const [name, ms] = TIME_FIELDS[f]
  const now = new Date(Date.now() + s.setup.clockOffset)
  const text = f < 2 ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` : `${now.getDate()}.${now.getMonth() + 1}.${now.getFullYear()}`
  return { label: 'Time', text, pushLabel: name, turn: (d, n) => void (d.setup.clockOffset = s.setup.clockOffset + n * ms), push: (d) => setPick(d, 4, (f + 1) % TIME_FIELDS.length) }
}

/** SETUP › scribble strip targets (UM 7.5.5). */
export const SCRIBBLE = scribbleTargets()
/** SETUP › preamps (UM 7.5.6): blocks of eight local inputs; LAYER picks the top or bottom four. */
export const PREAMP_BLOCKS = 4
export const preampBlock = (b: number): number[] => Array.from({ length: 8 }, (_, i) => b * 8 + i)
export const PREAMP_OPTIONS = ['Lock Stagebox', 'HA Gain Split', 'HA Remote'] as const
const PREAMP_KEYS = ['lock', 'split', 'remote'] as const

/** The name pop-up's encoders (UM 7.5.5): cursor / backspace, character / insert, keyboard / done. */
function nameEncs(ne: NonNullable<X32State['ui']['nameEdit']>, title: string, name: string, of: (d: Draft<X32State>) => { name: string }): Enc[] {
  const set = CHARSETS[ne.set]
  const ch = set[ne.pick % set.length]
  const put = (d: Draft<X32State>, r: { name: string; cursor: number }) => {
    of(d).name = r.name
    d.ui.nameEdit!.cursor = r.cursor
  }
  return [
    { label: 'Edit', text: title },
    blank,
    blank,
    { label: 'Cursor', text: `${ne.cursor}`, t: ne.cursor / 12, turn: (d, n) => void (d.ui.nameEdit!.cursor = clamp(ne.cursor + n, 0, name.length)), push: (d) => put(d, backspace(name, ne.cursor)) },
    { label: 'Char', text: ch === ' ' ? 'space' : ch, t: (ne.pick % set.length) / (set.length - 1), turn: (d, n) => void (d.ui.nameEdit!.pick = (((ne.pick + n) % set.length) + set.length) % set.length), push: (d) => put(d, insertChar(name, ne.cursor, ch)) },
    { label: 'Keys', text: ['ABC', 'abc', '123'][ne.set], on: true, turn: (d, n) => {
      d.ui.nameEdit!.set = clamp(ne.set + n, 0, 2)
      d.ui.nameEdit!.pick = 1
    }, push: (d) => void (d.ui.nameEdit = null) },
  ]
}

/** What the open name pop-up names: a scribble strip or a cue. */
export function nameTarget(s: X32State): { title: string; of: { name: string } } | null {
  if (!s.ui.nameEdit) return null
  if (s.ui.page === 'scenes') {
    const c = s.cues[s.ui.cue]
    return s.ui.tab === 0 && c ? { title: `Cue ${cueNumber(c.num)}`, of: c } : null
  }
  const id = SCRIBBLE[s.ui.row] ?? 'ch1'
  const of = s.ui.page === 'setup' && s.ui.tab === SETUP_TAB.scribble ? namedOf(s, id) : null
  return of ? { title: id.toUpperCase(), of } : null
}

function scribble(s: X32State): Enc[] {
  const id = SCRIBBLE[s.ui.row] ?? 'ch1'
  const t = namedOf(s, id)
  const ne = s.ui.nameEdit
  const draftT = (d: Draft<X32State>) => namedOf(d as X32State, id)!
  if (ne && t) {
    return nameEncs(ne, id.toUpperCase(), t.name || '', draftT)
  }
  const preset = PRESET_NAMES[s.ui.namePreset % PRESET_NAMES.length]
  return [
    rowEnc(s, 'Channel', (k) => `${SCRIBBLE[k].toUpperCase()}`),
    t ? { label: 'Color', text: t.color, t: COLORS.indexOf(t.color) / (COLORS.length - 1), turn: (d, n) => void (draftT(d).color = cycle(COLORS, t.color, n)) } : blank,
    { label: 'Icon', text: `${s.setup.icons[id] ?? 1}`, t: ((s.setup.icons[id] ?? 1) - 1) / (ICONS - 1), turn: (d, n) => void (d.setup.icons[id] = clamp((s.setup.icons[id] ?? 1) + n, 1, ICONS)) },
    { label: 'Preset', text: preset, t: s.ui.namePreset / (PRESET_NAMES.length - 1), pushLabel: 'Set', turn: (d, n) => void (d.ui.namePreset = clamp(s.ui.namePreset + n, 0, PRESET_NAMES.length - 1)), push: (d) => void (draftT(d).name = preset) },
    { label: 'Name', text: targetName(s, id), pushLabel: 'Edit', push: (d) => {
      const x = draftT(d)
      if (!x.name) x.name = targetName(d as X32State, id)
      d.ui.nameEdit = { cursor: x.name.length, set: 0, pick: 1 }
    } },
    blank,
  ]
}

function preamps(s: X32State): Enc[] {
  const ks = preampBlock(s.ui.row).slice(s.ui.layer * 4, s.ui.layer * 4 + 4)
  const gainOf = (k: number): Enc => {
    const c = s.strips[k]
    return { label: stripId(k).toUpperCase(), text: db(c.gain), t: (c.gain - GAIN_MIN) / (GAIN_MAX - GAIN_MIN), on: c.phantom, pushLabel: '48V', turn: (d, n) => void (d.strips[k].gain = clamp(c.gain + n * 0.5, GAIN_MIN, GAIN_MAX)), push: (d) => void (d.strips[k].phantom = !c.phantom) }
  }
  const o = pk(s, 5) % PREAMP_OPTIONS.length
  const key = PREAMP_KEYS[o]
  return [
    rowEnc(s, 'Block', (b) => `Local ${b * 8 + 1}-${b * 8 + 8}`),
    ...ks.map(gainOf),
    { label: 'Options', text: PREAMP_OPTIONS[o], t: o / (PREAMP_OPTIONS.length - 1), on: s.setup.preamp[key], pushLabel: 'Check', turn: (d, n) => setPick(d, 5, clamp(o + n, 0, PREAMP_OPTIONS.length - 1)), push: (d) => void (d.setup.preamp[key] = !s.setup.preamp[key]) },
  ]
}

// ---- MONITOR (UM 7.10) ----

export const talkDestName = (i: number): string => (i < 16 ? `MixBus ${String(i + 1).padStart(2, '0')}` : i === 16 ? 'LR' : 'M/C')
/** The solo options the monitor tab's 2nd encoder steps through (UM 7.10.1). */
export const SOLO_OPTIONS = [
  ['Exclusive', 'soloExclusive'], ['Solo>Sel', 'soloFollowsSel'], ['Sel>Solo', 'selFollowsSolo'], ['Ch AFL', 'soloAfl'],
  ['Bus AFL', 'busAfl'], ['DCA AFL', 'dcaAfl'], ['Master Fdr', 'masterFader'],
] as const

function monitor(s: X32State): Enc[] {
  const tab = s.ui.tab
  if (tab === 1 || tab === 2) {
    const key = tab === 1 ? 'a' : 'b'
    const ext = tab === 1 ? 'extA' : 'extB'
    const dest = tab === 1 ? 'destA' : 'destB'
    const r = s.ui.row
    return [
      { label: `Talk ${key.toUpperCase()}`, text: onOff(s.talk[key]), on: s.talk[key], pushLabel: 'Talk', push: (d) => void (d.talk[key] = !s.talk[key]) },
      { label: 'Source', text: s.talk[ext] ? 'External' : 'Internal', on: s.talk[ext], pushLabel: 'Ext', push: (d) => void (d.talk[ext] = !s.talk[ext]) },
      { label: 'Level', text: db(s.talk.level), t: lvlT(s.talk.level), on: s.talk.autoDim, pushLabel: 'Auto Dim', turn: (d, n) => void (d.talk.level = stepLevel(s.talk.level, n)), push: (d) => void (d.talk.autoDim = !s.talk.autoDim) },
      { label: 'Destination', text: talkDestName(r), t: r / (TALK_DESTS - 1), on: s.talk[dest][r], pushLabel: 'On', turn: (d, n) => void (d.ui.row = clamp(r + n, 0, TALK_DESTS - 1)), push: (d) => void (d.talk[dest][r] = !s.talk[dest][r]) },
      { label: 'Latch', text: onOff(s.talk.latch), on: s.talk.latch, pushLabel: 'Latch', push: (d) => void (d.talk.latch = !s.talk.latch) },
      { label: 'Lamp', text: `${s.setup.lamp.level} %`, t: s.setup.lamp.level / 100, on: s.setup.lamp.on, pushLabel: 'Lamp', turn: (d, n) => void (d.setup.lamp.level = clamp(s.setup.lamp.level + n * 5, 0, 100)), push: (d) => void (d.setup.lamp.on = !s.setup.lamp.on) },
    ]
  }
  if (tab === 3) {
    const o = s.osc
    const tyK = clamp(pk(s, 3), 0, OSC_TYPES.length - 1)
    const ty = OSC_TYPES[tyK]
    const destK = clamp(pk(s, 5), 0, OSC_DESTS.length - 1)
    const dest = OSC_DESTS[destK]
    const f = (k: 'f1' | 'f2'): Enc => ({ label: k === 'f1' ? 'Freq 1' : 'Freq 2', text: `${hz(o[k])} Hz`, t: logT(o[k], 20, 20000), on: k === 'f2' ? o.alt : undefined, pushLabel: k === 'f2' ? 'Select' : undefined, turn: (d, n) => void (d.osc[k] = Math.round(logStep(o[k], n * 0.5, 20, 20000))), push: k === 'f2' ? (d) => void (d.osc.alt = !o.alt) : undefined })
    return [
      { label: 'Level', text: db(o.level), t: lvlT(o.level), on: o.on, pushLabel: 'On', turn: (d, n) => void (d.osc.level = Math.min(0, stepLevel(o.level, n))), push: (d) => void (d.osc.on = !o.on) },
      f('f1'),
      f('f2'),
      { label: 'Type', text: ty, on: o.type === ty, pushLabel: 'Select', turn: (d, n) => setPick(d, 3, clamp(tyK + n, 0, OSC_TYPES.length - 1)), push: (d) => void (d.osc.type = ty) },
      blank,
      { label: 'Destination', text: oscDestName(dest), t: destK / (OSC_DESTS.length - 1), on: o.dest === dest, pushLabel: 'Assign', turn: (d, n) => setPick(d, 5, clamp(destK + n, 0, OSC_DESTS.length - 1)), push: (d) => void (d.osc.dest = dest) },
    ]
  }
  const so = clamp(pk(s, 1), 0, SOLO_OPTIONS.length - 1)
  const [soLabel, soKey] = SOLO_OPTIONS[so]
  const src = clamp(pk(s, 5), 0, MON_SOURCES.length - 1)
  const m = s.monitor
  return [
    { label: 'Monitor', text: db(m.level), t: lvlT(m.level), turn: (d, n) => void (d.monitor.level = stepLevel(m.level, n)) },
    { label: 'Solo', text: soLabel, t: so / (SOLO_OPTIONS.length - 1), on: s.setup[soKey], pushLabel: onOff(s.setup[soKey]), turn: (d, n) => setPick(d, 1, clamp(so + n, 0, SOLO_OPTIONS.length - 1)), push: (d) => void (d.setup[soKey] = !s.setup[soKey]) },
    { label: 'Delay', text: `${m.delay.ms.toFixed(1)} ms`, t: logT(m.delay.ms, 0.3, 500), on: m.delay.on, pushLabel: 'Delay', turn: (d, n) => void (d.monitor.delay.ms = Math.round(logStep(m.delay.ms, n, 0.3, 500) * 10) / 10), push: (d) => void (d.monitor.delay.on = !m.delay.on) },
    { label: 'Dim', text: `${s.setup.dim} dB`, t: (s.setup.dim + 40) / 40, on: m.dim, pushLabel: 'Dim', turn: (d, n) => void (d.setup.dim = clamp(s.setup.dim + n, -40, 0)), push: (d) => void (d.monitor.dim = !m.dim) },
    { label: 'Trim', text: `${m.trim > 0 ? '+' : ''}${m.trim.toFixed(1)} dB`, t: (m.trim + 20) / 40, on: m.mono, pushLabel: 'Mono', turn: (d, n) => void (d.monitor.trim = clamp(m.trim + n * 0.5, -20, 20)), push: (d) => void (d.monitor.mono = !m.mono) },
    { label: 'Source', text: MON_SOURCES[src], t: src / (MON_SOURCES.length - 1), on: m.source === MON_SOURCES[src], pushLabel: 'Select', turn: (d, n) => setPick(d, 5, clamp(src + n, 0, MON_SOURCES.length - 1)), push: (d) => void (d.monitor.source = MON_SOURCES[src]) },
  ]
}

// ---- USB recorder (UM 7.11) ----

/** The browser's file actions (the site's stand-in for a USB stick's folder). */
export const USB_ACTIONS = ['Add file', 'Download', 'Delete'] as const
/** The page's "add a file from the computer" (Front opens a file picker). */
let addFile: () => void = () => {}
export function onUsbAddFile(fn: () => void): void {
  addFile = fn
}

function usb(s: X32State): Enc[] {
  const u = usbStore.getState()
  if (s.ui.tab === 1) {
    const a = USB_ACTIONS[s.ui.row] ?? USB_ACTIONS[0]
    const side = pk(s, 1) ? 1 : 0
    const cur = s.usb.src[side]
    const tap = s.usb.tap[side]
    return [
      { label: 'Folder', text: a, turn: (d, n) => void (d.ui.row = clamp(s.ui.row + n, 0, USB_ACTIONS.length - 1)), pushLabel: 'Select', run: () => void (a === 'Add file' ? addFile() : a === 'Download' ? usbDownload() : usbDelete()) },
      { label: `Trim ${side ? 'R' : 'L'}`, text: `${s.usb.trim > 0 ? '+' : ''}${s.usb.trim.toFixed(1)}`, t: (s.usb.trim + 18) / 36, pushLabel: side ? 'L' : 'R', turn: (d, n) => void (d.usb.trim = clamp(s.usb.trim + n * 0.5, -18, 18)), push: (d) => {
        const ns = side ? 0 : 1
        setPick(d, 1, ns)
        const v = d.usb.src[ns]
        setPick(d, 2, catOf(v) - 1)
        setPick(d, 3, Math.max(0, OUT_CATS[catOf(v)][1].indexOf(v)))
      } },
      ...sourcePicker(s, cur, (d, v) => void (d.usb.src[side] = v), OUT_CATS.slice(1)),
      { label: 'Tap', text: tap, t: OUT_TAPS.indexOf(tap as (typeof OUT_TAPS)[number]) / (OUT_TAPS.length - 1), turn: (d, n) => void (d.usb.tap[side] = cycle(OUT_TAPS, tap as (typeof OUT_TAPS)[number], n)) },
      { label: 'Play Folder', text: onOff(s.usb.folder), on: s.usb.folder, pushLabel: 'Folder', push: (d) => void (d.usb.folder = !s.usb.folder) },
    ]
  }
  const f = u.files[u.pick]
  return [
    { label: 'Stop', text: '■', on: u.status === 'stop', pushLabel: 'Stop', run: () => void usbStop() },
    { label: 'Play', text: u.status === 'play' ? '❚❚' : '▶', on: u.status === 'play', pushLabel: 'Play', run: () => void usbPlay() },
    { label: 'Rew', text: '◀◀', pushLabel: 'Rew', run: () => usbJump(-1) },
    { label: 'FF', text: '▶▶', pushLabel: 'FF', run: () => usbJump(1) },
    { label: 'Record', text: u.status === 'rec' ? clock(u.recSeconds) : '●', on: u.status === 'rec', pushLabel: 'Rec', run: () => usbRecord() },
    { label: 'File', text: f ? f.name.slice(0, 12) : '—', t: u.files.length > 1 ? u.pick / (u.files.length - 1) : 0, pushLabel: 'Play', spin: (n) => usbPick(n), run: () => void usbPlayPicked() },
  ]
}

// ---- ASSIGN (UM 7.12) ----

/** Target categories (3rd encoder) and the targets each holds (4th encoder). */
export function assignCats(isKnob: boolean): [string, string[]][] {
  const list = isKnob ? KNOB_TARGETS : BUTTON_TARGETS
  const groups: [string, RegExp][] = isKnob
    ? [['Not Assigned', /^none$/], ['FX Parameters', /^fx\dp$/], ['Fader', /^(ch|aux|bus|mtx|dca|main)\d*lvl$/], ['Monitor', /^(mon|phones|talk|osc)lvl$/]]
    : [['Not Assigned', /^none$/], ['Mute Channel', /mute$/], ['Mute Group', /^mg\d$/], ['Talkback', /^talk[AB]$|^dim$|^osc$/], ['USB', /^usb/], ['Jump to Page', /^jump:/]]
  return [...groups.map(([n, re]): [string, string[]] => [n, list.filter((t) => re.test(t))]), ['MIDI', midiTargets(isKnob, 1, 0)]]
}

const MIDI_KINDS: Record<string, string> = { mcc: 'CC', mpc: 'Program', mnote: 'Note', 'mcc:push': 'CC Push', 'mpc:push': 'Prog Push', 'mnote:push': 'Note Push', 'mcc:toggle': 'CC Toggle', 'mnote:toggle': 'Note Toggle' }

function assign(s: X32State): Enc[] {
  const set = s.ui.assignSet
  if (s.ui.tab === 0) {
    const knobs = assignKnobs(s, set)
    return [
      { label: 'Set', text: 'ABC'[set], t: set / 2, pushLabel: 'Next', turn: (d, n) => void (d.ui.assignSet = clamp(set + n, 0, 2)), push: (d) => void (d.ui.assignSet = (set + 1) % 3) },
      ...knobs.map((k): Enc => (k.name ? { label: k.name, text: k.text, t: (k.value - k.min) / (k.max - k.min || 1), turn: (d, n) => k.set(d, clamp(k.value + n * k.step, k.min, k.max)) } : blank)),
      { label: 'Edit', text: `Set ${'ABC'[set]}`, pushLabel: 'Edit', push: (d) => {
        d.ui.tab = set + 1
        d.ui.row = 0
        initPicks(d)
      } },
    ]
  }
  const ts = s.ui.tab - 1
  const r = s.ui.row
  const isKnob = r < 4
  const idx = isKnob ? ts * 4 + r : ts * 8 + (r - 4)
  const cur = isKnob ? s.assign.knobs[idx] : s.assign.buttons[idx]
  const cats = assignCats(isKnob)
  const c = clamp(pk(s, 2), 0, cats.length - 1)
  const midi = cats[c][0] === 'MIDI'
  const ch = clamp(pk(s, 4), 0, 15)
  const num = clamp(pk(s, 5), 0, 127)
  const list = midi ? midiTargets(isKnob, ch + 1, num) : cats[c][1]
  const i = clamp(pk(s, 3), 0, list.length - 1)
  const pick = list[i]
  const setT = (d: Draft<X32State>, v: string) => {
    if (isKnob) d.assign.knobs[idx] = v
    else d.assign.buttons[idx] = v
  }
  return [
    { label: 'Color', text: s.assign.color[ts], t: COLORS.indexOf(s.assign.color[ts]) / (COLORS.length - 1), on: s.assign.invert[ts], pushLabel: 'Invert', turn: (d, n) => void (d.assign.color[ts] = cycle(COLORS, s.assign.color[ts], n)), push: (d) => void (d.assign.invert[ts] = !s.assign.invert[ts]) },
    { ...rowEnc(s, 'Control', (k) => (k < 4 ? `Encoder ${k + 1}` : `Button ${k + 1}`)), turn: (d, k) => {
      d.ui.row = clamp(r + k, 0, 11)
      initPicks(d)
    } },
    { label: 'Category', text: cats[c][0], t: c / (cats.length - 1), turn: (d, n) => {
      setPick(d, 2, clamp(c + n, 0, cats.length - 1))
      setPick(d, 3, 0)
    } },
    { label: 'Parameter', text: midi ? MIDI_KINDS[pick.replace(/:\d+/g, '')] : targetLabel(s, pick, isKnob), t: list.length > 1 ? i / (list.length - 1) : 0, on: pick === cur, pushLabel: 'Assign', turn: (d, n) => setPick(d, 3, clamp(i + n, 0, list.length - 1)), push: (d) => setT(d, pick) },
    midi ? { label: 'Channel', text: `${ch + 1}`, t: ch / 15, turn: (d, n) => setPick(d, 4, clamp(ch + n, 0, 15)) } : blank,
    midi && !(isKnob && pick.startsWith('mpc')) ? { label: 'Value', text: `${num}`, t: num / 127, turn: (d, n) => setPick(d, 5, clamp(num + n, 0, 127)) } : blank,
  ]
}

// ---- LIBRARY (UM 7.6) ----

function library(s: X32State): Enc[] {
  const r = s.ui.row
  const save = clamp(pk(s, 2), 0, LIBRARY_SLOTS - 1)
  const tab = s.ui.tab
  const lib = tab === 0 ? s.library : tab === 1 ? s.libFx : s.libRoute
  const name = (k: number) => `${k + 1}: ${lib[k]?.name ?? '—'}`
  const loadEnc = (load: (d: Draft<X32State>) => void): Enc => ({ ...rowEnc(s, 'Load', name), pushLabel: lib[r] ? 'Load' : undefined, push: lib[r] ? load : undefined })
  const saveEnc = (doSave: (d: Draft<X32State>) => void): Enc => ({ label: 'Save', text: name(save), t: save / (LIBRARY_SLOTS - 1), pushLabel: 'Save', turn: (d, n) => setPick(d, 2, clamp(save + n, 0, LIBRARY_SLOTS - 1)), push: doSave })
  const del: Enc = lib[r] ? { label: 'Delete', text: name(r), pushLabel: 'Delete', push: (d) => void ((tab === 0 ? d.library : tab === 1 ? d.libFx : d.libRoute)[r] = null) } : blank
  const scope = (items: readonly string[], flags: boolean[], key: 'ch' | 'route'): Enc => {
    const i = clamp(pk(s, 0), 0, items.length - 1)
    return { label: 'Recall', text: items[i], t: i / (items.length - 1), on: flags[i], pushLabel: onOff(flags[i]), turn: (d, n) => setPick(d, 0, clamp(i + n, 0, items.length - 1)), push: (d) => void (d.libScope[key][i] = !flags[i]) }
  }
  if (tab === 1) {
    const k = s.ui.fxSlot
    return [
      { label: 'FX', text: `FX ${k + 1}: ${FX_DEFS[s.fx[k].type].name}`, t: k / 7, turn: (d, n) => void (d.ui.fxSlot = clamp(k + n, 0, 7)) },
      loadEnc((d) => loadFxPreset(d, r, k)),
      saveEnc((d) => saveFxPreset(d, save, k)),
      del,
      blank,
      blank,
    ]
  }
  if (tab === 2) return [scope(LIB_ROUTE_SCOPE, s.libScope.route, 'route'), loadEnc((d) => loadRoutePreset(d, r)), saveEnc((d) => saveRoutePreset(d, save)), del, blank, blank]
  const id = s.ui.selected
  const strip = stripIndex(id) >= 0
  return [
    scope(LIB_CH_SCOPE, s.libScope.ch, 'ch'),
    strip ? { ...loadEnc(() => {}), push: undefined, act: s.library[r] ? (x) => loadPreset(x, r, id) : undefined } : rowEnc(s, 'Load', name),
    strip ? saveEnc((d) => savePreset(d, save, id)) : blank,
    del,
    blank,
    blank,
  ]
}

// ---- EFFECTS (UM 7.7) ----

function effects(s: X32State): Enc[] {
  const tab = s.ui.tab
  if (tab > 0) {
    const k = tab - 1
    const f: FxSlot = s.fx[k]
    const all = FX_DEFS[f.type].params
    const params = Array.from({ length: 6 }, (_, e): Enc => {
      // LAYER ▲▼ turns the pages of a type with more than six
      const i = Math.min(s.ui.layer, layers(s) - 1) * 6 + e
      const p = all[i]
      if (!p) return blank
      const v = f.params[i]
      return { label: p.name, text: formatParam(p, v), t: p.log ? logT(v, p.min, p.max) : (v - p.min) / (p.max - p.min || 1), turn: (d, n) => void (d.fx[k].params[i] = stepParam(p, v, n)) }
    })
    // the 6th encoder's push goes back to the effects home tab (UM 7.7.2)
    const back = (d: Draft<X32State>) => {
      d.ui.tab = 0
      d.ui.row = k
      initPicks(d)
    }
    params[5] = params[5].label ? { ...params[5], pushLabel: 'Home', push: back } : { label: 'Home', text: '', pushLabel: 'Home', push: back }
    return params
  }
  const k = s.ui.fxSlot
  const f: FxSlot = s.fx[k]
  const types = fxTypesOf(k)
  const ty = clamp(pk(s, 4), 0, types.length - 1)
  // UM 7.7.1: FX 1-4 play a mix bus, or work as an insert (0 here, the buses after it)
  const srcAt = clamp(pk(s, 0), 0, 16)
  const src = srcAt === 0 ? FX_INSERT : srcAt - 1
  const srcR = clamp(pk(s, 1), 0, 15)
  return [
    k < FX_SEND_SLOTS
      ? { label: 'Source L', text: src === FX_INSERT ? 'Insert' : `MixBus ${String(src + 1).padStart(2, '0')}`, t: srcAt / 16, on: src === f.source, pushLabel: 'Connect', turn: (d, n) => setPick(d, 0, clamp(srcAt + n, 0, 16)), push: (d) => void (d.fx[k].source = src) }
      : { label: 'Source L', text: 'Insert' },
    k < FX_SEND_SLOTS && f.source !== FX_INSERT
      ? { label: 'Source R', text: `MixBus ${String(srcR + 1).padStart(2, '0')}`, t: srcR / 15, on: srcR === f.sourceR, pushLabel: 'Connect', turn: (d, n) => setPick(d, 1, clamp(srcR + n, 0, 15)), push: (d) => void (d.fx[k].sourceR = srcR) }
      : { label: 'Source R', text: 'Insert' },
    blank,
    blank,
    { label: 'Type', text: FX_DEFS[types[ty]].name, t: ty / (types.length - 1), on: types[ty] === f.type, pushLabel: 'Assign', turn: (d, n) => setPick(d, 4, clamp(ty + n, 0, types.length - 1)), push: (d) => {
      const t = types[ty]
      if (d.fx[k].type === t) return
      d.fx[k].type = t
      d.fx[k].params = defaultParams(t)
    } },
    { label: 'FX', text: `FX ${k + 1}`, t: k / 7, pushLabel: 'Edit', turn: (d, n) => {
      d.ui.fxSlot = d.ui.row = clamp(k + n, 0, 7)
      initPicks(d)
    }, push: (d) => {
      d.ui.tab = k + 1
      initPicks(d)
    } },
  ]
}

/** METERS › rta (UM 7.3): check boxes, bar/spectrograph, auto gain/gain, EQ overlay/pre-post, source. */
function rta(s: X32State): Enc[] {
  const r = s.rta
  const o = clamp(pk(s, 0), 0, RTA_OPTIONS.length - 1)
  const si = clamp(pk(s, 5), 0, RTA_SOURCES.length - 1)
  const src = RTA_SOURCES[si]
  return [
    { label: 'Options', text: RTA_OPTIONS[o], t: o / (RTA_OPTIONS.length - 1), on: r.options[o], pushLabel: onOff(r.options[o]), turn: (d, n) => setPick(d, 0, clamp(o + n, 0, RTA_OPTIONS.length - 1)), push: (d) => void (d.rta.options[o] = !r.options[o]) },
    { label: 'View', text: r.spectro ? 'Spectro' : 'Bar', on: r.spectro, pushLabel: 'Spectro', push: (d) => void (d.rta.spectro = !r.spectro) },
    blank,
    { label: 'Gain', text: r.auto ? 'Auto' : `${r.gain.toFixed(0)} dB`, t: r.gain / 30, on: r.auto, pushLabel: 'Auto', turn: (d, n) => void (d.rta.gain = clamp(r.gain + n, 0, 30)), push: (d) => void (d.rta.auto = !r.auto) },
    { label: 'Overlay', text: `${r.overlay} %`, t: r.overlay / 100, on: r.post, pushLabel: r.post ? 'Post EQ' : 'Pre EQ', turn: (d, n) => void (d.rta.overlay = clamp(r.overlay + n * 5, 0, 100)), push: (d) => void (d.rta.post = !r.post) },
    { label: 'Source', text: src === 'Sel' ? 'Selected' : src === 'Mon' ? 'Monitor' : src.toUpperCase(), t: si / (RTA_SOURCES.length - 1), on: r.source === src, pushLabel: 'Select', turn: (d, n) => setPick(d, 5, clamp(si + n, 0, RTA_SOURCES.length - 1)), push: (d) => void (d.rta.source = src) },
  ]
}

function mutegrp(s: X32State): Enc[] {
  return s.muteGroups.map((on, i): Enc => ({ label: `Mute ${i + 1}`, text: on ? 'MUTED' : '', on, pushLabel: 'Mute', push: (d) => void (d.muteGroups[i] = !on) }))
}

// ---- UTILITY (UM 7.9): a shortcut from the page on screen ----

/** UTILITY: HOME → LIBRARY channel, ROUTING → LIBRARY routing, EFFECTS → LIBRARY effects, USB → its
 * config tab, SCENES → the scene utilities (copy, paste, load, save); other pages have none. */
export function openUtility(d: Draft<X32State>): void {
  const p = d.ui.page
  if (p === 'home') openPage(d, 'library', 0)
  else if (p === 'routing') openPage(d, 'library', 2)
  else if (p === 'effects') openPage(d, 'library', 1)
  else if (p === 'usb') openPage(d, 'usb', 1)
  else if (p === 'scenes') openPage(d, 'utility')
  else if (p === 'utility') openPage(d, 'scenes')
}

let sceneClip: X32State['scenes'][number] = null

function utility(s: X32State): Enc[] {
  const r = s.ui.scene
  const sc = s.scenes[r]
  return [
    { label: 'Scene', text: `${String(r).padStart(2, '0')}: ${sc?.name ?? '—'}`, t: r / (SCENE_SLOTS - 1), turn: (d, n) => void (d.ui.scene = d.ui.row = clamp(r + n, 0, SCENE_SLOTS - 1)) },
    sc ? { label: 'Copy', text: '', pushLabel: 'Copy', push: () => void (sceneClip = JSON.parse(JSON.stringify(sc))) } : blank,
    sceneClip ? { label: 'Paste', text: sceneClip.name, pushLabel: 'Paste', push: (d) => void (d.scenes[r] = JSON.parse(JSON.stringify(sceneClip))) } : blank,
    sc ? { label: 'Load', text: 'GO', pushLabel: 'Load', act: (x) => loadScene(x, r) } : blank,
    { label: 'Save', text: sc ? 'overwrite' : 'new', pushLabel: 'Save', act: (x) => saveScene(x, r, sc?.name ?? sceneName(r)) },
    blank,
  ]
}

// ---- SCENES (UM 7.13) ----

/** Param safe columns (UM 7.13.4) and chan safe columns (7.13.5): index ranges into the lists. */
export const PARAM_COLS: [number, number][] = [[0, 7], [7, 8], [8, 15], [15, 19]]
export const CHAN_COLS: [number, number][] = [[0, 16], [16, 32], [32, 48], [48, 64], [64, 80], [80, 88]]
export const chanSafeName = (id: string): string => (id.startsWith('slot') ? `FX ${id.slice(4)}` : defaultName(id))

function safeCols(s: X32State, cols: [number, number][], names: (i: number) => string, flags: boolean[], key: 'paramSafe' | 'chanSafe'): Enc[] {
  const encs = cols.map(([a, b], c): Enc => {
    const i = clamp(pk(s, c), 0, b - a - 1)
    const k = a + i
    return { label: names(a).split(':')[0], text: names(k).replace(/^[^:]*: /, ''), t: b - a > 1 ? i / (b - a - 1) : 0, on: flags[k], pushLabel: 'Safe', turn: (d, n) => setPick(d, c, clamp(i + n, 0, b - a - 1)), push: (d) => void (d[key][k] = !flags[k]) }
  })
  return [...encs, blank, blank, blank, blank, blank, blank].slice(0, 6)
}

const ask = (s: X32State, what: string): X32State => ({ ...s, ui: { ...s.ui, confirm: what } })
/** Loads a scene, after a question with SETUP › config › Confirm Scene Load. */
export const loadScene = (s: X32State, slot: number): X32State => (s.scenes[slot] && s.setup.prefs[2] ? ask(s, `load:${slot}`) : recallScene(s, slot))

/** SCENES › bits, encoders 3-6 (UM 7.13.3): parameters of inputs, of buses and the console, then the
 * inputs and the outputs a snippet holds. */
export const SNIP_COLS: { title: string; key: 'params' | 'chans'; range: [number, number] }[] = [
  { title: 'Param In', key: 'params', range: [0, 8] },
  { title: 'Param Out', key: 'params', range: [8, 19] },
  { title: 'Inputs', key: 'chans', range: [0, 48] },
  { title: 'Outputs', key: 'chans', range: [48, 88] },
]
export const snipItem = (c: number, i: number): string => {
  const { key, range } = SNIP_COLS[c]
  return key === 'params' ? PARAM_SAFE[range[0] + i].replace(/^In: /, '') : chanSafeName(CHAN_SAFE_IDS[range[0] + i])
}

function snippets(s: X32State): Enc[] {
  const r = s.ui.row
  const sn = s.snippets[r]
  const sv = clamp(pk(s, 1), 0, SCENE_SLOTS - 1)
  return [
    { ...rowEnc(s, 'Load', (k) => `${String(k).padStart(2, '0')}: ${s.snippets[k]?.name ?? '—'}`), pushLabel: sn ? 'Load' : undefined, act: sn ? (x) => recallSnippet(x, r) : undefined },
    { label: 'Save', text: s.snippets[sv]?.name ?? snippetName(sv), t: sv / (SCENE_SLOTS - 1), pushLabel: 'Save', turn: (d, n) => setPick(d, 1, clamp(sv + n, 0, SCENE_SLOTS - 1)), act: (x) => (x.snippets[sv] && x.setup.prefs[1] ? ask(x, `savebit:${sv}`) : saveSnippet(x, sv)) },
    ...SNIP_COLS.map(({ title, key, range: [a, b] }, c): Enc => {
      const i = clamp(pk(s, 2 + c), 0, b - a - 1)
      const on = s.snipFilter[key][a + i]
      return { label: title, text: snipItem(c, i), t: i / (b - a - 1), on, pushLabel: onOff(on), turn: (d, n) => setPick(d, 2 + c, clamp(i + n, 0, b - a - 1)), push: (d) => void (d.snipFilter[key][a + i] = !on) }
    }),
  ]
}

const slotText = (list: ({ name: string } | null)[], k: number): string => (k < 0 ? '—' : `${String(k).padStart(2, '0')}: ${list[k]?.name ?? '—'}`)

/** GO: loads what the list Show Control names points at. */
export function goShow(s: X32State): X32State {
  if (s.setup.showControl === 'Snippets') return recallSnippet(s, s.ui.snip)
  if (s.setup.showControl === 'Scenes') return loadScene(s, s.ui.scene)
  return s.cues[s.ui.cue] && s.setup.prefs[2] ? ask(s, `cue:${s.ui.cue}`) : recallCue(s, s.ui.cue)
}

const CUE_DOES = [...CUE_LEVELS, 'Rename', 'Delete']
/** SCENES › home 3rd encoder: add a cue (new, or under the picked one) and name it, rename it, delete it. */
function cueEnc(s: X32State): Enc {
  const count = s.cues.length ? CUE_DOES.length : 1
  const k = clamp(pk(s, 2), 0, count - 1)
  const edit = (x: X32State): X32State => ({ ...x, ui: { ...x.ui, row: x.ui.cue, nameEdit: { cursor: x.cues[x.ui.cue].name.length, set: 0, pick: 1 } } })
  return {
    label: 'Cue', text: CUE_DOES[k], t: count > 1 ? k / (count - 1) : 0, pushLabel: k < CUE_LEVELS.length ? 'Add' : CUE_DOES[k], turn: (d, n) => setPick(d, 2, clamp(k + n, 0, count - 1)),
    act: (x) => {
      if (CUE_DOES[k] === 'Delete') return ask(x, `delcue:${x.ui.cue}`)
      if (CUE_DOES[k] === 'Rename') return edit(x)
      const next = addCue(x, k)
      return next === x ? x : edit(next)
    },
  }
}

/** A cue's scene or snippet (4th and 5th encoders): a turn points, a push puts it in the cue (— takes it out). */
function cueSlot(s: X32State, i: number, label: string, key: 'scene' | 'bit', list: ({ name: string } | null)[]): Enc {
  const c = s.cues[s.ui.cue]
  if (!c) return blank
  const v = clamp(pk(s, i), 0, SCENE_SLOTS) - 1
  return { label, text: slotText(list, v), t: (v + 1) / SCENE_SLOTS, on: c[key] === v, pushLabel: 'Select', turn: (d, n) => setPick(d, i, clamp(v + 1 + n, 0, SCENE_SLOTS)), push: (d) => void (d.cues[s.ui.cue][key] = v) }
}

const cuePick = (s: X32State): Enc => {
  const c = s.cues[s.ui.cue]
  return {
    label: 'Cue', text: c ? `${cueNumber(c.num)} ${c.name}` : '—', t: s.cues.length > 1 ? s.ui.cue / (s.cues.length - 1) : 0,
    turn: (d, n) => {
      d.ui.cue = d.ui.row = clamp(s.ui.cue + n, 0, Math.max(0, s.cues.length - 1))
      initPicks(d)
    },
  }
}

/** SCENES › home with Show Control on Cues (UM 7.13.1). */
function cueHome(s: X32State): Enc[] {
  const c = s.cues[s.ui.cue]
  const name = nameTarget(s)
  if (name) return nameEncs(s.ui.nameEdit!, name.title, name.of.name, (d) => d.cues[s.ui.cue])
  return [
    { ...cuePick(s), pushLabel: c ? 'GO' : undefined, act: c ? goShow : undefined },
    c ? { label: 'Skip', text: cueNumber(c.num), on: c.skip, pushLabel: 'Skip', push: (d) => void (d.cues[s.ui.cue].skip = !c.skip) } : blank,
    cueEnc(s),
    cueSlot(s, 3, 'Scene', 'scene', s.scenes),
    cueSlot(s, 4, 'Snippet', 'bit', s.snippets),
    { label: 'Undo', text: '', pushLabel: 'Undo', act: (x) => undoRecall(x) },
  ]
}

/** What the 5th and 6th encoders of the midi tab set, by event type. */
export const CUE_MIDI_PARAMS: [string, string][] = [['', ''], ['Program', ''], ['Controller', 'Value'], ['Note', 'Velocity']]

/** SCENES › midi (UM 7.13.6): the event the cue sends each time it is loaded. */
function cueMidi(s: X32State): Enc[] {
  const c = s.cues[s.ui.cue]
  if (!c) return [cuePick(s), blank, blank, blank, blank, blank]
  const m = c.midi
  const [a, b] = CUE_MIDI_PARAMS[m.type]
  const set = (fn: (x: Draft<typeof m>) => void) => (d: Draft<X32State>) => fn(d.cues[s.ui.cue].midi)
  const num = (label: string, key: 'p1' | 'p2'): Enc => (label ? { label, text: `${m[key] + (label === 'Program' ? 1 : 0)}`, t: m[key] / 127, turn: (d, n) => set((x) => void (x[key] = clamp(m[key] + n, 0, 127)))(d) } : blank)
  return [
    cuePick(s),
    blank,
    { label: 'Type', text: CUE_MIDI_TYPES[m.type], t: m.type / 3, on: m.type > 0, turn: (d, n) => set((x) => void (x.type = clamp(m.type + n, 0, 3)))(d) },
    m.type ? { label: 'Channel', text: `${m.ch}`, t: (m.ch - 1) / 15, turn: (d, n) => set((x) => void (x.ch = clamp(m.ch + n, 1, 16)))(d) } : blank,
    num(a, 'p1'),
    num(b, 'p2'),
  ]
}

function scenes(s: X32State): Enc[] {
  const tab = s.ui.tab
  const r = s.ui.scene
  const sc = s.scenes[r]
  const pickScene: Enc = { label: 'Scene', text: `${String(r).padStart(2, '0')}: ${sc?.name ?? '—'}`, t: r / (SCENE_SLOTS - 1), turn: (d, n) => void (d.ui.scene = d.ui.row = clamp(r + n, 0, SCENE_SLOTS - 1)) }
  if (tab === 1) {
    const sv = clamp(pk(s, 1), 0, SCENE_SLOTS - 1)
    const there = s.scenes[sv]
    return [
      { ...pickScene, label: 'Load', pushLabel: sc ? 'Load' : undefined, act: sc ? (x) => loadScene(x, r) : undefined },
      { label: 'Save', text: `${String(sv).padStart(2, '0')}: ${there ? 'overwrite' : 'new'}`, t: sv / (SCENE_SLOTS - 1), pushLabel: 'Save', turn: (d, n) => setPick(d, 1, clamp(sv + n, 0, SCENE_SLOTS - 1)), act: (x) => (there && x.setup.prefs[1] ? ask(x, `save:${sv}`) : saveScene(x, sv, there?.name ?? sceneName(sv))) },
      sc ? { label: 'Delete', text: `${String(r).padStart(2, '0')}`, pushLabel: 'Delete', push: (d) => void (d.ui.confirm = `scene:${r}`) } : blank,
      blank,
      blank,
      blank,
    ]
  }
  if (tab === 2) return snippets(s)
  if (tab === 3) return safeCols(s, PARAM_COLS, (i) => PARAM_SAFE[i], s.paramSafe, 'paramSafe')
  if (tab === 4) return safeCols(s, CHAN_COLS, (i) => chanSafeName(CHAN_SAFE_IDS[i]), s.chanSafe, 'chanSafe')
  if (tab === 5) return cueMidi(s)
  if (s.setup.showControl === 'Cues') return cueHome(s)
  const undo: Enc = { label: 'Undo', text: '', pushLabel: 'Undo', act: (x) => undoRecall(x) }
  if (s.setup.showControl === 'Snippets') {
    const k = s.ui.snip
    const sn = s.snippets[k]
    return [
      { label: 'Snippet', text: slotText(s.snippets, k), t: k / (SCENE_SLOTS - 1), pushLabel: sn ? 'GO' : undefined, turn: (d, n) => void (d.ui.snip = d.ui.row = clamp(k + n, 0, SCENE_SLOTS - 1)), act: sn ? goShow : undefined },
      blank,
      cueEnc(s),
      blank,
      blank,
      undo,
    ]
  }
  const skip = clamp(pk(s, 1), 0, SCENE_SLOTS - 1)
  return [
    { ...pickScene, pushLabel: sc ? 'GO' : undefined, act: sc ? goShow : undefined },
    { label: 'Skip', text: `${String(skip).padStart(2, '0')}`, t: skip / (SCENE_SLOTS - 1), on: s.sceneSkip[skip], pushLabel: 'Skip', turn: (d, n) => setPick(d, 1, clamp(skip + n, 0, SCENE_SLOTS - 1)), push: (d) => void (d.sceneSkip[skip] = !s.sceneSkip[skip]) },
    cueEnc(s),
    blank,
    blank,
    undo,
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
    case 'meters':
      return s.ui.tab === 4 ? rta(s) : [blank, blank, blank, blank, blank, blank]
    case 'utility':
      return utility(s)
    case 'scenes':
      return scenes(s)
    case 'monitor':
      return monitor(s)
    case 'usb':
      return usb(s)
    case 'assign':
      return assign(s)
    default:
      return [blank, blank, blank, blank, blank, blank]
  }
}

/** Where the encoders' pending choices start when a page or tab opens: at what is connected now. */
export function initPicks(d: Draft<X32State>): void {
  const s = d as X32State
  const p = [0, 0, 0, 0, 0, 0]
  const { page, tab, row } = s.ui
  if (page === 'routing') {
    if (tab === 0) {
      for (let b = 0; b < 4; b++) p[b] = Math.max(0, IN_BLOCKS.indexOf(inBlock(s, b) as (typeof IN_BLOCKS)[number]))
      p[4] = Math.max(0, AUX_BLOCKS.indexOf(auxBlock(s) as (typeof AUX_BLOCKS)[number]))
    } else if (tab <= 3) {
      const v = s.routing[tab === 1 ? 'out' : tab === 2 ? 'aux' : 'p16'][row] ?? 'off'
      p[2] = catOf(v)
      p[3] = Math.max(0, OUT_CATS[p[2]][1].indexOf(v))
    } else if (tab === USER_TAB) {
      p[0] = clamp(pk(s, 0), 0, 1)
      const v = s.routing[p[0] ? 'userOut' : 'userIn'][row] ?? 'off'
      const cats = p[0] ? USER_OUT_CATS : USER_IN_CATS
      p[2] = Math.max(0, cats.findIndex(([, l]) => l.includes(v)))
      p[3] = Math.max(0, cats[p[2]][1].indexOf(v))
    } else if (tab === 7) s.routing.xlr.forEach((v, b) => void (p[b] = Math.max(0, xlrBlocks(b).indexOf(v))))
    else (tab === 4 ? s.routing.card : tab === 5 ? s.routing.aes50a : s.routing.aes50b).forEach((v, b) => void (p[b] = Math.max(0, OUT_BLOCKS.indexOf(v as (typeof OUT_BLOCKS)[number]))))
  } else if (page === 'setup') {
    if (tab === SETUP_TAB.global) p[1] = s.setup.rate === '44.1K' ? 1 : 0
    if (tab === SETUP_TAB.remote) p[1] = Math.max(0, REMOTE_PROTOCOLS.indexOf(s.setup.remote.protocol as (typeof REMOTE_PROTOCOLS)[number]))
    if (tab === SETUP_TAB.card) p[1] = Math.max(0, CARD_CONFIGS.indexOf(s.setup.card.config as (typeof CARD_CONFIGS)[number]))
  } else if (page === 'monitor' && tab === 0) p[5] = Math.max(0, MON_SOURCES.indexOf(s.monitor.source as (typeof MON_SOURCES)[number]))
  else if (page === 'monitor' && tab === 3) {
    p[3] = Math.max(0, OSC_TYPES.indexOf(s.osc.type))
    p[5] = Math.max(0, OSC_DESTS.indexOf(s.osc.dest))
  } else if (page === 'home' && tab === 1) {
    const k = stripIndex(s.ui.selected)
    if (k >= 0) p[2] = Math.max(0, IN_SOURCES.indexOf(s.strips[k].source as (typeof IN_SOURCES)[number]))
  } else if (page === 'home' && (tab === 2 || tab === 3)) {
    const k = stripIndex(s.ui.selected)
    const c = k >= 0 ? s.strips[k] : null
    if (c) p[5] = Math.max(0, KEY_SRCS.indexOf((tab === 2 ? c.gate : c.dyn).key.src))
  } else if (page === 'meters' && tab === 4) p[5] = Math.max(0, RTA_SOURCES.indexOf(s.rta.source))
  else if (page === 'usb' && tab === 1) {
    p[2] = Math.max(0, catOf(s.usb.src[0]) - 1)
    p[3] = Math.max(0, OUT_CATS[catOf(s.usb.src[0])][1].indexOf(s.usb.src[0]))
  } else if (page === 'effects' && tab === 0) {
    p[0] = s.fx[s.ui.fxSlot].source + 1
    p[1] = s.fx[s.ui.fxSlot].sourceR
    p[4] = Math.max(0, fxTypesOf(s.ui.fxSlot).indexOf(s.fx[s.ui.fxSlot].type))
  } else if (page === 'assign' && tab > 0) {
    const isKnob = row < 4
    const ts = tab - 1
    const cur = isKnob ? s.assign.knobs[ts * 4 + row] : s.assign.buttons[ts * 8 + row - 4]
    const cats = assignCats(isKnob)
    if (isMidiTarget(cur, isKnob)) {
      const [, ch, n] = cur.split(':')
      p[2] = cats.length - 1
      p[4] = Number(ch) - 1
      p[5] = Number(n ?? 0)
      p[3] = midiTargets(isKnob, p[4] + 1, p[5]).indexOf(cur)
    } else {
      p[2] = Math.max(0, cats.findIndex(([, l]) => l.includes(cur)))
      p[3] = Math.max(0, cats[p[2]][1].indexOf(cur))
      p[4] = 0
      p[5] = 0
    }
  } else if (page === 'scenes' && tab === 0) {
    const c = s.cues[s.ui.cue]
    p[3] = (c?.scene ?? -1) + 1
    p[4] = (c?.bit ?? -1) + 1
  } else if (page === 'scenes' && tab === 1) p[1] = s.ui.scene
  d.ui.picks = p
}

/** The list row of a SCENES tab: the picked cue, scene or snippet. */
function showRow(s: X32State): number {
  const { tab, cue, snip, scene } = s.ui
  if (tab === 5 || (tab === 0 && s.setup.showControl === 'Cues')) return cue
  return tab === 2 || (tab === 0 && s.setup.showControl === 'Snippets') ? snip : scene
}

/** A key of the eight beside the display, SCENES' VIEW or a channel strip VIEW. */
export function openPage(d: Draft<X32State>, page: Page, tab = 0): void {
  d.ui.page = page
  d.ui.tab = tab
  d.ui.row = page === 'effects' ? d.ui.fxSlot : page === 'scenes' ? showRow(d as X32State) : page === 'utility' ? d.ui.scene : 0
  d.ui.picks = [0, 0, 0, 0, 0, 0]
  d.ui.layer = 0
  d.ui.nameEdit = null
  d.ui.confirm = null
  initPicks(d)
}

/** YES on a question (PAGE ▶): what it asked. */
function runConfirm(d: Draft<X32State>, what: string): void {
  const [kind, arg] = what.split(':')
  const n = Number(arg)
  if (kind === 'scene') {
    d.scenes[n] = null
    if (d.ui.sceneLoaded === n) d.ui.sceneLoaded = -1
    return
  }
  // a loaded or saved scene is a new whole state
  const whole = (x: X32State) => void Object.assign(d, x)
  if (kind === 'load') return whole(recallScene(current(d) as X32State, n))
  if (kind === 'save') return whole(saveScene(current(d) as X32State, n, d.scenes[n]?.name ?? sceneName(n)))
  if (kind === 'cue') return whole(recallCue(current(d) as X32State, n))
  if (kind === 'delcue') return whole(deleteCue(current(d) as X32State, n))
  if (kind === 'sys') {
    if (n === 0) d.ui.power = 'off'
    else if (n === 1) d.ui.power = 'boot'
    // no update file on the USB stick
    else if (n === 2) d.ui.confirm = 'info:update'
    else d.ui.locked = true
    return
  }
  if (kind === 'savebit') return whole(saveSnippet(current(d) as X32State, n))
  if (kind !== 'init') return
  const f = createX32State()
  if (n === 1) {
    d.scenes = f.scenes
    d.snippets = f.snippets
    d.cues = []
    d.ui.cue = 0
    d.ui.cueLoaded = -1
    d.ui.sceneLoaded = -1
  } else if (n === 2) {
    d.library = f.library
    d.libFx = f.libFx
    d.libRoute = f.libRoute
  } else whole(initConsole(current(d) as X32State))
}

/** SETUP › global › Initialize Console: the factory's settings, the show (scenes, cues, libraries) kept (QSG p19). */
export function initConsole(x: X32State): X32State {
  const keep = { ui: x.ui, scenes: x.scenes, snippets: x.snippets, cues: x.cues, library: x.library, libFx: x.libFx, libRoute: x.libRoute, sceneSkip: x.sceneSkip }
  return { ...createX32State(), ...(JSON.parse(JSON.stringify(keep)) as typeof keep) }
}

const SAFE_MAIN = CONFIG_PREFS.indexOf('Safe Main Levels')

/**
 * The end of a start-up (QSG p19): UNDO held while it started gives the factory's settings; with SETUP ›
 * config › Safe Main Levels the main LR and C faders start at -oo.
 */
export function finishBoot(x: X32State, factory: boolean): X32State {
  const b = factory ? initConsole(x) : x
  const next = { ...b, ui: { ...b.ui, power: 'on' as const } }
  return next.setup.prefs[SAFE_MAIN] ? { ...next, main: { ...next.main, fader: OFF_DB }, mainC: { ...next.mainC, fader: OFF_DB } } : next
}

/** A SELECT held + UTILITY (QSG p12): the naming screen of that channel (SETUP › scribble strip, name pop-up). */
export function openNaming(d: Draft<X32State>, id: string): void {
  const row = SCRIBBLE.indexOf(id)
  const x = namedOf(d as X32State, id)
  if (row < 0 || !x) return
  if (isSelectable(id)) d.ui.selected = id
  openPage(d, 'setup', SETUP_TAB.scribble)
  d.ui.row = row
  initPicks(d)
  if (!x.name) x.name = targetName(d as X32State, id)
  d.ui.nameEdit = { cursor: x.name.length, set: 0, pick: 1 }
}

/** PAGE ◀ ▶ (◀ NO, ▶ YES while a question is on screen). */
export function pageStep(d: Draft<X32State>, n: number): void {
  if (d.ui.confirm) {
    const what = d.ui.confirm
    d.ui.confirm = null
    if (n > 0) runConfirm(d, what)
    return
  }
  const tabs = TABS[d.ui.page].length
  d.ui.tab = clamp(d.ui.tab + n, 0, tabs - 1)
  d.ui.nameEdit = null
  d.ui.layer = 0
  d.ui.row = d.ui.page === 'effects' && d.ui.tab === 0 ? d.ui.fxSlot : d.ui.page === 'scenes' ? showRow(d as X32State) : Math.min(d.ui.row, Math.max(0, rows(d as X32State) - 1))
  if (d.ui.page === 'effects' && d.ui.tab > 0) d.ui.fxSlot = d.ui.tab - 1
  initPicks(d)
}

/** LAYER ▲ ▼: the second row of encoders where a tab has one, the EQ band on the EQ tab (UM 7.2.5),
 * else the cursor row of the page's list. */
export function rowStep(d: Draft<X32State>, n: number): void {
  const s = d as X32State
  if (d.ui.page === 'home' && d.ui.tab === 4) {
    const bands = selection(s).c.eq.bands.length
    d.ui.eqBand = clamp(d.ui.eqBand + n, 0, bands - 1)
    return
  }
  if (layers(s) > 1 && !(d.ui.page === 'setup' && d.ui.tab === SETUP_TAB.preamps && d.ui.layer + n > 1) && !(d.ui.page === 'setup' && d.ui.tab === SETUP_TAB.preamps && d.ui.layer + n < 0)) {
    d.ui.layer = clamp(d.ui.layer + n, 0, layers(s) - 1)
    return
  }
  const count = rows(s)
  if (!count) return
  d.ui.row = clamp(d.ui.row + n, 0, count - 1)
  if (d.ui.page === 'effects') d.ui.fxSlot = d.ui.row
  if (d.ui.page === 'scenes') {
    const cues = d.ui.tab === 5 || (d.ui.tab === 0 && d.setup.showControl === 'Cues')
    d.ui[cues ? 'cue' : d.ui.tab === 2 || (d.ui.tab === 0 && d.setup.showControl === 'Snippets') ? 'snip' : 'scene'] = d.ui.row
    if (cues) initPicks(d)
  }
  if (d.ui.page === 'utility') d.ui.scene = d.ui.row
  if (d.ui.page === 'routing' || d.ui.page === 'assign') initPicks(d)
}
