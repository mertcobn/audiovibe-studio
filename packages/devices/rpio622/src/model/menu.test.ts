import { describe, expect, it } from 'vitest'
import { alerts, HOLD_MS, initialUi, press, release, screen, tick, unitName, type MenuKey, type RpioUi } from './menu'
import { createRpio622State, type Rpio622State } from './state'

/** Presses and lets go, one key after another. */
function keys(list: MenuKey[], state: Rpio622State = createRpio622State(), ui: RpioUi = initialUi) {
  for (const k of list) {
    ({ state, ui } = press(state, ui, k, 0));
    ({ state, ui } = release(state, ui, k, 0))
  }
  return { state, ui }
}

describe('front LCD (RPio622 OM p.8-9, RIVAGE PM7 System Setup Guide p.36)', () => {
  it('shows the unit ID, then the menu with a cursor', () => {
    const s = createRpio622State()
    expect(screen(s, initialUi)).toEqual({ kind: 'top', text: 'M1' })
    expect(screen(s, keys(['menu']).ui)).toEqual({ kind: 'list', now: 'Unit ID', next: 'Fan Spd' })
    expect(screen(s, keys(['menu', 'down', 'down', 'down', 'down', 'down', 'down', 'down']).ui)).toEqual({ kind: 'list', now: 'Initialz', next: '' })
    expect(screen(s, keys(['menu', 'menu']).ui).kind).toBe('top')
  })
  it('a unit ID counts only after ENTER; MENU leaves it as it was', () => {
    const chosen = keys(['menu', 'enter', 'up', 'up'])
    expect(screen(chosen.state, chosen.ui)).toEqual({ kind: 'edit', title: 'Unit ID', text: 'M3' })
    expect(chosen.state.unitId).toBe(1)
    expect(keys(['enter'], chosen.state, chosen.ui).state.unitId).toBe(3)
    const left = keys(['menu'], chosen.state, chosen.ui)
    expect([left.state.unitId, screen(left.state, left.ui)]).toEqual([1, { kind: 'top', text: 'M1' }])
  })
  it('IDs run M1-M8, S1-S8', () => {
    expect([1, 8, 9, 16].map(unitName)).toEqual(['M1', 'M8', 'S1', 'S8'])
    const s = keys(['menu', 'enter', ...Array<MenuKey>(20).fill('up'), 'enter']).state
    expect(s.unitId).toBe(16)
  })
  it('every setting of the menu changes its value', () => {
    const set = (steps: number, k: MenuKey) => keys(['menu', ...Array<MenuKey>(steps).fill('down'), 'enter', k, 'enter']).state
    expect(set(1, 'up').fanHigh).toBe(true)
    expect(set(2, 'up').brightness).toBe(6)
    expect(set(3, 'down').contrast).toBe(4)
    expect(set(4, 'up').faultYellow).toBe(true)
  })
  it('Initialz: ENTER held two seconds puts the factory settings back, any other key leaves', () => {
    const start = { ...createRpio622State(), unitId: 5, brightness: 9, master48v: false }
    const open = keys(['menu', 'down', 'down', 'down', 'down', 'down', 'down', 'enter'], start)
    expect(screen(open.state, open.ui).kind).toBe('init')
    expect(screen(start, keys(['up'], open.state, open.ui).ui).kind).toBe('list')
    const down = press(open.state, open.ui, 'enter', 1000)
    expect(tick(down.state, down.ui, 1000 + HOLD_MS - 1).state.unitId).toBe(5)
    const done = tick(down.state, down.ui, 1000 + HOLD_MS)
    // the switches are hardware: they stay where they are
    expect([done.state.unitId, done.state.brightness, done.state.master48v]).toEqual([1, 5, false])
  })
  it('▲ and ▼ together lock the keys and unlock them', () => {
    const both = (s: Rpio622State, ui: RpioUi) => { const a = press(s, ui, 'up', 0); const b = press(a.state, a.ui, 'down', 0); return tick(b.state, b.ui, HOLD_MS) }
    let r = both(createRpio622State(), initialUi)
    expect(r.ui.lock).toBe(true)
    r = keys(['menu'], r.state, { ...r.ui, down: {} })
    expect(screen(r.state, r.ui).kind).toBe('top')
    expect(both(r.state, r.ui).ui.lock).toBe(false)
  })
  it('one supply off: the message of the list, yellow (OM p.17); with both off the unit is dark', () => {
    const s = { ...createRpio622State(), powerB: false }
    expect(alerts(s)).toEqual([['M1[ERR P02]', 'POWER B OFF']])
    expect(screen(s, initialUi)).toEqual({ kind: 'error', lines: ['M1[ERR P02]', 'POWER B OFF'] })
    expect(screen({ ...s, power: false, powerA: false }, initialUi)).toEqual({ kind: 'off' })
  })
})
