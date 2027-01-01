import { describe, expect, it } from 'vitest'
import { Buttons } from './buttons'
import { apply, createPanelState, cursorVisible, displayDark, holdPeaks, meterPieces, setupValue, STATUS, type Action, type Both } from './panel'
import { createRio3224D2State, deviceLabel, fmtFreq, fmtFreqHz, HPF_FREQS, parseRio3224D2State } from './state'

const start = (): Both => ({ dev: createRio3224D2State(), ui: createPanelState(0) })
const run = (s: Both, actions: Action[], t0 = 100) => actions.reduce((acc, a, i) => apply(acc, a, t0 + i), s)
const to = (s: Both, menu: string) => {
  let x = s
  while (x.ui.menu !== menu) x = apply(x, { type: 'menuNext' }, 50)
  return x
}

describe('factory state (OM p.24)', () => {
  it('starts with HA gain –6 dB, +48V off, HPF off at 80 Hz, GC off, UNIT ID Y001', () => {
    const d = createRio3224D2State()
    expect(d.ha).toHaveLength(32)
    expect(d.ha[0]).toEqual({ gain: -6, phantom: false, hpf: false, hpfFreq: HPF_FREQS.indexOf(80), gc: false, gcGain: -6 })
    expect(deviceLabel(d.setup)).toMatch(/^Y001-Yamaha-Rio3224-D2-[0-9a-f]{6}$/)
    expect(d.setup.brightness).toBe(70)
  })
  it('has 60 HPF frequencies from 20 to 600 Hz, shown as the manual shows them', () => {
    expect(HPF_FREQS).toHaveLength(60)
    expect([HPF_FREQS[0], HPF_FREQS[59]]).toEqual([20, 600])
    expect(fmtFreq(HPF_FREQS.indexOf(21.2))).toBe('21.2')
    expect(fmtFreq(HPF_FREQS.indexOf(106))).toBe('106')
    expect(fmtFreqHz(HPF_FREQS.indexOf(22.4))).toBe('22.4Hz')
  })
  it('reads back a saved state and repairs broken fields', () => {
    const d = createRio3224D2State()
    d.ha[3].gain = 40
    expect(parseRio3224D2State(JSON.parse(JSON.stringify(d)))).toEqual(d)
    const bad = parseRio3224D2State({ ha: [{ gain: 999 }], setup: { unitId: 'x', brightness: 33 } })
    expect(bad.ha[0].gain).toBe(-6)
    expect(bad.setup.unitId).toBe(1)
    expect(bad.setup.brightness).toBe(30)
  })
})

describe('menus (OM p.12)', () => {
  it('cycles METER → GAIN → 48V → HPF ON → HPF F → GC ON → SETUP → INFORMATION → METER', () => {
    let s = start()
    const seen = [s.ui.menu]
    for (let i = 0; i < 8; i++) seen.push((s = apply(s, { type: 'menuNext' }, 10)).ui.menu)
    expect(seen).toEqual(['METER', 'GAIN', '48V', 'HPF_ON', 'HPF_F', 'GC', 'SETUP', 'INFORMATION', 'METER'])
    expect(apply(start(), { type: 'menuPrev' }, 10).ui.menu).toBe('INFORMATION')
  })
})

describe('METER menu (OM p.13-14)', () => {
  it('moves over 32 inputs then 24 outputs; long press jumps to the first of every eight', () => {
    let s = run(start(), [{ type: 'inc' }, { type: 'inc' }])
    expect(s.ui.port).toBe(2)
    s = run(s, [{ type: 'incLong' }, { type: 'incLong' }])
    expect(s.ui.port).toBe(16)
    s = run(s, [{ type: 'decLong' }])
    expect(s.ui.port).toBe(8)
    s = run(s, Array(80).fill({ type: 'inc' }))
    expect(s.ui.port).toBe(55)
  })
  it('lights the selected port LEDs for one second', () => {
    const s = apply(start(), { type: 'inc' }, 500)
    expect(s.ui.flash).toEqual({ port: 1, until: 1500 })
  })
  it('sets the selected input HA gain with the encoder, –6…+66 dB', () => {
    let s = apply(start(), { type: 'turn', delta: 10 }, 10)
    expect(s.dev.ha[0].gain).toBe(4)
    s = apply(s, { type: 'turn', delta: 200 }, 20)
    expect(s.dev.ha[0].gain).toBe(66)
  })
  it('holds peaks; the encoder clears the selected port', () => {
    let ui = holdPeaks(createPanelState(), (p) => (p === 0 ? -10 : undefined))
    ui = holdPeaks(ui, (p) => (p === 0 ? -30 : undefined))
    expect(ui.peaks[0]).toBe(-10)
    const s = apply({ dev: createRio3224D2State(), ui }, { type: 'push' }, 10)
    expect(s.ui.peaks[0]).toBe(-Infinity)
  })
  it('meter pieces: > –60, > –18, ≥ –3 dBFS', () => {
    expect(meterPieces(-70)).toEqual([false, false, false])
    expect(meterPieces(-30)).toEqual([true, false, false])
    expect(meterPieces(-10)).toEqual([true, true, false])
    expect(meterPieces(-3)).toEqual([true, true, true])
  })
})

