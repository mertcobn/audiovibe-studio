// The windows of the I/O racks and of CS1 behind SYSTEM CONFIG (OM p.111-126): the cards with their ports, the head amps, and what a touch
// or a knob does there. Buttons: 'io|<what>|<port or place>'; knobs: 'io:<what>:<port or place>'.
// The head amp of a port is the one of every channel it plays into (or of INPUT TO TALKBACK); without one the port keeps it itself and hands it to
// the channel that is patched to it.

import type { Draft } from 'immer'
import { RIO_HPF_HZ } from '@audiovibe/device-kit'
import { channelAt } from './dante'
import { FS_FORMATS, portHa, portIn, portOut, PORT_HPF, rioStep, SIDE, TRIM, type PortHa, type PortIn, type PortOut, type PortRio } from './ioState'
import { lin, log, type Param } from './params'
import { activeInputs, outputCell, RACK_INS, RACK_OUT0, RACK_OUTS, rackIn } from './patch'
import { CHANNELS, GAIN_MAX, GAIN_MIN, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
/** A card with parameters. `ins`: ports, `outs`: places, one for each column of its window; `kind`: with head amps, outputs, or AES/EBU. */
export interface Card { id: string; box: string; name: string; kind: 'ha' | 'out' | 'aes'; silk: boolean; ins: string[]; outs: number[] }

const run = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i))
export const CS_CARDS = ['CS1:OMNI', 'CS1:OMNIOUT', 'CS1:AES']
/** RY 1-4 hold RY16-ML-SILK, RY 5 RY16-DA, RY 6 RY16-AE: the unit of the product photo. */
export const RY_CARDS = ['RY16-ML-SILK', 'RY16-ML-SILK', 'RY16-ML-SILK', 'RY16-ML-SILK', 'RY16-DA', 'RY16-AE']

export function cardOf(id: string): Card | null {
  switch (id) {
    case 'CS1:OMNI': return { id, box: 'CS1', name: 'OMNI IN', kind: 'ha', silk: true, ins: run(8, (i) => `OMNI ${i + 1}`), outs: [] }
    case 'CS1:OMNIOUT': return { id, box: 'CS1', name: 'OMNI OUT', kind: 'out', silk: false, ins: [], outs: run(8, (i) => i) }
    case 'CS1:AES': return { id, box: 'CS1', name: 'AES/EBU', kind: 'aes', silk: false, ins: run(8, (i) => `AES ${i + 1}`), outs: run(8, (i) => 8 + (i >> 1)) }
  }
  const m = /^M([1-8]):RY([1-6])$/.exec(id)
  if (!m) return null
  const [unit, ry] = [Number(m[1]), Number(m[2])]
  const [from, out] = [(unit - 1) * RACK_INS + 1, RACK_OUT0 + (unit - 1) * RACK_OUTS]
  const base = { id, box: `M${unit} RY SLOT${ry}`, name: RY_CARDS[ry - 1], silk: ry < 5 }
  if (ry < 5) return { ...base, kind: 'ha', ins: run(16, (i) => `RPIO ${from + (ry - 1) * 16 + i}`), outs: [] }
  if (ry === 5) return { ...base, kind: 'out', ins: [], outs: run(16, (i) => out + i) }
  return { ...base, kind: 'aes', ins: run(16, (i) => `RPIO ${from + 64 + i}`), outs: run(16, (i) => out + 16 + (i >> 1)) }
}
/** The card an input port is on: 'M1:RY2'. */
export function slotOf(port: string): string {
  const [kind, n] = port.split(' ')
  if (kind !== 'RPIO') return kind === 'OMNI' ? 'CS1:OMNI' : kind === 'AES' ? 'CS1:AES' : ''
  const r = rackIn(Number(n))
  return `M${r.unit}:${r.slot}`
}

// ---- the ports

