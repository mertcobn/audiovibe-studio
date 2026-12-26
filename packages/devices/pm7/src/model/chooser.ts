// The windows that choose among all channels and buses: MONITOR SOURCE SELECT, SOLO SAFE, TALKBACK ASSIGN, RECALL SAFE… `ui.sub`
// is 'grid|<what>|<number>|<page in, out or direct>'.

import type { Draft } from 'immer'
import { customFlip, customHas, ownerFlip, ownerHas } from './setup'
import { flipStart } from './midiMenu'
import { MATRICES, MIXES, type Pm7State } from './state'
import { stripOf } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
export interface Chooser { title: string; pages: string[]; has: (s: S, id: string, n: number) => boolean; flip: (d: D, id: string, n: number) => void; clear?: (d: D, n: number) => void; sides?: boolean; extra?: string }

const toggle = (list: Record<string, boolean>, id: string) => { if (list[id]) delete list[id]; else list[id] = true }
const safe = (key: 'soloSafe' | 'recallSafe', title: string): Chooser => ({
  title, pages: ['in', 'out'], sides: key === 'soloSafe',
  has: (s, id) => !!stripOf(s, id.replace(/ [lr]$/, ''))?.[key],
  flip: (d, id) => { const x = stripOf(d, id.replace(/ [lr]$/, '')); if (x) x[key] = !x[key] },
})
export const CHOOSERS: Record<string, Chooser> = {
  define: {
    title: 'MONITOR SOURCE SELECT', pages: ['in', 'out', 'direct'], sides: true, extra: 'tb',
    has: (s, id, n) => s.monitor.defines[n].includes(id),
    flip: (d, id, n) => {
      const list = d.monitor.defines[n].filter(Boolean)
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
      if (next.length <= 8) d.monitor.defines[n] = Array.from({ length: 8 }, (_, i) => next[i] ?? '')
    },
    clear: (d, n) => { d.monitor.defines[n].fill('') },
  },
  talk: { title: 'TALKBACK ASSIGN', pages: ['out'], sides: true, has: (s, id, n) => !!s.talk.groups[n][id], flip: (d, id, n) => toggle(d.talk.groups[n], id), clear: (d, n) => { d.talk.groups[n] = {} } },
  safe: safe('soloSafe', 'SOLO SAFE'),
  custom: { title: 'CH SELECT', pages: ['in', 'out', 'dca'], has: customHas, flip: customFlip },
  start: { title: 'FADER START', pages: ['in', 'out', 'dca'], has: (s, id, n) => !!s.setup.fstart.on[n][id], flip: flipStart, clear: (d, n) => { d.setup.fstart.on[n] = {} } },
  owner: { title: 'MIX MINUS OWNER', pages: ['in'], has: ownerHas, flip: ownerFlip },
  osc: { title: 'OSCILLATOR', pages: [], sides: true, has: (s, id) => !!s.osc.to[id], flip: (d, id) => toggle(d.osc.to, id), clear: (d) => { d.osc.to = {} } },
}
export function openChooser(s: S) {
  const [verb, what, n = '0', page = ''] = s.ui.sub.split('|')
  const c = CHOOSERS[what]
  if (verb === 'grid' && c) return { ...c, what, n: Number(n), page }
  return s.ui.popup === 'monitor/osc' && !s.ui.sub ? { ...CHOOSERS.osc, what: 'osc', n: 0, page: '' } : null
}
const SIDES = ['st a l', 'st a r', 'st b l', 'st b r']
/** Everything a page lists. */
export const busIds = (kind: 'mix' | 'mtx') => Array.from({ length: kind === 'mix' ? MIXES : MATRICES }, (_, i) => `${kind} ${i + 1}`)
export const stereoIds = (sides?: boolean) => (sides ? SIDES : ['st a', 'st b'])
/** [SEL] of a channel while SET BY SEL is on. */
export function chooseBySel(d: D, id: string): void {
  const o = openChooser(d)
  if (o) o.flip(d, o.sides && id.startsWith('st') ? `${id} l` : id, o.n)
}
export const directOn = (s: S, define: number, i: number) => s.monitor.defines[define].includes(`din ${i + 1}`)
