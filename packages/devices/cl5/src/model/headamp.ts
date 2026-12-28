// Head amps belong to input ports, not to channels: a Rio3224-D input or an
// OMNI IN jack (RM p29-31). A channel reaches a head amp through its input patch.

import type { ConsoleState } from './console'
import type { DanteSource } from './dante'

export const HA_GAIN_MIN = -6 // OM p11
export const HA_GAIN_MAX = 66 // OM p11
export const HA_DEFAULT_GAIN = -6 // RM p31
export const DIGITAL_GAIN_MIN = -96
export const DIGITAL_GAIN_MAX = 24

/** The head amp's PAD goes in or out as the gain passes between +17 and +18 dB (RM p29 NOTE). The little click heard
 * then is not in the RM (its noise NOTE is about phantom power with unbalanced sources): TODO(verify). */
export const PAD_MAX = 17
export const padSwitches = (from: number, to: number): boolean => from <= PAD_MAX !== to <= PAD_MAX

export interface HeadAmp {
  gain: number
  phantom: boolean
  /** HPF of the I/O device head amp (RM p8). */
  hpf: boolean
}

export function createHeadAmps(n: number): HeadAmp[] {
  return Array.from({ length: n }, () => ({ gain: HA_DEFAULT_GAIN, phantom: false, hpf: false })) // RM p31 defaults
}

/**
 * I/O device input an input channel hears: channel → DANTE port (input patch, RM p18)
 * → device channel (DANTE INPUT PATCH, RM p155). Undefined for other ports or broken links.
 */
export function danteSourceOf(c: ConsoleState, channelId: string): DanteSource | undefined {
  const m = /^DANTE(\d+)$/.exec(c.patch.input[channelId] ?? '')
  if (!m) return undefined
  return c.dante.inputPatch[Number(m[1]) - 1] ?? undefined
}

/** Head amp feeding an input channel, or undefined when its port has none. */
export function headAmpOf(c: ConsoleState, channelId: string): HeadAmp | undefined {
  return headAmpOfPort(c, c.patch.input[channelId] ?? null)
}

/** Head amp of an input port: an OMNI IN jack, or the I/O device input behind a DANTE port. */
export function headAmpOfPort(c: ConsoleState, port: string | null): HeadAmp | undefined {
  const m = /^OMNI(\d+)$/.exec(port ?? '')
  if (m) return c.omniHa[Number(m[1]) - 1]
  const d = /^DANTE(\d+)$/.exec(port ?? '')
  const src = d ? c.dante.inputPatch[Number(d[1]) - 1] : null
  return src ? c.dante.ha[src.device]?.[src.ch - 1] : undefined
}
