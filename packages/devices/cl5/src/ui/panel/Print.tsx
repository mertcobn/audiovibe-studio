// White lettering printed on the panel (an extended Helvetica). `w` is the length measured on the photo.

import type { ReactNode } from 'react'

export interface PrintProps {
  x: number
  y: number
  /** Letter size. */
  s?: number
  /** Printed length. */
  w?: number
  a?: 'start' | 'end'
  c?: string
  children: ReactNode
}

/** Inside a drawing. (x, y): middle of the capitals, or their start / end by `a`. */
export function T({ x, y, s = 10, w, a, c = 'print', children }: PrintProps) {
  return (
    <text x={x} y={Math.round((y + s * 0.36) * 100) / 100} fontSize={s} textAnchor={a ?? 'middle'} textLength={w} lengthAdjust={w ? 'spacingAndGlyphs' : undefined} className={c}>
      {children}
    </text>
  )
}

/** The same on its own, for lettering that belongs to a control. */
export function Print(p: PrintProps) {
  return (
    <svg className="print-box" style={{ left: p.x, top: p.y }} width={1} height={1}>
      <T {...p} x={0} y={0} />
    </svg>
  )
}
