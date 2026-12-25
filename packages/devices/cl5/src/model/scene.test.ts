import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole, type ConsoleState } from './console'
import { applyLineCheck } from './lineCheck'
import { toggleSafeParam } from './recallSafe'
import { stripChannels, type StripTarget } from './banks'
import {
  canInsert,
  createFocus,
  fadeMoves,
  focusIndicators,
  nextGpi,
  turnFadeTime,
  turnOffset,
  canStore,
  canStoreUndo,
  clearScenes,
  copyScene,
  cutScene,
  insertScenes,
  keepReadOnly,
  listStep,
  listUndo,
  nearestScene,
  pasteScenes,
  recalledBanks,
  recallScene,
  recallUndo,
  sceneListRows,
  sceneRows,
  storeScenes,
  storeUndo,
  toggleProtect,
} from './scene'

const now = new Date(2026, 9, 5, 11, 0, 13)
const base = createInitialConsole()

/** Console with scene 1 stored after an edit. */
function withScene1(edit: (c: ConsoleState) => void): ConsoleState {
  return produce(base, (c) => {
    edit(c)
    storeScenes(c, c.scenes, [1], 'SCENE 001', 'Opening', now)
  })
}

describe('scene memory (RM p86-89)', () => {
  it('scene 000 is read-only Initial Data; 001-300 are writable', () => {
    expect(base.scenes.scenes[0].title).toBe('Initial Data')
    expect(base.scenes.scenes[0].readOnly).toBe(true)
    expect(canStore(base.scenes, 0)).toBe(false)
    expect(canStore(base.scenes, 1)).toBe(true)
    expect(canStore(base.scenes, 301)).toBe(false)
  })

  it('store keeps the mix with title, comment and time stamp; the stored scene becomes current', () => {
    const c = withScene1((x) => (x.channels.CH1.fader = 500))
    const s = c.scenes.scenes[1]
    expect(s.title).toBe('SCENE 001')
    expect(s.comment).toBe('Opening')
    expect(s.time).toBe('10/05/2026 11:00:13')
    expect(s.data.channels.CH1.fader).toBe(500)
    expect(c.scenes.current).toBe(1)
  })

  it('recall brings the scene back; Scene 000 removes the line check (RM p89)', () => {
    const c = produce(withScene1((x) => (x.channels.CH1.fader = 500)), (x) => {
      x.channels.CH1.fader = 100
      recallScene(x, x.scenes, 1)
    })
    expect(c.channels.CH1.fader).toBe(500)
    const lc = produce(base, applyLineCheck)
    const back = produce(lc, (x) => void recallScene(x, x.scenes, 0))
    expect(lc.channels.CH1.name).not.toBe(base.channels.CH1.name)
    expect(back.channels.CH1.name).toBe(base.channels.CH1.name)
    expect(back.dante.ha[1][0].gain).toBe(base.dante.ha[1][0].gain)
  })

  it('OUTPUT PORT delay, gain and phase are not scene data: a recall leaves them (RM p86 list, p213)', () => {
    const c = produce(withScene1((x) => (x.channels.CH1.fader = 500)), (x) => {
      x.patch.outPort.DANTE1 = { delayOn: true, delayMs: 12, phase: true, gain: -20 }
      recallScene(x, x.scenes, 1)
    })
    expect(c.patch.outPort.DANTE1).toEqual({ delayOn: true, delayMs: 12, phase: true, gain: -20 })
  })

  it('a Rio mounted after the scene was stored keeps its head amps on recall', () => {
    const c = produce(withScene1((x) => (x.channels.CH1.fader = 500)), (x) => {
      x.dante.ha[2] = x.dante.ha[1].map((h) => ({ ...h, gain: 30 }))
      x.system.danteSetup.remoteHa[1] = { device: 2, withRecall: true }
      recallScene(x, x.scenes, 1)
    })
    expect(c.dante.ha[2]?.[0].gain).toBe(30)
  })

  it('REMOTE HA ASSIGN without WITH RECALL: the Rio keeps its head amps on recall (RM p234)', () => {
    const scene = withScene1((x) => (x.dante.ha[1][0].gain = 10))
    const off = produce(scene, (x) => {
      x.dante.ha[1][0].gain = 40
      x.system.danteSetup.remoteHa[0] = { device: 1, withRecall: false }
      recallScene(x, x.scenes, 1)
    })
    expect(off.dante.ha[1][0].gain).toBe(40)
    const on = produce(scene, (x) => {
      x.dante.ha[1][0].gain = 40
      recallScene(x, x.scenes, 1)
    })
    expect(on.dante.ha[1][0].gain).toBe(10)
  })

  it('recall does not touch libraries, monitor, Recall Safe or cues', () => {
    const c = produce(base, (x) => {
      x.channels.CH2.cue = true
      x.recallSafe.channels.CH9.safe = true
      x.monitor.monitor.dimmerOn = !x.monitor.monitor.dimmerOn
      recallScene(x, x.scenes, 0)
    })
    expect(c.channels.CH2.cue).toBe(true)
    expect(c.recallSafe.channels.CH9.safe).toBe(true)
    expect(c.monitor.monitor.dimmerOn).toBe(!base.monitor.monitor.dimmerOn)
  })

  it('RECALL UNDO returns to the mix before the recall', () => {
    const c = produce(base, (x) => {
      x.channels.CH3.fader = 700
      recallScene(x, x.scenes, 0)
      recallUndo(x, x.scenes)
    })
    expect(c.channels.CH3.fader).toBe(700)
  })

  it('Recall Safe: ALL keeps the whole channel, a parameter keeps only its fields (RM p73-75)', () => {
    const c = produce(withScene1((x) => ((x.channels.CH1.fader = 500), (x.channels.CH1.on = false), (x.channels.CH2.fader = 500))), (x) => {
      x.channels.CH1.fader = 100
      x.channels.CH1.on = true
      x.channels.CH2.fader = 100
      x.channels.CH2.on = false
      x.recallSafe.channels.CH1.safe = true // ALL
      x.recallSafe.channels.CH2.safe = true
      toggleSafeParam(x.recallSafe, 'CH2', 'FADER')
      recallScene(x, x.scenes, 1)
    })
    expect(c.channels.CH1.fader).toBe(100)
    expect(c.channels.CH1.on).toBe(true)
    expect(c.channels.CH2.fader).toBe(100) // FADER safe
    expect(c.channels.CH2.on).toBe(true) // CH ON recalled
  })

  it('Recall Safe DYNA1 keeps dynamics 1 only', () => {
    const c = produce(withScene1((x) => ((x.channels.CH6.dynamics[0].threshold = -30), (x.channels.CH6.dynamics[1].threshold = -30))), (x) => {
      x.channels.CH6.dynamics[0].threshold = -5
      x.channels.CH6.dynamics[1].threshold = -5
      x.recallSafe.channels.CH6.safe = true
      toggleSafeParam(x.recallSafe, 'CH6', 'DYNA1')
      recallScene(x, x.scenes, 1)
    })
    expect(c.channels.CH6.dynamics[0].threshold).toBe(-5)
    expect(c.channels.CH6.dynamics[1].threshold).toBe(-30)
  })

  it('a selected parameter without the SAFE button does nothing (RM p76 NOTE)', () => {
    const c = produce(withScene1((x) => (x.channels.CH4.fader = 500)), (x) => {
      x.channels.CH4.fader = 100
      toggleSafeParam(x.recallSafe, 'CH4', 'FADER')
      recallScene(x, x.scenes, 1)
    })
    expect(c.channels.CH4.fader).toBe(500)
  })

  it('INPUT PATCH safe keeps the patch; global INPUT PATCH keeps every input patch', () => {
    const c = produce(withScene1((x) => (x.patch.input.CH1 = 'DANTE5')), (x) => {
      x.patch.input.CH1 = 'DANTE1'
      x.recallSafe.global['INPUT PATCH'] = true
      recallScene(x, x.scenes, 1)
    })
    expect(c.patch.input.CH1).toBe('DANTE1')
  })

  it('DCA Recall Safe LEVEL/ON keeps level and on, the name is recalled', () => {
    const c = produce(withScene1((x) => ((x.dcas[0].fader = 600), (x.dcas[0].name = 'DRUMS'))), (x) => {
      x.dcas[0].fader = 200
      x.dcas[0].name = 'X'
      x.recallSafe.dcas[0].levelOn = true
      recallScene(x, x.scenes, 1)
    })
    expect(c.dcas[0].fader).toBe(200)
    expect(c.dcas[0].name).toBe('DRUMS')
  })

  it('Focus: only the focused channels/parameters are recalled (RM p94-95)', () => {
    const c = produce(withScene1((x) => ((x.channels.CH1.fader = 500), (x.channels.CH2.fader = 500))), (x) => {
      const s = x.scenes.scenes[1]
      s.focusOn = true
      s.focus.channels.CH2.all = false
      s.focus.channels.CH2.params = []
      x.channels.CH1.fader = 100
      x.channels.CH2.fader = 100
      recallScene(x, x.scenes, 1)
    })
    expect(c.channels.CH1.fader).toBe(500)
    expect(c.channels.CH2.fader).toBe(100)
  })

  it('STORE UNDO only after an overwrite store', () => {
    const c = produce(withScene1(() => {}), (x) => {
      expect(canStoreUndo(x.scenes)).toBe(false)
      x.channels.CH1.fader = 321
      storeScenes(x, x.scenes, [1], 'NEW', '', now)
      expect(canStoreUndo(x.scenes)).toBe(true)
      storeUndo(x.scenes)
    })
    expect(c.scenes.scenes[1].title).toBe('SCENE 001')
  })

  it('STORE UNDO does nothing after a store to an empty number (a USER DEFINED key has no disabled state)', () => {
    const c = produce(withScene1(() => {}), (x) => void storeUndo(x.scenes))
    expect(c.scenes.scenes[1].title).toBe('SCENE 001')
  })

  it('multi-select store writes every selected scene (RM p87 NOTE)', () => {
    const c = produce(base, (x) => void storeScenes(x, x.scenes, [3, 4, 5], 'V', '', now))
    expect([3, 4, 5].every((n) => c.scenes.scenes[n].title === 'V')).toBe(true)
    expect(c.scenes.current).toBe(5)
  })
})

