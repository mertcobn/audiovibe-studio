// The PM7's settings in the worklet's terms (pm7Worklet.ts): processing of every node (CL5 DSP), which feeds each
// channel sums and the head amp of each input port.

import { keyFilterBiquad } from '@audiovibe/cl5/dsp/dynDsp'
import { dynSettingsOf } from '../model/dyn'
import { eqFilters, passFilter } from '../model/eq'
import { dbToGain, nodeOf } from '../model/gains'
import { SIDE } from '../model/ioState'
import { cardOf, CS_CARDS, evenOf, haOf, inOf, msOn, oddOf, onTwin, RY_CARDS } from '../model/io'
import { activeInputs, channelPort, channelPorts, portSources, rackOutJacks, rioOutJacks, usesSilk } from '../model/patch'
import { rackPort } from '../model/rack'
import { inputTrim } from '../model/maint'
import { DELAY_POINTS, DIRECT_POINTS, GAIN_MIN, type Channel, type Dynamics, type Pm7State, type Strip } from '../model/state'
import { hasSends, isChannel, SELECTABLE, stripOf } from '../model/strips'
import { screenSel } from '../model/selLink'
import { OUTPUT_JACKS } from '../layout'
import { AUX, JACKS, KEY_PORT, KEY_POST, KEY_PRE, MATRIX0, MIX0, STA_L, V_PORT, V_RACK, V_TAPE, type NodeProc, type PortStage } from './protocol'
import { unitOf } from './rackParams'

export { stateGains } from '../model/gains'

const KEY_PORTS = /^(OMNI|AES|DANTE|RPIO|USB|PLUG|GEQ) /
/** The node or signal that keys a processor. */
const keyNode = (src: string) => (src === 'SELF PRE EQ' ? KEY_PRE : KEY_PORTS.test(src) ? KEY_PORT : nodeOf(src) >= 0 ? nodeOf(src) : KEY_POST)

function dynProc(d: Dynamics, fs: number): NodeProc['dyn'][number] {
  const set = dynSettingsOf(d, fs)
  // every type but the DE-ESSER has the KEY IN FILTER (OM p.203); the CL5's only its gates
  if (set && d.type !== 'DE-ESSER') set.filter = keyFilterBiquad(fs, (d.keyFilter || null) as 'HPF' | null, d.keyFreq, d.keyQ)
  return set && { set, rms: d.type === 'COMP260' }
}

/** INPUT → digital gain, Ø → HPF, LPF → EQ → DYNAMICS 1 → DYNAMICS 2 → DELAY → fader (OM p.26, block diagram p.6). */
function nodeProc(x: Strip, silk: boolean, keep: boolean, fs: number): NodeProc {
  const ch: Channel | undefined = isChannel(x) ? x : undefined
  return {
    gain: ch ? (ch.invert ? -1 : 1) * dbToGain(ch.dgain) : 1,
    silk: ch && silk && ch.silk.on ? { red: ch.silk.color === 'RED', texture: ch.silk.texture } : null,
    filter: [...passFilter(fs, x.hpf, true), ...passFilter(fs, x.lpf, false)],
    eq: eqFilters(fs, x.eq),
    dyn: x.dyn.map((d) => dynProc(d, fs)),
    keys: x.dyn.map((d) => keyNode(d.keySrc)),
    keep,
    delay: x.delay.on ? Math.round((x.delay.ms * fs) / 1000) : 0,
    delayAt: ch ? (DELAY_POINTS as readonly string[]).indexOf(ch.delay.point) : 4,
    direct: ch?.direct.on ? [0, 1, 2, 3, 4, 4, 5][(DIRECT_POINTS as readonly string[]).indexOf(ch.direct.point)] : -1,
    points: [0, 1, 2, 3].map((p) => hasSends(x) && x.sends.prePoint.some((v, i) => v === p && x.sends.pre[i])),
  }
}

/** Strips are never changed in place (immer), so one that was worked out stays right. */
const known = new WeakMap<Strip, { fs: number; silk: boolean; keep: boolean; proc: NodeProc; key: string }>()

/** The nodes whose processing differs from what `sent` says the worklet has; `sent` is brought up to date. */
export function procs(s: Pm7State, fs: number, sent: Map<number, string>): [number, NodeProc][] {
  const list: [number, NodeProc][] = []
  // strips that key another one (KEY IN SOURCE)
  const keyed = new Set<number>()
  for (const id of SELECTABLE) for (const d of stripOf(s, id)!.dyn) if (d.on || s.cue.key) keyed.add(nodeOf(d.keySrc))
  if (s.cue.key) keyed.add(nodeOf(s.cue.key.split('|')[0]))
  if (s.ui.graph.rta) keyed.add(nodeOf(screenSel(s, s.ui.popupBay)))
  const add = (node: number, x: Strip, silk = false) => {
    const keep = keyed.has(node)
    let k = known.get(x)
    if (k?.fs !== fs || k.silk !== silk || k.keep !== keep) {
      const proc = nodeProc(x, silk, keep, fs)
      known.set(x, (k = { fs, silk, keep, proc, key: JSON.stringify(proc) }))
    }
    if (sent.get(node) === k.key) return
    sent.set(node, k.key)
    list.push([node, k.proc])
  }
  const inputs = activeInputs(s.patch)
  s.channels.forEach((c, i) => add(i, c, usesSilk(inputs[i]) && !msOn(s, inputs[i])))
  s.mixes.forEach((x, i) => add(MIX0 + i, x))
  s.matrices.forEach((x, i) => add(MATRIX0 + i, x))
  s.stereos.forEach((x, i) => { add(STA_L + 2 * i, x); add(STA_L + 2 * i + 1, x) })
  return list
}

