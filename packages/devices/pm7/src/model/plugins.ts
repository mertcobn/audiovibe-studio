// The plug-ins of the RIVAGE PM on the PM7: types, DSP size, inputs and versions (OM p.41-43), parameters and ranges
// (RIVAGE PM Data List, "Plug-in parameters"). Those the CL5 has too keep its parameter names, so its DSP plays them
// (@audiovibe/cl5); the others are in audio/plugDsp.ts. Starting values: the manual's pictures of each window (OM p.266-296)
// where they can be read, else the CL5's; TODO(verify) the rest against a console.

import { defaultParam, effectParams, parseRange, type ParamSpec, type ParamValue } from '@audiovibe/cl5/model/effect'
import { DYN_EQ_RATIOS, PREMIUM_PARAMS } from '@audiovibe/cl5/model/premium'

export type { ParamSpec, ParamValue }
export type Params = Record<string, ParamValue>
export interface PlugParam { name: string; spec: ParamSpec; def: ParamValue; mount?: 'STEREO' | 'DUAL' }
export type PlugTab = 'REVERB' | 'DELAY / MOD' | 'EQ' | 'DYNAMICS' | 'SATURATION'
export const PLUG_TABS: PlugTab[] = ['REVERB', 'DELAY / MOD', 'EQ', 'DYNAMICS', 'SATURATION']

export interface PlugType {
  name: string
  tab: PlugTab
  /** Units of the 384 it takes. */
  size: number
  /** Inputs: one or two; every type has two outputs. */
  ins: 1 | 2
  /** Mounted as DUAL (two independent sides) or STEREO; the others have one version. */
  versions: boolean
  /** TAP TEMPO reaches it. */
  tempo: boolean
  /** Text on its icon. */
  short: string
  /** Not on the CSD-R7 (OM p.41): shown greyed out in the mount window. */
  off?: boolean
  /** Which processor plays it: an effect of the CL5 by type, one of its premium rack, or this package's own. */
  dsp: 'fx' | 'premium' | 'own'
  params: PlugParam[]
}

const q = (name: string, range: string | ParamSpec, def?: ParamValue, mount?: PlugParam['mount']): PlugParam => {
  const spec = typeof range === 'string' ? parseRange(range) : range
  const start = def ?? (spec.kind === 'list' ? spec.values[0] : spec.from <= 0 && spec.to >= 0 ? 0 : spec.from)
  return { name, spec, def: start, ...(mount ? { mount } : {}) }
}
const list = (...values: string[]): ParamSpec => ({ kind: 'list', values })
const ONOFF = list('OFF', 'ON')

/** Parameters of a CL5 effect; the LSH, EQ and HSH bands of its modulation effects are not on the PM. `start`: values of the pictures. */
const fx = (type: string, start: Params = {}, drop = /^(LSH|EQ|HSH) [FGQ]$/): PlugParam[] =>
  effectParams(type).filter((p) => !drop.test(p.name)).map((p) => ({ name: p.name, spec: p.spec, def: start[p.name] ?? defaultParam(type, p) }))
const NONE = /^$/
const prem = (type: keyof typeof PREMIUM_PARAMS): PlugParam[] => PREMIUM_PARAMS[type].map((d) => ({ name: d.name, spec: d.spec, def: d.def, ...(d.mount ? { mount: d.mount } : {}) }))

