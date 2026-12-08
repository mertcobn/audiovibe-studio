// Assignable functions of the USER DEFINED keys (RM p199-203), USER DEFINED knobs (RM p204-205)
// and assignable encoders (RM p207), as listed in the manual tables. A function has parameter 1
// choices, each with optional parameter 2 choices.

import { DCA_COUNT, MATRIX_COUNT, MIX_COUNT } from './ids'

export interface FnDef {
  name: string
  p1: { name: string; p2?: string[] }[]
}

const range = (prefix: string, from: number, to: number, pad = 0) => Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${String(from + i).padStart(pad, '0')}`)
const CH72 = range('CH', 1, 72)
const MIX = range('MIX', 1, MIX_COUNT)
const MTRX = range('MTRX', 1, MATRIX_COUNT)
const STIN_LR = range('ST IN ', 1, 8).flatMap((s) => [`${s}L`, `${s}R`])
const STIN = range('ST IN ', 1, 8)

/** Channel lists *1)-*6) of RM p203 (CL5). */
export const LIST: Record<string, string[]> = {
  '1': [...CH72, ...STIN_LR, ...MIX, ...MTRX, 'ST L', 'ST R', 'MONO'],
  '2': [...CH72, ...STIN, ...MIX, ...MTRX, 'STEREO', 'MONO(C)'],
  '3': [...MIX, ...MTRX, 'ST L', 'ST R', 'MONO'],
  '4': [...CH72, ...STIN, ...MIX, ...MTRX, 'STEREO', 'MONO(C)', ...range('DCA', 1, DCA_COUNT)],
  '5': ['SELECTED CH', ...CH72, ...STIN_LR],
}

const one = (name: string, p1: string[] = ['-']): FnDef => ({ name, p1: p1.map((n) => ({ name: n })) })
const withP2 = (name: string, p1: string[], p2: string[]): FnDef => ({ name, p1: p1.map((n) => ({ name: n, p2 })) })

/** USER DEFINED key functions (RM p199-203), in the manual's order. */
export const KEY_FUNCTIONS: FnDef[] = [
  one('NO ASSIGN'),
  one('ALTERNATE FUNCTION', ['LATCH', 'UNLATCH']),
  one('AUTOMIXER', ['group a OVERRIDE ON', 'group a PRESET ON', 'group b OVERRIDE ON', 'group b PRESET ON', 'group c OVERRIDE ON', 'group c PRESET ON']),
  one('BRIGHTNESS', ['BANK CHANGE']),
  withP2('CH ON', ['SPECIFIC CH'], LIST['4']),
  { name: 'CH SELECT', p1: [{ name: 'INC' }, { name: 'DEC' }, { name: 'SPECIFIC CH', p2: LIST['1'] }] },
  {
    name: 'CUE',
    p1: [{ name: 'OUTPUT' }, { name: 'CLEAR CUE' }, { name: 'SPECIFIC CH', p2: LIST['2'] }, { name: 'CUE MODE' }, { name: 'CUE INTERRUPTION' }, { name: 'FADER CUE RELEASE' }],
  },
  withP2('DANTE INPUT PATCH LIB', ['DIRECT RECALL'], range('LIBRARY #', 0, 10, 3)),
  one('DCA ROLL-OUT', ['LAST DCA SEL', ...range('DCA', 1, DCA_COUNT)]),
  {
    name: 'EDITOR CONTROL',
    p1: [
      { name: 'MASTER' },
      { name: 'SENDS ON FADER' },
      { name: 'OVERVIEW', p2: ['CH 1-16', 'CH17-32', 'CH33-48', 'CH49-64', 'CH65-72', 'ST IN', 'MIX1-16', 'MIX17-24', 'MATRIX', 'STEREO/MONO', 'DCA'] },
      { name: 'Custom fader bank', p2: ['A1', 'A2', 'B1', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6'] },
      { name: 'SELECTED CHANNEL' },
      { name: 'LIBRARY', p2: ['DYNAMICS LIBRARY', 'INPUT EQ LIBRARY', 'OUTPUT EQ LIBRARY', 'EFFECT LIBRARY', 'GEQ LIBRARY', 'INPUT CH LIBRARY', 'OUTPUT CH LIBRARY', 'PEQ LIBRARY'] },
      { name: 'PREMIUM RACK LIBRARY', p2: ['Portico5033 LIBRARY', 'Portico5043 LIBRARY', 'U76 LIBRARY', 'Opt-2A LIBRARY', 'EQ-1A LIBRARY', 'DynamicEQ LIBRARY', 'Buss Comp 369 LIBRARY'] },
      { name: 'PATCH EDITOR', p2: ['INPUT PATCH', 'OUTPUT PATCH', 'INPUT INSERT PATCH', 'OUTPUT INSERT PATCH', 'DIRECT OUT PATCH', 'PATCH LIST'] },
      { name: 'RACK EDITOR', p2: ['RACK', 'GEQ 1-16', 'EFFECT 1-8', ...range('PREMIUM ', 1, 8).flatMap((p) => [`${p}A`, `${p}B`])] },
      { name: 'METER', p2: ['INPUT METER', 'OUTPUT METER'] },
      { name: 'GROUP/LINK', p2: ['DCA GROUP', 'MUTE GROUP', 'CHANNEL LINK', 'OUTPUT CHANNEL LINK'] },
      { name: 'SCENE', p2: ['SCENE MEMORY', 'RECALL SAFE', 'Fade time', 'FOCUS RECALL'] },
    ],
  },
  one('EFFECT BYPASS', [...range('EFFECT RACK', 1, 8), ...range('PREMIUM RACK', 1, 8).flatMap((p) => [`${p}A`, `${p}B`])]),
  one('FADER BANK SNAPSHOT'),
  one('GAIN KNOB FUNCTION', ['LATCH', 'UNLATCH']),
  one('GEQ FREQ BANK', ['INC', 'DEC']),
  withP2('GPI OUT', ['LATCH', 'UNLATCH'], range('PORT', 1, 5)),
  one('HELP'),
  one('HOME', ['SELECTED CH VIEW', 'OVERVIEW', 'TOGGLE']),
  one('METER', ['PEAK HOLD ON', 'SURROUND METER']),
  {
    name: 'MIDI',
    p1: [
      { name: 'PROGRAM CHANGE', p2: range('PGM ', 1, 128) },
      { name: 'CONTROL CHANGE', p2: [...range('CC ', 1, 31), ...range('CC ', 33, 95), ...range('CC ', 102, 119)] },
      { name: 'NOTE ON', p2: Array.from({ length: 128 }, (_, i) => `NOTE ON ${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][i % 12]}${Math.floor(i / 12) - 2} (${i})`) },
    ],
  },
  {
    name: 'MONITOR',
    p1: [
      { name: 'OUTPUT' },
      { name: 'SELECTED CH ASSIGN' },
      { name: 'DIMMER ON' },
      { name: 'SOURCE SELECT', p2: ['STEREO L/R', 'MONO (C)', 'LCR', 'PB OUT', 'OMNI1-2', 'OMNI3-4', 'OMNI5-6', 'OMNI7-8', 'DEFINE'] },
      { name: 'SURROUND SOURCE SELECT', p2: ['MIX1-6', 'EXT5.1 1', 'EXT5.1 2', 'EXT5.1 3', 'EXT ST 1', 'EXT ST 2', 'EXT ST 3', 'EXT ST 4', ...range('MIX', 1, 23).filter((_, i) => i % 2 === 0).map((m, i) => `${m}/${2 * i + 2}`), 'MATRIX1/2', 'MATRIX3/4', 'MATRIX5/6', 'MATRIX7/8', 'STEREO', 'MONO', 'PB OUT'] },
      { name: 'SURROUND DOWN-MIX', p2: ['STEREO MONO'] },
      { name: 'SURROUND SPEAKER', p2: ['SOLO', 'L', 'R', 'C', 'Ls', 'Rs', 'LFE'] },
    ],
  },
  one('MUTE MASTER', [...range('MUTE GROUP ', 1, 8), 'ALL MUTE']),
  one('NUENDO LIVE', ['TRANSPORT', 'PEAK CLEAR', 'ADD MARKER']),
  { name: 'OSCILLATOR', p1: [{ name: 'OSCILLATOR ON' }, { name: 'SELECTED CH ASSIGN' }, { name: 'DIRECT ASSIGN', p2: LIST['1'] }] },
  one('PAGE CHANGE', ['BOOKMARK', 'BOOKMARK with "SEL"', 'PREVIOUS PAGE', 'NEXT PAGE', 'CLOSE POPUP']),
  {
    name: 'RECORDER',
    p1: [
      { name: 'TRANSPORT', p2: ['PLAY/PAUSE', 'STOP', 'FF/NEXT', 'REW/PREVIOUS', 'REC', 'AUTO REC', 'REC & START'] },
      { name: 'DIRECT PLAY', p2: ['NO ASSIGN'] },
    ],
  },
  { name: 'SCENE', p1: [{ name: 'INC RECALL' }, { name: 'DEC RECALL' }, { name: 'DIRECT RECALL', p2: range('SCENE #', 0, 300, 3) }, { name: 'RECALL UNDO' }, { name: 'STORE UNDO' }, { name: 'INC' }, { name: 'DEC' }, { name: 'RECALL' }, { name: 'STORE' }] },
  one('SEND MODE', ['MIX1-16/MIX17-24, MATRIX']),
  withP2('SENDS ON FADER', [...MIX, ...range('MTRX ', 1, MATRIX_COUNT), 'MIX ON FADER', 'MATRIX ON FADER', 'SENDS ON FADER'], ['NORMAL', 'WITH CUE']),
  one('SET BY SEL', ['+48V', 'Ø', 'INSERT ON', 'DIRECT OUT ON', 'PRE SEND', 'TO STEREO', 'TO MONO', 'TO LCR', 'GAIN COMPENSATION']),
  one('SET DEFAULT VALUE'),
  one('SET NOMINAL VALUE'),
  withP2('SURROUND PAN', ['L ON', 'R ON', 'C ON', 'LFE ON', 'Ls ON', 'Rs ON', 'PANNING L', 'PANNING R', 'PANNING Front Center', 'PANNING Ls', 'PANNING Rs', 'PANNING Back', 'PANNING Side L', 'PANNING Side R', 'PANNING Center', 'PANNING TOGGLE'], LIST['5']),
  {
    name: 'TALKBACK',
    p1: [{ name: 'TALKBACK ON', p2: ['LATCH', 'UNLATCH'] }, { name: 'SELECTED CH ASSIGN' }, { name: 'DIRECT ASSIGN', p2: LIST['3'] }, { name: 'DIRECT ASSIGN WITH ON', p2: LIST['3'] }],
  },
  { name: 'TAP TEMPO', p1: [{ name: 'CURRENT PAGE' }, ...range('EFFECT RACK ', 1, 8).map((n) => ({ name: n, p2: ['WITH POPUP', 'WITHOUT POPUP'] }))] },
  withP2('USER DEFINED KEYS', ['BANK SELECT'], ['BANK A', 'BANK B', 'BANK C', 'BANK D', 'PREVIOUS BANK', 'NEXT BANK']),
]

const SEL_CH = ['SELECTED CH']
const L2 = [...SEL_CH, ...CH72, ...STIN, ...MIX, ...MTRX, 'STEREO', 'MONO (C)']
const L3 = [...SEL_CH, ...CH72, ...STIN_LR]
const L4 = [...SEL_CH, ...CH72, ...STIN]
const L13 = [...SEL_CH, ...MIX, ...MTRX, 'STEREO', 'MONO (C)']
const L14 = [...SEL_CH, ...CH72]

/** USER DEFINED knob functions (RM p204-205). EFFECT and PREMIUM RACK list their racks and parameters. */
export const KNOB_FUNCTIONS: FnDef[] = [
  one('NO ASSIGN'),
  withP2('AUTOMIXER', ['WEIGHT'], [...SEL_CH, ...range('Automixer ch', 1, 16)]),
  one('BRIGHTNESS', ['LAMP', 'PANEL', 'SCREEN', 'CH COLOR', 'NAME']),
  one('CUE', ['INPUT PFL TRIM', 'DCA TRIM', 'OUTPUT PFL TRIM', 'CUE LEVEL']),
  withP2('DIRECT OUT LEVEL', ['LEVEL'], L14),
  {
    name: 'DYNAMICS1',
    p1: [
      { name: 'THRESHOLD', p2: L2 },
      { name: 'RANGE', p2: L4 },
      { name: 'RATIO', p2: L2 },
      { name: 'ATTACK', p2: L2 },
      { name: 'HOLD', p2: L4 },
      { name: 'DECAY', p2: L4 },
      { name: 'RELEASE', p2: L2 },
      { name: 'OUTGAIN', p2: L2 },
      { name: 'KNEE', p2: L2 },
      { name: 'WIDTH', p2: L13 },
    ],
  },
  withP2('DYNAMICS2', ['THRESHOLD', 'RATIO', 'FREQUENCY', 'ATTACK', 'RELEASE', 'OUTGAIN', 'KNEE', 'WIDTH'], L4),
  withP2('EFFECT', range('RACK ', 1, 8), range('PARAM ', 1, 32)),
  withP2('EQ', ['ATT', 'LOW Q', 'LOW FREQUENCY', 'LOW GAIN', 'LOW MID Q', 'LOW MID FREQUENCY', 'LOW MID GAIN', 'HIGH MID Q', 'HIGH MID FREQUENCY', 'HIGH MID GAIN', 'HIGH Q', 'HIGH FREQUENCY', 'HIGH GAIN'], L2),
  withP2('EXTERNAL HA', range('GAIN', 1, 8), range('# ', 1, 6)),
  withP2('HPF', ['FREQUENCY'], L4),
  withP2('I/O DEVICE', range('GAIN', 1, 32), range('REMOTE HA #', 1, 8)),
  withP2('INPUT DELAY', ['DELAY TIME'], L3),
  withP2('INPUT GAIN', ['ANALOG GAIN', 'DIGITAL GAIN'], L4),
  one('MIDI CONTROL CHANGE', ['CTRL 1-CTRL 31', 'CTRL 33-CTRL 95', 'CTRL 102-CTRL 119']),
  one('MONITOR', ['DIMMER LEVEL', 'TALKBACK DIMMER LEVEL', 'MONITOR DELAY', 'MONITOR FADER']),
  one('OSCILLATOR', ['LEVEL', 'FREQUENCY', 'LEVEL(EVEN)', 'FREQUENCY(EVEN)', 'HPF', 'LPF', 'WIDTH', 'INTERVAL']),
  withP2('OUTPUT LEVEL', ['LEVEL'], [...MIX, ...MTRX, 'ST L', 'ST R', 'MONO']),
  withP2('OUTPUT PORT', ['DELAY TIME', 'GAIN'], [...range('DANTE', 1, 64), ...range('OMNI', 1, 8), ...[1, 2, 3].flatMap((s) => range(`SLOT${s} `, 1, 16)), 'DIGITAL OUT L', 'DIGITAL OUT R']),
  withP2('PREMIUM RACK', range('PREMIUM ', 1, 8).flatMap((p) => [`${p}A`, `${p}B`]), range('PARAM ', 1, 64)),
  one('RECORDER', ['INPUT GAIN', 'OUTPUT GAIN']),
  one('SCENE', ['SELECT']),
  withP2('TO MIX LEVEL', MIX, L3),
  withP2('TO MATRIX LEVEL', range('MATRIX', 1, MATRIX_COUNT), [...SEL_CH, ...CH72, ...STIN_LR, ...MIX, 'ST L', 'ST R', 'MONO']),
  withP2('TO MIX PAN', range('MIX', 1, 16).filter((_, i) => i % 2 === 0).map((m, i) => `${m}/${2 * i + 2}`), L3),
  withP2('TO MATRIX PAN', ['MATRIX1/2', 'MATRIX3/4', 'MATRIX5/6', 'MATRIX7/8'], [...SEL_CH, ...CH72, ...STIN_LR, ...MIX, 'ST L', 'ST R', 'MONO']),
  withP2('TO ST/MONO', ['PAN/BAL', 'CSR'], [...SEL_CH, ...CH72, ...STIN_LR, ...MIX]),
  one('TOUCH AND TURN'),
]

/** Assignable encoder functions (RM p207): the GAIN/PAN/ASSIGN knob in ASSIGN mode. */
export const ENCODER_FUNCTIONS: string[] = [
  'NO ASSIGN',
  'SELECTED SEND',
  ...range('MIX', 1, MIX_COUNT).map((m) => `${m} SEND`),
  ...range('MATRIX', 1, MATRIX_COUNT).map((m) => `${m} SEND`),
  'HPF FREQUENCY',
  'DYNAMICS1 THRESHOLD',
  'DYNAMICS2 THRESHOLD',
  'DIGITAL GAIN',
  'EQ ATT',
  'INPUT DELAY',
  'DIRECT OUT LEVEL',
  'SURROUND L-R PAN',
  'SURROUND F-R PAN',
  'SURROUND ROUND PAN',
  'SURROUND DIV',
  'SURROUND LFE',
]

/** Short labels on the channel name display in ASSIGN mode (RM p207 PARAMETER 1). */
export function encoderLabel(fn: string): string {
  const m = /^(MIX|MATRIX)(\d+) SEND$/.exec(fn)
  if (m) return `${m[1] === 'MIX' ? 'MIX' : 'MTRX'}${m[2]}`
  const short: Record<string, string> = {
    'NO ASSIGN': '',
    'HPF FREQUENCY': 'HPF',
    'DYNAMICS1 THRESHOLD': 'THRE1',
    'DYNAMICS2 THRESHOLD': 'THRE2',
    'DIGITAL GAIN': 'D.GAIN',
    'EQ ATT': 'ATT',
    'INPUT DELAY': 'DELAY',
    'DIRECT OUT LEVEL': 'D.OUT',
    'SURROUND L-R PAN': 'L/R',
    'SURROUND F-R PAN': 'F/R',
    'SURROUND ROUND PAN': 'L/R and F/R',
    'SURROUND DIV': 'DIV',
    'SURROUND LFE': 'LFE',
  }
  return short[fn] ?? fn
}
