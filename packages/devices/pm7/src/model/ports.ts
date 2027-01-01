// The port windows: INPUT PATCH and OUTPUT PATCH (OM p.167, p.174). `ui.sub` 'port|in|<what plays it>' takes one port,
// 'port|out|<source>' any number; `ui.port` is the group of ports on the knob.

import type { Draft } from 'immer'
import { select } from './layers'
import { blockFrom, geqName, geqs, sources, mounted, outputOf, portOf, setSource, sourceOf, sourceText, unitName } from './rack'
import { allOutputs, outputCell, RACK_INS, RACK_OUT0, RACK_OUTS, rackIn, rackOut } from './patch'
import { AUTO_CH, RACK_LETTERS } from './rackState'
import { CHANNELS, MATRICES, MIXES, type Pm7State } from './state'
import { kindOf, numOf, stripOf } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
export interface PortGroup { label: string; ports: string[]; names?: string[] }
const run = (kind: string, from: number, n: number) => Array.from({ length: n }, (_, i) => `${kind} ${from + i}`)
const slots = Array.from({ length: 6 }, (_, i) => i * 24)
export const IN_GROUPS: PortGroup[] = [
  { label: 'CS1:OMNI IN 1-8', ports: run('OMNI', 1, 8) }, { label: 'CS1:AES/EBU 1-8', ports: run('AES', 1, 8) },
  ...slots.map((a) => ({ label: `DSP:HY SLOT2 ${a + 1}-${a + 24}`, ports: run('DANTE', a + 1, 24) })),
]
/** Outputs by their place: the jacks on the back, then the Dante ports. */
export const OUT_GROUPS: PortGroup[] = [
  { label: 'CS1:OMNI OUT 1-8', ports: run('OUT', 0, 8) }, { label: 'CS1:AES/EBU 1-8', ports: run('OUT', 8, 4), names: ['1/2', '3/4', '5/6', '7/8'] },
  ...slots.map((a) => ({ label: `DSP:HY SLOT2 ${a + 1}-${a + 24}`, ports: run('OUT', 12 + a, 24) })),
]

/** The RPio622s on the network, card by card. */
const rackInGroups = (s: S): PortGroup[] => s.racks.flatMap(({ unit }) => [0, 1, 2, 3, 4].map((c) => {
  const from = (unit - 1) * RACK_INS + c * 16 + 1
  return { label: `M${unit}:RY SLOT${c < 4 ? c + 1 : 6} 1-16`, ports: run('RPIO', from, 16), names: Array.from({ length: 16 }, (_, i) => String(i + 1)) }
}))
const rackOutGroups = (s: S): PortGroup[] => s.racks.flatMap(({ unit }) => {
  const from = RACK_OUT0 + (unit - 1) * RACK_OUTS
  return [{ label: `M${unit}:RY SLOT5 1-16`, ports: run('OUT', from, 16) }, { label: `M${unit}:RY SLOT6 1-16`, ports: run('OUT', from + 16, 8) }].map((g) => ({ ...g, names: g.ports.map((p) => rackOut(Number(p.slice(4)) - RACK_OUT0).no) }))
})

