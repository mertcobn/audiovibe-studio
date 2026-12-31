// The racks as the worklet runs them (rackEngine.ts): what every patched plug-in, GEQ, PEQ and Automixer channel is set to, and
// where it is patched. A plug-in is 'p<unit>.0'; the B of a DUAL one, a unit of its own, 'p<unit>.1'; a GEQ 'g<half>', a channel of the Automixer 'a<n>'.

import { GEQ_HZ, geqDesign, peqDesign } from '@audiovibe/cl5/dsp/rackDsp'
import type { ReverbSettings, ReverbTone } from '@audiovibe/cl5/dsp/reverbDsp'
import { modeNow } from '../model/automix'
import { eqFilters } from '../model/eq'
import { nodeOf } from '../model/gains'
import { activeInputs, outputSources } from '../model/patch'
import { effectOf, MIX_BAL, plugType, PREMIUM_OF, type Params } from '../model/plugins'
import { blockFrom, geqs, mounted, rackPort, sources, type Block } from '../model/rack'
import type { GeqUnit, PlugUnit } from '../model/rackState'
import { INSERT_POINTS, OUT_INSERT_POINTS, type Pm7State } from '../model/state'
import { stripOf } from '../model/strips'
import { JACKS, N_NODES, PHONES0, VIRTUAL } from './protocol'
import type { RackWires, UnitProc } from './rackEngine'

const TONES: Record<string, ReverbTone> = { HALL: 'hall', ROOM: 'room', STAGE: 'stage', PLATE: 'plate' }
/** A reverb's knobs as its DSP takes them (cl5 model/reverb.ts rackReverb). */
function reverbOf(name: string, p: Params): ReverbSettings {
  const num = (k: string) => (typeof p[k] === 'number' ? (p[k] as number) : undefined)
  const part = (k: string) => (num(k) === undefined ? undefined : num(k)! / 100)
  const gate = num('GATE LVL')
  return {
    tone: TONES[String(p[name === 'Stereo Reverb' ? 'REV TYPE' : 'TYPE']).toUpperCase()] ?? 'hall',
    time: (num('REV TIME') ?? 2000) / 1000, preDelay: (num('INI. DLY') ?? 0) / 1000, hiRatio: num('HI. RATIO'), loRatio: num('LO. RATIO'), loFreq: num('LO.FREQ'), diffusion: num('DIFF.'),
    size: num('ROOM SIZE') === undefined ? undefined : Math.min(1.4, Math.max(0.25, num('ROOM SIZE')! / 20)),
    density: part('DENSITY'), erDelay: num('E/R DLY') === undefined ? undefined : num('E/R DLY')! / 1000, erBal: part('E/R BAL.'), hpf: num('HPF') ?? 0, lpf: num('LPF') ?? 0,
    gate: gate === undefined ? null : { level: gate, attack: (num('ATTACK') ?? 0) / 1000, hold: (num('HOLD') ?? 0) / 1000, decay: (num('DECAY') ?? 0) / 1000 },
    ...(name === 'REV-X' ? { envelope: ((num('DECAY') ?? 32) / 53) * 0.15 } : {}),
  }
}
function plugProc(u: PlugUnit, side: number): UnitProc {
  const t = plugType(u.type)!
  const p = u.params[side]
  const mix = u.bypass[side] ? 0 : typeof p[MIX_BAL] === 'number' ? (p[MIX_BAL] as number) / 100 : 1
  const base = { kind: 'plug' as const, own: t.dsp === 'own', mono: t.ins === 1, link: u.version !== 'DUAL' && p.LINK !== 'OFF', mix }
  if (t.dsp === 'premium') return { ...base, type: PREMIUM_OF[t.name], proc: p }
  if (/^(REV-X|Reverb|Stereo Reverb)$/.test(t.name)) return { ...base, type: t.name, fx: reverbOf(t.name, p) }
  if (t.dsp === 'fx') { const type = t.name === 'Comp276' ? 'COMP276S' : effectOf(t, p, u.version); return { ...base, type, fx: { kind: 'fx', type, params: p } } }
  return t.tab === 'DELAY / MOD' ? { ...base, type: t.name, fx: { kind: 'fx', type: t.name, params: p } } : { ...base, type: t.name, proc: p }
}
function geqProc(u: GeqUnit, fs: number): UnitProc {
  const p = u.peq
  const biquads = p
    ? [...eqFilters(fs, { on: true, type: p.type, lowShelf: p.lowShelf, highShelf: p.highShelf, bands: p.bands }), ...(peqDesign(fs, { bands: [], hpf: { on: false, freq: 20, slope: 12 }, lpf: { on: false, freq: 20000, slope: 12 }, notch: p.notch }) ?? [])]
    : geqDesign(fs, GEQ_HZ.map((_, i) => u.gain[i] ?? 0)) ?? []
  return { kind: 'eq', on: u.on, biquads }
}

export const unitId = (b: Block, dual = false) => (b.kind === 'plug' ? `p${b.at}.${dual ? b.side : 0}` : b.kind === 'geq' ? `g${b.at}` : b.kind === 'board' ? `o${b.at}` : `a${b.at}`)
/** The unit of the worklet a block is, and which of its sides. */
export function unitOf(s: Pm7State, b: Block): [string, number] {
  const dual = b.kind === 'plug' && s.rack.units[b.at]?.version === 'DUAL'
  return [unitId(b, dual), b.kind === 'board' || (b.kind === 'plug' && !dual) ? b.side : 0]
}

