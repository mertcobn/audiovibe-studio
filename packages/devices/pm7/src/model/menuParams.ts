// The knobs of the menu screens, by name: `param(s, '', name)` finds them here.

import type { Draft } from 'immer'
import { LIB_NUMBERS } from './library'
import { NAME_COLUMNS } from './names'
import { lin, type Param } from './params'
import { gridCols, gridRows, turnGrid, type PatchTab } from './patchGrid'
import { PATCH_TABS, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>

export function menuParam(s: S, name: string): Param | undefined {
  const d = s as Draft<Pm7State>
  const [kind, a] = name.split('-')
  const count = (get: () => number, set: (v: number) => void, max: number) => lin(get, set, 0, max, 1, 0, 'fill', 1)
  switch (kind) {
    case 'grid': {
      const tab = s.ui.popup.split('/')[1] as PatchTab
      const t = PATCH_TABS.indexOf(tab)
      if (t < 0) return undefined
      const now = s.ui.patch[a as 'row' | 'col'][t]
      return count(() => now, (v) => turnGrid(d, tab, a as 'row' | 'col', v - now), (a === 'row' ? gridRows(s, tab) : gridCols(s, tab)).length - 1)
    }
    case 'lib': return lin(() => s.ui.lib, (v) => { d.ui.lib = Math.round(v) }, 1, LIB_NUMBERS, 1, 0, 'fill', 1)
    case 'top': { const i = Number(a); const top = s.ui.patch.nameTop; return count(() => top[i], (v) => { top[i] = Math.round(v) }, NAME_COLUMNS[i][1].length - 12) }
  }
}
