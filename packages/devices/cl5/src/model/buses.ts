// MIX and MATRIX bus setup (BUS SETUP window, RM p223) and send destinations.
// Send destinations are numbered like input channel sends: 0-23 MIX 1-24, 24-31 MATRIX 1-8.

import type { ConsoleState, SendState } from './console'
import { channelKind, isInput, MATRIX_COUNT, MIX_COUNT } from './ids'

/** MIX bus type and pre-fader send point, set per odd/even pair (RM p223). */
export type MixBusType = 'VARI_PRE_EQ' | 'VARI_PRE_FADER' | 'FIXED'
/** MATRIX buses are always VARI; only the pre-fader send point is chosen (RM p37, p223). */
export type MatrixSendPoint = 'VARI_PRE_EQ' | 'VARI_PRE_FADER'

export interface BusPair<T> {
  /** STEREO (pair linked) or MONOx2. */
  stereo: boolean
  type: T
  /** Pan of input sends to the pair follows the STEREO bus pan (shown for STEREO + VARI). */
  panLink: boolean
}

export type SurroundCh = 'L' | 'R' | 'C' | 'LFE' | 'Ls' | 'Rs'
export const SURROUND_CHS: SurroundCh[] = ['L', 'R', 'C', 'LFE', 'Ls', 'Rs']

export interface BusSetup {
  mix: BusPair<MixBusType>[]
  matrix: BusPair<MatrixSendPoint>[]
  /** SURROUND SETUP (RM p187): 5.1 Surround mode and the channel of MIX1-6; missing in older data = Stereo mode. */
  surround?: { on: boolean; assign: SurroundCh[] }
}

/** Default MIX1-6 surround channels: L, R, C, LFE, Ls, Rs (RM p187 screenshot). */
export function surroundOf(b: BusSetup): { on: boolean; assign: SurroundCh[] } {
  return b.surround ?? { on: false, assign: [...SURROUND_CHS] }
}

/**
 * APPLY of SURROUND SETUP (RM p187 NOTE): Stereo → Surround turns MIX1/2, 3/4, 5/6 into MONOx2 and
 * the STEREO and MONO(C) inserts off; Surround → Stereo leaves them MONOx2.
 */
export function applySurround(c: { buses: BusSetup; channels: Record<string, { insertOn: boolean }> }, on: boolean, assign: SurroundCh[]): void {
  const was = surroundOf(c.buses).on
  c.buses.surround = { on, assign: [...assign] }
  if (on && !was) {
    for (let i = 0; i < 3; i++) c.buses.mix[i].stereo = false
    for (const id of ['STL', 'STR', 'MONO']) if (c.channels[id]) c.channels[id].insertOn = false
  }
}

export const SEND_DEST_COUNT = MIX_COUNT + MATRIX_COUNT

/** Factory bus setup: every pair MONOx2, VARI [PRE FADER] (RM p223 screenshots). TODO(verify) PAN LINK. */
export function createFactoryBusSetup(): BusSetup {
  return {
    mix: Array.from({ length: MIX_COUNT / 2 }, () => ({ stereo: false, type: 'VARI_PRE_FADER' as const, panLink: false })),
    matrix: Array.from({ length: MATRIX_COUNT / 2 }, () => ({ stereo: false, type: 'VARI_PRE_FADER' as const, panLink: false })),
  }
}

export function isMatrixDest(dest: number): boolean {
  return dest >= MIX_COUNT
}

/** Channel id of a send destination: "MIX3", "MTRX2". */
export function sendDestId(dest: number): string {
  return isMatrixDest(dest) ? `MTRX${dest - MIX_COUNT + 1}` : `MIX${dest + 1}`
}

export function destPair(b: BusSetup, dest: number): BusPair<MixBusType | MatrixSendPoint> {
  return isMatrixDest(dest) ? b.matrix[Math.floor((dest - MIX_COUNT) / 2)] : b.mix[Math.floor(dest / 2)]
}

export function isStereoDest(b: BusSetup, dest: number): boolean {
  return destPair(b, dest).stereo
}

/** FIXED MIX buses: send level is fixed, no PRE/POST and no pan (RM p37, p39). */
export function isFixedDest(b: BusSetup, dest: number): boolean {
  return destPair(b, dest).type === 'FIXED'
}

/**
 * Index into a channel's `sends` for a destination, or undefined when the channel has no
 * such send: inputs send to MIX and MATRIX, MIX/STEREO/MONO only to MATRIX, MATRIX to none.
 */
export function sendSlot(channelId: string, dest: number): number | undefined {
  if (isInput(channelId)) return dest
  if (channelKind(channelId) === 'matrix') return undefined
  return isMatrixDest(dest) ? dest - MIX_COUNT : undefined
}