describe('scene list editing (RM p90-92)', () => {
  const three = produce(base, (x) => {
    for (const n of [1, 2, 3]) storeScenes(x, x.scenes, [n], `S${n}`, '', now)
  })

  it('copy / paste; protected and read-only scenes are not overwritten', () => {
    const c = produce(three, (x) => {
      copyScene(x.scenes, 1)
      toggleProtect(x.scenes, 3)
      pasteScenes(x.scenes, [2, 3, 0])
    })
    expect(c.scenes.scenes[2].title).toBe('S1')
    expect(c.scenes.scenes[3].title).toBe('S3')
    expect(c.scenes.scenes[0].title).toBe('Initial Data')
  })

  it('cut moves the following scenes down; insert moves them up; UNDO restores', () => {
    const cut = produce(three, (x) => void cutScene(x.scenes, 1))
    expect(cut.scenes.scenes[1].title).toBe('S2')
    expect(cut.scenes.scenes[2].title).toBe('S3')
    expect(cut.scenes.scenes[3]).toBeUndefined()
    const ins = produce(cut, (x) => void insertScenes(x.scenes, 2, 2))
    expect([1, 2, 3, 4].map((n) => ins.scenes.scenes[n].title)).toEqual(['S2', 'S1', 'S1', 'S3'])
    const undone = produce(ins, (x) => listUndo(x.scenes))
    expect(undone.scenes.scenes[2].title).toBe('S3')
  })

  it('clear erases; INSERT is unavailable when 300 would be passed', () => {
    const c = produce(three, (x) => void clearScenes(x.scenes, [2]))
    expect(c.scenes.scenes[2]).toBeUndefined()
    const full = produce(three, (x) => {
      copyScene(x.scenes, 1)
      storeScenes(x, x.scenes, [300], 'END', '', now)
    })
    expect(canInsert(full.scenes, 5)).toBe(false)
    expect(canInsert(produce(three, (x) => copyScene(x.scenes, 1)).scenes, 5)).toBe(true)
  })

  it('sort by number lists 000-300; by title the stored scenes (RM p88 2)', () => {
    expect(sceneRows(three.scenes, { key: 'NO', desc: false })).toHaveLength(301)
    expect(sceneRows(three.scenes, { key: 'TITLE', desc: false })).toEqual([0, 1, 2, 3])
    expect(sceneRows(three.scenes, { key: 'TITLE', desc: true })[0]).toBe(3)
  })

  it('INC/DEC RECALL find the nearest stored scene (RM p89 NOTE)', () => {
    const c = produce(three, (x) => void storeScenes(x, x.scenes, [10], 'S10', '', now))
    expect(nearestScene(c.scenes, 3, 1)).toBe(10)
    expect(nearestScene(c.scenes, 10, -1)).toBe(3)
    expect(nearestScene(c.scenes, 10, 1)).toBeNull()
  })

  it('INC/DEC RECALL step over empty numbers from Scene 000 (RM p89, p201)', () => {
    expect(nearestScene(three.scenes, 0, 1)).toBe(1)
    expect(nearestScene(three.scenes, 0, -1)).toBeNull()
  })

  it('LIST ORDER REVERSE turns the number order around (RM p196)', () => {
    expect(sceneListRows(three.scenes, { key: 'NO', desc: false }, true)[0]).toBe(300)
    expect(sceneListRows(three.scenes, { key: 'NO', desc: false }, false)[0]).toBe(0)
    expect(sceneListRows(three.scenes, { key: 'TITLE', desc: false }, true)).toEqual([0, 1, 2, 3])
  })

  it('LIST UP/DOWN moves one row of the list as shown (RM p196)', () => {
    const byNo = sceneListRows(three.scenes, { key: 'NO', desc: false }, false)
    expect(listStep(byNo, 5, 1)).toBe(4)
    expect(listStep(byNo, 5, -1)).toBe(6)
    expect(listStep(byNo, 0, 1)).toBe(0)
    const reversed = sceneListRows(three.scenes, { key: 'NO', desc: false }, true)
    expect(listStep(reversed, 5, 1)).toBe(6)
    const byTitle = sceneListRows(three.scenes, { key: 'TITLE', desc: false }, false)
    expect(listStep(byTitle, 2, -1)).toBe(3)
    // a number not in the list (empty number, title order): the first row
    expect(listStep(byTitle, 50, 1)).toBe(0)
  })
})

