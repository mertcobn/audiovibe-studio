// I/O DEVICE: the devices mounted from the Dante network and the DANTE PATCH (RM p.174-180, p.199-200). On the site the network
// is the project's switched-on Rios (live.ts `online`): one that joins is mounted in the first free place, as the user would do it
// from DEVICE LIST. Until a source is picked by hand, DANTE n takes UNIT ID u's input n - 32(u-1) and a Rio's OUTPUT k plays DANTE
// OUT 16(u-1)+k: how this console has always routed its Rios (model/patch.ts).

import type { Draft } from 'immer'
import { RIO_HPF_HZ } from '@audiovibe/device-kit'
import type { Dm7State } from './state'
import { activeInputs, channelPorts, DANTE_INPUTS, DANTE_OUTS, DANTE_PER_UNIT, danteRule, outRule } from './patch'

type S = Dm7State | Draft<Dm7State>
type D = Draft<Dm7State>
/** A Rio on the network. */
export interface Online { unit: number; model: string }

export const SLOTS = 24
export const DEV_PORTS = 64
const UNIT_MAX = 127
/** The I/O racks of the site (Mert: no others in the lists). `only`: with REMOTE ONLY (RM p.180). */
export const SUPPORTED = [
  { model: 'Rio3224-D', ins: 32, outs: 24, only: false },
  { model: 'Rio3224-D2', ins: 32, outs: 24, only: true },
  { model: 'Rio3224-D3', ins: 32, outs: 24, only: true },
]
const specOf = (model: string) => SUPPORTED.find((m) => m.model === model)

/** A place of Device Mount. `model` '' empty, 'DVS' or 'MANUAL' (`unit` 0, a label only); `recall`: With Recall; `only`: REMOTE ONLY. */
export interface DanteDevice { model: string; unit: number; label: string; ins: number; outs: number; recall: boolean; only: boolean }
/** An input of a Rio as the console keeps it: HPF and FREQUENCY, and the head amp while no channel takes it. */
export interface RioPort { on: boolean; freq: number; gain: number; phantom: boolean }
export interface DanteNet {
  rack: DanteDevice[]
  /** What DANTE 1-144 take: 'Y1.5' (input 5 of UNIT ID 1), 'S3.2' (input 2 of the DVS or MANUAL device in place 3), 'NONE', '' by the rule above. */
  ins: string[]
  /** What the outputs of the devices play: 'Y1.5' → DANTE OUT 1-64, 0 nothing; without an entry by the rule above. */
  outs: Record<string, number>
  /** UNIT IDs unmounted by hand: silent, and not mounted again till Refresh. */
  off: number[]
  rio: Record<string, RioPort>
}

const empty = (): DanteDevice => ({ model: '', unit: 0, label: '', ins: 0, outs: 0, recall: true, only: false })
export const createNet = (): DanteNet => ({ rack: Array.from({ length: SLOTS }, empty), ins: Array<string>(DANTE_INPUTS).fill(''), outs: {}, off: [], rio: {} })

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})
const int = (v: unknown, lo: number, hi: number, home = lo) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : home)
const isPort = (k: string) => { const m = /^([YS])(\d{1,3})\.(\d{1,2})$/.exec(k); return !!m && Number(m[2]) >= 1 && Number(m[2]) <= (m[1] === 'S' ? SLOTS : UNIT_MAX) && Number(m[3]) >= 1 && Number(m[3]) <= (m[1] === 'S' ? DEV_PORTS : 32) }
/** The step of a Rio's FREQUENCY nearest to `hz`. */
const nearStep = (hz: number) => RIO_HPF_HZ.reduce((best, f, i) => (Math.abs(f - hz) < Math.abs(RIO_HPF_HZ[best] - hz) ? i : best), 0)
export function repairNet(raw: unknown): DanteNet {
  const r = obj(raw)
  const f = createNet()
  const rack = Array.isArray(r.rack) ? r.rack : []
  const ins = Array.isArray(r.ins) ? r.ins : []
  const seen = new Set<number>()
  return {
    rack: f.rack.map((e, k) => {
      const x = obj(rack[k])
      const named = x.model === 'DVS' || x.model === 'MANUAL'
      const spec = specOf(String(x.model))
      const unit = named ? 0 : int(x.unit, 0, UNIT_MAX)
      if ((!named && (!spec || !unit || seen.has(unit)))) return e
      if (unit) seen.add(unit)
      return { model: x.model as string, unit, label: typeof x.label === 'string' ? x.label.slice(0, 32) : '', ins: spec?.ins ?? int(x.ins, 0, DEV_PORTS), outs: spec?.outs ?? int(x.outs, 0, DEV_PORTS), recall: x.recall !== false, only: x.only === true }
    }),
    ins: f.ins.map((_, k) => (typeof ins[k] === 'string' && (ins[k] === 'NONE' || isPort(ins[k])) ? (ins[k] as string) : '')),
    outs: Object.fromEntries(Object.entries(obj(r.outs)).filter(([k, v]) => isPort(k) && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= DANTE_OUTS)) as Record<string, number>,
    off: [...new Set((Array.isArray(r.off) ? r.off : []).filter((u): u is number => Number.isInteger(u) && u > 0))],
    rio: Object.fromEntries(Object.entries(obj(r.rio)).filter(([k]) => isPort(k)).map(([k, v]) => { const x = obj(v); return [k, { on: x.on === true, freq: RIO_HPF_HZ[nearStep(typeof x.freq === 'number' ? x.freq : 80)], gain: int(x.gain, -6, 66), phantom: x.phantom === true }] })),
  }
}

