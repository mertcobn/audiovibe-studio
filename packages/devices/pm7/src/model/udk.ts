// USER DEFINED keys and knobs (OM p.360-371). An assignment is 'FUNCTION|PARAMETER1|PARAMETER2|PARAMETER3' in the words of the
// setup windows (udkMenu.ts).

import type { Draft } from 'immer'
import { CHOOSERS } from './chooser'
import { clearCue, cueIndex, cueLamp, pressCue } from './cue'
import { setLayer } from './layers'
import { param, type Param } from './params'
import { recallScene, selectScene } from './scenes'
import { eventKey } from './events'
import { HELD } from './gpo'
import { midiKey } from './midiSend'
import { pressAuto } from './automix'
import { stepBands } from './rackMenu'
import { tapTempo } from './rack'
import { recorderKey, recorderLit } from './recorderMenu'
import { setBank } from './setup'
import { BANKS, DCA_CUE_POINTS, IN_CUE_POINTS, MIXES, OUT_CUE_POINTS, type Bank, type Pm7State } from './state'
import { hasSends, isChannel, levelOf, SELECTABLE, sendIndex, setLevel, stripOf, toggleOn } from './strips'
import { screenSel, selectOnScreen } from './selLink'
import { stripWord } from './udkMenu'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
const BAY = { L: 0, C: 1, R: 2 } as Record<string, number>
const bays = (w: string) => (w.endsWith('ALL') ? [0, 1, 2] : [BAY[w.at(-1)!] ?? 0])
const ab = (w: string) => (w.endsWith('B') ? 1 : 0)
export const BRIGHT = { NAME: 'name', SCREEN: 'screen', PANEL: 'panel', LAMP: 'lamp', 'CH COLOR': 'color' } as const

export function stepSelected(d: D, n: number): void {
  const at = SELECTABLE.indexOf(d.selected) + n
  d.selected = SELECTABLE[Math.min(SELECTABLE.length - 1, Math.max(0, at))]
}
const step = <T>(list: readonly T[], now: T) => list[(list.indexOf(now) + 1) % list.length]
const monitorId = (w: string) => `mon ${w.slice(8, 9).toLowerCase()} ${w.slice(9).toLowerCase()}`
const oscId = (w: string) => (w.startsWith('MONITOR') ? monitorId(w) : /^STEREO/.test(w) ? `${stripWord(w)} l` : stripWord(w))
const groupWord = (s: S, w: string) => (w === 'CURRENT GROUP' ? s.talk.group : Number(w.slice(6)) - 1)
/** Talking into the group of the key. */
const talking = (s: S, w: string) => s.monitor.talkback && s.talk.group === groupWord(s, w)

function sendsOnFader(d: D, a: string, b: string, how: string): void {
  const bus = a === 'SENDS ON FADER' ? '' : stripWord(b)
  const lit = d.ui.bays.some((x) => x.sof) && (!bus || d.ui.sendTo === bus)
  d.ui.bays.forEach((x) => { x.sof = !lit })
  if (bus) d.ui.sendTo = bus
  if (lit && d.ui.popup === 'sof') d.ui.popup = ''
  if (how !== 'WITH CUE') return
  const i = cueIndex(d.ui.sendTo)
  if (lit) for (let k = cueIndex('mix 1'); k <= cueIndex('st b'); k++) d.cue.on[k] = false
  else if (!d.cue.on[i]) pressCue(d, d.ui.sendTo)
}