/** What else a channel can play: the mounted plug-ins by half racks, the GEQs and the Automixer, the recorder (OM p.248, p.264, p.299). */
export function rackGroups(s: S): PortGroup[] {
  const out: PortGroup[] = []
  const add = (label: string, port: string, name: string) => {
    let g = out.find((x) => x.label === label)
    if (!g) out.push((g = { label, ports: [], names: [] }))
    g.ports.push(port)
    g.names!.push(name)
  }
  for (const [at, u] of mounted(s.rack)) {
    const half = Math.floor((at % 16) / 8) * 8
    for (const side of [0, 1]) add(`PLUG-IN ${RACK_LETTERS[at >> 4]}${half + 1}-${RACK_LETTERS[at >> 4]}${half + 8}`, portOf({ kind: 'plug', at, side }), `${unitName(at)} ${(u.version === 'DUAL' ? 'AB' : 'LR')[side]}`)
  }
  s.rack.auto.ch.forEach((_, i) => { const a = i - (i % 24); add(`AUTOMIXER ${a + 1}-${Math.min(AUTO_CH, a + 24)}`, `GEQ ${i + 1}`, String(i + 1)) })
  for (const [half] of geqs(s.rack)) { const a = half - (half % 24); add(`GEQ ${a / 2 + 1}-${a / 2 + 12}`, `GEQ ${half + 1}`, geqName(half).slice(3)) }
  return [...out, { label: 'USB RECORDER', ports: ['USB 1', 'USB 2'], names: ['L', 'R'] }]
}
const some = (label: string, kind: string, n: number, step = 24): PortGroup[] => Array.from({ length: Math.ceil(n / step) }, (_, i) => ({ label: `${label} ${i * step + 1}-${Math.min(n, (i + 1) * step)}`, ports: run(kind, i * step + 1, Math.min(step, n - i * step)) }))
const STEREO: PortGroup = { label: 'STEREO', ports: ['st a l', 'st a r', 'st b l', 'st b r'], names: ['AL', 'AR', 'BL', 'BR'] }
const BUSES = [...some('MIX', 'mix', MIXES), ...some('MATRIX', 'mtx', MATRICES), STEREO]
/** An INSERT as a source of the rack names no block yet: 'ins 0 ? ch 5' goes to its first free one. */
const INSERTS = [0, 1].flatMap((n) => [...some('CH', 'ch', CHANNELS), ...BUSES].map((g): PortGroup => ({ ...g, label: `INS${n + 1} ${g.label}`, names: g.names ?? g.ports.map((_, i) => String(numOf(g.ports[i]) + 1)), ports: g.ports.map((p) => `ins ${n} ? ${p}`) })))
/** What a rack block, the recorder and an EXT key can hear. */
const SOURCES: Record<string, PortGroup[]> = {
  src: [...BUSES, ...INSERTS], rec: [...some('DSP:CH', 'ch', CHANNELS).map((g) => ({ ...g, ports: g.ports.map((p) => `dout ${p.slice(3)}`) })), ...BUSES],
  key: [...some('CH', 'ch', CHANNELS), ...BUSES],
}
/** Channel inputs, A and B side by side. */
const CHANNEL_INPUTS = Array.from({ length: CHANNELS / 12 }, (_, i): PortGroup => { const ch = Array.from({ length: 12 }, (_, k) => i * 12 + k + 1); return { label: `DSP:CH ${ch[0]}A-${ch[11]}B`, ports: ch.flatMap((n) => [`A ${n}`, `B ${n}`]), names: ch.flatMap((n) => [`${n}A`, `${n}B`]) } })
function groupsOf(s: S, side: string, what: string): PortGroup[] {
  return side === 'in' && what.startsWith('board') ? [...IN_GROUPS, ...rackInGroups(s)] : side === 'in' ? [...IN_GROUPS, ...rackInGroups(s), ...rackGroups(s)] : side === 'dst' || side === 'usb' ? CHANNEL_INPUTS : SOURCES[side] ?? [...OUT_GROUPS, ...rackOutGroups(s)]
}

/** 'OMNI 3' → 'CS1:OMNI3', as the buttons write a port. */
export const portText = (p: string) => (!p ? '----' : /^(PLUG|GEQ|USB)/.test(p) ? rackText(p) : p.startsWith('DANTE') ? `DSP:HY2-${p.slice(6)}` : p.startsWith('RPIO') ? rackPort(Number(p.slice(5))) : `CS1:${p.replace(' ', '')}`)
const rackPort = (n: number) => { const r = rackIn(n); return `M${r.unit}:${r.slot}-${r.no}` }
/** 'PLUG 1 L' → 'PLUG:a1 L', 'GEQ 3' → 'GEQ2A', 'USB 1' → 'USB:L'. */
function rackText(p: string): string {
  const n = Number(p.split(' ')[1]) - 1
  return p.startsWith('PLUG') ? `PLUG:${unitName(n)} ${p.split(' ')[2]}` : p.startsWith('GEQ') ? geqName(n) : `USB:${'LR'[n]}`
}
export const outText = (i: number) => (i < 8 ? `CS1:OMNI${i + 1}` : i < 12 ? `CS1:AES${(i - 8) * 2 + 1}/${(i - 8) * 2 + 2}` : i < RACK_OUT0 ? `DSP:HY2-${i - 11}` : rackOutText(rackOut(i - RACK_OUT0)))
const rackOutText = (r: ReturnType<typeof rackOut>) => `M${r.unit}:${r.slot}-${r.no}`
/** Where a source goes: its first port, and + when there are more. */
export function outPortText(s: S, src: string): string {
  const at = allOutputs(s).flatMap((v, i) => (v === src ? [i] : []))
  return at.length ? outText(at[0]) + (at.length > 1 ? ' +' : '') : '----'
}

