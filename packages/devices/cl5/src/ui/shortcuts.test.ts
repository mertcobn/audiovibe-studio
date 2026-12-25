// [SEL] held with another key or fader (RM p77-80, p96), AG-DG LINK (RM p30), FADER CUE RELEASE (RM p113).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetState } from '../device'
import { headAmpOf } from '../model/headamp'
import { setGc } from '../model/gainComp'
import { linkChannels, groupOf } from '../model/chlink'
import { dbToStep, stepToDb } from '../model/fader'
import { holdSel, mixMinusByHeldSel, releaseSel, touchStripFader, useStore } from './store'

const s = () => useStore.getState()
const ch = (id: string) => s().console.channels[id]
afterEach(() => {
  releaseSel()
  vi.useRealTimers()
  resetState()
  s().closePopup()
})

describe('AG-DG LINK (RM p30)', () => {
  const turn = (id: string, d: number) => s().editConsole((c) => void (headAmpOf(c, id)!.gain += d))
  it('with GC on, the digital gain follows the analog gain', () => {
    s().editConsole((c) => void (setGc(c, 'CH3', true), (c.channels.CH3.agDgLink = true)))
    const d0 = ch('CH3').digitalGain
    turn('CH3', 5)
    expect(ch('CH3').digitalGain).toBe(d0 + 5)
  })
  it('without GC the digital gain stays', () => {
    s().editConsole((c) => void (c.channels.CH3.agDgLink = true))
    const d0 = ch('CH3').digitalGain
    turn('CH3', 5)
    expect(ch('CH3').digitalGain).toBe(d0)
  })
  it('with the link off the digital gain stays', () => {
    s().editConsole((c) => setGc(c, 'CH3', true))
    const d0 = ch('CH3').digitalGain
    turn('CH3', 5)
    expect(ch('CH3').digitalGain).toBe(d0)
  })
  it('a new patch does not move the digital gain', () => {
    s().editConsole((c) => void (setGc(c, 'CH3', true), (c.channels.CH3.agDgLink = true)))
    s().editConsole((c) => void (headAmpOf(c, 'CH4')!.gain = 40))
    const d0 = ch('CH3').digitalGain
    s().editConsole((c) => void (c.patch.input.CH3 = c.patch.input.CH4))
    expect(ch('CH3').digitalGain).toBe(d0)
  })
})

describe('FADER CUE RELEASE (RM p113)', () => {
  const setup = (on: boolean) => {
    s().setStripFader('CH1', 0)
    s().editMonitor((c) => void (c.monitor.cue.faderRelease = { on, threshold: -60 }))
    s().toggleStripCue('CH1')
    expect(ch('CH1').cue).toBe(true)
  }
  it('raising the fader above THRESHOLD turns the cue off', () => {
    setup(true)
    s().setStripFader('CH1', dbToStep(-70))
    expect(ch('CH1').cue).toBe(true)
    s().setStripFader('CH1', dbToStep(-20))
    expect(ch('CH1').cue).toBe(false)
  })
  it('off: the cue stays', () => {
    setup(false)
    s().setStripFader('CH1', dbToStep(-20))
    expect(ch('CH1').cue).toBe(true)
  })
  it('a DCA fader releases the DCA cue', () => {
    s().setStripFader('DCA1', 0)
    s().editMonitor((c) => void (c.monitor.cue.faderRelease = { on: true, threshold: -60 }))
    s().toggleStripCue('DCA1')
    s().setStripFader('DCA1', dbToStep(0))
    expect(s().console.dcas[0].cue).toBe(false)
  })
})

describe('[SEL] held (RM p77-80)', () => {
  it('another [SEL] links the channels and opens CH LINK MODE; pressed again it leaves the group', () => {
    holdSel('CH8')
    s().sel('CH9')
    expect([...groupOf(s().console, 'CH8')!.members].sort()).toEqual(['CH8', 'CH9'])
    expect(s().surface.popup).toMatchObject({ kind: 'CH_LINK', output: false })
    s().sel('CH10')
    expect([...groupOf(s().console, 'CH8')!.members].sort()).toEqual(['CH10', 'CH8', 'CH9'])
    s().sel('CH9')
    expect([...groupOf(s().console, 'CH8')!.members].sort()).toEqual(['CH10', 'CH8'])
  })
  it('released: [SEL] selects as before', () => {
    holdSel('CH8')
    releaseSel()
    s().sel('CH9')
    expect(groupOf(s().console, 'CH8')).toBeUndefined()
    expect(s().surface.selected).toBe('CH9')
  })
  it('an input and an output are not linked', () => {
    holdSel('CH8')
    s().sel('MIX1')
    expect(groupOf(s().console, 'CH8')).toBeUndefined()
  })
  it('the held channel moves its fader and analog gain alone; EQ stays linked', () => {
    s().editConsole((c) => linkChannels(c, ['CH8', 'CH9']))
    const f8 = ch('CH8').fader
    const g8 = headAmpOf(s().console, 'CH8')!.gain
    holdSel('CH9')
    s().setStripFader('CH9', dbToStep(-12))
    s().editConsole((c) => void (headAmpOf(c, 'CH9')!.gain += 4))
    s().editChannels(['CH9'], (x) => void (x.eq.bands[0].gain = 3))
    expect(ch('CH8').fader).toBe(f8)
    expect(headAmpOf(s().console, 'CH8')!.gain).toBe(g8)
    expect(ch('CH8').eq.bands[0].gain).toBe(3)
    releaseSel()
    s().setStripFader('CH9', dbToStep(-10))
    expect(stepToDb(ch('CH8').fader) - stepToDb(f8)).toBeCloseTo(2, 0)
  })
})

describe('[SEL] held stops a fade (RM p96)', () => {
  it('the held fader stops where it is touched, the others go on', () => {
    vi.useFakeTimers()
    s().editConsole((c) => void ((c.channels.CH1.fader = 0), (c.channels.CH2.fader = 0)))
    s().storeScene([30], 'LOW', '')
    s().editConsole((c) => void ((c.channels.CH1.fader = 1000), (c.channels.CH2.fader = 1000)))
    s().storeScene([31], 'HIGH', '')
    s().editScenes((c) => void (c.scenes.scenes[30].fade = { on: true, time: 3, targets: ['CH1', 'CH2'] }))
    s().recallScene(31)
    s().recallScene(30)
    vi.advanceTimersByTime(1000)
    touchStripFader('CH2')
    holdSel('CH1')
    touchStripFader('CH1')
    const at = ch('CH1').fader
    expect(at).toBeGreaterThan(0)
    vi.advanceTimersByTime(4000)
    expect(ch('CH1').fader).toBe(at)
    expect(ch('CH2').fader).toBe(0)
  })
})

describe('[SEL] held and a MIX/MATRIX knob: MIX MINUS (RM p84)', () => {
  it('opens for the held input channel, with that bus as the destination', () => {
    holdSel('CH26')
    expect(mixMinusByHeldSel(15)).toBe(true)
    expect(s().surface.popup).toEqual({ kind: 'MIX_MINUS', removed: ['CH26'], dest: 15 })
  })
  it('without a held input channel the knob works as usual', () => {
    expect(mixMinusByHeldSel(15)).toBe(false)
    holdSel('MIX1')
    expect(mixMinusByHeldSel(15)).toBe(false)
    expect(s().surface.popup).toBeNull()
  })
})

it('CH JOB in the Function Access Area: a second press closes the menu (OM p20)', () => {
  s().toggleChJob()
  expect(s().surface.popup?.kind).toBe('CH_JOB')
  s().toggleChJob()
  expect(s().surface.popup).toBeNull()
})
