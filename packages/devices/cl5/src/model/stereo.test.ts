import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { monoBusGains, panTargets, pressLcrMode, pressPanMode } from './stereo'
import { PAN_LIMIT, UNITY_STEP } from './fader'
import { applyLineCheck } from './lineCheck'
import { outputLevel } from './signalPath'

const c = createInitialConsole()
const ch = (fn: (x: typeof c.channels.CH1) => void) => produce(c.channels.CH1, fn)

describe('TO STEREO/MONO (RM p33-36)', () => {
  it('factory: ST/MONO mode, ST on, MONO off, CSR 50 %', () => {
    expect(c.channels.CH1.lcr).toBe(false)
    expect(c.channels.CH1.toStereo).toBe(true)
    expect(c.channels.CH1.toMono).toBe(false)
    expect(c.channels.CH1.csr).toBe(50)
  })

  it('ST/MONO: center pan feeds L and R equally, nothing to MONO', () => {
    const g = monoBusGains(c.channels.CH1)
    expect(g.l).toBeCloseTo(Math.SQRT1_2)
    expect(g.r).toBeCloseTo(Math.SQRT1_2)
    expect(g.c).toBe(0)
  })

  it('ST/MONO: pan moves L/R only; MONO is switched on its own and ignores pan', () => {
    const g = monoBusGains(ch((x) => { x.pan = -PAN_LIMIT; x.toMono = true }))
    expect(g.l).toBeCloseTo(1)
    expect(g.r).toBeCloseTo(0)
    expect(g.c).toBe(1)
    const off = monoBusGains(ch((x) => { x.toStereo = false }))
    expect(off.l + off.r).toBe(0)
  })

  it('LCR: the LCR button switches STEREO and MONO together', () => {
    const g = monoBusGains(ch((x) => { x.lcr = true; x.lcrOn = false; x.toStereo = true }))
    expect(g).toEqual({ l: 0, r: 0, c: 0 })
  })

  it('LCR at CSR 0 % is a normal L/R pan with no MONO', () => {
    const g = monoBusGains(ch((x) => { x.lcr = true; x.lcrOn = true; x.csr = 0 }))
    expect(g.l).toBeCloseTo(Math.SQRT1_2)
    expect(g.c).toBe(0)
  })

  it('LCR at CSR 100 %: center goes to MONO only, hard left to L only', () => {
    const center = monoBusGains(ch((x) => { x.lcr = true; x.lcrOn = true; x.csr = 100 }))
    expect(center.l).toBeCloseTo(0)
    expect(center.r).toBeCloseTo(0)
    expect(center.c).toBeCloseTo(1)
    const left = monoBusGains(ch((x) => { x.lcr = true; x.lcrOn = true; x.csr = 100; x.pan = -PAN_LIMIT }))
    expect(left.l).toBeCloseTo(1)
    expect(left.c).toBeCloseTo(0)
  })

  it('MODE: ST/MONO ↔ LCR on every input; ST IN has a second PAN ↔ BALANCE button', () => {
    expect(produce(c.channels.CH1, (x) => pressLcrMode(x, 'CH1')).lcr).toBe(true)
    expect(produce(c.channels.STIN1L, (x) => pressLcrMode(x, 'STIN1L')).lcr).toBe(true)
    const st = produce(c.channels.STIN1L, (x) => pressPanMode(x, 'STIN1L'))
    expect(st.panMode).toBe('pan')
    expect(st.lcr).toBe(false)
    expect(produce(c.channels.CH1, (x) => pressPanMode(x, 'CH1')).panMode).toBe(c.channels.CH1.panMode)
  })
})

describe('ST IN pan from the SELECTED CHANNEL section (RM p33)', () => {
  it('PAN mode: the selected side only; BALANCE: both; mono: itself', () => {
    const pan = produce(c.channels, (x) => void ((x.STIN1L.panMode = 'pan'), (x.STIN1R.panMode = 'pan')))
    expect(panTargets(pan, 'STIN1R', 'STIN1L')).toEqual(['STIN1R'])
    const bal = produce(c.channels, (x) => void ((x.STIN1L.panMode = 'balance'), (x.STIN1R.panMode = 'balance')))
    expect(panTargets(bal, 'STIN1L', 'STIN1R')).toEqual(['STIN1L', 'STIN1R'])
    expect(panTargets(c.channels, 'CH1', undefined)).toEqual(['CH1'])
  })
})

describe('BAL of a stereo MIX/MATRIX pair (OM p63: LEVEL → BAL → ON)', () => {
  const pair = produce(createInitialConsole(), (c) => {
    applyLineCheck(c)
    c.buses.mix[0].stereo = true
    c.channels.MIX1.fader = c.channels.MIX2.fader = UNITY_STEP
  })
  it('centre: both sides at 0 dB; BAL right lowers L, not R', () => {
    expect(outputLevel(pair, 'MIX1')).toBeCloseTo(1, 6)
    const right = produce(pair, (c) => void (c.channels.MIX1.pan = c.channels.MIX2.pan = 63))
    expect(outputLevel(right, 'MIX1')).toBeLessThan(0.1)
    expect(outputLevel(right, 'MIX2')).toBeCloseTo(1, 6)
  })
  it('a mono MIX has no BAL on its output', () => {
    const mono = produce(pair, (c) => {
      c.buses.mix[0].stereo = false
      c.channels.MIX1.pan = 63
    })
    expect(outputLevel(mono, 'MIX1')).toBeCloseTo(1, 6)
  })
})
