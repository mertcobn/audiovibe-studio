// The PM7's own plug-ins and every one of the 48 with its starting values: sound, limits, and what the knobs do.
import { describe, expect, it } from 'vitest'
import { PLUGINS, plugDefaults, type Params } from '../model/plugins'
import { createRack, createPlug } from '../model/rackState'
import { createPm7State } from '../model/state'
import { rackUnits } from './rackParams'
import { RackEngine, type Host } from './rackEngine'

const FS = 48000
const Q = 128
/** A plug-in inserted in channels 1 and 2, fed a sine (or `make`), its output's last half. */
function play(type: string, version: string, set: Params = {}, hz = 1000, amp = 0.25, blocks = 400, make?: (n: number, side: number) => number) {
  const s = createPm7State()
  const u = createPlug(type, version)
  u.params.forEach((p) => Object.assign(p, set))
  u.src = ['ins 0 0 ch 1', 'ins 0 0 ch 2']
  s.rack = { ...createRack(), units: { 0: u } }
  const e = new RackEngine(FS, 120)
  e.setUnits(rackUnits(s, FS, new Map()))
  const dual = version === 'DUAL'
  e.wire({ inserts: [[0, 1, 0, 'p0.0', 0], [1, 1, 0, dual ? 'p0.1' : 'p0.0', dual ? 0 : 1]], sends: [], returns: [], cues: [], keys: [], outs: [] })
  const nodes: Host[] = [0, 1].map(() => ({ buf: new Float32Array(Q), live: true }))
  let peak = 0
  let sum = 0
  let min = 0
  for (let b = 0; b < blocks; b++) {
    for (const [k, n] of nodes.entries()) for (let i = 0; i < Q; i++) n.buf[i] = make ? make(b * Q + i, k) : amp * Math.sin((2 * Math.PI * hz * (b * Q + i)) / FS)
    e.insert((i) => nodes[i], 0, 1)
    for (let i = 0; i < Q; i++) { const v = nodes[0].buf[i]; expect(Number.isFinite(v)).toBe(true); if (b > blocks / 2) { peak = Math.max(peak, Math.abs(v)); sum += v * v } }
    min = Math.min(min, ...(e.meters()[`p0.0`]?.gr ?? []))
  }
  return { peak, rms: Math.sqrt((sum / ((blocks / 2 - 1) * Q)) * 2), gr: min }
}
const db = (g: number) => 20 * Math.log10(g)

