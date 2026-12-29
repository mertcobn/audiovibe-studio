// The X32's signal flow end to end, through one running mixer worklet (as in the browser, one processor
// takes every change): levels in dB, unity, mute, pan, solo, pre/post sends, bus routing, insert, meters,
// a changed route leaving nothing behind, and a feedback loop through an FX return.
import { beforeAll, describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import type { ToX32Worklet, X32Options, X32Peaks } from './protocol'
import { fxRuns, inputsOf, nodeProcs, stateGains } from './params'
import { defaultParams, FX_DEFS, FX_TYPES, type FxType } from '../model/fx'
import { bandsOf, RTA_FREQS } from './engine'
import { createX32State, OFF_DB, type X32State } from '../model/state'

const FS = 48000
const Q = 128
interface Proc {
  port: { onmessage: ((e: { data: ToX32Worklet }) => void) | null; postMessage: (m: X32Peaks) => void }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
}
let Ctor: new (o: { processorOptions: X32Options }) => Proc

beforeAll(async () => {
  const g = globalThis as Record<string, unknown>
  g.sampleRate = FS
  g.AudioWorkletProcessor = class {
    port = { onmessage: null, postMessage: () => {} }
  }
  g.registerProcessor = (_: string, c: typeof Ctor) => (Ctor = c)
  await import('./x32Worklet')
})

/** One running X32: feed 0 on IN1, feed 1 on IN2. */
function mixer(start: X32State) {
  const p = new Ctor({ processorOptions: { inputs: 2 } })
  const meters: X32Peaks[] = []
  p.port.postMessage = (m) => meters.push(m)
  const send = (m: ToX32Worklet) => p.port.onmessage!({ data: m })
  let s = start
  const apply = (next: X32State) => {
    s = next
    send({ t: 'inputs', ...inputsOf('x32-1', ['x32-1:IN1', 'x32-1:IN2'], s) })
    send({ t: 'proc', nodes: nodeProcs(s, FS) })
    send({ t: 'fx', slots: fxRuns(s, FS) })
    send({ t: 'gains', gains: stateGains(s, FS) })
  }
  apply(start)
  const feeds = [new Float32Array(Q).fill(0.5), new Float32Array(Q).fill(0)]
  const waves = new Map<number, (n: number) => number>()
  let at = 0
  let outs: Float32Array[][] = []
  return {
    edit(fn: (d: Draft<X32State>) => void) {
      apply(produce(s, fn))
    },
    listen(rows: number[][]) {
      send({ t: 'listen', hear: 'stage', rows: rows as [number[], number[], number[], number[]] })
    },
    feed(k: number, v: number) {
      feeds[k].fill(v)
    },
    /** Feed k plays a sample function. */
    wave(k: number, f: (n: number) => number) {
      waves.set(k, f)
    },
    run(blocks = 8) {
      for (let b = 0; b < blocks; b++) {
        outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q)]]
        for (const [k, f] of waves) for (let i = 0; i < Q; i++) feeds[k][i] = f(at + i)
        at += Q
        p.process([[feeds[0]], [feeds[1]]], outs)
      }
      return { l: outs[0][0][Q - 1], r: outs[0][1][Q - 1], outs, rta: outs[2][0][Q - 1], meters: meters[meters.length - 1] }
    },
  }
}

const open = () => produce(createX32State(), (d) => {
  d.strips[0].fader = 0
  d.main.fader = 0
  d.monitor.phones = 0
})
/** A listener row playing jack k (OUT 1-16 = 0-15, AUX OUT 1-6 = 16-21). */
const jackRow = (k: number) => Array.from({ length: 24 }, (_, i) => (i === k ? 1 : 0))
const db = (v: number) => 20 * Math.log10(Math.abs(v))

