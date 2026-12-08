import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { deviceOutputFeeds, portFeeds } from './outputPorts'
import { dbToStep, UNITY_STEP } from './fader'
import { setDeviceOutput } from './dante'

const start = produce(createInitialConsole(), applyLineCheck)
type C = typeof start
const port = (c: C, p: string) => portFeeds(c, 1, 32, [p])[p]
const H = Math.SQRT1_2 // -3 dB

describe('output ports: STEREO/MONO (RM p16 factory patch)', () => {
  it('DANTE 33/34 carry STEREO L/R after the master: CH5 at pan −3 dB and BAL −3 dB', () => {
    expect(port(start, 'DANTE33')[4]).toBeCloseTo(H * H)
    expect(port(start, 'DANTE34')[4]).toBeCloseTo(H * H)
  })

  it('STEREO [ON] off or fader −∞: the STEREO ports are silent', () => {
    expect(port(produce(start, (x) => void (x.channels.STL.on = false)), 'DANTE33')[4]).toBe(0)
    expect(port(produce(start, (x) => void (x.channels.STL.fader = 0)), 'DANTE33')[4]).toBe(0)
  })

  it('DANTE 35 carries MONO; at Scene 000 MONO is at −∞', () => {
    const d = produce(start, (x) => {
      x.channels.CH5.toMono = true
      x.channels.MONO.fader = UNITY_STEP
    })
    expect(port(d, 'DANTE35')[4]).toBeCloseTo(1)
    expect(port(start, 'DANTE35')[4]).toBe(0)
  })

  it('OUTPUT PORT GAIN and Ø act on the port (RM p299)', () => {
    const d = produce(start, (x) => {
      x.patch.outPort.DANTE33.gain = -20
      x.patch.outPort.DANTE34.phase = true
    })
    expect(port(d, 'DANTE33')[4]).toBeCloseTo(H * H * 0.1)
    expect(port(d, 'DANTE34')[4]).toBeCloseTo(-H * H)
  })

  it('repatching a port: DANTE 1 ← ST L carries the STEREO signal; NO ASSIGN carries nothing', () => {
    const d = produce(start, (x) => {
      x.patch.output.DANTE1 = 'STL'
      x.patch.output.DANTE33 = null
    })
    expect(port(d, 'DANTE1')[4]).toBeCloseTo(H * H)
    expect(port(d, 'DANTE33')[4]).toBe(0)
  })

  it('MIX and MATRIX ports (DANTE 1-24, 25-32) carry their bus after the channel [ON]', () => {
    expect(port(start, 'DANTE1').every((g) => g === 0)).toBe(true) // sends and MIX fader at -∞
    const d = produce(start, (x) => {
      x.channels.CH5.sends[0].level = UNITY_STEP
      x.channels.MIX1.fader = UNITY_STEP
      x.channels.MIX1.sends[0].level = UNITY_STEP
      x.channels.MTRX1.fader = UNITY_STEP
    })
    expect(port(d, 'DANTE1')[4]).toBeCloseTo(1)
    expect(port(d, 'DANTE25')[4]).toBeCloseTo(1)
    expect(port(produce(d, (x) => void (x.channels.MIX1.on = false)), 'DANTE1')[4]).toBe(0)
  })

  it('an insert with no return cuts the STEREO output port', () => {
    expect(port(produce(start, (x) => void (x.channels.STL.insertOn = true)), 'DANTE33')[4]).toBe(0)
  })
})

