// The X32 mixer worklet run in Node: AudioWorkletProcessor, registerProcessor and sampleRate stubbed.
import { beforeAll, describe, expect, it } from 'vitest'
import type { ToX32Worklet, X32Options, X32Peaks } from './protocol'
import { fxRuns, inputMap, nodeProcs, portGains, stateGains } from './params'
import { createX32State, type X32State } from '../model/state'

const FS = 44100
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

const dc = (v: number) => new Float32Array(Q).fill(v)

/** A mixer with input 0 = `x32-1:IN1`, set to `s`; runs `blocks` quanta of a constant input. */
function run(s: X32State, opts: { blocks?: number; input?: number; hear?: 'phones' | 'stage'; rows?: number[][] } = {}) {
  const p = new Ctor({ processorOptions: { inputs: 4 } })
  const meters: X32Peaks[] = []
  p.port.postMessage = (m) => meters.push(m)
  const send = (m: ToX32Worklet) => p.port.onmessage!({ data: m })
  send({ t: 'inputs', map: inputMap('x32-1', ['x32-1:IN1'], s.strips.map((c) => c.source)), jacks: [] })
  send({ t: 'proc', nodes: nodeProcs(s, FS) })
  send({ t: 'fx', slots: fxRuns(s) })
  send({ t: 'gains', gains: stateGains(s) })
  if (opts.hear) send({ t: 'listen', hear: opts.hear, rows: (opts.rows ?? [[], [], [], []]) as [number[], number[], number[], number[]] })
  let outs: Float32Array[][] = []
  for (let b = 0; b < (opts.blocks ?? 4); b++) {
    outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
    p.process([[dc(opts.input ?? 0.5)], [], [], []], outs)
  }
  return { outs, meters }
}

function open(): X32State {
  const s = createX32State()
  s.strips[0].fader = 0
  s.main.fader = 0
  s.monitor.phones = 0
  return s
}

