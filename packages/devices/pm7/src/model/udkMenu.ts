// What USER DEFINED keys and knobs can be given (OM p.361-363, p.367-371), as the four columns of their windows: FUNCTION and
// PARAMETER1-3. An assignment is those words with | between. Left out are the functions of parts this console does not have here:
// surround and DSP MIRRORING.

import { songTitles } from '../recorder'
import { AUTO_CH } from './rackState'
import { CHANNELS, DCAS, MATRICES, MIXES, MUTE_GROUPS } from './state'

type Tree = { [word: string]: Tree | string[] | null }
const run = (word: string, n: number) => Array.from({ length: n }, (_, i) => `${word} ${i + 1}`)
const each = (words: string[], sub: Tree[string] = null): Tree => Object.fromEntries(words.map((w) => [w, sub]))
const BAYS = ['L', 'C', 'R']
const CH = run('CH', CHANNELS)
const MIX = run('MIX', MIXES)
const MTX = run('MATRIX', MATRICES)
const ST = ['STEREO A', 'STEREO B']
const at = (list: string[]): Tree => ({ 'SELECTED CH': BAYS, ...each(list) })
const [IN, IN_MIX, BUS, ALL] = [at(CH), at([...CH, ...MIX]), at([...MIX, ...MTX, ...ST]), at([...CH, ...MIX, ...MTX, ...ST])]
const DYN = ['THRESHOLD', 'RANGE', 'RATIO', 'FREQUENCY', 'ATTACK', 'HOLD', 'DECAY', 'RELEASE', 'OUTGAIN', 'KNEE', 'Q']
const TRIMS = ['INPUT PFL TRIM', 'DCA TRIM', 'OUTPUT PFL TRIM', 'CUE LEVEL']

export const KNOB_TREE: Tree = {
  'NO ASSIGN': null,
  'INPUT GAIN': each(['ANALOG GAIN', 'DIGITAL GAIN'], IN),
  'TO STEREO': each(['PAN/BAL', 'CSR'], IN_MIX),
  'TO MIX LEVEL': each(MIX, IN), 'TO MATRIX LEVEL': each(MTX, IN_MIX), 'TO MIX PAN/BAL': each(MIX, IN), 'TO MATRIX PAN/BAL': each(MTX, IN_MIX),
  'DYNAMICS 1': each(DYN, ALL), 'DYNAMICS 2': each(DYN, IN), DELAY: { 'DELAY TIME': ALL },
  EQ: Object.fromEntries(['Q', 'FREQUENCY', 'GAIN'].flatMap((k) => Array.from({ length: 8 }, (_, i) => [`BAND${i + 1} ${k}`, i < 4 ? ALL : BUS]))),
  FILTER: each(['HPF FREQ', 'LPF FREQ'], ALL),
  BRIGHTNESS: each(['LAMP', 'PANEL', 'SCREEN', 'CH COLOR', 'NAME']),
  CUE: each(['CUE A', 'CUE B'], TRIMS),
  MONITOR: { COMMON: ['DIMMER LEVEL', 'TALKBACK DIMMER LEVEL'], 'MONITOR A': ['DELAY', 'FADER'], 'MONITOR B': ['DELAY', 'FADER'] },
  OSCILLATOR: each(['LEVEL', 'SINE2 LEVEL', 'SINE1 FREQUENCY', 'SINE2 FREQUENCY']),
  AUTOMIXER: { WEIGHT: run('AUTOMIXER CH', AUTO_CH) },
}
/** GPI OUT (OM p.384); DSP MIRRORING is not for the CSD-R7. */
export const GPO_TREE: Tree = {
  'NO ASSIGN': null,
  'CUE ACTIVE': each(['CUE ON', 'DCA ONLY', 'INPUT ONLY', 'OUTPUT ONLY'], ['A', 'B']),
  'USER DEF. KEY ACTIVE IND.': { 'SPECIFIC NUMBER': run('USER DEFINED KEY', 12) },
}
const run8 = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1))
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** The control numbers that can be given (OM p.379); 0 and 32 are Bank Select. */
export const CC_LAST = 119
export const CC_NUMBERS = Array.from({ length: CC_LAST + 1 }, (_, i) => i).filter((n) => (n >= 1 && n <= 31) || (n >= 33 && n <= 95) || n >= 102)
/**
 * What a Control Change can move, MODE and PARAMETER1-3 (OM p.379-380). The whole list is in a data list that was not found: here are
 * those of the window's picture. TODO(verify) the parameters of buses, DCAs and MUTE MASTER.
 */