describe('X32 signal flow (one running mixer)', () => {
  it('fader dB is heard as dB: 0, −6, −20 and +10 dB; −∞ is silence', () => {
    const m = mixer(open())
    const ref = m.run().l
    for (const f of [-6, -20, 10]) {
      m.edit((d) => { d.strips[0].fader = f })
      expect(db(m.run().l) - db(ref)).toBeCloseTo(f, 1)
    }
    m.edit((d) => { d.strips[0].fader = OFF_DB })
    expect(m.run().l).toBe(0)
  })

  it('unity: hard left, every level at 0 dB, the input comes out unchanged on OUT 15 (main L)', () => {
    const m = mixer(produce(open(), (d) => { d.strips[0].pan = -100 }))
    m.listen([jackRow(14), jackRow(15), [], []])
    const o = m.run()
    expect(o.l).toBeCloseTo(0.5, 6)
    expect(o.r).toBe(0)
  })

  it('mute is silence and unmuting brings the same level back', () => {
    const m = mixer(open())
    const ref = m.run().l
    m.edit((d) => { d.strips[0].mute = true })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.strips[0].mute = false })
    expect(m.run().l).toBeCloseTo(ref, 6)
  })

  it('pan: centre −3 dB a side, hard right only R', () => {
    const m = mixer(open())
    expect(db(m.run().l)).toBeCloseTo(db(0.5) - 3.01, 1)
    m.edit((d) => { d.strips[0].pan = 100 })
    const o = m.run()
    expect(o.l).toBe(0)
    expect(o.r).toBeCloseTo(0.5, 6)
  })

  it('solo (PFL) takes over the monitor with the soloed channel, whatever its fader', () => {
    const m = mixer(produce(open(), (d) => { d.strips[1].fader = OFF_DB; d.strips[1].source = 'IN2' }))
    m.feed(1, 0.25)
    const all = m.run().l
    expect(all).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    m.edit((d) => { d.strips[1].solo = true })
    expect(m.run().l).toBeCloseTo(0.25 * Math.SQRT1_2, 4)
    m.edit((d) => { d.strips[1].solo = false })
    expect(m.run().l).toBeCloseTo(all, 4)
  })

  it('bus and matrix SOLO are heard: after their fader with Bus AFL (factory), before it without', () => {
    const m = mixer(produce(open(), (d) => {
      d.strips[0].sends[0] = { ...d.strips[0].sends[0], on: true, level: 0 }
      d.buses[0].fader = -6
      d.buses[0].tap = 'pre'
      d.buses[0].solo = true
    }))
    let o = m.run()
    expect(o.l).toBeCloseTo(0.5 * 10 ** (-6 / 20), 4) // Bus AFL: after the bus fader
    expect(o.r).toBeCloseTo(o.l, 6)
    m.edit((d) => { d.setup.busAfl = false })
    expect(m.run().l).toBeCloseTo(0.5, 4)
    m.edit((d) => {
      d.buses[0].solo = false
      d.main.matrix[0] = { ...d.main.matrix[0], on: true, level: 0 }
      d.matrices[0].fader = -6
      d.matrices[0].solo = true
    })
    o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4) // MATRIX 1 = main L + R, before its fader
    expect(o.r).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.setup.busAfl = true })
    expect(m.run().l).toBeCloseTo(0.5 * 10 ** (-6 / 20), 4)
  })

  it('DCA SOLO solos its member channels: AFL with the DCA level (factory DCA AFL), PFL without', () => {
    const m = mixer(produce(open(), (d) => {
      d.strips[1].source = 'IN2'
      d.strips[1].fader = 0
      d.strips[1].dca[0] = true
      d.dcas[0].fader = -6
    }))
    m.feed(1, 0.25)
    m.edit((d) => { d.dcas[0].solo = true })
    expect(m.run().l).toBeCloseTo(0.25 * 10 ** (-6 / 20) * Math.SQRT1_2, 4)
    m.edit((d) => { d.setup.dcaAfl = false; d.strips[1].fader = OFF_DB })
    expect(m.run().l).toBeCloseTo(0.25 * Math.SQRT1_2, 4)
    m.edit((d) => { d.dcas[0].solo = false })
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 4) // back to main LR (CH 1 only)
  })

  it('pre-fader sends keep playing with the fader down, post-fader sends follow it (heard on OUT 1/2)', () => {
    const m = mixer(produce(open(), (d) => {
      d.buses[0].fader = 0
      d.buses[1].fader = 0
      d.buses[0].tap = 'pre'
      d.buses[1].tap = 'post'
      d.strips[0].sends[0] = { level: 0, on: true }
      d.strips[0].sends[1] = { level: -6, on: true }
    }))
    m.listen([jackRow(0), jackRow(1), [], []])
    let o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(db(o.r)).toBeCloseTo(db(0.5) - 6, 1)
    m.edit((d) => { d.strips[0].fader = OFF_DB })
    o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(o.r).toBe(0)
  })

  it('bus routing: bus → main LR and bus → matrix → OUT', () => {
    const m = mixer(produce(open(), (d) => {
      d.strips[0].lr = false
      d.strips[0].sends[4] = { level: 0, on: true }
      d.buses[4].fader = 0
      d.buses[4].matrix[0] = { level: 0, on: true }
      d.matrices[0].fader = 0
      d.routing.out[5] = 'mtx1'
    }))
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.buses[4].lr = true })
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    m.listen([jackRow(5), [], [], []])
    expect(m.run().l).toBeCloseTo(0.5, 4)
  })

  it('an insert (FX 5) changes what the channel plays; taken out, it plays as before', () => {
    const m = mixer(open())
    const dry = m.run(40).l
    m.edit((d) => { d.fx[4] = { type: 'PAN', params: [10, 0, 0, 100, 0, 0, 10, 50, 100], source: 12, sourceR: 12 }; d.strips[0].insert = 5 })
    expect(Math.abs(m.run(40).l - dry)).toBeGreaterThan(1e-3)
    m.edit((d) => { d.strips[0].insert = 0 })
    expect(m.run(40).l).toBeCloseTo(dry, 4)
  })

  it('meters: the input meter reads the input peak, main its output', () => {
    const m = mixer(open())
    const o = m.run(400)
    expect(o.meters.stripIn[0]).toBeCloseTo(0.5, 4)
    expect(o.meters.mainOut[0]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    expect(o.meters.stripIn[2]).toBe(0)
  })

  it('a changed route leaves nothing behind: channel 1 from IN1 to IN2, then OFF; OUT 1 from bus 1 to nothing', () => {
    const m = mixer(open())
    m.feed(1, 0.25)
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    m.edit((d) => { d.strips[0].source = 'IN2' })
    expect(m.run().l).toBeCloseTo(0.25 * Math.SQRT1_2, 4)
    m.edit((d) => { d.strips[0].source = 'OFF' })
    expect(m.run(40).l).toBe(0)
    m.edit((d) => { d.strips[0].source = 'IN1'; d.strips[0].sends[0] = { level: 0, on: true }; d.buses[0].fader = 0; d.buses[0].tap = 'pre' })
    m.listen([jackRow(0), [], [], []])
    expect(m.run().l).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.routing.out[0] = 'off' })
    expect(m.run().l).toBe(0)
  })

  it('a feedback loop (FX 1 on bus 13, its return sent back into bus 13 at +10 dB) stays finite and stops when broken', () => {
    const m = mixer(produce(open(), (d) => {
      d.strips[0].sends[12] = { level: 0, on: true }
      d.buses[12].fader = 10
      d.fx[0] = { type: 'DLY', params: [100, 1, 0, 4, 4, 0, 10, 20000, 10, 0, 0, 20000], source: 12, sourceR: 12 }
      d.strips[40].fader = 10
      d.strips[40].sends[12] = { level: 10, on: true }
    }))
    // a tone: the delay's LO CUT (10 Hz at least, as on the X32) lets no DC through
    m.wave(0, (n) => 0.5 * Math.sin((2 * Math.PI * 200 * n) / FS))
    let last = m.run()
    for (let k = 0; k < 20; k++) {
      last = m.run(200)
      for (const ch of [...last.outs[0], ...last.outs[1]]) expect(ch.every(Number.isFinite)).toBe(true)
    }
    expect(last.meters.stripIn[40]).toBeGreaterThan(1) // the loop really runs
    m.wave(0, () => 0)
    m.edit((d) => { d.strips[40].sends[12].on = false })
    expect(Math.abs(m.run(48000 / 128 * 3).l)).toBeLessThan(1e-3)
  })
})

