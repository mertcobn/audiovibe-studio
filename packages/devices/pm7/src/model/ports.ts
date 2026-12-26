// The port windows: INPUT PATCH and OUTPUT PATCH (OM p.167, p.174). `ui.sub` 'port|in|<what plays it>' takes one port,
// 'port|out|<source>' any number; `ui.port` is the group of ports on the knob.

import type { Draft } from 'immer'
import { select } from './layers'
import type { Pm7State } from './state'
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

/** 'OMNI 3' → 'CS1:OMNI3', as the buttons write a port. */
export const portText = (p: string) => (!p ? '----' : p.startsWith('DANTE') ? `DSP:HY2-${p.slice(6)}` : `CS1:${p.replace(' ', '')}`)
const outText = (i: number) => (i < 8 ? `CS1:OMNI${i + 1}` : i < 12 ? `CS1:AES${(i - 8) * 2 + 1}/${(i - 8) * 2 + 2}` : `DSP:HY2-${i - 11}`)
/** Where a source goes: its first port, and + when there are more. */
export function outPortText(s: S, src: string): string {
  const at = [...s.patch.outputs, ...s.patch.dante].flatMap((v, i) => (v === src ? [i] : []))
  return at.length ? outText(at[0]) + (at.length > 1 ? ' +' : '') : '----'
}

/** The place an input window fills: 'ch 5' (INPUT A or B as chosen), 'din 3', 'tb', 'rta 1', 'key ch 5 1'. */
function inPlace(s: S, what: string): { get: () => string; set: (v: string) => void } | null {
  const n = numOf(what)
  switch (kindOf(what)) {
    case 'ch': { const list = s.patch.useB[n] ? s.patch.inputsB : s.patch.inputs; return { get: () => list[n], set: (v) => { list[n] = v } } }
    case 'din': { const x = s.monitor.directIn[n]; return x ? { get: () => x.port, set: (v) => { x.port = v } } : null }
    case 'tb': return { get: () => s.talk.input.port, set: (v) => { s.talk.input.port = v } }
    case 'rta': return { get: () => s.rta.src[n], set: (v) => { s.rta.src[n] = v } }
    case 'key': { const m = /^key (.+) (\d)$/.exec(what); const x = m && stripOf(s, m[1])?.dyn[Number(m[2])]; return x ? { get: () => x.keySrc, set: (v) => { x.keySrc = v || 'SELF POST EQ' } } : null }
  }
  return null
}

export function openPorts(s: S) {
  const [verb, side, what = ''] = s.ui.sub.split('|')
  if (verb !== 'port') return null
  const groups = side === 'in' ? IN_GROUPS : OUT_GROUPS
  const at = Math.min(groups.length - 1, s.ui.port)
  const now = side === 'in' ? inPlace(s, what)?.get() ?? '' : ''
  const lit = (p: string) => (side === 'in' ? p === now : outList(s, p)[0][outList(s, p)[1]] === what)
  return { side, what, groups, at, now, lit }
}
function outList(s: S, p: string): [string[], number] {
  const i = Number(p.slice(4))
  return i < s.patch.outputs.length ? [s.patch.outputs, i] : [s.patch.dante, i - s.patch.outputs.length]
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
  const groups = side === 'in' ? IN_GROUPS : OUT_GROUPS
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
    case 'port-none': if (o.now && !sure && askPatch(d, false, 'port-ok|port-none|')) return; inPlace(d, o.what)?.set(''); return
    case 'port-step': {
      const list = steps(o.what)
      const next = list[Math.min(list.length - 1, Math.max(0, list.indexOf(o.what) + Number(a)))]
      if (kindOf(next) === 'ch') select(d, next)
      openPort(d, o.side, next)
      return
    }
    case 'port-pick': {
      if (!p || (o.side === 'in' && p === o.now)) return
      const [to, k] = outList(d, p)
      const steals = o.side === 'in' ? !!o.now || inputUsed(d, p) : !!to[k] && to[k] !== o.what
      if (!sure && askPatch(d, steals, `port-ok|port-pick|${a}`)) return
      if (o.side === 'in') { inPlace(d, o.what)?.set(p); return }
      const [list, i] = outList(d, p)
      list[i] = list[i] === o.what ? '' : o.what
    }
  }
}
