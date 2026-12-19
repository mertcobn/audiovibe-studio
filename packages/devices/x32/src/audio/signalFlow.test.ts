// The X32's signal flow end to end, through one running mixer worklet (as in the browser, one processor
// takes every change): levels in dB, unity, mute, pan, solo, pre/post sends, bus routing, insert, meters,
// a changed route leaving nothing behind, and a feedback loop through an FX return.
import { beforeAll, describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import type { ToX32Worklet, X32Options, X32Peaks } from './protocol'
import { fxRuns, inputMap, nodeProcs, stateGains } from './params'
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
    send({ t: 'inputs', map: inputMap('x32-1', ['x32-1:IN1', 'x32-1:IN2'], s.strips.map((c) => c.source)) })
    send({ t: 'proc', nodes: nodeProcs(s, FS) })
    send({ t: 'fx', slots: fxRuns(s) })
    send({ t: 'gains', gains: stateGains(s) })
  }
  apply(start)
  const feeds = [new Float32Array(Q).fill(0.5), new Float32Array(Q).fill(0)]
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
    run(blocks = 8) {
      for (let b = 0; b < blocks; b++) {
        outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
        p.process([[feeds[0]], [feeds[1]]], outs)
      }
      return { l: outs[0][0][Q - 1], r: outs[0][1][Q - 1], outs, meters: meters[meters.length - 1] }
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
    m.edit((d) => { d.fx[4] = { type: 'PAN', params: [10, 100, 0, 0, 0, 0], source: 12, sourceR: 12 }; d.strips[0].insert = 5 })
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
      d.fx[0] = { type: 'DLY', params: [1, 1, 0, 0, 10, 20000], source: 12, sourceR: 12 }
      d.strips[40].fader = 10
      d.strips[40].sends[12] = { level: 10, on: true }
    }))
    let last = m.run()
    for (let k = 0; k < 20; k++) {
      last = m.run(200)
      for (const ch of [...last.outs[0], ...last.outs[1]]) expect(ch.every(Number.isFinite)).toBe(true)
    }
    expect(last.meters.stripIn[40]).toBeGreaterThan(1) // the loop really runs
    m.feed(0, 0)
    m.edit((d) => { d.strips[40].sends[12].on = false })
    expect(Math.abs(m.run(48000 / 128 * 3).l)).toBeLessThan(1e-3)
  })
})