const IN: PortIn = portIn()
const OUT: PortOut = portOut()
const HA: PortHa = portHa()
/** The odd port of a pair, where its common settings stand. */
export const oddOf = (port: string) => { const [kind, n] = port.split(' '); return `${kind} ${Number(n) - 1 + (Number(n) % 2)}` }
export const evenOf = (port: string) => { const [kind, n] = oddOf(port).split(' '); return `${kind} ${Number(n) + 1}` }
export const inOf = (s: S, port: string): PortIn => (s.io.in[port] as PortIn | undefined) ?? IN
export const outOf = (s: S, at: number | string): PortOut => (s.io.out[at] as PortOut | undefined) ?? OUT
export const msOn = (s: S, port: string) => port !== '' && inOf(s, oddOf(port)).ms
export const withRecall = (s: S, card: string) => s.io.recall[card] !== false
/** Whether the channels of an input port are on TWINLANe (those of the back always are there). */
export const onTwin = (s: S, port: string) => !port.startsWith('RPIO ') || s.io.twin[slotOf(port)] !== false
const editIn = (d: D, port: string): PortIn => (d.io.in[port] ??= portIn())
const editOut = (d: D, at: string): PortOut => (d.io.out[at] ??= portOut())

/** Channels playing a port at the moment. */
export const channelsOf = (s: S, port: string): number[] => activeInputs(s.patch as Pm7State['patch']).flatMap((p, i) => (p === port ? [i] : []))
export function haOf(s: S, port: string): PortHa {
  const ch = channelsOf(s, port)[0]
  if (ch !== undefined) return s.channels[ch]
  if (s.talk.input.port === port) return { gcGain: s.talk.input.gain, ...s.talk.input }
  return (s.io.ha[port] as PortHa | undefined) ?? HA
}
export function editHa(d: D, port: string, fn: (ha: PortHa) => void): void {
  const list: PortHa[] = channelsOf(d, port).map((i) => d.channels[i])
  if (d.talk.input.port === port) { const x: PortHa = { gcGain: d.talk.input.gain, ...d.talk.input, silk: d.talk.input.silk }; fn(x); Object.assign(d.talk.input, { gain: x.gain, phantom: x.phantom, gc: x.gc }) }
  else if (!list.length) list.push((d.io.ha[port] ??= portHa()))
  list.forEach(fn)
}
/** After a patch: channels that came to a port which kept a head amp of its own take it over. */
export function handOver(d: D, before: readonly string[]): void {
  if (!Object.keys(d.io.ha).length) return
  const now = activeInputs(d.patch as Pm7State['patch'])
  const taken = new Set<string>()
  for (let i = 0; i < CHANNELS; i++) {
    const ha = now[i] !== before[i] ? d.io.ha[now[i]] : undefined
    if (!ha) continue
    Object.assign(d.channels[i], { ...ha, silk: { ...ha.silk } })
    taken.add(now[i])
  }
  for (const p of taken) delete d.io.ha[p]
}
/** What a recall leaves alone: head amps and output patches of cards whose WITH RECALL is off. */
export function keepIo(d: D, was: Pm7State): void {
  const io = was.io
  Object.assign(d.io, { recall: { ...io.recall }, twin: { ...io.twin }, fs: { ...io.fs }, mode2: { ...io.mode2 }, rio: { ...io.rio, ...d.io.rio } })
  // a Rio of HY SLOT2 with WITH RECALL off
  was.dante.rack.forEach((x, slot) => {
    if (!x.unit || x.recall) return
    for (let no = 1; no <= x.ins; no++) {
      const key = `Y${x.unit}.${no}`
      if (io.rio[key]) d.io.rio[key] = { ...io.rio[key] }
      const at = channelAt(was, slot, no)
      if (!at) continue
      const ha = haOf(was, at.port)
      editHa(d, at.port, (h) => Object.assign(h, { gain: ha.gain, phantom: ha.phantom, gc: ha.gc, gcGain: ha.gcGain }))
    }
  })
  for (const [id, on] of Object.entries(io.recall)) {
    const card = on ? null : cardOf(id)
    if (!card) continue
    for (const port of card.ins) {
      const ha = haOf(was, port)
      if (card.kind === 'ha') editHa(d, port, (x) => Object.assign(x, { gain: ha.gain, phantom: ha.phantom, gc: ha.gc, gcGain: ha.gcGain, silk: { ...ha.silk } }))
      if (io.in[port]) d.io.in[port] = structuredClone(io.in[port]); else delete d.io.in[port]
    }
    for (const at of new Set(card.outs)) {
      const [to, k] = outputCell(d.patch as Pm7State['patch'], at)
      const [from] = outputCell(was.patch, at)
      to[k] = from[k]
      if (io.out[at]) d.io.out[at] = structuredClone(io.out[at]); else delete d.io.out[at]
    }
  }
}

