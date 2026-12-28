import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { syncChPairs, syncLinks, togglePair } from './chjob'
import { lcrGains, toggleToSt } from './lcr'
import { mixGains } from './gains'
import { createDm7State, parseDm7State, type Dm7State } from './state'

const paired = (): Dm7State => produce(createDm7State(), (d) => { togglePair(d, 0, 1) })
const edit = (s: Dm7State, fn: (d: Dm7State) => void) => syncChPairs(s, produce(s, fn))

describe('channel pair GANG (RM p.255-256, p.261)', () => {
  it('GANG on: A.Gain, D.Gain and delay move together keeping their difference', () => {
    let s = paired()
    s = produce(s, (d) => { d.channels[1].gain = 20; d.channels[1].dgain = -3; d.channels[1].delay.ms = 5 })
    s = edit(s, (d) => { d.channels[0].gain += 4; d.channels[0].dgain += 1.5; d.channels[0].delay.ms += 2 })
    expect([s.channels[1].gain, s.channels[1].dgain, s.channels[1].delay.ms]).toEqual([24, -1.5, 7])
  })
  it('GANG off: each side keeps its own gain and delay time; delay ON still goes to both', () => {
    let s = produce(paired(), (d) => { d.chGang.gain[0] = false; d.chGang.delay[0] = false })
    s = edit(s, (d) => { d.channels[0].gain = 30; d.channels[0].delay.ms = 9; d.channels[0].delay.on = true })
    expect([s.channels[1].gain, s.channels[1].delay.ms, s.channels[1].delay.on]).toEqual([-6, 0, true])
  })
})

describe('ST / LCR mode (RM p.330)', () => {
  it('CSR 0 % is an L/R pan, 100 % at centre feeds only STEREO B', () => {
    expect(lcrGains(0, 0).c).toBe(0)
    const g = lcrGains(0, 100)
    expect([g.l, g.r, g.c]).toEqual([0, 0, 1])
  })
  it('in LCR mode TO ST A and TO ST B switch together and STEREO B gets the centre', () => {
    const s = produce(createDm7State(), (d) => {
      const c = d.channels[0]
      c.lcr = true
      c.csr = 100
      toggleToSt(c, 'B')
    })
    expect([s.channels[0].toStereo, s.channels[0].toStereoB]).toEqual([false, false])
    const on = produce(s, (d) => { toggleToSt(d.channels[0], 'A'); d.channels[0].fader = 0 })
    expect([on.channels[0].toStereo, on.channels[0].toStereoB]).toEqual([true, true])
    const strip = mixGains(on).strips[0]
    expect(strip.l).toBeCloseTo(0)
    expect(strip.bl).toBeGreaterThan(0.9)
  })
})

describe('CH LINK groups (Channel Link p.339)', () => {
  it('input channels take groups up to 52, output channels up to 30', () => {
    const s = parseDm7State(produce(createDm7State(), (d) => { d.channels[0].link = 52; d.mixes[0].link = 45 }))
    expect([s.channels[0].link, s.mixes[0].link]).toEqual([52, 30])
  })
  it('a linked MIX fader and ON go to the other outputs of its group', () => {
    const s = produce(createDm7State(), (d) => { d.mixes[2].link = 7; d.matrices[0].link = 7 })
    const n = syncLinks(s, produce(s, (d) => { d.mixes[2].fader = -12; d.mixes[2].mute = true }))
    expect([n.matrices[0].fader, n.matrices[0].mute, n.mixes[3].fader]).toEqual([-12, true, 0])
  })
})

describe('scene protect and sort (RM p.73-74, p.289)', () => {
  it('a protected scene is not overwritten, updated or deleted', async () => {
    const { storeScene, updateScene, deleteScene, toggleProtect, sceneOrder } = await import('./scenes')
    let s = produce(createDm7State(), (d) => { storeScene(d, 3, 'B'); storeScene(d, 5, 'A'); toggleProtect(d, 3) })
    s = produce(s, (d) => { storeScene(d, 3, 'X'); d.ui.sceneCur = 3; updateScene(d); deleteScene(d, 3) })
    expect(s.scenes.find((e) => e.no === 3)?.title).toBe('B')
    expect(sceneOrder(s, 'title', true)).toEqual([5, 3])
    expect(sceneOrder(s, 'title', false)).toEqual([3, 5])
  })
})
