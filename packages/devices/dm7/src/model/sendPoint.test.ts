// Send points (RM p.117-118 BUS SETUP (Send Point), p.161, p.258 Direct Out): which levels each point takes.
import { describe, expect, it } from 'vitest'
import { dbToGain, mixGains } from './gains'
import { ROUTE_FACTORY, routeOf, setRoute } from './sendPoint'
import { createDm7State, parseDm7State, type Dm7State } from './state'
import { syncLinks } from './chjob'
import { produce } from 'immer'

const at = (f: (s: Dm7State) => void) => {
  const s = createDm7State()
  s.channels[0].fader = -10
  s.channels[0].sends[0] = { level: 0, on: true, pre: true }
  s.channels[0].sends[1] = { level: 0, on: true, pre: false }
  f(s)
  return mixGains(s).strips[0]
}

describe('send points', () => {
  it('the factory send: Pre Fader, Post ON, Follow ON', () => {
    expect(routeOf(ROUTE_FACTORY)).toEqual({ pre: 4, post: 1, on: true, fader: false, dca: false })
    expect(createDm7State().channels[0].route).toHaveLength(60)
  })
  it('Follow ON off: a muted channel still feeds its pre send', () => {
    expect(at((s) => { s.channels[0].mute = true }).sends[0]).toBe(0)
    expect(at((s) => { s.channels[0].mute = true; setRoute(s.channels[0], 0, { on: false }) }).sends[0]).toBe(1)
  })
  it('Follow Fader and Follow DCA bring the fader and the DCA to a pre send', () => {
    const dca = (s: Dm7State) => { s.channels[0].dca[0] = true; s.dcas[0].fader = -6 }
    expect(at(dca).sends[0]).toBe(1)
    expect(at((s) => { dca(s); setRoute(s.channels[0], 0, { dca: true }) }).sends[0]).toBeCloseTo(dbToGain(-6), 6)
    expect(at((s) => { dca(s); setRoute(s.channels[0], 0, { dca: true, fader: true }) }).sends[0]).toBeCloseTo(dbToGain(-16), 6)
  })
  it('a muted DCA leaves pre sends playing', () => {
    expect(at((s) => { s.channels[0].dca[0] = true; s.dcas[0].mute = true }).sends).toEqual(expect.objectContaining({ 0: 1, 1: 0 }))
  })
  it('Post Fader passes a channel that is off when it does not follow ON; Post ON never does', () => {
    const off = (post: number) => at((s) => { s.channels[0].mute = true; setRoute(s.channels[0], 1, { post, on: false }) }).sends[1]
    expect(off(0)).toBeCloseTo(dbToGain(-10), 6)
    expect(off(1)).toBe(0)
  })
  it('a MATRIX send has its own point (sends 49-60)', () => {
    expect(at((s) => { s.channels[0].mtx[2] = { level: 0, on: true, pre: true }; setRoute(s.channels[0], 50, { fader: true }) }).matrix[2]).toBeCloseTo(dbToGain(-10), 6)
  })
  it('Direct Out: its point and Follow Fader, ON, DCA', () => {
    const d = (f: (s: Dm7State) => void) => at((s) => { s.channels[0].direct.on = true; s.channels[0].mute = true; f(s) }).direct
    expect(d(() => {})).toBe(1)
    expect(d((s) => { s.channels[0].direct.follow.on = true })).toBe(0)
    expect(d((s) => { s.channels[0].direct.follow.fader = true })).toBeCloseTo(dbToGain(-10), 6)
    expect(d((s) => { s.channels[0].direct.point = 'POST FADER' })).toBeCloseTo(dbToGain(-10), 6)
    expect(d((s) => { s.channels[0].direct.point = 'POST ON' })).toBe(0)
  })
  it('points before the fader name the place in the channel they are taken at', () => {
    expect(at(() => {}).points).toBeNull()
    const p = at((s) => { setRoute(s.channels[0], 0, { pre: 0 }); s.channels[0].direct.point = 'MID PROC' }).points!
    expect([p[0], p[1], p[60]]).toEqual([0, 6, 3])
  })
})

describe('output channels (BUS SETUP, Send Point (Output))', () => {
  const mix = (f: (s: Dm7State) => void) => { const s = createDm7State(); s.mixes[0].fader = -10; s.mixes[0].toStereo = true; s.mixes[0].matrix[0] = { level: 0, on: true, pre: true }; f(s); return mixGains(s).mixes[0] }
  it('a pre MATRIX send leaves the MIX fader out, a post one takes it', () => {
    expect(mix(() => {}).matrix[0]).toBe(1)
    expect(mix((s) => { s.mixes[0].matrix[0].pre = false }).matrix[0]).toBeCloseTo(dbToGain(-10), 6)
    expect(mix((s) => { s.mixes[0].mute = true }).matrix[0]).toBe(0)
    expect(mix((s) => { s.mixes[0].mute = true; setRoute(s.mixes[0], 0, { on: false }) }).matrix[0]).toBe(1)
  })
  it('To Stereo send point: Pre Fader, Post Fader or Post ON', () => {
    const l = (point: string, mute = false) => mix((s) => { s.mixes[0].stPoint = point; s.mixes[0].mute = mute }).l
    expect(l('PRE FADER', true)).toBeCloseTo(Math.SQRT1_2, 6)
    expect(l('POST FADER', true)).toBeCloseTo(Math.SQRT1_2 * dbToGain(-10), 6)
    expect(l('POST ON', true)).toBe(0)
  })
})

it('saved with the project, linked channels share them, older projects get the factory ones', () => {
  const s = createDm7State()
  setRoute(s.channels[3], 7, { pre: 1 })
  s.channels[3].link = s.channels[4].link = 1
  expect(routeOf(parseDm7State(JSON.parse(JSON.stringify(s))).channels[3].route[7]).pre).toBe(1)
  const old = JSON.parse(JSON.stringify(s))
  for (const c of old.channels) { delete c.route; delete c.insPt; c.direct = { on: true, level: 0, point: 'POST ON' } }
  const back = parseDm7State(old).channels[3]
  expect(back).toMatchObject({ insPt: 'PRE FADER', direct: { point: 'POST ON', follow: { on: false, fader: false, dca: false } } })
  expect(back.route[7]).toBe(ROUTE_FACTORY)
  const n = produce(s, (d) => { setRoute(d.channels[3], 9, { post: 0 }); d.channels[3].insPt = 'POST ON' })
  expect(syncLinks(s, n).channels[4]).toMatchObject({ insPt: 'POST ON' })
  expect(routeOf(syncLinks(s, n).channels[4].route[9]).post).toBe(0)
})
