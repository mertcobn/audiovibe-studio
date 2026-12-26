// A piece of a screen drawn flat, in the pixels of the manual's picture of it: the panels of the plug-ins (PlugPanels.tsx) and their icons.
// The screen's pixels are not square on the canvas, so round things and lettering are put right again (`Up`).

import type { ReactNode } from 'react'
import type { Tools } from './windowParts'

/** The drawing's corner is at (x, y) of the screen and it is `w` by `h` pixels. `size`: what it is drawn at, when the picture was another size. */
export function Flat({ t, x, y, w, h, size: [W, H] = [w, h], children }: { t: Tools; x: number; y: number; w: number; h: number; size?: [number, number]; children: ReactNode }) {
  const [x0, y0] = [t.x(x, y), t.y(y)]
  const n = (v: number) => v.toFixed(5)
  return <g transform={`matrix(${n((t.x(x + w, y) - x0) / W)} 0 ${n((t.x(x, y + h) - x0) / H)} ${n((t.y(y + h) - y0) / H)} ${n(x0)} ${n(y0)})`}>{children}</g>
}
const [UP_X, UP_Y] = [0.927, 1.044]
/** Something round or written in the middle of (x, y), as it would be on a flat sheet. */
export const Up = ({ x, y, k = 1, rot, children }: { x: number; y: number; k?: number; rot?: number; children: ReactNode }) => <g transform={`translate(${x} ${y}) scale(${(UP_X * k).toFixed(3)} ${(UP_Y * k).toFixed(3)})${rot ? ` rotate(${rot})` : ''}`}>{children}</g>

export interface TextLook { x: number; y: number; s?: number; fill?: string; a?: 'start' | 'end'; bold?: boolean; font?: string; italic?: boolean; gap?: number; rot?: number; wide?: number; children: ReactNode }
/** Lettering in a drawing, `y` its middle. `wide` stretches it. */
export const F = ({ x, y, s = 8, fill = '#eef1f6', a, bold = true, font, italic, gap, rot, wide = 1, children }: TextLook) => (
  <g transform={`translate(${x} ${y}) scale(${(UP_X * wide).toFixed(3)} ${UP_Y})${rot ? ` rotate(${rot})` : ''}`}>
    <text y={s * 0.36} fontSize={s} textAnchor={a ?? 'middle'} fill={fill} fontWeight={bold ? 700 : 400} fontStyle={italic ? 'italic' : undefined} fontFamily={font ?? "Arial, 'Helvetica Neue', Helvetica, sans-serif"} letterSpacing={gap}>{children}</text>
  </g>
)