describe('custom fader bank and FADER BANK SELECT in scenes (RM p74, p210)', () => {
  const banks = { a: 6, c: 1, centralogic: { mode: 'output' as const, key: 3 } }
  const stored = produce(base, (x) => {
    x.users.admin.custom.A1[0] = 'CH5'
    x.users.admin.custom.C1[2] = 'MIX3'
    x.users.admin.master = ['MIX1', 'MONO']
    storeScenes(x, x.scenes, [1], 'S1', '', now, banks)
  })

  it('a store keeps the custom fader banks, MASTER faders and fader banks', () => {
    const d = stored.scenes.scenes[1].data
    expect(d.custom?.A1[0]).toBe('CH5')
    expect(d.custom?.C1[2]).toBe('MIX3')
    expect(d.master).toEqual(['MIX1', 'MONO'])
    expect(d.banks).toEqual(banks)
  })

  it('a recall brings the custom fader banks back', () => {
    const c = produce(stored, (x) => {
      x.users.admin.custom.A1[0] = ''
      recallScene(x, x.scenes, 1)
    })
    expect(c.users.admin.custom.A1[0]).toBe('CH5')
  })

  it('Scene 000 clears the custom fader banks (Initial Data)', () => {
    const c = produce(stored, (x) => void recallScene(x, x.scenes, 0))
    expect(c.users.admin.custom.A1[0]).toBe('')
    // MASTER faders stay: FADER BANK SELECT C is lit at the factory
    expect(c.users.admin.master).toEqual(['MIX1', 'MONO'])
  })

  it('Recall Safe CUSTOM BANK keeps the current custom fader banks', () => {
    const c = produce(stored, (x) => {
      x.recallSafe.global['CUSTOM BANK'] = true
      x.users.admin.custom.A1[0] = 'CH7'
      recallScene(x, x.scenes, 1)
    })
    expect(c.users.admin.custom.A1[0]).toBe('CH7')
  })

  it('FADER BANK SELECT A/B/C: lit (factory) keeps the banks; off takes the scene bank', () => {
    const d = stored.scenes.scenes[1].data
    expect(recalledBanks(stored.recallSafe, d)).toEqual({})
    const off = produce(stored.recallSafe, (r) => void (r.faderBank = [false, true, false]))
    expect(recalledBanks(off, d)).toEqual({ a: 6, c: 1 })
    const all = produce(stored.recallSafe, (r) => void (r.faderBank = [false, false, false]))
    expect(recalledBanks(all, d).centralogic).toEqual({ mode: 'output', key: 3 })
  })

  it('MASTER fader assignment follows FADER BANK SELECT C', () => {
    const kept = produce(stored, (x) => {
      x.users.admin.master = ['ST', 'MONO']
      recallScene(x, x.scenes, 1)
    })
    expect(kept.users.admin.master).toEqual(['ST', 'MONO'])
    const taken = produce(stored, (x) => {
      x.users.admin.master = ['ST', 'MONO']
      x.recallSafe.faderBank[2] = false
      recallScene(x, x.scenes, 1)
    })
    expect(taken.users.admin.master).toEqual(['MIX1', 'MONO'])
  })

  it('RECALL UNDO brings the custom fader banks back too', () => {
    const c = produce(stored, (x) => {
      x.users.admin.custom.A1[0] = 'CH8'
      recallScene(x, x.scenes, 1)
      recallUndo(x, x.scenes)
    })
    expect(c.users.admin.custom.A1[0]).toBe('CH8')
  })
})

