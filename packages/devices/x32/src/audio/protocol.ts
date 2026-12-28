// The messages and node layout of the X32 mixer worklet (x32Worklet.ts), shared with the main thread.
// No side effects: the worklet imports it.

import type { Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import type { FxRun } from './fxParams'

export type { FxRun }
/** FX slots: 1-4 fed by a bus and returned on FX RTN 1L-4R (strips 40-47), 5-8 inserts. */
export const N_FX = 8
export const FX_RTN0 = 40

export interface X32Options {
  inputs: number
}

export const N_STRIPS = 48
export const N_BUSES = 16
export const N_MATRICES = 6
export const MAIN_L = N_STRIPS + N_BUSES
export const MAIN_R = MAIN_L + 1
export const MAIN_C = MAIN_L + 2
export const MATRIX0 = MAIN_L + 3
export const N_NODES = MATRIX0 + N_MATRICES
/** OUT 1-16, AUX OUT 1-6, MONITOR L/R. */
export const N_JACKS = 24

/** Processing of one node (params.ts): null keeps a node's. */
export interface NodeProc {
  invert: boolean
  /** Low cut (strips), before the gate. */
  pre: Biquad[]
  gate: DynSettings | null
  eq: { gain: number; bands: Biquad[] }
  dyn: DynSettings | null
  /** HOME config/dyn: compressor before the EQ; insert after the compressor (else before the EQ). */
  dynPre?: boolean
  insPost?: boolean
  /** Compressor parallel mix, 0-1 (1: all compressed). */
  mix?: number
  /** Channel delay in samples (0: off). */
  delay?: number
  /** What keys the gate and the compressor: a node (its IN/LC signal), or -1 the channel itself. */
  gateKey?: number
  dynKey?: number
  /** Key Solo: the gate's (1) or the compressor's (2) key plays on the solo bus, through its filter. */
  keySolo?: 0 | 1 | 2
  keyFilter?: Biquad | null
}

/** Tap points of a node (model/gains.ts TAP): after the low cut, before and after the EQ, before the fader. */
export const N_TAPS = 4

/** The levels (model/gains.ts) as flat arrays. */
export interface WorkletGains {
  /** Per strip: L, R, mono, solo, then 16 sends: 20 numbers a strip. */
  strips: number[]
  /** Per strip and mix bus (48 × 16): the tap its send leaves the strip at. */
  sendTaps: number[]
  /** Per strip: its direct out (after the fader). Per node: 0 while muted (taps with +M). */
  direct: number[]
  nodeOn: number[]
  /** Per bus: L, R, mono, out, solo, then 6 matrix sends: 11 a bus. */
  buses: number[]
  /** Main L out, main R out, main solo, then 6 matrix sends. */
  main: number[]
  /** Main C out, solo. */
  mainC: number[]
  /** Matrix 1-6 out. */
  matrices: number[]
  /** Matrix 1-6 into the solo bus (0 not soloed). */
  matSolo: number[]
  /** Source node of each jack: a node index for a bus/main/matrix out, -1 monitor L, -2 monitor R, -3 off. */
  jacks: number[]
  /** Per jack: its tap point (4: after the fader), whether the source's mute mutes it, its delay in samples. */
  jackTaps: number[]
  jackMute: boolean[]
  jackDelay: number[]
  /** Per FX 1-4: the bus (0-15) that feeds its left and right side (-1: it is an insert) and that bus's
   * output gain into it. */
  fxSrc: number[]
  fxIn: number[]
  fxSrcR: number[]
  fxInR: number[]
  /** Per strip and bus (64): the insert FX slot 0-7, or -1. */
  inserts: number[]
  soloActive: boolean
  /** Per strip: plays the USB player's left (0) or right (1) side, or -1 (aux 7/8 source USBL/USBR). */
  usb: number[]
  /** Oscillator (UM 7.10.3): level (linear, 0 off), nodes it plays into, type 0 sine 1 pink 2 white, Hz. */
  osc: { gain: number; nodes: number[]; type: number; freq: number }
  /** USB recorder: the two taps it records (jack source encoding) and its input trim (linear). */
  rec: { src: [number, number]; tap: [number, number]; mute: [boolean, boolean]; trim: number }
  monitor: number
  phones: number
  monitorMono: boolean
  /** What the monitor plays while nothing is soloed: MON_SOURCES index (0 off, 1 LR, 2 LR+C, 3 LR before
   * the fader, 4 LR after it, 5 aux 5/6, 6 aux 7/8), its trim (linear) and the monitor's delay (samples). */
  monSource: number
  monTrim: number
  monDelay: number
  /** RTA (output 2): the nodes it hears (one, or main L and R) and their tap; [-1] the monitor, [-2] the
   * solo bus while anything is soloed, else the monitor. */
  rta: { nodes: number[]; tap: number }
}

export const STRIP_STRIDE = 20
export const BUS_STRIDE = 11

export type ToX32Worklet =
  /** Per strip: the worklet inputs (feeds) it sums; per jack: the feeds it carries straight through. */
  | { t: 'inputs'; map: number[][]; jacks: number[][] }
  | { t: 'proc'; nodes: (NodeProc | null)[] }
  | { t: 'gains'; gains: WorkletGains }
  /** Effect settings per slot (null keeps a slot's). */
  | { t: 'fx'; slots: (FxRun | null)[] }
  /**
   * What the computer plays: 'phones' the X32's phones; 'stage' rows over the jacks (main L, main R, sub L, sub R).
   */
  | { t: 'listen'; hear: 'phones' | 'stage'; rows: [number[], number[], number[], number[]] }
  /** USB recorder: record on/off (chunks come back as X32UsbChunk). */
  | { t: 'usbRec'; on: boolean }
  /** USB player: a new file (l, r) from `pos` samples, or the transport only. */
  | { t: 'usbPlay'; playing: boolean; l?: Float32Array; r?: Float32Array; pos?: number }

/** Recorded audio (about a second, L and R), and the player's position, from the worklet. */
export interface X32UsbChunk {
  t: 'usbChunk'
  l: Float32Array
  r: Float32Array
}
export interface X32UsbPos {
  t: 'usbPos'
  /** Samples played; ended: the file played to its end. */
  pos: number
  ended: boolean
}
export type FromX32Worklet = X32Peaks | X32UsbChunk | X32UsbPos

/** Peaks (linear) since the last report: strips in/out, gate and comp gain, nodes out, jacks. */
export interface X32Peaks {
  t: 'meters'
  stripIn: number[]
  /** Per node: level after its processing (before the fader). */
  nodes: number[]
  /** Per node: lowest gate gain and compressor gain (linear, 1 = none). */
  gate: number[]
  comp: number[]
  /** Per jack: its level. */
  jacks: number[]
  /** Main L/R after the fader, monitor L/R. */
  mainOut: [number, number]
  /** The solo bus L/R. */
  solo: [number, number]
  /** USB recorder input and player output, L/R. */
  rec: [number, number]
  play: [number, number]
}

