// The MIDI/GPI pages PROGRAM CHANGE (OM p.376-378), CONTROL CHANGE (p.379) and FADER START (p.385), and the window of a program.

import type { Draft } from 'immer'
import { CC_LAST } from './udkMenu'
import { START_MODES, thresholdParam } from './gpo'
import { lin, type Param } from './params'
import { sceneNo } from './scenes'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
const count = (get: number, set: (v: number) => void, max: number): Param => lin(() => get, (v) => set(Math.round(v)), 0, Math.max(1, max), 1, 0, 'fill', 1)

/** What the third column of the window offers: the stored scenes, or with DIRECT every whole number. TODO(verify) how DIRECT is typed. */
export const pcScenes = (s: S): number[] => (s.ui.midi.direct ? Array.from({ length: 999 }, (_, i) => (i + 1) * 100) : s.scenes.map((x) => x.num))
export const pcText = (s: S, num: number | undefined) => (num === undefined ? 'NO ASSIGN' : `SCENE ${sceneNo(num)} ${s.scenes.find((x) => x.num === num)?.title ?? ''}`.trim())
/** The bank or channel and the program on the chosen line. */
export const pcKey = (s: S) => `${s.ui.midi.row + 1}|${s.ui.midi.no + 1}`

export function pressMidi(d: D, verb: string, a: string): boolean {
  const u = d.ui.midi
  switch (verb) {
    case 'pc-row': u.no = Number(a); return true
    case 'pc-open': {
      const now = d.setup.pc[pcKey(d)]
      Object.assign(u, { scene: now !== undefined, direct: now !== undefined && !d.scenes.some((x) => x.num === now) })
      u.pick = Math.max(0, pcScenes(d).indexOf(now ?? -1))
      d.ui.sub = 'pcset'
      return true
    }
    case 'pc-type': u.scene = a === 'SCENE'; return true
    case 'pc-list': if (u.direct !== (a === 'DIRECT')) { u.direct = !u.direct; u.pick = 0 } return true
    case 'pc-pick': u.pick = Number(a); return true
    case 'pc-ok': {
      const num = u.scene ? pcScenes(d)[u.pick] : undefined
      if (num === undefined) delete d.setup.pc[pcKey(d)]
      else d.setup.pc[pcKey(d)] = num
      d.ui.sub = ''
      return true
    }
    case 'pc-clear': if (a) d.setup.pc = {}; else if (Object.keys(d.setup.pc).length) d.ui.over = 'CONFIRMATION|Clear all assignments?|pc-clear~ok'; return true
    case 'cc-row': u.cc = Number(a); return true
    case 'cc-clear': if (a) d.setup.cc.fill(''); else if (d.setup.cc.some(Boolean)) d.ui.over = 'CONFIRMATION|Clear all assignments?|cc-clear~ok'; return true
    case 'fs-port': u.port = Number(a); return true
    case 'fs-mode': if ((START_MODES as readonly string[]).includes(a)) { d.setup.fstart.mode[u.port] = a; d.ui.gpo[u.port] = 0 } return true
    case 'fs-sel': u.bySel = !u.bySel; return true
  }
  return false
}
export const flipStart = (d: D, id: string, port: number): void => { const on = d.setup.fstart.on[port]; if (on[id]) delete on[id]; else on[id] = true }
/** [SEL] of a strip while the page has SET BY SEL on. */
export function startBySel(d: D, id: string): boolean {
  if (d.ui.popup !== 'setup/fstart' || d.ui.sub || !d.ui.midi.bySel) return false
  flipStart(d, id, d.ui.midi.port)
  return true
}

export function midiParam(s: S, name: string): Param | undefined {
  const d = s as D
  const u = d.ui.midi
  switch (name) {
    case 'row': return count(u.row, (v) => { u.row = v }, 15)
    case 'no': return count(u.no, (v) => { u.no = v }, 127)
    case 'cc': return count(u.cc, (v) => { u.cc = v }, CC_LAST)
    case 'type': return count(u.scene ? 1 : 0, (v) => { u.scene = v > 0 }, 1)
    // one item only, for later versions (OM p.377)
    case 'dest': return undefined
    case 'pick': return u.scene && pcScenes(s).length ? count(u.pick, (v) => { u.pick = v }, pcScenes(s).length - 1) : undefined
    case 'up': case 'down': return thresholdParam(s, name)
  }
}
/** The knobs over the encoders, from the places in the pictures. */
export function midiKnobs(s: S, page: string): Record<number, string[]> | null {
  if (s.ui.sub === 'pcset') return { 2: ['md-type'], 5: ['md-pick'] }
  if (s.ui.sub.startsWith('udk|cc|')) return { 2: ['udkcol-0'], 4: ['udkcol-1'], 7: ['udkcol-2'], 10: ['udkcol-3'] }
  if (s.ui.sub) return null
  return page === 'pc' ? { 3: ['md-row'], 4: ['md-no'] } : page === 'cc' ? { 4: ['md-cc'] } : page === 'fstart' ? { 8: ['md-up'], 9: ['md-down'] } : null
}