describe('X32 mixer worklet', () => {
  it('channel 1 at 0 dB, centre, reaches the phones through main LR at −3 dB', () => {
    const { outs } = run(open())
    expect(outs[0][0][Q - 1]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    expect(outs[0][1][Q - 1]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
  })

  it('a muted channel is silent', () => {
    const s = open()
    s.strips[0].mute = true
    const { outs } = run(s)
    expect(outs[0][0][Q - 1]).toBe(0)
  })

  it('a listener on OUT 15 hears main L; on OUT 1 mix bus 1', () => {
    const s = open()
    s.strips[0].pan = -100
    const rows = [Array(24).fill(0), Array(24).fill(0), Array(24).fill(0), Array(24).fill(0)]
    rows[0][14] = 1 // OUT 15 → computer L
    const { outs } = run(s, { hear: 'stage', rows })
    expect(outs[0][0][Q - 1]).toBeCloseTo(0.5, 4)
    s.strips[0].sends[0] = { level: 0, on: true }
    s.buses[0].fader = 0
    const rows2 = [Array(24).fill(0), Array(24).fill(0), Array(24).fill(0), Array(24).fill(0)]
    rows2[1][0] = 1 // OUT 1 → computer R
    const r2 = run(s, { hear: 'stage', rows: rows2 })
    expect(r2.outs[0][1][Q - 1]).toBeCloseTo(0.5, 4)
  })

  it('the low cut removes a constant (DC) signal', () => {
    const s = open()
    s.strips[0].lowCut = { on: true, freq: 100 }
    const { outs } = run(s, { blocks: 200 })
    expect(Math.abs(outs[0][0][Q - 1])).toBeLessThan(0.01)
  })

  it('a gate with its threshold above the signal closes', () => {
    const s = open()
    s.strips[0].gate = { ...s.strips[0].gate, on: true, threshold: -6, range: 60 }
    const { outs } = run(s, { blocks: 200, input: 0.1 })
    expect(Math.abs(outs[0][0][Q - 1])).toBeLessThan(0.001)
  })

  it('reports meters', () => {
    const { meters } = run(open(), { blocks: 20 })
    expect(meters.length).toBeGreaterThan(0)
    expect(meters[0].stripIn[0]).toBeCloseTo(0.5)
    expect(meters[0].mainOut[0]).toBeCloseTo(0.5 * Math.SQRT1_2, 3)
  })

  it('preamp gains reach the engine as Rio-scale head amp gains of its own ports', () => {
    const s = open()
    s.strips[2].gain = 30
    s.strips[32].gain = -12
    const g = portGains('x32-1', s)
    expect(g['x32-1:IN3']).toBe(37)
    expect(g['x32-1:AUXIN1']).toBe(-5)
    expect(Object.keys(g)).toHaveLength(38)
  })

  it('a channel plays the input its source names (ROUTING)', () => {
    const s = open()
    s.strips[0].fader = OFF
    s.strips[1].fader = 0
    s.strips[1].source = 'IN1'
    const { outs } = run(s)
    expect(outs[0][0][Q - 1]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
  })

  it('FX 1 fed by bus 13 returns on FX RTN 1L/1R (a delay)', () => {
    const s = open()
    s.strips[0].lr = false
    s.strips[0].sends[12].level = 0
    s.buses[12].fader = 0
    s.fx[0] = { type: 'DLY', params: [100, 5, 0, 4, 4, 0, 10, 20000, 10, 0, 0, 20000], source: 12, sourceR: 12 }
    s.strips[40].fader = 0
    s.strips[41].fader = 0
    const { outs } = run(s, { blocks: 20 })
    expect(Math.abs(outs[0][0][Q - 1])).toBeGreaterThan(0.05)
    s.strips[40].mute = s.strips[41].mute = true
    expect(Math.abs(run(s, { blocks: 20 }).outs[0][0][Q - 1])).toBe(0)
  })

  it('an insert (FX 5) changes the channel', () => {
    const s = open()
    s.fx[4] = { type: 'PAN', params: [10, 0, 0, 100, 0, 0, 10, 50, 100], source: 12, sourceR: 12 }
    s.strips[0].insert = 5
    const a = run(open(), { blocks: 60 }).outs[0][0]
    const b = run(s, { blocks: 60 }).outs[0][0]
    expect(Math.abs(b[Q - 1] - a[Q - 1])).toBeGreaterThan(1e-3)
  })
})

const OFF = -90

describe('X32 worklet: oscillator and USB recorder', () => {
  function mixer(s: X32State) {
    const p = new Ctor({ processorOptions: { inputs: 4 } })
    const got: unknown[] = []
    p.port.postMessage = ((m: unknown) => got.push(m)) as Proc['port']['postMessage']
    const send = (m: ToX32Worklet) => p.port.onmessage!({ data: m })
    send({ t: 'inputs', map: inputMap('x32-1', ['x32-1:IN1'], s.strips.map((c) => c.source)), jacks: [] })
    send({ t: 'proc', nodes: nodeProcs(s, FS) })
    send({ t: 'fx', slots: fxRuns(s) })
    send({ t: 'gains', gains: stateGains(s) })
    const step = (input = 0) => {
      const outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
      p.process([[dc(input)], [], [], []], outs)
      return outs
    }
    return { send, step, got }
  }

  it('the oscillator plays into main LR when on', () => {
    const s = open()
    s.strips[0].fader = -90
    s.osc = { ...s.osc, on: true, level: -6, dest: 'mainLR', type: 'SINE', f1: 1000 }
    const m = mixer(s)
    let peak = 0
    for (let i = 0; i < 20; i++) for (const v of m.step()[0][0]) peak = Math.max(peak, Math.abs(v))
    expect(peak).toBeGreaterThan(0.45)
    expect(peak).toBeLessThan(0.52)
  })

  it('the USB player plays into aux 7/8 (USB L/R)', () => {
    const s = open()
    s.strips[0].fader = -90
    s.strips[38].fader = 0
    s.strips[39].fader = 0
    s.strips[38].pan = -100
    s.strips[39].pan = 100
    const m = mixer(s)
    m.send({ t: 'usbPlay', playing: true, l: new Float32Array(Q * 4).fill(0.25), r: new Float32Array(Q * 4).fill(0.5), pos: 0 })
    m.step()
    const out = m.step()
    expect(out[0][0][Q - 1]).toBeCloseTo(0.25, 4)
    expect(out[0][1][Q - 1]).toBeCloseTo(0.5, 4)
    m.step()
    m.step()
    expect(m.got.some((x) => (x as { t: string; ended?: boolean }).t === 'usbPos' && (x as { ended: boolean }).ended)).toBe(true)
  })

  it('the recorder records main L/R after the fader and sends it on stop', () => {
    const s = open()
    s.strips[0].pan = -100
    const m = mixer(s)
    m.send({ t: 'usbRec', on: true })
    for (let i = 0; i < 3; i++) m.step(0.5)
    m.send({ t: 'usbRec', on: false })
    const chunk = m.got.find((x) => (x as { t: string }).t === 'usbChunk') as { l: Float32Array; r: Float32Array }
    expect(chunk.l.length).toBe(Q * 3)
    expect(chunk.l[Q * 3 - 1]).toBeCloseTo(0.5, 4)
    expect(chunk.r[Q * 3 - 1]).toBeCloseTo(0, 4)
  })
})
