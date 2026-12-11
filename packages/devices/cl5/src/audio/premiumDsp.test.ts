// The PREMIUM RACK processors (premiumDsp.ts): each one's main knobs do what the RM p146-152 says.
import { describe, expect, it } from 'vitest'
import { createPremiumUnit } from '../model/premium'
import { PREMIUM_TYPES, type PremiumType } from '../model/rack'
import { dynEqSlope, makePremium } from './premiumDsp'

const FS = 48000
const Q = 128
const sec = (s: number) => Math.round((s * FS) / Q) * Q
const sine = (f: number, s: number, amp: number) => Float32Array.from({ length: sec(s) }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / FS))
const rms = (x: Float32Array, a = 0, b = x.length) => {
  let e = 0
  for (let i = a; i < b; i++) e += x[i] * x[i]
  return Math.sqrt(e / Math.max(1, b - a))
}
const db = (v: number) => 20 * Math.log10(v + 1e-12)

function run(type: PremiumType, set: Record<string, number | string>, x: Float32Array): Float32Array {
  const p = makePremium(type, FS)!
  p.configure({ ...createPremiumUnit(type), ...set })
  const out = new Float32Array(x.length)
  for (let i = 0; i < x.length; i += Q) p.process(x.subarray(i, i + Q), out.subarray(i, i + Q), Q)
  return out
}
/** Level change in dB of a steady tone after `from` seconds. */
const change = (type: PremiumType, set: Record<string, number | string>, f: number, amp: number) => {
  const x = sine(f, 1, amp)
  return db(rms(run(type, set, x), sec(0.5))) - db(rms(x, sec(0.5)))
}

