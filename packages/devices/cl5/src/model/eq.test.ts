import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import {
  applyEq, bandFilterAvailable, bandGainText, canPasteEq, defaultEq, EQ_FREQ_STEPS, EQ_Q_STEPS, eqSettings, flatEq, hasQ, HIGH, HPF_FREQ_STEPS, logStep, LOW, tableStep,
  toggleBandFilter, turnBandGain, turnBandQ,
} from './eq'
import { INPUT_EQ_PRESETS } from './libraryPresets'

const c = createInitialConsole()

describe('HPF/EQ (RM p58-60)', () => {
  it('Initial Data: EQ ON, TYPE I, ATT 0 dB, HPF off at 80 Hz, -12 dB/oct', () => {
    const ch = c.channels.CH1
    expect(ch.eq).toMatchObject({ on: true, type: 'I', att: 0 })
    expect(ch.hpf).toEqual({ on: false, freq: 80, slope: -12 })
  })

  it('HPF button of the LOW band exists on output channels only', () => {
    expect(bandFilterAvailable('CH1', 'hpf')).toBe(false)
    expect(bandFilterAvailable('MIX1', 'hpf')).toBe(true)
    expect(bandFilterAvailable('CH1', 'lshelf')).toBe(true)
  })

  it('band filter buttons exclude each other and turn off back to PEAKING', () => {
    const d = produce(c, (x) => {
      const ch = x.channels.MIX1
      toggleBandFilter(ch, 'lshelf')
      toggleBandFilter(ch, 'hpf') // HPF replaces L.SHELF
      toggleBandFilter(ch, 'lpf')
    })
    expect(d.channels.MIX1.eq.bands[LOW].type).toBe('hpf')
    expect(d.channels.MIX1.eq.bands[HIGH].type).toBe('lpf')
    const e = produce(d, (x) => toggleBandFilter(x.channels.MIX1, 'hpf'))
    expect(e.channels.MIX1.eq.bands[LOW].type).toBe('peak')
  })

  it('the Q knob is hidden for shelving, LPF and HPF (RM p59 NOTE)', () => {
    expect(hasQ({ type: 'peak', q: 1, freq: 1000, gain: 0 })).toBe(true)
    expect(hasQ({ type: 'lshelf', q: 1, freq: 1000, gain: 0 })).toBe(false)
    expect(hasQ({ type: 'lpf', q: 1, freq: 1000, gain: 0 })).toBe(false)
  })

  it('FLAT resets every band gain to 0 dB and nothing else', () => {
    const d = produce(c, (x) => {
      x.channels.CH1.eq.bands.forEach((b, i) => (b.gain = i + 1))
      x.channels.CH1.eq.bands[1].freq = 500
      flatEq(x.channels.CH1)
    })
    expect(d.channels.CH1.eq.bands.map((b) => b.gain)).toEqual([0, 0, 0, 0])
    expect(d.channels.CH1.eq.bands[1].freq).toBe(500)
  })

  it('DEFAULT returns EQ and HPF to the initial values', () => {
    const d = produce(c, (x) => {
      x.channels.CH1.eq.att = -10
      x.channels.CH1.eq.type = 'II'
      x.channels.CH1.hpf.on = true
      defaultEq(x.channels.CH1, 'CH1')
    })
    expect(d.channels.CH1.eq).toEqual(c.channels.CH1.eq)
    expect(d.channels.CH1.hpf).toEqual(c.channels.CH1.hpf)
  })

  it('COPY/PASTE works between input EQs or between output EQs only (OM p26)', () => {
    const src = produce(c, (x) => void (x.channels.CH1.eq.bands[0].gain = 6))
    const buf = eqSettings(src.channels.CH1, 'CH1')
    expect(canPasteEq(buf, 'CH5')).toBe(true)
    expect(canPasteEq(buf, 'STIN1L')).toBe(true)
    expect(canPasteEq(buf, 'MIX1')).toBe(false)
    expect(canPasteEq(null, 'CH5')).toBe(false)
    const d = produce(src, (x) => applyEq(x.channels.CH5, buf))
    expect(d.channels.CH5.eq.bands[0].gain).toBe(6)
  })

  it('frequency steps sit on a 1/12 octave grid and do not drift', () => {
    let f = 80
    for (let i = 0; i < 12; i++) f = logStep(f, 1, false, 20, 20000)
    expect(f).toBe(160)
    expect(logStep(160, -12, false, 20, 20000)).toBe(80)
    expect(logStep(25, -100, false, 20, 600)).toBe(20)
  })

  // EQ check, 7 Oct 2026: the knobs stepped on a grid of their own (1.00k → 1.08k → 1.14k)
  it('frequency and HPF steps are the 1/12 octave preferred numbers of the EQ presets (RM p255-256)', () => {
    let f = 1000
    const up = Array.from({ length: 4 }, () => (f = tableStep(f, 1, EQ_FREQ_STEPS)))
    expect(up).toEqual([1060, 1120, 1180, 1250])
    expect(tableStep(1000, -1, EQ_FREQ_STEPS)).toBe(950)
    expect(EQ_FREQ_STEPS[0]).toBe(20)
    expect(EQ_FREQ_STEPS.at(-1)).toBe(20000)
    expect(EQ_FREQ_STEPS.length).toBe(121) // 3 decades of 40 steps
    expect(tableStep(80, 1, HPF_FREQ_STEPS)).toBe(85) // HPF from the factory 80.0 Hz (OM p20)
    expect(tableStep(600, 5, HPF_FREQ_STEPS)).toBe(600)
    expect(tableStep(20, -3, HPF_FREQ_STEPS)).toBe(20)
    // every preset frequency and Q is a step
    for (const p of INPUT_EQ_PRESETS)
      for (const [, , freq, q] of p.bands) {
        expect(EQ_FREQ_STEPS, `${p.title} ${freq}`).toContain(freq)
        if (q !== null) expect(EQ_Q_STEPS, `${p.title} Q ${q}`).toContain(q)
      }
    // a value between steps (an old file) moves from the nearest step
    expect(tableStep(1076, 1, EQ_FREQ_STEPS)).toBe(1120)
  })

  it('Q steps: 0.70 → 0.80 → 0.90, ends at 0.10 and 10.0', () => {
    const ch = produce(c.channels.CH1, (x) => void turnBandQ(x, 1, 1, false, true))
    expect(ch.eq.bands[1].q).toBe(0.8)
    expect(produce(ch, (x) => void turnBandQ(x, 1, 1, false, true)).eq.bands[1].q).toBe(0.9)
    expect(produce(ch, (x) => void turnBandQ(x, 1, -50, false, true)).eq.bands[1].q).toBe(0.1)
    expect(produce(ch, (x) => void turnBandQ(x, 1, 50, false, true)).eq.bands[1].q).toBe(10)
  })

  it('Q knob pressed and turned past its end sets the filter type (RM p9 NOTE)', () => {
    const peakHigh = produce(c.channels.MIX1, (x) => void (x.eq.bands[HIGH].q = 0.1))
    // HIGH fully counter-clockwise → LPF (on); not without pressing
    expect(produce(peakHigh, (x) => void turnBandQ(x, HIGH, -1, false, false)).eq.bands[HIGH].type).toBe('peak')
    const lpf = produce(peakHigh, (x) => void turnBandQ(x, HIGH, -1, true, false))
    expect(lpf.eq.bands[HIGH]).toMatchObject({ type: 'lpf', filterOff: false })
    // HIGH fully clockwise → H.SHELF
    const top = produce(c.channels.MIX1, (x) => void (x.eq.bands[HIGH].q = 10))
    expect(produce(top, (x) => void turnBandQ(x, HIGH, 1, true, false)).eq.bands[HIGH].type).toBe('hshelf')
    // LOW fully clockwise → L.SHELF; on an output channel fully counter-clockwise → HPF, not on an input
    const low = produce(c.channels.MIX1, (x) => void Object.assign(x.eq.bands[LOW], { q: 10 }))
    expect(produce(low, (x) => void turnBandQ(x, LOW, 1, true, false)).eq.bands[LOW].type).toBe('lshelf')
    const lowMin = produce(c.channels.MIX1, (x) => void (x.eq.bands[LOW].q = 0.1))
    expect(produce(lowMin, (x) => void turnBandQ(x, LOW, -1, true, false)).eq.bands[LOW].type).toBe('hpf')
    const inLow = produce(c.channels.CH1, (x) => void Object.assign(x.eq.bands[LOW], { type: 'peak', q: 0.1 }))
    expect(produce(inLow, (x) => void turnBandQ(x, LOW, -1, true, true)).eq.bands[LOW]).toMatchObject({ type: 'peak', q: 0.1 })
    // mid bands only step
    const mid = produce(c.channels.CH1, (x) => void (x.eq.bands[1].q = 10))
    expect(produce(mid, (x) => void turnBandQ(x, 1, 1, true, true)).eq.bands[1]).toMatchObject({ type: 'peak', q: 10 })
    // while a filter type is set the Q knob is hidden: turned alone nothing happens; pressed and turned back → PEAKING
    expect(produce(lpf, (x) => void turnBandQ(x, HIGH, 3, false, false)).eq.bands[HIGH].type).toBe('lpf')
    expect(produce(lpf, (x) => void turnBandQ(x, HIGH, 1, true, false)).eq.bands[HIGH]).toMatchObject({ type: 'peak', q: 0.1 })
  })

  it('an LPF/HPF band: GAIN switches it on and off and shows ON/OFF (RM p9 NOTE, p255)', () => {
    const lpf = produce(c.channels.CH1, (x) => toggleBandFilter(x, 'lpf'))
    expect(bandGainText(lpf.eq.bands[HIGH])).toBe('ON')
    const off = produce(lpf, (x) => void turnBandGain(x.eq.bands[HIGH], -1, false))
    expect(off.eq.bands[HIGH].filterOff).toBe(true)
    expect(bandGainText(off.eq.bands[HIGH])).toBe('OFF')
    expect(off.eq.bands[HIGH].gain).toBe(0) // the dB value is not touched
    expect(bandGainText(produce(off, (x) => void turnBandGain(x.eq.bands[HIGH], 1, false)).eq.bands[HIGH])).toBe('ON')
    // other types: cut/boost in dB
    const peak = produce(c.channels.CH1, (x) => void turnBandGain(x.eq.bands[1], 2, false))
    expect(bandGainText(peak.eq.bands[1])).toBe('1.0')
  })

  it('the copy is a snapshot: later edits do not change the buffer', () => {
    const buf = eqSettings(c.channels.CH1, 'CH1')
    const d = produce(c, (x) => void (x.channels.CH1.eq.bands[0].gain = 3))
    expect(buf.eq.bands[0].gain).toBe(0)
    expect(d.channels.CH1.eq.bands[0].gain).toBe(3)
  })
})
