// Building blocks of the centre screen's windows (Pages.tsx, ScenePages.tsx …): the 540 × 244 layout
// they were drawn on and a button.

import type { Draft } from 'immer'
import type { Dm7State } from '../../model/state'

export type Edit = (fn: (d: Draft<Dm7State>) => void) => void

export const W = 540
export const H = 244

export function Btn({ id, x, y, w, h, text, on, cls = 't4', onClick }: { id?: string; x: number; y: number; w: number; h: number; text: string; on?: boolean; cls?: string; onClick?: () => void }) {
  return (
    <g data-screen-btn={id} onClick={onClick} role={onClick ? 'button' : undefined} className="dm7-s-hit">
      <rect x={x} y={y} width={w} height={h} rx={1} className={on ? 'dm7-s-btnon' : 'dm7-s-btn'} />
      <text x={x + w / 2} y={y + h / 2 + 1.6} className={`dm7-s-${cls}${on ? ' is-dark' : ''}`}>{text}</text>
    </g>
  )
}

/** A small on/off box with a label (FOCUS, Recall Safe …). */
export function Check({ id, x, y, w, h, text, on, onClick, cls = 't3' }: { id: string; x: number; y: number; w: number; h: number; text: string; on: boolean; onClick: () => void; cls?: string }) {
  return <Btn id={id} x={x} y={y} w={w} h={h} text={text} on={on} cls={cls} onClick={onClick} />
}
