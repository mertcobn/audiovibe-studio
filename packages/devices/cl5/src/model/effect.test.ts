import { describe, expect, it } from 'vitest'
import { EFFECT_TYPES } from './rack'
import { EFFECT_PARAMS } from './effectData'
import {
  changeEffectType,
  createEffect,
  effectParams,
  formatParam,
  noteTarget,
  parseRange,
  setTempo,
  syncValue,
  turnEffectParam,
  turnParam,
  withFxStart,
} from './effect'

describe('effect parameter data (RM p261-273)', () => {
  it('every one of the 54 types has its parameter table', () => {
    for (const t of EFFECT_TYPES) expect(EFFECT_PARAMS[t.type]?.length, t.type).toBeGreaterThan(0)
  })

  it('numeric-looking ranges parse as numbers, the rest as lists', () => {
    for (const t of EFFECT_TYPES) {
      for (const p of effectParams(t.type)) {
        const raw = EFFECT_PARAMS[t.type].find(([n]) => n === p.name)![1]
        if (/^[+-]?\d[\d.]*\s*[a-zA-Z%]*\s*(-|to)\s*[+-]?\d/.test(raw)) expect(p.spec.kind, `${t.type} ${p.name} ${raw}`).toBe('num')
      }
    }
  })

  it('reads named values, mixed units and reversed ranges', () => {
    expect(parseRange('THRU, 21.2 Hz-8.00 kHz')).toMatchObject({ kind: 'num', from: 21.2, to: 8000, unit: 'Hz', log: true, pre: ['THRU'] })
    expect(parseRange('50.0 Hz-16.0 kHz, THRU')).toMatchObject({ from: 50, to: 16000, post: ['THRU'] })
    expect(parseRange('OFF, -60 to 0 dB')).toMatchObject({ from: -60, to: 0, unit: 'dB', pre: ['OFF'] })
    expect(parseRange('6.0 ms-46.0 s')).toMatchObject({ from: 6, to: 46000, unit: 'ms', log: true })
    expect(parseRange('10.0-0.10')).toMatchObject({ from: 10, to: 0.1, log: true })
    expect(parseRange('Sine, Tri, Square')).toEqual({ kind: 'list', values: ['Sine', 'Tri', 'Square'] })
    expect(parseRange('OFF/ON')).toEqual({ kind: 'list', values: ['OFF', 'ON'] })
    expect(parseRange('2, 4, 6, 8, 10, 12, 14, 16')).toMatchObject({ kind: 'list' })
    expect(parseRange('1:1 to 20:1')).toMatchObject({ kind: 'list' })
  })

  it('formats values as on the RM p140 screenshot', () => {
    const hz = parseRange('21.2 Hz-8.00 kHz')
    expect(formatParam(hz, 180)).toBe('180 Hz')
    expect(formatParam(hz, 2000)).toBe('2.00kHz')
    expect(formatParam(parseRange('-12.0 dB to +12.0 dB'), 0)).toBe('0.0dB')
    expect(formatParam(parseRange('0-120 ms'), 23)).toBe('23ms')
    expect(formatParam(parseRange('L63 to R63'), -63)).toBe('L63')
    expect(formatParam(parseRange('0.3-99.0 s'), 2600)).toBe('2.6s')
    expect(turnParam(parseRange('0.3-99.0 s'), 2600, 1, true)).toBe(2700)
  })

  it('knob steps stay in range and pass through the named values', () => {
    const hpf = parseRange('THRU, 21.2 Hz-8.00 kHz')
    expect(turnParam(hpf, 'THRU', 1, false)).toBe(21.2)
    expect(turnParam(hpf, 21.2, -1, false)).toBe('THRU')
    expect(turnParam(hpf, 8000, 5, false)).toBe(8000)
    const lpf = parseRange('50.0 Hz-16.0 kHz, THRU')
    expect(turnParam(lpf, 16000, 1, false)).toBe('THRU')
    const pct = parseRange('0-100%')
    expect(turnParam(pct, 50, 1, true)).toBe(51)
    expect(turnParam(pct, 100, 3, false)).toBe(100)
  })
})

