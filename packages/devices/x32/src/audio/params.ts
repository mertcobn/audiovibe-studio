// The X32 state as the mixer worklet runs it: filters and dynamics per node (the CL5's designs), the
// levels as flat gain arrays, and which engine feeds each strip sums. Pure: the tests run it.

import { biquadMag, designEq, type EqBandParams } from '@audiovibe/cl5/dsp/eqDsp'
import { keyFilterBiquad, type DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import { dbToGain, mixGains, type MixGains, type TapSource } from '../model/gains'
import { oscFreq, oscGain, oscNode } from '../model/osc'
import { fxRun, type FxRun } from './fxParams'
import { FX_RTN0 } from './protocol'
import { AUXES, CHANNELS, factorySource, OSC_TYPES, RATIOS, type Dyn, type Eq, type EqType, type Gate, type Key, type X32State } from '../model/state'
import { BUS_STRIDE, MAIN_C, MAIN_L, MAIN_R, MATRIX0, N_NODES, N_STRIPS, STRIP_STRIDE, type NodeProc, type WorkletGains } from './protocol'

const TYPE: Record<EqType, EqBandParams['type']> = { LCut: 'hpf', LShv: 'lshelf', PEQ: 'peak', VEQ: 'peak', HShv: 'hshelf', HCut: 'lpf' }

/** Expander ratio of the gate's EXP2/3/4 modes. */
const GATE_EXP_RATIO: Record<string, number> = { EXP2: 2, EXP3: 3, EXP4: 4 }

/** The side chain filter of a gate or compressor (TODO(verify) 6 dB slopes are 12 dB here). */
function keyFilter(k: Key, fs = 48000) {
  if (!k.on) return null
  if (k.type.startsWith('LC')) return keyFilterBiquad(fs, 'HPF', k.freq, 0.7)
  if (k.type.startsWith('HC')) return keyFilterBiquad(fs, 'LPF', k.freq, 0.7)
  return keyFilterBiquad(fs, 'BPF', k.freq, Number(k.type))
}

function eqDesign(fs: number, eq: Eq, lowCut: { on: boolean; freq: number } | null) {
  // TODO(verify) the low cut slope (12 dB/oct here) and the VEQ curve (a plain peak here).
  return designEq(fs, {
    hpf: lowCut ? { on: lowCut.on, freq: lowCut.freq, slope: -12 } : null,
    eq: { on: eq.on, type: 'I', att: 0, bands: eq.bands.map((b) => ({ type: TYPE[b.type], freq: b.freq, gain: b.gain, q: b.q })) },
  })
}

export function gateSettings(g: Gate, fs?: number): DynSettings | null {
  if (!g.on) return null
  const s = (ms: number) => ms / 1000
  return {
    type: g.mode === 'DUCK' ? 'DUCKING' : g.mode.startsWith('EXP') ? 'EXPANDER' : 'GATE',
    threshold: g.threshold,
    range: -g.range,
    ratio: GATE_EXP_RATIO[g.mode] ?? 1,
    knee: 0,
    width: 0,
    outGain: 0,
    attack: s(g.attack),
    hold: s(g.hold),
    decay: s(g.release),
    release: s(g.release),
    filter: g.key ? keyFilter(g.key, fs) : null,
  }
}

export function dynSettings(d: Dyn, fs?: number): DynSettings | null {
  if (!d.on) return null
  const s = (ms: number) => ms / 1000
  return {
    type: d.mode === 'EXP' ? 'EXPANDER' : 'COMPRESSOR',
    threshold: d.threshold,
    range: 0,
    ratio: RATIOS[d.ratio] ?? 3,
    knee: d.knee,
    width: 0,
    outGain: d.makeup,
    attack: s(d.attack),
    hold: s(d.hold),
    decay: s(d.release),
    release: s(d.release),
    filter: d.key ? keyFilter(d.key, fs) : null,
  }
}

/** Every node's processing, in node order (x32Worklet). */
export function nodeProcs(s: X32State, fs: number): NodeProc[] {
  const out: NodeProc[] = []
  for (const c of s.strips) {
    const d = eqDesign(fs, c.eq, c.lowCut)
    out.push({
      invert: c.invert, pre: d.hpf, gate: gateSettings(c.gate, fs), eq: { gain: d.gain, bands: d.bands }, dyn: dynSettings(c.dyn, fs),
      dynPre: c.dyn.pos === 'pre', insPost: c.insertPos === 'post', mix: c.dyn.mix / 100, delay: c.delay.on ? (c.delay.ms * fs) / 1000 : 0,
    })
  }
  const outNode = (m: { eq: Eq; dyn: Dyn; insertPos?: 'pre' | 'post' }): NodeProc => {
    const d = eqDesign(fs, m.eq, null)
    return { invert: false, pre: [], gate: null, eq: { gain: d.gain, bands: d.bands }, dyn: dynSettings(m.dyn, fs), dynPre: m.dyn.pos === 'pre', insPost: m.insertPos === 'post', mix: m.dyn.mix / 100 }
  }
  for (const b of s.buses) out.push(outNode(b))
  out.push(outNode(s.main), outNode(s.main), outNode(s.mainC))
  for (const m of s.matrices) out.push(outNode(m))
  return out
}

function tapNode(t: TapSource): number {
  if (t === 'monL') return -1
  if (t === 'monR') return -2
  if (t === 'mainL') return MAIN_L
  if (t === 'mainR') return MAIN_R
  if (t === 'mainC') return MAIN_C
  const bus = /^bus(\d+)$/.exec(t)
  if (bus) return N_STRIPS + Number(bus[1]) - 1
  const mtx = /^mtx(\d+)$/.exec(t)
  if (mtx) return MATRIX0 + Number(mtx[1]) - 1
  return -3
}

export function workletGains(g: MixGains): WorkletGains {
  return {
    strips: g.strips.flatMap((c) => [c.l, c.r, c.mono, c.solo, ...c.sends]),
    buses: g.buses.flatMap((b) => [b.l, b.r, b.mono, b.out, b.solo, ...b.matrix]),
    main: [g.main.l, g.main.r, g.main.solo, ...g.main.matrix],
    mainC: [g.mainC.l, g.mainC.solo],
    matrices: g.matrices.map((m) => m.l),
    matSolo: g.matrices.map((m) => m.solo),
    jacks: g.outputs.map(tapNode),
    fxSrc: [12, 13, 14, 15],
    fxIn: [0, 0, 0, 0],
    inserts: [],
    soloActive: g.soloActive,
    usb: Array<number>(N_STRIPS).fill(-1),
    osc: { gain: 0, nodes: [], type: 0, freq: 1000 },
    rec: { src: [-3, -3], trim: 1 },
    monitor: g.monitor,
    phones: g.phones,
    monitorMono: g.monitorMono,
  }
}

export function stateGains(s: X32State): WorkletGains {
  const g = mixGains(s)
  const w = workletGains(g)
  w.fxSrc = s.fx.slice(0, 4).map((f) => f.source)
  w.fxIn = w.fxSrc.map((b) => g.buses[b]?.out ?? 0)
  w.inserts = [...s.strips.map((c) => c.insert - 1), ...s.buses.map((b) => b.insert - 1)].map((v) => (v >= 4 ? v : -1))
  w.usb = s.strips.map((c) => (c.source === 'USBL' ? 0 : c.source === 'USBR' ? 1 : -1))
  w.osc = { gain: oscGain(s), nodes: oscNode(s.osc.dest), type: OSC_TYPES.indexOf(s.osc.type), freq: oscFreq(s) }
  w.rec = { src: [tapNode(s.usb.src[0] as TapSource), tapNode(s.usb.src[1] as TapSource)], trim: dbToGain(s.usb.trim) }
  return w
}

/** Each slot's effect settings. */
export const fxRuns = (s: X32State): FxRun[] => s.fx.map(fxRun)

/**
 * Which feeds each strip sums: a strip plays the rear jack its source names (CONFIG / ROUTING; factory
 * CH n = IN n, AUX n = AUX IN n). One jack may feed several strips. FX returns play their effect.
 */
export function inputMap(deviceId: string, ports: (string | undefined)[], sources: string[] = s0()): number[][] {
  const byJack = new Map<string, number[]>()
  ports.forEach((p, k) => {
    if (!p || !p.startsWith(`${deviceId}:`)) return
    const jack = p.slice(deviceId.length + 1)
    byJack.set(jack, [...(byJack.get(jack) ?? []), k])
  })
  return Array.from({ length: N_STRIPS }, (_, s) => (s < FX_RTN0 ? (byJack.get(sources[s]) ?? []).slice() : []))
}

const s0 = () => Array.from({ length: N_STRIPS }, (_, k) => factorySource(k))

/** Preamp of each input port (engine head amp, dB on the Rio scale: X32 gain + X32_GAIN_OFFSET). */
export const X32_GAIN_OFFSET = 7

export function portGains(deviceId: string, s: X32State): Record<string, number> {
  const out: Record<string, number> = {}
  for (let n = 1; n <= CHANNELS; n++) out[`${deviceId}:IN${n}`] = s.strips[n - 1].gain + X32_GAIN_OFFSET
  for (let n = 1; n <= 6 && n <= AUXES; n++) out[`${deviceId}:AUXIN${n}`] = s.strips[CHANNELS + n - 1].gain + X32_GAIN_OFFSET
  return out
}

export { N_NODES, STRIP_STRIDE, BUS_STRIDE }

/** The response of an EQ (and low cut) in dB at each frequency: what the display draws is what is heard. */
export function eqResponse(eq: Eq, lowCut: { on: boolean; freq: number } | null, freqs: number[], fs = 44100): number[] {
  const d = eqDesign(fs, eq, lowCut)
  return freqs.map((f) => {
    let m = d.gain
    for (const q of [...d.hpf, ...d.bands]) m *= biquadMag(q, f, fs)
    return 20 * Math.log10(Math.max(m, 1e-9))
  })
}
