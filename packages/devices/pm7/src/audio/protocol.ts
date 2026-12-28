// The messages and node layout of the PM7 mixer worklet (pm7Worklet.ts), shared with the main thread.
// No side effects: the worklet imports it.

import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import type { Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import type { Pcm } from './tape'
import type { RackWires, UnitMeter, UnitProc } from './rackEngine'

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
/** The PHONES the headphones are in, L, R, as the hosts of an insert, after the VIRTUAL ones (rackEngine.ts). */
export const PHONES0 = N_NODES + 12
/** OMNI OUT 1-8, AES/EBU OUT, the Dante ports, then the outputs of the racks on TWINLANe (model/patch.ts outputSources). */
export const JACKS = 12 + 144 + 192
/** Jack sources after the VIRTUAL ones: DIRECT OUT of each channel. */
export const DIRECT0 = N_NODES + VIRTUAL.length
/** Where the peaks of a node are taken: after the head amp (a bus: its sum), digital gain, filters, EQ, dynamics 1, 2, delay (= before the fader). */
export const POINTS = 7
/** KEY IN of a processor: a node (its signal after the EQ), its own signal before or after its EQ, or an input port. */
export const KEY_PRE = -1
export const KEY_POST = -2
export const KEY_PORT = -3

/** Inputs of the worklet that are no feeds: a port with settings of its own (`ports`), the USB recorder's playback L, R, a side of a rack unit (`sides`). */
export const V_PORT = 1000
export const V_TAPE = 2000
export const V_RACK = 3000
/** An input port's own settings: what it sums (with gains), SILK, HPF. */
export interface PortStage { sum: [number, number][]; silk: NodeProc['silk']; filter: Biquad[] }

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
  /** DIRECT OUT taken at: 0 PRE FILTER … 4 PRE FADER, 5 after the inserts at POST ON, -1 none. After the fader it is one of those two with the fader in its gain. */
  direct: number
  /** Which of PRE FILTER, EQ, DYN1, DYN2 (of a bus: DELAY) a send takes. */
  points: boolean[]
}

/** Per channel: STEREO A L, R, STEREO B L, R, then the 84 buses. */
export const STRIP_STRIDE = 4 + BUSES
/** Per MIX: STEREO A L, R, STEREO B L, R, then the matrices. */
export const MIX_STRIDE = 4 + N_MATRICES
/** Per side of STEREO A, B: the matrices. */
export const ST_STRIDE = N_MATRICES
/** What is mixed for MONITOR and CUE: a row over all nodes for each of VIRTUAL but TALKBACK. */
export const TAPS = VIRTUAL.length - 1
/** Input ports heard outside the channels: DIRECT IN 1-16 of the monitor, INPUT TO TALKBACK, RTA A and B. */
export const AUX_TALK = 16
export const AUX_RTA = 17
export const AUX = 19

/** One of MONITOR A, B (OM p.36): DELAY → DIMMER ON CUE → the cue in its place → OUT MODE → EQ → dimmers (the level is in `virtual`). */
export interface MonitorProc { delay: number; dimCue: number; cue: boolean; mode: 'LR+C DOWNMIX' | 'MONO' | 'LCR'; center: boolean; eq: Biquad[]; dim: number }
/** OSCILLATOR: `freq` and `level` of the odd and even channels; WIDTH and INTERVAL in seconds; what it plays into. */
export interface OscProc { mode: string; level: number[]; freq: number[]; filter: Biquad[]; width: number; interval: number; nodes: number[]; taps: number[] }
/** A signal the RTA looks at: a node (`eq`: after its EQ), a row of the taps or an aux input. */
export interface RtaSource { from: 'node' | 'tap' | 'aux'; i: number; eq?: boolean }

