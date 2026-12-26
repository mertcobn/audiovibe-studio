// What the Rio3224-D (first generation) remembers, saved with the project. It has no display: the
// console sets its head amps (gain, +48V, HPF on/off), the unit itself has only switches: POWER,
// +48V MASTER, UNIT ID (rotary) and eight DIP switches (Rio3224-D owner's manual, front panel):
//   1    UNIT ID range: the rotary switch covers 0-F, or 10-1F (here lever down = 10-1F)
//   2-3  IP SELECT MODE (AUTO IP / DHCP / STATIC): no effect in the site (no IP network here)
//   4    SECONDARY PORT: DAISY CHAIN (up) or REDUNDANT (down): no effect in the site
//   5-6  REMOTE: NATIVE, AD8HR, or INITIALIZE (both down): settings are reset at the next power-on
//   7-8  START UP MODE: REFRESH or RESUME; the console sends the head amps either way here
// The manual says to change them with the power off; the site applies UNIT ID at once, INITIALIZE at power-on.
// TODO(verify) the lever positions of 1 and of IP SELECT/START UP MODE (only their meaning is in the text).

export const INPUTS = 32
export const GAIN_MIN = -6
export const GAIN_MAX = 66

export interface Rio3224DHa {
  gain: number
  phantom: boolean
  hpf: boolean
}

export interface Rio3224DState {
  version: 1
  power: boolean
  /** [+48V MASTER] slide switch: off, no input gets phantom power whatever the console sets. */
  master48v: boolean
  /** UNIT ID 1-127 (the panel's network id; the rotary switch shows its last hex digit). */
  unitId: number
  /** DIP switches 1-8: false = lever up (factory, as drawn), true = lever down. */
  dip: boolean[]
  ha: Rio3224DHa[]
}

export const defaultHa = (): Rio3224DHa => ({ gain: -6, phantom: false, hpf: false })

/** Factory settings; `inputs`: 32 on the Rio3224-D, fewer on the smaller racks of its generation (packages/devices/riod). */
export function createRio3224DState(inputs = INPUTS): Rio3224DState {
  return {
    version: 1,
    power: true,
    master48v: true,
    unitId: 1,
    dip: Array(8).fill(false),
    ha: Array.from({ length: inputs }, defaultHa),
  }
}

/** DIP 1 down: the rotary switch covers 10-1F. */
export const highRange = (s: Pick<Rio3224DState, 'dip'>) => s.dip[0]
/** DIP 5 and 6 both down: INITIALIZE (REMOTE). */
export const initialize = (s: Pick<Rio3224DState, 'dip'>) => s.dip[4] && s.dip[5]

/** The UNIT ID after DIP 1 moves: the rotary digit stays, the range follows the switch (0 in the low range is 1). */
export function unitWithRange(unitId: number, high: boolean): number {
  const digit = unitId % 16
  return high ? 16 + digit : digit || 1
}

/** Turning the power switch: on with INITIALIZE set, the unit starts from the factory head amps. */
export function switchPower(s: Rio3224DState): Rio3224DState {
  if (s.power) return { ...s, power: false }
  return initialize(s) ? { ...s, power: true, ha: s.ha.map(defaultHa) } : { ...s, power: true }
}

const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d)
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** Reads a saved state. Unknown or broken fields fall back to the factory value. */
export function parseRio3224DState(data: unknown, inputs = INPUTS): Rio3224DState {
  const f = createRio3224DState(inputs)
  const d = rec(data)
  const dip = Array.isArray(d.dip) ? d.dip : []
  const ha = Array.isArray(d.ha) ? d.ha : []
  return {
    version: 1,
    power: bool(d.power, f.power),
    master48v: bool(d.master48v, f.master48v),
    unitId: int(d.unitId, 1, 127, f.unitId),
    dip: f.dip.map((def, i) => bool(dip[i], def)),
    ha: f.ha.map((def, i) => {
      const h = rec(ha[i])
      return { gain: int(h.gain, GAIN_MIN, GAIN_MAX, def.gain), phantom: bool(h.phantom, def.phantom), hpf: bool(h.hpf, def.hpf) }
    }),
  }
}

/** Inputs that get phantom power: the console's +48V, only with +48V MASTER on and the unit on. */
export function phantomOn(s: Rio3224DState): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  if (!s.power || !s.master48v) return out
  s.ha.forEach((h, i) => h.phantom && (out[`IN${i + 1}`] = true))
  return out
}
