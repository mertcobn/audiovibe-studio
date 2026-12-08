// Surround pan of the input channels in Surround mode (RM p44-46): L/R and F/R position
// (L63-R63, R63-F63, RM p299), DIV, LFE level and the assign buttons of the six surround buses.

import { FADER_TOP_STEP, clamp, type FaderStep } from './fader'
import { PAN_LIMIT } from './fader'
import type { SurroundCh } from './buses'

export interface SurroundPan {
  /** Left (-63) to right (+63). */
  lr: number
  /** Rear (-63) to front (+63). */
  fr: number
  /** DIV 0-100: how the centre signal is shared by L, R and C (RM p45 4). */
  div: number
  lfe: FaderStep
  /** Assign button of each surround channel (RM p44 3). */
  on: Record<SurroundCh, boolean>
}

/** Initial values: centre, DIV 0 and LFE −∞ (RM p44, p46 screenshots). TODO(verify) */
export function createSurroundPan(): SurroundPan {
  return { lr: 0, fr: 0, div: 0, lfe: 0, on: { L: true, R: true, C: true, LFE: true, Ls: true, Rs: true } }
}

export function surroundPanOf(ch: { surround?: SurroundPan }): SurroundPan {
  return ch.surround ?? createSurroundPan()
}

export type SurroundParam = 'lr' | 'fr' | 'div' | 'lfe'

/** The SELECTED CHANNEL SEND knob of MIX1, 3, 5, 6 turns L/R, F/R, DIV, LFE (RM p44-45). */
export const SURROUND_SEND_KNOBS: Record<number, SurroundParam> = { 0: 'lr', 2: 'fr', 4: 'div', 5: 'lfe' }

/** LFE: one fader step per detent, coarse like a send. TODO(verify) */
const LFE_COARSE = 8

export function turnSurround(p: SurroundPan, k: SurroundParam, detents: number, fine: boolean): void {
  if (k === 'lr' || k === 'fr') p[k] = clamp(p[k] + detents, -PAN_LIMIT, PAN_LIMIT)
  else if (k === 'div') p.div = clamp(p.div + detents, 0, 100)
  else p.lfe = clamp(p.lfe + detents * (fine ? 1 : LFE_COARSE), 0, FADER_TOP_STEP)
}

/** "L63", "C", "R12" (RM p45 screenshots). */
export function lrText(v: number): string {
  return v === 0 ? 'C' : v < 0 ? `L${-v}` : `R${v}`
}

/** "F63", "C", "R20". */
export function frText(v: number): string {
  return v === 0 ? 'C' : v > 0 ? `F${v}` : `R${-v}`
}

/** Hard pan (fully left or right): red ball; otherwise orange (RM p45 6). */
export function hardPan(p: SurroundPan): boolean {
  return Math.abs(p.lr) === PAN_LIMIT
}

/**
 * SURROUND PAN key PANNING positions (RM p202 "set hard panning"): L/R and F/R of each.
 * TODO(verify): the exact positions (corners and sides at ±63). PANNING TOGGLE has no description.
 */
export const HARD_PANNING: Record<string, [number, number]> = {
  L: [-PAN_LIMIT, PAN_LIMIT],
  R: [PAN_LIMIT, PAN_LIMIT],
  'Front Center': [0, PAN_LIMIT],
  Ls: [-PAN_LIMIT, -PAN_LIMIT],
  Rs: [PAN_LIMIT, -PAN_LIMIT],
  Back: [0, -PAN_LIMIT],
  'Side L': [-PAN_LIMIT, 0],
  'Side R': [PAN_LIMIT, 0],
  Center: [0, 0],
}

/** SURROUND PAN key (RM p202): "L ON" … toggles a bus assign, "PANNING x" sets a hard pan. */
export function pressSurroundPanKey(p: SurroundPan, p1: string): void {
  const on = /^(L|R|C|LFE|Ls|Rs) ON$/.exec(p1)
  if (on) {
    const ch = on[1] as SurroundCh
    p.on[ch] = !p.on[ch]
    return
  }
  const pos = HARD_PANNING[p1.replace(/^PANNING /, '')]
  if (pos) [p.lr, p.fr] = pos
}