describe('PREMIUM RACK processors (premiumDsp.ts)', () => {
  it('there is a processor for each of the 7 types; the starting values keep a quiet tone as it is (Portico5043: + its GAIN 4 dB)', () => {
    for (const t of PREMIUM_TYPES) {
      expect(makePremium(t, FS), t).not.toBeNull()
      const out = run(t, {}, sine(1000, 0.5, 0.01))
      expect(out.every((v) => Number.isFinite(v)), t).toBe(true)
      const gain = t === 'Portico5043' ? 4 : 0
      expect(Math.abs(db(rms(out, sec(0.3))) - db(0.01 * Math.SQRT1_2) - gain), t).toBeLessThan(1)
    }
  })

  it('silence in: silence out', () => {
    for (const t of PREMIUM_TYPES) expect(run(t, {}, new Float32Array(sec(0.1))).every((v) => v === 0), t).toBe(true)
  })

  it('Portico5033: MF GAIN +12 dB at 1 kHz boosts 1 kHz; MF IN off, ALL BYPASS: flat; TRIM -6 dB', () => {
    expect(change('Portico5033', { 'MF FREQ': 1000, 'MF GAIN': 12 }, 1000, 0.05)).toBeCloseTo(12, 0)
    expect(change('Portico5033', { 'MF FREQ': 1000, 'MF GAIN': 12, 'MF IN': 'OFF' }, 1000, 0.05)).toBeCloseTo(0, 1)
    expect(change('Portico5033', { 'MF FREQ': 1000, 'MF GAIN': 12, 'ALL BYPASS': 'ON' }, 1000, 0.05)).toBeCloseTo(0, 1)
    expect(change('Portico5033', { TRIM: -6 }, 1000, 0.05)).toBeCloseTo(-6, 1)
    expect(change('Portico5033', { 'LF GAIN': -12, 'LF FREQ': 100 }, 40, 0.05)).toBeLessThan(-9)
  })

  it('Portico5043: a loud tone over THRESHOLD is turned down by RATIO; FB too; IN off passes', () => {
    const set = { THRESHOLD: -30, RATIO: 10, ATTACK: 20, RELEASE: 100, GAIN: 0, FB: 'OFF' }
    expect(change('Portico5043', set, 1000, 0.5)).toBeLessThan(-18)
    // FB: the detector hears the turned-down output, so it turns down less (24 dB over at 10:1: about 11 dB)
    const fb = change('Portico5043', { ...set, FB: 'ON' }, 1000, 0.5)
    expect(fb).toBeLessThan(-8)
    expect(fb).toBeGreaterThan(-15)
    expect(change('Portico5043', { ...set, IN: 'OFF' }, 1000, 0.5)).toBeCloseTo(0, 1)
    expect(change('Portico5043', { ...set, THRESHOLD: 0 }, 1000, 0.05)).toBeCloseTo(0, 1)
  })

  it('U76: more INPUT, more compression; OUTPUT sets the level; ALL squashes hardest', () => {
    const lvl = (set: Record<string, number | string>) => change('U76', { RATIO: '4', ...set }, 1000, 0.25)
    expect(lvl({ INPUT: -20, OUTPUT: -12 - 16 })).toBeLessThan(lvl({ INPUT: -36, OUTPUT: -12 }) - 3)
    expect(lvl({ OUTPUT: -22 })).toBeCloseTo(lvl({ OUTPUT: -12 }) - 10, 0)
    expect(lvl({ INPUT: -20, RATIO: 'ALL' })).toBeLessThan(lvl({ INPUT: -20, RATIO: '4' }))
  })

  it('Opt-2A: more PEAK REDUCTION, more gain reduction; GAIN raises the output', () => {
    const pr0 = change('Opt-2A', {}, 1000, 0.25)
    const pr20 = change('Opt-2A', { 'PEAK REDUCTION': 20 }, 1000, 0.25)
    expect(pr20).toBeLessThan(pr0 - 6)
    expect(change('Opt-2A', { 'PEAK REDUCTION': 20, GAIN: 10 }, 1000, 0.25)).toBeCloseTo(pr20 + 10, 0)
  })

  it('EQ-1A: LOW BOOST lifts the lows, HIGH BOOST the highs, HIGH ATTEN cuts the top; IN off is flat', () => {
    expect(change('EQ-1A', { 'LOW FREQUENCY': '60', 'LOW BOOST': 10 }, 40, 0.05)).toBeGreaterThan(8)
    expect(change('EQ-1A', { 'HIGH FREQUENCY': '8k', 'HIGH BOOST': 10, 'BAND WIDTH': 5 }, 8000, 0.05)).toBeGreaterThan(8)
    expect(change('EQ-1A', { 'ATTEN SEL': '10k', 'HIGH ATTEN': 10 }, 16000, 0.05)).toBeLessThan(-8)
    expect(change('EQ-1A', { 'LOW BOOST': 10, IN: 'OFF' }, 40, 0.05)).toBeCloseTo(0, 1)
  })

  it('Dynamic EQ: ratios cut (x:1) or boost (1:x)', () => {
    expect(dynEqSlope('1.00:1')).toBeCloseTo(0)
    expect(dynEqSlope('2.00:1')).toBeCloseTo(-0.5)
    expect(dynEqSlope('∞:1')).toBe(-1)
    expect(dynEqSlope('1:1.50')).toBeCloseTo(0.5)
  })

  it('Dynamic EQ: a loud 5 kHz over THRESHOLD is cut (a de-esser); a quiet one is left; BELOW boosts a quiet band', () => {
    const deEss = { '2 FREQUENCY': 5000, '2 Q': 2, '2 THRESHOLD': -30, '2 RATIO': '∞:1', '1 ON': 'OFF' }
    expect(change('Dynamic EQ', deEss, 5000, 0.3)).toBeLessThan(-10)
    expect(change('Dynamic EQ', deEss, 5000, 0.003)).toBeCloseTo(0, 0)
    // a 1 kHz tone is outside the band: barely touched
    expect(Math.abs(change('Dynamic EQ', deEss, 500, 0.3))).toBeLessThan(2)
    const lift = { '1 FREQUENCY': 1000, '1 Q': 2, '1 THRESHOLD': -20, '1 RATIO': '1:1.50', '1 MODE': 'BELOW', '2 ON': 'OFF' }
    expect(change('Dynamic EQ', lift, 1000, 0.01)).toBeGreaterThan(5)
  })

  it('Buss Comp 369: COMP and LIMIT turn a loud tone down; INPUT ADJUST alone changes nothing (RM p151)', () => {
    const off = { 'COMP IN': 'OFF', 'LIMIT IN': 'OFF' }
    expect(change('Buss Comp 369', { ...off, 'INPUT ADJUST': 5 }, 1000, 0.25)).toBeCloseTo(0, 1)
    expect(change('Buss Comp 369', { 'LIMIT IN': 'OFF', 'COMP THRESHOLD': -30, 'COMP RATIO': '6:1', 'COMP RECOVERY': '100ms' }, 1000, 0.25)).toBeLessThan(-10)
    // the limiter holds the peaks under its threshold
    const lim = run('Buss Comp 369', { 'COMP IN': 'OFF', 'LIMIT THRESHOLD': -10, 'LIMIT RECOVERY': '50ms' }, sine(1000, 1, 0.9))
    let pk = 0
    for (let i = sec(0.5); i < lim.length; i++) pk = Math.max(pk, Math.abs(lim[i]))
    expect(db(pk)).toBeLessThan(-8)
    // a1: still works
    expect(change('Buss Comp 369', { 'LIMIT IN': 'OFF', 'COMP THRESHOLD': -30, 'COMP RECOVERY': 'a1' }, 1000, 0.25)).toBeLessThan(-6)
  })
})