/** HPF and FREQUENCY of a Rio's input ('Y1.5'). */
export const rioOf = (s: S, port: string): PortRio => (s.io.rio[port] as PortRio | undefined) ?? { on: false, freq: 80 }
/** A Rio3224-D or a rack of its time has the HPF on and off only, at 80 Hz. TODO(verify) which of the older racks have FREQUENCY. */
export const rioHasFreq = (model: string) => /-D[23]$/.test(model)
/** What a Rio has to know besides its patched head amps: the HPFs set here, by input from 0. */
export const rioHpf = (s: S, unit: number): { input: number; on: boolean; freq: number }[] =>
  Object.entries(s.io.rio).flatMap(([k, v]) => { const [u, n] = k.slice(1).split('.').map(Number); return u === unit ? [{ input: n - 1, ...v }] : [] })
/** The HPFs as the Rio has them; `all` false: only those of inputs not known here yet. */
export function learnRio(d: D, unit: number, list: readonly { on: boolean; freq: number }[], all: boolean): void {
  list.forEach(({ on, freq }, i) => {
    const port = `Y${unit}.${i + 1}`
    const was = d.io.rio[port]
    if (!was || (all && (was.on !== on || was.freq !== freq))) d.io.rio[port] = { on, freq }
  })
}

/** What an RPio622 itself has to know besides its patched head amps: those no channel takes, by input from 0, and SRC of its AES/EBU pairs, IN then OUT. */
export function rackOwn(s: S, unit: number): { ha: { input: number; gain: number; phantom: boolean }[]; src: boolean[] } {
  const ports = [1, 2, 3, 4].flatMap((n) => cardOf(`M${unit}:RY${n}`)!.ins)
  const taken = new Set([...activeInputs(s.patch as Pm7State['patch'])])
  const ae = cardOf(`M${unit}:RY6`)!
  const pairs = run(8, (i) => i * 2)
  return {
    ha: ports.flatMap((p, input) => (taken.has(p) ? [] : [{ input, gain: haOf(s, p).gain, phantom: haOf(s, p).phantom }])),
    src: [...pairs.map((i) => inOf(s, ae.ins[i]).src), ...pairs.map((i) => outOf(s, ae.outs[i]).src)],
  }
}

// ---- touches and knobs