describe('focus, fade, GPI OUT, playback link (RM p94-100)', () => {
  it('a neutral focus recalls everything; its indicators are lit except WITH SEND', () => {
    const f = createFocus()
    const ind = focusIndicators(f)
    expect(Object.entries(ind).filter(([, v]) => !v).map(([k]) => k)).toEqual(['WITH SEND'])
  })

  it('focus global INPUT PATCH off keeps every input patch', () => {
    const c = produce(withScene1((x) => (x.patch.input.CH1 = 'DANTE5')), (x) => {
      const s = x.scenes.scenes[1]
      s.focusOn = true
      s.focus.global['INPUT PATCH'] = false
      x.patch.input.CH1 = 'DANTE1'
      x.channels.CH1.fader = 9
      recallScene(x, x.scenes, 1)
    })
    expect(c.patch.input.CH1).toBe('DANTE1')
    expect(c.channels.CH1.fader).toBe(base.channels.CH1.fader)
  })

  it('focus off: its settings do not matter', () => {
    const c = produce(withScene1((x) => (x.channels.CH2.fader = 500)), (x) => {
      x.scenes.scenes[1].focus.channels.CH2.safe = false
      x.channels.CH2.fader = 100
      recallScene(x, x.scenes, 1)
    })
    expect(c.channels.CH2.fader).toBe(500)
  })

  it('the recalled scene settings become the CURRENT SETTING; a store writes them', () => {
    const c = produce(withScene1(() => {}), (x) => {
      x.scenes.scenes[1].fade = { on: true, time: 3, targets: ['CH1'] }
      recallScene(x, x.scenes, 1)
      storeScenes(x, x.scenes, [2], 'B', '', now)
    })
    expect(c.scenes.currentSetting.fade.time).toBe(3)
    expect(c.scenes.scenes[2].fade).toEqual({ on: true, time: 3, targets: ['CH1'] })
  })

  it('fade moves: selected channels and DCA groups whose faders change (RM p96)', () => {
    const before = produce(base, (x) => void ((x.channels.CH1.fader = 100), (x.channels.CH2.fader = 100), (x.dcas[2].fader = 50)))
    const after = produce(base, (x) => void ((x.channels.CH1.fader = 600), (x.channels.CH2.fader = 600), (x.dcas[2].fader = 700)))
    const of = (u: string) => stripChannels(u as StripTarget)
    expect(fadeMoves(before, after, { on: true, time: 2, targets: ['CH1', 'DCA3'] }, of)).toEqual({ CH1: [100, 600], DCA3: [50, 700] })
    expect(fadeMoves(before, after, { on: false, time: 2, targets: ['CH1'] }, of)).toEqual({})
    expect(fadeMoves(before, after, { on: true, time: 0, targets: ['CH1'] }, of)).toEqual({})
  })

  it('ranges: fade time 0-60 s, offset 0-99 s in 0.5 s steps, GPI ---- → TRIGGER → TALLY', () => {
    expect(turnFadeTime(0, 200, false)).toBe(60)
    expect(turnFadeTime(1, -3, true)).toBe(0.7)
    expect(turnOffset(98.5, 3)).toBe(99)
    expect(turnOffset(0, 3)).toBe(1.5)
    expect(nextGpi('----')).toBe('TRIGGER')
    expect(nextGpi('TALLY')).toBe('----')
  })
})

