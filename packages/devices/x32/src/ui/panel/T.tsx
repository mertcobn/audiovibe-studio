// Lettering printed on the panel: a wide Myriad on the console, Source Sans 3 drawn a little wider here.

import type { ReactNode } from 'react'

export interface TProps {
  x: number
  y: number
  /** Letter size. */
  s?: number
  a?: 'start' | 'end'
  /** Width of the letters. */
  k?: number
  c?: string
  children: ReactNode
}

/** (x, y): the middle of the capitals, or their start / end by `a`. */
export function T({ x, y, s = 7, a, k = 1.16, c = 'x32-t', children }: TProps) {
  return (
    <text transform={`matrix(${k},0,0,1,${x},${Math.round((y + s * 0.33) * 100) / 100})`} fontSize={s} textAnchor={a ?? 'middle'} className={c}>{children}</text>
  )
}
