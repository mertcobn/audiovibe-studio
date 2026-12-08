// SENDS ON FADER mode (OM p30, RM p39-40): the channel strip faders and [ON] keys control the
// sends to one MIX/MATRIX bus, while the Centralogic section shows that bus group's masters.

import { isMatrixDest, isStereoDest, sendDestId, sendSlot, type BusSetup } from './buses'
import { stripChannels, type StripTarget } from './banks'
import { MIX_COUNT } from './ids'
import type { SurfaceState } from './surface'

export interface SofState {
  active: boolean
  /** ON FADER switch: 0 = MIX1-16, 1 = MIX17-24/MATRIX (OM p30). */
  bank: 0 | 1
  /** Send destination: 0-23 MIX 1-24, 24-31 MATRIX 1-8 (buses.ts numbering). */
  dest: number
}

/** MIX 1 is the first destination before any is chosen. TODO(verify) power-on destination. */
export function createSof(): SofState {
  return { active: false, bank: 0, dest: 0 }
}

/** Destinations behind the ON FADER switch position. */
export function sofBankDests(bank: 0 | 1): number[] {
  return Array.from({ length: 16 }, (_, i) => bank * 16 + i)
}

export function bankOfDest(dest: number): 0 | 1 {
  return dest < 16 ? 0 : 1
}

/** OUTPUT-mode Centralogic bank key of a destination's group: MIX 1-8, 9-16, 17-24, MATRIX (RM p209). */
export function centralogicKeyOfDest(dest: number): number {
  return isMatrixDest(dest) ? 5 : 2 + Math.floor(dest / 8)
}

function assignGroup(s: SurfaceState, dest: number): void {
  s.centralogic.mode = 'output'
  s.centralogic.faderBank = { mode: 'output', key: centralogicKeyOfDest(dest) }
}

/** SENDS ON FADER button: the most recently selected bus group goes to the Centralogic section (RM p39). */
export function enterSof(s: SurfaceState): void {
  s.sof.active = true
  assignGroup(s, s.sof.dest)
}

/** Close button: back to normal mode (OM p30). */
export function exitSof(s: SurfaceState): void {
  s.sof.active = false
}

export function toggleSofBank(s: SurfaceState): void {
  s.sof.bank = s.sof.bank === 0 ? 1 : 0
}

/**
 * MIX/MATRIX bus select button or a [SEL] key on a MIX/MATRIX strip. Returns true when the
 * pressed bus was already selected: the caller then turns its cue on (RM p39 NOTE).
 * Selecting a bus with [SEL] also moves the ON FADER switch (OM p30 NOTE).
 */
export function selectSofDest(s: SurfaceState, dest: number): boolean {
  if (s.sof.dest === dest) return true
  s.sof.dest = dest
  s.sof.bank = bankOfDest(dest)
  assignGroup(s, dest)
  return false
}

/** Send destination of a MIX/MATRIX channel id, or undefined. */
export function destOfChannel(id: string): number | undefined {
  let m = /^MIX(\d+)$/.exec(id)
  if (m) return Number(m[1]) - 1
  m = /^MTRX(\d+)$/.exec(id)
  return m ? MIX_COUNT + Number(m[1]) - 1 : undefined
}

/** In SENDS ON FADER mode: the send slot a strip's fader and [ON] key control, or undefined for a normal strip. */
export function sofSlot(sof: SofState, target: StripTarget): number | undefined {
  if (!sof.active) return undefined
  const id = stripChannels(target)[0]
  return id === undefined ? undefined : sendSlot(id, sof.dest)
}

/** Bus select buttons: two buses paired in stereo share one button (OM p30). */
export function sofButtons(b: BusSetup, bank: 0 | 1): { dests: number[]; id: string }[] {
  const out: { dests: number[]; id: string }[] = []
  for (const d of sofBankDests(bank)) {
    if (isStereoDest(b, d)) {
      if (d % 2 === 0) out.push({ dests: [d, d + 1], id: sendDestId(d) })
    } else out.push({ dests: [d], id: sendDestId(d) })
  }
  return out
}
