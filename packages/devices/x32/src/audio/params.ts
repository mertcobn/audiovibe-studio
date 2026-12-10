// The X32 state as the mixer worklet runs it: filters and dynamics per node (the CL5's designs), the
// levels as flat gain arrays, and which engine feeds each strip sums. Pure: the tests run it.

import { biquadMag, designEq, type EqBandParams } from '@audiovibe/cl5/dsp/eqDsp'
import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import { mixGains, type MixGains, type TapSource } from '../model/gains'
import { AUXES, CHANNELS, RATIOS, type Dyn, type Eq, type EqType, type Gate, type X32State } from '../model/state'
import { BUS_STRIDE, MAIN_C, MAIN_L, MAIN_R, MATRIX0, N_NODES, N_STRIPS, STRIP_STRIDE, type NodeProc, type WorkletGains } from './protocol'

const TYPE: Record<EqType, EqBandParams['type']> = { LCut: 'hpf', LShv: 'lshelf', PEQ: 'peak', VEQ: 'peak', HShv: 'hshelf', HCut: 'lpf' }

/** Expander ratio of the gate's EXP mode (UM gate modes EXP2/3/4: this is EXP3). */
const GATE_EXP_RATIO = 3

function eqDesign(fs: number, eq: Eq, lowCut: { on: boolean; freq: number } | null) {
  // TODO(verify) the low cut slope (12 dB/oct here) and the VEQ curve (a plain peak here).
  return designEq(fs, {
    hpf: lowCut ? { on: lowCut.on, freq: lowCut.freq, slope: -12 } : null,
    eq: { on: eq.on, type: 'I', att: 0, bands: eq.bands.map((b) => ({ type: TYPE[b.type], freq: b.freq, gain: b.gain, q: b.q })) },
  })
}

export function gateSettings(g: Gate): DynSettings | null {
  if (!g.on) return null
  const s = (ms: number) => ms / 1000
  return {
    type: g.mode === 'DUCK' ? 'DUCKING' : g.mode === 'EXP' ? 'EXPANDER' : 'GATE',
    threshold: g.threshold,
    range: -g.range,
    ratio: g.mode === 'EXP' ? GATE_EXP_RATIO : 1,
    knee: 0,
    width: 0,
    outGain: 0,
    attack: s(g.attack),
    hold: s(g.hold),
    decay: s(g.release),
    release: s(g.release),
    filter: null,
  }
}

export function dynSettings(d: Dyn): DynSettings | null {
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
    filter: null,
  }
}

/** Every node's processing, in node order (x32Worklet). */
export function nodeProcs(s: X32State, fs: number): NodeProc[] {
  const out: NodeProc[] = []
  for (const c of s.strips) {
    const d = eqDesign(fs, c.eq, c.lowCut)
    out.push({ invert: c.invert, pre: d.hpf, gate: gateSettings(c.gate), eq: { gain: d.gain, bands: d.bands }, dyn: dynSettings(c.dyn) })
  }
  const outNode = (m: { eq: Eq; dyn: Dyn }): NodeProc => {
    const d = eqDesign(fs, m.eq, null)
    return { invert: false, pre: [], gate: null, eq: { gain: d.gain, bands: d.bands }, dyn: dynSettings(m.dyn) }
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
    jacks: g.outputs.map(tapNode),
    soloActive: g.soloActive,
    monitor: g.monitor,
    phones: g.phones,
    monitorMono: g.monitorMono,
  }
}

export const stateGains = (s: X32State): WorkletGains => workletGains(mixGains(s))

/**
 * Which feeds each strip sums: a feed plugged into this X32's IN n plays channel n, AUX IN n aux n
 * (channel sources are fixed: CH n = IN n, AUX n = AUX IN n; USB and FX returns have none).
 */
export function inputMap(deviceId: string, ports: (string | undefined)[]): number[][] {
  const map: number[][] = Array.from({ length: N_STRIPS }, () => [])
  ports.forEach((p, k) => {
    if (!p || !p.startsWith(`${deviceId}:`)) return
    const jack = p.slice(deviceId.length + 1)
    const ch = /^IN(\d+)$/.exec(jack)
    const aux = /^AUXIN(\d+)$/.exec(jack)
    if (ch && Number(ch[1]) <= CHANNELS) map[Number(ch[1]) - 1].push(k)
    else if (aux && Number(aux[1]) <= 6) map[CHANNELS + Number(aux[1]) - 1].push(k)
  })
  return map
}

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
