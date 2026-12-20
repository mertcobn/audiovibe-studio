// The DM7 screens and menus against the reference manual (RM): the toolbar (p.52), the menu bar (p.52),
// each screen's tabs, the UTILITY HOME buttons (p.285) and the PATCH screen (p.159-168).

import { describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import { createDm7State, type Dm7State } from './model/state'
import { channelPort, INPUT_CATEGORIES } from './model/patch'
import {
  clearPatch, closeScreen, MENU_BAR, openPick, openScreen, OUTPUT_PORTS, PATCH_TAB, patchRows, pickCategory, pickPort,
  PICK_PORTS, SCREENS, scrollPatch, setSeq, setTab, toggleMenu, TOOLBAR, UTILITY_HOME, outputRows,
  answerSteal, gridPortOf, gridTouch, openGrid, toggleInputB, startCont, turnCont, endCont,
} from './ui/screen/specs'

const edit = (s: Dm7State, f: (d: Draft<Dm7State>) => void) => produce(s, f)

describe('toolbar and menu bar (RM p.52)', () => {
  it('toolbar: Scene, Meter, Patch, Rack, then the menu button', () => {
    expect(TOOLBAR.map((t) => t.label)).toEqual(['Scene', 'Meter', 'Patch', 'Rack'])
  })

  it('menu bar: Setup, Patch, Rack, I/O Device, Recorder, Live Rec, Monitor, Ch Job', () => {
    expect(MENU_BAR.map((t) => t.label)).toEqual(['Setup', 'Patch', 'Rack', 'I/O Device', 'Recorder', 'Live Rec', 'Monitor', 'Ch Job'])
  })

  it('UTILITY HOME buttons (p.285)', () => {
    expect(UTILITY_HOME).toEqual(['User Defined Keys', 'Monitor', 'Scene List', 'Assist (Beta)', 'Save/Load', 'Loudness Meter', 'System', 'Manual'])
  })

  it('every toolbar and menu bar button opens a screen that has a title and tabs', () => {
    for (const b of [...TOOLBAR, ...MENU_BAR]) {
      expect(SCREENS[b.id].title.length).toBeGreaterThan(0)
      expect(SCREENS[b.id].tabs.length).toBeGreaterThan(0)
    }
  })
})

describe('screen tabs (RM chapter per screen)', () => {
  it('PATCH p.161: Input Ch, Output Ch, Output Port, Recording, Sub In', () => {
    expect(SCREENS.patch.tabs).toEqual(['Input Ch', 'Output Ch', 'Output Port', 'Recording', 'Sub In'])
  })
  it('RACK p.245: Premium, FX, EQ', () => expect(SCREENS.rack.tabs).toEqual(['Premium', 'FX', 'EQ']))
  it('MONITOR p.225-244: MONITOR, CUE, OSCILLATOR, TALKBACK', () => expect(SCREENS.monitor.tabs).toEqual(['MONITOR', 'CUE', 'OSCILLATOR', 'TALKBACK']))
  it('METER p.382: Input, Output, DCA', () => expect(SCREENS.meter.tabs).toEqual(['Input', 'Output', 'DCA']))
  it('CH JOB p.214-224', () => expect(SCREENS.chjob.tabs).toEqual(['DCA GROUP ASSIGN', 'MUTE GROUP ASSIGN', 'CH LINK', 'CH COPY', 'CH DEFAULT', 'CH MOVE']))
})

describe('opening and closing', () => {
  it('a menu bar button opens its screen and shuts the menu; × returns to SELECTED CHANNEL VIEW', () => {
    let s = edit(createDm7State(), toggleMenu)
    expect(s.ui.menu).toBe(true)
    s = edit(s, (d) => openScreen(d, 'monitor'))
    expect(s.ui).toMatchObject({ screen: 'monitor', tab: 0, menu: false })
    s = edit(s, (d) => setTab(d, 3))
    expect(s.ui.tab).toBe(3)
    s = edit(s, (d) => setTab(d, 9))
    expect(s.ui.tab).toBe(3)
    s = edit(s, closeScreen)
    expect(s.ui.screen).toBe('home')
  })
})

describe('PATCH Input Ch (RM p.161-162)', () => {
  const s0 = edit(createDm7State(), (d) => openScreen(d, 'patch'))

  it('12 rows from the first shown channel, each with its Input A', () => {
    const rows = patchRows(s0, [1])
    expect(rows).toHaveLength(12)
    expect(rows[0]).toEqual({ ch: 0, id: 'CH 1', name: 'ch 1', inputA: 'OMNI 1', inputB: '----', useB: false })
    expect(patchRows(edit(s0, (d) => scrollPatch(d, 32)), [])[0].inputA).toBe('DANTE 1')
    const s = edit(s0, (d) => scrollPatch(d, 12))
    expect(patchRows(s, [])[0].id).toBe('CH 13')
    expect(edit(s, (d) => scrollPatch(d, 999)).ui.top).toBe(108)
    expect(edit(s, (d) => scrollPatch(d, -999)).ui.top).toBe(0)
  })

  it('Input A opens the patch selection window; a port patches it and shuts the window', () => {
    let s = edit(s0, (d) => openPick(d, 2))
    expect(s.ui.pick).toBe(2)
    expect(PICK_PORTS(s)).toHaveLength(32)
    s = edit(s, (d) => pickPort(d, 'OMNI 7'))
    expect(s.patch.inputs[2]).toBe('OMNI 7')
    expect(s.ui.pick).toBe(-1)
  })

  it('DANTE category lists 144 ports; sequential patch fills the next channels', () => {
    let s = edit(s0, (d) => openPick(d, 0))
    s = edit(s, (d) => pickCategory(d, 'DANTE'))
    expect(PICK_PORTS(s)).toHaveLength(144)
    s = edit(s, (d) => setSeq(d, 3))
    s = edit(s, (d) => pickPort(d, 'DANTE 33'))
    expect(s.patch.inputs.slice(0, 4)).toEqual(['DANTE 33', 'DANTE 34', 'DANTE 35', ''])
  })

  it('Clear Patch leaves the channel without input', () => {
    let s = edit(s0, (d) => openPick(d, 5))
    s = edit(s, clearPatch)
    expect(s.patch.inputs[5]).toBe('NONE')
    expect(patchRows(s, [1])[5].inputA).toBe('----')
  })
})

describe('PATCH Output Port (RM p.166)', () => {
  const s0 = edit(createDm7State(), (d) => {
    openScreen(d, 'patch')
    setTab(d, PATCH_TAB.outputPort)
  })

  it('OMNI OUT 1-16, AES/EBU OUT and DANTE OUT 1-64 with their sources (factory MIX 1-16)', () => {
    expect(OUTPUT_PORTS).toHaveLength(82)
    const rows = outputRows(s0)
    expect(rows[0]).toEqual({ port: 0, id: 'OMNI OUT 1', source: 'MIX 1' })
    expect(OUTPUT_PORTS[17]).toBe('AES/EBU OUT 3/4')
    const end = outputRows(edit(s0, (d) => scrollPatch(d, 99)))
    expect(end[end.length - 1]).toEqual({ port: 81, id: 'DANTE OUT 64', source: 'ST R' })
  })

  it('a source patches the output port; Clear Patch turns it off', () => {
    let s = edit(s0, (d) => openPick(d, 1))
    expect(PICK_PORTS(s)).toContain('stL')
    s = edit(s, (d) => pickPort(d, 'stL'))
    expect(s.patch.outputs[1]).toBe('stL')
    s = edit(edit(s, (d) => openPick(d, 1)), clearPatch)
    expect(s.patch.outputs[1]).toBe('off')
  })
})

// Input A / B and the Grid screen (RM Input patch screen, Grid screen; Yamaha DM7 training video #12, 1:43-6:28).
describe('PATCH Input A / B and the Grid screen', () => {
  const s0 = edit(createDm7State(), (d) => openScreen(d, 'patch'))

  it('Input B starts blank, patches from its own window (Clear Patch leaves it blank), Input Select picks it', () => {
    expect(patchRows(s0, [])[0].inputB).toBe('----')
    let s = edit(s0, (d) => openPick(d, 0, true))
    s = edit(s, (d) => pickPort(d, 'OMNI 9'))
    expect(s.patch.inputsB[0]).toBe('OMNI 9')
    expect(s.patch.inputs[0]).toBe('')
    expect(patchRows(s, [])[0].inputB).toBe('OMNI 9')
    s = edit(s, (d) => openPick(d, 0, true))
    s = edit(s, clearPatch)
    expect(s.patch.inputsB[0]).toBe('')
    s = edit(s, (d) => toggleInputB(d, 0))
    expect(s.patch.useB[0]).toBe(true)
    expect(patchRows(s, [])[0].useB).toBe(true)
  })

  it('a free square patches; the patched square breaks it; another port on a patched channel asks "Steal this patch?"', () => {
    let s = edit(s0, (d) => openGrid(d, true))
    expect(gridPortOf(s, 0, false, [])).toBe('OMNI 1')
    s = edit(s, (d) => gridTouch(d, 0, 'OMNI 5', []))
    expect(s.ui.steal).toBe('0|OMNI 5')
    expect(s.patch.inputs[0]).toBe('')
    s = edit(s, (d) => answerSteal(d, false))
    expect(s.ui.steal).toBe('')
    expect(gridPortOf(s, 0, false, [])).toBe('OMNI 1')
    s = edit(s, (d) => gridTouch(d, 0, 'OMNI 5', []))
    s = edit(s, (d) => answerSteal(d, true))
    expect(s.patch.inputs[0]).toBe('OMNI 5')
    s = edit(s, (d) => gridTouch(d, 0, 'OMNI 5', []))
    expect(s.patch.inputs[0]).toBe('NONE')
    s = edit(s, (d) => gridTouch(d, 0, 'DANTE 3', []))
    expect(s.ui.steal).toBe('')
    expect(s.patch.inputs[0]).toBe('DANTE 3')
    // the B side of the grid: a blank Input B takes the port at once
    s = edit(s, (d) => { d.ui.gridB = true })
    s = edit(s, (d) => gridTouch(d, 0, 'FX 2', []))
    expect(s.patch.inputsB[0]).toBe('FX 2')
    expect(gridPortOf(s, 0, true, [])).toBe('FX 2')
  })
})

describe('PATCH Grid Continuous Patch (RM p.159) and AES/EBU IN (RM p.187)', () => {
  const s0 = createDm7State()
  it('Continuous Patch: the knob patches the next channels one-to-one from the touched square; NG puts the old patch back', () => {
    let s = edit(s0, (d) => openGrid(d, true))
    s = edit(s, (d) => gridTouch(d, 4, 'OMNI 5', []))
    s = edit(s, (d) => startCont(d))
    s = edit(s, (d) => turnCont(d, 2))
    expect(s.patch.inputs.slice(4, 8)).toEqual(['OMNI 5', 'OMNI 6', 'OMNI 7', ''])
    s = edit(s, (d) => endCont(d, false))
    expect(s.patch.inputs.slice(5, 7)).toEqual(['', ''])
    s = edit(s, (d) => startCont(d))
    s = edit(s, (d) => turnCont(d, 1))
    s = edit(s, (d) => endCont(d, true))
    expect(s.patch.inputs[5]).toBe('OMNI 6')
    expect(s.ui.cont.on).toBe(false)
  })

  it('AES/EBU IN 1-4 are input ports; AES 1/2 come in the 1/2 XLR', () => {
    expect(INPUT_CATEGORIES.find((c) => c.name === 'AES')?.count).toBe(4)
    expect(channelPort('dm7-1', 0, [], 'AES 2')).toBe('dm7-1:AESIN12')
    expect(channelPort('dm7-1', 0, [], 'AES 3')).toBe('dm7-1:AESIN34')
  })
})
