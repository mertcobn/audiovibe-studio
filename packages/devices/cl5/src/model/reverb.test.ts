// The reverb parameters of the EFFECT racks as the mixer runs them (RM p261-262 Data List).
import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { createEffect } from './effect'
import { rackReverb } from './reverb'

const start = createInitialConsole()
const withFx = (type: string, set: Record<string, number | string> = {}) =>
  produce(start, (c) => {
    c.racks.fx[0].effect = type
    c.racks.fx[0].fx = createEffect(type)
    Object.assign(c.racks.fx[0].fx.params, set)
  })

describe('reverb parameters (reverb.ts)', () => {
  it('REVERB HALL: every knob reaches the reverb', () => {
    const s = rackReverb(
      withFx('REVERB HALL', { 'REV TIME': 3000, 'INI. DLY': 20, 'HI. RATIO': 0.5, 'LO. RATIO': 1.5, 'DIFF.': 8, DENSITY: 50, 'E/R DLY': 10, 'E/R BAL.': 40, HPF: 100, LPF: 'THRU', 'GATE LVL': -30, ATTACK: 5, HOLD: 100, DECAY: 200 }),
      1,
    )!
    expect(s).toMatchObject({ tone: 'hall', time: 3, preDelay: 0.02, hiRatio: 0.5, loRatio: 1.5, diffusion: 8, density: 0.5, erDelay: 0.01, erBal: 0.4, hpf: 100, lpf: 0 })
    expect(s.gate).toEqual({ level: -30, attack: 0.005, hold: 0.1, decay: 0.2 })
  })

  it('GATE LVL OFF: no gate; REV-X: LO.FREQ and ROOM SIZE', () => {
    expect(rackReverb(withFx('REVERB HALL', { 'GATE LVL': 'OFF' }), 1)!.gate).toBeNull()
    const x = rackReverb(withFx('REV-X ROOM', { 'LO.FREQ': 300, 'ROOM SIZE': 10, HPF: 'THRU', LPF: 8000 }), 1)!
    expect(x).toMatchObject({ tone: 'room', loFreq: 300, size: 0.5, hpf: 0, lpf: 8000 })
  })

  it('REV-X DECAY 0-53 sets the envelope (onset swell up to 0.15 s); the REVERB types have none', () => {
    expect(rackReverb(withFx('REV-X HALL', { DECAY: 53 }), 1)!.envelope).toBeCloseTo(0.15)
    expect(rackReverb(withFx('REV-X HALL', { DECAY: 0 }), 1)!.envelope).toBe(0)
    expect(rackReverb(withFx('REVERB HALL'), 1)!.envelope).toBeUndefined()
  })

  it('a new reverb starts from usable values: full diffusion and density, lows as long as REV TIME', () => {
    const s = rackReverb(withFx('REVERB HALL'), 1)!
    expect(s.diffusion).toBe(10)
    expect(s.density).toBe(1)
    expect(s.loRatio).toBe(1)
    expect(s.gate).toBeNull()
  })

  it('a reverb still on the old untouched guesses (HI/LO RATIO 0.1, DIFF. 0) plays the new starting values', () => {
    const s = rackReverb(withFx('REV-X HALL', { 'HI. RATIO': 0.1, 'LO. RATIO': 0.1, 'DIFF.': 0, 'ROOM SIZE': 0, DECAY: 0 }), 1)!
    const fresh = rackReverb(withFx('REV-X HALL'), 1)!
    expect(s).toEqual(fresh)
  })
})
