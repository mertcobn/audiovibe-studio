// The messages and node layout of the PM7 mixer worklet (pm7Worklet.ts), shared with the main thread.
// No side effects: the worklet imports it.

import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import type { Biquad } from '@audiovibe/cl5/dsp/eqDsp'

export const N_STRIPS = 120
export const N_MIXES = 60
export const N_MATRICES = 24
/** Send buses of a channel: MIX, then MATRIX. */
export const BUSES = N_MIXES + N_MATRICES
/** Nodes: channels 0-119, MIX 120-179, MATRIX 180-203, STEREO A L, R 204, 205, STEREO B L, R 206, 207. */
export const MIX0 = N_STRIPS
export const MATRIX0 = MIX0 + N_MIXES
export const STA_L = MATRIX0 + N_MATRICES
export const N_NODES = STA_L + 4
/** Output sources that are not nodes, numbered after them. */
export const VIRTUAL = ['mon a l', 'mon a r', 'mon b l', 'mon b r', 'cue a l', 'cue a r', 'cue b l', 'cue b r']
/** OMNI OUT 1-8, AES/EBU OUT, then the Dante ports of the Rio OUTPUTs (model/patch.ts outputSources). */
export const JACKS = 12 + 64

/** Processing of one node (audio/params.ts). */
export interface NodeProc {
  /** Digital gain, negative with Ø. */
  gain: number
  /** SILK of the head amp: null off. */
  silk: { red: boolean; texture: number } | null
  /** HPF and LPF. */
  filter: Biquad[]
  eq: Biquad[]
  /** DYNAMICS 1 and 2 (an output has one); `rms`: COMP260's detector. */
  dyn: ({ set: DynSettings; rms: boolean } | null)[]
  /** Samples. */
  delay: number
}

/** Per channel: STEREO A L, R, STEREO B L, R, then the 84 buses. */
export const STRIP_STRIDE = 4 + BUSES
/** Per MIX: STEREO A L, R, STEREO B L, R, then the matrices. */
export const MIX_STRIDE = 4 + N_MATRICES
/** Per side of STEREO A, B: the matrices. */
export const ST_STRIDE = N_MATRICES
/** MONITOR A, B, CUE A, B: each a left and a right row over all nodes. */
export const TAPS = 4

/** The levels (model/gains.ts), linear. */
export interface WorkletGains {
  power: boolean
  strips: Float32Array
  mixes: Float32Array
  stereo: Float32Array
  /** Fader × [ON] of every node (STEREO with its balance). */
  out: Float32Array
  taps: Float32Array
  /** Output level of each VIRTUAL source. */
  virtual: Float32Array
  /** STEREO B set to MONO. */
  mono: boolean
  /** Bus pairs that are stereo: their dynamics turn both sides alike. */
  links: boolean[]
  /** Source of each jack, −1 none. */
  jacks: number[]
  phones: number
  /** TALKBACK: 0 while off, and the buses it goes to (MIX, MATRIX, STEREO A, B). */
  talk: { gain: number; to: boolean[] }
}

export type ToPm7Worklet =
  /** Per channel: the worklet inputs (feeds) it sums. */
  | { t: 'inputs'; map: number[][] }
  /** Nodes whose processing changed. */
  | { t: 'proc'; list: [number, NodeProc][] }
  | { t: 'gains'; gains: WorkletGains }
  /** What the computer plays: 'phones' PHONES A; 'stage' rows over the jacks (main L, main R, sub L, sub R). */
  | { t: 'listen'; hear: 'phones' | 'stage'; rows: [number[], number[], number[], number[]] }

/** Peaks (linear) since the last report. */
export interface Pm7Peaks {
  t: 'meters'
  /** Per node: channels before their filters, buses after [ON] (METERING POINT, OM p.192). */
  nodes: Float32Array
  /** Lowest gain of dynamics 1 and 2 (1 = none). */
  dyn1: Float32Array
  dyn2: Float32Array
  jacks: Float32Array
  /** CUE A L, R. */
  cue: [number, number]
}
