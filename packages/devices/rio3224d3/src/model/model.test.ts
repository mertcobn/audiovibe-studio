import { describe, expect, it } from 'vitest'
import { Keys, LOCK_MS, LONG_MS } from './keys'
import {
  apply,
  BOOT_MS,
  createPanelState,
  functionName,
  meterFill,
  SETUP_PAGES,
  statusIcons,
  type Action,
  type Both,
  type Key,
} from './panel'
import { createRio3224D3State, homeLabel, parseRio3224D3State, PHONES_L } from './state'

const T0 = 1_000_000
const start = (): Both => ({ dev: createRio3224D3State(), ui: createPanelState(T0) })
let t = T0
const run = (s: Both, ...acts: Action[]) => acts.reduce((x, a) => apply(x, a, (t += 10)), s)
const key = (k: Key, long = false): Action => ({ type: 'key', key: k, long })
const turn = (delta: number): Action => ({ type: 'turn', delta })

describe('factory state (RM p.32)', () => {
  it('has the factory values', () => {
    const d = createRio3224D3State()
    expect(d.active48v).toBe(false) // shipped OFF (RM p.10)
    expect(d.ha[0]).toMatchObject({ gain: -6, phantom: false, hpf: false, gc: false, gcGain: -6 })
    expect(d.out[0]).toEqual({ gain: 0, phase: false, delay: false, delayMs: 0 })
    expect(d.phones).toEqual({ l: '-', r: 'MONO' })
    expect(d.setup).toMatchObject({ unitId: 1, startUp: 0, secPort: 0, fanSpeed: 0, brightness: 20, contrast: 10, ledColor: 1, ledAction: 2, dimmer: 1, impedance: 0 })
    expect(d.nwPort).toMatchObject({ mode: 1, ip: '192.168.0.2', subnet: '255.255.255.0', gateway: '192.168.0.1' })
    expect(d.dantePort.mode).toBe(0)
    expect(homeLabel(d.setup).startsWith('Yamaha-Rio')).toBe(true)
  })

  it('repairs a broken saved state', () => {
    const d = parseRio3224D3State({ ha: [{ gain: 999, phantom: 'yes' }], setup: { brightness: 50, unitId: 5 }, phones: { l: 'IN3', r: 'nope' }, functions: ['SETUP/P2', 4] })
    expect(d.ha[0].gain).toBe(-6)
    expect(d.ha[0].phantom).toBe(false)
    expect(d.setup.brightness).toBe(20)
    expect(d.setup.unitId).toBe(5)
    expect(d.phones).toEqual({ l: 'IN3', r: 'MONO' })
    expect(d.functions).toEqual(['SETUP/P2'])
    expect(parseRio3224D3State(null)).toEqual(createRio3224D3State())
  })
})

