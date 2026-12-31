// CH JOB (OM p.238-245): channel link, temporary link, copy, move and default; and the two sides of a stereo bus, which always go
// together. What a link does is one step after every edit: `settle` looks which strip of a group changed and gives the change to
// the others, so no control has to know about links.

import { current, isDraft, produce, type Draft } from 'immer'
import { levelPos } from '../ui/geo'
import { CHANNELS, createPm7State, FADER_MAX, GAIN_MAX, GAIN_MIN, MATRICES, MIXES, OFF_DB, type Channel, type Pm7State, type Strip } from './state'
import { isChannel, kindOf, numOf, SELECTABLE, stripOf } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

/** The buttons of LINK PARAMETER, in the order of their places in the window. */
export const LINK_PARAMS = ['ANALOG GAIN', 'SILK', 'INPUT A/B', 'DIGITAL GAIN', 'HPF/LPF', 'EQ', 'DYNA 1', 'DYNA 2', 'INSERT 1', 'INSERT 2', 'MIX SEND', 'MATRIX SEND', 'DIRECT OUT', 'DELAY', 'FADER', 'CH ON', 'MIX ON', 'MATRIX ON', 'TO STEREO', 'DCA ASSIGN', 'MUTE ASSIGN'] as const
/** What outputs lack. */
const IN_ONLY = ['ANALOG GAIN', 'SILK', 'INPUT A/B', 'DIGITAL GAIN', 'DYNA 2', 'DIRECT OUT', 'MIX SEND', 'MIX ON']
export const linkParams = (out: boolean) => LINK_PARAMS.filter((p) => !out || !IN_ONLY.includes(p))
/** Groups of the inputs, then as many of the outputs. */
export const LINK_GROUPS = 52
const BUSES = MIXES + MATRICES

const at = (id: string) => SELECTABLE.indexOf(id)
const byId = new Map(SELECTABLE.map((id, i) => [id, i]))
export const groupOf = (s: S, id: string) => s.links.of[byId.get(id) ?? -1] ?? -1
export const membersOf = (s: S, group: number) => (group < 0 ? [] : SELECTABLE.filter((_, i) => s.links.of[i] === group))
/** A … Z, a … z, as 52 groups need. TODO(verify) the letters after Z. */
export const groupLetter = (group: number) => { const n = group % LINK_GROUPS; return String.fromCharCode(n < 26 ? 65 + n : 71 + n) }
/** A switch of a group kept as a row of 0 and 1 ('' all on, as from the factory). */
const bit = (row: string, i: number) => row === '' || row[i] !== '0'
const flipBit = (row: string, i: number, n: number) => Array.from({ length: n }, (_, k) => (bit(row, k) !== (k === i) ? '1' : '0')).join('')
export const linkOn = (s: S, group: number, name: string) => bit(s.links.params[group] ?? '', LINK_PARAMS.indexOf(name as 'EQ'))
export const busOn = (s: S, group: number, bus: number) => bit(s.links.buses[group] ?? '', bus)

const isOut = (id: string) => kindOf(id) !== 'ch'
/** Puts strips into one group: the first that has one keeps it, others join it whole (OM p.240). */
export function link(d: D, ids: string[]): void {
  const list = ids.filter((id) => isOut(id) === isOut(ids[0]))
  if (list.length < 2) return
  const base = isOut(list[0]) ? LINK_GROUPS : 0
  const had = list.map((id) => groupOf(d, id)).filter((g) => g >= 0)
  let group = had[0] ?? -1
  if (group < 0) {
    const used = new Set(d.links.of)
    group = Array.from({ length: LINK_GROUPS }, (_, i) => base + i).find((g) => !used.has(g)) ?? -1
    if (group < 0) return
    d.links.params[group] = d.links.buses[group] = ''
  }
  d.links.of.forEach((g, i) => { if (had.includes(g)) d.links.of[i] = group })
  for (const id of list) d.links.of[at(id)] = group
}
/** Takes strips out; a group of one is none. */
export function unlink(d: D, ids: string[]): void {
  const groups = new Set(ids.map((id) => groupOf(d, id)))
  for (const id of ids) d.links.of[at(id)] = -1
  for (const g of groups) { const rest = membersOf(d, g); if (rest.length === 1) d.links.of[at(rest[0])] = -1 }
}

