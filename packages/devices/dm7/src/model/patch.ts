// Where each DM7 channel takes its signal and where the Rio outputs get theirs (RM PATCH p.159-168,
// I/O DEVICE p.169-200). Mert, 19 Aralık 2026: on a console that works with a Rio the sources come
// from the Rio over Dante by default, like a real show; the rear INPUT jacks are plugged by hand.
//
// TODO(verify) the DM7's factory input patch. Here, like a CL's DANTE INPUT PATCH by UNIT ID: the Rio
// with UNIT ID u fills DANTE (u-1)*32+1 … u*32 and DANTE n plays on CH n. A channel with no Rio input on
// the network plays INPUT n of the rear (CH 1-32), else nothing.

import { N_STRIPS } from '../audio/protocol'

/** Inputs on the back (INPUT 1-32). */
export const LOCAL_INPUTS = 32
/** Dante inputs one Rio3224 fills. */
export const DANTE_PER_UNIT = 32
/** Analog OUTPUT jacks of a Rio3224. */
export const RIO_OUTS = 16

/** The engine's port of CH `ch` (0-based): 'Y<unit>.<n>' for a Rio input, '<device>:IN<n>' for the rear, null for none. */
export function channelPort(deviceId: string, ch: number, units: readonly number[]): string | null {
  const unit = Math.floor(ch / DANTE_PER_UNIT) + 1
  if (units.includes(unit)) return `Y${unit}.${(ch % DANTE_PER_UNIT) + 1}`
  return ch < LOCAL_INPUTS ? `${deviceId}:IN${ch + 1}` : null
}

/** Every channel's port (N_STRIPS). */
export function channelPorts(deviceId: string, units: readonly number[]): (string | null)[] {
  return Array.from({ length: N_STRIPS }, (_, ch) => channelPort(deviceId, ch, units))
}

/**
 * The Rio outputs the DM7 drives over Dante, each with the OMNI OUT it plays like: OUTPUT k of every Rio
 * plays what OMNI OUT k plays (factory MIX k). TODO(verify) the DM7's factory Dante output patch.
 */
export function rioOutJacks(units: readonly number[]): { jack: string; omni: string }[] {
  return units.flatMap((u) => Array.from({ length: RIO_OUTS }, (_, k) => ({ jack: `Y${u}.OUT${k + 1}`, omni: `OUT${k + 1}` })))
}