const KEYS_ON = (list: string[]) => each(list, ['ON'])
const IN_CC: Tree = { 'FADER H': null, 'FADER L': null, ...KEYS_ON(['CH ON', 'PHASE', 'INSERT1', 'INSERT2', 'DIRECT OUT']), 'PAN/BALANCE': null, ...KEYS_ON(['TO ST A', 'TO ST B']) }
const OUT_CC: Tree = { 'FADER H': null, 'FADER L': null, ...KEYS_ON(['CH ON', 'INSERT1', 'INSERT2']) }
const closed = (word: string, n: number) => Array.from({ length: n }, (_, i) => `${word}${i + 1}`)
export const CC_TREE: Tree = {
  'NO ASSIGN': null, ...each(closed('CH', CHANNELS), IN_CC), ...each(closed('MIX', MIXES), { ...OUT_CC, 'PAN/BALANCE': null, ...KEYS_ON(['TO ST A', 'TO ST B']) }), ...each(MTX, OUT_CC), ...each(ST, { ...OUT_CC, 'PAN/BALANCE': null }),
  ...each(closed('DCA', DCAS), { 'FADER H': null, 'FADER L': null, ...KEYS_ON(['CH ON']) }), 'MUTE MASTER': KEYS_ON(run('MASTER', MUTE_GROUPS)),
}
const STRIPS = [...CH, ...MIX, ...MTX, ...ST]
const DEFINES = run('DEFINE', 8)
const GROUPS = ['CURRENT GROUP', ...run('GROUP', 8)]
const ALLBAYS = ['BAY L', 'BAY C', 'BAY R']
export const KEY_TREE: Tree = {
  'NO ASSIGN': null,
  'ALTERNATE FUNCTION': ['LATCH', 'UNLATCH'],
  AUTOMIXER: [...'ABCDE'].flatMap((g) => [`GROUP ${g} OVERRIDE ON`, `GROUP ${g} PRESET ON`]),
  BRIGHTNESS: { 'BANK SELECT': ['A', 'B', 'C', 'D'] },
  'CH ON': { 'SPECIFIC CH': [...STRIPS, ...run('DCA', DCAS)] },
  'CH SELECT': { INC: null, DEC: null, 'SPECIFIC CH': STRIPS },
  'CONSOLE SHUTDOWN': null,
  CUE: {
    OUTPUT: ['A', 'B'], 'CLEAR CUE': ['CUE A', 'CUE B', 'CUE A+B'], 'SPECIFIC CH': [...STRIPS, ...run('DCA', DCAS)],
    ...each(['CUE MODE', 'CUE INTERRUPTION', 'INPUT CUE POINT', 'DCA CUE POINT', 'OUTPUT CUE POINT'], ['A', 'B']),
  },
  'FADER BANK SNAPSHOT': [...ALLBAYS, 'BAY ALL'],
  'GAIN KNOB FUNCTION': { LATCH: ALLBAYS, UNLATCH: ALLBAYS },
  'GEQ FREQ BANK': { INC: ALLBAYS.slice(0, 2), DEC: ALLBAYS.slice(0, 2) },
  'EVENT LIST': { NEXT: null, PREV: null, 'DIRECT RECALL': Array.from({ length: 9999 }, (_, i) => String(i)), 'ENABLE (MANUAL)': null, ENABLE: null },
  'GPI OUT': { LATCH: run8(8), UNLATCH: run8(8) },
  HOME: { 'SELECTED CH VIEW': ['L', 'C'], OVERVIEW: ['L', 'C'], TOGGLE: ['L', 'C'] },
  METER: ['PEAK HOLD'],
  'MIDI[CS]': { 'PROGRAM CHANGE': run('PGM', 128), 'CONTROL CHANGE': CC_NUMBERS.map((n) => `CC ${n}`), 'NOTE ON': Array.from({ length: 128 }, (_, i) => `${NOTES[i % 12]}${Math.floor(i / 12) - 2}(${i})`) },
  MONITOR: { COMMON: ['DIMMER ON'], 'MONITOR A': ['OUTPUT', ...DEFINES], 'MONITOR B': ['OUTPUT', ...DEFINES] },
  'MUTE MASTER': [...run('MASTER', MUTE_GROUPS), 'ALL MUTE'],
  OSCILLATOR: { ON: null, 'SEL CH ASSIGN': null, 'SPECIFIC CH': [...STRIPS, 'MONITOR AL', 'MONITOR AR', 'MONITOR AC', 'MONITOR BL', 'MONITOR BR', 'MONITOR BC'] },
  'PAGE CHANGE': { BOOKMARK: ['BAY L', 'BAY C'], 'BOOKMARK with "SEL"': ['BAY L', 'BAY C'] },
  RECORDER: { TRANSPORT: ['PLAY', 'PAUSE', 'STOP', 'FF', 'NEXT', 'REW', 'PREVIOUS', 'REC', 'AUTO REC', 'REC & START'], 'DIRECT PLAY': ['NO ASSIGN'] },
  // TODO(verify) whether sub scenes stand in this list too
  SCENE: { 'INC RECALL': null, 'DEC RECALL': null, 'DIRECT RECALL': Array.from({ length: 999 }, (_, i) => `SCENE #${i + 1}.00`) },
  'SENDS ON FADER': { 'MIX ON FADER': each(MIX, ['NORMAL', 'WITH CUE']), 'MATRIX ON FADER': each(MTX, ['NORMAL', 'WITH CUE']), 'SENDS ON FADER': ['NORMAL', 'WITH CUE'] },
  'SET BY SEL': ['SET [+48V]', 'SET [PHASE]', 'SET [INSERT1 ON]', 'SET [INSERT2 ON]', 'SET [DIRECT OUT ON]', 'SET [PRE SEND]', 'SET [TO LCR]', 'SET [GAIN COMPENSATION ON]'],
  'SET DEFAULT VALUE': null, 'SET NOMINAL VALUE': null,
  'TAP TEMPO': run('TEMPO', 4),
  TALKBACK: { LATCH: GROUPS, UNLATCH: GROUPS, 'TALK GROUP': Array.from({ length: 8 }, (_, i) => String(i + 1)) },
}