// ---- what goes along

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const same = (a: unknown, b: unknown) => a === b
/** A level moved by as much as another: in dB, near −∞ by the fader's travel. */
export function follow(mine: number, from: number, to: number): number {
  if (from === to) return mine
  if (from > -50 && to > -50 && mine > -90) return Math.round(clamp(mine + to - from, OFF_DB, FADER_MAX) * 100) / 100
  const pos = levelPos(mine) + levelPos(to) - levelPos(from)
  if (pos <= 0) return OFF_DB
  if (pos >= 1) return FADER_MAX
  let [lo, hi] = [OFF_DB, FADER_MAX]
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (levelPos(m) < pos) lo = m; else hi = m }
  return Math.round(hi * 20) / 20
}
const copyOf = <T>(v: T): T => (v !== null && typeof v === 'object' ? (JSON.parse(JSON.stringify(v)) as T) : v)
/** Gives what differs between `a` and `b` to `to`, field by field. */
function copyDiff(to: Record<string, unknown>, a: Record<string, unknown>, b: Record<string, unknown>): void {
  for (const k of Object.keys(b)) {
    if (a[k] === b[k]) continue
    if (b[k] !== null && typeof b[k] === 'object' && to[k] !== null && typeof to[k] === 'object') copyDiff(to[k] as Record<string, unknown>, a[k] as Record<string, unknown>, b[k] as Record<string, unknown>)
    else to[k] = copyOf(b[k])
  }
}
type Any = Record<string, unknown>
function give(to: Draft<Strip>, a: Strip, b: Strip, on: (p: string) => boolean, bus: (i: number) => boolean): void {
  const plain = (key: string, name: string) => { const [x, y, z] = [(a as unknown as Any)[key], (b as unknown as Any)[key], (to as unknown as Any)[key]]; if (!same(x, y) && z !== undefined && on(name)) copyDiff(to as unknown as Any, { [key]: x }, { [key]: y }) }
  for (const [key, name] of [['hpf', 'HPF/LPF'], ['lpf', 'HPF/LPF'], ['eq', 'EQ'], ['delay', 'DELAY'], ['on', 'CH ON'], ['toStereo', 'TO STEREO'], ['lcr', 'TO STEREO'], ['stPoint', 'TO STEREO'], ['dca', 'DCA ASSIGN'], ['muteGroups', 'MUTE ASSIGN'], ['silk', 'SILK']]) plain(key, name)
  for (const i of [0, 1]) {
    if (a.dyn[i] !== b.dyn[i] && to.dyn[i] && on(`DYNA ${i + 1}`)) copyDiff(to.dyn[i] as unknown as Any, a.dyn[i] as unknown as Any, b.dyn[i] as unknown as Any)
    if (on(`INSERT ${i + 1}`)) { if (a.insert[i] !== b.insert[i]) to.insert[i] = b.insert[i]; if (a.insertPoint[i] !== b.insertPoint[i]) to.insertPoint[i] = b.insertPoint[i] }
  }
  if (a.fader !== b.fader && on('FADER')) to.fader = follow(to.fader, a.fader, b.fader)
  if (isChannel(a) && isChannel(b) && isChannel(to)) {
    const t = to as Draft<Channel>
    if (on('ANALOG GAIN')) { t.gain = clamp(t.gain + b.gain - a.gain, GAIN_MIN, GAIN_MAX); if (a.gc !== b.gc) { t.gc = b.gc; t.gcGain = t.gain } }
    if (on('DIGITAL GAIN')) t.dgain = clamp(t.dgain + b.dgain - a.dgain, -96, 24)
    if (a.direct !== b.direct && on('DIRECT OUT')) { const l = follow(t.direct.level, a.direct.level, b.direct.level); copyDiff(t.direct as unknown as Any, a.direct as unknown as Any, b.direct as unknown as Any); t.direct.level = l }
  }
  const [sa, sb, st] = [a, b, to].map((x) => (x as Partial<Channel>).sends)
  if (sa && sb && st && sa !== sb) {
    const first = isChannel(a) ? 0 : MIXES
    sb.level.forEach((v, i) => {
      const n = first + i
      if (!bus(n)) return
      const kind = n < MIXES ? 'MIX' : 'MATRIX'
      if (on(`${kind} SEND`)) {
        if (sa.level[i] !== v) st.level[i] = follow(st.level[i], sa.level[i], v)
        for (const k of ['pre', 'follow', 'prePoint', 'postPoint'] as const) if (sa[k][i] !== sb[k][i]) (st[k] as unknown[])[i] = sb[k][i]
      }
      if (on(`${kind} ON`) && sa.on[i] !== sb.on[i]) st.on[i] = sb.on[i]
    })
  }
}

