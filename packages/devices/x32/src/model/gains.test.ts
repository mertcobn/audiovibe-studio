import { describe, expect, it } from 'vitest'
import { dbToGain, mixGains, panGains } from './gains'
import { createX32State, OFF_DB } from './state'

const open = () => {
  const s = createX32State()
  s.strips[0].fader = 0
  s.main.fader = 0
  return s
}

describe('X32 gains', () => {
  it('fader −∞ is silence, 0 dB is unity', () => {
    expect(dbToGain(OFF_DB)).toBe(0)
    expect(dbToGain(0)).toBe(1)
    expect(dbToGain(-20)).toBeCloseTo(0.1)
  })

  it('pans equal power: centre −3 dB a side, hard left all left', () => {
    const [l, r] = panGains(0)
    expect(l).toBeCloseTo(Math.SQRT1_2)
    expect(r).toBeCloseTo(Math.SQRT1_2)
    const [l2, r2] = panGains(-100)
    expect(l2).toBeCloseTo(1)
    expect(r2).toBeCloseTo(0)
  })

  it('a channel at 0 dB in the centre reaches main L and R at −3 dB', () => {
    const g = mixGains(open())
    expect(g.strips[0].l).toBeCloseTo(Math.SQRT1_2)
    expect(g.strips[0].r).toBeCloseTo(Math.SQRT1_2)
    expect(g.strips[1].l).toBe(0) // fader at −∞
  })

  it('mute, a muted DCA and an active mute group silence the channel and its sends', () => {
    for (const set of [
      (s: ReturnType<typeof open>) => (s.strips[0].mute = true),
      (s: ReturnType<typeof open>) => { s.strips[0].dca[2] = true; s.dcas[2].mute = true },
      (s: ReturnType<typeof open>) => { s.strips[0].muteGroups[1] = true; s.muteGroups[1] = true },
    ]) {
      const s = open()
      s.strips[0].sends[0] = { level: 0, on: true }
      s.buses[0].tap = 'pre'
      set(s)
      const g = mixGains(s).strips[0]
      expect([g.l, g.r, g.mono, ...g.sends]).toEqual(Array(19).fill(0))
    }
  })

  it('a DCA fader adds its level to the channel fader', () => {
    const s = open()
    s.strips[0].dca[0] = true
    s.dcas[0].fader = -10
    expect(mixGains(s).strips[0].l).toBeCloseTo(Math.SQRT1_2 * dbToGain(-10))
  })

  it('pre-fader sends ignore the fader, post-fader sends follow it', () => {
    const s = open()
    s.strips[0].fader = -20
    s.strips[0].sends[0] = { level: 0, on: true }
    s.strips[0].sends[1] = { level: -6, on: true }
    s.strips[0].sends[2] = { level: 0, on: false }
    s.buses[0].tap = 'pre'
    s.buses[1].tap = 'post'
    const g = mixGains(s).strips[0]
    expect(g.sends[0]).toBeCloseTo(1)
    expect(g.sends[1]).toBeCloseTo(dbToGain(-26))
    expect(g.sends[2]).toBe(0)
  })

  it('outputs 1-14 play mix buses 1-14, 15/16 main L/R, aux outs buses 1-6', () => {
    const g = mixGains(open())
    expect(g.outputs.slice(0, 16)).toEqual([...Array.from({ length: 14 }, (_, i) => `bus${i + 1}`), 'mainL', 'mainR'])
    expect(g.outputs.slice(16, 22)).toEqual(['bus1', 'bus2', 'bus3', 'bus4', 'bus5', 'bus6'])
    expect(g.outputs.slice(22)).toEqual(['monL', 'monR'])
  })

  it('monitor plays main LR until something is soloed (PFL)', () => {
    const s = open()
    expect(mixGains(s).soloActive).toBe(false)
    s.strips[3].solo = true
    const g = mixGains(s)
    expect(g.soloActive).toBe(true)
    expect(g.strips[3].solo).toBeCloseTo(Math.SQRT1_2)
    expect(g.strips[0].solo).toBe(0)
  })

  it('monitor and phones levels, dim −20 dB, mono', () => {
    const s = open()
    s.monitor = { ...s.monitor, phones: 0, level: -10, mono: true, dim: true }
    const g = mixGains(s)
    expect(g.phones).toBeCloseTo(1)
    expect(g.monitor).toBeCloseTo(dbToGain(-30))
    expect(g.monitorMono).toBe(true)
  })

  it('OUT and AUX OUT play what ROUTING patches; talkback dims the monitor', () => {
    const s = createX32State()
    s.routing.out[0] = 'mainL'
    s.routing.aux[5] = 'mtx2'
    const g = mixGains(s)
    expect(g.outputs[0]).toBe('mainL')
    expect(g.outputs[21]).toBe('mtx2')
    expect(g.outputs[22]).toBe('monL')
    s.monitor.level = 0
    const loud = mixGains(s).monitor
    s.talk.a = true
    expect(mixGains(s).monitor).toBeCloseTo(loud * Math.pow(10, s.setup.dim / 20), 6)
  })
})
