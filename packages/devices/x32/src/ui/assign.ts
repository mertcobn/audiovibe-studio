// ASSIGN (UM p16): four knobs and eight buttons in three sets, A, B, C. The X32 lets the user assign
// them; here each set has a fixed assignment (TODO(verify) against the console's factory sets):
// A: FX 1-4 main parameter, FX RTN 1-4 mute, DCA 1-4 mute. B: Bus 1-4 level, Bus 1-8 mute.
// C: Matrix 1-4 level, mute groups 1-6, main mute, talk A.

import type { Draft } from 'immer'
import { formatParam, FX_DEFS } from '../model/fx'
import { FADER_MAX, OFF_DB, type X32State } from '../model/state'

export interface AssignKnob {
  name: string
  text: string
  value: number
  min: number
  max: number
  step: number
  set: (d: Draft<X32State>, v: number) => void
}

export interface AssignButton {
  name: string
  on: boolean
  press: (d: Draft<X32State>) => void
}

const lvl = (v: number) => (v <= OFF_DB ? '-oo' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`)
const level = (name: string, v: number, set: (d: Draft<X32State>, v: number) => void): AssignKnob => ({ name, text: lvl(v), value: v, min: OFF_DB, max: FADER_MAX, step: 0.5, set })

export function assignSet(s: X32State): { knobs: AssignKnob[]; buttons: AssignButton[] } {
  const set = s.ui.assignSet
  if (set === 1) {
    return {
      knobs: [0, 1, 2, 3].map((i) => level(`Bus${i + 1} lvl`, s.buses[i].fader, (d, v) => void (d.buses[i].fader = v))),
      buttons: Array.from({ length: 8 }, (_, i) => ({ name: `Bus${i + 1} mute`, on: s.buses[i].mute, press: (d: Draft<X32State>) => void (d.buses[i].mute = !d.buses[i].mute) })),
    }
  }
  if (set === 2) {
    return {
      knobs: [0, 1, 2, 3].map((i) => level(`Mtx${i + 1} lvl`, s.matrices[i].fader, (d, v) => void (d.matrices[i].fader = v))),
      buttons: [
        ...Array.from({ length: 6 }, (_, i) => ({ name: `MuteGrp${i + 1}`, on: s.muteGroups[i], press: (d: Draft<X32State>) => void (d.muteGroups[i] = !d.muteGroups[i]) })),
        { name: 'Main mute', on: s.main.mute, press: (d) => void (d.main.mute = !d.main.mute) },
        { name: 'Talk A', on: s.talk.a, press: (d) => void (d.talk.a = !d.talk.a) },
      ],
    }
  }
  return {
    knobs: [0, 1, 2, 3].map((i): AssignKnob => {
      const f = s.fx[i]
      const k = f.type === 'HALL' || f.type === 'PLAT' || f.type === 'ROOM' || f.type === 'AMBI' ? 1 : 0
      const p = FX_DEFS[f.type].params[k]
      return { name: `FX${i + 1} ${p.name.toLowerCase()}`, text: formatParam(p, f.params[k]), value: f.params[k], min: p.min, max: p.max, step: p.step ?? (p.max - p.min) / 200, set: (d, v) => void (d.fx[i].params[k] = v) }
    }),
    buttons: [
      ...[0, 1, 2, 3].map((i) => ({ name: `FX${i + 1} mute`, on: s.strips[40 + 2 * i].mute, press: (d: Draft<X32State>) => {
        const m = !d.strips[40 + 2 * i].mute
        d.strips[40 + 2 * i].mute = m
        d.strips[41 + 2 * i].mute = m
      } })),
      ...[0, 1, 2, 3].map((i) => ({ name: `DCA${i + 1} mute`, on: s.dcas[i].mute, press: (d: Draft<X32State>) => void (d.dcas[i].mute = !d.dcas[i].mute) })),
    ],
  }
}