describe('PREMIUM RACK STEREO LINK (RM p145: STEREO, one unit on both sides)', () => {
  /** L loud, R quiet; each side its own processor, linked (shared detector) or not. */
  function pair(type: PremiumType, set: Record<string, number | string>, linked: boolean): [Float32Array, Float32Array] {
    const xl = sine(1000, 1, 0.9)
    const xr = sine(1000, 1, 0.05)
    const [pl, pr] = [makePremium(type, FS)!, makePremium(type, FS)!]
    for (const p of [pl, pr]) p.configure({ ...createPremiumUnit(type), ...set })
    const ol = new Float32Array(xl.length)
    const or = new Float32Array(xr.length)
    const abs = new Float32Array(Q)
    const mid = new Float32Array(Q)
    for (let i = 0; i < xl.length; i += Q) {
      const l = xl.subarray(i, i + Q)
      const r = xr.subarray(i, i + Q)
      for (let k = 0; k < Q; k++) {
        abs[k] = Math.max(Math.abs(l[k]), Math.abs(r[k]))
        mid[k] = (l[k] + r[k]) / 2
      }
      pl.setLink(linked ? abs : null, linked ? mid : null)
      pr.setLink(linked ? abs : null, linked ? mid : null)
      pl.process(l, ol.subarray(i, i + Q), Q)
      pr.process(r, or.subarray(i, i + Q), Q)
    }
    return [ol, or]
  }
  const gainDb = (out: Float32Array, amp: number) => db(rms(out, sec(0.5))) - db(amp * Math.SQRT1_2)

  for (const [type, set] of [
    ['U76', { INPUT: -10 }],
    ['Opt-2A', { 'PEAK REDUCTION': 20 }],
    ['Portico5043', { THRESHOLD: -30, GAIN: 0 }],
    ['Buss Comp 369', { 'COMP THRESHOLD': -30 }],
  ] as [PremiumType, Record<string, number | string>][]) {
    it(`${type}: linked, the quiet side is turned down as much as the loud one`, () => {
      const [ul, ur] = pair(type, set, false)
      const [ll, lr] = pair(type, set, true)
      // unlinked the quiet side keeps more gain than the loud one; linked both get the same
      expect(gainDb(ur, 0.05) - gainDb(ul, 0.9)).toBeGreaterThan(3)
      expect(Math.abs(gainDb(lr, 0.05) - gainDb(ll, 0.9))).toBeLessThan(1)
    })
  }
})
