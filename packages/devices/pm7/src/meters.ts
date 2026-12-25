// The PM7's meter levels, written by the audio engine (sound stage) and read by the panel and the screens;
// kept apart from the engine so the console's view does not load the audio worklet.

import { createStore } from 'zustand/vanilla'

/** dBFS; gain reduction in dB (≤ 0). Keys of `strips`, `dyn1`, `dyn2`: 'ch n', 'mix n', 'mtx n', 'st a', 'st b'. */
export interface Pm7Meters {
  strips: Record<string, number>
  dyn1: Record<string, number>
  dyn2: Record<string, number>
  cue: [number, number]
}

export const pm7Meters = createStore<Pm7Meters>(() => ({ strips: {}, dyn1: {}, dyn2: {}, cue: [-Infinity, -Infinity] }))

/** The panel's twelve meter LEDs, top to bottom; the printed ones are OVER, −6, −12, −18, −30, −60. */
export const METER_STEPS = [0, -3, -6, -9, -12, -15, -18, -24, -30, -40, -50, -60]
/** How many LEDs a level lights, from the bottom. */
export const ledsLit = (db: number) => METER_STEPS.filter((s) => db >= s).length