describe('X32 settings that shape the sound (one running mixer)', () => {
  const HALF = 0.5 * Math.SQRT1_2

  it('monitor source (UM 7.10.1): off, LR before / after the main fader, LR + M/C, aux 5/6; trim; solo wins', () => {
    const m = mixer(produce(open(), (d) => { d.main.fader = -20 }))
    expect(m.run().l).toBeCloseTo(HALF * 0.1, 4)
    m.edit((d) => { d.monitor.source = 'LR PFL' })
    expect(m.run().l).toBeCloseTo(HALF, 4)
    m.edit((d) => { d.monitor.trim = -20 })
    expect(m.run().l).toBeCloseTo(HALF * 0.1, 4)
    m.edit((d) => { d.monitor.source = 'OFF' })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.strips[0].solo = true })
    expect(m.run().l).toBeCloseTo(HALF, 4)
    m.edit((d) => { d.strips[0].solo = false; d.monitor.trim = 0; d.monitor.source = 'LR+C/M'; d.main.fader = OFF_DB; d.mainC.fader = 0; d.strips[0].mono = true })
    expect(m.run().l).toBeCloseTo(HALF, 4)
    m.edit((d) => { d.monitor.source = 'AUX 5/6'; d.strips[36].source = 'IN1' })
    const aux = m.run()
    expect([aux.l, aux.r].map((v) => Math.round(v * 1e4) / 1e4)).toEqual([0.5, 0])
  })

  it('Use Master Fader: the main fader and mute turn the monitor, once', () => {
    const m = mixer(produce(open(), (d) => { d.main.fader = -20; d.setup.masterFader = true }))
    expect(m.run().l).toBeCloseTo(HALF * 0.1, 4)
    m.edit((d) => { d.strips[0].solo = true })
    expect(m.run().l).toBeCloseTo(HALF * 0.1, 4)
    m.edit((d) => { d.main.mute = true })
    expect(m.run().l).toBe(0)
  })

  it('monitor delay and OUT delay arrive late by their ms', () => {
    const m = mixer(produce(open(), (d) => { d.monitor.delay = { on: true, ms: 100 }; d.routing.outDelay[14] = { on: true, ms: 200 } }))
    const q = (ms: number) => Math.ceil((ms * FS) / 1000 / Q)
    expect(m.run(q(100) - 2).l).toBe(0)
    expect(m.run(6).l).toBeCloseTo(HALF, 4)
    m.listen([jackRow(14), [], [], []])
    expect(m.run(1).l).toBe(0)
    expect(m.run(q(100) + 4).l).toBeCloseTo(HALF, 4)
  })

  it('output taps: before the fader the fader and mute do nothing, +M mutes; after the EQ hears the EQ', () => {
    const m = mixer(produce(open(), (d) => { d.routing.out[0] = 'ch1'; d.strips[0].lowCut = { on: false, freq: 100 } }))
    m.listen([jackRow(0), [], [], []])
    expect(m.run().l).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.strips[0].fader = -20 })
    expect(m.run().l).toBeCloseTo(0.05, 4)
    m.edit((d) => { d.routing.outTap[0] = 'Pre Fader'; d.strips[0].mute = true })
    expect(m.run().l).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.routing.outTap[0] = 'Pre Fader+M' })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.strips[0].eq.bands[0] = { type: 'LShv', freq: 1000, gain: -12, q: 2 }; d.routing.outTap[0] = 'Post EQ' })
    expect(db(m.run(400).l) - db(0.5)).toBeCloseTo(-12, 0)
    m.edit((d) => { d.routing.outTap[0] = 'Pre EQ' })
    expect(m.run(400).l).toBeCloseTo(0.5, 4)
  })

  it('bus send taps: post EQ ignores the fader, a channel can have its own, a subgroup carries the fader at 0 dB', () => {
    const m = mixer(produce(open(), (d) => {
      d.strips[0].sends[0] = { level: -6, on: true }
      d.buses[0].fader = 0
      d.buses[0].tap = 'postEq'
      d.strips[0].fader = -20
    }))
    m.listen([jackRow(0), [], [], []])
    const six = 0.5 * Math.pow(10, -6 / 20)
    expect(m.run().l).toBeCloseTo(six, 4)
    m.edit((d) => { d.strips[0].sends[0].tap = 'post' })
    expect(m.run().l).toBeCloseTo(six * 0.1, 4)
    m.edit((d) => { d.strips[0].sends[0].tap = 'grp' })
    expect(m.run().l).toBeCloseTo(0.05, 4)
  })

  it('a linked bus pair is stereo: one level and a pan', () => {
    const m = mixer(produce(open(), (d) => {
      d.buses[0].link = d.buses[1].link = true
      d.buses[0].fader = d.buses[1].fader = 0
      d.strips[0].sends[0] = { level: 0, on: true, pan: -100 }
    }))
    m.listen([jackRow(0), jackRow(1), [], []])
    const o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(o.r).toBeCloseTo(0, 4)
  })

  it('a gate keyed from another channel opens with that channel; Key Solo plays the key', () => {
    const m = mixer(produce(open(), (d) => {
      d.strips[0].gate = { ...d.strips[0].gate, on: true, threshold: -20, range: 60, hold: 0.02, release: 5, key: { ...d.strips[0].gate.key, src: 'ch2' } }
    }))
    expect(Math.abs(m.run(200).l)).toBeLessThan(1e-3)
    m.feed(1, 0.3)
    expect(m.run(50).l).toBeCloseTo(HALF, 3)
    m.edit((d) => { d.strips[0].gate.key.solo = true })
    expect(m.run().l).toBeCloseTo(0.3 * Math.SQRT1_2, 4)
  })

  it('compressor RMS reads a peaky signal lower than PEAK; HOLD keeps the gain down; LIN moves evenly', () => {
    const squash = (fn: (d: Draft<X32State>) => void) => mixer(produce(open(), (d) => {
      Object.assign(d.strips[0].dyn, { on: true, threshold: -20, ratio: 11, knee: 0, attack: 1, hold: 0.02, release: 20 })
      fn(d)
    }))
    const comp = (m: ReturnType<typeof mixer>) => 20 * Math.log10(m.run(200).meters.comp[0])
    const click = (n: number) => (n % 480 < 24 ? 0.5 : 0)
    const pk = squash(() => {})
    pk.wave(0, click)
    const rms = squash((d) => { d.strips[0].dyn.det = 'RMS' })
    rms.wave(0, click)
    expect(comp(rms)).toBeGreaterThan(comp(pk) + 5)
    const after = (m: ReturnType<typeof mixer>, blocks: number) => {
      m.run(200)
      m.feed(0, 0.01)
      return m.run(blocks).l / (0.01 * Math.SQRT1_2)
    }
    expect(after(squash(() => {}), 120)).toBeGreaterThan(0.9)
    expect(after(squash((d) => { d.strips[0].dyn.hold = 1000 }), 120)).toBeLessThan(0.3)
    // LIN: 10 dB a release time, so 14 dB are not back after one of them, but are after two
    const lin = squash((d) => { Object.assign(d.strips[0].dyn, { env: 'LIN', release: 200 }) })
    const settled = after(lin, 80)
    expect(settled).toBeLessThan(0.9)
    expect(lin.run(300).l / (0.01 * Math.SQRT1_2)).toBeCloseTo(1, 2)
  })

  it('FX 1 hears its right bus; as an insert it works in a channel and its return is silent', () => {
    const m = mixer(produce(open(), (d) => {
      d.strips[0].sends[13] = { level: 0, on: true }
      d.buses[13].fader = 0
      d.fx[0] = { type: 'DLY', params: [100, 1, 0, 4, 4, 0, 10, 20000, 10, 0, 0, 20000], source: 12, sourceR: 13 }
      d.strips[40].fader = d.strips[41].fader = 0
      d.strips[0].lr = false
    }))
    m.wave(0, (n) => 0.5 * Math.sin((2 * Math.PI * 1000 * n) / FS))
    const at = m.run(100).meters.nodes
    expect(at[40]).toBe(0)
    expect(at[41]).toBeGreaterThan(0.2)
    m.edit((d) => { d.fx[0].source = -1; d.fx[0].type = 'PAN'; d.fx[0].params = [10, 0, 0, 100, 0, 0, 10, 50, 100]; d.strips[0].insert = 1 })
    m.run(400)
    const ins = m.run(60).meters.nodes
    expect(ins[41]).toBe(0)
    expect(ins[0]).toBeGreaterThan(0)
  })

  it('RTA: the selected channel before or after its EQ, whatever its fader and mute; the monitor; a fixed bus', () => {
    const m = mixer(produce(open(), (d) => { d.strips[0].mute = true; d.ui.tab = 4; d.strips[0].eq.bands[0] = { type: 'LShv', freq: 1000, gain: -12, q: 2 } }))
    expect(db(m.run(400).rta) - db(0.5)).toBeCloseTo(-12, 0)
    m.edit((d) => { d.rta.options[3] = true })
    expect(m.run().rta).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.ui.page = 'meters'; d.rta.source = 'Mon' })
    expect(m.run().rta).toBe(0)
    m.edit((d) => { d.strips[0].mute = false; d.strips[0].eq.on = false; d.strips[0].sends[2] = { level: 0, on: true }; d.rta.source = 'bus3' })
    expect(m.run().rta).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.rta.source = 'main' })
    expect(m.run().rta).toBeCloseTo(HALF, 3)
  })
})

