// Lettering printed on the DM7: a wide grotesque, drawn as Helvetica set wider (the deck is seen at a slant).
import type { ReactNode } from 'react'

/** (x, y): the middle of the capitals; k widens the letters, m leans them with the deck. */
export function T({ x, y, s, k = 1, m = 0, a, c = 'dm7-t', children }: {
  x: number; y: number; s: number; k?: number; m?: number; a?: 'start' | 'end'; c?: string; children: ReactNode
}) {
  return (
    <text transform={`matrix(${k} 0 ${m} 1 ${x} ${Math.round((y + s * 0.358) * 100) / 100})`} fontSize={s} style={a && { textAnchor: a }} className={c}>{children}</text>
  )
}
