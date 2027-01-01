// EVENT LIST (OM p.334-337): scenes and presets in the order of a show, recalled by hand, after an interval or by time code.
// An event: `trig` 'M' by hand, 'I<seconds>' after the one before, 'T<frames>' at a time code; `what` 'SCENE|<number>', 'SCENE INC', 'SCENE DEC',
// '<library>|<preset>|<strip>', '' nothing. INTERNAL time code runs here; the others come in by MIDI or as sound (../midi.ts, `tcIn`), and the start time is then their offset.

import type { Draft } from 'immer'
import { recallPreset } from './library'
import { lin, type Param } from './params'
import { findScene, recallScene, sceneNo, sceneTitle, selectScene } from './scenes'
import { type Pm7State, type ShowEvent } from './state'
import { SELECTABLE } from './strips'
import { stripWord } from './udkMenu'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

export const TC_SOURCES = ['OFF', 'INTERNAL', 'TC IN', 'MTC CONSOLE', 'MTC ENGINE'] as const
export const EVENTS_MAX = 9999
const two = (n: number) => String(n).padStart(2, '0')
export const perSecond = (rate: string) => Math.ceil(parseFloat(rate))
/** Frames as hours, minutes, seconds and frames. TODO(verify) the drop frame rates count like the others here. */
export function tcParts(frames: number, rate: string): number[] {
  const n = perSecond(rate)
  const sec = Math.floor(frames / n)
  return [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60, Math.floor(frames % n)]
}
const toFrames = ([h, m, s, f]: number[], rate: string) => ((h * 60 + m) * 60 + s) * perSecond(rate) + f
export const tcText = (frames: number, rate: string) => { const [h, m, s, f] = tcParts(frames, rate).map(two); return `${h}:${m}:${s}.${f}` }
/** The time code now. */
export const tcNow = (s: S, now: number) => (s.events.source === 'OFF' ? 0 : s.ui.ev.tc + (s.events.source === 'INTERNAL' ? 0 : s.events.offset) + (s.ui.ev.play ? ((now - s.ui.ev.since) / 1000) * parseFloat(s.events.rate) : 0))
/** The time code that comes from outside; one that runs as expected changes nothing. */
export function tcIn(d: D, parts: number[], now: number, late = 0): void {
  const ev = d.ui.ev
  const to = toFrames(parts, d.events.rate) + late
  const off = to + d.events.offset - tcNow(d, now)
  if (ev.play && Math.abs(off) <= 1.5) return
  const jump = !ev.play || Math.abs(off) > perSecond(d.events.rate)
  Object.assign(ev, { play: true, tc: to, since: now })
  if (jump) ev.seen = to + d.events.offset - 1
}
/** It no longer comes: the last one stays. */
export function tcLost(d: D, now: number): void {
  if (d.events.source === 'INTERNAL' || !d.ui.ev.play) return
  const at = tcNow(d, now)
  Object.assign(d.ui.ev, { tc: d.events.source === 'OFF' ? 0 : at - d.events.offset, play: false })
}