/** The place an input window fills: 'ch 5' (INPUT A or B as chosen), 'cha 5', 'chb 5', 'din 3', 'tb', 'rta 1', 'key ch 5 1'. */
function inPlace(s: S, what: string): { get: () => string; set: (v: string) => void } | null {
  const n = numOf(what)
  switch (kindOf(what)) {
    case 'ch': { const list = s.patch.useB[n] ? s.patch.inputsB : s.patch.inputs; return { get: () => list[n], set: (v) => { list[n] = v } } }
    case 'cha': case 'chb': { const list = kindOf(what) === 'cha' ? s.patch.inputs : s.patch.inputsB; return n in list ? { get: () => list[n], set: (v) => { list[n] = v } } : null }
    case 'din': { const x = s.monitor.directIn[n]; return x ? { get: () => x.port, set: (v) => { x.port = v } } : null }
    case 'tb': return { get: () => s.talk.input.port, set: (v) => { s.talk.input.port = v } }
    case 'rta': return { get: () => s.rta.src[n], set: (v) => { s.rta.src[n] = v } }
    // the way back of an OUTBOARD: 'board 0 1'
    case 'board': { const b = blockFrom(what); const x = b && s.rack.boards[b.at]; return x ? { get: () => x.in[b.side], set: (v) => { x.in[b.side] = v } } : null }
    case 'key': { const m = /^key (.+) (\d)$/.exec(what); const x = m && stripOf(s, m[1])?.dyn[Number(m[2])]; return x ? { get: () => x.keySrc, set: (v) => { x.keySrc = v || 'SELF POST EQ' } } : null }
  }
  return null
}

export function openPorts(s: S) {
  const [verb, side, what = ''] = s.ui.sub.split('|')
  if (verb !== 'port') return null
  const groups = groupsOf(s, side, what)
  const at = Math.min(groups.length - 1, s.ui.port)
  const one = ONE.test(side)
  const now = side === 'in' ? inPlace(s, what)?.get() ?? '' : one ? heard(s, side, what) : ''
  const lit = (p: string) => (one ? p === now.replace(/^(ins \d) \d/, '$1 ?') : side === 'dst' || side === 'usb' ? inputOf(s, p) === playsInto(side, what) : outList(s, p)[0][outList(s, p)[1]] === what)
  return { side, what, groups, at, now, lit }
}
const ONE = /^(in|src|rec|key)$/
/** What a rack block, input `what` of the recorder or the EXT of a plug-in hears. */
function heard(s: S, side: string, what: string): string {
  if (side === 'rec') return s.patch.rec[Number(what)] ?? ''
  if (side === 'key') return s.rack.units[what]?.key ?? ''
  const b = blockFrom(what)
  return b ? sourceOf(s.rack, b) : ''
}
/** Gives it another. An INSERT is taken whole: the first free block of it, else its last. */
function hear(d: D, side: string, what: string, v: string): void {
  if (side === 'rec') { d.patch.rec[Number(what)] = v; return }
  if (side === 'key') { if (d.rack.units[what]) d.rack.units[what].key = v; return }
  const b = blockFrom(what)
  if (!b) return
  const m = /^ins (\d) \? (.+)$/.exec(v)
  if (!m) return setSource(d, b, v)
  const taken = (k: number) => sources(d.rack).has(`ins ${m[1]} ${k} ${m[2]}`)
  setSource(d, b, `ins ${m[1]} ${Math.max(0, [0, 1, 2, 3].findIndex((k) => !taken(k)))} ${m[2]}`)
}
/** The port of a rack block or a side of the recorder, as a channel's input names it. */
const playsInto = (side: string, what: string) => { const b = side === 'usb' ? null : blockFrom(what); return b ? portOf(b) : `USB ${Number(what) + 1}` }
/** The port channel input 'A 5' or 'B 5' plays. */
const inputOf = (s: S, p: string) => (p[0] === 'A' ? s.patch.inputs : s.patch.inputsB)[Number(p.slice(2)) - 1]
/** What the button of an output of the rack or the recorder says. */
export function playsText(s: S, port: string): string {
  const n = [...s.patch.inputs, ...s.patch.inputsB].filter((p) => p === port).length
  return n ? outputOf(s, port) + (n > 1 ? ' +' : '') : '----'
}
/** What the button of an input of the recorder says: 'MX 1', 'STA L', 'CH 5 DIR OUT'. */
export const recText = (v: string) => (v.startsWith('dout ') ? `CH ${v.slice(5)} DIR OUT` : sourceText(v))
function outList(s: S, p: string): [string[], number] {
  return outputCell(s.patch, Number(p.slice(4)))
}
/** What − and + go through beside the port. */
const steps = (what: string): string[] => { const n = { ch: 120, din: 16, rta: 2 }[kindOf(what)] ?? 1; return n === 1 ? [what] : run(kindOf(what), 1, n) }