export const IO_TWIN = 16
/** TWINLANe channels: those of a real rack's card ('M1:RY1') are on until taken off, those of one set offline ('V1:RY1') off until put on. */
/** TWINLANe channels a card asks for in this window: on the network, or as touched and not applied yet. */
const twinOn = (s: S, slot: string) => (slot[0] === 'V' ? s.io.twin[slot] === true : s.io.twin[slot] !== false)
export const twinNow = (s: S, slot: string) => twinOn(s, slot) !== s.ui.ioDraft.split(',').includes(slot)
/** TWINLANe channels the rack M`unit` uses: 16 a slot of inputs that is on the network. */
export const rackUses = (s: S, unit: number) => [1, 2, 3, 4, 6].filter((n) => s.io.twin[`M${unit}:RY${n}`] !== false).length * 16
export function pressIo(d: D, what: string, at: string, v = ''): void {
  switch (what) {
    case 'phantom': editHa(d, at, (h) => { h.phantom = !h.phantom }); return
    case 'gc': { const on = !haOf(d, at).gc; editHa(d, at, (h) => { h.gc = on; if (on) h.gcGain = h.gain }); return }
    case 'silk': { const on = !haOf(d, at).silk.on; editHa(d, at, (h) => { h.silk.on = on }); return }
    case 'color': { const c = haOf(d, at).silk.color === 'BLUE' ? 'RED' : 'BLUE'; editHa(d, at, (h) => { h.silk.color = c as never }); return }
    case 'phase': { const p = editIn(d, at); p.invert = !p.invert; return }
    case 'hpf': { const p = editIn(d, at); p.hpf.on = !p.hpf.on; return }
    case 'rhpf': d.io.rio[at] = { ...rioOf(d, at), on: !rioOf(d, at).on }; return
    case 'ms': { const p = editIn(d, oddOf(at)); p.ms = !p.ms; return }
    case 'src': { const p = editIn(d, oddOf(at)); p.src = !p.src; return }
    case 'odelay': { const p = editOut(d, at); p.delay.on = !p.delay.on; return }
    case 'ophase': { const p = editOut(d, at); p.invert = !p.invert; return }
    case 'osrc': { const p = editOut(d, at); p.src = !p.src; return }
    case 'rate': editOut(d, at).rate = v; return
    case 'recall': d.io.recall[at] = !withRecall(d, at); return
    case 'fs': if ((FS_FORMATS as readonly string[]).includes(v)) d.io.fs[at] = v; return
    case 'ask-mode': d.ui.sub = `iomode|${at}|${d.io.mode2[at] ? 2 : 1}`; return
    case 'mode-pick': d.ui.sub = d.ui.sub.replace(/\d$/, at); return
    case 'mode': d.io.mode2[at] = v === '2'; d.ui.sub = ''; return
    // TWINLANe: touched slots wait for APPLY
    case 'twin': { const l = new Set(d.ui.ioDraft.split(',').filter(Boolean)); if (!l.delete(at)) l.add(at); d.ui.ioDraft = [...l].join(','); return }
    case 'revert': d.ui.ioDraft = ''; return
    case 'apply': for (const slot of d.ui.ioDraft.split(',').filter(Boolean)) d.io.twin[slot] = !twinOn(d, slot); d.ui.ioDraft = ''
  }
}
/** × of the I/O rack window asks while changes wait for APPLY (OM p.114). */
export const askLeave = (s: S) => /^setup\/io\//.test(s.ui.popup) && s.ui.ioDraft !== ''
export const LEAVE = 'TWINLANe CONFIGURATION|Changes you made have not been applied yet.\\nDo you want to change this screen?|io~leave'

