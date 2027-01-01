// INPUT DELAY (RM p40-42), OUTPUT PORT DELAY (RM p56) and MONITOR DELAY with AUTO BYPASS (RM p105)
// as the mixer runs them: ms per node and per output jack.
import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { NODE_IDS } from './consoleSources'
import { deviceOutputDelays, inputDelays, monitorDelayMs, portDelayMs } from './delays'

const start = produce(createInitialConsole(), applyLineCheck)

describe('delays (delays.ts)', () => {
  it('INPUT DELAY: the ms of each input channel with DELAY on, 0 for the others and the buses', () => {
    const c = produce(start, (x) => {
      x.channels.CH2.delay = { on: true, ms: 12.5 }
      x.channels.CH3.delay = { on: false, ms: 40 }
      x.channels.MIX1.delay = { on: true, ms: 30 }
    })
    const d = inputDelays(c)
    expect(d).toHaveLength(NODE_IDS.length)
    expect(d[NODE_IDS.indexOf('CH2')]).toBe(12.5)
    expect(d[NODE_IDS.indexOf('CH3')]).toBe(0)
    expect(d[NODE_IDS.indexOf('MIX1')]).toBe(0)
  })

  it('OUTPUT PORT DELAY: only with the port DELAY on', () => {
    const c = produce(start, (x) => {
      x.patch.outPort.OMNIOUT1 = { ...x.patch.outPort.OMNIOUT1, delayOn: true, delayMs: 20 }
      x.patch.outPort.OMNIOUT2 = { ...x.patch.outPort.OMNIOUT2, delayOn: false, delayMs: 20 }
    })
    expect(portDelayMs(c, 'OMNIOUT1')).toBe(20)
    expect(portDelayMs(c, 'OMNIOUT2')).toBe(0)
  })

  it('MONITOR DELAY: on the ports carrying MONITOR OUT; AUTO BYPASS while a cue is on', () => {
    const c = produce(start, (x) => {
      x.monitor.monitor.delay = { on: true, ms: 15, autoBypass: true }
      x.patch.output.OMNIOUT3 = 'MONIL'
      x.patch.outPort.OMNIOUT3 = { ...x.patch.outPort.OMNIOUT3, delayOn: true, delayMs: 5 }
    })
    expect(monitorDelayMs(c)).toBe(15)
    expect(portDelayMs(c, 'OMNIOUT3')).toBe(20)
    const cue = produce(c, (x) => void (x.channels.CH1.cue = true))
    expect(monitorDelayMs(cue)).toBe(0)
    const noBypass = produce(cue, (x) => void (x.monitor.monitor.delay.autoBypass = false))
    expect(monitorDelayMs(noBypass)).toBe(15)
  })

  it('a Rio output jack takes the delay of the console Dante port patched to it, and the trip over the network (LATENCY)', () => {
    const c = produce(start, (x) => {
      x.dante.outputPatch[1] = [3, null, ...(x.dante.outputPatch[1] ?? []).slice(2)]
      x.patch.outPort.DANTE3 = { ...x.patch.outPort.DANTE3, delayOn: true, delayMs: 8 }
    })
    const d = deviceOutputDelays(produce(c, (x) => void (x.patch.output.DANTE3 = 'MIX3')), 1)
    expect(d[0]).toBe(8 + 1)
    expect(d[1]).toBe(0)
    const slow = produce(c, (x) => void ((x.patch.output.DANTE3 = 'MIX3'), (x.system.danteSetup.latency = 5)))
    expect(deviceOutputDelays(slow, 1)[0]).toBe(8 + 5)
    // nothing on the port: no delay line for it
    expect(deviceOutputDelays(produce(c, (x) => void (x.patch.output.DANTE3 = null)), 1)[0]).toBe(0)
  })
})
