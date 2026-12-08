// PROGRAM CHANGE and CONTROL CHANGE pages of the MIDI/GPI screen (RM p168-172) and the
// "Parameters That Can Be Assigned to Control Changes" table of the Data List (RM p275-278).

import type { FnDef } from './userSetupData'

const range = <T>(from: number, to: number, f: (n: number) => T): T[] => Array.from({ length: to - from + 1 }, (_, i) => f(from + i))
const IN = [...range(1, 72, (n) => `CH${n}`), ...range(1, 8, (n) => n).flatMap((n) => [`STIN${n}L`, `STIN${n}R`])]
const CH72 = range(1, 72, (n) => `CH${n}`)
const MIX = range(1, 24, (n) => `MIX${n}`)
const MATRIX = range(1, 8, (n) => `MATRIX${n}`)
const ST_MONO = ['STEREO L', 'STEREO R', 'MONO(C)']
const OUT = [...MIX, ...MATRIX, ...ST_MONO]
const DCA = range(1, 16, (n) => `DCA${n}`)
const RACK8 = range(1, 8, (n) => `RACK${n}`)
const GEQ_AB = range(1, 16, (n) => n).flatMap((n) => [`GEQ RACK${n}A`, `GEQ RACK${n}B`])
const FX_AB = range(1, 8, (n) => n).flatMap((n) => [`EFFECT RACK${n}A`, `EFFECT RACK${n}B`])
const PR_AB = range(1, 8, (n) => n).flatMap((n) => [`PREMIUM RACK${n}A`, `PREMIUM RACK${n}B`])
const HL = (prefix: string, from: number, to: number) => range(from, to, (n) => n).flatMap((n) => [`${prefix} ${n} H`, `${prefix} ${n} L`])
const NONE = ['—']

/** A mode whose parameter 1 entries all share one parameter 2 list. */
const m = (name: string, p1: string[], p2: string[] = NONE): FnDef => ({ name, p1: p1.map((n) => ({ name: n, p2: p2 === NONE ? undefined : p2 })) })
const EQ_BANDS = ['LOW', 'LOW MID', 'HIGH MID', 'HIGH'].flatMap((b) => [`${b} Q`, `${b} FREQ`, `${b} GAIN`])
const PEQ_P1 = [
  'A/B LINK',
  'ON',
  ...range(1, 8, (n) => n).flatMap((n) => [`BAND${n} BYPASS`, `BAND${n} GAIN H`, `BAND${n} GAIN L`, `BAND${n} FREQ`, `BAND${n} Q`]),
  'HPF ON',
  'HPF FREQ',
  'HPF SLOPE',
  'LPF ON',
  'LPF FREQ',
  'LPF SLOPE',
  ...['A', 'B', 'C'].flatMap((x) => [`NOTCH ${x} ON`, `NOTCH ${x} FREQ H`, `NOTCH ${x} FREQ L`, `NOTCH ${x} Q`]),
]
const SEND_P1 = [
  ...range(1, 24, (n) => `MIX${n} ON`),
  ...range(1, 8, (n) => `MATRIX${n} ON`),
  ...range(1, 24, (n) => `MIX${n} POINT`),
  ...range(1, 8, (n) => `MATRIX${n} POINT`),
  ...range(1, 24, (n) => `MIX${n} H`),
  ...range(1, 8, (n) => `MATRIX${n} H`),
  ...range(1, 24, (n) => `MIX${n} L`),
  ...range(1, 8, (n) => `MATRIX${n} L`),
  ...range(1, 12, (n) => `MIX${n * 2 - 1}/${n * 2} PAN`),
  ...range(1, 4, (n) => `MATRIX${n * 2 - 1}/${n * 2} PAN`),
]
const TO_MATRIX_P1 = [
  ...range(1, 8, (n) => `MATRIX${n} POINT`),
  ...range(1, 8, (n) => `MATRIX${n} ON`),
  ...range(1, 8, (n) => `MATRIX${n} LEVEL H`),
  ...range(1, 8, (n) => `MATRIX${n} LEVEL L`),
  ...range(1, 4, (n) => `MATRIX${n * 2 - 1}/${n * 2} PAN`),
]