describe('HA menus (OM p.15-17)', () => {
  it('GAIN: the encoder changes the gain at once', () => {
    let s = to(start(), 'GAIN')
    s = run(s, [{ type: 'inc' }, { type: 'turn', delta: 3 }])
    expect(s.dev.ha[1].gain).toBe(-3)
  })
  it('+48V: the change flashes until the encoder is pressed; moving away discards it', () => {
    let s = to(start(), '48V')
    s = apply(s, { type: 'turn', delta: 1 }, 10)
    expect(s.ui.pending).toEqual({ key: 'phantom', value: true })
    expect(s.dev.ha[0].phantom).toBe(false)
    s = apply(s, { type: 'push' }, 20)
    expect(s.dev.ha[0].phantom).toBe(true)
    s = run(s, [{ type: 'turn', delta: -1 }, { type: 'inc' }])
    expect(s.ui.pending).toBeNull()
    expect(s.dev.ha[0].phantom).toBe(true)
  })
  it('GC ON keeps the gain set just before as compensation gain', () => {
    let s = to(start(), 'GAIN')
    s = apply(s, { type: 'turn', delta: 20 }, 10)
    s = to(s, 'GC')
    s = run(s, [{ type: 'turn', delta: 1 }, { type: 'push' }])
    expect(s.dev.ha[0]).toMatchObject({ gc: true, gcGain: 14 })
  })
  it('HPF F steps through the 60 frequencies', () => {
    let s = to(start(), 'HPF_F')
    s = apply(s, { type: 'turn', delta: 1 }, 10)
    expect(HPF_FREQS[s.dev.ha[0].hpfFreq]).toBe(85)
  })
  it('the status area is the last cursor position; the encoder opens and closes its details', () => {
    let s = to(start(), 'GAIN')
    s = run(s, Array(40).fill({ type: 'inc' }))
    expect(s.ui.port).toBe(STATUS)
    s = apply(s, { type: 'push' }, 500)
    expect(s.ui.detail).toBe('STATUS')
    s = apply(s, { type: 'push' }, 600)
    expect(s.ui.detail).toBeNull()
  })
})

describe('SETUP menu (OM p.18-19)', () => {
  it('changes a value only when the encoder is pressed', () => {
    let s = to(start(), 'SETUP')
    s = run(s, [{ type: 'inc' }, { type: 'inc' }, { type: 'turn', delta: 1 }])
    expect(setupValue(s.dev, s.ui, 2)).toBe('REDUNDANT')
    expect(s.dev.setup.secondaryPort).toBe(0)
    s = apply(s, { type: 'push' }, 900)
    expect(s.dev.setup.secondaryPort).toBe(1)
  })
  it('UNIT ID changes the Dante device label', () => {
    let s = to(start(), 'SETUP')
    s = run(s, [{ type: 'turn', delta: 4 }, { type: 'push' }])
    expect(deviceLabel(s.dev.setup).startsWith('Y005-')).toBe(true)
  })
  it('long press switches screens of four items', () => {
    let s = to(start(), 'SETUP')
    s = apply(s, { type: 'incLong' }, 10)
    expect(s.ui.setupItem).toBe(4)
  })
  it('INITIALIZE asks for confirmation', () => {
    let s = to(start(), 'GAIN')
    s = apply(s, { type: 'turn', delta: 30 }, 10)
    s = to(s, 'SETUP')
    s = run(s, [{ type: 'incLong' }, { type: 'incLong' }, { type: 'inc' }, { type: 'inc' }, { type: 'inc' }])
    expect(s.ui.setupItem).toBe(11)
    s = run(s, [{ type: 'turn', delta: 1 }, { type: 'push' }], 200) // HA PARAMETERS
    expect(s.ui.confirm).toEqual({ what: 1, ok: false })
    s = run(s, [{ type: 'inc' }, { type: 'push' }], 300)
    expect(s.dev.ha[0].gain).toBe(-6)
  })
})