/** Fields the two sides of a stereo bus keep for themselves; `pan` is their balance. */
const OWN = ['name', 'color', 'icon', 'pan', 'recallSafe', 'soloSafe']
/** What the two channels of an input pair keep for themselves: A.GAIN and D.GAIN follow GANG instead (OM p.195). */
const OWN_CH = [...OWN, 'gain', 'dgain', 'gcGain']
export const mateOf = (s: Pm7State | Draft<Pm7State>, id: string): string => {
  const [kind, n] = [kindOf(id), numOf(id)]
  if (kind === 'ch') { const m = s.buses.chMate?.[n] ?? -1; return m >= 0 ? `ch ${m + 1}` : '' }
  const pair = (kind === 'mix' ? n : MIXES + n) >> 1
  return (kind === 'mix' || kind === 'mtx') && s.buses.stereo[pair] ? `${kind} ${(n ^ 1) + 1}` : ''
}

/** Pairing (OM p.96-97): channel `n` paired with its neighbour `m`, or a pair undone (m < 0). The new pair takes `n`'s settings. */
export function pairChannels(d: D, n: number, m: number): void {
  const old = d.buses.chMate[n]
  if (old >= 0) d.buses.chMate[old] = -1
  d.buses.chMate[n] = -1
  if (m < 0 || Math.abs(m - n) !== 1 || m >= CHANNELS) return
  const prevMate = d.buses.chMate[m]
  if (prevMate >= 0) d.buses.chMate[prevMate] = -1
  d.buses.chMate[n] = m
  d.buses.chMate[m] = n
  const [x, y] = [d.channels[n], d.channels[m]]
  for (const k of Object.keys(x) as (keyof Channel)[]) if (!OWN_CH.includes(k)) (y as unknown as Any)[k] = copyOf(current(x)[k])
}
/** The L side of a channel pair is the lower channel; null when not paired. */
export const chSide = (s: Pm7State, n: number): 'L' | 'R' | null => { const m = s.buses.chMate?.[n] ?? -1; return m < 0 ? null : m > n ? 'L' : 'R' }