/** "Y001": the UNIT ID in hexadecimal. */
export const unitText = (unit: number) => `Y${unit.toString(16).toUpperCase().padStart(3, '0')}`
/** The device label of a Rio: "Y001-Yamaha-Rio3224-D2-0606f0" (the end its MAC address, made up). */
export function onlineLabel(unit: number, model: string): string {
  const sum = [...model].reduce((a, c) => a + c.charCodeAt(0), 0)
  return `${unitText(unit)}-Yamaha-${model}-${((0x0606f0 + (unit - 1) * 0x1011 + sum) & 0xffffff).toString(16).padStart(6, '0')}`
}
export const offlineDevice = (model: string, unit: number) => ({ model, unit, label: onlineLabel(unit, model), ins: specOf(model)?.ins ?? 32, outs: specOf(model)?.outs ?? 24 })
export const onlineDevice = (o: Online) => offlineDevice(o.model, o.unit)
export const slotOf = (s: S, unit: number) => s.dante.rack.findIndex((x) => x.model && x.unit === unit)
/** Key of a device's ports: 'Y1', or 'S3' for one without a UNIT ID in place 3. */
export const keyOf = (x: { unit: number }, slot: number) => (x.unit ? `Y${x.unit}` : `S${slot + 1}`)

/** OK of DEVICE SELECT is disabled when the UNIT ID is mounted in another place (RM p.176-177 NOTE). */
export const selectable = (s: S, slot: number, unit: number) => !s.dante.rack.some((x, k) => k !== slot && x.model !== '' && x.unit === unit)
export function mountDevice(d: D, slot: number, x: Omit<DanteDevice, 'recall' | 'only'>): void {
  if (!d.dante.rack[slot] || (x.unit && !selectable(d, slot, x.unit))) return
  const was = d.dante.rack[slot]
  if (was.model && (was.unit !== x.unit || !x.unit)) unmountDevice(d, slot)
  // a D2 is HA READ ONLY from the moment a console finds it (its OM); a D3 starts without
  d.dante.rack[slot] = { ...x, recall: true, only: x.model === 'Rio3224-D2' }
  if (x.unit) d.dante.off = d.dante.off.filter((u) => u !== x.unit)
}
export function unmountDevice(d: D, slot: number): void {
  const x = d.dante.rack[slot]
  if (!x?.model) return
  if (x.unit && !d.dante.off.includes(x.unit)) d.dante.off.push(x.unit)
  if (!x.unit) {
    const key = `S${slot + 1}.`
    d.dante.ins = d.dante.ins.map((p) => (p.startsWith(key) ? 'NONE' : p))
    for (const k of Object.keys(d.dante.outs)) if (k.startsWith(key)) delete d.dante.outs[k]
  }
  d.dante.rack[slot] = empty()
}
export function unmountAll(d: D): void {
  for (let k = 0; k < SLOTS; k++) unmountDevice(d, k)
}
/** Mounts the Rios of the network that are in no place yet, each in the first free one; a mounted one under the same UNIT ID takes the online model. */
export function mountOnline(d: D, online: readonly Online[]): boolean {
  let changed = false
  for (const o of online) {
    const at = slotOf(d, o.unit)
    if (at >= 0 ? d.dante.rack[at].model === o.model : d.dante.off.includes(o.unit)) continue
    const slot = at >= 0 ? at : d.dante.rack.findIndex((x) => !x.model)
    if (slot < 0) break
    mountDevice(d, slot, onlineDevice(o))
    changed = true
  }
  return changed
}
/** Refresh: the network as it is now. */
export function refresh(d: D, online: readonly Online[]): void {
  d.dante.off = []
  mountOnline(d, online)
}