/** `key`: place of the key in its 48, for what it remembers. */
export function pressUdk(d: D, assign: string, key = 0): void {
  const [fn, a = '', b = '', c = ''] = assign.split('|')
  switch (fn) {
    case 'ALTERNATE FUNCTION': d.ui.alt = !d.ui.alt; return
    case 'AUTOMIXER': return pressAuto(d, a.includes('OVERRIDE') ? 'OVERRIDE' : 'PRESET', 'ABCDE'.indexOf(a[6]))
    case 'GEQ FREQ BANK': return stepBands(d, BAY[b.at(-1)!], a === 'INC' ? 1 : -1)
    case 'EVENT LIST': return eventKey(d, a, b)
    case 'GPI OUT': { const i = Number(b) - 1; d.ui.gpo[i] = d.ui.gpo[i] ? 0 : HELD; return }
    case 'MIDI[CS]': return midiKey(d, a, b)
    case 'RECORDER': return recorderKey(d, a, b)
    case 'TAP TEMPO': return tapTempo(d, Number(a.at(-1)) - 1)
    case 'BRIGHTNESS': return setBank(d, 'ABCD'.indexOf(b))
    case 'CH ON': return toggleOn(d, stripWord(b))
    case 'CH SELECT':
      if (a === 'INC' || a === 'DEC') stepSelected(d, a === 'INC' ? 1 : -1)
      else if (SELECTABLE.includes(stripWord(b))) d.selected = stripWord(b)
      return
    case 'CUE': {
      const k = ab(b)
      switch (a) {
        case 'OUTPUT': d.cue.out[k] = !d.cue.out[k]; return
        case 'CLEAR CUE': return clearCue(d, b === 'CUE A' ? 1 : b === 'CUE B' ? 2 : 3)
        case 'SPECIFIC CH': return pressCue(d, stripWord(b))
        case 'CUE MODE': d.cue.mix[k] = !d.cue.mix[k]; return clearCue(d, k + 1)
        case 'CUE INTERRUPTION': d.monitor.interrupt[k] = !d.monitor.interrupt[k]; return
        case 'INPUT CUE POINT': d.cue.inPoint[k] = step<string>(IN_CUE_POINTS, d.cue.inPoint[k]); return
        case 'DCA CUE POINT': d.cue.dcaPoint[k] = step<string>(DCA_CUE_POINTS, d.cue.dcaPoint[k]); return
        case 'OUTPUT CUE POINT': d.cue.outPoint[k] = step<string>(OUT_CUE_POINTS, d.cue.outPoint[k]); return
      }
      return
    }
    // let go within two seconds: back to what was bookmarked
    case 'FADER BANK SNAPSHOT': {
      const list = mark(d, key) as { bank: string; layer: number }[] | null
      if (Array.isArray(list)) bays(a).forEach((n, i) => { const m = list[i]; if (BANKS.includes(m?.bank as Bank) && m.layer in [0, 1, 2, 3, 4, 5]) setLayer(d, n, m.bank, m.layer) })
      return
    }
    case 'GAIN KNOB FUNCTION': { const k = `gain${b.at(-1)}` as 'gainL'; d.prefs[k] = d.prefs[k] === 'ANALOG GAIN' ? 'DIGITAL GAIN' : 'ANALOG GAIN'; return }
    case 'HOME': { const x = d.ui.bays[BAY[b]]; if (x) x.view = a === 'OVERVIEW' || (a === 'TOGGLE' && x.view === 'selected') ? 'overview' : 'selected'; return }
    case 'METER': d.ui.peakHold = !d.ui.peakHold; return
    case 'MONITOR':
      if (a === 'COMMON') d.monitor.dimmer = !d.monitor.dimmer
      else if (b === 'OUTPUT') d.monitor.on[ab(a)] = !d.monitor.on[ab(a)]
      else d.monitor.source[ab(a)] = Number(b.slice(7)) - 1
      return
    case 'MUTE MASTER': {
      const i = Number(a.slice(7)) - 1
      if (a === 'ALL MUTE') d.muteGroups.fill(!d.muteGroups.some(Boolean))
      else if (i in d.muteGroups) d.muteGroups[i] = !d.muteGroups[i]
      d.override = {}
      return
    }
    case 'OSCILLATOR':
      if (a === 'ON') d.osc.on = !d.osc.on
      else if (a === 'SPECIFIC CH') CHOOSERS.osc.flip(d, oscId(b), 0)
      else {
        // pressed alone it brings back the assignment it holds
        const to = mark(d, key)
        if (to && !Array.isArray(to)) d.osc.to = to as Record<string, boolean>
      }
      return
    case 'PAGE CHANGE': {
      const m = mark(d, key) as { popup?: string; view?: string; selected?: string } | null
      if (!m || typeof m.popup !== 'string') return
      Object.assign(d.ui, { popup: m.popup, popupBay: BAY[b.at(-1)!], sub: '', over: '', edit: '' })
      if (m.view === 'overview' || m.view === 'selected') d.ui.bays[BAY[b.at(-1)!]].view = m.view
      if (a !== 'BOOKMARK' && SELECTABLE.includes(m.selected ?? '')) selectOnScreen(d, BAY[b.at(-1)!], m.selected!)
      return
    }
    case 'SCENE':
      if (a === 'DIRECT RECALL') { recallScene(d, Math.round(parseFloat(b.slice(7)) * 100)); return }
      d.scene.sel = d.scene.cur
      selectScene(d, a === 'INC RECALL' ? 1 : -1)
      recallScene(d, d.scene.sel)
      return
    case 'SENDS ON FADER': return sendsOnFader(d, a, b, a === 'SENDS ON FADER' ? b : c)
    case 'TALKBACK': {
      if (a === 'TALK GROUP') { d.talk.group = Number(b) - 1; return }
      const on = talking(d, b)
      d.talk.group = groupWord(d, b)
      d.monitor.talkback = !on
    }
  }
}