/** MIDI CONTROL CHANGE window: MODE, PARAMETER1, PARAMETER2 (RM p172, Data List p22-25 = RM p275-278). */
export const CC_FUNCTIONS: FnDef[] = [
  { name: 'NO ASSIGN', p1: [{ name: '-' }] },
  m('BALANCE', ['OUTPUT'], [...MIX, ...MATRIX, 'STEREO L', 'STEREO R']),
  { name: 'CH ON', p1: [{ name: 'INPUT', p2: IN }, { name: 'OUTPUT', p2: OUT }] },
  {
    name: 'CUE',
    p1: [
      ...['OUTPUT', 'CUE MODE', 'SURROUND CUE MODE', 'FADER CUE RELEASE ON', 'INPUT CUE POINT', 'DCA CUE POINT', 'OUTPUT CUE POINT', 'DCA UNITY', 'OUTPUT LEVEL H', 'OUTPUT LEVEL L', 'ACTIVE CUE', 'CLEAR CUE'].map((name) => ({ name })),
      { name: 'SPECIFIC CH', p2: [...IN, ...OUT, ...DCA] },
    ],
  },
  m('DCA', ['ON', 'FADER H', 'FADER L'], DCA),
  m('DIRECT OUT', ['ON'], CH72),
  m('EFFECT', ['BYPASS', 'MIX BALANCE', ...HL('PARAM', 1, 32)], RACK8),
  { name: 'FADER H', p1: [{ name: 'INPUT', p2: IN }, { name: 'OUTPUT', p2: OUT }] },
  { name: 'FADER L', p1: [{ name: 'INPUT', p2: IN }, { name: 'OUTPUT', p2: OUT }] },
  m('GEQ', ['ON A', 'ON B', ...range(1, 31, (n) => `GAIN ${n}A`), ...range(1, 31, (n) => `GAIN ${n}B`)], [...range(1, 16, (n) => `GEQ RACK${n}`), ...RACK8.map((r) => `EFFECT ${r}`)]),
  m('INPUT ATT', ['INPUT'], IN),
  m('INPUT DYNAMICS1', ['ON', 'ATTACK', 'THRESHOLD', 'RANGE', 'HOLD H', 'HOLD L', 'DECAY/RELEASE H', 'DECAY/RELEASE L', 'RATIO', 'KNEE', 'GAIN H', 'GAIN L'], IN),
  m('INPUT DYNAMICS2', ['ON', 'ATTACK', 'THRESHOLD', 'RELEASE H', 'RELEASE L', 'RATIO/TYPE', 'GAIN H', 'GAIN L/Q', 'KNEE/WIDTH', 'FILTER FREQ'], IN),
  m('INPUT EQ', ['ON', ...EQ_BANDS, 'LPF ON', 'LOW TYPE', 'HIGH TYPE'], IN),
  m('INPUT HPF', ['ON', 'FREQ'], IN),
  { name: 'INSERT', p1: [{ name: 'INPUT', p2: CH72 }, { name: 'OUTPUT', p2: OUT }] },
  // TODO(verify): the mode name of this block is not printed in the Data List table (RM p276)
  m('LCR', ['ON', 'CSR'], IN),
  m('MIX/MATRIX SEND', SEND_P1, IN),
  m('MIX TO MATRIX', TO_MATRIX_P1, MIX),
  m('MIX TO STEREO', ['TO STEREO ON', 'TO MONO ON', 'PAN'], MIX),
  {
    name: 'MONITOR',
    p1: [
      { name: 'OUTPUT' },
      { name: 'SOURCE SELECT' },
      { name: 'DEFINE ASSIGN', p2: [...OUT, ...range(1, 4, (n) => `OMNI ${n * 2 - 1}-${n * 2}`), 'PB OUT'] },
      ...['DIMMER ON', 'PHONES LEVEL LINK', 'CUE INTERRUPTION', 'MONO MONITOR', 'MONITOR FADER H', 'MONITOR FADER L', 'DELAY AUTO BYPASS', 'DELAY ON'].map((name) => ({ name })),
    ],
  },
  m('MUTE MASTER', ['ON'], range(1, 8, (n) => `MASTER${n}`)),
  m('OUTPUT ATT', ['OUTPUT'], OUT),
  m('OUTPUT DYNAMICS1', ['ON', 'ATTACK', 'THRESHOLD', 'RELEASE H', 'RELEASE L', 'RATIO', 'GAIN H', 'GAIN L', 'KNEE/WIDTH'], OUT),
  m('OUTPUT EQ', ['ON', ...EQ_BANDS, 'LOW TYPE', 'HIGH TYPE', 'LOW HPF ON', 'HIGH LPF ON'], OUT),
  m('PAN/BALANCE', ['INPUT'], IN),
  m('PEQ', PEQ_P1, [...GEQ_AB, ...FX_AB]),
  m('PHASE', ['INPUT'], IN),
  m('PREMIUM EFFECT A', ['BYPASS', ...HL('PARAM', 1, 64)], RACK8),
  m('PREMIUM EFFECT B', ['BYPASS', ...HL('PARAM', 1, 64)], RACK8),
  m('RECALL SAFE', ['ON'], [...IN, ...OUT, ...GEQ_AB, ...FX_AB, ...PR_AB, ...DCA]),
  m('STEREO TO MATRIX', TO_MATRIX_P1, ST_MONO),
  m('SURROUND MONITOR', ['SOURCE SELECT', '2CH MONITOR ASSIGN', 'DOWNMIX', 'SURROUND SPEAKER SOLO', ...['L', 'R', 'C', 'LFE', 'Ls', 'Rs'].map((s) => `SURROUND SPEAKER ${s}`)]),
  m('SURROUND PAN', ['LR PAN', 'FR PAN', 'FR PAN REVERSE', 'DIV', 'L ON', 'R ON', 'C ON', 'LFE ON', 'Ls ON', 'Rs ON', 'LFE LEVEL H', 'LFE LEVEL L'], ['SELECTED CH', ...IN]),
  m('TO MONO', ['ON'], IN),
  m('TO STEREO', ['ON'], IN),
]