/** After an edit: the changes of one strip go to those linked with it. `alone`: its [SEL] is held, it goes by itself (OM p.239). */
export function settle(prev: Pm7State, next: Pm7State, alone = false): Pm7State {
  if (prev === next || prev.scene !== next.scene || prev.links !== next.links || prev.buses !== next.buses || prev.overlay !== next.overlay) return next
  const lists = [['channels', 'ch'], ['mixes', 'mix'], ['matrices', 'mtx']] as const
  const changed: string[] = []
  for (const [k, kind] of lists) if (prev[k] !== next[k]) next[k].forEach((x, i) => { if (x !== prev[k][i]) changed.push(`${kind} ${i + 1}`) })
  if (prev.stereos !== next.stereos) next.stereos.forEach((x, i) => { if (x !== prev.stereos[i]) changed.push(`st ${'ab'[i]}`) })
  const flips = prev.patch.useB === next.patch.useB ? [] : next.patch.useB.flatMap((v, i) => (v === prev.patch.useB[i] ? [] : [`ch ${i + 1}`]))
  // one strip moved by hand; more at once are a recall, a paste or a mute master
  const one = [...new Set([...changed, ...flips])]
  if (one.length !== 1) return next
  const id = one[0]
  const temp = next.ui.temp ? next.ui.temp.split('|') : []
  const group = alone ? -1 : groupOf(next, id)
  const inTemp = !alone && temp.includes(id)
  const mate = mateOf(next, id)
  const others = [...new Set([...membersOf(next, group), ...(inTemp ? temp : [])])].filter((x) => x !== id && x !== mate)
  if (!mate && !others.length) return next
  return produce(next, (d) => {
    const [a, b] = [stripOf(prev, id)!, stripOf(next, id)!]
    const pairUp = (from: string) => {
      const to = mateOf(next, from)
      if (!to) return
      const [x, y] = [stripOf(d, from)!, stripOf(d, to)!]
      const own = kindOf(from) === 'ch' ? OWN_CH : OWN
      if (kindOf(from) === 'ch') {
        // GANG (OM p.195): the difference between the two sides' A.GAIN and D.GAIN stays as one is turned
        const [was, cx, cy] = [stripOf(prev, from) as Channel, x as Draft<Channel>, y as Draft<Channel>]
        const l = Math.min(numOf(from), numOf(to))
        if (d.buses.chGang[l] && was) {
          if (cx.gain !== was.gain) cy.gain = clamp(cy.gain + cx.gain - was.gain, GAIN_MIN, GAIN_MAX)
          if (cx.dgain !== was.dgain) cy.dgain = clamp(Math.round((cy.dgain + cx.dgain - was.dgain) * 10) / 10, -96, 24)
        }
      }
      // GC turned on on one side: the other keeps its own A.GAIN as the GC point
      if (kindOf(from) === 'ch' && (x as Channel).gc && !(y as Channel).gc) (y as Draft<Channel>).gcGain = (y as Channel).gain
      for (const k of Object.keys(x) as (keyof Strip)[]) if (!own.includes(k)) {
        const v = isDraft(x[k]) ? current(x[k]) : x[k]
        if (k === ('sends' as keyof Strip)) { const { pan: _p, ...rest } = copyOf(v) as unknown as Any; Object.assign((y as unknown as Any)[k] as Any, rest) } else (y as unknown as Any)[k] = copyOf(v)
      }
    }
    for (const x of others) {
      const g = groupOf(next, x) === group && group >= 0 && !(inTemp && temp.includes(x)) ? group : -1
      if (a !== b) give(stripOf(d, x)!, a, b, (p) => g < 0 || linkOn(next, g, p), (i) => g < 0 || busOn(next, g, i))
      if (flips.length && kindOf(x) === 'ch' && (g < 0 || linkOn(next, g, 'INPUT A/B'))) d.patch.useB[numOf(x)] = next.patch.useB[numOf(id)]
    }
    if (a !== b) for (const x of [id, ...others.filter((o) => !others.includes(mateOf(next, o)) || at(o) < at(mateOf(next, o)))]) pairUp(x)
  })
}

// ---- the windows: `ui.popup` 'job/menu', 'job/link', 'job/linkch', 'job/copy', 'job/move', 'job/default'