const LIBS: Record<string, [string, string[]]> = {
  'INPUT CH': ['ch-in', SELECTABLE.filter((x) => x.startsWith('ch'))], 'OUTPUT CH': ['ch-out', SELECTABLE.filter((x) => !x.startsWith('ch'))],
  'INPUT EQ': ['eq', SELECTABLE.filter((x) => x.startsWith('ch'))], 'OUTPUT EQ': ['eq', SELECTABLE.filter((x) => !x.startsWith('ch'))], 'DYNAMICS 1': ['dyn|0', SELECTABLE], 'DYNAMICS 2': ['dyn|1', SELECTABLE.filter((x) => x.startsWith('ch'))], 'USER SETUP': ['setup', []],
}
/** GEQ and plug-ins join with their libraries. */
const TYPES = ['NO ASSIGN', 'SCENE', 'SCENE INC', 'SCENE DEC', ...Object.keys(LIBS)]
const upper = (id: string) => id.toUpperCase().replace('MTX', 'MATRIX').replace('ST ', 'STEREO ')
/** The three columns of EVENT LIST EDIT for what is chosen so far. */
export function eventColumns(s: S, words: string[]): string[][] {
  const [type] = words
  if (type === 'SCENE') return [TYPES, s.scenes.map((x) => `${sceneNo(x.num)} ${x.title}`), []]
  const lib = LIBS[type]
  if (!lib) return [TYPES, [], []]
  const kind = lib[0].split('|')[0]
  return [TYPES, s.libs[kind].filter((x) => type !== 'INPUT EQ' && type !== 'OUTPUT EQ' || x.type === type.split(' ')[0]).map((x) => `${x.no} ${x.title}`), lib[1].map(upper)]
}
const wordsOf = (s: S, what: string): string[] => {
  const [type, a = '', b = ''] = what.split('|')
  return [type || 'NO ASSIGN', type === 'SCENE' ? `${sceneNo(Number(a))} ${sceneTitle(s, Number(a))}` : eventColumns(s, [type])[1].find((x) => x.split(' ')[0] === a) ?? '', b && upper(b)]
}
const codeOf = ([type, a = '', b = '']: string[]) => (type === 'NO ASSIGN' ? '' : type === 'SCENE' ? (a ? `SCENE|${Math.round(parseFloat(a) * 100)}` : '') : LIBS[type] ? (a ? [type, parseInt(a, 10), ...(b ? [stripWord(b)] : [])].join('|') : '') : type)
/** The words chosen in the window, each filled with the first of its list. */
export function eventWords(s: S): string[] {
  const words = s.ui.ev.draft.split('\n')
  const cols = eventColumns(s, words)
  return [words[0] || 'NO ASSIGN', ...[1, 2].map((i) => (cols[i].includes(words[i]) ? words[i] : cols[i][0] ?? ''))]
}
export function eventText(s: S, e: ShowEvent): string {
  const [type, a, b] = e.what.split('|')
  if (!type) return '[----]'
  if (type === 'SCENE') return `[SCENE ${sceneNo(Number(a))}] ${sceneTitle(s, Number(a))}`
  if (!LIBS[type]) return `[${type}]`
  return `[${type} ${a}] ${wordsOf(s, e.what)[1].replace(/^\d+ /, '')}${b ? ` > ${upper(b)}` : ''}`
}
export const eventComment = (s: S, e: ShowEvent) => (e.what.startsWith('SCENE|') ? findScene(s, Number(e.what.split('|')[1]))?.comment ?? '' : '')
export const trigText = (e: ShowEvent, rate: string) => (e.trig[0] === 'I' ? `${Number(e.trig.slice(1)).toFixed(1)}[sec]` : e.trig[0] === 'T' ? tcText(Number(e.trig.slice(1)), rate) : 'MANUAL')

// ----

function carryOut(d: D, i: number, now: number): void {
  const e = d.events.list[i]
  if (!e || d.events.mode === 'DISABLE') return
  Object.assign(d.ui.ev, { last: i, lastAt: now })
  if (d.ui.ev.follow) d.ui.ev.at = i
  const [type, a, b] = e.what.split('|')
  if (type === 'SCENE') recallScene(d, Number(a), now)
  else if (type === 'SCENE INC' || type === 'SCENE DEC') { d.scene.sel = d.scene.cur; selectScene(d, type.endsWith('INC') ? 1 : -1); recallScene(d, d.scene.sel, now) }
  else if (LIBS[type]) recallPreset(d, LIBS[type][0], Number(a), b ?? '')
}
/** Whether time brings something: the panel then calls stepEvents. */
export const eventsRun = (s: S) => s.ui.ev.play || (s.events.mode === 'ENABLE' && s.events.list[s.ui.ev.last + 1]?.trig[0] === 'I' && s.ui.ev.last >= 0)
export function stepEvents(d: D, now: number): void {
  const ev = d.ui.ev
  const next = d.events.list[ev.last + 1]
  const active = d.events.mode === 'ENABLE'
  if (active && ev.last >= 0 && next?.trig[0] === 'I' && now - ev.lastAt >= Number(next.trig.slice(1)) * 1000) carryOut(d, ev.last + 1, now)
  if (!ev.play) return
  const [from, to] = [ev.seen, tcNow(d, now)]
  ev.seen = to
  if (active) d.events.list.forEach((e, i) => { const at = Number(e.trig.slice(1)); if (e.trig[0] === 'T' && at > from && at <= to) carryOut(d, i, now) })
}
/** The keys of EVENT LIST among the USER DEFINED ones (OM p.369). */
export function eventKey(d: D, a: string, b: string): void {
  const { last } = d.ui.ev
  if (a === 'ENABLE' || a === 'ENABLE (MANUAL)') { const to = a === 'ENABLE' ? 'ENABLE' : 'MANUAL'; d.events.mode = d.events.mode === to ? 'DISABLE' : to; d.ui.ev.last = -1 } else {
    const i = a === 'NEXT' ? last + 1 : a === 'PREV' ? last - 1 : Number(b)
    if (i in d.events.list) carryOut(d, i, Date.now())
  }
}
/** AUTO CAPTURE: a scene recalled by hand becomes an event at the time code. */
export function captureScene(d: D): void {
  if (d.ui.ev.capture && d.ui.ev.play) insert(d, { trig: `T${Math.floor(tcNow(d, Date.now()))}`, what: `SCENE|${d.scene.cur}` }, d.events.list.length - 1)
}