describe('INFORMATION menu (OM p.21)', () => {
  it('opens an item with the encoder and scrolls by turning', () => {
    let s = to(start(), 'INFORMATION')
    s = run(s, [{ type: 'inc' }, { type: 'inc' }, { type: 'push' }, { type: 'turn', delta: 2 }])
    expect(s.ui.detail).toBe('LOG')
    expect(s.ui.scroll).toBe(2)
  })
})

describe('other functions (OM p.24)', () => {
  it('panel lock blocks the buttons and the encoder', () => {
    let s = apply(start(), { type: 'lock' }, 10)
    expect(s.dev.panelLock).toBe(true)
    s = run(s, [{ type: 'inc' }, { type: 'turn', delta: 5 }])
    expect(s.ui.port).toBe(0)
    expect(s.dev.ha[0].gain).toBe(-6)
  })
  it('power on with START UP MODE REFRESH restores factory HA values; RESUME keeps them', () => {
    let s = apply(start(), { type: 'turn', delta: 10 }, 10)
    s = apply(apply(s, { type: 'power' }, 20), { type: 'power' }, 30)
    expect(s.dev.ha[0].gain).toBe(-6)
    let r = start()
    r = { ...r, dev: { ...r.dev, setup: { ...r.dev.setup, startUpMode: 1 } } }
    r = apply(r, { type: 'turn', delta: 10 }, 10)
    r = apply(apply(r, { type: 'power' }, 20), { type: 'power' }, 30)
    expect(r.dev.ha[0].gain).toBe(4)
  })
  it('the cursor hides after 10 s; the display goes dark after DIMMER (3 min)', () => {
    const s = start()
    expect(cursorVisible(s.ui, 9_000)).toBe(true)
    expect(cursorVisible(s.ui, 10_000)).toBe(false)
    expect(displayDark(s.dev, s.ui, 179_000)).toBe(false)
    expect(displayDark(s.dev, s.ui, 180_000)).toBe(true)
    // the first press only wakes the display
    const w = apply(s, { type: 'inc' }, 200_000)
    expect(w.ui.port).toBe(0)
  })
})

describe('buttons → actions', () => {
  it('a short press is DEC / INC, a long one jumps', () => {
    const b = new Buttons()
    b.press('inc', 0)
    expect(b.release('inc', 100)).toEqual([{ type: 'inc' }])
    b.press('dec', 0)
    expect(b.release('dec', 1200)).toEqual([{ type: 'decLong' }])
  })
  it('DEC and INC together → next menu; held 1.5 s → previous menu', () => {
    const b = new Buttons()
    b.press('dec', 0)
    b.press('inc', 50)
    expect([...b.release('dec', 200), ...b.release('inc', 210)]).toEqual([{ type: 'menuNext' }])
    b.press('dec', 1000)
    b.press('inc', 1000)
    expect([...b.release('inc', 2600), ...b.release('dec', 2610)]).toEqual([{ type: 'menuPrev' }])
  })
  it('DEC held 1.5 s then INC → next menu; INC held then DEC → previous', () => {
    const b = new Buttons()
    b.press('dec', 0)
    expect(b.press('inc', 1600)).toEqual([{ type: 'menuNext' }])
    expect([...b.release('inc', 1700), ...b.release('dec', 1800)]).toEqual([])
    b.press('inc', 2000)
    expect(b.press('dec', 3600)).toEqual([{ type: 'menuPrev' }])
  })
  it('turning while both are held adjusts brightness and does not change menu', () => {
    const b = new Buttons()
    b.press('dec', 0)
    b.press('inc', 0)
    expect(b.turn(1, 1600)).toEqual([{ type: 'brightness', delta: 1 }])
    expect([...b.release('dec', 2000), ...b.release('inc', 2000)]).toEqual([])
  })
  it('DEC + INC + encoder held about 3 s → panel lock', () => {
    const b = new Buttons()
    b.press('dec', 0)
    b.press('inc', 0)
    b.press('enc', 0)
    expect(b.tick(2900)).toEqual([])
    expect(b.tick(3000)).toEqual([{ type: 'lock' }])
    expect([...b.release('dec', 3100), ...b.release('inc', 3100), ...b.release('enc', 3100)]).toEqual([])
  })
  it('the encoder switch pushes on release', () => {
    const b = new Buttons()
    b.press('enc', 0)
    expect(b.release('enc', 100)).toEqual([{ type: 'push' }])
  })
})

