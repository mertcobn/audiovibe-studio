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
      <text x={x + w / 2} y={y + h / 2} dominantBaseline="central" className={`dm7-s-${cls}${on ? ' is-dark' : ''}`}>{text}</text>
    </g>
  )
}

/** A small on/off box with a label (FOCUS, Recall Safe …). */
export function Check({ id, x, y, w, h, text, on, onClick, cls = 't3' }: { id: string; x: number; y: number; w: number; h: number; text: string; on: boolean; onClick: () => void; cls?: string }) {
  return <Btn id={id} x={x} y={y} w={w} h={h} text={text} on={on} cls={cls} onClick={onClick} />
}

/** A tab's label size: the usual one, a smaller one when the label would run past the tab (SETUP › DM7 CONTROL SETUP). */
export const tabFont = (t: string, w: number): string => (t.length * 3.3 > w - 3 ? 'dm7-s-t3' : 'dm7-s-t4')

/** A screen's tab row as on the real screens: dark keys, the open one lighter with a cyan line under it (RM p.73). */
export function Tabs({ tabs, at, tab, onTab }: { tabs: string[]; at?: [number, number][]; tab: number; onTab: (k: number) => void }) {
  const tw = Math.min(70, (W - 12) / tabs.length)
  return (
    <g>
      {tabs.map((t, k) => {
        const [x, w] = at?.[k] ?? [6 + k * tw, tw - 2]
        const on = tab === k
        return (
          <g key={t} data-screen-btn={`tab-${k}`} role="button" className="dm7-s-hit" onClick={() => onTab(k)}>
            <rect x={x} y={33} width={w} height={12} rx={0.8} className={on ? 'dm7-s-tabon' : 'dm7-s-taboff'} />
            {on && <rect x={x + 1} y={43.6} width={w - 2} height={1.2} className="dm7-s-tabline" />}
            <text x={x + w / 2} y={40.8} className={`${tabFont(t, w)} is-bold${on ? '' : ' is-dim'}`}>{t}</text>
          </g>
        )
      })}
    </g>
  )
}
