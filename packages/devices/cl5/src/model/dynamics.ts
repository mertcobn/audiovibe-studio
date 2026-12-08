// Dynamics processors of a channel (RM p61-64, p299) and their tool buttons (OM p22, p26-27).
// Processors do not change the sound (plan §4.2): these are settings and the response graph.

import type { ChannelState } from './console'
import { createChannel } from './console'
import { clamp } from './fader'
import { INPUT_IDS, isInput, OUTPUT_IDS } from './ids'
import { logStep } from './eq'

export type DynType = 'GATE' | 'DUCKING' | 'COMPRESSOR' | 'EXPANDER' | 'COMPANDER-H' | 'COMPANDER-S' | 'DE-ESSER'

/** Types per processor (RM p62). */
export const INPUT_DYN1_TYPES: DynType[] = ['GATE', 'DUCKING', 'COMPRESSOR', 'EXPANDER']
export const INPUT_DYN2_TYPES: DynType[] = ['COMPRESSOR', 'COMPANDER-H', 'COMPANDER-S', 'DE-ESSER']
export const OUTPUT_DYN1_TYPES: DynType[] = ['COMPRESSOR', 'EXPANDER', 'COMPANDER-H', 'COMPANDER-S']

export function dynTypes(id: string, d: 0 | 1): DynType[] {
  if (!isInput(id)) return OUTPUT_DYN1_TYPES
  return d === 0 ? INPUT_DYN1_TYPES : INPUT_DYN2_TYPES
}

/** Number of dynamics processors: two on input channels, one on output channels (RM p61). */
export function dynCount(id: string): 1 | 2 {
  return isInput(id) ? 2 : 1
}

/**
 * KEY IN SOURCE (RM p62-63): SELF PRE EQ, SELF POST EQ, MIX OUT 21-24 ("MIX21" …) or the
 * POST EQ signal of a channel of the same block of eight (a channel id).
 */
export type KeyInSource = 'SELF PRE EQ' | 'SELF POST EQ' | string

export type KeyFilterType = 'HPF' | 'BPF' | 'LPF'

export interface DynamicsState {
  on: boolean
  type: DynType
  threshold: number
  /** GATE / DUCKING, dB (-Infinity: -∞). */
  range: number
  /** ms */
  attack: number
  hold: number
  decay: number
  release: number
  /** Index into RATIOS. */
  ratio: number
  outGain: number
  /** 0 = Hard, 1-5 soft (RM p299). */
  knee: number
  /** COMPANDER width, dB. */
  width: number
  /** DE-ESSER: frequency, filter TYPE and Q. */
  freq: number
  deType: 'HPF' | 'BPF'
  q: number
  keyIn: KeyInSource
  /** KEY IN FILTER (GATE / DUCKING): null when no filter button is lit (RM p62). */
  keyFilter: { type: KeyFilterType | null; q: number; freq: number }
}

/** RATIO steps, 1:1 to ∞:1; COMPANDER stops at 20:1 (RM p299). TODO(verify): intermediate steps */
export const RATIOS = [1, 1.1, 1.3, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 20, Infinity]
const RATIO_INDEX = (r: number) => RATIOS.indexOf(r)

// Ranges from RM p299 (48 kHz).
export const GATE_THRESHOLD_MIN = -72
export const DYN_THRESHOLD_MIN = -54
export const ATTACK_MAX = 120
export const HOLD_MIN = 0.02
export const HOLD_MAX = 1960
export const RELEASE_MIN = 5
export const RELEASE_MAX = 42300
export const DUCKING_RANGE_MIN = -70
/** GATE RANGE: -∞ and then this value up to 0 dB. TODO(verify): last step before -∞ */
export const GATE_RANGE_MIN = -72
export const WIDTH_MIN = 1
export const WIDTH_MAX = 90
export const KNEE_MAX = 5
export const DEESSER_FREQ_MIN = 1000
export const DEESSER_FREQ_MAX = 12500

/**
 * Parameter values a type starts with. GATE, COMPRESSOR, COMPANDER and DE-ESSER: the RM p62
 * screenshots. TODO(verify): DUCKING and EXPANDER values, and whether changing the type keeps
 * the current values instead.
 */