describe('screens', () => {
  it('MENU/HOME opens MENU TOP from home and goes home from anywhere else', () => {
    let s = run(start(), key('mh'))
    expect(s.ui.screen.kind).toBe('MENU')
    s = run(s, key('enc'))
    expect(s.ui.screen).toMatchObject({ kind: 'PAGE', menu: 'SETUP', page: 0 })
    s = run(s, key('mh'))
    expect(s.ui.screen.kind).toBe('HOME')
  })

  it('PHONES/METER cycles PHONES, IN 1-8 … 25-32, OUT 1-8, 9-16, AES 1-8 (RM p.16)', () => {
    let s = start()
    const seen: string[] = []
    for (let i = 0; i < 9; i++) {
      s = run(s, key('pm'))
      seen.push(s.ui.screen.kind === 'METER' ? `M${s.ui.screen.page}` : s.ui.screen.kind)
    }
    expect(seen).toEqual(['PHONES', 'M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'PHONES'])
  })

  it('turning on a meter screen past channel 8 goes to the next screen and identifies the port', () => {
    let s = run(start(), key('pm'), key('pm'))
    s = run(s, ...Array.from({ length: 8 }, () => turn(1)))
    expect(s.ui.meterSel).toBe(8)
    expect(s.ui.screen).toEqual({ kind: 'METER', page: 1 })
    expect(s.ui.identify?.port).toBe(8)
  })

  it('edits INPUT parameters from METER IN: turn changes at once, the switch moves on (RM p.26)', () => {
    let s = run(start(), key('pm'), key('pm'), turn(2), key('enc'))
    expect(s.ui.screen).toMatchObject({ kind: 'EDIT', port: 2, param: 0 })
    s = run(s, turn(10))
    expect(s.dev.ha[2].gain).toBe(4)
    s = run(s, key('enc'), turn(1)) // 48V ON
    expect(s.dev.ha[2].phantom).toBe(true)
    s = run(s, key('enc'), key('enc'), key('enc'), turn(1)) // GC ON
    expect(s.dev.ha[2]).toMatchObject({ gc: true, gcGain: 4 })
    s = run(s, key('enc'), turn(-3), key('enc'), key('enc'), key('enc'), key('enc'), turn(-1)) // gain 1, GC OFF → gain back to 4
    expect(s.dev.ha[2]).toMatchObject({ gc: false, gain: 4 })
    s = run(s, key('bk'))
    expect(s.ui.screen).toEqual({ kind: 'METER', page: 0 })
  })

  it('edits OUTPUT parameters from METER OUT (RM p.27)', () => {
    let s = run(start(), ...Array.from({ length: 6 }, () => key('pm')), key('enc'))
    expect(s.ui.screen).toMatchObject({ kind: 'EDIT', port: 32 })
    s = run(s, turn(-5), key('enc'), turn(1), key('enc'), turn(1), key('enc'), turn(12))
    expect(s.dev.out[0]).toEqual({ gain: -5, phase: true, delay: true, delayMs: 12 })
  })

  it('PHONES: turning picks the source at once, holding the switch changes L/R, ON/OFF waits for the switch', () => {
    let s = run(start(), key('pm'), turn(1))
    expect(s.dev.phones.l).toBe(PHONES_L[1])
    s = run(s, key('enc', true), turn(3))
    expect(s.ui.phonesSide).toBe('R')
    expect(s.dev.phones.r).toBe('IN3')
    s = run(s, key('enc'), key('enc'), turn(1))
    expect(s.dev.ha[2].phantom).toBe(false)
    expect(s.ui.screen).toMatchObject({ kind: 'EDIT', pending: true })
    s = run(s, key('enc'))
    expect(s.dev.ha[2].phantom).toBe(true)
  })

  it('SETUP pages wrap, a value is confirmed with the switch and kept with Back', () => {
    let s = run(start(), key('mh'), key('enc'), turn(-1))
    expect(s.ui.screen).toMatchObject({ page: SETUP_PAGES.length - 1 })
    s = run(s, turn(1), turn(1)) // START UP
    s = run(s, key('enc'), turn(1), key('bk'))
    expect(s.dev.setup.startUp).toBe(0)
    s = run(s, key('enc'), turn(2), key('enc'))
    expect(s.dev.setup.startUp).toBe(2)
  })

  it('INITIALIZE asks, initializes, then asks to reboot (RM p.30-31)', () => {
    let s = run(start(), key('mh'), key('enc'), turn(-1), key('enc'), turn(1), key('enc'))
    expect(s.ui.popup).toMatchObject({ kind: 'ask', lines: ['CURRENT PARAMETERS', 'INITIALIZE?'] })
    s = { ...s, dev: { ...s.dev, ha: s.dev.ha.map((h) => ({ ...h, gain: 30 })) } }
    s = run(s, turn(-1), key('enc'))
    expect(s.dev.ha[0].gain).toBe(-6)
    expect(s.ui.popup).toMatchObject({ lines: ['INITIALIZE DONE.', 'REBOOT?'] })
    s = run(s, key('enc'))
    expect(s.ui.bootUntil).toBeGreaterThan(t)
  })

  it('CONTROL: IP address is edited octet by octet in STATIC IP mode only', () => {
    let s = run(start(), key('mh'), turn(1), key('enc'), turn(1), key('enc'))
    expect(s.ui.ipEdit).toEqual({ octet: 0, values: [192, 168, 0, 2] })
    s = run(s, turn(-2), key('enc'), key('enc'), key('enc'), turn(8), key('enc'))
    expect(s.dev.nwPort.ip).toBe('190.168.0.10')
    s = run(s, turn(1), turn(1), turn(1), turn(1), key('enc')) // DANTE PORT IP ADDRESS: DHCP, read only
    expect(s.ui.ipEdit).toBeNull()
  })

  it('FUNCTION: hold on a screen to assign, press to recall, hold on home for the list (RM p.18)', () => {
    let s = run(start(), key('mh'), key('enc'), turn(1))
    expect(functionName(s.ui, s.dev)).toBe('SETUP/P2')
    s = run(s, key('fn', true))
    expect(s.ui.popup).toMatchObject({ lines: ['MENU', 'SETUP', 'PAGE:2'], buttons: ['OK', 'CANCEL'] })
    s = run(s, key('enc'))
    expect(s.dev.functions).toEqual(['SETUP/P2'])
    expect(s.ui.screen.kind).toBe('FLIST')
    s = run(s, key('mh'), key('fn'))
    expect(s.ui.screen).toMatchObject({ kind: 'PAGE', menu: 'SETUP', page: 1 })
    s = run(s, key('mh'), key('fn', true), key('enc'), key('enc')) // REMOVE
    expect(s.dev.functions).toEqual([])
    s = run(s, key('mh'), key('mh'), key('fn', true)) // MENU TOP cannot be assigned
    expect(s.ui.popup).toMatchObject({ lines: ['CANNOT ADD', 'THIS SCREEN', 'TO LIST!'] })
  })

  it('home status bar shows DAISY CHAIN and lets the encoder pick an icon to explain it', () => {
    let s = start()
    expect(statusIcons(s.dev, s.ui)).toEqual(['DAISY CHAIN'])
    s = run(s, turn(1), key('enc'))
    expect(s.ui.popup).toEqual({ kind: 'icon', icon: 'DAISY CHAIN' })
    s = run(s, key('bk'))
    expect(s.ui.popup).toBeNull()
  })
})

describe('keys (timing)', () => {
  it('long press of PHONES/METER, FUNCTION, encoder; short press on release', () => {
    const k = new Keys()
    expect(k.press('pm', 0)).toEqual([])
    expect(k.tick(LONG_MS - 1)).toEqual([])
    expect(k.tick(LONG_MS)).toEqual([{ type: 'key', key: 'pm', long: true }])
    expect(k.release('pm', LONG_MS + 50)).toEqual([])
    k.press('fn', 2000)
    expect(k.release('fn', 2100)).toEqual([{ type: 'key', key: 'fn' }])
  })

  it('MENU/HOME held opens Contrast/Brightness; the encoder then edits it; release closes', () => {
    const k = new Keys()
    k.press('mh', 0)
    expect(k.tick(LONG_MS)).toEqual([{ type: 'cbOpen' }])
    expect(k.turn(2)).toEqual([{ type: 'cbTurn', delta: 2 }])
    k.press('enc', 1100)
    expect(k.release('enc', 1200)).toEqual([{ type: 'cbNext' }])
    expect(k.release('mh', 1300)).toEqual([{ type: 'cbClose' }])
    expect(k.turn(1)).toEqual([{ type: 'turn', delta: 1 }])
  })

  it('MENU/HOME + Back held 3 s locks', () => {
    const k = new Keys()
    k.press('mh', 0)
    k.press('bk', 100)
    expect(k.tick(1500)).toEqual([])
    expect(k.tick(100 + LOCK_MS)).toEqual([{ type: 'lock' }])
    expect(k.release('mh', 3500)).toEqual([])
    expect(k.release('bk', 3500)).toEqual([])
  })

  it('panel lock blocks operation and Contrast popup resets contrast and brightness', () => {
    let s = run(start(), { type: 'lock' })
    expect(s.dev.panelLock).toBe(true)
    s = run(s, key('mh'))
    expect(s.ui.screen.kind).toBe('HOME')
    s = run(s, { type: 'lock' })
    expect(s.dev.panelLock).toBe(false)
    s = { ...s, dev: { ...s.dev, setup: { ...s.dev.setup, contrast: 3, brightness: 5 } } }
    s = run(s, { type: 'cbOpen' })
    expect(s.dev.setup).toMatchObject({ contrast: 10, brightness: 20 })
    s = run(s, { type: 'cbTurn', delta: -4 }, { type: 'cbNext' }, { type: 'cbTurn', delta: -1 }, { type: 'cbClose' })
    expect(s.dev.setup).toMatchObject({ contrast: 6, brightness: 19 })
    expect(s.ui.popup).toBeNull()
  })
})

describe('power', () => {
  it('REFRESH with MUTE: starts muted with initialized HA; RESUME keeps the settings', () => {
    let s = start()
    s = { ...s, dev: { ...s.dev, ha: s.dev.ha.map((h) => ({ ...h, gain: 20 })) } }
    s = run(s, { type: 'power' }, { type: 'power' })
    expect(s.dev.ha[0].gain).toBe(-6)
    expect(s.ui.muted).toBe(true)
    expect(statusIcons(s.dev, s.ui)).toContain('MUTE')
    s = run(s, { type: 'synced' })
    expect(s.ui.muted).toBe(false)
    s = { ...s, dev: { ...s.dev, setup: { ...s.dev.setup, startUp: 1 }, ha: s.dev.ha.map((h) => ({ ...h, gain: 20 })) } }
    s = run(s, { type: 'power' }, { type: 'power' })
    expect(s.dev.ha[0].gain).toBe(20)
    expect(s.ui.muted).toBe(false)
  })

  it('switching on with FUNCTION + MENU/HOME + Back held restores the factory settings (RM p.30)', () => {
    let s = start()
    s = { ...s, dev: { ...s.dev, panelLock: true, setup: { ...s.dev.setup, unitId: 9 } } }
    s = run(s, { type: 'power' }, { type: 'power', held: { fn: true, mh: true, bk: true } })
    expect(s.dev.setup.unitId).toBe(1)
    expect(s.dev.panelLock).toBe(false)
    expect(s.ui.popup).toMatchObject({ kind: 'ask', buttons: ['OK'] })
  })

  it('does nothing while the unit boots', () => {
    let s = run(start(), { type: 'power' }, { type: 'power' })
    const booting = s
    s = apply(s, key('mh'), t + 10)
    expect(s).toBe(booting)
    s = apply(s, key('mh'), t + BOOT_MS + 10)
    expect(s.ui.screen.kind).toBe('MENU')
  })
})

describe('meter scale', () => {
  it('maps the marks 0, -6, -12, -18, -24, -40 evenly', () => {
    expect(meterFill(0)).toBe(1)
    expect(meterFill(-6)).toBeCloseTo(5 / 6)
    expect(meterFill(-40)).toBeCloseTo(1 / 6)
    expect(meterFill(-70)).toBe(0)
    expect(meterFill(undefined)).toBe(0)
  })
})

describe('REMOTE ONLY (RM p.34)', () => {
  it('set by the mixer: the icon shows, INPUT and OUTPUT parameters only read, SETUP stays; a power cycle ends it', () => {
    const on = run(start(), { type: 'remoteOnly', on: true })
    expect(statusIcons(on.dev, on.ui)).toContain('REMOTE ONLY')
    const edit = (s: Both, port: number): Both => ({ ...s, ui: { ...s.ui, popup: null, screen: { kind: 'EDIT', port, param: 1, pending: null, from: 'METER' } as never } })
    for (const port of [0, 32]) {
      const s = run(edit(on, port), turn(3))
      expect(s.dev).toBe(on.dev)
      expect(s.ui.popup).toMatchObject({ kind: 'msg', lines: ['REMOTE ONLY'] })
      expect(run(edit(run(on, { type: 'remoteOnly', on: false }), port), turn(3)).dev).not.toBe(on.dev)
    }
    expect(run(on, { type: 'power' }, { type: 'power' }).ui.remoteOnly).toBe(false)
  })
})
