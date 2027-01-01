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
  /** CUE A and the selected MONITOR, L/R. */
  cue: [number, number]
  cueB: [number, number]
  /** TALKBACK, COMM; oscillator odd / even; RECORDER input L/R, playback L/R. */
  talk: number[]
  osc: number[]
  rec: number[]
  mon: [number, number]
  /** MONITOR A L, R, C, then B's. */
  mons: number[]
  /** LOUDNESS METER of STEREO A: Momentary, Short-Term (LUFS, no ballistics). */
  loud: [number, number]
  /** Momentary Max, Short-Term Max since the last Reset (LOUDNESS METER). */
  loudMax: [number, number]
  /** RTA bands, dB (audio/rta.ts RTA_FREQS): falls 1 dB per report. */
  rta: number[]
}

export const dm7Meters = createStore<Dm7Meters>(() => ({ stripIn: [], nodes: [], gate: [], comp: [], jacks: [], stereo: [-Infinity, -Infinity], cue: [-Infinity, -Infinity], cueB: [-Infinity, -Infinity], talk: [], osc: [], rec: [], mon: [-Infinity, -Infinity], mons: [], loud: [-Infinity, -Infinity], loudMax: [-Infinity, -Infinity], rta: [] }))

/** LOUDNESS METER Reset: the maxima start again. */
export const resetLoudness = () => dm7Meters.setState({ loudMax: [-Infinity, -Infinity] })