/** UNIT IDs of the RPio622s on TWINLANe. */
export const racksOf = (s: Pm7State): number[] => s.racks.map((r) => r.unit)

/** The settings of the ports themselves (OM p.117-123): HPF, Ø and the M/S decoder of a pair, in the order they are worked out. */
function stagesOf(s: Pm7State): { names: Map<string, number>; list: { port: string; ms?: [number, number, number] }[] } {
  const names = new Map<string, number>()
  const list: { port: string; ms?: [number, number, number] }[] = []
  for (const port of new Set(Object.keys(s.io.in).flatMap((p) => (s.io.in[p].ms ? [oddOf(p), evenOf(p)] : [p])))) {
    const x = inOf(s, port)
    if (x.invert || x.hpf.on || msOn(s, port)) { names.set(port, list.length); list.push({ port }) }
  }
  // the decoder takes M from the odd port, S from the even one: L = M + S, R = M − S
  for (const port of [...names.keys()]) if (inOf(s, port).ms) {
    const [m, side, g] = [names.get(port)!, names.get(evenOf(port))!, sideGain(inOf(s, port).sGain)]
    names.set(port, list.length)
    list.push({ port, ms: [m, side, g] })
    names.set(evenOf(port), list.length)
    list.push({ port, ms: [m, side, -g] })
  }
  return { names, list }
}
/** S-GAIN of M/S DECODE: MONO leaves the side out. TODO(verify) what EXP.ST adds: here +10 dB. */
const sideGain = (db: number) => (db <= SIDE[0] ? 0 : dbToGain(db))
/** The feeds playing into a port of the console, or what stands for it in the worklet. */
function wiring(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State) {
  const { names, list } = stagesOf(s)
  const racks = racksOf(s)
  const cache = new Map<string, number[]>()
  const raw = (src: string): number[] => {
    let k = cache.get(src)
    if (!k) { const p = src && onTwin(s, src) ? channelPort(deviceId, units, src, racks) : null; cache.set(src, (k = p ? ports.flatMap((q, i) => (q === p ? [i] : [])) : [])) }
    return k
  }
  return { raw, list, of: (src: string): number[] => (names.has(src) ? [V_PORT + names.get(src)!] : raw(src)) }
}
/** The sides of rack units heard outside the channels, in the order the worklet numbers them. */
const rackSides = (s: Pm7State): [string, [string, number]][] => [...new Set([...auxPorts(s), ...portKeys(s).map((k) => k[2])])].flatMap((p): [string, [string, number]][] => { const b = /^(PLUG|GEQ) /.test(p) ? rackPort(s.rack, p) : null; return b ? [[p, unitOf(s, b)]] : [] })
/** The same with the USB recorder and the racks, for places that are no channels. */
function heard(w: ReturnType<typeof wiring>, s: Pm7State): (src: string) => number[] {
  const sides = rackSides(s).map((x) => x[0])
  return (src) => (src.startsWith('USB ') ? [V_TAPE + Number(src.slice(4)) - 1] : sides.includes(src) ? [V_RACK + sides.indexOf(src)] : w.of(src))
}

/** The settings of the ports for the worklet: the input stages, the outputs, and the rack units heard at V_RACK. */
export function portDsp(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State, fs: number): { ports: PortStage[]; outs: [number, number, number][]; sides: [string, number][] } {
  const w = wiring(deviceId, ports, units, s)
  return {
    ports: w.list.map(({ port, ms }) => {
      if (ms) return { sum: [[V_PORT + ms[0], 1], [V_PORT + ms[1], ms[2]]], silk: null, filter: [] }
      const x = inOf(s, port)
      const { silk } = haOf(s, port)
      return {
        sum: w.raw(port).map((i): [number, number] => [i, x.invert ? -1 : 1]),
        // before the decoder, so not in the channel
        silk: msOn(s, port) && usesSilk(port) && silk.on ? { red: silk.color === 'RED', texture: silk.texture } : null,
        // TODO(verify) the slope, which the OM does not print: as the HPF of INPUT TO TALKBACK, 12 dB/oct
        filter: passFilter(fs, { on: x.hpf.on, freq: x.hpf.freq, slope: 12 }, true),
      }
    }),
    outs: Object.entries(s.io.out).flatMap(([at, x]): [number, number, number][] => (x.invert || x.trim || x.delay.on ? [[Number(at), x.delay.on ? Math.round((x.delay.ms * fs) / 1000) : 0, (x.invert ? -1 : 1) * dbToGain(x.trim)]] : [])),
    sides: rackSides(s).map((x) => x[1]),
  }
}