describe('plug-ins', () => {
  it('all 48 sound with their starting values', () => {
    const silent: string[] = []
    for (const t of PLUGINS.filter((p) => !p.off)) for (const v of t.versions ? ['STEREO', 'DUAL'] : ['']) {
      const { peak } = play(t.name, v, {}, 500, 0.25, 220)
      if (!(peak > 0.005 && peak < 4)) silent.push(`${t.name} ${v} ${peak}`)
    }
    expect(silent).toEqual([])
    expect(PLUGINS.filter((p) => !p.off)).toHaveLength(48)
  })
  it('RupertEQ773 and 810: gain at their bands, none with EQL and ALL EQ off', () => {
    expect(db(play('RupertEQ773', 'STEREO', { 'MF FREQ': '1.6k', 'MF GAIN': 12 }, 1600, 0.05).rms / 0.05)).toBeCloseTo(12, 0)
    expect(Math.abs(db(play('RupertEQ773', 'STEREO', { 'MF FREQ': '1.6k', 'MF GAIN': 12, EQL: 'OFF' }, 1600, 0.05).rms / 0.05))).toBeLessThan(0.3)
    expect(db(play('RupertEQ810', 'DUAL', { 'HMF FREQ': 2000, 'HMF GAIN': -12 }, 2000, 0.05).rms / 0.05)).toBeCloseTo(-12, 0)
    expect(db(play('RupertEQ810', 'DUAL', { HPF: '330' }, 82, 0.05).rms / 0.05)).toBeLessThan(-20)
  })
  it('DynamicEQ4: a loud band is cut, a quiet one left', () => {
    const loud = play('DynamicEQ4', 'STEREO', { 'B THRESHOLD': -30 }, 500, 0.5).rms / 0.5
    const quiet = play('DynamicEQ4', 'STEREO', { 'B THRESHOLD': -30 }, 500, 0.005).rms / 0.005
    expect(db(loud)).toBeLessThan(-8)
    expect(Math.abs(db(quiet))).toBeLessThan(1)
  })
  it('compressors turn down what is over their threshold, the louder the more', () => {
    for (const [t, set] of [['RupertComp754', { 'COMP THRESHOLD': -10, 'COMP RATIO': '4:1' }], ['RupertComp830', { THRESHOLD: -40, RATIO: 4 }]] as [string, Params][]) {
      const [a, b] = [0.02, 0.5].map((x) => db(play(t, 'STEREO', set, 1000, x).rms / x))
      expect(a - b, t).toBeGreaterThan(10)
      expect(play(t, 'STEREO', set, 1000, 0.5).gr, t).toBeLessThan(-10)
    }
    expect(Math.abs(db(play('RupertComp754', 'STEREO', { 'COMP THRESHOLD': -10, BLEND: 0 }, 1000, 0.5).rms / 0.5))).toBeLessThan(0.2)
  })
  it('Portico5045: what is under the threshold comes down by DEPTH', () => {
    const p = { THRESHOLD: -30, DEPTH: -20 }
    expect(db(play('Portico5045', 'STEREO', p, 1000, 0.003).rms / 0.003)).toBeCloseTo(-20, 0)
    expect(db(play('Portico5045', 'STEREO', p, 1000, 0.3).rms / 0.3)).toBeCloseTo(0, 0)
  })
  it('MBC4: flat when no band works, each band has its own gain', () => {
    const off = Object.fromEntries(['LOW', 'LOW MID', 'HIGH MID', 'HIGH'].flatMap((b) => [[`${b} IN`, 'OFF'], [`${b} GAIN`, 0]]))
    for (const hz of [60, 80, 300, 1000, 4000, 8000]) expect(Math.abs(db(play('MBC4', 'STEREO', { ...off, HARMO: 'OFF' }, hz, 0.1).rms / 0.1)), `${hz}`).toBeLessThan(0.6)
    expect(db(play('MBC4', 'STEREO', { ...off, HARMO: 'OFF', 'LOW MID IN': 'ON', 'LOW MID THRESH': 0, 'LOW MID GAIN': 6 }, 300, 0.1).rms / 0.1)).toBeCloseTo(6, 0)
  })
  it('Analog Delay: an impulse comes back after DELAY', () => {
    const s = plugDefaults(PLUGINS.find((p) => p.name === 'Analog Delay')!, '')
    expect(s.DELAY).toBe(400)
    // only the repeat is in the second half of 0.6 s
    expect(play('Analog Delay', '', { MIX: 10, FEEDBACK: 0 }, 0, 0, 225, (n) => (n < 480 ? 0.5 : 0)).peak).toBeGreaterThan(0.1)
    expect(play('Analog Delay', '', { MIX: 0 }, 0, 0, 225, (n) => (n < 480 ? 0.5 : 0)).peak).toBeLessThan(0.001)
  })
  it('the reverbs hear the right input as the left one', () => {
    const x = (n: number) => 0.25 * Math.sin((2 * Math.PI * 500 * n) / FS)
    for (const t of PLUGINS.filter((p) => !p.off && p.ins === 2 && /rev/i.test(p.name))) {
      const v = t.versions ? 'STEREO' : ''
      const [left, right] = [0, 1].map((side) => play(t.name, v, {}, 0, 0, 400, (n, k) => (k === side ? x(n) : 0)).rms)
      expect(Math.abs(db(right / left)), t.name).toBeLessThan(3)
    }
  })
  it('MBC4 STEREO: sides that differ are not turned down more than the same sound on both', () => {
    const at = (hz: number, n: number) => 0.4 * Math.sin((2 * Math.PI * hz * n) / FS)
    const same = play('MBC4', 'STEREO', {}, 0, 0, 400, (n) => at(1000, n)).rms
    const apart = play('MBC4', 'STEREO', {}, 0, 0, 400, (n, k) => at(k ? 1370 : 1000, n)).rms
    expect(Math.abs(db(apart / same))).toBeLessThan(1.5)
  })
  it('the first order types of Equalizer601 are half as steep', () => {
    const cut = (type: string) => db(play('Equalizer601', 'STEREO', { 'LO SW': 'ON', 'LO TYPE': type, 'LO F': 800 }, 100, 0.1).rms / 0.1)
    expect(cut('HPF-1')).toBeGreaterThan(-20)
    expect(cut('HPF-2')).toBeLessThan(-30)
  })
})
