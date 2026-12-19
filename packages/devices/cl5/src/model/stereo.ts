// Sending input channels to the STEREO (L/R) and MONO (C) buses: ST/MONO and LCR modes (RM p33-36).

import type { ChannelState } from './console'
import { PAN_LIMIT } from './fader'
import { channelKind, isInput } from './ids'

export interface BusGains {
  l: number
  r: number
  /** MONO bus */
  c: number
}

/** cos(π/2) is 6e-17, not 0: a hard pan must leave the far side silent (−∞), as on the console. */
const exact = (g: number) => (Math.abs(g) < 1e-12 ? 0 : g)

/** L/R pan, constant power (-3 dB at center). TODO(verify) the CL pan law. */
function pan2(p: number): [number, number] {
  const a = ((p + 1) / 2) * (Math.PI / 2)
  return [exact(Math.cos(a)), exact(Math.sin(a))]
}

/** L-C-R pan used at CSR 100 %: center feeds only C (RM p36 graphs). */
function pan3(p: number): [number, number, number] {
  const a = Math.abs(p) * (Math.PI / 2)
  return p < 0 ? [exact(Math.sin(a)), exact(Math.cos(a)), 0] : [0, exact(Math.cos(a)), exact(Math.sin(a))]
}

/**
 * Linear gains from a mono input channel to STEREO L, STEREO R and MONO.
 * ST/MONO: ST and MONO switch independently, pan affects only the STEREO bus (RM p33).
 * LCR: one switch; CSR blends a normal L/R pan (0 %) into an L-C-R pan (100 %) (RM p36).
 */
export function monoBusGains(ch: ChannelState): BusGains {
  const p = ch.pan / PAN_LIMIT
  if (!ch.lcr) {
    const [l, r] = ch.toStereo ? pan2(p) : [0, 0]
    return { l, r, c: ch.toMono ? 1 : 0 }
  }
  if (!ch.lcrOn) return { l: 0, r: 0, c: 0 }
  const k = ch.csr / 100
  const [l2, r2] = pan2(p)
  const [l3, c3, r3] = pan3(p)
  return { l: (1 - k) * l2 + k * l3, r: (1 - k) * r2 + k * r3, c: k * c3 }
}

/**
 * Channels the SELECTED CHANNEL section's TO ST PAN/BALANCE knob turns for the selected channel:
 * an ST IN in PAN mode pans its L or R on its own (RM p33: "adjust the pan position of signals
 * sent to the STEREO bus L/R individually"); in BALANCE mode (and for others) the pair together.
 */
export function panTargets(channels: Record<string, ChannelState>, selected: string, partner: string | undefined): string[] {
  if (!partner) return [selected]
  return channelKind(selected) === 'stin' && channels[selected].panMode === 'pan' ? [selected] : [selected, partner]
}

/**
 * Linear gains from one side of an input channel to STEREO L, STEREO R and MONO.
 * Mono channels and ST IN in PAN mode pan each side on its own (RM p33). In BALANCE mode the
 * L side of an ST IN feeds only STEREO L and the R side only STEREO R, with the pan curves of
 * the RM p36 graphs (CSR 0 %: a conventional balance; CSR 100 %: L-C-R, MONO peaks at center).
 */
export function inputBusGains(ch: ChannelState, id: string): BusGains {
  return toStereoGains(ch, channelKind(id) === 'stin' ? (id.endsWith('L') ? 'L' : 'R') : null)
}

/**
 * TO STEREO/MONO gains of a channel that is one side of a stereo signal (ST IN L/R, a STEREO MIX
 * pair: OM p63 "PAN MODE") or of a mono one (side null). BALANCE keeps each side on its own bus.
 */
export function toStereoGains(ch: ChannelState, side: 'L' | 'R' | null): BusGains {
  const g = monoBusGains(ch)
  if (!side || ch.panMode === 'pan') return g
  return side === 'L' ? { l: g.l, r: 0, c: g.c } : { l: 0, r: g.r, c: g.c }
}

/**
 * Pan of a send to a STEREO bus pair (TO MIX/TO MATRIX PAN, OM p63): gains to the odd (L) and
 * even (R) bus. A stereo source side in BALANCE mode stays on its own bus, like TO ST (RM p36).
 */
export function pairPan(pan: number, side: 'L' | 'R' | null, panMode: 'pan' | 'balance'): [number, number] {
  const [l, r] = pan2(pan / PAN_LIMIT)
  if (!side || panMode === 'pan') return [l, r]
  return side === 'L' ? [l, 0] : [0, r]
}

/**
 * BAL of the STEREO channel (OM p63 block diagram: LEVEL → BAL → ON): gain of one side.
 * TODO(verify): the manuals show no curve for the STEREO BAL; this uses the ST IN BALANCE
 * curve of RM p36 (the same as the pan law).
 */
export function balanceGain(bal: number, side: 'L' | 'R'): number {
  const [l, r] = pan2(bal / PAN_LIMIT)
  return side === 'L' ? l : r
}

/**
 * BAL of a stereo MIX or MATRIX pair on its output (OM p63 MIX and MATRIX blocks: LEVEL → BAL → ON):
 * 0 dB at the centre, the far side goes down to -∞ (the pan law relative to its centre value).
 * TODO(verify) the curve.
 */
export function pairBalanceGain(bal: number, side: 'L' | 'R'): number {
  const [l, r] = pan2(bal / PAN_LIMIT)
  const [l0, r0] = pan2(0)
  return Math.min(1, side === 'L' ? l / l0 : r / r0)
}

/** MODE button ST/MONO ↔ LCR, on every input channel including ST IN (RM p34, p39 screenshot). */
export function pressLcrMode(ch: ChannelState, id: string): void {
  if (isInput(id)) ch.lcr = !ch.lcr
}

/** Second MODE button of ST IN channels: PAN ↔ BALANCE (RM p34, p39 screenshot). */
export function pressPanMode(ch: ChannelState, id: string): void {
  if (channelKind(id) === 'stin') ch.panMode = ch.panMode === 'pan' ? 'balance' : 'pan'
}

export const CSR_MAX = 100
