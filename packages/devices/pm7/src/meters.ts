// The PM7's meter levels, written by the audio engine and read by the panel and the screens; kept apart from the
// engine so the console's view does not load the audio worklet.

import { createStore } from 'zustand/vanilla'

/** Where a strip is metered, in signal order (SIGNAL FLOW, OM p.229). A bus: `gain` is its sum, `dyn1` its dynamics, `delay` its delay. */
export const METER_POINTS = ['gain', 'dgain', 'filter', 'eq', 'dyn1', 'dyn2', 'delay', 'fader', 'on'] as const
export type MeterPointName = (typeof METER_POINTS)[number]

/** dBFS; gain reduction in dB (≤ 0). Keys: 'ch n', 'mix n', 'mtx n', 'st a', 'st b'. */
export interface Pm7Meters {
  /** At the METERING POINT. */
  strips: Record<string, number>
  dyn1: Record<string, number>
  dyn2: Record<string, number>
  /** Left and right. */
  cue: [number, number]
  cueB?: [number, number]
  mon?: [number, number, number, number]
  monC?: [number, number]
  /** TALKBACK jack, INPUT TO TALKBACK, OSCILLATOR odd and even. */
  extra?: readonly number[]
  /** USB recorder: input L, R and playback L, R. */
  usb?: readonly number[]
  /** Of every output, by its place (model/patch.ts outputSources). */
  jacks?: readonly number[]
  /** Of the input ports whose window is open, by name, and those with a cable in their jack. */
  ins?: Record<string, number>
  locked?: readonly string[]
  points?: Record<string, readonly number[]>
  /** PEAK HOLD: the highest level of each strip since it was turned on. */
  held?: Record<string, number>
  /** RTA bars, dBFS, and their held peaks; empty while it is off. */
  rta?: readonly number[]
  rtaHeld?: readonly number[]
  /** Of every running unit of the racks (audio/rackParams.ts unitOf): dBFS into and out of L and R, gain reductions and the bands of multiband ones. */
  rack: Record<string, { io: number[]; gr: number[]; x: number[][] }>
}

const silent = (): [number, number] => [-Infinity, -Infinity]
export const pm7Meters = createStore<Pm7Meters>(() => ({ strips: {}, dyn1: {}, dyn2: {}, cue: silent(), rack: {} }))

/** A strip's level at one point of its signal. */
export const levelAt = (m: Pm7Meters, id: string, point: MeterPointName): number => m.points?.[id]?.[METER_POINTS.indexOf(point)] ?? -Infinity
/** Σ: the signal clips somewhere in the channel. */
export const clips = (m: Pm7Meters, id: string): boolean => !!m.points?.[id]?.some((v) => v >= 0)

/** The panel's twelve meter LEDs, top to bottom; the printed ones are OVER, −6, −12, −18, −30, −60. */
export const METER_STEPS = [0, -3, -6, -9, -12, -15, -18, -24, -30, -40, -50, -60]
/** How many LEDs a level lights, from the bottom. */
export const ledsLit = (db: number) => METER_STEPS.filter((s) => db >= s).length
/** Segments of the meters on the touch screens: `fine` in the windows of one channel (OM p.198), `coarse` in METER. */
export const meterSteps = {
  fine: [0, -1.5, -3, -4.5, -6, -7.5, -9, -10.5, -12, -13.5, -15, -16.5, -18, -21, -24, -27, -30, -35, -40, -45, -50, -55, -60],
  coarse: METER_STEPS,
}
