import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { activeCues, cancelOtherCue, cueLamp, clearCue, cueMeterLabel, MONITOR_DEFINE_MAX, MONITOR_DEFINE_SOURCES, pressCue, setCueMode, toggleDefine } from './monitor'

const c = createInitialConsole()

describe('monitor section initial values (RM p104-117)', () => {
  it('STEREO source, OUTPUT and PHONES LEVEL LINK on, CUE INTERRUPTION on, MIX CUE', () => {
    expect(c.monitor.monitor).toMatchObject({ source: 'STEREO', output: true, phonesLink: true, cueInterruption: true, dimmer: -20 })
    expect(c.monitor.cue).toMatchObject({ mode: 'MIX', input: 'PFL', dca: 'PRE PAN', output: 'PFL', outputOn: true })
    expect(c.monitor.oscillator).toMatchObject({ mode: 'PINK NOISE', level: -40, freq: 1000, freqR: 400, output: false })
    expect(c.monitor.talkback).toMatchObject({ on: false, inputPort: null })
  })

  it('DEFINE takes at most eight sources (RM p106 NOTE)', () => {
    const d = produce(c, (x) => MONITOR_DEFINE_SOURCES.slice(0, 10).forEach((s) => toggleDefine(x.monitor.monitor, s)))
    expect(d.monitor.monitor.define.length).toBe(MONITOR_DEFINE_MAX)
    const e = produce(d, (x) => toggleDefine(x.monitor.monitor, 'MIX1'))
    expect(e.monitor.monitor.define).not.toContain('MIX1')
  })
})

describe('[CUE] keys (RM p109-112)', () => {
  it('MIX CUE: several keys of one group stay on; pressing again turns a key off', () => {
    const d = produce(c, (x) => {
      pressCue(x, ['CH1'])
      pressCue(x, ['CH2'])
    })
    expect(activeCues(d)).toEqual(['CH1', 'CH2'])
    const e = produce(d, (x) => pressCue(x, ['CH1']))
    expect(activeCues(e)).toEqual(['CH2'])
  })

  it('LAST CUE: only the latest key is on', () => {
    const d = produce(c, (x) => {
      setCueMode(x, 'LAST')
      pressCue(x, ['CH1'])
      pressCue(x, ['CH2'])
    })
    expect(activeCues(d)).toEqual(['CH2'])
  })

  it('switching CUE MODE clears all cues', () => {
    const d = produce(c, (x) => {
      pressCue(x, ['CH1'])
      setCueMode(x, 'LAST')
    })
    expect(activeCues(d)).toEqual([])
  })

  it('a stereo pair cues both sides together', () => {
    const d = produce(c, (x) => pressCue(x, ['STIN1L', 'STIN1R']))
    expect(activeCues(d)).toEqual(['STIN1L', 'STIN1R'])
  })

  it('groups exclude each other; going up OUTPUT → DCA → INPUT → OTHER restores step by step (RM p110 NOTE)', () => {
    let d = produce(c, (x) => {
      pressCue(x, ['MIX1'])
      pressCue(x, ['DCA1'])
      pressCue(x, ['CH3'])
      pressCue(x, ['OTHER'], { id: 'CH5', d: 0 })
    })
    expect(activeCues(d)).toEqual(['OTHER'])
    expect(cueMeterLabel(d)).toBe('KEY IN')
    d = produce(d, cancelOtherCue)
    expect(activeCues(d)).toEqual(['CH3'])
    expect(cueMeterLabel(d)).toBe('IN')
    d = produce(d, (x) => pressCue(x, ['CH3']))
    expect(activeCues(d)).toEqual(['DCA1'])
    d = produce(d, (x) => pressCue(x, ['DCA1']))
    expect(activeCues(d)).toEqual(['MIX1'])
    expect(cueMeterLabel(d)).toBe('OUT')
  })

  it('going down the priority order does not restore', () => {
    let d = produce(c, (x) => {
      pressCue(x, ['CH3'])
      pressCue(x, ['MIX1'])
    })
    expect(activeCues(d)).toEqual(['MIX1'])
    d = produce(d, (x) => pressCue(x, ['MIX1']))
    expect(activeCues(d)).toEqual([])
  })

  it('CLEAR CUE turns everything off and forgets saved groups', () => {
    const d = produce(c, (x) => {
      pressCue(x, ['MIX1'])
      pressCue(x, ['CH1'])
      clearCue(x)
    })
    expect(activeCues(d)).toEqual([])
    expect(d.monitor.cue.stack).toEqual([])
  })
})

describe('DCA cue (RM p67)', () => {
  it("member channels' [CUE] keys blink while the DCA cue is on", () => {
    const d = produce(c, (x) => {
      x.channels.CH3.dca[1] = true
      x.channels.STIN1L.dca[1] = true
      x.channels.STIN1R.dca[1] = true
      pressCue(x, ['DCA2'])
    })
    expect(cueLamp(d, 'CH3')).toBe('blink')
    expect(cueLamp(d, 'STIN1R')).toBe('blink')
    expect(cueLamp(d, 'CH4')).toBe('off')
    const e = produce(d, (x) => pressCue(x, ['DCA2']))
    expect(cueLamp(e, 'CH3')).toBe('off')
  })

  it('an input cue cancels the DCA cue, so the member key lights instead of blinking', () => {
    const d = produce(c, (x) => {
      x.channels.CH3.dca[0] = true
      pressCue(x, ['DCA1'])
      pressCue(x, ['CH3'])
    })
    expect(d.dcas[0].cue).toBe(false)
    expect(cueLamp(d, 'CH3')).toBe('on')
    // canceling the input cue restores the DCA cue below it (RM p110 NOTE)
    const e = produce(d, (x) => pressCue(x, ['CH3']))
    expect(cueLamp(e, 'CH3')).toBe('blink')
  })
})
