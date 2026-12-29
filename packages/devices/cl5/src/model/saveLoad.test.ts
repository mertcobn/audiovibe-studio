import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { storeScenes } from './scene'
import { parseConsole, saveFileName, serializeConsole, withDanteSetup } from './saveLoad'
import { createFrontPanel, MONITOR_LEVEL_MAX } from './frontPanel'
import { mountDevice } from './danteSetup'
import { linkChannels } from './chlink'

describe('SAVE/LOAD (CLAUDE.md rule 6)', () => {
  const c = produce(createInitialConsole(), (x) => {
    x.channels.CH1.name = 'KICK'
    x.channels.CH2.fader = 0 // −∞ step
    x.muteGroups[0].dimmer = -Infinity
    storeScenes(x, x.scenes, [1], 'VERSE', 'first', new Date(2026, 9, 5))
    x.users.admin.keys[0][4] = { fn: 'SCENE', p1: 'DIRECT RECALL', p2: 'SCENE #001' }
  })

  it('round-trips the whole console, -Infinity included', () => {
    const r = parseConsole(serializeConsole(c, new Date()))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.console).toEqual({ ...c, scenes: { ...c.scenes, storeUndo: null, recallUndo: null, listUndo: null } })
    expect(r.console.muteGroups[0].dimmer).toBe(-Infinity)
    expect(r.console.scenes.scenes[1].title).toBe('VERSE')
  })

  it('writes audiovibe.cl5 and still opens files saved as cl5-demo-learning', () => {
    const text = serializeConsole(c, new Date())
    expect(JSON.parse(text)).toMatchObject({ app: 'audiovibe.cl5', version: 1 })
    const r = parseConsole(text.replace('"app":"audiovibe.cl5"', '"app":"cl5-demo-learning"'))
    expect(r.ok && r.console.channels.CH1.name).toBe('KICK')
  })

  it('rejects other files and newer versions', () => {
    expect(parseConsole('nonsense').ok).toBe(false)
    expect(parseConsole(JSON.stringify({ app: 'x', version: 1, console: {} })).ok).toBe(false)
    expect(parseConsole(JSON.stringify({ app: 'cl5-demo-learning', version: 99, console: {} })).ok).toBe(false)
    expect(parseConsole(JSON.stringify({ app: 'audiovibe.cl5', version: 99, console: {} })).ok).toBe(false)
    expect(parseConsole(JSON.stringify({ app: 'audiovibe.dm7', version: 1, console: {} })).ok).toBe(false)
  })

  it('fills parts an older file lacks from a fresh console', () => {
    const old = JSON.parse(serializeConsole(c, new Date()))
    delete old.console.users
    const r = parseConsole(JSON.stringify(old))
    expect(r.ok && r.console.users.current).toBe('admin')
    expect(r.ok && r.console.channels.CH1.name).toBe('KICK')
  })

  it('MONITOR LEVEL rides along', () => {
    const r = parseConsole(serializeConsole(c, new Date(), { monitorLevel: 4 }))
    expect(r.ok && r.frontPanel).toEqual({ monitorLevel: 4 })
  })

  it('PHONES LEVEL and TALKBACK LEVEL of an older file are left out: the site has no such knobs', () => {
    const old = JSON.parse(serializeConsole(c, new Date()))
    old.frontPanel = { phonesLevel: 0, talkbackLevel: 0, monitorLevel: 4 }
    const r = parseConsole(JSON.stringify(old))
    expect(r.ok && r.frontPanel).toEqual({ monitorLevel: 4 })
  })

  it('a file without the knobs opens them at the site defaults', () => {
    const r = parseConsole(serializeConsole(c, new Date()))
    expect(r.ok && r.frontPanel).toEqual(createFrontPanel())
  })

  it('an older file with the virtual stage opens (the stage is the panel\'s now)', () => {
    const old = JSON.parse(serializeConsole(c, new Date()))
    delete old.frontPanel
    old.stage = { cables: { W2: 'RIO5' }, listen: { W2: true }, hear: 'STAGE', phonesLevel: 3, talkbackLevel: 6 }
    const r = parseConsole(JSON.stringify(old))
    expect(r.ok && r.frontPanel).toEqual({ monitorLevel: MONITOR_LEVEL_MAX })
  })

  // A damaged file must not take the console down (break session, 7 Oct 2026): before, a file with
  // the right header but a broken body loaded and the page crashed on the next render.
  it('rejects a file whose parts have the wrong type', () => {
    const H = { app: 'audiovibe.cl5', version: 1 }
    const bad = [
      { console: 5 },
      { console: { channels: null } },
      { console: { channels: { CH1: null } } },
      { console: { channels: { CH1: { fader: 'loud' } } } },
      { console: { channels: { CH1: { sends: {} } } } },
      { console: { scenes: { scenes: [] } } },
      { console: { patch: 'none' } },
      { console: { dcas: [] } },
      { console: { dcas: [null] } },
      { console: { channels: { CH1: { sends: [1, 2] } } } },
      { console: {}, frontPanel: { monitorLevel: 'loud' } },
      { console: {}, frontPanel: 'x' },
    ]
    for (const b of bad) expect(parseConsole(JSON.stringify({ ...H, ...b })), JSON.stringify(b)).toEqual({ ok: false, error: 'Not a valid file.' })
  })

  it('still loads what the console itself can hold: empty patches, unmounted devices, empty REMOTE HA', () => {
    const edited = produce(c, (x) => {
      x.patch.input.CH1 = null
      x.patch.output.DANTE1 = null
      x.system.danteSetup.remoteHa[0] = null
      mountDevice(x.dante, 0, null)
      linkChannels(x, ['CH1', 'CH2'])
      // an effect parameter that is a number in one type is text in another (RATIO)
      x.racks.fx[0].fx.params['HI. RATIO'] = '4'
    })
    const r = parseConsole(serializeConsole(edited, new Date()))
    expect(r.ok).toBe(true)
    expect(r.ok && r.console.dante.devices).toEqual([])
    expect(r.ok && r.console.patch.input.CH1).toBe(null)
  })

  it('file name', () => {
    expect(saveFileName(new Date(2026, 9, 5, 9, 7))).toBe('CL5_20261005_0907.json')
  })

  it('WITH DANTE SETUP AND I/O DEVICE off keeps the Dante setup, I/O devices and word clock (RM p212 13)', () => {
    const now = produce(createInitialConsole(), (x) => {
      x.system.wordClock = 'INT 48k'
      x.system.danteSetup.latency = 2
      x.system.danteSetup.consoleId = 2
      x.dante.inputPatch[0] = null
    })
    const file = produce(c, (x) => void (x.system.danteSetup.latency = 0.5))
    const off = withDanteSetup(now, file, false)
    expect(off.system.wordClock).toBe('INT 48k')
    expect(off.system.danteSetup.latency).toBe(2)
    expect(off.dante).toBe(now.dante)
    expect(off.channels.CH1.name).toBe('KICK')
    const on = withDanteSetup(now, file, true)
    expect(on.system.wordClock).toBe(file.system.wordClock)
    expect(on.system.danteSetup.latency).toBe(0.5)
    expect(on.dante).toBe(file.dante)
    // CONSOLE ID and SECONDARY PORT never change (RM p212 NOTE)
    expect(on.system.danteSetup.consoleId).toBe(2)
  })
})