describe('R (READ ONLY) scenes (RM p88)', () => {
  const stored = (...n: number[]) =>
    produce(createInitialConsole(), (c) => {
      for (const k of n) storeScenes(c, c.scenes, [k], `S${k}`, '', new Date(0))
    }).scenes
  const press = (m: typeof base.scenes, n: number, times = 1) => produce(m, (d) => { for (let i = 0; i < times; i++) toggleProtect(d, n) })

  it('001: pressing the symbol goes lock, R, none', () => {
    const m = stored(1)
    expect(press(m, 1).scenes[1]).toMatchObject({ protect: true, readOnly: false })
    expect(press(m, 1, 2).scenes[1]).toMatchObject({ protect: false, readOnly: true })
    expect(press(m, 1, 3).scenes[1]).toMatchObject({ protect: false, readOnly: false })
  })
  it('R only follows R: 003 skips it until 001 and 002 are R', () => {
    let m = stored(1, 2, 3)
    expect(press(m, 3, 2).scenes[3]).toMatchObject({ protect: false, readOnly: false })
    m = press(press(m, 1, 2), 2, 2)
    expect(press(m, 3, 2).scenes[3].readOnly).toBe(true)
  })
  it('an R scene with R after it stays R, so the group has no gap; 000 stays R', () => {
    const m = press(press(stored(1, 2), 1, 2), 2, 2)
    expect(press(m, 1).scenes[1].readOnly).toBe(true)
    expect(press(m, 0).scenes[0].readOnly).toBe(true)
  })
  it('nothing is inserted in front of an R scene', () => {
    const m = produce(press(press(stored(1, 2), 1, 2), 2, 2), (d) => void copyScene(d, 1))
    expect(canInsert(m, 1)).toBe(false)
    expect(canInsert(m, 3)).toBe(true)
  })
  it('a loaded file does not overwrite R scenes', () => {
    const mine = press(stored(1, 2), 1, 2)
    const file = produce(stored(1, 2, 3), (d) => void ((d.scenes[1].title = 'FILE1'), (d.scenes[2].title = 'FILE2')))
    const m = keepReadOnly(mine, file)
    expect(m.scenes[1].title).toBe('S1')
    expect(m.scenes[2].title).toBe('FILE2')
    expect(m.scenes[3].title).toBe('S3')
  })
})
