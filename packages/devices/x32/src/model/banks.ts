// The X32's fader banks and what each fader strip stands for (UM p14-16): the input bank's four layers
// (CH 1-16, CH 17-32, AUX IN/USB FX RET, BUS MASTER) and the group bank's four (GROUP DCA 1-8,
// BUS 1-8, BUS 9-16, MATRIX 1-6 MAIN C), and the level, mute and solo of any of them by id.

import type { Draft } from 'immer'
import { BUSES, MATRICES, STRIPS, stripId, stripIndex, type Dca, type Master, type ScribbleColor, type X32State } from './state'
import { MAIN_C, MAIN_L, MATRIX0, N_STRIPS } from '../audio/protocol'

/** The 16 ids of an input bank layer. */
export function inputBank(layer: number): string[] {
  if (layer === 3) return Array.from({ length: 16 }, (_, i) => `bus${i + 1}`)
  const first = layer === 0 ? 0 : layer === 1 ? 16 : 32
  return Array.from({ length: 16 }, (_, i) => stripId(first + i))
}

/** The 8 ids of a group bank layer (null: an empty strip). */
export function groupBank(layer: number): (string | null)[] {
  if (layer === 0) return Array.from({ length: 8 }, (_, i) => `dca${i + 1}`)
  if (layer === 3) return [...Array.from({ length: MATRICES }, (_, i) => `mtx${i + 1}`), null, 'mainc']
  const first = layer === 1 ? 0 : 8
  return Array.from({ length: 8 }, (_, i) => `bus${first + i + 1}`)
}

const num = (id: string, prefix: string) => {
  const m = new RegExp(`^${prefix}(\\d+)$`).exec(id)
  return m ? Number(m[1]) - 1 : -1
}

type Channel = { fader: number; mute: boolean; solo?: boolean; name: string; color: ScribbleColor }

/** The thing a fader id stands for (a strip, a bus, a master or a DCA). */
export function channelOf(s: X32State, id: string): Channel | null {
  const k = stripIndex(id)
  if (k >= 0) return s.strips[k]
  const b = num(id, 'bus')
  if (b >= 0 && b < BUSES) return s.buses[b]
  const m = num(id, 'mtx')
  if (m >= 0 && m < MATRICES) return s.matrices[m]
  const d = num(id, 'dca')
  if (d >= 0 && d < 8) return s.dcas[d]
  if (id === 'main') return s.main
  if (id === 'mainc') return s.mainC
  return null
}

export function draftChannel(d: Draft<X32State>, id: string): Draft<Channel> | null {
  const k = stripIndex(id)
  if (k >= 0) return d.strips[k]
  const b = num(id, 'bus')
  if (b >= 0 && b < BUSES) return d.buses[b]
  const m = num(id, 'mtx')
  if (m >= 0 && m < MATRICES) return d.matrices[m] as Draft<Master>
  const dc = num(id, 'dca')
  if (dc >= 0 && dc < 8) return d.dcas[dc] as Draft<Dca>
  if (id === 'main') return d.main
  if (id === 'mainc') return d.mainC
  return null
}

/** The mixer node whose level a strip's meter shows (x32Worklet node order), or -1. */
export function meterNode(id: string): number {
  const k = stripIndex(id)
  if (k >= 0 && k < STRIPS) return k
  const b = num(id, 'bus')
  if (b >= 0 && b < BUSES) return N_STRIPS + b
  const m = num(id, 'mtx')
  if (m >= 0 && m < MATRICES) return MATRIX0 + m
  if (id === 'main') return MAIN_L
  if (id === 'mainc') return MAIN_C
  return -1
}

/** Short number on the scribble strip: "01", "A1", "F1L"… */
export function stripNumber(id: string): string {
  const n = Number(/\d+$/.exec(id)?.[0] ?? 0)
  if (id.startsWith('ch')) return String(n).padStart(2, '0')
  if (id.startsWith('aux')) return n <= 6 ? `A${n}` : `U${n - 6}`
  if (id.startsWith('fx')) return `${Math.ceil(n / 2)}${n % 2 ? 'L' : 'R'}`
  if (id.startsWith('bus')) return `B${String(n).padStart(2, '0')}`
  if (id.startsWith('mtx')) return `M${n}`
  if (id.startsWith('dca')) return `${n}`
  if (id === 'main') return 'LR'
  if (id === 'mainc') return 'M/C'
  return ''
}

/**
 * A bus meter's Pre LED (UM p16 (31), QSG p15): the selected channel feeds bus b before its fader; with
 * a bus, matrix or main selected, the bus's own tap decides.
 */
export function busPreFed(s: X32State, b: number): boolean {
  const bus = s.buses[b]
  if (!bus) return false
  const k = stripIndex(s.ui.selected)
  const tap = k >= 0 ? (s.strips[k].sends[b]?.tap ?? bus.tap) : bus.tap
  return tap !== 'post' && tap !== 'grp'
}

/**
 * SENDS ON FADER (QSG p16): with a bus selected the input faders are the sends to it; with an input
 * selected the bus faders (group bank, BUS 1-8 / 9-16) are its sends. Null: off, or nothing to show.
 */
export function sendsOnFader(s: X32State): { bus: number } | { strip: number } | null {
  if (s.ui.sendsOnFader === -1) return null
  const b = num(s.ui.selected, 'bus')
  if (b >= 0 && b < BUSES) return { bus: b }
  const k = stripIndex(s.ui.selected)
  return k >= 0 ? { strip: k } : null
}
