// Monitor, cue, oscillator and talkback settings (RM p102-118). Console settings outside the
// scenes. The monitor and cue signals themselves are built with the listening section
// (build step 5); here are the settings and the [CUE] key logic.

import type { ConsoleState } from './console'
import { clamp, type FaderStep, stepToDb, UNITY_STEP } from './fader'
import { isDca } from './banks'
import { isInput, MATRIX_IDS, MIX_IDS } from './ids'

// ---------------------------------------------------------------------------
// Monitor (RM p102-107)
// ---------------------------------------------------------------------------

/** SOURCE SELECT buttons (RM p105). */
export const MONITOR_SOURCES = ['STEREO', 'MONO', 'LCR', 'OMNI12', 'OMNI34', 'OMNI56', 'OMNI78', 'PBOUT', 'DEFINE'] as const
export type MonitorSource = (typeof MONITOR_SOURCES)[number]

/** Sources of the ASSIGN field when DEFINE is selected (RM p106). */
export const MONITOR_DEFINE_SOURCES = [...MIX_IDS, ...MATRIX_IDS, 'STEREO', 'MONO', 'OMNI12', 'OMNI34', 'OMNI56', 'OMNI78', 'PBOUT']
/** At most eight ASSIGN sources (RM p106 NOTE). */
export const MONITOR_DEFINE_MAX = 8

export interface MonitorState {
  source: MonitorSource
  define: string[]
  dimmerOn: boolean
  /** dB */
  dimmer: number
  /** TALKBACK DIMMER, dB (RM p105). */
  talkbackDimmer: number
  /** MONITOR FADER LEVEL (RM p106). */
  fader: FaderStep
  phonesLink: boolean
  cueInterruption: boolean
  mono: boolean
  delay: { on: boolean; ms: number; autoBypass: boolean }
  /** MONITOR OUTPUT button (RM p105). */
  output: boolean
}

// ---------------------------------------------------------------------------
// Cue (RM p109-113)
// ---------------------------------------------------------------------------

export type CueGroup = 'input' | 'dca' | 'output' | 'other'

export interface CueState {
  mode: 'MIX' | 'LAST'
  input: 'PFL' | 'AFL' | 'POST PAN'
  inputTrim: number
  dca: 'PRE PAN' | 'POST PAN'
  dcaTrim: number
  dcaUnity: boolean
  output: 'PFL' | 'AFL'
  outputTrim: number
  /** CUE LEVEL (RM p112). */
  level: FaderStep
  /** CUE OUTPUT button. */
  outputOn: boolean
  faderRelease: { on: boolean; threshold: number }
  /** Other CUE group: KEY IN CUE of a dynamics window (RM p110); EFFECT/PREMIUM CUE come with the racks. */
  other: { id: string; d: 0 | 1 } | null
  /** Cue states of lower groups, restored when the upper group is canceled (RM p110 NOTE). */
  stack: string[][]
}

// ---------------------------------------------------------------------------
// Oscillator and talkback (RM p114-118)
// ---------------------------------------------------------------------------

export const OSC_MODES = ['SINE WAVE', 'SINE WAVE 2CH', 'PINK NOISE', 'BURST NOISE'] as const
export type OscMode = (typeof OSC_MODES)[number]

/** MODE button of the MONITOR screen: each press selects the next mode (RM p117). */
export function nextOscMode(m: OscMode): OscMode {
  return OSC_MODES[(OSC_MODES.indexOf(m) + 1) % OSC_MODES.length]
}

export interface OscillatorState {
  mode: OscMode
  /** dB, 0 to -96 (RM p299) */
  level: number
  freq: number
  /** SINE WAVE 2CH: EVEN(R) side. */
  levelR: number
  freqR: number
  hpf: { on: boolean; freq: number }
  lpf: { on: boolean; freq: number }
  /** BURST NOISE, seconds. */
  width: number
  interval: number
  /** Input channels and buses that receive the oscillator (RM p118). */
  assign: string[]
  output: boolean
}

export interface TalkbackState {
  /** +48V of the TALKBACK jack (RM p115). */
  phantom: boolean
  /** INPUT TO TALKBACK port (RM p115), null: none. */
  inputPort: string | null
  gc: boolean
  assign: string[]
  on: boolean
}

