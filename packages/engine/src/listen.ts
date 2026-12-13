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
  /** Where you stand on the stage (panel stageListen.ts): left and right gains; replaces `place` for a mono speaker. */
  gains?: [number, number]
}

export type Hear = 'phones' | 'stage'

/** PHONES: the mixer's headphone output. stage: the listened speakers (Mert, decision 34). */
export const listening = createStore<{ hear: Hear; listeners: Listener[] }>(() => ({ hear: 'phones', listeners: [] }))

export function setListening(hear: Hear, listeners: Listener[]): void {
  listening.setState({ hear, listeners })
}

/** Equal-power centre for a mono speaker in the middle (−3 dB a side). */
const CENTRE = Math.SQRT1_2

export interface ComputerRows {
  main: [Row, Row]
  sub: [Row, Row]
}

export function listenRows(listeners: Listener[], jacks: Record<string, Row>, columns: number): ComputerRows {
  const zero = () => Array<number>(columns).fill(0)
  const out: ComputerRows = { main: [zero(), zero()], sub: [zero(), zero()] }
  const add = (to: Row, jack: string | null | undefined, k: number) => {
    const row = jack ? jacks[jack] : undefined
    if (row) row.forEach((g, i) => (to[i] += g * k))
  }
  for (const l of listeners) {
    const [L, R] = l.sub ? out.sub : out.main
    const [a, b] = l.inputs
    if (l.gains) {
      const [gl, gr] = l.gains
      if (l.place === 'ST') {
        add(L, a, gl)
        add(R, b, gr)
      } else {
        add(L, a, gl)
        add(R, a, gr)
      }
    } else if (l.place === 'L') add(L, a, 1)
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
