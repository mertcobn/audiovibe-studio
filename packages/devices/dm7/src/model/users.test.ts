import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { encodeDm7f, encodeDm7Json } from './dm7f'
import { recallScene, storeScene, takeApplied } from './scenes'
import { createDm7State, parseDm7State, type Dm7State } from './state'
import { createLevel, decodeKey, encodeKey, enforce, login, newKey, passOf, powerful, saveKey, setAll, stripBits, userName, type LevelFlag } from './users'

/** A console with User1 logged in, who may do only what `allow` opens. */
function as(allow: (l: ReturnType<typeof createLevel>) => void): Dm7State {
  return produce(createDm7State(), (d) => {
    const k = newKey('User1')
    k.power = false
    setAll(k.level, false)
    allow(k.level)
    saveKey(d, 1, k)
    login(d, '1', '')
  })
}
const run = (s: Dm7State, fn: (d: Dm7State) => void) => { takeApplied(); return enforce(s, produce(s, fn as never) as Dm7State, takeApplied()) }
const flag = (f: LevelFlag) => as((l) => { l.may[f] = true })

describe('users (RM p.98-99, 112-115)', () => {
  it('the console starts as Administrator without restrictions', () => {
    const s = createDm7State()
    expect([userName(s), powerful(s)]).toEqual(['Administrator', true])
    const r = run(s, (d) => { d.channels[0].fader = 0 })
    expect([r.channels[0].fader, r.ui.denied]).toEqual([0, 0])
  })
  it('a password is asked; the wrong one leaves the user', () => {
    const s = produce(createDm7State(), (d) => { const k = newKey('User1'); k.pass = 'abc'; saveKey(d, 3, k); d.setup.password = 'boss' })
    expect(userName(produce(s, (d) => { expect(login(d, '3', 'no')).toBe(false) }))).toBe('Administrator')
    const u = produce(s, (d) => { expect(login(d, '3', 'abc')).toBe(true) })
    expect([userName(u), passOf(u)]).toEqual(['User1', 'abc'])
    expect(userName(produce(u, (d) => { login(d, 'admin', 'x') }))).toBe('User1')
    expect(userName(produce(u, (d) => { login(d, 'guest', '') }))).toBe('Guest')
  })
  it('HA, Processing and Fader/ON of a channel', () => {
    const s = as((l) => { l.strips[0] = stripBits(0)['Fader/ON'] })
    const r = run(s, (d) => { const c = d.channels[0]; c.fader = 0; c.gain = 20; c.eq.on = false; d.channels[1].fader = 0 })
    expect([r.channels[0].fader, r.channels[0].gain, r.channels[0].eq.on, r.channels[1].fader]).toEqual([0, -6, true, -138])
    expect(r.ui.denied).toBe(1)
  })
  it('a send needs Fader/ON of the channel and With Send of the bus', () => {
    const s = as((l) => { l.strips[0] = 7; l.strips[120] = 7 })
    const r = run(s, (d) => { d.channels[0].sends[0].level = 0; d.channels[0].sends[1].level = 0; d.channels[1].sends[0].level = 0 })
    expect([r.channels[0].sends[0].level, r.channels[0].sends[1].level, r.channels[1].sends[0].level]).toEqual([0, -138, -138])
  })
  it('DCA Main and DCA Group Assign', () => {
    const s = as((l) => { l.strips[182] = stripBits(182)['DCA Main']; l.strips[183] = stripBits(183)['DCA Group Assign'] })
    const r = run(s, (d) => { d.dcas[0].fader = -10; d.dcas[1].fader = -10; d.channels[0].dca[0] = true; d.channels[0].dca[1] = true })
    expect([r.dcas[0].fader, r.dcas[1].fader, r.channels[0].dca[0], r.channels[0].dca[1]]).toEqual([-10, 0, false, true])
  })
  const cases: [LevelFlag, (d: Dm7State) => void, (s: Dm7State) => unknown][] = [
    ['inPatch', (d) => { d.patch.inputs[0] = 'OMNI 9' }, (s) => s.patch.inputs[0]],
    ['inName', (d) => { d.channels[0].name = 'Kick' }, (s) => s.channels[0].name],
    ['outPatch', (d) => { d.patch.outputs[0] = 'mix9' }, (s) => s.patch.outputs[0]],
    ['outName', (d) => { d.mixes[0].name = 'Vox' }, (s) => s.mixes[0].name],
    ['bus', (d) => { d.setup.fixed[0] = true }, (s) => s.setup.fixed[0]],
    ['muteAssign', (d) => { d.channels[0].muteGroups[0] = true }, (s) => s.channels[0].muteGroups[0]],
    ['muteControl', (d) => { d.muteGroups[0] = true }, (s) => s.muteGroups[0]],
    ['sceneStore', (d) => { storeScene(d, 1, 'x') }, (s) => s.scenes.length],
    ['libStore', (d) => { d.chLib.push({ title: 'x', focus: 'All', data: '{}' }) }, (s) => s.chLib.length],
    ['osc', (d) => { d.monitor.osc.on = true }, (s) => s.monitor.osc.on],
    ['talkback', (d) => { d.ui.talkback = true }, (s) => s.ui.talkback],
    ['solo', (d) => { d.monitor.solo = true }, (s) => s.monitor.solo],
    ['mixer', (d) => { d.setup.clock = 'DANTE' }, (s) => s.setup.clock],
    ['outPort', (d) => { d.io.out[0].gain = -3 }, (s) => s.io.out[0].gain],
    ['midi', (d) => { d.setup.midiCh = 5 }, (s) => s.setup.midiCh],
    ['dante', (d) => { d.dante.latency = 5 }, (s) => s.dante.latency],
  ]
  it.each(cases)('%s opens its own settings and nothing else does', (f, fn, read) => {
    const s = flag(f)
    const ok = run(s, fn)
    expect(read(ok)).not.toEqual(read(s))
    expect(ok.ui.denied).toBe(0)
    const no = run(as(() => {}), fn)
    expect(read(no)).toEqual(read(s))
    expect(no.ui.denied).toBe(1)
  })
  it('racks one by one', () => {
    const s = as((l) => { l.fx[1] = true })
    const r = run(s, (d) => { d.rack.fx[0].on = false; d.rack.fx[1].on = false; d.rack.premium[0].on = false; d.rack.geq[0].on = false })
    expect([r.rack.fx[0].on, r.rack.fx[1].on, r.rack.premium[0].on, r.rack.geq[0].on]).toEqual([true, false, true, true])
  })
  it('a permitted recall brings the whole scene, a forbidden one nothing', () => {
    const make = (on: boolean) => { const s = as((l) => { l.may.sceneRecall = on }); return produce(s, (d) => { storeScene(d, 1, 'x'); d.scenes[0].data.channels[0].fader = 5 }) }
    expect(run(make(true), (d) => recallScene(d, 1)).channels[0].fader).toBe(5)
    const no = run(make(false), (d) => recallScene(d, 1))
    expect([no.channels[0].fader, no.ui.denied]).toEqual([-138, 1])
  })
  it('a user who is no Power User cannot give rights, screens stay free', () => {
    const r = run(as(() => {}), (d) => { setAll(d.users.guest, false); d.users.keys[0].level.may.osc = true; d.ui.selected = 9 })
    expect([r.users.guest.may.osc, r.users.keys[0].level.may.osc, r.ui.selected]).toEqual([true, false, 9])
  })
  it('keys are the project\'s: never in a settings file; a .DM7U holds one key', () => {
    const s = produce(createDm7State(), (d) => { const k = newKey('Secret1'); k.pass = 'pw12'; saveKey(d, 1, k) })
    expect(encodeDm7f(s) + encodeDm7Json(s)).not.toMatch(/Secret1|pw12/)
    const back = decodeKey(encodeKey(s.users.keys[0]))
    expect(back).toMatchObject({ name: 'Secret1', pass: 'pw12' })
    expect(decodeKey('{"a":1}')).toBeNull()
    expect(decodeKey('x')).toBeNull()
    expect(parseDm7State(JSON.parse(JSON.stringify(s))).users.keys).toEqual(s.users.keys)
  })
})