/** ASSIGN buttons of TALKBACK and OSCILLATOR OUTPUT (RM p115, p117 screenshots). */
export const BUS_ASSIGN_IDS = [...MIX_IDS, ...MATRIX_IDS, 'STL', 'STR', 'MONO']

export interface MonitorSection {
  monitor: MonitorState
  cue: CueState
  oscillator: OscillatorState
  talkback: TalkbackState
}

/** Initial values from the RM p104-117 screenshots and text. TODO(verify): values the manual does not state. */
export function createMonitorSection(): MonitorSection {
  return {
    monitor: {
      source: 'STEREO', // STEREO L/R lit, RM p104-105
      define: [],
      dimmerOn: false,
      dimmer: -20,
      talkbackDimmer: -20,
      fader: UNITY_STEP, // "0.00" on RM p105
      phonesLink: true, // lit on RM p104-105
      cueInterruption: true, // "factory default ... on" (RM p103, p105)
      mono: false,
      delay: { on: false, ms: 0, autoBypass: true }, // AUTO BYPASS lit on RM p105
      output: true, // OUTPUT lit on RM p104-105
    },
    cue: {
      mode: 'MIX', // MIX CUE lit, RM p104, p112
      input: 'PFL',
      inputTrim: 0,
      dca: 'PRE PAN',
      dcaTrim: 0,
      dcaUnity: false,
      output: 'PFL',
      outputTrim: 0,
      level: UNITY_STEP,
      outputOn: true,
      faderRelease: { on: false, threshold: -60 }, // RM p112 screenshot
      other: null,
      stack: [],
    },
    oscillator: {
      mode: 'PINK NOISE', // lit on RM p104, p117
      level: -40,
      freq: 1000, // ODD(L) 1 kHz, EVEN(R) 400 Hz by default (RM p117)
      levelR: -40,
      freqR: 400,
      hpf: { on: false, freq: 80 },
      lpf: { on: false, freq: 10000 },
      width: 0.1,
      interval: 1,
      assign: [],
      output: false,
    },
    talkback: { phantom: false, inputPort: null, gc: false, assign: [], on: false }, // "----" on RM p104
  }
}

/** DEFINE: a source toggles; no more than eight (RM p106 NOTE). */
export function toggleDefine(m: MonitorState, src: string): void {
  if (m.define.includes(src)) m.define = m.define.filter((s) => s !== src)
  else if (m.define.length < MONITOR_DEFINE_MAX) m.define.push(src)
}

export function toggleIn(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
}

/**
 * FADER CUE RELEASE (RM p113): moving the fader of a cued channel or DCA group above THRESHOLD
 * releases its cue. `keys`: the strip's channels, or its DCA.
 */
export function releaseCueByFader(c: ConsoleState, keys: string[], step: number): void {
  const r = c.monitor.cue.faderRelease
  if (!r.on || stepToDb(step) <= r.threshold) return
  const d = /^DCA(\d+)$/.exec(keys[0] ?? '')
  const on = d ? c.dcas[Number(d[1]) - 1].cue : keys.some((k) => c.channels[k]?.cue)
  if (on) pressCue(c, keys)
}

// Knob ranges. TODO(verify): dimmer, trim step, oscillator frequency and burst ranges.
export const DIMMER_MIN = -96
export const TRIM_MIN = -30 // RM p112
export const TRIM_MAX = 20
export const OSC_LEVEL_MIN = -96 // RM p299
export const OSC_FREQ_MIN = 10
export const OSC_FREQ_MAX = 20000
export const MONITOR_DELAY_MAX = 1000

export const stepDb = (v: number, d: number, min: number, max: number) => clamp(Math.round(v + d), min, max)

// ---------------------------------------------------------------------------
// [CUE] keys (RM p109-111)
// ---------------------------------------------------------------------------

/** Priority of the cue groups, lowest first (RM p110 NOTE illustration). */
const RANK: Record<CueGroup, number> = { output: 0, dca: 1, input: 2, other: 3 }

/** Cue key: an input or output channel id, "DCA3", or "OTHER". */
export function cueGroupOf(key: string): CueGroup {
  if (key === 'OTHER') return 'other'
  if (isDca(key)) return 'dca'
  return isInput(key) ? 'input' : 'output'
}

