// The knobs of the menu screens, by name: `param(s, '', name)` finds them here.

import type { Draft } from 'immer'
import { fileParam } from './files'
import { DEV_PORTS, HY_INS, patchCols, patchSide, SUPPORTED, turnPatch } from './dante'
import { logParam, trimParam } from './maint'
import { eventParam } from './events'
import { ioParam } from './io'
import { LIB_NUMBERS } from './library'
import { pathParam } from './menuPath'
import { midiParam } from './midiMenu'
import { NAME_COLUMNS } from './names'
import { lin, type Param } from './params'
import { gridCols, gridRows, turnGrid, type PatchTab } from './patchGrid'
import { openPorts } from './ports'
import { recorderParam } from './recorderMenu'
import { rackParam } from './rackMenu'
import { udkColParam } from './setup'
import { sceneParam } from './sceneMenu'
import { dateParam } from './system'
import { CHANNELS, MIXES, PATCH_TABS, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

export function menuParam(s: S, name: string): Param | undefined {
  if (name[0] === '@') return pathParam(s, name.slice(1))
  if (name.startsWith('io:')) return ioParam(s, name)
  if (/^([%&]|rk-)/.test(name)) return rackParam(s, name)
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
    case 'dt': return danteParam(s, a)
    case 'fl': return fileParam(s, name)
    case 'tr': return trimParam(s, Number(a))
    case 'logtop': return logParam(s)
    case 'ev': return eventParam(s, a)
    case 'md': return midiParam(s, a)
    case 'rec': return recorderParam(s, a)
    case 'scn': return sceneParam(s, a)
    case 'lib': return lin(() => s.ui.lib, (v) => { d.ui.lib = Math.round(v) }, 1, LIB_NUMBERS, 1, 0, 'fill', 1)
    case 'port': return count(() => s.ui.port, (v) => { d.ui.port = Math.round(v) }, (openPorts(s)?.groups.length ?? 1) - 1)
    case 'bright': return lin(() => s.bright[a as 'name'], (v) => { d.bright[a as 'name'] = v }, 0, 1, 0.02, 1, 'fill', 0.01)
    case 'date': return dateParam(s, Number(a))
    case 'udkcol': return udkColParam(s, Number(a))
    case 'sptop': { const i = Number(a); return count(() => s.ui.setup.spTop[i], (v) => { d.ui.setup.spTop[i] = Math.round(v) }, i ? Math.ceil(MIXES / 12) : CHANNELS / 12 - 1) }
    case 'cuetop': { const i = Number(a); return count(() => s.ui.cueTop[i], (v) => { d.ui.cueTop[i] = Math.round(v) }, 9) }
    case 'top': { const i = Number(a); const top = s.ui.patch.nameTop; return count(() => top[i], (v) => { top[i] = Math.round(v) }, NAME_COLUMNS[i][1].length - 12) }
  }
}

/** The knobs of the HY SLOT2 windows. */
function danteParam(s: S, name: string): Param | undefined {
  const d = s as D
  const u = s.ui.dt
  const count = (get: () => number, set: (v: number) => void, lo: number, hi: number) => lin(get, set, lo, hi, 1, 0, 'fill', 1)
  switch (name) {
    case 'unit': return count(() => u.unit, (v) => { d.ui.dt.unit = Math.round(v) }, 1, 127)
    case 'ins': return count(() => u.ins, (v) => { d.ui.dt.ins = Math.round(v) }, 0, DEV_PORTS)
    case 'outs': return count(() => u.outs, (v) => { d.ui.dt.outs = Math.round(v) }, 0, DEV_PORTS)
    case 'row': return count(() => u.row, (v) => turnPatch(d, 'row', Math.round(v) - u.row), 0, HY_INS - 1)
    case 'col': return count(() => u.col, (v) => turnPatch(d, 'col', Math.round(v) - u.col), 0, Math.max(0, patchCols(s, patchSide(s)).length - 1))
    case 'pick': return count(() => u.pick, (v) => { d.ui.dt.pick = Math.round(v) }, 0, Math.max(0, (u.tab === 'DEVICE LIST' ? s.online.length : SUPPORTED.length) - 1))
  }
  return undefined
}
