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
export const VIRTUAL = ['mon a l', 'mon a r', 'mon b l', 'mon b r', 'cue a l', 'cue a r', 'cue b l', 'cue b r', 'mon a c', 'mon b c', 'tb']
/** OMNI OUT 1-8, AES/EBU OUT, then the Dante ports of the Rio OUTPUTs (model/patch.ts outputSources). */
export const JACKS = 12 + 64
/** Jack sources after the VIRTUAL ones: DIRECT OUT of each channel. */
export const DIRECT0 = N_NODES + VIRTUAL.length
/** Where the peaks of a node are taken: after the head amp (a bus: its sum), digital gain, filters, EQ, dynamics 1, 2, delay (= before the fader). */
export const POINTS = 7
/** KEY IN of a processor: a node (its signal after the EQ), its own signal before or after its EQ, or an input port. */
export const KEY_PRE = -1
export const KEY_POST = -2
export const KEY_PORT = -3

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
  /** KEY IN of dynamics 1 and 2: a node, or KEY_PRE, KEY_POST, KEY_PORT. */
  keys: number[]
  /** Its signal after the EQ is kept: it keys another strip, or KEY IN CUE or the RTA reads it. */
  keep: boolean
  /** Samples, and where: 0 PRE HPF … 4 PRE FADER, 5 POST FADER (model/state.ts DELAY_POINTS). */
  delay: number
  delayAt: number
  /** DIRECT OUT taken at: 0 PRE FILTER … 4 PRE FADER, -1 none. After the fader it is PRE FADER with the fader in its gain. */
  direct: number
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
  /** DIRECT OUT level of every channel. */
  direct: Float32Array
  /** Per channel and bus: a send from before the fader, which a POST FADER delay does not reach. */
  before: Uint8Array
  /** KEY IN CUE: the processor whose key is heard on CUE A, through its KEY IN FILTER. */
  keyCue: { node: number; dyn: number; gain: number; filter: Biquad[] } | null
  /** The node the RTA reads, -1 none. */
  rta: number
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
  /** Per channel: the worklet inputs (feeds) it sums; `keys`: node, processor and feeds of a KEY IN from an input port; `jacks`: PORT-PORT, a jack and its feeds. */
  | { t: 'inputs'; map: number[][]; keys: [number, number, number[]][]; jacks?: [number, number[]][] }
  /** Nodes whose processing changed. */
  | { t: 'proc'; list: [number, NodeProc][] }
  | { t: 'gains'; gains: WorkletGains }
  /** What the computer plays: 'phones' PHONES A; 'stage' rows over the jacks (main L, main R, sub L, sub R). */
  | { t: 'listen'; hear: 'phones' | 'stage'; rows: [number[], number[], number[], number[]] }

/** Peaks (linear) since the last report. */
export interface Pm7Peaks {
  t: 'meters'
  /** Per node, POINTS of them. */
  nodes: Float32Array
  /** Lowest gain of dynamics 1 and 2 (1 = none). */
  dyn1: Float32Array
  dyn2: Float32Array
  jacks: Float32Array
  /** MONITOR A, B, CUE A, B: left and right. */
  taps: Float32Array
  /** The last RTA_SIZE samples of the RTA's node, null while it is off. */
  wave: Float32Array | null
}

export const RTA_SIZE = 4096
