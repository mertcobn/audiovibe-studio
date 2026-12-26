// What the console sends by MIDI: the Program Change of a recalled scene and the MIDI keys among the USER DEFINED ones.

import type { Draft } from 'immer'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
let out: ((b: number[]) => void) | null = null
/** Who gets what is sent (../midi.ts); returns how to stop. */
export function onMidiSend(cb: (b: number[]) => void): () => void {
  out = cb
  return () => { if (out === cb) out = null }
}
export const sendMidi = (list: number[][]): void => list.forEach((b) => out?.(b))
export const txOf = (s: S) => Number(s.setup.midi.txCh.slice(2)) - 1

/** The lowest program of a scene (OM p.377-378): of the Tx channel, of the lowest bank, or in MULTI of every channel. */
export function programFor(s: S, scene: number): number[][] {
  const m = s.setup.midi
  const tx = txOf(s)
  const all = Object.entries(s.setup.pc).filter(([, v]) => v === scene).map(([k]) => k.split('|').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (m.pcMode === 'MULTI') return all.filter(([row], i) => all[i - 1]?.[0] !== row).map(([row, no]) => [0xc0 | (row - 1), no - 1])
  if (m.bankSel) return all.slice(0, 1).flatMap(([row, no]) => [[0xb0 | tx, 0, 0], [0xb0 | tx, 32, row - 1], [0xc0 | tx, no - 1]])
  return all.filter(([row]) => row === tx + 1).slice(0, 1).map(([, no]) => [0xc0 | tx, no - 1])
}
/** A USER DEFINED key of MIDI: PROGRAM CHANGE, CONTROL CHANGE, NOTE ON. TODO(verify) the value and velocity: 127. */
export function midiKey(s: S, a: string, b: string): void {
  const n = Number(/\((\d+)\)$/.exec(b)?.[1] ?? /\d+$/.exec(b)?.[0])
  const tx = txOf(s)
  sendMidi([a === 'PROGRAM CHANGE' ? [0xc0 | tx, n - 1] : a === 'NOTE ON' ? [0x90 | tx, n, 127] : [0xb0 | tx, n, 127]])
}