/** The state of a device (RM p.179): Virtual when it is not on the network, Conflict when another model answers to its ID; '' under control. */
export function deviceStatus(s: S, x: DanteDevice, online: readonly Online[]): '' | 'Virtual' | 'Conflict' | 'Not Ctrl' {
  const o = x.unit ? online.find((y) => y.unit === x.unit) : undefined
  return !o ? 'Virtual' : o.model !== x.model ? 'Conflict' : s.dante.consoleId ? '' : 'Not Ctrl'
}
export const controllable = (s: S, x: DanteDevice, online: readonly Online[]) => deviceStatus(s, x, online) === ''
export const hasOnly = (x: DanteDevice) => !!specOf(x.model)?.only
/** REMOTE ONLY can be touched only with With Recall on (RM p.180). */
export const onlyEditable = (s: S, x: DanteDevice, online: readonly Online[]) => hasOnly(x) && x.recall && controllable(s, x, online)

// ---- DANTE PATCH
/** Dante patching is the console's while it has a Control ID and DANTE Patch By is This Console (RM p.169-170). */
export const patchable = (s: S) => s.dante.consoleId > 0 && s.dante.patchBy === 'This Console'
/** The device port DANTE `n` (1-144) takes, '' none. */
export function danteSource(net: Pick<DanteNet, 'ins'>, n: number): string {
  const v = net.ins[n - 1]
  return v === 'NONE' ? '' : v || danteRule(n)
}
/** The mounted device and its port behind a key, or null. */
export function deviceAt(s: S, key: string): { slot: number; no: number } | null {
  const m = /^([YS])(\d+)\.(\d+)$/.exec(key)
  if (!m) return null
  const slot = m[1] === 'Y' ? slotOf(s, Number(m[2])) : Number(m[2]) - 1
  return s.dante.rack[slot]?.model ? { slot, no: Number(m[3]) } : null
}
/** "Y001-001 (#1 Rio3224-D2)" */
export function sourceText(s: S, n: number): string {
  const at = deviceAt(s, danteSource(s.dante, n))
  if (!at || at.no > s.dante.rack[at.slot].ins) return '----'
  const x = s.dante.rack[at.slot]
  return `${x.unit ? unitText(x.unit) : x.label.slice(0, 12)}-${String(at.no).padStart(3, '0')} (#${at.slot + 1} ${x.model})`
}
export function patchIn(d: D, n: number, key: string): void {
  if (patchable(d)) d.dante.ins[n - 1] = key
}
/** Auto Setup: the inputs by the UNIT IDs. */
export const autoPatch = (d: D): void => { if (patchable(d)) d.dante.ins.fill('') }
export const clearPatches = (d: D): void => { if (patchable(d)) d.dante.ins.fill('NONE') }
/** DANTE OUT (1-64) that output `no` of the device in `slot` plays, 0 none. */
export function outSource(s: S, slot: number, no: number): number {
  const x = s.dante.rack[slot]
  return s.dante.outs[`${keyOf(x, slot)}.${no}`] ?? (x.unit ? outRule(x.unit, no) : 0)
}
export function patchOut(d: D, slot: number, no: number, out: number): void {
  if (patchable(d)) d.dante.outs[`${keyOf(d.dante.rack[slot], slot)}.${no}`] = out
}