const NOTE = 'NOTES'
/** Boost and cut of the Dynamic EQ4: finer than the Dynamic EQ's (4.5:1, 2.9:1 and 1.70:1 in the picture, OM p.283). TODO(verify) the steps. */
const RATIOS4 = ['∞:1', '20.0:1', '10.0:1', '8.00:1', '6.00:1', '5.00:1', '4.50:1', '4.00:1', '3.50:1', '3.20:1', '2.90:1', '2.60:1', '2.40:1', '2.20:1', '2.00:1', '1.90:1', '1.80:1', '1.70:1', ...DYN_EQ_RATIOS.slice(DYN_EQ_RATIOS.indexOf('1.60:1'))]
const dynBand = (b: string, freq: number, wide: number, thr: number, ratio: string, speed: string, shelf: boolean): PlugParam[] => [
  q(`${b} ON`, ONOFF, 'ON'), q(`${b} KEY IN`, 'INT, EXT'), q(`${b} KEY IN CUE`, ONOFF, 'OFF'), ...(shelf ? [q(`${b} SHELF`, ONOFF, 'OFF')] : []),
  q(`${b} FREQUENCY`, '20.0 Hz to 20.0 kHz', freq), q(`${b} Q`, '15.0-0.50', wide), q(`${b} THRESHOLD`, '-80.0 to +10.0 dB', thr),
  q(`${b} RATIO`, list(...RATIOS4), ratio), q(`${b} MODE`, 'BELOW, ABOVE', 'ABOVE'), q(`${b} ATK/REL`, 'FAST, SLOW, AUTO', speed),
]
const mbc = (b: string, gain: number, thr: number, attack: number, release: number): PlugParam[] => [
  q(`${b} IN`, ONOFF, 'ON'), q(`${b} CUE`, ONOFF, 'OFF'), q(`${b} GAIN`, '-18.0 to +12.0 dB', gain), q(`${b} THRESH`, '-80.0 to 0.0 dB', thr),
  q(`${b} RATIO`, { kind: 'num', from: 1, to: 20, decimals: 1, unit: ':1', log: true, pre: [], post: [] }, 3.5), q(`${b} ATTACK`, '0.1-120.0 ms', attack), q(`${b} RELEASE`, '5-1000 ms', release),
]
const num = (from: number, to: number, decimals: number, unit = '', log = false, pre: string[] = [], post: string[] = []): ParamSpec => ({ kind: 'num', from, to, decimals, unit, log, pre, post })

/** Programs of the H3000 Live (Data List). L and R SHIFT, cents; L and R DELAY, ms; L and R FEEDBACK, %. TODO(verify) all but 101, the picture's. */
export const H3000_PROGRAMS: Record<string, [number, number, number, number, number, number]> = {
  '101 Layered Shift': [12, -12, 25, 25, 0, 0], '116 Multi Shift': [700, -500, 0, 0, 0, 0], '508 Dual H910 Micro': [9, -9, 10, 15, 0, 0], '514 Just Stereo': [0, 0, 0, 12, 0, 0],
  '515 Magic Air': [6, -6, 18, 26, 15, 15], '518 Micro + Reverb': [9, -9, 30, 40, 45, 45], '519 Micro Pitch Shift': [9, -9, 0, 0, 0, 0], '520 Micro-Reverb': [7, -7, 45, 60, 55, 55],
  '521 Micro Pitch Slap': [9, -9, 110, 125, 10, 10], '528 Real Chorus': [5, -5, 18, 23, 0, 0], '533 Voice Doubler': [8, -10, 22, 32, 0, 0], '731 Mondo Chorus': [14, -14, 16, 28, 20, 20],
  '763 Moving Vocal Spread': [10, -10, 12, 20, 5, 5], '988 Real Chorus 2': [7, -7, 14, 20, 8, 8], 'Y102 Slap Back': [0, 0, 90, 120, 10, 10], 'Y613 Big Guitar': [10, -14, 20, 35, 0, 0], '000 Clean': [0, 0, 0, 0, 0, 0],
}

const type = (name: string, tab: PlugTab, size: number, ins: 1 | 2, dsp: PlugType['dsp'], params: PlugParam[], o: Partial<PlugType> = {}): PlugType =>
  ({ name, tab, size, ins, dsp, params, short: name, versions: false, tempo: params.some((p) => p.name === 'SYNC'), ...o })
const V = { versions: true, tempo: false }