const TYPE_DEFAULTS: Record<DynType, Partial<DynamicsState>> = {
  GATE: { threshold: -26, range: -56, attack: 0, hold: 2.33, decay: 304 },
  DUCKING: { threshold: -26, range: -20, attack: 0, hold: 2.33, decay: 304 },
  COMPRESSOR: { threshold: -8, ratio: RATIO_INDEX(2.5), attack: 30, release: 229, outGain: 0, knee: 2 },
  EXPANDER: { threshold: -26, ratio: RATIO_INDEX(2.5), attack: 1, release: 229, outGain: 0, knee: 2 },
  'COMPANDER-H': { threshold: -10, ratio: RATIO_INDEX(3.5), attack: 1, release: 229, outGain: 0, width: 6 },
  'COMPANDER-S': { threshold: -10, ratio: RATIO_INDEX(3.5), attack: 1, release: 229, outGain: 0, width: 6 },
  'DE-ESSER': { threshold: -8, freq: 2000, deType: 'HPF', q: 1.6 },
}

export function createDynamics(type: DynType): DynamicsState {
  return {
    on: false,
    type,
    threshold: -26,
    range: -56,
    attack: 0,
    hold: 2.33,
    decay: 304,
    release: 229,
    ratio: RATIO_INDEX(2.5),
    outGain: 0,
    knee: 2,
    width: 6,
    freq: 2000,
    deType: 'HPF',
    q: 1.6,
    keyIn: 'SELF POST EQ', // lit on the RM p63 screenshot
    keyFilter: { type: null, q: 0.7, freq: 80 }, // RM p62 screenshot
    ...TYPE_DEFAULTS[type],
  }
}

/** Type buttons (RM p62): the new type starts from its own values. ON and KEY IN stay. */
export function setDynType(dyn: DynamicsState, type: DynType): void {
  if (dyn.type === type) return
  Object.assign(dyn, TYPE_DEFAULTS[type], { type })
}

export type DynParam = 'threshold' | 'range' | 'attack' | 'hold' | 'decay' | 'ratio' | 'release' | 'outGain' | 'knee' | 'width' | 'freq' | 'deType' | 'q'

/** Knobs of the PARAMETER area per type, left to right (RM p62 screenshots). */
export function dynParams(type: DynType): DynParam[] {
  switch (type) {
    case 'GATE':
    case 'DUCKING':
      return ['threshold', 'range', 'attack', 'hold', 'decay']
    case 'COMPRESSOR':
    case 'EXPANDER':
      return ['threshold', 'ratio', 'attack', 'release', 'outGain', 'knee']
    case 'COMPANDER-H':
    case 'COMPANDER-S':
      return ['threshold', 'ratio', 'attack', 'release', 'outGain', 'width']
    case 'DE-ESSER':
      return ['threshold', 'freq', 'deType', 'q']
  }
}

export const PARAM_CAPTION: Record<DynParam, string> = {
  threshold: 'THRESHOLD',
  range: 'RANGE',
  attack: 'ATTACK',
  hold: 'HOLD',
  decay: 'DECAY',
  ratio: 'RATIO',
  release: 'RELEASE',
  outGain: 'OUTGAIN',
  knee: 'KNEE',
  width: 'WIDTH',
  freq: 'FREQ',
  deType: 'TYPE',
  q: 'Q',
}

/** KEY IN FILTER area and SOURCE button: GATE and DUCKING (RM p62). */
export function hasKeyIn(type: DynType): boolean {
  return type === 'GATE' || type === 'DUCKING'
}

/** KEY IN CUE button: shown with the KEY IN area. TODO(verify): other types */
export function hasKeyCue(type: DynType): boolean {
  return hasKeyIn(type)
}

export function thresholdMin(type: DynType): number {
  return type === 'GATE' ? GATE_THRESHOLD_MIN : DYN_THRESHOLD_MIN // RM p299
}

/** OUTGAIN range: input Dynamics 1 0 to +18 dB, the others -18 to +18 dB (RM p299). TODO(verify): RM prints "+8" */
export function outGainMin(input: boolean, d: 0 | 1): number {
  return input && d === 0 ? 0 : -18
}

