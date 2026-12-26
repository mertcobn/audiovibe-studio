// Every Premium Rack processor of the DM7 (RM p.350) as a channel insert: mounted with its starting values it passes sound, and
// the ones that shape it do so when a knob is turned.
import { describe, expect, it } from 'vitest'
import { createDm7State } from '../model/state'
import { PREMIUM_NAMES, premiumKnobs, premiumParams, premiumText, setPremiumType, stepPremiumCh, turnRack } from '../model/rack'
import { makeInsert } from './insert'

const FS = 48000
/** Level of `freq` after the rack's processor, dB re the input. */
function run(type: string, turns: [string, number][] = [], freq = 1000, level = 0.25): number {
  const s = createDm7State()
  setPremiumType(s, 0, type)
  for (const [name, n] of turns) turnRack(s, `pr0:${name}`, n)
  const p = makeInsert(type, FS)
  p.configure(premiumParams(s.rack.premium[0]))
  const x = new Float32Array(128)
  const y = new Float32Array(128)
  let [a, b] = [0, 0]
  for (let q = 0; q < 300; q++) {
    for (let i = 0; i < 128; i++) x[i] = level * Math.sin((2 * Math.PI * freq * (q * 128 + i)) / FS)
    p.process(x, y, 128)
    if (q > 200) for (let i = 0; i < 128; i++) { a += x[i] * x[i]; b += y[i] * y[i] }
  }
  return 10 * Math.log10(b / a)
}

describe('Premium Rack processors (RM p.350)', () => {
  it('has all of them', () => {
    for (const t of ['Vintage Phaser', 'HQ. Pitch', 'Portico5033', 'EQ-1A', 'Equalizer601', 'Dynamic EQ', 'Dynamic EQ4', 'Portico5043', 'Portico 5045', 'U76', 'Opt-2A', 'Comp276', 'Buss Comp 369', 'MBC4', 'DaNSe']) expect(PREMIUM_NAMES).toContain(t)
  })
  it.each(PREMIUM_NAMES)('%s passes sound and every knob has a text', (type) => {
    expect(run(type)).toBeGreaterThan(-30)
    const s = createDm7State()
    setPremiumType(s, 0, type)
    const names = premiumKnobs(type)
    expect(names.length).toBeGreaterThan(2)
    for (const n of names) expect(premiumText(s.rack.premium[0], n), n).not.toBe('')
  })
  it('Equalizer601 boosts, Portico 5045 turns what is under its threshold down, Comp276 and MBC4 compress more with more drive', () => {
    expect(run('Equalizer601', [['MID2 F', 0], ['MID2 G', 200]], 800) - run('Equalizer601', [], 800)).toBeGreaterThan(3)
    expect(run('Portico 5045', [], 1000, 0.001)).toBeLessThan(-6)
    expect(run('Portico 5045', [], 1000, 0.5)).toBeCloseTo(0, 0)
    expect(run('Comp276', [['INPUT', 100]], 1000, 0.9)).toBeLessThan(run('Comp276', [['INPUT', 100]], 1000, 0.01) - 3)
    expect(run('MBC4', [], 1000, 0.9)).toBeLessThan(run('MBC4', [], 1000, 0.001) - 3)
  })
  it('a channel takes four inserts, A-D: the Insert field skips full ones', () => {
    const s = createDm7State()
    for (let r = 0; r < 4; r++) { setPremiumType(s, r, 'U76'); s.rack.premium[r].ch = 0 }
    setPremiumType(s, 4, 'U76')
    stepPremiumCh(s, 4, 1)
    expect(s.rack.premium[4].ch).toBe(1)
  })
})