describe('effects', () => {
  it('every default lies on its knob and formats as text', () => {
    for (const t of EFFECT_TYPES) {
      const fx = createEffect(t.type)
      for (const p of effectParams(t.type)) {
        const v = fx.params[p.name]
        const txt = formatParam(p.spec, v)
        expect(txt, `${t.type} ${p.name}`).not.toMatch(/NaN|undefined/)
        if (p.spec.kind === 'list') expect(p.spec.values, `${t.type} ${p.name}`).toContain(v)
        else if (typeof v === 'number') {
          expect(v).toBeGreaterThanOrEqual(Math.min(p.spec.from, p.spec.to))
          expect(v).toBeLessThanOrEqual(Math.max(p.spec.from, p.spec.to))
        } else expect([...p.spec.pre, ...p.spec.post]).toContain(v)
      }
    }
  })

  it('a new effect has every parameter and MIX BAL. 100%', () => {
    const fx = createEffect('REV-X HALL')
    expect(fx.title).toBe('REV-X Hall')
    expect(Object.keys(fx.params)).toEqual(effectParams('REV-X HALL').map((p) => p.name))
    expect(fx.params.HPF).toBe('THRU')
    expect(fx.mixBal).toBe(100)
  })

  it('M.BAND COMP starts from the RM p140 screenshot values', () => {
    const fx = createEffect('M.BAND COMP')
    expect(fx.params['L-M XOVER']).toBe(180)
    expect(fx.params['LOW RAT']).toBe('2:1')
    expect(fx.params['HI. REL']).toBe(128)
  })

  it('changing the type loads its values and keeps TEMPO', () => {
    const fx = { ...createEffect('MONO DELAY'), tempo: 90 }
    const next = changeEffectType(fx, 'ECHO')
    expect(next.tempo).toBe(90)
    expect(next.params['FB.DLY L']).toBeDefined()
  })
})

describe('tempo synchronization (RM p143)', () => {
  it('NOTE sets DELAY (delay types) or FREQ. (modulation types)', () => {
    expect(noteTarget('MONO DELAY', 'NOTE')).toBe('DELAY')
    expect(noteTarget('CHORUS', 'NOTE')).toBe('FREQ.')
    expect(noteTarget('ECHO', 'NOTE FBL')).toBe('FB.DLY L')
    expect(noteTarget('MOD.DELAY', 'MOD.NOTE')).toBe('FREQ.')
  })

  it('example 1: SYNC ON, TEMPO 120, 1/8 → 1/4 sets DELAY 250 → 500 ms', () => {
    const fx = createEffect('MONO DELAY')
    fx.params.SYNC = 'ON'
    fx.params.NOTE = '1/8'
    setTempo('MONO DELAY', fx, 120)
    expect(fx.params.DELAY).toBe(250)
    turnEffectParam('MONO DELAY', fx, 'NOTE', 3, false) // 1/8 → 1/6 → 3/16 → 1/4
    expect(fx.params.NOTE).toBe('1/4')
    expect(fx.params.DELAY).toBe(500)
  })

  it('example 2: 1/8 at TEMPO 121 gives 247.9 ms', () => {
    const fx = createEffect('MONO DELAY')
    fx.params.SYNC = 'ON'
    fx.params.NOTE = '1/8'
    setTempo('MONO DELAY', fx, 121)
    expect(fx.params.DELAY).toBe(247.9)
  })

  it('without SYNC the NOTE leaves DELAY alone; FREQ. = (TEMPO/60)/(NOTE×4)', () => {
    const fx = createEffect('MONO DELAY')
    const before = fx.params.DELAY
    turnEffectParam('MONO DELAY', fx, 'NOTE', 1, false)
    expect(fx.params.DELAY).toBe(before)
    expect(syncValue('FREQ.', 1 / 4, 120)).toBe(2)
  })
})

describe('EFFECT EDIT knob grid', () => {
  it('shows every knob parameter once and MIX BAL. bottom right', async () => {
    const { effectLayout, specialParams } = await import('./effect')
    for (const t of EFFECT_TYPES) {
      const names = effectParams(t.type).map((p) => p.name).filter((n) => !specialParams(t.type).includes(n))
      const grid = effectLayout(t.type, names)
      const flat = grid.flat().filter((x): x is string => x !== null)
      expect(flat.filter((x) => x !== 'MIX BAL.').sort(), t.type).toEqual([...names].sort())
      expect(grid.every((r) => r.length === 8)).toBe(true)
      expect(grid[grid.length - 1][7]).toBe('MIX BAL.')
    }
  })
})

describe('withFxStart: racks saved before the other types made sound', () => {
  it('untouched range values (silent levels) play today\'s starting values', () => {
    const old = { ...createEffect('DISTORTION').params, DRIVE: 0, MASTER: 0 }
    expect(withFxStart('DISTORTION', old)).toMatchObject({ DRIVE: 50, MASTER: 50 })
  })
  it('a rack with any starting value changed is kept as it is', () => {
    const own = { ...createEffect('DISTORTION').params, DRIVE: 20, MASTER: 0 }
    expect(withFxStart('DISTORTION', own)).toBe(own)
  })
  it('today\'s values and the reverbs stay as they are', () => {
    const now = createEffect('DISTORTION').params
    expect(withFxStart('DISTORTION', now)).toBe(now)
    const rev = createEffect('REVERB HALL').params
    expect(withFxStart('REVERB HALL', rev)).toBe(rev)
  })
})
