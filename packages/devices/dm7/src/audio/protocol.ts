// The messages and node layout of the DM7 mixer worklet (dm7Worklet.ts), shared with the main thread.
// No side effects: the worklet imports it.

import type { Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import type { ReverbSettings } from '@audiovibe/cl5/dsp/reverbDsp'
import type { FxSettings } from '@audiovibe/cl5/dsp/fxTypes'
import type { PremiumSettingsParams } from '@audiovibe/cl5/dsp/premiumDsp'

/** An FX rack as the CL5's sound code runs it (audio/rackParams.ts). */
export type FxRun = ({ kind: 'rev'; settings: ReverbSettings } | { kind: 'fx'; settings: FxSettings }) & {
  /** Mix Bal., 0-1: how much of the output is the effect (none: all). */
  mix?: number
  /** Only the left side is fed: the Ping Pong Delay starts there. */
  left?: boolean
}
import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import type { Pcm } from './tape'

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
/** The centre of MONITOR A and B and of their METER OUTs. */
export const MONA_C = N_NODES + 12
export const MONB_C = N_NODES + 13
export const MONA_MC = N_NODES + 14
export const MONB_MC = N_NODES + 15
/** OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4, then DANTE OUT 1-64 (model/patch.ts DANTE_OUTS, the Rio OUTPUTs). */
export const N_JACKS = 18 + 64
/** What a CUE bus can take besides the nodes (`mon.cueA` / `cueB`): a channel before its filters, the recorder's input and playback L/R. */
export const CUE_RAW = 1000
export const CUE_REC = 2000
/** … or a channel after everything (an insert or delay after the fader). */
export const CUE_POST = 3000
/** The points of a channel a send or Direct Out takes (model/sendPoint.ts DIRECT_POINTS): Pre Filter … Mid Proc, then Pre Fader, Post Fader, Post ON. */
export const TAP_FADER = 4
export const TAP_POST = 5

/** Processing of one channel (params.ts): null keeps a channel's. */
export interface StripProc {
  invert: boolean
  /** HPF. */
  pre: Biquad[]
  /** Dynamics 1 (gate) and 2 (compressor). */
  gate: DynSettings | null
  eq: { gain: number; bands: Biquad[] }
  dyn: DynSettings | null
  /** The channel whose signal triggers each, -1 its own. */
  key1: number
  key2: number
  /** Delay, samples. */
  delay: number
  /** Where the delay sits (Delay screen, RM p.260): 0 Pre Filter, 1 Pre DYN1, 2 Pre Fader, 3 Post Fader. */
  delayAt?: number
  /** Where the inserts sit: 0 Pre Filter, 1 Pre DYN1, 2 Pre Fader, 3 Post ON. */
  insAt?: number
  /** Its Premium inserts are on. */
  ins: boolean
}

/** The levels (model/gains.ts) as flat arrays. */
export interface WorkletGains {
  /** Per channel: L, R, then 48 MIX sends, STEREO B L, R, 12 MATRIX sends. */
  strips: number[]
  /** Per MIX: L, R, out, then 12 matrix sends. */
  mixes: number[]
  /** STEREO L out, R out, then 12 matrix sends. */
  stereo: number[]
  /** MATRIX 1-12 out. */
  matrices: number[]
  /** STEREO B L out, R out, and 1 when it is set to MONO (both sides carry L + R). */
  stereoB: number[]
  /** Per channel the points its sends and Direct Out take, and the level into an insert after [ON] (model/gains.ts StripGains), null usually. */
  points: (number[] | null)[]
  post: (number | null)[]
  /** Per channel its Direct Out. */
  direct: number[]
  /** Source node of each jack (a MIX, STEREO L/R or MATRIX node), or -1 off. */
  jacks: number[]
  phones: number
  /** MONITOR (RM p.225): the two monitors, PHONES, CUE A and B, dimmer gain. */
  mon: {
    /** MONITOR A's and B's DEFINE: output nodes (MIX, MATRIX, ST_L/ST_R, STB_L/STB_R), post fader; L nodes left, R right, others both.
     * `sel`: the monitor the PHONES hear (0 A, 1 B); `outA`/`outB`: each MONITOR OUT's level (0 with Output off). */
    srcsA: number[]; srcsB: number[]; sel: number; outA: number; outB: number; dims: number[]
    /** MONITOR A, B: delay in ms (its cue's too), Out Mode, Center CH, CUE and COMM Interrupt, Insert ON, and whether STEREO B is the centre. */
    bus: { delay: number; mode: 'DOWNMIX' | 'MONO' | 'LCR'; center: boolean; cueInt: boolean; comm: boolean; ins: boolean }[]
    stbCentre: boolean
    /** PHONES, of the monitor heard: CUE and COMM Interrupt, Center CH, the monitor and the cue taken before the delay, Insert ON. */
    ph: { cueInt: boolean; comm: boolean; center: boolean; monPre: boolean; cuePre: boolean; ins: boolean }
    /** CUE A and CUE B: triples of a source (a node, CUE_RAW + channel or CUE_REC + 0…3), its gain left and right; `level`: the
     * bus's level at CUE OUT and the phones (0 with Output off), `mono`: Out Mode MONO. */
    cueA: CueBus; cueB: CueBus
  }
  /** OSCILLATOR (RM p.239-241): `gain` / `gain2` of the odd and even side (0 off), `type` 0 sine, 1 pink, 2 burst; `nodes` and
   * `chs` it plays into, `mon` 1: MONITOR; HPF and LPF in Hz (0 off), burst width and interval in s. */
  osc: { gain: number; gain2: number; type: number; freq: number; freq2: number; nodes: number[]; chs: number[]; mon: number; hpf: number; lpf: number; width: number; interval: number }
  /** TALKBACK (RM p.243): 0 while off; source 0 the TALKBACK jack (a test voice: no microphone here), n INPUT n (the `inputs` map's last row). */
  /** TALKBACK: `jacks` 1 where the Talkback Output field sends it (OMNI OUT 1-16, AES/EBU OUT, in N_JACKS order). */
  tb: { gain: number; src: number; nodes: number[]; jacks: number[]; hpf: number; dim: number }
  /** COMM Input over the monitor; its feeds are the map's row after the talkback's. */
  comm: { gain: number; hpf: number }
  /** Sub In: per output bus (N_NODES - N_STRIPS) its ATT, 0 without a port; their feeds are the map's last rows. */
  sub: number[]
  /** RECORDER: the nodes its input takes (-1 none), its Gains, the channels its playback goes to (-1 none). */
  rec: { inputs: [number, number]; inGain: number; outs: [number, number]; outGain: number }
  /** Output ports by jack (model/ports.ts): signed gain, delay in ms. */
  out: { gain: number[]; ms: number[] }
  /** RTA (audio/rta.ts): the channel it analyses, -1 off. */
  rta: number
}

/** Per channel: L, R, 48 MIX sends, STEREO B L, R, 12 MATRIX sends. */
export const STRIP_STRIDE = 4 + N_MIXES + N_MATRICES
/** Per MIX: L, R, out, 12 matrix sends, STEREO B L, R. */
export const MIX_STRIDE = 5 + N_MATRICES

export interface CueBus { src: number[]; level: number; mono: boolean }

export type ToDm7Worklet =
  /** Per channel: the worklet inputs (feeds) it sums; then the talkback INPUT's feeds, the COMM input's and one row per Sub In bus. */
  /** `gains`: of each feed (phase and M/S of its port), 1 without. */
  | { t: 'inputs'; map: number[][]; gains?: number[][] }
  | { t: 'proc'; strips: (StripProc | null)[] }
  | { t: 'gains'; gains: WorkletGains }
  /**
   * RACK: FX 1-16 (fed from MIX `src`, out × ret), `returns` per channel the FX output (L = 2r, R = 2r+1)
   * it takes or -1, Premium inserts on channels, GEQ/PEQ on nodes (`gain`: PEQ ATT).
   */
  /** premium `key`: the node its KEY IN EXT hears, -1 none; absent: it has no Key In. */
  | { t: 'rack'; fx: ({ run: FxRun; src: number; ret: number } | null)[]; returns: number[]; premium: ({ type: string; params: PremiumSettingsParams; ch: number; key?: number } | null)[]; geq: { node: number; biquads: Biquad[]; gain: number }[] }
  /** The RECORDER's tape (audio/tape.ts): a song to play (null: none), its place in samples, play and record. */
  | { t: 'tape'; song?: Pcm | null; pos?: number; play?: boolean; record?: boolean }
  /** What the computer plays: 'phones' the DM7's phones; 'stage' rows over the jacks (main L, main R, sub L, sub R). */
  /** rows: speakers L/R, subs L/R over the jacks; stage: one row per channel of output 2, the Rio output stage (engine rioOut.ts). */
  | { t: 'listen'; hear: 'phones' | 'stage'; rows: [number[], number[], number[], number[]]; stage?: number[][] }

/** A piece of what the RECORDER records; `end`: the last one. */
export interface Dm7Piece { t: 'piece'; l: Float32Array; r: Float32Array; end: boolean }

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
  cueB: [number, number]
  mon: [number, number]
  /** MONITOR A L, R, C, MONITOR B L, R, C (the MONITOR screen's meters). */
  mons: number[]
  /** LOUDNESS METER of STEREO A: Momentary and Short-Term, LUFS. */
  loud: [number, number]
  /** TALKBACK and COMM after their gain, the oscillator, the RECORDER's input and playback L/R. */
  talk: number[]
  osc: [number, number]
  rec: number[]
  /** The RECORDER's place in the song, samples, and whether it reached the end since the last report. */
  tape: { pos: number; ended: boolean }
  /** RTA bands, dBFS (audio/rta.ts RTA_FREQS); empty while off. */
  rta: number[]
}
