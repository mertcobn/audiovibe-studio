import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole, type ConsoleState } from './console'
import { applyLineCheck } from './lineCheck'
import { busFeeds } from './signalPath'
import { monitorFeeds } from './monitorPath'
import { sourceColumn } from './consoleSources'
import { talkbackInputSource, talkbackJackRow, talkbackRow } from './talkback'
import { makeBasis } from './sourceBasis'
import { createFrontPanel, talkbackLevelGain, TALKBACK_LEVEL_UNITY } from './frontPanel'
import type { TalkbackState } from './monitor'

const start = produce(createInitialConsole(), applyLineCheck)
const N = 32
const TB = sourceColumn(N, 'TB IN')
const H = Math.SQRT1_2
const feeds = (c: ConsoleState) => busFeeds(c, 1, N)
const tb = (fn: (t: TalkbackState) => void) => produce(start, (x) => fn(x.monitor.talkback))

describe('talkback (RM p114-116)', () => {
  it('the TALKBACK jack is a column of its own after the oscillator', () => {
    expect(TB).toBe(34)
    expect(talkbackJackRow(N)[TB]).toBe(1)
  })

  it('TALKBACK ON off: nothing reaches the assigned buses', () => {
    const f = feeds(tb((t) => void (t.assign = ['MIX1', 'STL'])))
    expect(f.MIX1[TB]).toBe(0)
    expect(f.STL[TB]).toBe(0)
  })

  it('TALKBACK ON: the jack is added onto every assigned bus at unity', () => {
    const f = feeds(
      tb((t) => {
        t.assign = ['MIX1', 'MTRX2', 'STL', 'MONO']
        t.on = true
      }),
    )
    expect([f.MIX1[TB], f.MTRX2[TB], f.STL[TB], f.MONO[TB]]).toEqual([1, 1, 1, 1])
    expect(f.MIX2[TB]).toBe(0)
    expect(f.STR[TB]).toBe(0)
    expect(f.STL[4]).toBeCloseTo(H) // the band still plays on STEREO
  })

  it('INPUT TO TALKBACK: the picked DANTE IN port is added, through the DANTE INPUT PATCH', () => {
    const c = tb((t) => {
      t.assign = ['MIX3']
      t.inputPort = 'DANTE7'
      t.on = true
    })
    expect(talkbackInputSource(c)).toEqual({ device: 1, ch: 7 })
    const f = feeds(c)
    expect(f.MIX3[6]).toBe(1)
    expect(f.MIX3[TB]).toBe(1)
    const omni = produce(c, (x) => void (x.monitor.talkback.inputPort = 'OMNI1'))
    expect(talkbackInputSource(omni)).toBeNull()
    expect(feeds(omni).MIX3[6]).toBe(0)
  })

  it('INPUT TO TALKBACK from an OMNI IN jack: the jack is added (audiovibe studio: OMNI IN takes a cable)', () => {
    const basis = makeBasis(['Y1.1', 'Y1.2', 'OMNI1', 'OMNI2'])
    const c = tb((t) => {
      t.assign = ['MIX3']
      t.inputPort = 'OMNI2'
      t.on = true
    })
    const row = talkbackRow(c, basis, 4)
    expect(row[3]).toBe(1)
    expect(row[sourceColumn(4, 'TB IN')]).toBe(1)
  })

  it('a MIX bus with talkback goes on through its channel: MIX 1 → STEREO with TO ST', () => {
    const c = produce(
      tb((t) => {
        t.assign = ['MIX1']
        t.on = true
      }),
      (x) => {
        x.channels.MIX1.fader = x.channels.CH1.fader
        x.channels.MIX1.toStereo = true
      },
    )
    expect(feeds(c).STL[TB]).toBeGreaterThan(0.5)
  })

  it('TALKBACK DIMMER lowers MONITOR OUT while talkback is on, not PHONES (OM p64, RM p105)', () => {
    const on = tb((t) => void (t.on = true))
    const off = monitorFeeds(start, 1, N)
    const dimmed = monitorFeeds(on, 1, N)
    expect(dimmed.monitorOut[0][4] / off.monitorOut[0][4]).toBeCloseTo(0.1) // -20 dB (RM p104)
    expect(dimmed.phones[0][4]).toBeCloseTo(off.phones[0][4])
    const both = monitorFeeds(
      produce(on, (x) => {
        x.monitor.monitor.dimmerOn = true
        x.monitor.monitor.dimmer = -40
      }),
      1,
      N,
    )
    expect(both.monitorOut[0][4] / off.monitorOut[0][4]).toBeCloseTo(0.01)
  })

  it('TALKBACK LEVEL knob: 0 dB at its opening position, 5 dB a step, off at 0 (site stage)', () => {
    expect(createFrontPanel().talkbackLevel).toBe(TALKBACK_LEVEL_UNITY)
    expect(talkbackLevelGain(TALKBACK_LEVEL_UNITY)).toBeCloseTo(1)
    expect(talkbackLevelGain(10)).toBeCloseTo(10)
    expect(talkbackLevelGain(4)).toBeCloseTo(Math.pow(10, -0.5))
    expect(talkbackLevelGain(0)).toBe(0)
  })
})