const seen = new WeakMap<object, Map<string, { proc: UnitProc; key: string }>>()
/** Units that differ from what the worklet has (`sent`, brought up to date); null: gone. Only those that are patched run. */
export function rackUnits(s: Pm7State, fs: number, sent: Map<string, string>): [string, UnitProc | null][] {
  const list: [string, UnitProc | null][] = []
  const here = new Set<string>()
  const add = (id: string, of: object, make: () => UnitProc) => {
    here.add(id)
    let m = seen.get(of)
    if (!m) seen.set(of, (m = new Map()))
    let k = m.get(id)
    if (!k) { const proc = make(); m.set(id, (k = { proc, key: JSON.stringify(proc) })) }
    if (sent.get(id) === k.key) return
    sent.set(id, k.key)
    list.push([id, k.proc])
  }
  for (const [at, u] of mounted(s.rack)) u.params.forEach((_, k) => { if (u.version === 'DUAL' ? u.src[k] : u.src.some(Boolean)) add(`p${at}.${k}`, u, () => plugProc(u, k)) })
  for (const [at, u] of geqs(s.rack)) if (u.src) add(`g${at}`, u, () => geqProc(u, fs))
  for (const [at, u] of Object.entries(s.rack.boards)) add(`o${at}`, u, () => ({ kind: 'board' }))
  const { auto } = s.rack
  auto.ch.forEach((c, i) => { if (c.src) add(`a${i}`, { c, m: auto.mute }, () => ({ kind: 'auto', group: c.group, mode: modeNow(auto, c), weight: c.weight, mute: auto.mute[c.group] })) })
  for (const id of [...sent.keys()]) if (!here.has(id)) { sent.delete(id); list.push([id, null]) }
  return list
}

/** Where an insert sits: a node, a row of VIRTUAL (MONITOR, CUE) or the PHONES the headphones are in. */
const hostOf = (strip: string) => { if (strip.startsWith('ph ')) return PHONES0 + (strip.endsWith('r') ? 1 : 0); const row = VIRTUAL.indexOf(strip); return row >= 0 ? N_NODES + row : nodeOf(strip) }
/** Whether an INSERT is switched on, and its point in the order of the signal. */
function insertAt(s: Pm7State, n: number, strip: string): number {
  const [kind, bus] = strip.split(' ')
  const b = bus === 'b' ? 1 : 0
  if (kind === 'mon') return s.monitor.insert[b] ? 0 : -1
  if (kind === 'cue') return s.cue.insert[b] ? 0 : -1
  if (kind === 'ph') return b === (s.monitor.plug ? 1 : 0) && s.phones[b].insert ? 0 : -1
  const x = stripOf(s, kind === 'st' ? `${kind} ${bus}` : strip)
  if (!x?.insert[n]) return -1
  return Math.max((INSERT_POINTS as readonly string[]).indexOf(x.insertPoint[n]), (OUT_INSERT_POINTS as readonly string[]).indexOf(x.insertPoint[n]), 0)
}
export function rackWires(s: Pm7State): RackWires {
  const w: RackWires = { inserts: [], sends: [], returns: [], cues: [], keys: [], outs: [] }
  const add = (b: Block, src: string) => {
    if (!src) return
    const [id, side] = unitOf(s, b)
    const m = /^ins (\d) (\d) (.+)$/.exec(src)
    if (!m) { const n = nodeOf(src); if (n >= 0) w.sends.push([id, side, n]); return }
    const point = insertAt(s, Number(m[1]), m[3])
    const host = hostOf(m[3])
    if (point >= 0 && host >= 0) w.inserts.push([host, point, Number(m[1]) * 4 + Number(m[2]), id, side])
  }
  for (const [at, u] of mounted(s.rack)) {
    u.src.forEach((x, side) => add({ kind: 'plug', at, side }, x))
    if (u.key && nodeOf(u.key) >= 0) u.params.forEach((_, k) => w.keys.push([`p${at}.${k}`, nodeOf(u.key)]))
  }
  for (const [at, u] of geqs(s.rack)) add({ kind: 'geq', at, side: 0 }, u.src)
  for (const [at, u] of Object.entries(s.rack.boards)) u.src.forEach((x, side) => add({ kind: 'board', at: Number(at), side }, x))
  outputSources(s).forEach((x, j) => { const b = x.startsWith('iout ') ? sources(s.rack).get(x.replace(/^iout/, 'ins')) : undefined; if (b?.kind === 'board' && j < JACKS) w.outs.push([j, ...unitOf(s, b)]) })
  s.rack.auto.ch.forEach((c, at) => add({ kind: 'auto', at, side: 0 }, c.src))
  activeInputs(s.patch).forEach((p, ch) => { const b = /^(PLUG|GEQ) /.test(p) ? rackPort(s.rack, p) : null; if (b) w.returns.push([ch, ...unitOf(s, b)]) })
  s.ui.rk.cue.forEach((c, k) => {
    const b = blockFrom(c)
    if (!b) return
    // a STEREO one is heard with both sides, a side of a DUAL one in the middle
    for (const r of [0, 1]) { const [id, side] = unitOf(s, b); w.cues.push([4 + 2 * k + r, id, b.kind === 'plug' && s.rack.units[b.at]?.version !== 'DUAL' ? r : side]) }
  })
  return w
}