/** The words of a column once those before it are chosen; empty where the function has none. */
export function udkColumn(tree: Tree, words: string[]): string[] {
  // the songs of the SONGS folder
  if (words.join() === 'RECORDER,DIRECT PLAY') return ['NO ASSIGN', ...songTitles()]
  let at: Tree | string[] | null = tree
  for (const w of words) at = at && !Array.isArray(at) ? at[w] ?? null : null
  return at === null ? [] : Array.isArray(at) ? at : Object.keys(at)
}
/** The assignment as four words, each a word of its column (the first one where it is not). */
export function udkWords(tree: Tree, assign: string): string[] {
  const out: string[] = []
  const words = assign.split('|')
  for (let i = 0; i < 4; i++) {
    const list = udkColumn(tree, out)
    if (!list.length) break
    out.push(list.includes(words[i]) ? words[i] : list[0])
  }
  return out
}
export const isUdk = (tree: Tree, assign: string) => assign === '' || udkWords(tree, assign).join('|') === assign
/** 'CH 3' → 'ch 3', 'STEREO A' → 'st a', 'MATRIX 2' → 'mtx 2'. */
export const stripWord = (w: string) => w.toLowerCase().replace('matrix', 'mtx').replace('stereo', 'st')

/** Functions of the channel strip encoders (OM p.365). */
export const ENCODERS = [
  'PAN/BALANCE', 'ANALOG GAIN', 'DIGITAL GAIN', 'SELECTED SEND', ...run('MIX', MIXES).map((w) => `${w.replace(' ', '')} SEND`), ...run('MATRIX', MATRICES).map((w) => `${w.replace(' ', '')} SEND`),
  'HPF FREQUENCY', 'LPF FREQUENCY', 'DYNAMICS1 THRESHOLD', 'DYNAMICS2 THRESHOLD', 'DELAY', 'SILK TEXTURE',
]