export const picksOf = (s: S) => (s.ui.job.picks ? s.ui.job.picks.split('|') : [])
/** Pages of the windows that show 72 channels at a time. */
export const JOB_PAGES: [string, string[]][] = [
  ['CH1-72', SELECTABLE.slice(0, 72)], [`CH73-${CHANNELS}`, SELECTABLE.slice(72, CHANNELS)], ['MIX', SELECTABLE.slice(CHANNELS, CHANNELS + MIXES)],
  ['MATRIX', SELECTABLE.slice(CHANNELS + MIXES, CHANNELS + BUSES)], ['ST', ['st a', 'st b']],
]
export const jobPage = (s: S) => s.ui.popup.split('/')[1] ?? ''
/** Whether a page can be chosen now: only strips of the source's kind take a copy, only inputs move. */
export const pageOpen = (s: S, n: number) => {
  const kind = kindOf(JOB_PAGES[n][1][0])
  return jobPage(s) === 'move' ? kind === 'ch' : jobPage(s) !== 'copy' || s.ui.job.step === 'from' || !s.ui.job.from || kind === kindOf(s.ui.job.from)
}
const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

function pick(d: D, id: string): void {
  const j = d.ui.job
  const list = picksOf(d)
  switch (jobPage(d)) {
    case 'linkch': {
      const g = groupOf(d, id)
      if (list.includes(id)) j.picks = list.filter((x) => x !== id).join('|')
      else j.picks = [...new Set([...list.filter((x) => isOut(x) === isOut(id)), ...(g < 0 ? [id] : membersOf(d, g))])].join('|')
      return
    }
    case 'link': d.selected = id; return
    case 'copy':
      if (j.step === 'from') Object.assign(j, { from: id, step: 'to', picks: '' })
      else if (kindOf(id) === kindOf(j.from) && id !== j.from) j.picks = toggle(list, id).join('|')
      return
    case 'move':
      if (kindOf(id) !== 'ch') return
      if (j.step === 'to') j.from = list.includes(id) ? j.from : id
      else j.picks = toggle(list, id).join('|')
      return
    case 'default': j.picks = toggle(list, id).join('|')
  }
}
/** [SEL] while SET BY SEL is on; in CH LINK a second [SEL] beside a held one links or parts them. */
export function jobSel(d: D, id: string, held: string): boolean {
  const page = jobPage(d)
  if (!d.ui.popup.startsWith('job/') || page === 'menu' || !d.ui.job.bySel) return false
  if (page === 'link') {
    if (!held || held === id) return false
    if (groupOf(d, id) >= 0 && groupOf(d, id) === groupOf(d, held)) unlink(d, [id])
    else link(d, [held, id])
    d.selected = held
  } else pick(d, id)
  return true
}

/** Parameters a job leaves out (OM p.241, p.244 NOTE: analog HA, patch, name, phantom), and the safes. */
export const NOT_COPIED = ['name', 'gain', 'phantom', 'silk', 'gc', 'gcGain', 'recallSafe', 'muteSafe', 'isolate']
const mixPart = (x: Strip | Draft<Strip>) => Object.fromEntries(Object.entries(x).filter(([k]) => !NOT_COPIED.includes(k)))

