// Building blocks of the centre screen's windows (Pages.tsx, ScenePages.tsx …): the 540 × 244 layout
// they were drawn on and a button.

import { useEffect, useRef } from 'react'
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

/** A black value box that takes the TOUCH AND TURN knob when touched (ui.tt = `id` 'f:…' or 'd:…', model/pref.ts): title over value, a
 * level line under it. */
export function Num({ s, edit, id, tt, x, y, w, h = 17, title, value, bar }: {
  s: Dm7State; edit: Edit; id: string; tt: string; x: number; y: number; w: number; h?: number; title?: string; value: string; bar?: number
}) {
  const at = title ? h * 0.76 : h / 2 + 2.4
  return (
    <g data-screen-btn={id} role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.tt = tt })}>
      <rect x={x} y={y} width={w} height={h} rx={0.8} className={s.ui.tt === tt ? 'dm7-s-field is-tt' : 'dm7-s-black'} />
      {title && <text x={x + w / 2} y={y + h * 0.34} className={title.length * 3 > w ? 'dm7-s-t3 is-bold' : 'dm7-s-t4 is-bold'}>{title}</text>}
      <text x={x + w / 2} y={y + at} className="dm7-s-t6 is-bold">{value}</text>
      {bar !== undefined && <rect x={x + 2} y={y + h - 2.2} width={(w - 4) * Math.max(0, Math.min(1, bar))} height={1.1} className="dm7-s-purple" />}
    </g>
  )
}

/** Set by SEL: `on` while the screen takes the panel's [SEL] keys; `take` gets 'ch n' or the id of an output or DCA strip. */
export function useSelTap(s: Dm7State, on: boolean, take: (id: string) => void): void {
  const seen = useRef(s.ui.selTap)
  useEffect(() => {
    if (seen.current === s.ui.selTap) return
    seen.current = s.ui.selTap
    if (on) take(s.ui.selOut || `ch ${s.ui.selected + 1}`)
  })
}

/** Dark cover of the menu area with a title and ×, for a window opened from a screen. */
export function Sheet({ title, onClose, id, children }: { title: string; onClose: () => void; id: string; children: React.ReactNode }) {
  return (
    <g data-sheet={id}>
      <rect y={19} width={W} height={H - 19} className="dm7-s-bg" />
      <rect y={19} width={W} height={12} className="dm7-s-bar" />
      <text x={W / 2} y={28} className="dm7-s-t6 is-bold">{title}</text>
      <Btn id={`${id}-close`} x={W - 16} y={20} w={14} h={10} text="×" cls="t6" onClick={onClose} />
      {children}
    </g>
  )
}

/** A question over the screen with OK and Cancel. */
export function Dialog({ text, onAnswer, id = 'ask' }: { text: string; onAnswer: (ok: boolean) => void; id?: string }) {
  return (
    <g data-dialog={id}>
      <rect y={0} width={W} height={H} className="dm7-s-veil" />
      <rect x={W / 2 - 100} y={90} width={200} height={62} rx={2} className="dm7-s-win" />
      <text x={W / 2} y={112} className="dm7-s-t6 is-bold">{text}</text>
      <Btn id={`${id}-ok`} x={W / 2 - 72} y={126} w={64} h={17} text="OK" cls="t6" onClick={() => onAnswer(true)} />
      <Btn id={`${id}-cancel`} x={W / 2 + 8} y={126} w={64} h={17} text="Cancel" cls="t6" onClick={() => onAnswer(false)} />
    </g>
  )
}