describe('output ports: direct out (RM p24)', () => {
  // CH5 direct out on DANTE 41
  const dout = produce(start, (x) => {
    x.patch.output.DANTE41 = 'DO:CH5'
    x.channels.CH5.directOutOn = true
  })

  it('DIRECT ON off: nothing; on at PRE HPF: the channel signal at unity', () => {
    expect(port(start, 'DANTE41')[4]).toBe(0)
    expect(port(produce(dout, (x) => void (x.channels.CH5.directOutOn = false)), 'DANTE41')[4]).toBe(0)
    expect(port(dout, 'DANTE41')[4]).toBeCloseTo(1)
  })

  it('PRE HPF/PRE EQ/PRE FADER ignore the fader and [ON]; POST ON follows them', () => {
    const off = produce(dout, (x) => {
      x.channels.CH5.on = false
      x.channels.CH5.fader = dbToStep(-10)
    })
    for (const point of ['PRE HPF', 'PRE EQ', 'PRE FADER'] as const)
      expect(port(produce(off, (x) => void (x.channels.CH5.directOutPoint = point)), 'DANTE41')[4]).toBeCloseTo(1)
    const post = produce(off, (x) => void (x.channels.CH5.directOutPoint = 'POST ON'))
    expect(port(post, 'DANTE41')[4]).toBe(0)
    expect(port(produce(post, (x) => void (x.channels.CH5.on = true)), 'DANTE41')[4]).toBeCloseTo(Math.pow(10, -10 / 20))
  })

  it('DIRECT OUT LEVEL and digital gain set the level; Ø inverts it', () => {
    const d = produce(dout, (x) => {
      x.channels.CH5.directOutLevel = dbToStep(-20)
      x.channels.CH5.digitalGain = 6
      x.channels.CH5.phase = true
    })
    expect(port(d, 'DANTE41')[4]).toBeCloseTo(-Math.pow(10, -14 / 20))
  })

  it('an insert with no return at PRE EQ: PRE HPF still sends, PRE EQ is cut', () => {
    const ins = produce(dout, (x) => void (x.channels.CH5.insertOn = true))
    expect(port(ins, 'DANTE41')[4]).toBeCloseTo(1)
    expect(port(produce(ins, (x) => void (x.channels.CH5.directOutPoint = 'PRE EQ')), 'DANTE41')[4]).toBe(0)
  })

  it('the direct out follows the input patch: CH5 on DANTE 9 sends Rio input 9', () => {
    const d = produce(dout, (x) => void (x.patch.input.CH5 = 'DANTE9'))
    expect(port(d, 'DANTE41')[4]).toBe(0)
    expect(port(d, 'DANTE41')[8]).toBeCloseTo(1)
  })
})

describe('output ports: insert out (RM p21-23)', () => {
  it('insert out at PRE EQ carries the channel even while the open insert cuts the channel', () => {
    const d = produce(start, (x) => {
      x.patch.output.DANTE42 = 'INS1:CH5'
      x.channels.CH5.insertOn = true
      x.channels.CH5.on = false
    })
    expect(port(d, 'DANTE42')[4]).toBeCloseTo(1)
  })

  it('insert out at POST ON follows fader and [ON]', () => {
    const d = produce(start, (x) => {
      x.patch.output.DANTE42 = 'INS1:CH5'
      x.channels.CH5.insertPoint = 'POST ON'
      x.channels.CH5.on = false
    })
    expect(port(d, 'DANTE42')[4]).toBe(0)
  })

  it('STEREO L insert out: PRE EQ is the bus sum, POST ON adds LEVEL and BAL', () => {
    const d = produce(start, (x) => void (x.patch.output.DANTE42 = 'INS1:STL'))
    expect(port(d, 'DANTE42')[4]).toBeCloseTo(H)
    const post = produce(d, (x) => void (x.channels.STL.insertPoint = 'POST ON'))
    expect(port(post, 'DANTE42')[4]).toBeCloseTo(H * H)
  })
})

describe('Rio3224-D OUTPUT PATCH (RM p155-156)', () => {
  it('no jack patched: every Rio output is silent', () => {
    const f = deviceOutputFeeds(start, 1, 1, 32)
    expect(f).toHaveLength(24)
    expect(f.flat().every((g) => g === 0)).toBe(true)
  })

  it('OUT 1 ← DANTE 33, OUT 2 ← DANTE 34: the jacks carry STEREO L/R', () => {
    const d = produce(start, (x) => {
      setDeviceOutput(x.dante, 1, 1, 33)
      setDeviceOutput(x.dante, 1, 2, 34)
    })
    const f = deviceOutputFeeds(d, 1, 1, 32)
    expect(f[0][4]).toBeCloseTo(H * H)
    expect(f[1][4]).toBeCloseTo(H * H)
    expect(f[2][4]).toBe(0)
  })

  it('a missing link silences the jack: DANTE 33 unassigned on OUTPUT PORT', () => {
    const d = produce(start, (x) => {
      setDeviceOutput(x.dante, 1, 1, 33)
      x.patch.output.DANTE33 = null
    })
    expect(deviceOutputFeeds(d, 1, 1, 32)[0][4]).toBe(0)
  })

  it('two jacks on one Dante output both carry it', () => {
    const d = produce(start, (x) => {
      setDeviceOutput(x.dante, 1, 1, 33)
      setDeviceOutput(x.dante, 1, 5, 33)
    })
    const f = deviceOutputFeeds(d, 1, 1, 32)
    expect(f[4][4]).toBeCloseTo(f[0][4])
  })
})
