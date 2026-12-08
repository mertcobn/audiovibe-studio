import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { inputChannelLevel } from './meter'
import { busFeeds } from './signalPath'
import { UNITY_STEP } from './fader'
import { LR_MONO_CYCLE, nextLrMono, setLrMono, signalSides } from './lrMono'

// ST IN 1 L/R patched to DANTE 1/2: Rio inputs 1 and 2 carry -10 and -20 dBFS.
const levels = { 1: [-10, -20] }
const base = produce(createInitialConsole(), (x) => {
  x.patch.input.STIN1L = 'DANTE1'
  x.patch.input.STIN1R = 'DANTE2'
  x.patch.input.CH1 = null
  x.patch.input.CH2 = null
})
const withMode = (m: Parameters<typeof setLrMono>[2]) => produce(base, (x) => setLrMono(x, 'STIN1R', m))
const db = (c: typeof base, id: string) => inputChannelLevel(c, id, levels, 'PRE FADER')

describe('ST IN LR-MONO SELECT (RM p42-43)', () => {
  it('factory: LR on every channel', () => {
    expect(base.channels.STIN1L.lrMono).toBe('LR')
    expect(base.channels.CH1.lrMono).toBe('LR')
  })

  it('the OVERVIEW button cycles LR → LL → RR → MONO → LR (RM p43)', () => {
    expect(LR_MONO_CYCLE.map(nextLrMono)).toEqual(['LL', 'RR', 'MONO', 'LR'])
  })

  it('the setting applies to both sides of the pair and only to ST IN', () => {
    const c = withMode('LL')
    expect(c.channels.STIN1L.lrMono).toBe('LL')
    expect(c.channels.STIN1R.lrMono).toBe('LL')
    const d = produce(base, (x) => setLrMono(x, 'CH1', 'MONO'))
    expect(d.channels.CH1.lrMono).toBe('LR')
  })

  it('LR: each side hears its own input', () => {
    expect(db(base, 'STIN1L')).toBe(-10)
    expect(db(base, 'STIN1R')).toBe(-20)
  })

  it('L-MONO: only the L signal, on both sides', () => {
    const c = withMode('LL')
    expect(signalSides(c, 'STIN1R')).toEqual(['STIN1L'])
    expect(db(c, 'STIN1L')).toBe(-10)
    expect(db(c, 'STIN1R')).toBe(-10)
  })

  it('R-MONO: only the R signal, on both sides', () => {
    const c = withMode('RR')
    expect(db(c, 'STIN1L')).toBe(-20)
    expect(db(c, 'STIN1R')).toBe(-20)
  })

  it('LR-MONO: L and R mixed on both sides', () => {
    const c = withMode('MONO')
    const sum = 20 * Math.log10(10 ** (-10 / 20) + 10 ** (-20 / 20))
    expect(db(c, 'STIN1L')).toBeCloseTo(sum)
    expect(db(c, 'STIN1R')).toBeCloseTo(sum)
  })

  it('a missing patch on one side drops only that signal', () => {
    const c = produce(withMode('LL'), (x) => void (x.patch.input.STIN1L = null))
    expect(db(c, 'STIN1L')).toBe(-Infinity)
    expect(db(c, 'STIN1R')).toBe(-Infinity) // R side takes the (unpatched) L signal
  })

  it('signal path: L-MONO plays Rio input 1 on both sides, the R input is not heard', () => {
    const on = produce(withMode('LL'), (x) => {
      for (const id of ['STIN1L', 'STIN1R']) {
        x.channels[id].on = true
        x.channels[id].fader = UNITY_STEP
      }
    })
    const lr = produce(on, (x) => setLrMono(x, 'STIN1L', 'LR'))
    const g = busFeeds(on, 1, 2)
    expect(g.STL[1]).toBe(0)
    expect(g.STR[1]).toBe(0)
    // BALANCE: the L side feeds STEREO L, the R side (now playing input 1) STEREO R
    expect(g.STL[0]).toBeGreaterThan(0)
    expect(g.STR[0]).toBeCloseTo(g.STL[0])
    expect(busFeeds(lr, 1, 2).STR[0]).toBe(0)
  })
})