describe('HA READ ONLY (OM status bar)', () => {
  it('once a mixer syncs, the HA parameters stay as the mixer set them; SETUP still changes; a restart clears it', () => {
    let s = run(start(), [{ type: 'synced' }])
    expect(s.ui.haReadOnly).toBe(true)
    const gain = s.dev.ha[0].gain
    s = run(s, [{ type: 'turn', delta: 5 }]) // METER: the encoder would set HA gain
    expect(s.dev.ha[0].gain).toBe(gain)
    s = to(s, 'GAIN')
    s = run(s, [{ type: 'dec' }, { type: 'turn', delta: 3 }])
    expect(s.dev.ha.every((h) => h.gain === gain)).toBe(true)
    s = to(s, 'SETUP')
    const before = s.dev.setup
    s = run(s, [{ type: 'push' }, { type: 'turn', delta: 1 }, { type: 'push' }])
    expect(s.dev.setup).not.toEqual(before)
    s = run(s, [{ type: 'power' }, { type: 'power' }])
    expect(s.ui.haReadOnly).toBe(false)
  })
  it('a mixer with REMOTE ONLY off gives the head amps back to this panel', () => {
    const s = run(run(start(), [{ type: 'synced' }]), [{ type: 'synced', readOnly: false }])
    expect(s.ui.haReadOnly).toBe(false)
    expect(run(s, [{ type: 'synced', readOnly: false }]).ui).toBe(s.ui)
  })
})

describe('START UP MODE mute (OM p.18, p.20)', () => {
  it('REFRESH starts muted until a mixer sends its settings; RESUME and REFRESH w/o MUTE do not', () => {
    let s = run(start(), [{ type: 'power' }, { type: 'power' }])
    expect(s.ui.muted).toBe(true)
    s = apply(s, { type: 'synced' }, 500)
    expect(s.ui.muted).toBe(false)
    for (const mode of [1, 2]) {
      const d = { ...createRio3224D2State(), setup: { ...createRio3224D2State().setup, startUpMode: mode } }
      expect(run({ dev: d, ui: createPanelState(0) }, [{ type: 'power' }, { type: 'power' }]).ui.muted).toBe(false)
    }
  })
})

describe('IP ADDRESS, SUBNET MASK, DEFAULT GW with STATIC IP (OM p.19)', () => {
  const statik = (): Both => {
    const d = createRio3224D2State()
    return { dev: { ...d, setup: { ...d.setup, networkMode: 1 } }, ui: { ...createPanelState(0), menu: 'SETUP', setupItem: 5 } }
  }
  it('turning edits one number at a time, the switch moves on and the last press sets it', () => {
    let s = apply(statik(), { type: 'turn', delta: 1 }, 10)
    expect(setupValue(s.dev, s.ui, 5)).toBe('170.254.10.1')
    s = run(s, [{ type: 'push' }, { type: 'turn', delta: -4 }, { type: 'push' }, { type: 'push' }])
    expect(s.dev.setup.ip).toBe('169.254.10.1') // not set before the fourth number
    s = run(s, [{ type: 'turn', delta: 9 }, { type: 'push' }], 200)
    expect(s.dev.setup.ip).toBe('170.250.10.10')
  })
  it('moving the cursor drops the change; with AUTO the address is only shown', () => {
    const s = run(statik(), [{ type: 'turn', delta: 1 }, { type: 'inc' }])
    expect(s.dev.setup.ip).toBe('169.254.10.1')
    const auto = apply({ ...statik(), dev: createRio3224D2State() }, { type: 'turn', delta: 1 }, 10)
    expect(setupValue(auto.dev, auto.ui, 5)).toBe('169.254.10.1')
  })
})
