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
}

/** The levels (model/gains.ts) as flat arrays. */
export interface WorkletGains {
  /** Per strip: L, R, mono, solo, then 16 sends: 20 numbers a strip. */
  strips: number[]
  /** Per bus: L, R, mono, out, solo, then 6 matrix sends: 11 a bus. */
  buses: number[]
  /** Main L out, main R out, main solo, then 6 matrix sends. */
  main: number[]
  /** Main C out, solo. */
  mainC: number[]
  /** Matrix 1-6 out. */
  matrices: number[]
  /** Source node of each jack: a node index for a bus/main/matrix out, -1 monitor L, -2 monitor R, -3 off. */
  jacks: number[]
  /** Per FX 1-4: the bus (0-15) that feeds it and that bus's output gain into it. */
  fxSrc: number[]
  fxIn: number[]
  /** Per strip and bus (64): the insert FX slot 4-7, or -1. */
  inserts: number[]
  soloActive: boolean
  monitor: number
  phones: number
  monitorMono: boolean
}

export const STRIP_STRIDE = 20
export const BUS_STRIDE = 11

export type ToX32Worklet =
  /** Per strip: the worklet inputs (feeds) it sums. */
  | { t: 'inputs'; map: number[][] }
  | { t: 'proc'; nodes: (NodeProc | null)[] }
  | { t: 'gains'; gains: WorkletGains }
  /** Effect settings per slot (null keeps a slot's). */
  | { t: 'fx'; slots: (FxRun | null)[] }
  /**
   * What the computer plays: 'phones' the X32's phones; 'stage' rows over the jacks (main L, main R, sub L, sub R).
   */
  | { t: 'listen'; hear: 'phones' | 'stage'; rows: [number[], number[], number[], number[]] }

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
}

