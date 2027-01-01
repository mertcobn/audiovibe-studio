// What the DANTE SETUP window's SECONDARY PORT, BIT and LATENCY do to the sound (RM p226-230).
//
// LATENCY: every trip over the network takes the set time: a Rio input to the console (the mixer's Dante
//   inputs) and a console output to a Rio jack (delays.ts). The console's own jacks (OMNI, PHONES) have
//   only the first trip.
// Too short a latency loses packets. The window's table says what each value carries: a daisy chain of
//   three, five, ten or twenty devices, or any star the project can have (one switch: 0.25 ms is enough).
//   TODO(verify) how the losses sound (glitchDsp.ts LatePackets).
// BIT: the word length on the network. 24 bit rounds to 24 bits, 32 bit passes the mixer's own words.
// SECONDARY PORT, CONSOLE ID: APPLY restarts the network module, no Dante audio for about 30 seconds (the
//   window's own text). The site has no network cables: they count as plugged for the mode chosen.

import type { DanteSetupState } from './danteSetup'

export interface DanteAudio {
  /** ms */
  latency: number
  bit: 24 | 32
  /** The network module restarts: no audio over Dante. */
  down: boolean
  /** Packets come later than the latency: the sound has gaps. */
  late: boolean
}

/** APPLY on DANTE SETUP: "audio will mute for about 30 seconds". */
export const REBOOT_MS = 30_000

/** The longest daisy chain without switches each latency carries (the window's table, RM p226). */
export function daisyChainMax(latency: number): number {
  if (latency >= 5) return Infinity
  return latency >= 2 ? 20 : latency >= 1 ? 10 : latency >= 0.5 ? 5 : 3
}

/** `devices`: devices on the network, this console included. */
export function danteAudio(s: DanteSetupState, devices: number, down: boolean): DanteAudio {
  return { latency: s.latency, bit: s.bit, down, late: s.secondary === 'DAISY CHAIN' && devices > daisyChainMax(s.latency) }
}
