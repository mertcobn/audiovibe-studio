// The DM7's meter levels (written by audio/engine.ts, read by the touch screens): kept apart from the
// engine so the console's view does not load the audio worklet.

import { createStore } from 'zustand/vanilla'

/** Meter levels, dBFS (ballistics of the engine's meters); gate/comp gain reduction in dB (≤ 0). */
export interface Dm7Meters {
  stripIn: number[]
  nodes: number[]
  gate: number[]
  comp: number[]
  jacks: number[]
  stereo: [number, number]
  /** RTA bands, dB (audio/rta.ts RTA_FREQS): falls 1 dB per report. */
  rta: number[]
}

export const dm7Meters = createStore<Dm7Meters>(() => ({ stripIn: [], nodes: [], gate: [], comp: [], jacks: [], stereo: [-Infinity, -Infinity], rta: [] }))