export const PLUGINS: PlugType[] = [
  type('REV-X', 'REVERB', 6, 2, 'fx', [q('TYPE', 'HALL, ROOM, PLATE'), ...fx('REV-X HALL', { 'REV TIME': 2700, 'INI. DLY': 20, DECAY: 50, 'ROOM SIZE': 28, 'DIFF.': 10, LPF: 5600, 'HI. RATIO': 0.6, 'LO. RATIO': 1.2, 'LO.FREQ': 800 })]),
  type('VSS4HD', 'REVERB', 16, 2, 'own', [], { off: true }),
  type('NonLin2', 'REVERB', 16, 2, 'own', [], { off: true }),
  type('Reverb', 'REVERB', 5, 1, 'fx', [q('TYPE', 'HALL, ROOM, STAGE, PLATE'), ...fx('REVERB HALL')]),
  type('Stereo Reverb', 'REVERB', 6, 2, 'fx', fx('ST REVERB'), { short: 'ST Rev' }),
  type('Early Ref.', 'REVERB', 7, 1, 'fx', fx('EARLY REF.'), { short: 'Early Ref' }),
  type('Gate Reverb', 'REVERB', 7, 1, 'fx', fx('GATE REVERB').map((p) => (p.name === 'TYPE' ? q('TYPE', 'Type-A, Type-B, Type-C, Type-D') : p)), { short: 'Gate Rev' }),

  type('Mono Delay', 'DELAY / MOD', 3, 1, 'fx', fx('MONO DELAY'), { short: 'Mono Dly' }),
  type('Stereo Delay', 'DELAY / MOD', 3, 2, 'fx', fx('STEREO DELAY'), { short: 'ST Dly' }),
  type('Mod.Delay', 'DELAY / MOD', 4, 1, 'fx', fx('MOD.DELAY'), { short: 'Mod.Dly' }),
  type('Delay LCR', 'DELAY / MOD', 4, 1, 'fx', fx('DELAY LCR'), { short: 'Dly LCR' }),
  type('Echo', 'DELAY / MOD', 4, 2, 'fx', fx('ECHO', { 'DELAY L': 176, 'DELAY R': 246, 'FB.DLY L': 246, 'FB.DLY R': 176, 'FB. G L': 50, 'FB. G R': -50, 'L->R FBG': 35, 'R->L FBG': 35, 'HI. RATIO': 0.4, LPF: 6000 })),
  type('Analog Delay', 'DELAY / MOD', 4, 2, 'own', [
    q('BBD', 'A, B, C, D, E'), q('RANGE', list('1-200', '201-600', '601-1000'), '201-600'), q('INPUT', num(0, 10, 1), 5), q('BASS', '-15.0 to +15.0 dB', 0), q('TREBLE', '-15.0 to +15.0 dB', 0),
    q('DELAY', '1.0-1000.0 ms', 400), q('FEEDBACK', num(0, 10, 1), 3), q('FREQUENCY', '0.00-20.00 Hz', 0.5), q('DEPTH', num(0, 10, 1), 0), q('MIX', num(0, 10, 1), 5), q('SYNC', 'OFF/ON'), q('NOTE', NOTE, '1/4'),
  ], { short: 'Analog' }),
  type('Chorus', 'DELAY / MOD', 4, 2, 'fx', fx('CHORUS')),
  type('Flange', 'DELAY / MOD', 4, 2, 'fx', fx('FLANGE')),
  type('Symphonic', 'DELAY / MOD', 5, 2, 'fx', fx('SYMPHONIC')),
  type('Dyna.Flange', 'DELAY / MOD', 2, 2, 'fx', fx('DYNA.FLANGE'), { short: 'DynFlng' }),
  type('Dyna.Phaser', 'DELAY / MOD', 2, 2, 'fx', fx('DYNA.PHASER'), { short: 'DynPhas' }),
  type('Phaser', 'DELAY / MOD', 2, 2, 'fx', fx('PHASER')),
  type('Max100', 'DELAY / MOD', 1, 2, 'own', [q('SPEED', '0.10-10.00 Hz', 0.5), q('MODE', '1, 2, 3, 4', '4'), q('FOOT', ONOFF, 'ON'), q('SYNC', 'OFF/ON'), q('NOTE', NOTE, '1/4')]),
  type('Dual Phaser', 'DELAY / MOD', 1, 2, 'own', [
    q('LFO1 RATE', '0.067-20.000 Hz', 0.5), q('LFO1 SHAPE', 'SINE, SQUARE'), q('LFO2 RATE', '0.111-20.000 Hz', 1), q('LFO2 SHAPE', 'SINE, SQUARE'), q('A ON', ONOFF, 'ON'), q('A DEPTH', num(1, 10, 1), 5), q('A FEEDBACK', num(1, 10, 1), 3),
    q('B ON', ONOFF, 'ON'), q('B DEPTH', num(1, 10, 1), 5), q('B FEEDBACK', num(1, 10, 1), 3), q('B SWEEP', 'LFO1, LFO2'), q('B PHASE', 'NORM, REV'), q('MODE', '1, 2, 3, 4'),
    q('SYNC 1', 'OFF/ON'), q('NOTE 1', NOTE, '1/4'), q('SYNC 2', 'OFF/ON'), q('NOTE 2', NOTE, '1/4'),
  ], { tempo: true, short: 'Dual Ph' }),
  type('Vintage Phaser', 'DELAY / MOD', 2, 2, 'own', [
    q('SPEED', '0.10-10.00 Hz', 0.5), q('MANUAL', num(0, 10, 1), 5), q('DEPTH', num(0, 10, 1), 5), q('FEEDBACK', num(0, 10, 1), 3), q('COLOR', num(0, 10, 1), 5), q('MODE', '1, 2'), q('STAGE', '4, 6, 8, 10, 12, 16', '10'), q('FOOT', ONOFF, 'ON'), q('SYNC', 'OFF/ON'), q('NOTE', NOTE, '1/4'),
  ], { short: 'Vintage' }),
  type('HQ.Pitch', 'DELAY / MOD', 4, 1, 'fx', fx('HQ.PITCH')),
  type('Dual Pitch', 'DELAY / MOD', 4, 1, 'fx', fx('DUAL PITCH'), { short: 'Dual Pit' }),
  type('H3000 Live', 'DELAY / MOD', 12, 2, 'own', [
    q('PROGRAM', list(...Object.keys(H3000_PROGRAMS))), q('MIX', '0-100%', 100), q('MOD', '0-100%', 0), q('L SHIFT', num(-1200, 1200, 0, 'c'), 12), q('L DELAY', '0.0-1400.0 ms', 25), q('L FEEDBACK', '0-100%', 0),
    q('R SHIFT', num(-1200, 1200, 0, 'c'), -12), q('R DELAY', '0.0-1400.0 ms', 25), q('R FEEDBACK', '0-100%', 0),
  ], { short: 'H3000' }),
  type('Tremolo', 'DELAY / MOD', 2, 2, 'fx', fx('TREMOLO')),
  type('Auto Pan', 'DELAY / MOD', 2, 2, 'fx', fx('AUTO PAN')),
  type('Rotary', 'DELAY / MOD', 5, 1, 'fx', fx('ROTARY')),
  type('Ring Mod.', 'DELAY / MOD', 2, 2, 'fx', fx('RING MOD.'), { short: 'RingMod' }),
  type('Mod.Filter', 'DELAY / MOD', 2, 2, 'fx', fx('MOD.FILTER'), { short: 'Mod.Filt' }),
  type('Dyna.Filter', 'DELAY / MOD', 2, 2, 'fx', fx('DYNA.FILTER'), { short: 'DynFilt' }),

  type('RupertEQ773', 'EQ', 3, 2, 'own', [
    q('LC', 'OFF, 50, 80, 160, 300'), q('LF GAIN', '-16.0 to +16.0 dB', 0), q('LF FREQ', 'OFF, 35, 60, 110, 220', '110'), q('MF GAIN', '-18.0 to +18.0 dB', 0), q('MF FREQ', 'OFF, 360, 700, 1.6k, 3.2k, 4.8k, 7.2k', '1.6k'),
    q('HF GAIN', '-18.0 to +18.0 dB', 0), q('DRIVE', num(0, 10, 1), 0), q('EQL', ONOFF, 'ON'),
  ], V),
  type('RupertEQ810', 'EQ', 3, 2, 'own', [
    q('LF IN', ONOFF, 'ON'), q('LF FREQ', '33, 56, 95, 160, 270', '95'), q('LF GAIN', '-16.0 to +16.0 dB', 0), q('LMF IN', ONOFF, 'ON'), q('LMF x3', ONOFF, 'OFF'), q('LMF FREQ', '40-400 Hz', 200), q('LMF GAIN', '-16.0 to +16.0 dB', 0), q('LMF Q', num(0.9, 3, 2), 1.5),
    q('HF IN', ONOFF, 'ON'), q('HF FREQ', '3.3k, 4.7k, 6.8k, 10k, 15k', '10k'), q('HF GAIN', '-16.0 to +16.0 dB', 0), q('HMF IN', ONOFF, 'ON'), q('HMF x3', ONOFF, 'OFF'), q('HMF FREQ', '600-6000 Hz', 2000), q('HMF GAIN', '-16.0 to +16.0 dB', 0), q('HMF Q', num(0.9, 3, 2), 1.5),
    q('TRANS', 'MIC, LINE', 'LINE'), q('DRIVE', '-20.0 to +20.0 dB', 0), q('HPF', 'OFF, 36, 60, 105, 185, 330'), q('LPF', 'OFF, 16k, 12k, 8.2k, 5.6k, 3.9k'), q('ALL EQ', ONOFF, 'ON'),
  ], V),
  type('Portico5033', 'EQ', 2, 2, 'premium', prem('Portico5033'), V),
  type('EQ-1A', 'EQ', 3, 2, 'premium', prem('EQ-1A'), V),
  type('Equalizer601', 'EQ', 2, 2, 'fx', fx('EQUALIZER601', { 'LO F': 80, 'MID1 F': 400, 'MID2 F': 800, 'MID3 F': 2500, 'MID4 F': 6300, 'HI F': 12500, ...Object.fromEntries([1, 2, 3, 4].map((k) => [`MID${k} Q`, 1])), ...Object.fromEntries(['LO', 'MID1', 'MID2', 'MID3', 'MID4', 'HI'].map((b) => [`${b} SW`, 'ON'])) }, NONE).map((p) => (p.name === 'LO TYPE' ? q(p.name, 'HPF-2, HPF-1, LSH-1, LSH-2', 'LSH-2') : p.name === 'HI TYPE' ? q(p.name, 'LPF-2, LPF-1, HSH-1, HSH-2', 'HSH-2') : p)), { short: 'EQ601' }),
  type('DynamicEQ', 'EQ', 2, 2, 'premium', prem('Dynamic EQ'), V),
  type('DynamicEQ4', 'EQ', 3, 2, 'own', [
    ...dynBand('A', 160, 3, -34, '4.50:1', 'FAST', true), ...dynBand('B', 500, 5, -36, '2.90:1', 'AUTO', false), ...dynBand('C', 4870, 10, -42, '10.0:1', 'FAST', false), ...dynBand('D', 20000, 5, -30, '1.70:1', 'FAST', true),
  ], { ...V, short: 'DynEQ4' }),

  type('RupertComp754', 'DYNAMICS', 3, 2, 'own', [
    q('IN ADJUST', '-6.0 to +12.0 dB', 0), q('BLEND', '0-100%', 100), q('METER SELECT', 'IN, GR, OUT', 'GR'), q('RESPONSE', 'NORM, FAST'), q('LINK', ONOFF, 'ON', 'STEREO'),
    q('COMP IN', ONOFF, 'ON'), q('COMP THRESHOLD', '-20.0 to +15.0 dB', 0), q('COMP RATIO', list('1.5:1', '2:1', '3:1', '4:1', '6:1'), '2:1'), q('COMP GAIN', '0.0 to 20.0 dB', 0), q('COMP RECOVERY', '400, 800, 1500, AUTO'),
    q('LIMIT IN', ONOFF, 'ON'), q('LIMIT THRESHOLD', '4.0 to 12.0 dB', 12), q('LIMIT RECOVERY', '100, 200, 800, AUTO'), q('LIMIT ATTACK', 'FAST, SLOW'),
  ], { ...V, short: 'Comp754' }),
  type('RupertComp830', 'DYNAMICS', 3, 2, 'own', [
    q('HPF ON', ONOFF, 'OFF'), q('HPF FREQ', '20-400 Hz', 80), q('LPF ON', ONOFF, 'OFF'), q('LPF FREQ', '1.00 kHz-20.0 kHz', 10000), q('MF ON', ONOFF, 'OFF'), q('MF FREQ', '60-600 Hz', 200), q('MF x10', ONOFF, 'OFF'), q('MF GAIN', '-12.0 to +12.0 dB', 0),
    q('COMP IN', ONOFF, 'ON'), q('THRESHOLD', '-52.0 to 0.0 dB', -20), q('RATIO', num(1.5, 20, 1, ':1', true, [], ['∞']), 2), q('ATTACK', '0.20-73.00 ms', 10), q('RELEASE', num(100, 2000, 0, 'ms', true), 400), q('AUTO RELEASE', ONOFF, 'OFF'), q('GAIN', '0.0 to 20.0 dB', 0),
  ], { ...V, short: 'Comp830' }),
  type('Portico5043', 'DYNAMICS', 2, 2, 'premium', prem('Portico5043'), V),
  type('Portico5045', 'DYNAMICS', 2, 2, 'own', [
    q('ENGAGE', ONOFF, 'ON'), q('DETECT', 'RMS, PEAK'), q('TIME CONSTANT', 'A, B, C, D, E, F', 'B'), q('THRESHOLD', '-42.0 to -12.0 dB', -30), q('DEPTH', '0.0 to -20.0 dB', -10),
  ], V),
  type('U76', 'DYNAMICS', 3, 2, 'premium', prem('U76'), V),
  type('Opt-2A', 'DYNAMICS', 4, 2, 'premium', prem('Opt-2A'), V),
  // DUAL is the Comp276 of two channels, STEREO the Comp276S
  type('Comp276', 'DYNAMICS', 2, 2, 'fx', [...fx('COMP276S', { INPUT: -20, OUTPUT: 0, RATIO: '4:1', ATTACK: 1, RELEASE: 100 }).map((p) => (p.name === 'RATIO' ? { ...p, spec: list('2:1', '4:1', '8:1', '12:1', '20:1') } : p)), q('METER', 'GR, -10, -20, OFF')], V),
  type('BussComp369', 'DYNAMICS', 3, 2, 'premium', prem('Buss Comp 369'), { ...V, short: 'Comp369' }),
  type('MBC4', 'DYNAMICS', 3, 2, 'own', [
    q('XOVER LOW', '20.0 Hz to 20.0 kHz', 80), q('XOVER MID', '20.0 Hz to 20.0 kHz', 1000), q('XOVER HIGH', '20.0 Hz to 20.0 kHz', 8000),
    ...mbc('LOW', -1.4, -34, 20, 100), ...mbc('LOW MID', 0, -24, 10, 50), ...mbc('HIGH MID', -1.5, -29.4, 3, 20), ...mbc('HIGH', 2, -33, 1.5, 10), q('MASTER', '-18.0 to +12.0 dB', 0), q('KNEE', '0-5', 2), q('FLAVOUR', 'VCA, OPTO'), q('HARMO', ONOFF, 'ON'),
  ], V),

  type('Distortion', 'SATURATION', 2, 1, 'fx', fx('DISTORTION'), { short: 'Dist.' }),
  type('Amp Simulate', 'SATURATION', 3, 1, 'fx', fx('AMP SIMULATE', {}, NONE), { short: 'Amp Sim' }),
  type('OpenDeck', 'SATURATION', 4, 2, 'fx', [
    ...fx('OPENDECK', { 'REC LVL': 0, 'REPR LVL': 0 }),
    // what its meters show; the range of the VU ADJUST knob, the dBFS of 0 VU: TODO(verify)
    q('MONITOR', 'RECORD, REPRO', 'REPRO'), q('VU ADJUST', ONOFF, 'OFF'), q('0VU', '-30.0 to 0.0 dB', -20),
  ]),
]
const byName = new Map(PLUGINS.map((p) => [p.name, p]))
export const plugType = (name: string): PlugType | undefined => byName.get(name)