// ---- the head amps of the Rios
const RIO = /^Y(\d+)\./
/** Channels whose head amp is a Rio's, by channel: 'Y1.5', '' none. */
export function rioPorts(s: S): string[] {
  const units = [...new Set(s.dante.rack.flatMap((x) => (x.unit ? [x.unit] : [])))]
  return channelPorts('', units, activeInputs(s.patch), s.dante).map((p) => (p && RIO.test(p) ? p : ''))
}
type Ha = Pick<Dm7State['channels'][number], 'gain' | 'phantom' | 'gc' | 'gcRef'>
const ha = ({ gain, phantom, gc, gcRef }: Ha): Ha => ({ gain, phantom, gc, gcRef })
/** The channels whose Rio is out of the console's hands, with what their head amps are at now. */
function held(s: S, out: (x: DanteDevice) => boolean): [number, Ha][] {
  if (!s.dante.rack.some((x) => x.unit && out(x))) return []
  return rioPorts(s).flatMap((p, ch): [number, Ha][] => {
    const x = p && s.dante.rack[slotOf(s, Number(RIO.exec(p)![1]))]
    return x && out(x) ? [[ch, ha(s.channels[ch])]] : []
  })
}
/** With Recall (RM p.174): what a recall has to put back, taken before it. */
export const heldByRecall = (s: S) => held(s, (x) => !x.recall)
export function putHeld(d: D, list: [number, Ha][]): void {
  for (const [ch, h] of list) Object.assign(d.channels[ch], h)
}
/** With DANTE Control ID off the Rios' head amps are not the console's (RM p.169): an edit leaves them as they were. */
export function keepHa(prev: Dm7State, next: Dm7State): Dm7State {
  if (next.dante.consoleId || prev.channels === next.channels) return next
  const list = held(next, () => true).filter(([ch]) => { const [a, b] = [prev.channels[ch], next.channels[ch]]; return a !== b && (['gain', 'phantom', 'gc', 'gcRef'] as const).some((k) => a[k] !== b[k]) })
  if (!list.length) return next
  const channels = next.channels.slice()
  for (const [ch] of list) channels[ch] = { ...channels[ch], ...ha(prev.channels[ch]) }
  return { ...next, channels }
}
/** What a Rio has on its own panel: HPF, FREQUENCY and head amps, input by input; `all`: also over what the console knows already. */
export function learnRio(d: D, unit: number, list: readonly RioPort[], all: boolean): void {
  list.forEach((x, i) => {
    const k = `Y${unit}.${i + 1}`
    const was = d.dante.rio[k]
    if (!was || (all && (was.on !== x.on || was.freq !== x.freq || was.gain !== x.gain || was.phantom !== x.phantom))) d.dante.rio[k] = { ...x }
  })
}
/** What the console gives a Rio besides the head amps of its channels: HPF and FREQUENCY, and the head amps no channel takes. */
export function rioOwn(s: S, unit: number): { input: number; on: boolean; freq: number; ha: { gain: number; phantom: boolean } | null }[] {
  if (!s.dante.consoleId || slotOf(s, unit) < 0) return []
  const taken = new Set(rioPorts(s))
  return Array.from({ length: DANTE_PER_UNIT }, (_, i) => [i, s.dante.rio[`Y${unit}.${i + 1}`]] as const).flatMap(([i, x]) =>
    x ? [{ input: i, on: x.on, freq: x.freq, ha: taken.has(`Y${unit}.${i + 1}`) ? null : { gain: x.gain, phantom: x.phantom } }] : [])
}
export const rioPort = (s: S, key: string): RioPort => s.dante.rio[key] ?? { on: false, freq: 80, gain: -6, phantom: false }
export function editRioPort(d: D, key: string, to: Partial<RioPort>): void {
  d.dante.rio[key] = { ...rioPort(d, key), ...to }
}
/** The head amp behind a Rio input: of the channel on it, else as `rioPort` keeps it. */
export function rioHa(s: S, key: string): { gain: number; phantom: boolean; gc: boolean; channel: number } {
  const channel = rioPorts(s).indexOf(key)
  const { gain, phantom } = rioPort(s, key)
  return channel < 0 ? { gain, phantom, gc: false, channel } : { ...ha(s.channels[channel]), channel }
}
export function setRioHa(d: D, key: string, to: { gain?: number; phantom?: boolean; gc?: boolean }): void {
  const list = rioPorts(d).flatMap((p, ch) => (p === key ? [ch] : []))
  for (const ch of list) Object.assign(d.channels[ch], to)
  if (!list.length) { const { gc: _, ...own } = to; editRioPort(d, key, own) }
}
export const stepRioFreq = (hz: number, n: number) => RIO_HPF_HZ[Math.max(0, Math.min(RIO_HPF_HZ.length - 1, nearStep(hz) + n))]
