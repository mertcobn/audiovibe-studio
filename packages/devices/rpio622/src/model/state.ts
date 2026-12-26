// What the RPio622 remembers (saved with the project): its two power switches, +48V MASTER, the front menu
// (OM p.8-9) and its head amps, which the PM7 controls over TWINLANe.

import { INPUTS } from '../layout'

export const GAIN_MIN = -6
export const GAIN_MAX = 66
/** 1-16 = M1-M8, S1-S8. A CSD-R7 recognises only M1-M8 (RIVAGE PM7 System Setup Guide p.36). */
export const UNIT_MAX = 16
/** Highest Brightns and Contrast. TODO(verify): the manual gives no range. */
export const LEVEL_MAX = 10

/** Gain and +48V as the PM7 sets them; GC and SILK have nothing on this panel and stay in the PM7's channels. */
export interface RpioHa {
  gain: number
  phantom: boolean
  /** Part of the panel's head amp contract; the RY16-ML-SILK itself has no HPF, so it stays off. */
  hpf: boolean
}

export interface Rpio622State {
  version: 1
  /** On while either power switch is on (two supplies). */
  power: boolean
  powerA: boolean
  powerB: boolean
  master48v: boolean
  unitId: number
  /** Menu: Fan Spd, Brightns, Contrast, FaultOut (OM p.8-9). TODO(verify) factory values and steps. */
  fanHigh: boolean
  brightness: number
  contrast: number
  /** FaultOut: false "Red", true "Y&R". */
  faultYellow: boolean
  ha: RpioHa[]
  /** SRC of the AES/EBU pairs, IN 1/2-15/16, then OUT, as the PM7 sets them. */
  src: boolean[]
}

export function createRpio622State(): Rpio622State {
  return {
    version: 1,
    power: true,
    powerA: true,
    powerB: true,
    master48v: true,
    unitId: 1,
    fanHigh: false,
    brightness: 5,
    contrast: 5,
    faultYellow: false,
    ha: Array.from({ length: INPUTS }, () => ({ gain: GAIN_MIN, phantom: false, hpf: false })),
    src: Array<boolean>(16).fill(false),
  }
}

type Obj = Record<string, unknown>
const obj = (x: unknown): Obj => (x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {})
const bool = (x: unknown, or: boolean) => (typeof x === 'boolean' ? x : or)
const num = (x: unknown, min: number, max: number, or: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : or)

export function parseRpio622State(raw: unknown): Rpio622State {
  const f = createRpio622State()
  const r = obj(raw)
  if (r.version !== 1) return f
  const powerA = bool(r.powerA, f.powerA)
  const powerB = bool(r.powerB, f.powerB)
  const list = Array.isArray(r.ha) ? r.ha : []
  return {
    version: 1,
    power: powerA || powerB,
    powerA,
    powerB,
    master48v: bool(r.master48v, f.master48v),
    unitId: Math.round(num(r.unitId, 1, UNIT_MAX, f.unitId)),
    fanHigh: bool(r.fanHigh, f.fanHigh),
    brightness: num(r.brightness, 1, LEVEL_MAX, f.brightness),
    contrast: num(r.contrast, 1, LEVEL_MAX, f.contrast),
    faultYellow: bool(r.faultYellow, f.faultYellow),
    ha: f.ha.map((d, i) => {
      const h = obj(list[i])
      return {
        gain: num(h.gain, GAIN_MIN, GAIN_MAX, d.gain),
        phantom: bool(h.phantom, d.phantom),
        hpf: false,
      }
    }),
    src: f.src.map((d, i) => bool(Array.isArray(r.src) ? r.src[i] : undefined, d)),
  }
}
