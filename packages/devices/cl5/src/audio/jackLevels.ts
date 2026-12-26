// The levels of every output jack in a project with more than one CL5, for the SIGNAL lamps of the
// Rios and the stage's cables (@audiovibe/engine rioOutMeters).

import { REAR_PORTS } from '../model/jacks'

/** One console's jacks, dBFS. `id`: its name in the project; the console on screen has none. */
export interface ConsoleJacks {
  id?: string
  /** Rio outputs by "Y1.OUT3". */
  rio: Record<string, number>
  /** The rear jacks, in the order of REAR_PORTS. */
  rear: number[]
}

/** A Rio output is one jack for all consoles; another console's rear jack is "cl5-2:OMNIOUT1". */
export function jackLevels(consoles: ConsoleJacks[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const { id, rio, rear } of consoles) {
    for (const [jack, db] of Object.entries(rio)) out[jack] = Math.max(out[jack] ?? -Infinity, db)
    const at = id === undefined ? '' : `${id}:`
    REAR_PORTS.forEach((p, k) => (out[at + p] = rear[k] ?? -Infinity))
    out[`${at}DIGOUT`] = Math.max(out[`${at}DIGOUTL`], out[`${at}DIGOUTR`])
  }
  return out
}
