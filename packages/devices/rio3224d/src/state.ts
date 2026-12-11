// What the Rio3224-D (first generation) remembers, saved with the project. It has no display: the
// console sets its head amps (gain, +48V, HPF on/off), the unit itself has only switches: POWER,
// +48V MASTER, UNIT ID (rotary) and eight DIP switches, whose printed legends name SECONDARY PORT
// (DAISY CHAIN / REDUNDANT), REMOTE (NATIVE / AD8HR) and START UP MODE (REFRESH / RESUME).
// TODO(verify): which DIP switch sets what (Rio3224-D owner's manual); nothing here acts on them yet.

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

export function createRio3224DState(): Rio3224DState {
  return {
    version: 1,
    power: true,
    master48v: true,
    unitId: 1,
    dip: Array(8).fill(false),
    ha: Array.from({ length: INPUTS }, defaultHa),
  }
}

const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d)
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** Reads a saved state. Unknown or broken fields fall back to the factory value. */
export function parseRio3224DState(data: unknown): Rio3224DState {
  const f = createRio3224DState()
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