const keep = (d: D) => { d.ui.ev.undo = JSON.stringify(d.events.list) }
function insert(d: D, e: ShowEvent, after = d.ui.ev.at): void {
  if (d.events.list.length >= EVENTS_MAX) return
  keep(d)
  const at = d.events.list.length ? after + 1 : 0
  d.events.list.splice(at, 0, e)
  if (d.ui.ev.last >= at) d.ui.ev.last++
  d.ui.ev.at = at
}
const play = (d: D, on: boolean, now = Date.now()) => { if (d.events.source !== 'INTERNAL') return; d.ui.ev.tc = tcNow(d, now); d.ui.ev.seen = d.ui.ev.tc; Object.assign(d.ui.ev, { play: on, since: now }) }

/** The numbers of the trigger window: hours, minutes, seconds, frames, or seconds and tenths. */
export function trigFields(s: S): { kind: string; values: number[]; max: number[] } {
  const [kind, ...v] = s.ui.ev.draft.split(',')
  return kind === 'T' ? { kind, values: v.map(Number), max: [23, 59, 59, perSecond(s.events.rate) - 1] } : { kind, values: v.map(Number), max: kind === 'I' ? [999, 9] : [] }
}
const setFields = (d: D, kind: string, values: number[]) => { d.ui.ev.draft = [kind, ...values].join(',') }
const openTrig = (d: D, sub: string, trig: string) => {
  d.ui.sub = sub
  d.ui.ev.field = trig[0] === 'T' ? 3 : 0
  d.ui.entry = ''
  const n = Number(trig.slice(1))
  if (trig[0] === 'T') setFields(d, 'T', tcParts(n, d.events.rate))
  else if (trig[0] === 'I') setFields(d, 'I', [Math.floor(n), Math.round((n % 1) * 10)])
  else d.ui.ev.draft = 'M'
}
function digit(d: D, key: string): void {
  const { kind, values, max } = trigFields(d)
  const f = d.ui.ev.field
  if (!(f in values)) return
  if (key === 'CLEAR') values[f] = 0
  else { const v = Number(`${values[f]}${key}`); values[f] = v <= max[f] ? v : Number(key) }
  setFields(d, kind, values)
}

