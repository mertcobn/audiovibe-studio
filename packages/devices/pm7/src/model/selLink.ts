// SEL LINK (OM p.79-80, 354): the channel selected on each screen and the [SEL] keys of each bay, which go together as far as
// PREFERENCES links them. `selected` is the one of bay R's keys and the Selected Channel section; a part that is not linked with
// it keeps its own in `ui.sels`.

import type { Draft } from 'immer'
import type { Pm7State } from './state'
import { SELECTABLE } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
/** Screen L, screen C, keys of bay L, keys of bay C: their places in `ui.sels`; then bay R with the section, and the external screen. */
const [SCREEN_L, SCREEN_C, KEYS_L, KEYS_C, SECTION, EXTERNAL] = [0, 1, 2, 3, 4, 5]
export type SelLink = 'selScrL' | 'selScrC' | 'selLC' | 'selCR' | 'selExt'
const LINKS: [SelLink, number, number][] = [['selScrL', SCREEN_L, KEYS_L], ['selScrC', SCREEN_C, KEYS_C], ['selLC', KEYS_L, KEYS_C], ['selCR', KEYS_C, SECTION], ['selExt', SECTION, EXTERNAL]]

/** Everything linked with a part, itself included. */
function linkedWith(s: S, part: number): number[] {
  const all = [part]
  for (const at of all) for (const [key, a, b] of LINKS) if (s.prefs[key] && (a === at || b === at)) { const to = a === at ? b : a; if (!all.includes(to)) all.push(to) }
  return all
}
const read = (s: S, part: number) => { const own = s.ui.sels[part]; return part >= SECTION || !SELECTABLE.includes(own) || linkedWith(s, part).includes(SECTION) ? s.selected : own }
function write(d: D, part: number, id: string): void {
  if (!SELECTABLE.includes(id)) return
  const all = linkedWith(d, part)
  if (all.includes(SECTION)) d.selected = id
  else for (const k of all) if (k < SECTION) d.ui.sels[k] = id
}
const keysOf = (bay: number) => [KEYS_L, KEYS_C][bay] ?? SECTION
const screenOf = (bay: number) => (bay > 1 ? SECTION : bay)

export const screenSel = (s: S, bay: number) => read(s, screenOf(bay))
/** `bay` -1: the master faders, which follow bay R beside them. */
export const keySel = (s: S, bay: number) => read(s, keysOf(bay))
export const selectByKey = (d: D, bay: number, id: string) => write(d, keysOf(bay), id)
export const selectOnScreen = (d: D, bay: number, id: string) => write(d, screenOf(bay), id)

/** A LINK button. Linked again, screens follow the keys and the keys follow the section. */
export function toggleSelLink(d: D, link: string): void {
  const at = LINKS.find(([key]) => key === link)
  if (!at) return
  const now = [SCREEN_L, SCREEN_C, KEYS_L, KEYS_C].map((part) => read(d, part))
  d.prefs[at[0]] = !d.prefs[at[0]]
  d.ui.sels = now
  for (const part of [KEYS_L, KEYS_C]) write(d, part, linkedWith(d, part).includes(SECTION) ? d.selected : now[part])
}
/** The part's colour group: 'section', 'l', 'c', or '' alone. */
export function linkGroup(s: S, part: 'screenL' | 'screenC' | 'keysL' | 'keysC'): 'section' | 'l' | 'c' | '' {
  const all = linkedWith(s, { screenL: SCREEN_L, screenC: SCREEN_C, keysL: KEYS_L, keysC: KEYS_C }[part])
  return all.includes(SECTION) ? 'section' : all.includes(SCREEN_L) ? 'l' : all.includes(SCREEN_C) ? 'c' : ''
}

/** The state as a bay's screen shows it: `selected` is the channel selected there. */
export function onBay(s: Pm7State, bay: number): Pm7State {
  const id = screenSel(s, bay)
  return id === s.selected ? s : { ...s, selected: id }
}
/** What is done on a bay's screen is done to the channel selected there. */
export function onScreen(d: D, bay: number, act: () => void): void {
  const id = screenSel(d, bay)
  if (linkedWith(d, screenOf(bay)).includes(SECTION)) return act()
  const section = d.selected
  d.selected = id
  act()
  const next = d.selected
  d.selected = section
  selectOnScreen(d, bay, next)
}