function copy(d: D): void {
  const from = copyOf(mixPart(stripOf(d, d.ui.job.from)!))
  for (const id of picksOf(d)) Object.assign(stripOf(d, id)!, copyOf(from))
}
function toDefault(d: D): void {
  const f = createPm7State()
  for (const id of picksOf(d)) Object.assign(stripOf(d, id)!, mixPart(stripOf(f, id)!))
}
/** The channels between are renumbered; name, head amp, patch and links go along (OM p.243). */
function move(d: D): void {
  const list = picksOf(d).map(numOf).sort((a, b) => a - b)
  const to = numOf(d.ui.job.from)
  const rest = Array.from({ length: CHANNELS }, (_, i) => i).filter((i) => !list.includes(i))
  const place = rest.indexOf(to) + (list.some((i) => i < to) ? 1 : 0)
  const order = [...rest.slice(0, place), ...list, ...rest.slice(place)]
  const sort = <T>(row: T[]) => order.map((i) => row[i])
  const plain = <T>(v: T): T => (isDraft(v) ? (current(v as object) as T) : v)
  d.channels = sort(plain(d.channels) as Channel[])
  for (const k of ['inputs', 'inputsB'] as const) d.patch[k] = sort(plain(d.patch[k]))
  d.patch.useB = sort(plain(d.patch.useB))
  d.links.of = [...sort(plain(d.links.of).slice(0, CHANNELS)), ...plain(d.links.of).slice(CHANNELS)]
  for (const k of ['on', 'dest'] as const) (d.cue[k] as unknown[]) = [...sort((plain(d.cue[k]) as unknown[]).slice(0, CHANNELS)), ...(plain(d.cue[k]) as unknown[]).slice(CHANNELS)]
}
/** Whether the last button of the window can be pressed. */
export const jobReady = (s: S) => { const p = picksOf(s); return p.length > 0 && (jobPage(s) === 'default' || (s.ui.job.from !== '' && !p.includes(s.ui.job.from))) }

const FRESH = { picks: '', from: '', step: 'from', page: 0, out: false, bySel: true, mtx: false }
export function pressJob(d: D, verb: string, a: string): boolean {
  const j = d.ui.job
  const group = groupOf(d, d.selected)
  switch (verb) {
    case 'job': d.ui.popup = `job/${a}`; d.ui.sub = ''; Object.assign(j, FRESH, { out: a === 'linkch' ? j.out : a === 'link' && isOut(d.selected) }); return true
    case 'job-pick': pick(d, a); return true
    case 'job-page': if (pageOpen(d, Number(a))) j.page = Number(a); return true
    case 'job-step': j.step = a; if (a === 'from' && jobPage(d) === 'copy') { j.from = j.picks = '' } return true
    case 'job-out': j.out = a === '1'; if (jobPage(d) === 'linkch') j.picks = ''; return true
    case 'job-sel': j.bySel = !j.bySel; return true
    case 'job-clear': j.picks = ''; return true
    case 'job-link': link(d, picksOf(d)); return true
    case 'job-unlink': unlink(d, picksOf(d)); return true
    case 'job-go': {
      if (!jobReady(d)) return true
      const page = jobPage(d)
      if (page === 'copy') copy(d)
      else if (!a) d.ui.over = page === 'move' ? 'CH MOVE|Applying these changes may cause\\na short audio interruption.\\nContinue?|job-go~ok' : 'CONFIRMATION|Set the selected channels to default?|job-go~ok'
      else { if (page === 'move') move(d); else toDefault(d); j.picks = j.from = ''; j.step = 'from' }
      return true
    }
    case 'link-param': if (group >= 0) d.links.params[group] = flipBit(d.links.params[group], LINK_PARAMS.indexOf(a as 'EQ'), LINK_PARAMS.length); return true
    case 'link-buses': if (j.mtx !== (a === 'mtx')) j.mtx = a === 'mtx'; else if (group >= 0) { const [from, to] = j.mtx ? [MIXES, BUSES] : [0, MIXES]; const row = Array.from({ length: BUSES }, (_, i) => bit(d.links.buses[group], i)); const on = !row.slice(from, to).every(Boolean); d.links.buses[group] = row.map((v, i) => ((i >= from && i < to ? on : v) ? '1' : '0')).join('') } return true
    case 'link-bus': if (group >= 0) d.links.buses[group] = flipBit(d.links.buses[group], Number(a), BUSES); return true
  }
  return false
}

/** [SHIFT] + [SEL]: into or out of the temporary link; [SEL] alone ends it (OM p.241). */
export function tempLink(d: D, id: string, shift: boolean): void {
  if (!shift) { d.ui.temp = ''; return }
  const list = d.ui.temp ? d.ui.temp.split('|') : []
  d.ui.temp = toggle(list.length && isOut(list[0]) !== isOut(id) ? [] : list, id).join('|')
}
