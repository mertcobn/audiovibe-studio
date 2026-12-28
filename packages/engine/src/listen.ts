// What the computer's speakers play while listening to the stage (the old CL5 STAGE mix, made
// general for the devices of a project): every listened speaker or in-ear adds the signal of the
// jack its cable is plugged into, placed in the computer's stereo image. Linear gains over the
// mixer's columns, so the mixer plays them like any other tap.

import { createStore } from 'zustand/vanilla'

type Row = number[]

/** Where a listener sits in the computer's stereo image: left, right, centre or stereo (L/R inputs). */
export type Place = 'L' | 'R' | 'C' | 'ST'

export interface Listener {
  place: Place
  /** A subwoofer: lows only (the computer output's low-pass path). */
  sub: boolean
  /** The jack each input's cable is plugged into ('RIO3', 'OMNIOUT1'), or null. */
  inputs: (string | null)[]
}

export type Hear = 'phones' | 'stage'

/**
 * A stage box's own output level on a jack, linear (a Rio3224-D3's OUTPUT GAIN and PHS: −1 is the phase
 * turned, RM p.27): what the jack carries is the mixer's signal times this. Jacks not listed: 1.
 */
export type JackTrims = Record<string, number>

/** PHONES: the mixer's headphone output. stage: the listened speakers (Mert, decision 34). */
export const listening = createStore<{ hear: Hear; listeners: Listener[]; trims: JackTrims }>(() => ({ hear: 'phones', listeners: [], trims: {} }))

export function setListening(hear: Hear, listeners: Listener[], trims: JackTrims = {}): void {
  listening.setState({ hear, listeners, trims })
}

/** Equal-power centre for a mono speaker in the middle (−3 dB a side). */
const CENTRE = Math.SQRT1_2

export interface ComputerRows {
  main: [Row, Row]
  sub: [Row, Row]
}

export function listenRows(listeners: Listener[], jacks: Record<string, Row>, columns: number, trims: JackTrims = listening.getState().trims): ComputerRows {
  const zero = () => Array<number>(columns).fill(0)
  const out: ComputerRows = { main: [zero(), zero()], sub: [zero(), zero()] }
  const add = (to: Row, jack: string | null | undefined, k: number) => {
    const row = jack ? jacks[jack] : undefined
    const t = jack ? (trims[jack] ?? 1) : 1
    if (row) row.forEach((g, i) => (to[i] += g * k * t))
  }
  for (const l of listeners) {
    const [L, R] = l.sub ? out.sub : out.main
    const [a, b] = l.inputs
    if (l.place === 'L') add(L, a, 1)
    else if (l.place === 'R') add(R, a, 1)
    else if (l.place === 'C') {
      add(L, a, CENTRE)
      add(R, a, CENTRE)
    } else {
      add(L, a, 1)
      add(R, b, 1)
    }
  }
  return out
}