/** MIX BAL of the send effects: how much of the output is the effect. Processors with a sound of their own have none. */
export const MIX_BAL = 'MIX BAL'
const PERCENT = parseRange('0-100%')
const withBalance = (t: PlugType) => t.dsp === 'fx' && !/^(Equalizer601|Comp276|OpenDeck)$/.test(t.name)
/** The knobs a mounted plug-in turns, MIX BAL with them. */
export const plugParams = (t: PlugType, version: string): PlugParam[] => [...t.params.filter((p) => !p.mount || p.mount === version), ...(withBalance(t) ? [{ name: MIX_BAL, spec: PERCENT, def: 100 }] : [])]
export const plugDefaults = (t: PlugType, version: string): Params => Object.fromEntries(plugParams(t, version).map((p) => [p.name, p.def]))

/** The CL5 effect behind a plug-in and what it is set to. */
export function effectOf(t: PlugType, p: Params, version: string): string {
  switch (t.name) {
    case 'REV-X': return `REV-X ${p.TYPE}`
    case 'Reverb': return `REVERB ${p.TYPE}`
    case 'Stereo Reverb': return 'ST REVERB'
    case 'Gate Reverb': return /[CD]$/.test(String(p.TYPE)) ? 'REVERSE GATE' : 'GATE REVERB'
    case 'Comp276': return version === 'DUAL' ? 'COMP276' : 'COMP276S'
    case 'HQ.Pitch': return 'HQ.PITCH'
  }
  return t.name.toUpperCase()
}
/** The premium processor of the CL5 behind one. */
export const PREMIUM_OF: Record<string, string> = { DynamicEQ: 'Dynamic EQ', BussComp369: 'Buss Comp 369', Portico5033: 'Portico5033', Portico5043: 'Portico5043', U76: 'U76', 'Opt-2A': 'Opt-2A', 'EQ-1A': 'EQ-1A' }
/** Its type line in the rack: 'RupertEQ810 Du', 'Portico5043 Dual' (OM p.263). */
export const typeLine = (t: PlugType, version: string) => (t.versions ? (t.name === 'Comp276' ? (version === 'DUAL' ? 'Comp276' : 'Comp276S') : `${t.name} ${version === 'DUAL' ? 'Dual' : 'St'}`) : t.name)
