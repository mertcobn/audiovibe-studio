// Parts shared by the menu screens (Patch.tsx, Monitor.tsx, Setup.tsx…), in the pixels of the manual's pictures.

import type { ReactNode } from 'react'
import { getPath } from '../model/menuPath'
import { textOf } from '../model/names'
import { onOff, type Tools } from './windowParts'

export const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export const PANEL = '#232425'
export const BOX = '#343538'
/** The screen of a menu: no title bar, tabs along the top. */
export function MenuScreen({ t, children }: { t: Tools; children: ReactNode }) {
  return <g>{t.rect(0, 0, 1027, 602, PANEL)}{children}</g>
}
/** Tabs on the grey bar at the top; `list`: page and label. */
export const topTabs = (t: Tools, list: [string, string | string[]][], now: string, w = 98, step = 111, press = (id: string) => `page|${id}`) => (
  <g>
    {t.rect(0, 0, 1027, 45, '#4a4d52')}
    {t.line([[0, 46], [1027, 46]], '#101113', 1.4)}
    {list.map(([id, label], i) => t.btn(8 + i * step, 9, 8 + w + i * step, 44, label, id === now ? 'tab' : 'dark', press(id), 14))}
  </g>
)
/** Tabs under a title bar. */
export const subTabs = (t: Tools, list: [string, string | string[]][], now: string, y = 50, w = 92, step = 104, press = (id: string) => `page|${id}`) =>
  list.map(([id, label], i) => t.btn(8 + i * step, y, 8 + w + i * step, y + 32, label, id === now ? 'tab' : 'dark', press(id), 13))

const TRASH = 'M-6 -4H6L5 8H-5ZM-8 -7H8V-5H-8ZM-3 -9H3V-7H-3Z'
export const trash = (t: Tools, x0: number, y0: number, x1: number, y1: number, label: string, id: string) => (
  <g key={id}>
    {t.btn(x0, y0, x1, y1, '', 'dark', id || undefined)}
    <g pointerEvents="none">
      <path d={TRASH} transform={`translate(${t.x((x0 + x1) / 2, y0 + 14)} ${t.y(y0 + 13)}) scale(0.56)`} fill="#eef1f6" />
      {t.text((x0 + x1) / 2, y1 - 9, 12, label, 'is-btn')}
      {t.popupMark(x1 - 10, y0 + 8)}
    </g>
  </g>
)

const ROWS = ['`1234567890-=\\', 'qwertyuiop[]', "asdfghjkl;'", 'zxcvbnm,./']
const SHIFTED = ['~!@#$%^&*()_+|', 'QWERTYUIOP{}', 'ASDFGHJKL:"', 'ZXCVBNM<>?']
/** The keyboard window (OM p.90, p.160): its first key row at y0. */
export function Keyboard({ t, y0 = 157, top = y0 - 36, enter = true, bottom = 602, only }: { t: Tools; y0?: number; top?: number; enter?: boolean; bottom?: number; /** The only characters the text can hold: the other keys are dim. */ only?: RegExp }) {
  const { shift } = t.s.ui.kbd
  const rows = shift ? SHIFTED : ROWS
  const key = (x0: number, y: number, x1: number, label: string | string[], id: string, size = 14) => (only && !only.test(id === 'SPACE' ? ' ' : id) ? <g key={id} opacity={0.3}>{t.btn(x0, y0 + y, x1, y0 + y + 46, label, 'dark', undefined, size)}</g> : t.btn(x0, y0 + y, x1, y0 + y + 46, label, 'dark', `type|${id}`, size))
  const run = (n: number, x: number, y: number) => [...rows[n]].map((c, i) => key(x + i * 70, y, x + 44 + (n === 1 || n === 2 || n === 3 ? 10 : 0) + i * 70, c, c, 26))
  return (
    <g>
      {t.rect(3, top, 1024, bottom, '#3a3c41')}
      {t.rect(44, y0 + 2, 592, y0 + 57, '#323337', 2)}
      {[['COPY', 50, 168], ['CUT', 184, 302], ['PASTE', 318, 436], ['CLEAR', 468, 586]].map(([k, a, b]) => t.btn(a as number, y0 + 8, b as number, y0 + 50, k as string, 'dark', `type|${k}`))}
      {key(846, 6, 900, 'DEL', 'DEL')}{key(915, 6, 983, 'BS', 'BS')}
      {run(0, 47, 70)}
      {key(49, 130, 117, 'TAB', 'TAB')}{run(1, 131, 130)}
      {run(2, 147, 191)}
      {t.btn(48, y0 + 252, 152, y0 + 299, ['SHIFT', 'LOCK'], shift ? 'white' : 'dark', 'type|SHIFT', 13.5)}{run(3, 169, 252)}{enter && key(871, 252, 983, 'ENTER', 'ENTER')}
      {key(306, 318, 724, 'SPACE', 'SPACE')}{key(831, 318, 899, '<', 'LEFT')}{key(915, 318, 983, '>', 'RIGHT')}
    </g>
  )
}
/** A text box; the cursor stands in the one the keyboard writes into. */
export const textBox = (t: Tools, x0: number, y0: number, x1: number, y1: number, value: string, { size = 19, live = false, id }: { size?: number; live?: boolean; id?: string } = {}) => {
  const caret = live && textOf(t.s) ? Math.min(value.length, t.s.ui.kbd.caret) : -1
  return (
    <g key={`t${x0},${y0}`} data-btn={id} role={id && 'button'} className={id && 'pm7-btn'}>
      {t.rect(x0, y0, x1, y1, '#0b0c0d', 1.4, '#3a404b', 0.6)}
      {t.text(x0 + 14, (y0 + y1) / 2, size, caret < 0 ? value : `${value.slice(0, caret)}|${value.slice(caret)}`, '', 'start')}
    </g>
  )
}

