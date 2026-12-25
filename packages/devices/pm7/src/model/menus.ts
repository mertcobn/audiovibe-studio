// What a touch does on the screens behind the menu bar: MONITOR, SETUP, PATCH, CH JOB and the SCENE LIST (OM p.88-89). `ui.popup` is
// '<menu>/<page>'; on top of it `ui.sub`. Called by model/screen.ts for the verbs it does not know.

import type { Draft } from 'immer'
import { pressLibrary } from './library'
import { editText, openKeyboard, pressName, typeKey } from './names'
import { clearPatch, continuous, jumpGrid, pressCell, type PatchTab } from './patchGrid'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
/** First page of each menu. */
export const MENUS: Record<string, string> = { patch: 'patch/in' }
export const isMenu = (popup: string) => popup.split('/')[0] in MENUS

function show(d: D, bay: number, page: string): void {
  d.ui.popup = page
  d.ui.popupBay = bay
  d.ui.sub = d.ui.entry = d.ui.over = d.ui.edit = d.cue.key = d.ui.patch.cont = ''
}
const tabOf = (s: S) => s.ui.popup.split('/')[1] as PatchTab

/** True when the touch was one of the menus'. */
export function pressMenu(d: D, btn: string, _shift = false): boolean {
  const [verb, a = '', b = '', c = ''] = btn.split('|')
  switch (verb) {
    // a button of the menu bar; touched again it closes its screen
    case 'open': {
      const bay = a === 'l' ? 0 : 1
      const [menu] = b.split('/')
      if (d.ui.popup.split('/')[0] === menu && d.ui.popupBay === bay && !d.ui.sub) d.ui.popup = ''
      else show(d, bay, b.includes('/') ? b : MENUS[menu])
      return true
    }
    case 'page': show(d, d.ui.popupBay, a); return true
    case 'cell': pressCell(d, a as PatchTab, Number(b), Number(c)); return true
    case 'grid': jumpGrid(d, tabOf(d), a as 'row' | 'col', Number(b)); return true
    case 'cont': continuous(d, tabOf(d), a); return true
    case 'clear-patch': if (a) clearPatch(d, tabOf(d)); else d.ui.over = 'CONFIRMATION|Clear all patches?|clear-patch~ok'; return true
    case 'show-port': { const g = d.ui.patch; g.show = { A: 'B', B: 'A+B' }[g.show] ?? 'A'; jumpGrid(d, 'in', 'row', 0); return true }
    case 'port-mode': Object.assign(d.ui.patch, { mode: a, cont: '' }); jumpGrid(d, 'port', 'row', 0); jumpGrid(d, 'port', 'col', 0); return true
    case 'name': d.ui.sub = `name|${a}`; d.ui.entry = ''; return true
    case 'kbd-open': openKeyboard(d, `${d.ui.sub}|kbd`); return true
    case 'kbd-close': d.ui.sub = d.ui.sub.replace(/\|kbd$/, ''); return true
    case 'type': typeKey(d, a === '' ? '|' : a); return true
    case 'color': case 'icon': case 'template': case 'save-template': pressName(d, verb, a); return true
    // a text field with its own keyboard window; the question over everything
    case 'text': editText(d, btn.slice(5)); return true
    case 'over-ok': {
      const cmd = d.ui.over.split('|')[2]?.replaceAll('~', '|') ?? ''
      d.ui.over = ''
      pressMenu(d, cmd)
      return true
    }
    case 'lib': d.ui.sub = btn; d.ui.lib = 1; return true
    case 'lib-pick': case 'lib-store': case 'lib-update': case 'lib-recall': case 'lib-delete': pressLibrary(d, verb, a, a === 'sure'); return true
    case 'hide-icons': d.ui.hideIcons = !d.ui.hideIcons; return true
  }
  return false
}

/** The knobs of a menu over each of the twelve screen encoders, by parameter name (model/menuParams.ts). */
export function menuKnobs(s: S): string[][] {
  const [menu, page] = s.ui.popup.split('/')
  const at = (o: Record<number, string[]>) => Array.from({ length: 12 }, (_, i) => o[i] ?? [])
  if (s.ui.sub) return s.ui.sub.startsWith('lib|') ? at({ 3: ['lib-no'] }) : at({})
  if (menu === 'patch') return page === 'name' ? at({ 1: ['top-0'], 4: ['top-1'], 6: ['top-2'], 9: ['top-3'] }) : at({ 0: ['grid-row'], 10: ['grid-col'] })
  return at({})
}