describe('effect types', () => {
  const RMS = (m: ReturnType<typeof mixer>, blocks: number) => {
    let sum = 0
    for (let b = 0; b < blocks; b++) for (const v of m.run(1).outs[0][0]) sum += v * v
    return 10 * Math.log10(sum / (blocks * Q))
  }
  const sine = (f: number, a = 0.25) => (n: number) => a * Math.sin((2 * Math.PI * f * n) / FS)
  /** CH 1 through FX 5 as an insert, dB against the channel without it. */
  const through = (type: FxType, set: (p: number[]) => void, f = 1000, a = 0.25) => {
    const params = defaultParams(type)
    set(params)
    const m = mixer(produce(open(), (d) => { d.fx[4] = { ...d.fx[4], type, params }; d.strips[0].insert = 5 }))
    m.wave(0, sine(f, a))
    m.run(400)
    const wet = RMS(m, 200)
    m.edit((d) => { d.strips[0].insert = 0 })
    m.run(400)
    return wet - RMS(m, 200)
  }

  it('every type runs as an insert and stays finite', () => {
    for (const type of FX_TYPES) {
      const v = through(type, () => {}, 440)
      expect(Number.isFinite(v), `${type} ${v}`).toBe(true)
      expect(Math.abs(v), `${type} ${v}`).toBeLessThan(30)
    }
  }, 60000)

  it('graphic EQ: a band moves its own frequency, the master all', () => {
    const k = FX_DEFS.GEQ2.params.findIndex((p) => p.name === '1k')
    expect(through('GEQ2', (p) => { p[k] = 12 })).toBeCloseTo(12, 0)
    expect(Math.abs(through('GEQ2', (p) => { p[k] = 12 }, 100))).toBeLessThan(1)
    expect(through('GEQ2', (p) => { p[31] = -6 })).toBeCloseTo(-6, 1)
  })

  it('limiter: nothing leaves above Out Gain; flat below it', () => {
    expect(through('LIM', () => {}, 1000, 0.1)).toBeCloseTo(0, 0)
    expect(through('LIM', (p) => { p[0] = 18 }, 1000, 0.5)).toBeLessThan(6.5)
  })

  it('de-esser turns down the sibilance only', () => {
    const amount = (p: number[]) => { p[1] = 40 }
    expect(through('DES2', amount, 7000)).toBeLessThan(-6)
    expect(Math.abs(through('DES2', amount, 300))).toBeLessThan(1)
  })

  it('wave designer: ATTACK lifts the start of a hit, SUSTAIN its tail', () => {
    const hit = (n: number) => (n < 4800 ? 0 : 0.3 * Math.exp(-(n - 4800) / 4800) * Math.sin((2 * Math.PI * 200 * n) / FS))
    const parts = (attack: number, sustain: number) => {
      const m = mixer(produce(open(), (d) => { d.fx[4] = { ...d.fx[4], type: 'WAVD', params: [attack, sustain, 0, 0, 0, 0] }; d.strips[0].insert = 5 }))
      m.wave(0, hit)
      m.run(38)
      const start = RMS(m, 6)
      m.run(80)
      return [start, RMS(m, 60)]
    }
    const flat = parts(0, 0)
    expect(parts(100, 0)[0] - flat[0]).toBeGreaterThan(3)
    expect(parts(0, 100)[1] - flat[1]).toBeGreaterThan(3)
    expect(parts(0, -100)[1] - flat[1]).toBeLessThan(-3)
  })
})