/** Time knobs move on a log scale, about 160 steps over the range. TODO(verify): step table */
function timeStep(v: number, detents: number, fine: boolean, min: number, max: number): number {
  const r = Math.pow(max / min, 1 / (fine ? 640 : 160))
  return Number(clamp(v * Math.pow(r, detents), min, max).toPrecision(3))
}

export function turnDynParam(dyn: DynamicsState, p: DynParam, detents: number, fine: boolean, input: boolean, d: 0 | 1): void {
  switch (p) {
    case 'threshold':
      dyn.threshold = clamp(dyn.threshold + detents, thresholdMin(dyn.type), 0)
      return
    case 'range': {
      if (dyn.type === 'DUCKING') {
        dyn.range = clamp(dyn.range + detents, DUCKING_RANGE_MIN, 0)
        return
      }
      // GATE: -∞, then GATE_RANGE_MIN … 0 dB
      const v = dyn.range === -Infinity ? GATE_RANGE_MIN - 1 : dyn.range
      const n = Math.min(0, v + detents)
      dyn.range = n < GATE_RANGE_MIN ? -Infinity : n
      return
    }
    case 'attack':
      dyn.attack = clamp(dyn.attack + detents, 0, ATTACK_MAX)
      return
    case 'hold':
      dyn.hold = timeStep(dyn.hold, detents, fine, HOLD_MIN, HOLD_MAX)
      return
    case 'decay':
      dyn.decay = timeStep(dyn.decay, detents, fine, RELEASE_MIN, RELEASE_MAX)
      return
    case 'release':
      dyn.release = timeStep(dyn.release, detents, fine, RELEASE_MIN, RELEASE_MAX)
      return
    case 'ratio': {
      const max = dyn.type.startsWith('COMPANDER') ? RATIO_INDEX(20) : RATIOS.length - 1
      dyn.ratio = clamp(dyn.ratio + detents, 0, max)
      return
    }
    case 'outGain':
      dyn.outGain = clamp(Math.round((dyn.outGain + detents * (fine ? 0.1 : 0.5)) * 10) / 10, outGainMin(input, d), 18)
      return
    case 'knee':
      dyn.knee = clamp(dyn.knee + detents, 0, KNEE_MAX)
      return
    case 'width':
      dyn.width = clamp(dyn.width + detents, WIDTH_MIN, WIDTH_MAX)
      return
    case 'freq':
      dyn.freq = logStep(dyn.freq, detents, fine, DEESSER_FREQ_MIN, DEESSER_FREQ_MAX)
      return
    case 'deType':
      if (detents !== 0) dyn.deType = detents > 0 ? 'BPF' : 'HPF'
      return
    case 'q':
      dyn.q = logStep(dyn.q, detents, fine, 0.1, 10)
      return
  }
}

/** Times as shown on the knobs: "2.33m", "304m", seconds above 1 s. TODO(verify): second format */
export function formatTime(ms: number): string {
  if (ms >= 1000) return (ms / 1000).toFixed(ms >= 10000 ? 1 : 2)
  return `${ms < 10 ? ms.toFixed(2) : ms < 100 ? ms.toFixed(1) : ms.toFixed(0)}m`
}

export function formatRatio(i: number): string {
  const r = RATIOS[i]
  return r === Infinity ? '∞:1' : `${r}:1`
}

function formatFreqK(f: number): string {
  return f >= 1000 ? `${(f / 1000).toFixed(3)}k` : f.toFixed(0)
}

/** Value under a parameter knob (RM p62 screenshots). */
export function formatDynParam(dyn: DynamicsState, p: DynParam): string {
  switch (p) {
    case 'threshold':
      return String(dyn.threshold)
    case 'range':
      return dyn.range === -Infinity ? '-∞' : String(dyn.range)
    case 'attack':
      return String(dyn.attack)
    case 'hold':
      return formatTime(dyn.hold)
    case 'decay':
      return formatTime(dyn.decay)
    case 'release':
      return formatTime(dyn.release)
    case 'ratio':
      return formatRatio(dyn.ratio)
    case 'outGain':
      return dyn.outGain.toFixed(1)
    case 'knee':
      return dyn.knee === 0 ? 'Hard' : String(dyn.knee)
    case 'width':
      return String(dyn.width)
    case 'freq':
      return formatFreqK(dyn.freq)
    case 'deType':
      return dyn.deType
    case 'q':
      return dyn.q.toFixed(1)
  }
}

