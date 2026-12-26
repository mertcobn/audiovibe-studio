// Colours and small parts of RACK&REC and the windows of its units, measured on the manual's pictures.

import { PlugIcon } from './PlugIcons'
import { sidesOf, stripBlock, type Block } from '../model/rack'
import type { Pm7State } from '../model/state'
import type { Lines, Tools } from './windowParts'

export const BG = '#242426'
export const BAR = 'url(#pm7-r-bar)'
export const SILVER = 'url(#pm7-r-silver)'
export const PURPLE = '#9f44a4'
export const GRID = { cell: '#343436', head: '#3f4449' }
const FILL = { dark: 'url(#pm7-r-btn)', off: '#2a2a2c', ghost: '#161618', green: 'url(#pm7-r-green)', orange: 'url(#pm7-s-orange)', yellow: 'url(#pm7-s-yellow)', light: 'url(#pm7-w-light)', red: 'url(#pm7-s-red)' }
const INK: Partial<Record<keyof typeof FILL, string>> = { off: 'is-grey', ghost: 'is-dim', yellow: 'is-dark', light: 'is-dark' }
export type RackKind = keyof typeof FILL
/** A button of these screens. */
export const rackBtn = (t: Tools, x0: number, y0: number, x1: number, y1: number, label: Lines, kind: RackKind, id?: string, size = 13) => (
  <g key={`${id ?? label}${x0},${y0}`} data-btn={id} role={id && 'button'} className={id && 'pm7-btn'}>
    {t.rect(x0, y0, x1, y1, FILL[kind], 1.4, '#18181a', 1)}{t.lines((x0 + x1) / 2, (y0 + y1) / 2, size, label, INK[kind] ?? 'is-btn')}
  </g>
)
export const rackTabs = (t: Tools, list: [string, string[]][], now: string) => (
  <g>
    {t.rect(0, 0, 1027, 42, BAR)}{t.line([[0, 43], [1027, 43]], '#171719', 1.4)}
    {list.map(([id, label], i) => id === now ? t.btn(9 + i * 111, 9, 102 + i * 111, 41, label, 'tab', `page|rack/${id}`, 13) : <g key={id}>{rackBtn(t, 6 + i * 111, 6, 104 + i * 111, 42, label, 'off', `page|rack/${id}`, 13)}</g>)}
  </g>
)
export const usage = (t: Tools, x: number, y: number, head: string, used: string, max: number) => <g>{t.rect(x - 1, y, x + 184, y + 57, '#313133', 2)}{t.text(x + 3, y + 8, 9.6, head, 'is-grey is-plain', 'start')}{t.rect(x + 2, y + 15, x + 181, y + 52, '#19191b', 2)}{t.text(x + 10, y + 27, 12.5, used, '', 'start')}{t.text(x + 10, y + 42, 9.6, `(Max mountable size : ${max})`, '', 'start')}</g>

/** A block of an INSERT on another screen: the icon of what is in it, or BLANK; it opens its window. */
export function insertCell(t: Tools, id: string, n: number, k: number, x0: number, y0: number, x1: number, y1: number, size = 13) {
  const { b, icon } = insertTitles(t.s, id, n)[k]
  const [w, h] = [Math.min(x1 - x0 - 6, (y1 - y0 - 6) * 1.7, 100), Math.min(y1 - y0 - 6, (x1 - x0 - 6) / 1.7, 100 / 1.7)]
  return (
    <g key={`${id}${n}${k}`} data-btn={`rk-ins|${n}|${k}|${'lc'[t.bay]}|${id}`} role="button" className="pm7-btn">
      {t.rect(x0, y0, x1, y1, '#18181a', 1.4, '#3a404b', 0.6)}{b ? <PlugIcon t={t} type={icon} x={(x0 + x1 - w) / 2} y={(y0 + y1 - h) / 2} w={w} h={h} /> : t.text((x0 + x1) / 2, (y0 + y1) / 2, size, 'BLANK')}
    </g>
  )
}

/** What stands in the four blocks of an INSERT, by name and icon. */
export function insertTitles(s: Pm7State, id: string, n: number): { b?: Block; title: string; icon: string }[] {
  return [0, 1, 2, 3].map((k) => {
    const b = stripBlock(s, id, n, k)
    const icon = !b ? '' : b.kind === 'plug' ? s.rack.units[b.at].type : b.kind === 'geq' ? s.rack.geq[b.at].type : b.kind === 'board' ? 'OUTBOARD' : 'Automixer'
    return { b, title: b ? icon : 'BLANK', icon }
  })
}
/** The place of a strip's block, as model/rackMenu.ts mounts into it: 'ins 0 2 ch 5'. */
export const insertPlace = (s: Pm7State, id: string, n: number, k: number) => `ins ${n} ${k} ${sidesOf(s, id)[0]}`
