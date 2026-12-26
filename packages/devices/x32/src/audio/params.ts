// The X32 state as the mixer worklet runs it: filters and dynamics per node (the CL5's designs), the
// levels as flat gain arrays, and which engine feeds each strip sums. Pure: the tests run it.

import { biquadMag, designEq, type Biquad, type EqBandParams } from '@audiovibe/cl5/dsp/eqDsp'
import { keyFilterBiquad, type DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import { dbToGain, mixGains, outTap, TAP, type MixGains, type TapSource } from '../model/gains'
import { oscFreq, oscGain, oscNode } from '../model/osc'
import { isGeq } from '../model/fx'
import { fxRun, type FxRun } from './fxParams'
import { FX_RTN0 } from './protocol'
import { FX_INSERT } from '../model/fx'
import { inputOf, jackPatch } from '../model/patch'
import { AUXES, CHANNELS, factorySource, OSC_TYPES, RATIOS, stripIndex, type Delay, type Dyn, type Eq, type EqType, type Gate, type Key, type X32State } from '../model/state'
import { BUS_STRIDE, MAIN_C, MAIN_L, MAIN_R, MATRIX0, N_JACKS, N_NODES, N_STRIPS, STRIP_STRIDE, type NodeProc, type WorkletGains } from './protocol'

const TYPE: Record<EqType, EqBandParams['type']> = { LCut: 'hpf', LShv: 'lshelf', PEQ: 'peak', VEQ: 'peak', HShv: 'hshelf', HCut: 'lpf' }

/** Expander ratio of the gate's EXP2/3/4 modes. */
const GATE_EXP_RATIO: Record<string, number> = { EXP2: 2, EXP3: 3, EXP4: 4 }

/** A 6 dB/oct high pass or low pass (bilinear). */
function firstOrder(fs: number, f: number, high: boolean): Biquad {
  const k = Math.tan((Math.PI * Math.min(f, fs * 0.49)) / fs)
  const b = high ? 1 / (1 + k) : k / (1 + k)
  return [b, high ? -b : b, 0, (k - 1) / (k + 1), 0]
}

/** The side chain filter of a gate or compressor. */
function keyFilter(k: Key, fs = 48000) {
  if (!k.on) return null
  if (k.type === 'LC6' || k.type === 'HC6') return firstOrder(fs, k.freq, k.type === 'LC6')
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
    holds: true,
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
    holds: true,
    // LIN / LOG and AUTO (UM 7.2.4); TODO(verify) Behringer's own times are not published
    rms: d.det === 'RMS',
    linear: d.env === 'LIN',
    auto: d.auto,
  }
}

/** The worklet node of a channel, bus, main or matrix id ('self' and unknown ones: -1). */
export function nodeOf(id: string): number {
  const k = stripIndex(id)
  if (k >= 0) return k
  if (id === 'main') return MAIN_L
  if (id === 'mainc') return MAIN_C
  return tapNode(id as TapSource)
}

/** Where a processor's key comes from, and Key Solo. */
function keys(gate: Key | null, dyn: Key, fs: number): Pick<NodeProc, 'gateKey' | 'dynKey' | 'keySolo' | 'keyFilter'> {
  const solo = gate?.solo ? gate : dyn.solo ? dyn : null
  return { gateKey: gate ? nodeOf(gate.src) : -1, dynKey: nodeOf(dyn.src), keySolo: gate?.solo ? 1 : dyn.solo ? 2 : 0, keyFilter: solo && keyFilter(solo, fs) }
}

