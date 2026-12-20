// The messages and node layout of the DM7 mixer worklet (dm7Worklet.ts), shared with the main thread.
// No side effects: the worklet imports it.

import type { Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import type { ReverbSettings } from '@audiovibe/cl5/dsp/reverbDsp'
import type { FxSettings } from '@audiovibe/cl5/dsp/fxTypes'
import type { PremiumSettingsParams } from '@audiovibe/cl5/dsp/premiumDsp'

/** An FX rack as the CL5's sound code runs it (audio/rackParams.ts). */
export type FxRun = { kind: 'rev'; settings: ReverbSettings } | { kind: 'fx'; settings: FxSettings }
import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'

export const N_STRIPS = 120
export const N_MIXES = 48
export const N_MATRICES = 12
export const MIX0 = N_STRIPS
export const ST_L = MIX0 + N_MIXES
export const ST_R = ST_L + 1
export const MATRIX0 = ST_R + 1
/** STEREO B L/R (Reference Manual, ST Mode and LCR Mode): a second stereo bus, after the matrices. */
export const STB_L = MATRIX0 + N_MATRICES
export const STB_R = STB_L + 1
export const N_NODES = STB_R + 1
/** Output sources that are not mix nodes (a jack's source, model/patch.ts OUTPUT_SOURCES): MONITOR A/B L/R, CUE A L/R. */
export const MONA_L = N_NODES
export const MONA_R = N_NODES + 1
export const MONB_L = N_NODES + 2
export const MONB_R = N_NODES + 3
export const CUE_L = N_NODES + 4
export const CUE_R = N_NODES + 5
/** CUE B L/R: the cued signal on the CUE B bus (channels set to CUE B or A+B). */
export const CUE_BL = N_NODES + 6
export const CUE_BR = N_NODES + 7
/** MONITOR A/B METER OUT L/R (block diagram): the monitor signal before MONITOR LEVEL. */
export const MONA_ML = N_NODES + 8
export const MONA_MR = N_NODES + 9
export const MONB_ML = N_NODES + 10
export const MONB_MR = N_NODES + 11
/** OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4, then DANTE OUT 1-64 (model/patch.ts DANTE_OUTS, the Rio OUTPUTs). */
export const N_JACKS = 18 + 64

/** Processing of one channel (params.ts): null keeps a channel's. */
export interface StripProc {
  invert: boolean
  /** HPF. */
  pre: Biquad[]
  /** Dynamics 1 (gate) and 2 (compressor). */
  gate: DynSettings | null
  eq: { gain: number; bands: Biquad[] }
  dyn: DynSettings | null
}

/** The levels (model/gains.ts) as flat arrays. */
export interface WorkletGains {
  /** Per channel: L, R, then 48 MIX sends. */
  strips: number[]
  /** Per MIX: L, R, out, then 12 matrix sends. */
  mixes: number[]
  /** STEREO L out, R out, then 12 matrix sends. */
  stereo: number[]
  /** MATRIX 1-12 out. */
  matrices: number[]
  /** STEREO B L out, R out, and 1 when it is set to MONO (both sides carry L + R). */
  stereoB: number[]
  /** Source node of each jack (a MIX, STEREO L/R or MATRIX node), or -1 off. */
  jacks: number[]
  phones: number
  /** MONITOR (RM p.225): PHONES source (-1 STEREO, else a MIX node), cued channel (-1 none), CUE gain, AFL, mono, dimmer gain. */
  mon: {
    /** MONITOR A's and B's DEFINE: output nodes (MIX, MATRIX, ST_L/ST_R, STB_L/STB_R), post fader; L nodes left, R right, others both.
     * `sel`: the monitor the PHONES hear (0 A, 1 B); `outA`/`outB`: each MONITOR OUT's level (0 with Output off). */
    srcsA: number[]; srcsB: number[]; sel: number; outA: number; outB: number; cue: number; cueGain: number; cuePost: boolean; cueA: number; cueB: number; mono: boolean; dim: number
    /** A cued DCA: its member channels (PFL), else []. */
    cueStrips: number[]
    /** A cued output: a MIX node, ST_L (STEREO A L/R), STB_L (STEREO B L/R), else -1. Pre fader (PFL). */
    cueNode: number
  }
  /** OSCILLATOR (RM p.235): 0 off, sine (type 0) or pink noise (1), into the MIX buses / STEREO it is assigned to. */
  osc: { gain: number; type: number; freq: number; mixes: number[]; st: number }
  /** TALKBACK (RM p.243): 0 while off; source 0 the TALKBACK jack (a test voice: no microphone here), n INPUT n (the `inputs` map's last row). */
  /** TALKBACK: `jacks` 1 where the Talkback Output field sends it (OMNI OUT 1-16, AES/EBU OUT, in N_JACKS order). */
  tb: { gain: number; src: number; mixes: number[]; st: number; jacks: number[] }
  /** RTA (audio/rta.ts): the channel it analyses, -1 off. */
  rta: number
}

/** Per channel: L, R, 48 MIX sends, STEREO B L, R. */
export const STRIP_STRIDE = 4 + N_MIXES
/** Per MIX: L, R, out, 12 matrix sends, STEREO B L, R. */
export const MIX_STRIDE = 5 + N_MATRICES

export type ToDm7Worklet =
  /** Per channel: the worklet inputs (feeds) it sums; one more row: the talkback INPUT's feeds. */
  | { t: 'inputs'; map: number[][] }
  | { t: 'proc'; strips: (StripProc | null)[] }
  | { t: 'gains'; gains: WorkletGains }
  /**
   * RACK: FX 1-16 (fed from MIX `src`, out × ret), `returns` per channel the FX output (L = 2r, R = 2r+1)
   * it takes or -1, Premium inserts on channels, GEQ/PEQ on nodes (`gain`: PEQ ATT).
   */
  | { t: 'rack'; fx: ({ run: FxRun; src: number; ret: number } | null)[]; returns: number[]; premium: ({ type: string; params: PremiumSettingsParams; ch: number } | null)[]; geq: { node: number; biquads: Biquad[]; gain: number }[] }
  /** What the computer plays: 'phones' the DM7's phones; 'stage' rows over the jacks (main L, main R, sub L, sub R). */
  | { t: 'listen'; hear: 'phones' | 'stage'; rows: [number[], number[], number[], number[]] }

/** Peaks (linear) since the last report. */
export interface Dm7Peaks {
  t: 'meters'
  /** Per channel: in, before its processing. */
  stripIn: number[]
  /** Per node: level after its processing (before the fader). */
  nodes: number[]
  /** Per channel: lowest gate and compressor gain (linear, 1 = none). */
  gate: number[]
  comp: number[]
  jacks: number[]
  /** STEREO L/R after the fader. */
  stereo: [number, number]
  /** CUE A L/R (the cue bus, 0 while nothing is cued) and the selected MONITOR L/R. */
  cue: [number, number]
  mon: [number, number]
  /** LOUDNESS METER of STEREO A: Momentary and Short-Term, LUFS. */
  loud: [number, number]
  /** RTA bands, dBFS (audio/rta.ts RTA_FREQS); empty while off. */
  rta: number[]
}