/** ALL PRE / ALL POST: send point of every send-source channel to one destination (RM p38). */
export function setAllSendPoint(c: ConsoleState, dest: number, pre: boolean): void {
  for (const id of Object.keys(c.channels)) {
    const slot = sendSlot(id, dest)
    if (slot !== undefined) c.channels[id].sends[slot].pre = pre
  }
}

/** ← / → in the send window: previous or next destination, MIX 1 … MIX 24, MATRIX 1 … MATRIX 8. TODO(verify) wrap-around. */
export function stepDest(dest: number, delta: number): number {
  return (dest + delta + SEND_DEST_COUNT) % SEND_DEST_COUNT
}

// ---------------------------------------------------------------------------
// BUS SETUP window edits (RM p223) and how a bus pair shows on send knobs (RM p37-38)
// ---------------------------------------------------------------------------

/** Destinations whose sends move together: both buses of a STEREO pair. */
export function linkedDests(b: BusSetup, dest: number): number[] {
  if (!isStereoDest(b, dest)) return [dest]
  const first = dest - (dest % 2)
  return [first, first + 1]
}

/**
 * Role of a send knob: 'fixed' (gray circle, FIXED MIX bus), 'pan' (left knob of a STEREO
 * pair works as TO MIX PAN, RM p38) or 'level'.
 */
export function sendRole(b: BusSetup, dest: number): 'fixed' | 'pan' | 'level' {
  if (isFixedDest(b, dest)) return 'fixed'
  if (isStereoDest(b, dest) && dest % 2 === 0) return 'pan'
  return 'level'
}

/**
 * SIGNAL TYPE: STEREO links the pair's main parameters (RM p223). When a pair becomes
 * STEREO, every channel's send to the even bus takes the odd bus's settings so the pair
 * starts in step. TODO(verify) what the CL5 copies.
 */
export function setPairStereo(c: ConsoleState, dest: number, stereo: boolean): void {
  const p = destPair(c.buses, dest)
  p.stereo = stereo
  if (!stereo) return
  const first = dest - (dest % 2)
  for (const id of Object.keys(c.channels)) {
    const a = sendSlot(id, first)
    const z = sendSlot(id, first + 1)
    if (a === undefined || z === undefined) continue
    const [src, dst] = [c.channels[id].sends[a], c.channels[id].sends[z]]
    dst.level = src.level
    dst.on = src.on
    dst.pre = src.pre
    dst.pan = src.pan
  }
}

/** Bus type / pre-fader send point buttons (RM p223). MATRIX pairs cannot be FIXED. */
export function setPairType(b: BusSetup, dest: number, type: MixBusType): void {
  const p = destPair(b, dest)
  if (isMatrixDest(dest) && type === 'FIXED') return
  p.type = type
}

/**
 * PAN LINK (RM p223): "the pan setting of signals sent from input channels to the corresponding
 * two buses will link with the STEREO bus pan setting". The send pan of such a pair is the
 * channel's TO STEREO pan (signalPath.ts already sends with it).
 */
export function isPanLinked(b: BusSetup, dest: number): boolean {
  const p = destPair(b, dest)
  return isStereoDest(b, dest) && p.panLink
}

/** The pan of a channel's send to `dest` as the knobs show it: the TO STEREO pan under PAN LINK. */
export function sendPan(c: ConsoleState, id: string, dest: number): number {
  const ch = c.channels[id]
  const slot = sendSlot(id, dest)
  if (isInput(id) && isPanLinked(c.buses, dest)) return ch.pan
  return slot === undefined ? 0 : ch.sends[slot].pan
}

export function togglePanLink(b: BusSetup, dest: number): void {
  const p = destPair(b, dest)
  p.panLink = !p.panLink
}

/** Destination of a channel's send slot (inverse of sendSlot). */
export function destOfSlot(channelId: string, slot: number): number | undefined {
  if (isInput(channelId)) return slot
  if (channelKind(channelId) === 'matrix') return undefined
  return MIX_COUNT + slot
}

/** Apply an edit to a channel's send to a destination, and to the other bus of a STEREO pair. */
export function editLinkedSends(c: ConsoleState, id: string, dest: number, fn: (s: SendState) => void): void {
  for (const d of linkedDests(c.buses, dest)) {
    const slot = sendSlot(id, d)
    if (slot !== undefined) fn(c.channels[id].sends[slot])
  }
}

/** Parameter a send knob turns: its level, the pair's pan for the left knob of a STEREO pair, nothing when FIXED. */
export function sendKnobKey(b: BusSetup, id: string, dest: number): `send:${number}` | `sendpan:${number}` | null {
  const slot = sendSlot(id, dest)
  if (slot === undefined) return null
  const role = sendRole(b, dest)
  return role === 'fixed' ? null : role === 'pan' ? `sendpan:${slot}` : `send:${slot}`
}
