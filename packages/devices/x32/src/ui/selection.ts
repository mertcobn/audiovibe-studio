// What the channel strip and the display edit: the selected channel, whatever kind it is.

import { stripIndex, type Bus, type Master, type Strip, type X32State } from '../model/state'

export type Sel = { kind: 'strip'; k: number; c: Strip } | { kind: 'bus'; k: number; c: Bus } | { kind: 'main'; c: Master } | { kind: 'mainc'; c: Master } | { kind: 'mtx'; k: number; c: Master }

export function selection(s: X32State): Sel {
  const id = s.ui.selected
  const k = stripIndex(id)
  if (k >= 0) return { kind: 'strip', k, c: s.strips[k] }
  const b = /^bus(\d+)$/.exec(id)
  if (b) return { kind: 'bus', k: Number(b[1]) - 1, c: s.buses[Number(b[1]) - 1] }
  const m = /^mtx(\d+)$/.exec(id)
  if (m) return { kind: 'mtx', k: Number(m[1]) - 1, c: s.matrices[Number(m[1]) - 1] }
  if (id === 'mainc') return { kind: 'mainc', c: s.mainC }
  return { kind: 'main', c: s.main }
}