export function ioParam(s: S, name: string): Param | undefined {
  const [, what, at = ''] = name.split(':')
  const d = s as D
  switch (what) {
    case 'gain': return lin(() => haOf(s, at).gain, (v) => editHa(d, at, (h) => { h.gain = v }), GAIN_MIN, GAIN_MAX, 1, GAIN_MIN, 'fill', 1)
    case 'texture': return lin(() => haOf(s, at).silk.texture, (v) => editHa(d, at, (h) => { h.silk.texture = v }), 0, 10, 0.1, 0, 'fill', 0.1)
    case 'freq': return log(() => inOf(s, at).hpf.freq, (v) => { editIn(d, at).hpf.freq = v }, ...PORT_HPF, 24, 80)
    case 'rfreq': return lin(() => rioStep(rioOf(s, at).freq), (v) => { d.io.rio[at] = { ...rioOf(s, at), freq: RIO_HPF_HZ[Math.round(v)] } }, 0, RIO_HPF_HZ.length - 1, 1, rioStep(80), 'fill', 1)
    case 'sgain': return lin(() => inOf(s, oddOf(at)).sGain, (v) => { editIn(d, oddOf(at)).sGain = v }, ...SIDE, 1, 0, 'fill', 0.1)
    case 'ogain': return lin(() => outOf(s, at).trim, (v) => { editOut(d, at).trim = v }, ...TRIM, 1, 0, 'fill', 0.1)
    case 'odelay': { const ms = outOf(s, at).delay.ms; return lin(() => ms, (v) => { editOut(d, at).delay.ms = v }, 0, 1000, ms < 10 ? 0.1 : ms < 100 ? 1 : 10, 0, 'fill', 0.02) }
  }
}
export function ioText(s: S, name: string): string {
  const [, what, at = ''] = name.split(':')
  const v = ioParam(s, name)?.value ?? 0
  switch (what) {
    case 'gain': return `${v > 0 ? '+' : ''}${Math.round(v)}`
    case 'texture': return v.toFixed(1)
    case 'freq': return v >= 1000 ? `${(v / 1000).toFixed(2)}k` : v < 100 ? v.toFixed(1) : String(Math.round(v))
    case 'rfreq': { const hz = RIO_HPF_HZ[v]; return hz < 100 ? hz.toFixed(1) : String(hz) }
    case 'sgain': return v === 0 ? 'STEREO' : v <= SIDE[0] ? 'MONO' : v >= SIDE[1] ? 'EXP.ST' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`
    case 'ogain': return v <= TRIM[0] ? '-∞' : v.toFixed(1)
    case 'odelay': return outOf(s, at).delay.ms.toFixed(2)
  }
  return ''
}

/** The window's card and the eight columns its tab shows: popup 'setup/card/M1:RY1/<in|out>/<0|1>'. */
export function openCard(s: S): { card: Card; side: 'in' | 'out'; first: number } | null {
  const [menu, page, id, side, tab] = s.ui.popup.split('/')
  const card = menu === 'setup' && page === 'card' ? cardOf(id) : null
  if (!card) return null
  const out = card.kind === 'out' || side === 'out'
  return { card, side: out ? 'out' : 'in', first: tab === '1' && card.outs.length + card.ins.length > 8 && (out ? card.outs : card.ins).length > 8 ? 8 : 0 }
}
/** Columns stand over encoders 2-9; the knobs of each, the first one theirs until another is touched. */
export function ioKnobs(s: S): Record<number, string[]> {
  const o = openCard(s)
  if (!o) return {}
  const { card, side, first } = o
  return Object.fromEntries(run(8, (i) => {
    if (side === 'out') return [i + 2, [`io:ogain:${card.outs[first + i]}`, `io:odelay:${card.outs[first + i]}`]]
    const p = card.ins[first + i]
    const pair = i % 2 ? [`io:sgain:${oddOf(p)}`] : []
    return [i + 2, card.kind === 'ha' ? [`io:gain:${p}`, `io:texture:${p}`, `io:freq:${p}`, ...pair] : pair]
  }))
}
/** I/O DEVICE of a Rio (dante.ts 'dt-ha'): the head amp and the FREQUENCY of each of its eight columns. */
export function rioKnobs(s: S): Record<number, string[]> {
  const [, slot, tab] = s.ui.sub.split('|').map(Number)
  const x = s.dante.rack[slot]
  if (!x?.model) return {}
  return Object.fromEntries(run(8, (i) => {
    const no = (tab || 0) * 8 + i + 1
    const at = channelAt(s, slot, no)
    return [i + 2, [...(at ? [`io:gain:${at.port}`] : []), ...(x.unit && rioHasFreq(x.model) && no <= x.ins ? [`io:rfreq:Y${x.unit}.${no}`] : [])]]
  }))
}