function mark(s: S, key: number): unknown {
  try { return JSON.parse(s.ui.marks[key] || 'null') } catch { return null }
}
/** Two seconds on a key: it bookmarks, or shuts the console down. False for functions that do nothing then. */
export const udkHolds = (assign: string) => /^(FADER BANK SNAPSHOT|PAGE CHANGE|CONSOLE SHUTDOWN)/.test(assign)
export function holdUdk(d: D, assign: string, key: number): void {
  const [fn, a = '', b = ''] = assign.split('|')
  if (fn === 'CONSOLE SHUTDOWN') Object.assign(d.ui, { popup: 'shutdown?', popupBay: 1, sub: '' })
  else if (fn === 'FADER BANK SNAPSHOT') d.ui.marks[key] = JSON.stringify(bays(a).map((n) => ({ bank: d.ui.bays[n].bank, layer: d.ui.bays[n].layer })))
  else if (fn === 'PAGE CHANGE') {
    const n = BAY[b.at(-1)!]
    d.ui.marks[key] = JSON.stringify({ popup: d.ui.popupBay === n && !d.ui.popup.endsWith('?') ? d.ui.popup : '', view: d.ui.bays[n].view, selected: screenSel(d, n) })
  }
}
/** UNLATCH: works while the key is down. */
export const udkMomentary = (assign: string) => /^RECORDER\|TRANSPORT\|(FF|REW)$/.test(assign) || assign.split('|').slice(0, 2).includes('UNLATCH')