/** Every node's processing, in node order (x32Worklet). */
export function nodeProcs(s: X32State, fs: number): NodeProc[] {
  const out: NodeProc[] = []
  for (const c of s.strips) {
    const d = eqDesign(fs, c.eq, c.lowCut)
    out.push({
      invert: c.invert, pre: d.hpf, gate: gateSettings(c.gate, fs), eq: { gain: d.gain, bands: d.bands }, dyn: dynSettings(c.dyn, fs),
      dynPre: c.dyn.pos === 'pre', insPost: c.insertPos === 'post', mix: c.dyn.mix / 100, delay: c.delay.on ? (c.delay.ms * fs) / 1000 : 0,
      ...keys(c.gate.key, c.dyn.key, fs),
    })
  }
  const outNode = (m: { eq: Eq; dyn: Dyn; insertPos?: 'pre' | 'post' }): NodeProc => {
    const d = eqDesign(fs, m.eq, null)
    return { invert: false, pre: [], gate: null, eq: { gain: d.gain, bands: d.bands }, dyn: dynSettings(m.dyn, fs), dynPre: m.dyn.pos === 'pre', insPost: m.insertPos === 'post', mix: m.dyn.mix / 100, ...keys(null, m.dyn.key, fs) }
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
  const strip = stripIndex(t)
  if (strip >= 0) return strip
  return -3
}

export function workletGains(g: MixGains): WorkletGains {
  return {
    strips: g.strips.flatMap((c) => [c.l, c.r, c.mono, c.solo, ...c.sends]),
    sendTaps: g.strips.flatMap((c) => c.taps),
    direct: g.strips.map((c) => c.out),
    nodeOn: [...g.strips.map((c) => c.on), ...g.buses.map((b) => b.on), g.main.on, g.main.on, g.mainC.on, ...g.matrices.map((m) => m.on)],
    buses: g.buses.flatMap((b) => [b.l, b.r, b.mono, b.out, b.solo, ...b.matrix]),
    main: [g.main.l, g.main.r, g.main.solo, ...g.main.matrix],
    mainC: [g.mainC.l, g.mainC.solo],
    matrices: g.matrices.map((m) => m.l),
    matSolo: g.matrices.map((m) => m.solo),
    jacks: g.outputs.map(tapNode),
    jackTaps: g.outTaps.map((t) => t.tap),
    jackMute: g.outTaps.map((t) => t.mute),
    jackDelay: g.outputs.map(() => 0),
    fxSrc: [12, 13, 14, 15],
    fxIn: [0, 0, 0, 0],
    fxSrcR: [12, 13, 14, 15],
    fxInR: [0, 0, 0, 0],
    inserts: [],
    soloActive: g.soloActive,
    usb: Array<number>(N_STRIPS).fill(-1),
    osc: { gain: 0, nodes: [], type: 0, freq: 1000 },
    rec: { src: [-3, -3], tap: [TAP.post, TAP.post], mute: [false, false], trim: 1 },
    monitor: g.monitor,
    phones: g.phones,
    monitorMono: g.monitorMono,
    monSource: g.monSource,
    monTrim: g.monTrim,
    monDelay: 0,
    rta: { nodes: [-1], tap: TAP.pre },
  }
}

const samples = (d: Delay, fs: number) => (d.on ? Math.round((d.ms * fs) / 1000) : 0)

/**
 * What the RTA hears (UM 7.3, 5.19). On HOME's home and EQ tabs always the selected channel (the graph
 * lies on its EQ curve), before its EQ with "EQ: Pre EQ"; else METERS › rta's source and Pre / Post EQ.
 */
export function rtaTap(s: X32State): WorkletGains['rta'] {
  const onEq = s.ui.page === 'home' && (s.ui.tab === 0 || s.ui.tab === 4)
  const id = onEq || s.rta.source === 'Sel' ? s.ui.selected : s.rta.source
  const geq = onGeq(s)
  if (geq && !s.rta.options[0]) return geq
  if (!onEq && s.rta.options[5]) return { nodes: [-2], tap: TAP.pre }
  if (id === 'Mon') return { nodes: [-1], tap: TAP.pre }
  const post = onEq ? !s.rta.options[3] : s.rta.post
  const n = nodeOf(id)
  return { nodes: n === MAIN_L ? [MAIN_L, MAIN_R] : [n], tap: post ? TAP.postEq : TAP.preEq }
}

/** On a graphic EQ's page the RTA hears the channel it is inserted in, before or (GEQ: Post GEQ) after it;
 * with "GEQ: RTA Source" the RTA's own source. */
function onGeq(s: X32State): WorkletGains['rta'] | null {
  if (s.ui.page !== 'effects' || s.ui.tab === 0 || !isGeq(s.fx[s.ui.tab - 1].type)) return null
  const slot = s.ui.tab
  const k = [...s.strips, ...s.buses].findIndex((c) => c.insert === slot)
  if (k < 0) return null
  const pos = (k < s.strips.length ? s.strips[k] : s.buses[k - s.strips.length]).insertPos
  const after = s.rta.options[1]
  return { nodes: [k], tap: pos === 'pre' ? (after ? TAP.preEq : TAP.in) : after ? TAP.pre : TAP.postEq }
}

export function stateGains(s: X32State, fs = 44100): WorkletGains {
  const g = mixGains(s)
  const w = workletGains(g)
  w.fxSrc = s.fx.slice(0, 4).map((f) => f.source)
  w.fxIn = w.fxSrc.map((b) => g.buses[b]?.out ?? 0)
  w.fxSrcR = s.fx.slice(0, 4).map((f) => (f.source === FX_INSERT ? FX_INSERT : f.sourceR))
  w.fxInR = w.fxSrcR.map((b) => g.buses[b]?.out ?? 0)
  // FX 1-4 are inserts only with their source on Insert (UM 7.7.1)
  w.inserts = [...s.strips.map((c) => c.insert - 1), ...s.buses.map((b) => b.insert - 1)].map((v) => (v >= 4 || (v >= 0 && s.fx[v].source === FX_INSERT) ? v : -1))
  const [src, tap, mute] = [w.jacks, w.jackTaps, w.jackMute]
  const patches = src.map((_, j) => (s.ui.power === 'on' ? jackPatch(s, j) : null))
  const from = patches.map((p) => (p && 'out' in p ? p.out : -1))
  const p16 = patches.map((p) => (p && 'src' in p ? { node: tapNode(p.src as TapSource), ...outTap(p.tap) } : null))
  w.jacks = from.map((o, j) => (o < 0 ? p16[j]?.node ?? -3 : src[o]))
  w.jackTaps = from.map((o, j) => p16[j]?.tap ?? tap[Math.max(0, o)])
  w.jackMute = from.map((o, j) => p16[j]?.mute ?? mute[Math.max(0, o)])
  w.jackDelay = from.map((o) => (s.routing.outDelay[o] ? samples(s.routing.outDelay[o], fs) : 0))
  if (s.ui.power !== 'on') w.phones = 0
  w.monDelay = samples(s.monitor.delay, fs)
  w.rta = rtaTap(s)
  w.usb = s.strips.map((c) => (c.source === 'USBL' ? 0 : c.source === 'USBR' ? 1 : -1))
  w.osc = { gain: oscGain(s), nodes: oscNode(s.osc.dest), type: OSC_TYPES.indexOf(s.osc.type), freq: oscFreq(s) }
  const taps = s.usb.tap.map(outTap)
  w.rec = { src: [tapNode(s.usb.src[0] as TapSource), tapNode(s.usb.src[1] as TapSource)], tap: [taps[0].tap, taps[1].tap], mute: [taps[0].mute, taps[1].mute], trim: dbToGain(s.usb.trim) }
  return w
}

/** Each slot's effect settings. */
export const fxRuns = (s: X32State, fs?: number): FxRun[] => s.fx.map((f) => fxRun(f, fs))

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

/** The feeds each strip sums, and the feeds a rear jack carries straight through (User Out). */
export function inputsOf(deviceId: string, ports: (string | undefined)[], s: X32State): { map: number[][]; jacks: number[][] } {
  const direct = Array.from({ length: N_JACKS }, (_, j) => {
    const p = s.ui.power === 'on' ? jackPatch(s, j) : null
    return p && 'input' in p ? ports.flatMap((x, k) => (x === `${deviceId}:${p.input}` ? [k] : [])) : []
  })
  return { map: inputMap(deviceId, ports, s.strips.map((_, k) => inputOf(s, k))), jacks: direct }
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

/** The DAW comes in at line level: gain 0 (the factory gain) passes it unchanged on every input. */
export function portUnity(deviceId: string, s: X32State): Record<string, number> {
  return Object.fromEntries(Object.keys(portGains(deviceId, s)).map((p) => [p, X32_GAIN_OFFSET]))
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