/** Which feeds each channel sums: those playing into its port. */
export function inputMap(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): number[][] {
  const w = wiring(deviceId, ports, units, s)
  return activeInputs(s.patch).map(w.of)
}

/** PORT-PORT: outputs of the worklet and the feeds they play. */
export function jackFeeds(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): [number, number[]][] {
  const w = wiring(deviceId, ports, units, s)
  return Object.entries(portSources(s)).filter(([j]) => Number(j) < JACKS).map(([j, src]) => [Number(j), w.of(src)])
}

/** OUTBOARDs in the INSERTs and the feeds of the ports they come back on. */
export function boardFeeds(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): [string, number[]][] {
  const w = wiring(deviceId, ports, units, s)
  return Object.entries(s.rack.boards).flatMap(([at, b]) => b.in.flatMap((src, side): [string, number[]][] => (src && channelPort(deviceId, units, src, racksOf(s)) ? [[`o${at} ${side}`, w.of(src)]] : [])))
}

/** Ports of the aux inputs (protocol.ts AUX). */
const auxPorts = (s: Pm7State) => [...s.monitor.directIn.map((d) => d.port), s.talk.input.port, ...s.rta.src]
export function auxFeeds(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): number[][] {
  return auxPorts(s).slice(0, AUX).map(heard(wiring(deviceId, ports, units, s), s))
}

/** Processors keyed by an input port (KEY IN SOURCE, DIRECT INPUT): node, processor, port name. */
const portKeys = (s: Pm7State) => SELECTABLE.flatMap((id) => stripOf(s, id)!.dyn.flatMap((d, i): [number, number, string][] => (KEY_PORTS.test(d.keySrc) ? [[nodeOf(id), i, d.keySrc]] : [])))
export function keyMap(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): [number, number, number[]][] {
  const of = heard(wiring(deviceId, ports, units, s), s)
  return portKeys(s).map(([node, dyn, src]) => [node, dyn, of(src)])
}

/**
 * Head amp of each port a channel takes (the Rio's scale). With GC on the network keeps the level it had when GC was
 * turned on (OM p.25). TODO(verify) a Rio's own GC: CL and QL have it, the OM shows it for the RPio622.
 */
export function portGains(deviceId: string, s: Pm7State, units: readonly number[]): Record<string, number> {
  const out: Record<string, number> = {}
  channelPorts(deviceId, units, activeInputs(s.patch), racksOf(s)).forEach((p, k) => {
    const c = s.channels[k]
    if (p) out[p] = (c.gc ? c.gcGain : c.gain) + inputTrim(s, activeInputs(s.patch)[k])
  })
  const talk = channelPorts(deviceId, units, [s.talk.input.port], racksOf(s))[0]
  if (talk) out[talk] ??= s.talk.input.gain
  // a port that only keys a processor or plays straight into an output: its head amp as from the factory
  for (const src of [...portKeys(s).map((k) => k[2]), ...Object.values(portSources(s)), ...auxPorts(s), ...Object.values(s.rack.boards).flatMap((b) => b.in)]) { const p = channelPorts(deviceId, units, [src], racksOf(s))[0]; if (p) out[p] ??= GAIN_MIN }
  // the ports of the back and of the racks that nothing takes: their own head amps, for the meters of their windows (io.ts)
  const own = [...CS_CARDS, ...racksOf(s).flatMap((u) => RY_CARDS.map((_, i) => `M${u}:RY${i + 1}`))].flatMap((id) => cardOf(id)!.ins)
  for (const src of own) { const p = channelPort(deviceId, units, src, racksOf(s)); if (p && !(p in out)) { const h = haOf(s, src); out[p] = (h.gc ? h.gcGain : h.gain) + inputTrim(s, src) } }
  return out
}

/** Each jack a listener can hear, as a row over the mixer's jacks. */
export function listenJacks(units: readonly number[], racks: readonly number[] = [], trims: Record<number, number> = {}): Record<string, number[]> {
  // PORT TRIM of an output port (MAINTENANCE, OM p.393) scales what the jack plays
  const row = (k: number) => Array.from({ length: JACKS }, (_, i) => (i === k ? 10 ** ((trims[k] ?? 0) / 20) : 0))
  return Object.fromEntries([...OUTPUT_JACKS.map((j, k) => [j, row(k)]), ...[...rioOutJacks(units), ...rackOutJacks(racks)].map((r) => [r.jack, row(r.port)])])
}
