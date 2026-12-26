// The PM7's settings in the worklet's terms (pm7Worklet.ts): processing of every node (CL5 DSP), which feeds each
// channel sums and the head amp of each input port.

import { keyFilterBiquad } from '@audiovibe/cl5/dsp/dynDsp'
import { dynSettingsOf } from '../model/dyn'
import { eqFilters, passFilter } from '../model/eq'
import { dbToGain, nodeOf } from '../model/gains'
import { activeInputs, channelPorts, portSources, rackOutJacks, rioOutJacks, usesSilk } from '../model/patch'
import { DELAY_POINTS, DIRECT_POINTS, GAIN_MIN, type Channel, type Dynamics, type Pm7State, type Strip } from '../model/state'
import { hasSends, isChannel, SELECTABLE, stripOf } from '../model/strips'
import { OUTPUT_JACKS } from '../layout'
import { AUX, JACKS, KEY_PORT, KEY_POST, KEY_PRE, MATRIX0, MIX0, STA_L, type NodeProc } from './protocol'

export { stateGains } from '../model/gains'

const KEY_PORTS = /^(OMNI|AES|DANTE|RPIO) /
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
  if (s.ui.graph.rta) keyed.add(nodeOf(s.selected))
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
  s.channels.forEach((c, i) => add(i, c, usesSilk(inputs[i])))
  s.mixes.forEach((x, i) => add(MIX0 + i, x))
  s.matrices.forEach((x, i) => add(MATRIX0 + i, x))
  s.stereos.forEach((x, i) => { add(STA_L + 2 * i, x); add(STA_L + 2 * i + 1, x) })
  return list
}

/** UNIT IDs of the RPio622s on TWINLANe. */
export const racksOf = (s: Pm7State): number[] => s.racks.map((r) => r.unit)

/** Which feeds each channel sums: those playing into its port. */
export function inputMap(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): number[][] {
  return channelPorts(deviceId, units, activeInputs(s.patch), racksOf(s)).map((p) => (p ? ports.flatMap((q, k) => (q === p ? [k] : [])) : []))
}

/** PORT-PORT: outputs of the worklet and the feeds they play. */
export function jackFeeds(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): [number, number[]][] {
  return Object.entries(portSources(s)).filter(([j]) => Number(j) < JACKS).map(([j, src]) => {
    const p = channelPorts(deviceId, units, [src], racksOf(s))[0]
    return [Number(j), p ? ports.flatMap((q, k) => (q === p ? [k] : [])) : []]
  })
}

/** OUTBOARDs in the INSERTs and the feeds of the ports they come back on. */
export function boardFeeds(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): [string, number[]][] {
  return Object.entries(s.rack.boards).flatMap(([at, b]) => b.in.flatMap((src, side): [string, number[]][] => {
    const p = src && channelPorts(deviceId, units, [src], racksOf(s))[0]
    return p ? [[`o${at} ${side}`, ports.flatMap((q, k) => (q === p ? [k] : []))]] : []
  }))
}

/** Ports of the aux inputs (protocol.ts AUX). */
const auxPorts = (s: Pm7State) => [...s.monitor.directIn.map((d) => d.port), s.talk.input.port, ...s.rta.src]
export function auxFeeds(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): number[][] {
  return channelPorts(deviceId, units, auxPorts(s), racksOf(s)).slice(0, AUX).map((p) => (p ? ports.flatMap((q, k) => (q === p ? [k] : [])) : []))
}

/** Processors keyed by an input port (KEY IN SOURCE, DIRECT INPUT): node, processor, port name. */
const portKeys = (s: Pm7State) => SELECTABLE.flatMap((id) => stripOf(s, id)!.dyn.flatMap((d, i): [number, number, string][] => (KEY_PORTS.test(d.keySrc) ? [[nodeOf(id), i, d.keySrc]] : [])))
export function keyMap(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): [number, number, number[]][] {
  return portKeys(s).map(([node, dyn, src]) => {
    const p = channelPorts(deviceId, units, [src], racksOf(s))[0]
    return [node, dyn, p ? ports.flatMap((q, k) => (q === p ? [k] : [])) : []]
  })
}

/**
 * Head amp of each port a channel takes (the Rio's scale). With GC on the network keeps the level it had when GC was
 * turned on (OM p.25). TODO(verify) a Rio's own GC: CL and QL have it, the OM shows it for the RPio622.
 */
export function portGains(deviceId: string, s: Pm7State, units: readonly number[]): Record<string, number> {
  const out: Record<string, number> = {}
  channelPorts(deviceId, units, activeInputs(s.patch), racksOf(s)).forEach((p, k) => {
    const c = s.channels[k]
    if (p) out[p] = c.gc ? c.gcGain : c.gain
  })
  const talk = channelPorts(deviceId, units, [s.talk.input.port], racksOf(s))[0]
  if (talk) out[talk] ??= s.talk.input.gain
  // a port that only keys a processor or plays straight into an output: its head amp as from the factory
  for (const src of [...portKeys(s).map((k) => k[2]), ...Object.values(portSources(s)), ...auxPorts(s), ...Object.values(s.rack.boards).flatMap((b) => b.in)]) { const p = channelPorts(deviceId, units, [src], racksOf(s))[0]; if (p) out[p] ??= GAIN_MIN }
  return out
}

/** Each jack a listener can hear, as a row over the mixer's jacks. */
export function listenJacks(units: readonly number[], racks: readonly number[] = []): Record<string, number[]> {
  const row = (k: number) => Array.from({ length: JACKS }, (_, i) => (i === k ? 1 : 0))
  return Object.fromEntries([...OUTPUT_JACKS.map((j, k) => [j, row(k)]), ...[...rioOutJacks(units), ...rackOutJacks(racks)].map((r) => [r.jack, row(r.port)])])
}