export function pressEvent(d: D, verb: string, a: string, b: string): boolean {
  const ev = d.ui.ev
  const list = d.events.list
  // digits of the trigger window
  if (verb === 'digit' && d.ui.sub.startsWith('trig')) { digit(d, a); return true }
  switch (verb) {
    case 'ev-mode': d.events.mode = a; ev.last = -1; return true
    case 'ev-at': if (a in list) ev.at = Number(a); return true
    case 'ev-insert': insert(d, { trig: a === 'I' ? 'I600' : a === 'T' ? `T${Math.floor(tcNow(d, Date.now()))}` : 'M', what: '' }); return true
    case 'ev-move': {
      const to = ev.at + Number(a)
      if (!(ev.at in list) || !(to in list)) return true
      keep(d)
      const [x] = list.splice(ev.at, 1)
      list.splice(to, 0, x)
      ev.at = to
      return true
    }
    case 'ev-del': if (ev.at in list) { keep(d); list.splice(ev.at, 1); ev.at = Math.max(0, Math.min(ev.at, list.length - 1)); ev.last = -1 } return true
    case 'ev-clear': if (a === 'sure') { keep(d); d.events.list = []; ev.at = 0; ev.last = -1 } else if (list.length) d.ui.over = 'CONFIRMATION|Delete all events?|ev-clear~sure'; return true
    case 'ev-undo': if (ev.undo) { const now = JSON.stringify(list); d.events.list = JSON.parse(ev.undo) as ShowEvent[]; ev.undo = now; ev.at = Math.max(0, Math.min(ev.at, d.events.list.length - 1)) } return true
    case 'ev-capture': ev.capture = !ev.capture; if (ev.capture && !ev.play) play(d, true); return true
    case 'ev-follow': ev.follow = !ev.follow; if (ev.follow && ev.last >= 0) ev.at = ev.last; return true
    case 'ev-comments': d.events.comments = !d.events.comments; return true
    case 'ev-recall': { const i = a === 'direct' ? ev.at : a === 'next' ? ev.last + 1 : ev.last - 1; if (i in list) carryOut(d, i, Date.now()); return true }
    case 'ev-rewind': if (d.events.source === 'INTERNAL') Object.assign(ev, { tc: d.events.offset, since: Date.now(), seen: d.events.offset - 1 }); return true
    case 'ev-stop': play(d, false); if (d.events.source === 'INTERNAL') Object.assign(ev, { tc: d.events.offset, seen: d.events.offset - 1 }); return true
    case 'ev-play': play(d, !ev.play); if (ev.play && ev.tc <= d.events.offset) ev.seen = d.events.offset - 1; return true
    // EVENT TRIGGER SETTING, and with it OFFSET TIME
    case 'ev-trig': if (ev.at in list) openTrig(d, 'trig|event', list[ev.at].trig); return true
    case 'ev-offset': openTrig(d, 'trig|offset', `T${d.events.offset}`); return true
    case 'ev-kind': openTrig(d, d.ui.sub, a === 'M' ? 'M' : a === 'I' ? 'I600' : 'T0'); return true
    case 'ev-field': ev.field = Number(a); return true
    case 'ev-next': ev.field = (ev.field + 1) % Math.max(1, trigFields(d).values.length); return true
    case 'ev-trig-ok': {
      const { kind, values } = trigFields(d)
      const v = kind === 'T' ? toFrames(values, d.events.rate) : kind === 'I' ? values[0] + values[1] / 10 : 0
      if (d.ui.sub === 'trig|offset') { d.events.offset = v; if (!ev.play && d.events.source === 'INTERNAL') Object.assign(ev, { tc: v, seen: v - 1 }) } else if (ev.at in list) { keep(d); list[ev.at].trig = kind === 'M' ? 'M' : `${kind}${v}` }
      d.ui.sub = ''
      return true
    }
    // EVENT LIST EDIT
    case 'ev-edit': if (ev.at in list) { d.ui.sub = 'event'; ev.draft = wordsOf(d, list[ev.at].what).join('\n') } return true
    case 'ev-word': { const words = [...eventWords(d).slice(0, Number(a)), b]; ev.draft = words.join('\n'); ev.draft = eventWords(d).join('\n'); return true }
    case 'ev-edit-ok': keep(d); list[ev.at].what = codeOf(eventWords(d)); d.ui.sub = ''; return true
  }
  return false
}

export function eventParam(s: S, name: string): Param | undefined {
  const d = s as D
  const run = (get: number, set: (v: number) => void, max: number) => lin(() => get, (v) => set(Math.round(v)), 0, Math.max(1, max), 1, 0, 'fill', 1)
  if (name === 'at') return run(s.ui.ev.at, (v) => { if (v in s.events.list) d.ui.ev.at = v }, s.events.list.length - 1)
  const i = Number(name.slice(1))
  if (name[0] === 'c' && s.ui.sub === 'event') {
    const words = eventWords(s)
    const list = eventColumns(s, words)[i]
    return list.length ? run(Math.max(0, list.indexOf(words[i])), (v) => { if (list[v]) pressEvent(d, 'ev-word', String(i), list[v]) }, list.length - 1) : undefined
  }
  if (name[0] === 'f' && s.ui.sub.startsWith('trig')) {
    const { kind, values, max } = trigFields(s)
    return i in values ? run(values[i], (v) => { const next = [...values]; next[i] = v; setFields(d, kind, next); d.ui.ev.field = i }, max[i]) : undefined
  }
}
export const eventKnobs = (s: S): Record<number, string[]> => (s.ui.sub === 'event' ? { 0: ['ev-c0'], 3: ['ev-c1'], 6: ['ev-c2'] } : s.ui.sub.startsWith('trig') ? { 2: ['ev-f0'], 3: ['ev-f1'], 4: ['ev-f2'], 5: ['ev-f3'] } : { 3: ['ev-at'] })