describe('RTA bands', () => {
  it('100 bands, a full scale sine reads 0 dB in its band', () => {
    expect(RTA_FREQS).toHaveLength(100)
    const bins = new Float32Array(4096).fill(-Infinity)
    const hz = 44100 / 8192
    bins[Math.round(1000 / hz)] = -13.6
    const b = bandsOf(bins, hz)
    const top = b.indexOf(Math.max(...b))
    expect(b[top]).toBeCloseTo(0, 5)
    expect(Math.abs(RTA_FREQS[top] - 1000)).toBeLessThan(40)
  })
})

describe('user routing, power', () => {
  const rows = (j: number) => [0, 1, 2, 3].map((r) => Array.from({ length: 24 }, (_, i) => (r === 0 && i === j ? 1 : 0)))
  it('a channel on User In plays the input the slot names', () => {
    const m = mixer(produce(open(), (d) => { d.strips[0].source = 'UIN4'; d.routing.userIn[3] = 'IN2' }))
    m.feed(1, 0.25)
    expect(m.run().meters?.stripIn[0] ?? m.run(20).meters.stripIn[0]).toBeCloseTo(0.25, 5)
  })
  it('an XLR block on User Out plays an input straight or another output; one on AES50 is silent', () => {
    const m = mixer(produce(open(), (d) => { d.routing.xlr[0] = 'User 1-4'; d.routing.userOut[0] = 'IN1'; d.routing.userOut[1] = 'OUT15'; d.routing.userOut[2] = 'off' }))
    m.listen(rows(0))
    expect(m.run(20).l).toBeCloseTo(0.5, 5)
    m.listen(rows(14))
    const main = m.run(20).l
    m.listen(rows(1))
    expect(m.run(20).l).toBeCloseTo(main, 5)
    m.listen(rows(2))
    expect(m.run(20).l).toBe(0)
    m.edit((d) => void (d.routing.xlr[0] = 'AES50-A 1-4'))
    m.listen(rows(0))
    expect(m.run(20).l).toBe(0)
  })
  it('a console that is off plays nothing', () => {
    const m = mixer(open())
    m.listen(rows(14))
    expect(Math.abs(m.run(20).l)).toBeGreaterThan(0.01)
    m.edit((d) => void (d.ui.power = 'off'))
    expect(m.run(20).l).toBe(0)
  })
})