/** Keys whose cue is on. */
export function activeCues(c: ConsoleState): string[] {
  const keys = Object.keys(c.channels).filter((id) => c.channels[id].cue)
  c.dcas.forEach((d, i) => d.cue && keys.push(`DCA${i + 1}`))
  if (c.monitor.cue.other) keys.push('OTHER')
  return keys
}

export function activeCueGroup(c: ConsoleState): CueGroup | null {
  const k = activeCues(c)[0]
  return k ? cueGroupOf(k) : null
}

function setCue(c: ConsoleState, key: string, on: boolean, other?: CueState['other']): void {
  if (key === 'OTHER') c.monitor.cue.other = on ? (other ?? c.monitor.cue.other) : null
  else if (isDca(key)) c.dcas[Number(key.slice(3)) - 1].cue = on
  else c.channels[key].cue = on
}

/** Abbreviation of the active cue on the CUE meter (RM p111 NOTE). */
export function cueMeterLabel(c: ConsoleState): string {
  const g = activeCueGroup(c)
  // EFFECT for the CUE button of the EFFECT and PREMIUM RACK windows (RM p112)
  if (g === 'other') return /^(FX|PR)\d/.test(c.monitor.cue.other?.id ?? '') ? 'EFFECT' : 'KEY IN'
  return g === 'input' ? 'IN' : g === 'dca' ? 'DCA' : g === 'output' ? 'OUT' : ''
}

/**
 * Press a [CUE] key (or KEY IN CUE). `keys`: the channels of the strip (both sides of a
 * stereo pair) or a DCA, or ["OTHER"] with `other`.
 * - Another group's cues are canceled; moving up the priority order keeps them to restore
 *   when the new group is canceled (RM p110 NOTE).
 * - LAST CUE: only the latest key in the group stays on (RM p111-112).
 */
export function pressCue(c: ConsoleState, keys: string[], other?: CueState['other']): void {
  const cue = c.monitor.cue
  const group = cueGroupOf(keys[0])
  const on = keys.every((k) => (k === 'OTHER' ? cue.other !== null && (!other || (cue.other.id === other.id && cue.other.d === other.d)) : isCueOn(c, k)))
  if (on) {
    keys.forEach((k) => setCue(c, k, false))
    if (!activeCues(c).length) {
      const prev = cue.stack.pop()
      prev?.forEach((k) => setCue(c, k, true))
    }
    return
  }
  const active = activeCueGroup(c)
  if (active && active !== group) {
    const current = activeCues(c)
    if (RANK[group] > RANK[active]) cue.stack.push(current)
    else cue.stack = []
    current.forEach((k) => setCue(c, k, false))
  }
  if (cue.mode === 'LAST') activeCues(c).forEach((k) => setCue(c, k, false))
  keys.forEach((k) => setCue(c, k, true, other))
}

/**
 * [CUE] lamp of a channel. While a DCA group's cue is on, the [CUE] keys of the channels
 * assigned to it blink (RM p67).
 */
export function cueLamp(c: ConsoleState, id: string): 'on' | 'blink' | 'off' {
  const ch = c.channels[id]
  if (!ch) return 'off'
  if (ch.cue) return 'on'
  return ch.dca.some((on, g) => on && c.dcas[g].cue) ? 'blink' : 'off'
}

function isCueOn(c: ConsoleState, key: string): boolean {
  if (isDca(key)) return c.dcas[Number(key.slice(3)) - 1].cue
  return c.channels[key]?.cue ?? false
}

/** CLEAR CUE (RM p111): every cue off. */
export function clearCue(c: ConsoleState): void {
  activeCues(c).forEach((k) => setCue(c, k, false))
  c.monitor.cue.stack = []
}

/** Switching CUE MODE clears all cue selections (RM p112 NOTE). */
export function setCueMode(c: ConsoleState, mode: CueState['mode']): void {
  if (c.monitor.cue.mode === mode) return
  clearCue(c)
  c.monitor.cue.mode = mode
}

/** Leaving the window of an on-screen CUE button cancels that cue (RM p110). */
export function cancelOtherCue(c: ConsoleState): void {
  if (c.monitor.cue.other) pressCue(c, ['OTHER'])
}