/** A question in the middle of the screen, OK pressing `ok`; the yellow warning before WITH OVERLAY APPLIED and the red error have their own frames (OM p.313, p.332). */
export function Ask({ t, title, lines, ok }: { t: Tools; title: string; lines: string[]; ok: string }) {
  const move = title === 'CH MOVE'
  const tone = move || title === 'OVERLAY OPTION' ? 'warn' : title === 'GLOBAL PASTE' ? 'error' : ''
  const edge = tone === 'warn' ? '#e0d637' : tone === 'error' ? '#ec2b4a' : '#43ab7d'
  const [x0, x1, y0, y1] = move ? [313, 714, 194, 378] : tone === 'warn' ? [246, 786, 150, 442] : tone === 'error' ? [280, 750, 190, 392] : [296, 731, 170, 404]
  const step = tone ? 18 : 22
  return (
    <g data-sub={title}>
      <path d={t.path(0, 0, 1027, 602)} fill="#05070a" fillOpacity={0.55} />
      {t.rect(x0, y0, x1, y1, '#232425', 0, edge, 1.4)}{t.rect(x0, y0, x1, y0 + 42, edge)}
      {t.text(x0 + 14, y0 + 22, 14, title, tone === 'warn' ? 'is-dark is-btn' : 'is-btn', 'start')}
      {tone === 'warn' ? t.btn(x1 - 65, y0 + 5, x1 - 6, y0 + 38, '×', 'yellow', 'close', 24) : tone ? t.btn(x1 - 65, y0 + 5, x1 - 6, y0 + 38, '×', 'red', 'close', 24) : t.btn(x1 - 65, y0 + 5, x1 - 6, y0 + 38, '×', 'teal', 'close', 24)}
      {tone === 'warn' ? t.line([[x0 + 24, y0 + 79], [x0 + 37, y0 + 56], [x0 + 50, y0 + 79], [x0 + 24, y0 + 79]], edge, 1, edge) : t.rect(x0 + 24, y0 + 62, x0 + 49, y0 + 87, edge, 1.6, '#eef1f6', 0.8)}{tone === 'warn' ? t.text(x0 + 37, y0 + 71, 16, '!', 'is-dark is-btn') : t.text(x0 + 36.5, y0 + 75, 20, tone ? '×' : '?', 'is-btn')}
      <g className={tone === 'warn' && !move ? 'pm7-w-warn' : undefined}>{lines.map((l, i) => <g key={i}>{t.text(x0 + 64, y0 + (move ? 66 : 75) + i * step, 14, l, '', 'start')}</g>)}</g>
      {tone === 'error' ? t.btn(448, y1 - 52, 582, y1 - 14, 'CLOSE', 'dark', 'close|') : <>{t.btn((x0 + x1) / 2 - 144, y1 - 54, (x0 + x1) / 2 - 30, y1 - 18, 'CANCEL', 'dark', 'close|')}{t.btn((x0 + x1) / 2 + 30, y1 - 54, (x0 + x1) / 2 + 144, y1 - 18, 'OK', 'dark', ok)}</>}
    </g>
  )
}

/** A switch of a setting by its path (model/menuPath.ts). */
export const tog = (t: Tools, x0: number, y0: number, x1: number, y1: number, label: string | string[], path: string, size = 14) => t.btn(x0, y0, x1, y1, label, onOff(getPath(t.s, path) === true), `tog|${path}`, size)
/** One of several values of a setting. */
export const put = (t: Tools, x0: number, y0: number, x1: number, y1: number, label: string | string[], path: string, value: string | number | boolean, size = 14) => t.btn(x0, y0, x1, y1, label, onOff(getPath(t.s, path) === value), `put|${path}|${value}`, size)
/** A list of a setting's values. */
export const opt = (t: Tools, x0: number, y0: number, x1: number, y1: number, path: string, label: string | string[] = String(getPath(t.s, path)), size = 13) => t.field(x0, y0, x1, y1, label, { list: `opt|${path}`, size })
/** Names in the middle of a thin line. */
export const ruled = (t: Tools, y: number, text: string, x0 = 9, x1 = 1013) => {
  const [m, h] = [(x0 + x1) / 2, text.length * 4.6 + 8]
  return <g key={`${text}${y}`}>{t.line([[x0, y], [m - h, y]], '#7b808a', 0.7)}{t.line([[m + h, y], [x1, y]], '#7b808a', 0.7)}{t.text(m, y, 13, text, 'is-grey')}</g>
}
/** A list of blocks of twelve, the shown one framed. */
export const blockList = (t: Tools, x0: number, x1: number, y0: number, h: number, labels: string[], at: number, press: (i: number) => string) => (
  <g>
    {t.rect(x0 - 3, y0 - 3, x1 + 3, y0 + h * labels.length + 3, '#1a1b1c', 1)}
    {labels.map((l, i) => <g key={l} data-btn={press(i)} role="button" className="pm7-btn">{t.rect(x0, y0 + i * h, x1, y0 + (i + 1) * h - 1.4, i === at ? '#4a4c51' : BOX, 0, i === at ? '#eef1f6' : undefined, 0.9)}{t.text(x0 + 5, y0 + (i + 0.5) * h, 13, l, 'is-grey', 'start')}</g>)}
    {t.line([[x0 + 29, y0 + h * labels.length + 4], [x0 + 29, y0 + h * labels.length + 14]], '#a9a9ac', 1)}
  </g>
)