describe('a damaged file (security scan, 13 Dec 2026)', () => {
  const file = () => JSON.parse(serializeConsole(createInitialConsole(), new Date()))
  const load = (f: unknown) => parseConsole(JSON.stringify(f))

  it('a number out of its range takes the factory value back', () => {
    const f = file()
    f.console.users.admin.keyBank = 7
    f.console.channels.CH1.eq.bands[0].freq = -99999
    const r = load(f)
    expect(r.ok && r.console.users.admin.keyBank).toBe(0)
    expect(r.ok && r.console.channels.CH1.eq.bands[0].freq).toBe(createInitialConsole().channels.CH1.eq.bands[0].freq)
  })

  it('an empty number takes the factory value back; ∞ only where it means something', () => {
    const f = file()
    f.console.users.admin.keyBank = null
    f.console.channels.CH1.eq.bands[0].q = '__Infinity__'
    f.console.muteGroups[0].dimmer = '__-Infinity__'
    const r = load(f)
    expect(r.ok && r.console.users.admin.keyBank).toBe(0)
    expect(r.ok && r.console.channels.CH1.eq.bands[0].q).toBe(createInitialConsole().channels.CH1.eq.bands[0].q)
    expect(r.ok && r.console.muteGroups[0].dimmer).toBe(-Infinity)
  })

  it('an item of a list may be empty only where the list holds optional things', () => {
    const f = file()
    f.console.users.admin.keys[0][3] = null
    expect(load(f).ok).toBe(false)
  })
})
