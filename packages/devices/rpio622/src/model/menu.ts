// The RPio622's LCD and its four keys (Owner's Manual p.8-9, 16-17; the pictures of the screens: RIVAGE PM7 System
// Setup Guide p.36). Pure: the front panel calls press / release and, while a key is held, tick.
// TODO(verify), in neither manual: the words of Fan Spd, the ranges of Brightns and Contrast, the F/W Ver. number (left
// blank), how long ▲ and ▼ are held for the lock printed between them (here as long as Initialz's ENTER).

import { createRpio622State, LEVEL_MAX, UNIT_MAX, type Rpio622State } from './state'

export type MenuKey = 'menu' | 'enter' | 'up' | 'down'
export const ITEMS = ['Unit ID', 'Fan Spd', 'Brightns', 'Contrast', 'FaultOut', 'F/W Ver.', 'Initialz'] as const
export const HOLD_MS = 2000

export interface RpioUi {
  page: 'top' | 'list' | 'edit'
  item: number
  /** The value on an edit screen, not yet confirmed. */
  value: number
  /** Which of the messages the top screen shows. */
  alert: number
  lock: boolean
  /** Keys held down, since when. */
  down: Partial<Record<MenuKey, number>>
}
export const initialUi: RpioUi = { page: 'top', item: 0, value: 0, alert: 0, lock: false, down: {} }

export type Screen =
  | { kind: 'off' }
  | { kind: 'top'; text: string }
  | { kind: 'error'; lines: string[] }
  | { kind: 'list'; now: string; next: string }
  | { kind: 'edit'; title: string; text: string }
  | { kind: 'init' }

/** 1-8 are M1-M8 (the main network, all a CSD-R7 knows), 9-16 are S1-S8. */
export const unitName = (n: number): string => (n <= 8 ? `M${n}` : `S${n - 8}`)

/** The messages of the Message List (OM p.17) that apply. The unit has nothing else that can fail here. */
export function alerts(s: Rpio622State): string[][] {
  if (!s.power) return []
  const id = unitName(s.unitId)
  return [...(s.powerA ? [] : [[`${id}[ERR P01]`, 'POWER A OFF']]), ...(s.powerB ? [] : [[`${id}[ERR P02]`, 'POWER B OFF']])]
}

interface Setting { min: number; max: number; get: (s: Rpio622State) => number; set: (s: Rpio622State, v: number) => Rpio622State; text: (v: number) => string }
const SETTINGS: Partial<Record<(typeof ITEMS)[number], Setting>> = {
  'Unit ID': { min: 1, max: UNIT_MAX, get: (s) => s.unitId, set: (s, v) => ({ ...s, unitId: v }), text: unitName },
  'Fan Spd': { min: 0, max: 1, get: (s) => Number(s.fanHigh), set: (s, v) => ({ ...s, fanHigh: v === 1 }), text: (v) => (v ? 'High' : 'Low') },
  Brightns: { min: 1, max: LEVEL_MAX, get: (s) => s.brightness, set: (s, v) => ({ ...s, brightness: v }), text: String },
  Contrast: { min: 1, max: LEVEL_MAX, get: (s) => s.contrast, set: (s, v) => ({ ...s, contrast: v }), text: String },
  FaultOut: { min: 0, max: 1, get: (s) => Number(s.faultYellow), set: (s, v) => ({ ...s, faultYellow: v === 1 }), text: (v) => (v ? 'Y&R' : 'Red') },
}

export function screen(s: Rpio622State, ui: RpioUi): Screen {
  if (!s.power) return { kind: 'off' }
  const item = ITEMS[ui.item]
  if (ui.page === 'list') return { kind: 'list', now: item, next: ITEMS[ui.item + 1] ?? '' }
  if (ui.page === 'edit') return item === 'Initialz' ? { kind: 'init' } : { kind: 'edit', title: item, text: SETTINGS[item]?.text(ui.value) ?? '----' }
  const list = alerts(s)
  return list.length ? { kind: 'error', lines: list[((ui.alert % list.length) + list.length) % list.length] } : { kind: 'top', text: unitName(s.unitId) }
}

type Both = { state: Rpio622State; ui: RpioUi }
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function press(state: Rpio622State, before: RpioUi, key: MenuKey, now: number): Both {
  const ui = { ...before, down: { ...before.down, [key]: now } }
  const step = key === 'up' ? 1 : key === 'down' ? -1 : 0
  // ▲ and ▼ together are the lock, not two steps
  if (!state.power || ui.lock || (step && ui.down.up !== undefined && ui.down.down !== undefined)) return { state, ui }
  const item = ITEMS[ui.item]
  const set = SETTINGS[item]
  const to = (change: Partial<RpioUi>): Both => ({ state, ui: { ...ui, ...change } })
  if (key === 'menu') return to({ page: ui.page === 'top' || item === 'Initialz' && ui.page === 'edit' ? 'list' : 'top', ...(ui.page === 'top' && { item: 0 }) })
  if (ui.page === 'top') return step ? to({ alert: ui.alert + 1 }) : { state, ui }
  if (ui.page === 'list') return step ? to({ item: clamp(ui.item - step, 0, ITEMS.length - 1) }) : to({ page: 'edit', value: set?.get(state) ?? 0 })
  if (item === 'Initialz') return step ? to({ page: 'list' }) : { state, ui }
  if (step) return to({ value: set ? clamp(ui.value + step, set.min, set.max) : 0 })
  return { state: set && set.get(state) !== ui.value ? set.set(state, ui.value) : state, ui: { ...ui, page: 'list' } }
}

export function release(state: Rpio622State, ui: RpioUi, key: MenuKey, _now: number): Both {
  const { [key]: _gone, ...down } = ui.down
  return { state, ui: { ...ui, down } }
}

/** While keys are held: ENTER on Initialz restores the factory settings, ▲ + ▼ lock or unlock the keys. */
export function tick(state: Rpio622State, ui: RpioUi, now: number): Both {
  const held = (k: MenuKey) => ui.down[k] !== undefined && now - ui.down[k] >= HOLD_MS
  if (!state.power) return { state, ui }
  if (held('up') && held('down')) return { state, ui: { ...ui, lock: !ui.lock, down: {} } }
  if (!ui.lock && ui.page === 'edit' && ITEMS[ui.item] === 'Initialz' && held('enter')) {
    // the switches are hardware, and the head amps belong to the console
    const { power, powerA, powerB, master48v, ha } = state
    return { state: { ...createRpio622State(), power, powerA, powerB, master48v, ha }, ui: initialUi }
  }
  return { state, ui }
}
