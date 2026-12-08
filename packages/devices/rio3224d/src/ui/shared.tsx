// Pieces common to both panels: rack ears, feet, legend switch icons, photo-rect helper.

import { CANVAS, fs, fx, fy } from '../layout'

/** A rectangle given by its photo-pixel corners, as SVG attributes on the canvas. */
export function rect(x1: number, y1: number, x2: number, y2: number) {
  return { x: fx(x1), y: fy(y1), width: fx(x2) - fx(x1), height: fy(y2) - fy(y1) }
}

/** Rack ear with its five oval mounting holes (2 + 1 + 2), as in the photo. */
export function Ear({ side }: { side: 'left' | 'right' }) {
  const x0 = side === 'left' ? 0 : fx(1795)
  const w = fx(205)
  const hx = side === 'left' ? fx(157) : fx(1843)
  return (
    <g className="rio-ear">
      <rect x={x0} y={0} width={w} height={CANVAS.panelHeight} className="rio-ear-plate" />
      <path d={`M${side === 'left' ? w - 1 : x0 + 1} 0V${CANVAS.panelHeight}`} className="rio-seam" />
      {[256, 299, 520, 745, 789].map((y) => (
        <rect key={y} x={hx - fs(17)} y={fy(y) - fs(9)} width={fs(34)} height={fs(18)} rx={fs(9)} className="rio-ear-hole" />
      ))}
    </g>
  )
}

/** Rubber foot under the chassis. */
export function Foot({ x, w }: { x: number; w: number }) {
  const top = CANVAS.panelHeight - 6
  const h = CANVAS.height - top
  return (
    <g className="rio-foot">
      <path d={`M${x} ${top}H${x + w}V${top + h - 10}Q${x + w} ${top + h} ${x + w - 14} ${top + h}H${x + 14}Q${x} ${top + h} ${x} ${top + h - 10}Z`} />
      <path d={`M${x + 6} ${top + 14}H${x + w - 6}`} className="rio-foot-line" />
    </g>
  )
}

/** The little switch symbol printed in the DIP legends: lever up or down. */
export function SwitchIcon({ x, y, up = false }: { x: number; y: number; up?: boolean }) {
  const w = fs(9), h = fs(6)
  return (
    <g className="rio-switch-icon">
      <path d={`M${x} ${y}V${y + h}M${x + w} ${y}V${y + h}`} />
      <rect x={x + w * 0.25} y={up ? y : y + h / 2} width={w * 0.5} height={h / 2} />
    </g>
  )
}
