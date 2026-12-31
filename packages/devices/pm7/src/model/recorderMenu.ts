// The USB RECORDER page (OM p.299-306): its settings, and what its keys ask of the recorder (recorder.ts), which hears of it
// through `recorder.cmd`.

import { pm7Usb } from '../recorder'
import type { Draft } from 'immer'
import { lin, type Param } from './params'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
export const REC_FORMATS = ['WAV 16bit', 'WAV 24bit', 'MP3 192kbps', 'MP3 256kbps', 'MP3 320kbps']
export const REC_RATES = ['44.1kHz', '48kHz', '88.2kHz', '96kHz']
/** The last two rates are for WAV only (OM p.303). */
export const rateFits = (format: string, rate: string) => format.startsWith('WAV') || REC_RATES.indexOf(rate) < 2
/** 'WAV 96kHz/16bit', as the screen writes it. */
export const formatText = (format: string, rate: string) => { const [kind, bits] = format.split(' '); return `${kind} ${rate}/${bits}` }

/** Asks something of the recorder; the same thing twice is two things. */
export function askRecorder(d: D, what: string): void {
  d.recorder.cmd = `${(Number.parseInt(d.recorder.cmd) || 0) + 1} ${what}`
}
/** What was asked last, without its number. */
export const askedOf = (cmd: string) => cmd.slice(cmd.indexOf(' ') + 1)

const EDITED = ['title', 'file', 'artist', 'mkdir']
/** True when the touch was the recorder's. */
export function pressRecorder(d: D, btn: string): boolean {
  const [verb, a = '', b = ''] = btn.split('|')
  const r = d.recorder
  switch (verb) {
    case 'rec-do': askRecorder(d, a); return true
    // a question first: it cannot be undone. TODO(verify) its words
    case 'rec-delete': if (a) askRecorder(d, 'delete'); else d.ui.over = 'CONFIRMATION|Delete the selected item?|rec-delete~ok'; return true
    case 'rec-mode': if (a === 'single' || a === 'repeat') r[a] = !r[a]; return true
    case 'rec-show': r.titles = a === 'title'; return true
    case 'rec-follow': r.follow = !r.follow; if (r.follow) askRecorder(d, 'follow'); return true
    case 'rec-format': d.ui.sub = `recfmt|${r.format}|${r.rate}`; return true
    // USB RECORDING FORMAT keeps the choice until OK (online manual p.741)
    case 'rec-set': {
      const [w, f, k] = d.ui.sub.split('|')
      if (w !== 'recfmt') return true
      if (a === 'format' && REC_FORMATS.includes(b)) d.ui.sub = `recfmt|${b}|${rateFits(b, k) ? k : '48kHz'}`
      if (a === 'rate' && REC_RATES.includes(b) && rateFits(f, b)) d.ui.sub = `recfmt|${f}|${b}`
      if (a === 'ok') { r.format = f; r.rate = k; d.ui.sub = '' }
      return true
    }
    // CUE of the input or of the playback, never of both (OM p.299)
    case 'rec-cue': {
      const { cue } = d.ui.rk
      const k = Number(b)
      const id = `usb ${a}`
      const off = cue[k] === id
      cue.forEach((c, i) => { if (c.startsWith('usb ') && c !== id) cue[i] = '' })
      cue[k] = off ? '' : id
      return true
    }
    // the keyboard for a title, a file name, an artist or a new folder
    case 'rec-edit': if (EDITED.includes(a)) { Object.assign(d.ui, { edit: `rec|${a}` }); d.ui.rk.typed = b; d.ui.kbd.caret = b.length } return true
  }
  return false
}
export function recorderParam(s: S, what: string): Param | undefined {
  const d = s as D
  // TODO(verify) the range of the GAINs: as DIGITAL GAIN
  const gain = (k: 0 | 1) => lin(() => s.recorder.gain[k], (v) => { d.recorder.gain[k] = v }, -96, 24, 0.5, 0, 'fill', 0.1)
  if (what === 'in') return gain(0)
  if (what === 'out') return gain(1)
  // SELECT: steps through the list
  if (what === 'file') return { ...lin(() => 0, () => {}, -100, 100, 1, 0, 'fill', 1), step: (n) => n, set: (v) => { if (v) askRecorder(d, `move ${v}`) } }
}

const KEYS: Record<string, string> = { PLAY: 'start', PAUSE: 'pause', STOP: 'stop', NEXT: 'ff', PREVIOUS: 'rew', REC: 'rec', 'AUTO REC': 'autorec', 'REC & START': 'recstart', FF: 'wind 1', REW: 'wind -1' }
/** USER DEFINED keys: RECORDER (OM p.370). */
export function recorderKey(d: D, a: string, b: string): void {
  if (a === 'TRANSPORT') { if (KEYS[b]) askRecorder(d, KEYS[b]) }
  else if (b !== 'NO ASSIGN') askRecorder(d, `direct ${b}`)
}
/** Its lamp. TODO(verify) Yamaha does not print it: as the screen's buttons. */
export function recorderLit(a: string, b: string): boolean {
  const { mode } = pm7Usb.getState()
  if (a !== 'TRANSPORT') return false
  if (b === 'PLAY') return mode === 'play' || mode === 'rec'
  if (b === 'PAUSE') return /^(pause|ready|recpause)$/.test(mode)
  return /REC/.test(b) && /^(ready|rec)/.test(mode)
}