/** Asks first where PREFERENCES say so: at every change, or when a patch that is there goes (OM p.356). True: asked.
 * TODO(verify) the words, which the OM does not print. */
export function askPatch(d: D, steals: boolean, cmd: string): boolean {
  if (!d.prefs.patchChange && !(steals && d.prefs.patchSteal)) return false
  d.ui.over = `CONFIRMATION|${steals ? 'Already patched. ' : ''}Change patch?|${cmd.replaceAll('|', '~')}`
  return true
}
/** An input port that some channel plays. */
export const inputUsed = (s: S, p: string) => s.patch.inputs.includes(p) || s.patch.inputsB.includes(p)

export function openPort(d: D, side: string, what: string): void {
  d.ui.sub = `port|${side}|${what}`
  const groups = groupsOf(d, side, what)
  const o = openPorts(d)!
  d.ui.port = Math.max(0, groups.findIndex((g) => g.ports.some(o.lit)))
}
/** The verbs 'port-group', 'port-pick' (place in the group), 'port-none', 'port-step'. */
export function pressPort(d: D, verb: string, a: string, sure = false): void {
  const o = openPorts(d)
  if (!o) return
  const p = o.groups[o.at].ports[Number(a)]
  switch (verb) {
    case 'port-group': d.ui.port = Math.min(o.groups.length - 1, Math.max(0, Number(a) || 0)); return
    case 'port-none': if (o.now && !sure && askPatch(d, false, 'port-ok|port-none|')) return; if (o.side === 'in') inPlace(d, o.what)?.set(''); else hear(d, o.side, o.what, ''); return
    case 'port-step': {
      const list = steps(o.what)
      const next = list[Math.min(list.length - 1, Math.max(0, list.indexOf(o.what) + Number(a)))]
      if (/^ch[ab]? /.test(next)) select(d, `ch ${next.split(' ')[1]}`)
      openPort(d, o.side, next)
      return
    }
    case 'port-pick': {
      if (!p || (o.side === 'in' && p === o.now)) return
      if (o.side === 'dst' || o.side === 'usb') {
        const list = p[0] === 'A' ? d.patch.inputs : d.patch.inputsB
        const i = Number(p.slice(2)) - 1
        const port = playsInto(o.side, o.what)
        if (!sure && askPatch(d, !!list[i] && list[i] !== port, `port-ok|port-pick|${a}`)) return
        list[i] = list[i] === port ? '' : port
        return
      }
      if (o.side !== 'in' && o.side !== 'out') {
        if (o.lit(p)) return
        if (!sure && askPatch(d, !!o.now, `port-ok|port-pick|${a}`)) return
        return hear(d, o.side, o.what, p)
      }
      const [to, k] = outList(d, p)
      const steals = o.side === 'in' ? !!o.now || inputUsed(d, p) : !!to[k] && to[k] !== o.what
      if (!sure && askPatch(d, steals, `port-ok|port-pick|${a}`)) return
      if (o.side === 'in') { inPlace(d, o.what)?.set(p); return }
      const [list, i] = outList(d, p)
      list[i] = list[i] === o.what ? '' : o.what
    }
  }
}
