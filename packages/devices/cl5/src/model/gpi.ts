// MIDI/GPI screen, GPI and FADER START pages (RM p237-242): five GPI IN and five GPI OUT ports.
// Nothing is connected to the GPI connector (decision 22): settings are kept, TEST only lights
// the status indicator.

import { dbToStep, type FaderStep } from './fader'
import { NO_ASSIGN, type Assignment } from './userSetup'
import type { FnDef } from './userSetupData'

export const GPI_PORTS = 5

export interface GpiIn {
  fn: Assignment
  latch: boolean
  /** POLARITY MODE: false = low active (RM p238 2). */
  highActive: boolean
}

export interface GpiOut {
  fn: Assignment
  highActive: boolean
  test: boolean
}

export type FaderStartMode = 'NO ASSIGN' | 'FADER START' | 'FADER STOP' | 'FADER TALLY'
export const FADER_START_MODES: FaderStartMode[] = ['NO ASSIGN', 'FADER START', 'FADER STOP', 'FADER TALLY']

export interface GpiSetup {
  in: GpiIn[]
  out: GpiOut[]
  /** FADER START per GPI OUT port: the channel unit ("" = none) and mode (RM p241). */
  faderStart: { unit: string; mode: FaderStartMode }[]
  /** THRESHOLD, common to all ports (RM p241 4). */
  upstroke: FaderStep
  downstroke: FaderStep
}

/**
 * Factory: as on the RM p238-241 screenshots (unassigned, LATCH, low active, NO ASSIGN,
 * UPSTROKE −60.00, DOWNSTROKE −∞). TODO(verify) LATCH and the polarity
 */
export function createGpi(): GpiSetup {
  return {
    in: Array.from({ length: GPI_PORTS }, () => ({ fn: { ...NO_ASSIGN }, latch: true, highActive: false })),
    out: Array.from({ length: GPI_PORTS }, () => ({ fn: { ...NO_ASSIGN }, highActive: false, test: false })),
    faderStart: Array.from({ length: GPI_PORTS }, () => ({ unit: '', mode: 'NO ASSIGN' as const })),
    upstroke: dbToStep(-60),
    downstroke: 0,
  }
}

/** Functions of the GPI OUT SETUP window (RM p240 table). */
export const GPI_OUT_FUNCTIONS: FnDef[] = [
  { name: 'NO ASSIGN', p1: [{ name: '-' }] },
  { name: 'CUE ACTIVE', p1: ['CUE ON', 'DCA ONLY', 'INPUT ONLY', 'OUTPUT ONLY'].map((name) => ({ name })) },
  { name: 'DANTE', p1: [{ name: 'REDUNDANCY IND.', p2: ['PRIMARY', 'SECONDARY'] }] },
  { name: 'GPI IN ACTIVE IND.', p1: [{ name: 'SPECIFIC PORT', p2: Array.from({ length: GPI_PORTS }, (_, i) => `PORT ${i + 1}`) }] },
  { name: 'POWER ON', p1: [{ name: '-' }] },
  { name: 'USER DEF. KEY ACTIVE IND.', p1: [{ name: 'SPECIFIC NUMBER', p2: Array.from({ length: 16 }, (_, i) => `USER DEFINED KEY ${i + 1}`) }] },
]

/**
 * Status indicator H/L. A GPI IN port with nothing connected reads high (RM p238 screenshot).
 * A GPI OUT port is grounded (L) when active with low-active polarity, open (H) otherwise (RM p239 2).
 */
export function outLevel(o: GpiOut, active: boolean): 'H' | 'L' {
  return active === o.highActive ? 'H' : 'L'
}

/** Threshold knobs: −∞ to +10.0 dB (RM p241 4), one fader step per detent. */
export function turnThreshold(step: FaderStep, detents: number, max: FaderStep): FaderStep {
  return Math.max(0, Math.min(max, step + detents))
}