/** Knob position of a parameter, 0 … 1. */
export function dynParamPos(dyn: DynamicsState, p: DynParam, input: boolean, d: 0 | 1): number {
  const lin = (v: number, a: number, b: number) => (v - a) / (b - a)
  const log = (v: number, a: number, b: number) => Math.log(v / a) / Math.log(b / a)
  switch (p) {
    case 'threshold':
      return lin(dyn.threshold, thresholdMin(dyn.type), 0)
    case 'range':
      return dyn.range === -Infinity ? 0 : lin(dyn.range, dyn.type === 'DUCKING' ? DUCKING_RANGE_MIN : GATE_RANGE_MIN, 0)
    case 'attack':
      return lin(dyn.attack, 0, ATTACK_MAX)
    case 'hold':
      return log(dyn.hold, HOLD_MIN, HOLD_MAX)
    case 'decay':
      return log(dyn.decay, RELEASE_MIN, RELEASE_MAX)
    case 'release':
      return log(dyn.release, RELEASE_MIN, RELEASE_MAX)
    case 'ratio':
      return dyn.ratio / (RATIOS.length - 1)
    case 'outGain':
      return lin(dyn.outGain, outGainMin(input, d), 18)
    case 'knee':
      return dyn.knee / KNEE_MAX
    case 'width':
      return lin(dyn.width, WIDTH_MIN, WIDTH_MAX)
    case 'freq':
      return log(dyn.freq, DEESSER_FREQ_MIN, DEESSER_FREQ_MAX)
    case 'deType':
      return dyn.deType === 'HPF' ? 0.25 : 0.75
    case 'q':
      return log(dyn.q, 0.1, 10)
  }
}

/**
 * Static input/output response drawn in the dynamics graph (RM p61-63), in dB.
 * TODO(verify): the drawn shapes of DUCKING, COMPANDER and DE-ESSER, and the soft knee width.
 */
export function dynResponse(dyn: DynamicsState, x: number): number {
  const t = dyn.threshold
  const ratio = RATIOS[dyn.ratio]
  const compress = (v: number) => (v <= t ? v : t + (ratio === Infinity ? 0 : (v - t) / ratio))
  switch (dyn.type) {
    case 'GATE':
      return x < t ? x + dyn.range : x
    case 'DUCKING':
      return x >= t ? x + dyn.range : x
    case 'COMPRESSOR': {
      const w = dyn.knee * 3 // soft knee width in dB
      if (w > 0 && Math.abs(x - t) < w / 2) {
        const slope = ratio === Infinity ? 0 : 1 / ratio
        return x + ((slope - 1) * (x - t + w / 2) ** 2) / (2 * w) + dyn.outGain
      }
      return compress(x) + dyn.outGain
    }
    case 'EXPANDER':
      return x >= t ? x : ratio === Infinity ? -Infinity : t + (x - t) * ratio
    case 'COMPANDER-H':
    case 'COMPANDER-S': {
      const low = t - dyn.width
      if (x >= t) return compress(x) + dyn.outGain
      if (x >= low) return x + dyn.outGain
      return low + (x - low) * ratio + dyn.outGain
    }
    case 'DE-ESSER':
      return x
  }
}

/** Channels offered as KEY IN SOURCE: the block of eight holding the channel (RM p62 *1, p63). */
export function keyInBlock(id: string): string[] {
  const list = isInput(id) ? INPUT_IDS : OUTPUT_IDS
  const i = list.indexOf(id)
  const start = Math.floor(Math.max(0, i) / 8) * 8
  return list.slice(start, start + 8)
}

/** Copy/paste and COMPARE work between processors of the same type (OM p26). */
export function canPasteDyn(buf: DynamicsState | null, dest: DynamicsState): buf is DynamicsState {
  return buf !== null && buf.type === dest.type
}

/** DEFAULT: the processor back to its initial values (RM p61). */
export function defaultDyn(ch: ChannelState, id: string, d: 0 | 1): void {
  ch.dynamics[d] = createChannel(id).dynamics[d]
}
