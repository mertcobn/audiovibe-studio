// The PM7's settings in the worklet's terms (pm7Worklet.ts): processing of every node (CL5 DSP), which feeds each
// channel sums and the head amp of each input port.

import { DYN_RATIOS, dynSettings, type DynKind } from '@audiovibe/cl5/dsp/dynDsp'
import { eqFilters, passFilter } from '../model/eq'
import { dbToGain } from '../model/gains'
import { activeInputs, channelPorts, rioOutJacks, usesSilk } from '../model/patch'
import type { Channel, Dynamics, Pm7State, Strip } from '../model/state'
import { isChannel } from '../model/strips'
import { OUTPUT_JACKS } from '../layout'
import { JACKS, MATRIX0, MIX0, STA_L, type NodeProc } from './protocol'

export { stateGains } from '../model/gains'

const KIND: Record<string, DynKind> = { 'LEGACY COMP': 'COMPRESSOR', COMP260: 'COMPRESSOR', GATE: 'GATE', DUCKING: 'DUCKING', EXPANDER: 'EXPANDER', 'DE-ESSER': 'DE-ESSER' }

function dynProc(d: Dynamics, fs: number): NodeProc['dyn'][number] {
  const ratio = DYN_RATIOS.reduce((a, r, i) => (Math.abs(Math.min(r, 1000) - d.ratio) < Math.abs(Math.min(DYN_RATIOS[a], 1000) - d.ratio) ? i : a), 0)
  const set = dynSettings({
    on: d.on, type: KIND[d.type] ?? 'COMPRESSOR', threshold: d.threshold, range: d.range < -72 ? -Infinity : d.range,
    attack: d.attack, hold: d.hold, decay: d.release, release: d.release, ratio, outGain: d.gain, knee: d.knee, width: 0,
    freq: d.freq, deType: 'BPF', q: d.q, keyFilter: { type: null, q: 1, freq: 1000 },
  }, fs)
  return set && { set, rms: d.type === 'COMP260' }
}

/** INPUT → digital gain, Ø → HPF, LPF → EQ → DYNAMICS 1 → DYNAMICS 2 → DELAY → fader (OM p.26, block diagram p.6). */
function nodeProc(x: Strip, silk: boolean, fs: number): NodeProc {
  const ch: Channel | undefined = isChannel(x) ? x : undefined
  return {
    gain: ch ? (ch.invert ? -1 : 1) * dbToGain(ch.dgain) : 1,
    silk: ch && silk && ch.silk.on ? { red: ch.silk.color === 'RED', texture: ch.silk.texture } : null,
    filter: [...passFilter(fs, x.hpf, true), ...passFilter(fs, x.lpf, false)],
    eq: eqFilters(fs, x.eq),
    dyn: x.dyn.map((d) => dynProc(d, fs)),
    delay: x.delay.on ? Math.round((x.delay.ms * fs) / 1000) : 0,
  }
}

/** Strips are never changed in place (immer), so one that was worked out stays right. */
const known = new WeakMap<Strip, { fs: number; silk: boolean; proc: NodeProc; key: string }>()

/** The nodes whose processing differs from what `sent` says the worklet has; `sent` is brought up to date. */
export function procs(s: Pm7State, fs: number, sent: Map<number, string>): [number, NodeProc][] {
  const list: [number, NodeProc][] = []
  const add = (node: number, x: Strip, silk = false) => {
    let k = known.get(x)
    if (k?.fs !== fs || k.silk !== silk) {
      const proc = nodeProc(x, silk, fs)
      known.set(x, (k = { fs, silk, proc, key: JSON.stringify(proc) }))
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

/** Which feeds each channel sums: those playing into its port. */
export function inputMap(deviceId: string, ports: (string | undefined)[], units: readonly number[], s: Pm7State): number[][] {
  return channelPorts(deviceId, units, activeInputs(s.patch)).map((p) => (p ? ports.flatMap((q, k) => (q === p ? [k] : [])) : []))
}

/**
 * Head amp of each port a channel takes (the Rio's scale). With GC on the network keeps the level it had when GC was
 * turned on (OM p.25). TODO(verify) a Rio's own GC: CL and QL have it, the OM shows it for the RPio622.
 */
export function portGains(deviceId: string, s: Pm7State, units: readonly number[]): Record<string, number> {
  const out: Record<string, number> = {}
  channelPorts(deviceId, units, activeInputs(s.patch)).forEach((p, k) => {
    const c = s.channels[k]
    // several channels on one port share its head amp: the first one's gain
    if (p && !(p in out)) out[p] = c.gc ? c.gcGain : c.gain
  })
  return out
}

/** Each jack a listener can hear, as a row over the mixer's jacks. */
export function listenJacks(units: readonly number[]): Record<string, number[]> {
  const row = (k: number) => Array.from({ length: JACKS }, (_, i) => (i === k ? 1 : 0))
  return Object.fromEntries([...OUTPUT_JACKS.map((j, k) => [j, row(k)]), ...rioOutJacks(units).map((r) => [r.jack, row(r.port)])])
}
