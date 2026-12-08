// RECORDER screen (RM p173-185): USB memory recorder and Nuendo Live. The recorder's input is the
// REC IN L/R output ports and its output the PB OUT L/R input ports (patch.ts). The site has no USB
// flash drive and no Nuendo Live computer (decision 22): the transport does not record or play.

import { MIX_COUNT, MATRIX_COUNT, MONO_INPUT_COUNT, ST_IN_COUNT } from './ids'
import type { PortCategory } from './patch'

export interface RecorderState {
  /** RECORDER INPUT / PLAYBACK OUTPUT GAIN in dB (RM p174 2, 6). */
  inGain: number
  outGain: number
  /** RECORDER INPUT CUE and PLAYBACK OUTPUT CUE: not both at once (RM p174 NOTE). */
  inCue: boolean
  outCue: boolean
  recRate: 96 | 128 | 192 // RM p176 5
  /** PLAY MODE (RM p178 B, C). */
  single: boolean
  repeat: boolean
  /** Display switch: RECORDER INPUT / PLAYBACK OUTPUT fields shown (RM p176 6). */
  showIo: boolean
  titleMode: 'SONG TITLE' | 'FILE NAME'
  nuendo: {
    /** NUENDO LIVE SETUP setup method (RM p184 1). */
    mode: 'NO ASSIGN' | 'DVS' | 'SPECIFIED IP ADDRESS'
    ip: number[]
    recallLink: boolean
    cycle: boolean
    recLock: boolean
  }
}

/** TODO(verify): the GAIN range and the factory values (0.0 on the RM p174 screenshot, 192kbps). */
export const REC_GAIN_MIN = -96
export const REC_GAIN_MAX = 24

export function createRecorder(): RecorderState {
  return {
    inGain: 0,
    outGain: 0,
    inCue: false,
    outCue: false,
    recRate: 192,
    single: true,
    repeat: false,
    showIo: true,
    titleMode: 'SONG TITLE',
    nuendo: { mode: 'NO ASSIGN', ip: [169, 254, 0, 1], recallLink: false, cycle: false, recLock: false },
  }
}

export function toggleRecCue(r: RecorderState, which: 'in' | 'out'): void {
  if (which === 'in') {
    r.inCue = !r.inCue
    if (r.inCue) r.outCue = false
  } else {
    r.outCue = !r.outCue
    if (r.outCue) r.inCue = false
  }
}

/** Gain knob: 0.1 dB per detent, 1 dB coarse. */
export function turnRecGain(v: number, detents: number, fine: boolean): number {
  const n = Math.round((v + detents * (fine ? 0.1 : 1)) * 10) / 10
  return Math.max(REC_GAIN_MIN, Math.min(REC_GAIN_MAX, n))
}

const seq = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i + 1))

/** Sources of the recorder inputs (RM p174 1): MIX, MATRIX, ST L/R, ST L+C, ST R+C, MONO, direct outs. */
export const REC_IN_CATEGORIES: PortCategory[] = [
  { label: 'MIX', ports: seq(MIX_COUNT, (n) => `MIX${n}`) },
  { label: 'MATRIX', ports: seq(MATRIX_COUNT, (n) => `MTRX${n}`) },
  { label: 'ST/MONO', ports: ['STL', 'STR', 'STL+C', 'STR+C', 'MONO'] },
  { label: 'CH1-32', ports: seq(32, (n) => `DO:CH${n}`) },
  { label: 'CH33-64', ports: seq(32, (n) => `DO:CH${n + 32}`) },
  { label: 'CH65-72', ports: seq(MONO_INPUT_COUNT - 64, (n) => `DO:CH${n + 64}`) },
]

/** Channels the recorder outputs can be patched to (RM p174 1, p174 CH SELECT screenshot). */
export const PB_OUT_CATEGORIES: PortCategory[] = [
  { label: 'CH1-32', ports: seq(32, (n) => `CH${n}`) },
  { label: 'CH33-64', ports: seq(32, (n) => `CH${n + 32}`) },
  { label: 'CH65-72', ports: seq(MONO_INPUT_COUNT - 64, (n) => `CH${n + 64}`) },
  { label: 'ST IN', ports: seq(ST_IN_COUNT, String).flatMap((n) => [`STIN${n}L`, `STIN${n}R`]) },
]

/** Recorder input button text: "ST L", "ST L+C", "MIX 1", "CH 5" (direct out). TODO(verify) */
export function recSourceText(src: string | null): string {
  if (!src) return '----'
  const named: Record<string, string> = { STL: 'ST L', STR: 'ST R', 'STL+C': 'ST L+C', 'STR+C': 'ST R+C', MONO: 'MONO' }
  if (named[src]) return named[src]
  let m: RegExpExecArray | null
  if ((m = /^MIX(\d+)$/.exec(src))) return `MIX ${m[1]}`
  if ((m = /^MTRX(\d+)$/.exec(src))) return `MTRX ${m[1]}`
  if ((m = /^DO:CH(\d+)$/.exec(src))) return `CH ${m[1]}`
  return src
}