const SET_BY_SEL: Record<string, (d: D, id: string) => void> = {
  'SET [+48V]': (d, id) => { const x = stripOf(d, id); if (isChannel(x)) x.phantom = !x.phantom },
  'SET [PHASE]': (d, id) => { const x = stripOf(d, id); if (isChannel(x)) x.invert = !x.invert },
  'SET [INSERT1 ON]': (d, id) => { const x = stripOf(d, id); if (x) x.insert[0] = !x.insert[0] },
  'SET [INSERT2 ON]': (d, id) => { const x = stripOf(d, id); if (x) x.insert[1] = !x.insert[1] },
  'SET [DIRECT OUT ON]': (d, id) => { const x = stripOf(d, id); if (isChannel(x)) x.direct.on = !x.direct.on },
  // of the send chosen last
  'SET [PRE SEND]': (d, id) => { const x = stripOf(d, id); const i = sendIndex(d, id, d.ui.sendTo); if (hasSends(x) && i >= 0) x.sends.pre[i] = !x.sends.pre[i] },
  'SET [TO LCR]': (d, id) => { const x = stripOf(d, id); if (x && 'lcr' in x) { const l = (x as Pm7State['channels'][number]).lcr; l.on = !l.on } },
  'SET [GAIN COMPENSATION ON]': (d, id) => { const x = stripOf(d, id); if (isChannel(x)) x.gc = !x.gc },
}
/** Functions that work on the [SEL] keys pressed while theirs is held. */
export const udkBySel = (assign: string) => /^(SET BY SEL|SET DEFAULT VALUE|SET NOMINAL VALUE|OSCILLATOR\|SEL|MONITOR\|MONITOR .\|DEFINE|TALKBACK\|TALK GROUP)/.test(assign)
/** [SEL] of `id` with such a key held. */
export function selWithUdk(d: D, assign: string, key: number, id: string): void {
  const [fn, a = '', b = ''] = assign.split('|')
  const side = id.startsWith('st') ? `${id} l` : id
  switch (fn) {
    case 'SET BY SEL': SET_BY_SEL[a]?.(d, id); return
    case 'SET DEFAULT VALUE': case 'SET NOMINAL VALUE': setLevel(d, id, 0); return
    case 'OSCILLATOR': CHOOSERS.osc.flip(d, side, 0); d.ui.marks[key] = JSON.stringify(d.osc.to); return
    case 'MONITOR': CHOOSERS.define.flip(d, side, Number(b.slice(7)) - 1); return
    case 'TALKBACK': if (!id.startsWith('ch')) CHOOSERS.talk.flip(d, side, Number(b) - 1)
  }
}

export function udkLit(s: S, assign: string): boolean {
  const [fn, a = '', b = '', c = ''] = assign.split('|')
  const id = stripWord(b)
  switch (fn) {
    case 'ALTERNATE FUNCTION': return s.ui.alt
    case 'AUTOMIXER': { const g = 'ABCDE'.indexOf(a[6]); return a.includes('OVERRIDE') ? s.rack.auto.override[g] : false }
    case 'EVENT LIST': return a === 'ENABLE' ? s.events.mode === 'ENABLE' : a === 'ENABLE (MANUAL)' && s.events.mode === 'MANUAL'
    case 'GPI OUT': return !!s.ui.gpo[Number(b) - 1]
    case 'RECORDER': return recorderLit(a, b)
    case 'BRIGHTNESS': return s.setup.bank === 'ABCD'.indexOf(b)
    case 'CH ON': return levelOf(s, id).on
    case 'CH SELECT': return a === 'SPECIFIC CH' && s.selected === id
    case 'CUE': {
      const k = ab(b)
      if (a === 'OUTPUT') return s.cue.out[k]
      if (a === 'CLEAR CUE') return s.cue.on.some(Boolean)
      if (a === 'CUE MODE') return s.cue.mix[k]
      if (a === 'CUE INTERRUPTION') return s.monitor.interrupt[k]
      return a === 'SPECIFIC CH' && cueIndex(id) >= 0 && cueLamp(s, id) === 'on'
    }
    case 'GAIN KNOB FUNCTION': return s.prefs[`gain${b.at(-1)}` as 'gainL'] === 'DIGITAL GAIN'
    case 'HOME': return s.ui.bays[BAY[b]]?.view === (a === 'OVERVIEW' ? 'overview' : 'selected')
    case 'METER': return s.ui.peakHold
    case 'MONITOR': return a === 'COMMON' ? s.monitor.dimmer : b === 'OUTPUT' ? s.monitor.on[ab(a)] : s.monitor.source[ab(a)] === Number(b.slice(7)) - 1
    case 'MUTE MASTER': return a === 'ALL MUTE' ? s.muteGroups.some(Boolean) : !!s.muteGroups[Number(a.slice(7)) - 1]
    case 'OSCILLATOR': return a === 'ON' ? s.osc.on : a === 'SPECIFIC CH' && !!s.osc.to[oscId(b)]
    case 'SENDS ON FADER': return s.ui.bays.some((x) => x.sof) && (!c || s.ui.sendTo === id)
    case 'TALKBACK': return a === 'TALK GROUP' ? s.talk.group === Number(b) - 1 : talking(s, b)
    // the comparison page's lamp test (photo.ts)
    case 'LAMP': return true
  }
  return false
}