// ---------------------------------------------------------------------------
// CONTROL CHANGE list (RM p171)
// ---------------------------------------------------------------------------

/** Control numbers that can be assigned: 1-31, 33-95, 102-119 (RM p170). */
export const CC_ASSIGNABLE = [...range(1, 31, (n) => n), ...range(33, 95, (n) => n), ...range(102, 119, (n) => n)]
/** Rows of the list: 0-119; 0 and 32 are Bank Select (RM p171 screenshot). TODO(verify) the other fixed rows */
export const CC_ROWS = range(0, 119, (n) => n)
export function ccFixed(no: number): string | null {
  if (no === 0) return 'BANK SELECT MSB'
  if (no === 32) return 'BANK SELECT LSB'
  const fixed: Record<number, string> = { 96: 'DATA INCREMENT', 97: 'DATA DECREMENT', 98: 'NRPN LSB', 99: 'NRPN MSB', 100: 'RPN LSB', 101: 'RPN MSB' }
  return fixed[no] ?? null
}

export interface CcEvent {
  fn: string
  p1: string
  p2: string
}

/**
 * INITIALIZE ALL: the default list. The RM p171 screenshot shows 1-5 = FADER H INPUT CH1-CH5;
 * the rest continue the same way over the assignable numbers. TODO(verify) the factory table
 */
export function defaultCc(no: number): CcEvent {
  const i = CC_ASSIGNABLE.indexOf(no)
  if (i < 0) return { fn: 'NO ASSIGN', p1: '', p2: '' }
  return { fn: 'FADER H', p1: 'INPUT', p2: IN[i] }
}

// ---------------------------------------------------------------------------
// PROGRAM CHANGE list (RM p168-170)
// ---------------------------------------------------------------------------

export type PcType = 'NO ASSIGN' | 'SCENE' | 'EFFECT' | 'PREMIUM RACK'
export const PC_TYPES: PcType[] = ['NO ASSIGN', 'SCENE', 'EFFECT', 'PREMIUM RACK'] // RM p170 1

export interface PcEvent {
  type: PcType
  /** Rack 1-8 for EFFECT and PREMIUM RACK (RM p170 2). */
  dest: number
  /** Scene or library number. */
  lib: number
}

export const PC_NUMBERS = 128
export const SCENE_MAX = 300

/**
 * INITIALIZE ALL: the default list. The RM p169 screenshot shows BANK1 #1-#6 = SCENE 001-006;
 * scene numbers are taken to continue over the channels/banks up to 300. TODO(verify)
 */
export function defaultPc(ch: number, no: number): PcEvent {
  const n = (ch - 1) * PC_NUMBERS + no
  return n <= SCENE_MAX ? { type: 'SCENE', dest: 0, lib: n } : { type: 'NO ASSIGN', dest: 0, lib: 0 }
}

/** Key of a list row: channel (Multi or Single) or bank (Single + BANK) and program number. */
export const pcKey = (ch: number, no: number) => `${ch}:${no}`
