// USER DEFINED keys and knobs (OM p.360-370). An assignment is 'FUNCTION|PARAMETER'. The setup window that assigns
// them, and the functions of parts still to come (plug-ins, recorder, GPI, oscillator), belong to later stages.

import type { Draft } from 'immer'
import { clearCue, cueIndex, cueLamp, pressCue } from './cue'
import { param } from './params'
import { recallScene, selectScene } from './scenes'
import type { Pm7State } from './state'
import { levelOf, SELECTABLE, toggleOn } from './strips'

type S = Pm7State | Draft<Pm7State>
const BAY = { L: 0, C: 1, R: 2 } as Record<string, number>
const BRIGHT = { NAME: 'name', SCREEN: 'screen', PANEL: 'panel', LAMP: 'lamp' } as const

export function stepSelected(d: Draft<Pm7State>, n: number): void {
  const at = SELECTABLE.indexOf(d.selected) + n
  d.selected = SELECTABLE[Math.min(SELECTABLE.length - 1, Math.max(0, at))]
}

export function pressUdk(d: Draft<Pm7State>, assign: string): void {
  const [fn, p = ''] = assign.split('|')
  switch (fn) {
    case 'CH ON': return toggleOn(d, p)
    case 'CH SELECT':
      if (p === 'INC' || p === 'DEC') stepSelected(d, p === 'INC' ? 1 : -1)
      else if (SELECTABLE.includes(p)) d.selected = p
      return
    case 'CUE': return pressCue(d, p)
    case 'CLEAR CUE': return clearCue(d, p === 'CUE A' ? 1 : p === 'CUE B' ? 2 : 3)
    case 'HOME': { const b = d.ui.bays[BAY[p]]; if (b) b.view = b.view === 'overview' ? 'selected' : 'overview'; return }
    case 'MUTE MASTER': {
      const all = p === 'ALL'
      const i = Number(p) - 1
      if (all) d.muteGroups.fill(!d.muteGroups.some(Boolean))
      else if (i in d.muteGroups) d.muteGroups[i] = !d.muteGroups[i]
      d.override = {}
      return
    }
    case 'MONITOR': { const i = p === 'B' ? 1 : 0; d.monitor.on[i] = !d.monitor.on[i]; return }
    case 'DIMMER': d.monitor.dimmer = !d.monitor.dimmer; return
    case 'TALKBACK': d.monitor.talkback = !d.monitor.talkback; return
    case 'SCENE':
      if (p === 'INC RECALL' || p === 'DEC RECALL') selectScene(d, p === 'INC RECALL' ? 1 : -1)
      else d.scene.sel = Math.round(Number(p) * 100) || 0
      recallScene(d, d.scene.sel)
  }
}
export function udkLit(s: S, assign: string): boolean {
  const [fn, p = ''] = assign.split('|')
  switch (fn) {
    case 'CH ON': return levelOf(s, p).on
    case 'CH SELECT': return s.selected === p
    case 'CUE': return cueIndex(p) >= 0 && cueLamp(s, p) === 'on'
    case 'CLEAR CUE': return s.cue.on.some(Boolean)
    case 'MUTE MASTER': return p === 'ALL' ? s.muteGroups.some(Boolean) : !!s.muteGroups[Number(p) - 1]
    case 'MONITOR': return s.monitor.on[p === 'B' ? 1 : 0]
    case 'DIMMER': return s.monitor.dimmer
    case 'TALKBACK': return s.monitor.talkback
    // the comparison page's lamp test (photo.ts)
    case 'LAMP': return true
    case 'HOME': return s.ui.bays[BAY[p]]?.view === 'selected'
  }
  return false
}
/** A USER DEFINED knob; `CH|<strip>|<parameter>` or 'SELECTED CH|<parameter>' turn that parameter. */
export function turnUdk(d: Draft<Pm7State>, assign: string, n: number, fine: boolean): void {
  const [fn, a = '', b = ''] = assign.split('|')
  if (fn === 'BRIGHTNESS') {
    const k = BRIGHT[a as keyof typeof BRIGHT]
    if (k) d.bright[k] = Math.round(Math.min(1, Math.max(0, d.bright[k] + n * 0.02)) * 100) / 100
    return
  }
  const p = fn === 'CH' ? param(d, a, b) : fn === 'SELECTED CH' ? param(d, d.selected, a) : undefined
  p?.set(p.step(n, fine))
}