/** The levels (model/gains.ts), linear. */
export interface WorkletGains {
  power: boolean
  /** DIRECT OUT level of every channel. */
  direct: Float32Array
  /** Per channel and bus: a send from before the fader, 1 PRE FILTER … 5 PRE FADER, which a POST FADER delay does not reach; 0 after it. */
  before: Uint8Array
  /** The same of MIX, then of the four sides of STEREO, per matrix. */
  beforeOut: Uint8Array
  /** KEY IN CUE: the processor whose key is heard on CUE A, through its KEY IN FILTER. */
  keyCue: { node: number; dyn: number; gain: number; filter: Biquad[] } | null
  /** What the RTA reads: nothing, one signal or two. */
  rta: RtaSource[]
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
  /** Cue of channels before their filters: row, channel, gain. */
  raw: [number, number, number][]
  /** DIRECT IN in the monitors: aux input, row, gain. */
  aux: [number, number, number][]
  monitors: MonitorProc[]
  /** CUE A, B: CUE OUT MODE and EQ. */
  cues: { mono: boolean; eq: Biquad[] }[]
  /** PHONES A or B (`from` 0, 1), the one the headphones are in: level, whether the cue plays, the points after the delay, CENTER CH. */
  phones: { from: number; gain: number; cue: boolean; monPost: boolean; cuePost: boolean; center: boolean }
  /** TALKBACK: gains of the jack and of INPUT TO TALKBACK (0 off, negative with Ø), whether it is on, its nodes, what DIM LEVEL leaves of theirs, the rows it is a source of. */
  talk: { on: boolean; jack: number; input: number; jackHpf: Biquad[]; inputHpf: Biquad[]; silk: NodeProc['silk']; nodes: number[]; dim: number; taps: number[] }
  /** USB recorder: what its L and R record, the two GAINs, the channels its L and R play into, whether CUE A and B hear its input or its playback. */
  usb: { from: number[]; gain: [number, number]; into: [number, 0 | 1][]; cue: ('' | 'in' | 'out')[] }
  /** null while it is off. */
  osc: OscProc | null
}

export type ToPm7Worklet =
  /** Per channel: the worklet inputs (feeds) it sums; `keys`: node, processor and feeds of a KEY IN from an input port; `jacks`: PORT-PORT, a jack and its feeds; `aux`: feeds of the aux inputs; `boards`: an OUTBOARD and its side ('o0 1'), and the feeds that come back to it. */
  | { t: 'inputs'; map: number[][]; keys: [number, number, number[]][]; jacks: [number, number[]][]; aux: number[][]; boards: [string, number[]][]
      /** Port settings in the order they are worked out; `outs`: delay (samples) and gain of an output, negative with Ø. */
      ports: PortStage[]; outs: [number, number, number][]; sides: [string, number][] }
  /** Nodes whose processing changed. */
  | { t: 'proc'; list: [number, NodeProc][] }
  | { t: 'gains'; gains: WorkletGains }
  /** The racks: units that changed (null: gone), and all of their patching when any of it did. */
  | { t: 'rack'; units: [string, UnitProc | null][]; wires: RackWires | null }
  /** USB recorder: a song to play (null: none), a place in it (samples), whether it runs, whether it records. */
  | { t: 'tape'; song?: Pcm | null; pos?: number; play?: boolean; record?: boolean }
  /** What the computer plays: 'phones' the headphones; 'stage' rows over the jacks (main L, main R, sub L, sub R). */
  /** rows: speakers L/R, subs L/R over the jacks; stage: one row per channel of output 2, the Rio output stage (engine rioOut.ts). */
  | { t: 'listen'; hear: 'phones' | 'stage'; rows: [number[], number[], number[], number[]]; stage?: number[][] }

/** A piece of what the USB recorder records; `end`: the last one. */
export interface Pm7Piece { t: 'piece'; l: Float32Array; r: Float32Array; end: boolean }

/** Peaks (linear) since the last report. */
export interface Pm7Peaks {
  t: 'meters'
  /** Per node, POINTS of them. */
  nodes: Float32Array
  /** Lowest gain of dynamics 1 and 2 (1 = none). */
  dyn1: Float32Array
  dyn2: Float32Array
  jacks: Float32Array
  /** In the order of VIRTUAL. */
  taps: Float32Array
  /** TALKBACK jack, INPUT TO TALKBACK, OSCILLATOR odd and even. */
  extra: Float32Array
  /** USB recorder: input L, R and playback L, R after their GAINs; the place in the song, and whether it came to its end. */
  usb: Float32Array
  tape: { pos: number; ended: boolean }
  /** The last RTA_SIZE samples of what the RTA reads. */
  waves: Float32Array[]
  /** Of every running unit of the racks (rackParams.ts names them). */
  rack: Record<string, UnitMeter>
}

export const RTA_SIZE = 4096