const DYN: Record<string, string> = { THRESHOLD: 'threshold', RANGE: 'range', RATIO: 'ratio', FREQUENCY: 'freq', ATTACK: 'attack', HOLD: 'hold', DECAY: 'release', RELEASE: 'release', OUTGAIN: 'gain', KNEE: 'knee', Q: 'q' }
/** The strip and parameter a knob turns; a parameter without strip is one of the menus' (menuParams.ts). */
export function udkTarget(s: S, assign: string): [string, string] {
  const [fn, a = '', b = ''] = assign.split('|')
  const id = !b ? '' : b === 'SELECTED CH' ? s.selected : stripWord(b)
  const send = (bus: string) => sendIndex(s, id, stripWord(bus))
  switch (fn) {
    case 'INPUT GAIN': return [id, a === 'ANALOG GAIN' ? 'gain' : 'dgain']
    case 'TO STEREO': return [id, a === 'CSR' ? 'csr' : 'pan']
    case 'TO MIX LEVEL': case 'TO MATRIX LEVEL': { const i = send(a); const pair = i < 0 ? 0 : (id.startsWith('ch') ? i : i + MIXES) >> 1; return [id, `send-${i >= 0 && s.buses.stereo[pair] ? i | 1 : i}`] }
    // the pan of a send: the left knob of a stereo bus
    case 'TO MIX PAN/BAL': case 'TO MATRIX PAN/BAL': { const i = send(a); return [id, i >= 0 && s.buses.stereo[(id.startsWith('ch') ? i : i + MIXES) >> 1] ? `send-${i & ~1}` : ''] }
    case 'DYNAMICS 1': case 'DYNAMICS 2': return [id, `dyn${fn.at(-1)}-${DYN[a]}`]
    case 'DELAY': return [id, 'delay']
    case 'EQ': return [id, `eq-${a.slice(6, 7).toLowerCase()}-${a[4]}`]
    case 'FILTER': return [id, a.slice(0, 3).toLowerCase()]
    case 'BRIGHTNESS': return ['', `bright-${BRIGHT[a as keyof typeof BRIGHT]}`]
    case 'CUE': return ['', `@cue.${{ 'INPUT PFL TRIM': 'inTrim', 'DCA TRIM': 'dcaTrim', 'OUTPUT PFL TRIM': 'outTrim' }[b] ?? 'level'}.${ab(a)}`]
    case 'MONITOR': return ['', a === 'COMMON' ? `@monitor.${b === 'DIMMER LEVEL' ? 'dimLevel' : 'dimTalk'}` : b === 'FADER' ? `@monitor.fader.${ab(a)}` : `@monitor.delay.${ab(a)}.ms`]
    case 'AUTOMIXER': return ['', `&auto.weight.${Number(b.split(' ').at(-1)) - 1}`]
    case 'OSCILLATOR': return ['', `@osc.${a.endsWith('LEVEL') ? 'level' : 'freq'}.${a.startsWith('SINE2') ? 1 : 0}`]
  }
  return ['', '']
}
export const udkParam = (s: S, assign: string): Param | undefined => { const [id, name] = udkTarget(s, assign); return name ? param(s, id, name) : undefined }
export function turnUdk(d: D, assign: string, n: number, fine: boolean): void {
  const p = udkParam(d, assign)
  p?.set(p.step(n, fine))
}
