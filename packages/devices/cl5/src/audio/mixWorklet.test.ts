// The mixing worklet run in Node: AudioWorkletProcessor, registerProcessor and sampleRate are
// stubbed, the processor is driven block by block as the browser does.
import { beforeAll, describe, expect, it } from 'vitest'
import type { MixOptions, ToMixWorklet, FromMixWorklet } from './mixWorklet'
import type { ReverbSettings } from './reverbDsp'
import { designEq, type EqParams } from './eqDsp'
import { dynSettings, KEY_SELF_EQ, keyFilterBiquad } from './dynDsp'
import { rackSideSettings } from './rackDsp'
import { createDynamics, RATIOS } from '../model/dynamics'
import { fastest } from './timing'
import { RACK_INSERT_MS } from './glitchDsp'

const FS = 44100
const Q = 128
interface Proc {
  port: { onmessage: ((e: { data: ToMixWorklet }) => void) | null; postMessage: (m: FromMixWorklet) => void }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
}
let Ctor: new (o: { processorOptions: MixOptions }) => Proc

beforeAll(async () => {
  const g = globalThis as Record<string, unknown>
  g.sampleRate = FS
  g.AudioWorkletProcessor = class {
    port = { onmessage: null, postMessage: () => {} }
  }
  g.registerProcessor = (_: string, c: typeof Ctor) => (Ctor = c)
  await import('./mixWorklet')
})

/** A mixer with `inputs` node inputs, the given number of reverb racks and processing nodes (the last `buses` of them buses). */
function mixer(inputs: number, reverbs: number, nodes = 0, buses = 0, racks = 0) {
  const p = new Ctor({ processorOptions: { inputs, reverbs, nodes, buses, racks } })
  const send = (m: ToMixWorklet) => p.port.onmessage!({ data: m })
  const cols = inputs + 2 * reverbs + 2 * racks + 2 * nodes
  /** Column of node k's PRE EQ (+1: POST EQ). */
  const node = (k: number) => inputs + 2 * reverbs + 2 * racks + 2 * k
  /** Column of rack slot k's output L (+1: R). */
  const rack = (k: number) => inputs + 2 * reverbs + 2 * k
  return { p, send, cols, node, rack }
}

/** A sparse row from column → gain. */
const row = (_cols: number, set: Record<number, number>) => Object.entries(set).flatMap(([c, g]) => [Number(c), g])
const HALL: ReverbSettings = { tone: 'hall', time: 2, preDelay: 0 }

/** Runs `blocks` render quanta; `src(block)` gives each node input's block; returns the played L of output 0. */
function run(p: Proc, inputs: number, blocks: number, src: (b: number, i: number) => Float32Array | null) {
  const out = new Float32Array(blocks * Q)
  for (let b = 0; b < blocks; b++) {
    const ins = Array.from({ length: inputs }, (_, i) => {
      const s = src(b, i)
      return s ? [s] : []
    })
    const outs = [
      [new Float32Array(Q), new Float32Array(Q)],
      [new Float32Array(Q), new Float32Array(Q)],
    ]
    p.process(ins, outs)
    out.set(outs[0][0], b * Q)
  }
  return out
}

function noiseBlock(seed: number): Float32Array {
  const x = new Float32Array(Q)
  let s = seed >>> 0
  for (let i = 0; i < Q; i++) {
    s = (s * 1664525 + 1013904223) >>> 0
    x[i] = (s / 2 ** 31 - 1) * 0.5
  }
  return x
}

/** Plays tap 0 on output 0 L. */
const play = (send: (m: ToMixWorklet) => void, tap: number[]) => send({ t: 'taps', taps: [tap, tap], play: [0, 1, 1, 1] })

describe('mixing worklet with reverbs', () => {
  it('without a reverb the dry path is exactly the input (nothing added, nothing lost)', () => {
    const { p, send, cols } = mixer(2, 8)
    play(send, row(cols, { 0: 1 }))
    const out = run(p, 2, 40, (b, i) => (i === 0 ? noiseBlock(b + 1) : null))
    // after the gain's glide from 0 (about 20 quanta)
    for (let b = 25; b < 40; b++) {
      const x = noiseBlock(b + 1)
      for (let n = 0; n < Q; n++) expect(out[b * Q + n]).toBeCloseTo(x[n], 6)
    }
  })

  it('a reverb on input 1 is heard on its wet column; its tail goes on after the input stops, then falls to exact silence', () => {
    const { p, send, cols } = mixer(2, 8)
    const wetL = 2 // rack 1 L
    play(send, row(cols, { [wetL]: 1 }))
    send({ t: 'reverbs', reverbs: [{ settings: { ...HALL, time: 1 }, row: row(cols, { 0: 1 }) }] })
    const sec = (s: number) => Math.round((s * FS) / Q)
    const out = run(p, 2, sec(8), (b, i) => (i === 0 && b < sec(0.5) ? noiseBlock(b + 7) : null))
    const rms = (a: number, z: number) => {
      let e = 0
      for (let i = a * FS; i < z * FS; i++) e += out[i] ** 2
      return Math.sqrt(e / ((z - a) * FS))
    }
    expect(rms(0.1, 0.5)).toBeGreaterThan(0.05)
    expect(rms(0.6, 0.9)).toBeGreaterThan(0.002) // tail
    expect(out.subarray(Math.round(7 * FS)).every((v) => v === 0)).toBe(true)
    expect(out.every((v) => Number.isFinite(v) && Math.abs(v) <= 4)).toBe(true)
  })

  it('a COMP260 in EFFECT rack 2 reports its GAIN REDUCTION meters with the peaks', () => {
    const { p, send, cols } = mixer(1, 8)
    let fxGr: number[][] | undefined
    p.port.postMessage = (m) => void (m.t === 'peak' && (fxGr = m.fxGr))
    const params = { 'THRE.1': -30, RATIO1: 10, 'THRE.2': -30, RATIO2: 10, ATTACK1: 1, ATTACK2: 1 }
    send({ t: 'reverbs', reverbs: [null, { settings: { kind: 'fx', type: 'COMP260', params }, row: row(cols, { 0: 1 }) }] })
    run(p, 1, 200, (b) => Float32Array.from({ length: Q }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 1000 * (b * Q + i)) / FS)))
    expect(fxGr?.[0]).toEqual([])
    expect(fxGr?.[1][0]).toBeLessThan(-10)
  })

  it('no reverb input, no reverb sound: the wet columns stay exactly zero', () => {
    const { p, send, cols } = mixer(2, 8)
    play(send, row(cols, Object.fromEntries(Array.from({ length: 16 }, (_, k) => [2 + k, 1]))))
    send({ t: 'reverbs', reverbs: Array.from({ length: 8 }, () => ({ settings: HALL, row: row(cols, {}) })) })
    const out = run(p, 2, 200, (b) => noiseBlock(b))
    expect(out.every((v) => v === 0)).toBe(true)
  })

  it('a new tone while playing fades: no step bigger than the reverb makes anyway', () => {
    const { p, send, cols } = mixer(1, 8)
    play(send, row(cols, { 1: 1 }))
    send({ t: 'reverbs', reverbs: [{ settings: HALL, row: row(cols, { 0: 1 }) }] })
    const blocks = 1000
    const out = new Float32Array(blocks * Q)
    for (let b = 0; b < blocks; b++) {
      if (b === 600) send({ t: 'reverbs', reverbs: [{ settings: { ...HALL, tone: 'plate' }, row: row(cols, { 0: 1 }) }] })
      const outs = [
        [new Float32Array(Q), new Float32Array(Q)],
        [new Float32Array(Q), new Float32Array(Q)],
      ]
      p.process([[noiseBlock(b + 3)]], outs)
      out.set(outs[0][0], b * Q)
    }
    const maxStep = (a: number, z: number) => {
      let m = 0
      for (let i = a * Q + 1; i < z * Q; i++) m = Math.max(m, Math.abs(out[i] - out[i - 1]))
      return m
    }
    const normal = Math.max(maxStep(300, 600), maxStep(700, 1000))
    expect(maxStep(598, 640)).toBeLessThanOrEqual(normal * 1.2)
    // no gap: the old reverb rings while the new one starts (no run of silence, the level holds)
    let run = 0
    let longest = 0
    for (let i = 590 * Q; i < 700 * Q; i++) {
      run = out[i] === 0 ? run + 1 : 0
      longest = Math.max(longest, run)
    }
    expect(longest).toBeLessThan(4)
    const rmsOf = (a: number, z: number) => Math.sqrt(out.subarray(a * Q, z * Q).reduce((e, v) => e + v * v, 0) / ((z - a) * Q))
    const before = rmsOf(500, 600)
    for (let b = 600; b < 660; b += 6) expect(rmsOf(b, b + 6), `block ${b}`).toBeGreaterThan(before * 0.4)
  })

  it('another effect type (MONO DELAY 100 ms) on input 1: the click comes back on the wet column 100 ms later', () => {
    const { p, send, cols } = mixer(2, 8)
    play(send, row(cols, { 2: 1 }))
    const params = { DELAY: 100, 'FB. GAIN': 0, 'HI. RATIO': 1, HPF: 'THRU', LPF: 'THRU' }
    send({ t: 'reverbs', reverbs: [{ settings: { kind: 'fx', type: 'MONO DELAY', params }, row: row(cols, { 0: 1 }) }] })
    const click = new Float32Array(Q)
    click[0] = 1
    const out = run(p, 2, 120, (b, i) => (i === 0 && b === 30 ? click : null))
    const at = out.findIndex((v) => Math.abs(v) > 0.5)
    // one quantum later (the effect column is read the next quantum) plus 100 ms
    expect(at - 30 * Q).toBeGreaterThanOrEqual(Math.round(0.1 * FS))
    expect(at - 30 * Q).toBeLessThanOrEqual(Math.round(0.1 * FS) + Q)
    // FB. GAIN 0: one repeat, then exact silence
    expect(out.subarray(at + 10).every((v) => v === 0)).toBe(true)
  })

  it('a 2 IN effect hears its R row on R: STEREO DELAY, a click into R only', () => {
    const params = { 'DELAY L': 50, 'DELAY R': 50, 'FB. G L': 0, 'FB. G R': 0, 'HI. RATIO': 1, HPF: 'THRU', LPF: 'THRU' }
    const click = new Float32Array(Q)
    click[0] = 1
    const side = (col: number) => {
      const m = mixer(2, 8)
      play(m.send, row(m.cols, { [col]: 1 }))
      m.send({ t: 'reverbs', reverbs: [{ settings: { kind: 'fx', type: 'STEREO DELAY', params }, row: row(m.cols, { 0: 1 }), rowR: row(m.cols, { 1: 1 }) }] })
      return run(m.p, 2, 80, (b, i) => (i === 1 && b === 30 ? click : null))
    }
    expect(side(2).every((v) => v === 0)).toBe(true)
    expect(side(3).some((v) => Math.abs(v) > 0.5)).toBe(true)
  })

  it('a new effect type while playing (HALL → FLANGE) fades over without a gap', () => {
    const { p, send, cols } = mixer(1, 8)
    play(send, row(cols, { 1: 1 }))
    send({ t: 'reverbs', reverbs: [{ settings: HALL, row: row(cols, { 0: 1 }) }] })
    const out = run(p, 1, 900, (b) => {
      if (b === 600) send({ t: 'reverbs', reverbs: [{ settings: { kind: 'fx', type: 'FLANGE', params: { 'FREQ.': 0.8, DEPTH: 50, 'MOD. DLY': 2, 'FB. GAIN': 50, 'HI. RATIO': 1, HPF: 'THRU', LPF: 'THRU' } }, row: row(cols, { 0: 1 }) }] })
      return noiseBlock(b + 3)
    })
    let zeros = 0
    let longest = 0
    for (let i = 590 * Q; i < 700 * Q; i++) {
      zeros = out[i] === 0 ? zeros + 1 : 0
      longest = Math.max(longest, zeros)
    }
    expect(longest).toBeLessThan(4)
    expect(out.every((v) => Number.isFinite(v) && Math.abs(v) <= 4)).toBe(true)
  })

  it('a return fed back into its own reverb stays finite and limited (RM p138 NOTE)', () => {
    const { p, send, cols } = mixer(1, 8)
    play(send, row(cols, { 1: 1 }))
    // input + the reverb's own L and R, at +6 dB
    send({ t: 'reverbs', reverbs: [{ settings: { ...HALL, time: 20 }, row: row(cols, { 0: 1, 1: 2, 2: 2 }) }] })
    const out = run(p, 1, Math.round((10 * FS) / Q), (b) => noiseBlock(b))
    expect(out.every((v) => Number.isFinite(v) && Math.abs(v) <= 4)).toBe(true)
  })

  it('broken gains (NaN, Infinity) become 0', () => {
    const { p, send, cols } = mixer(1, 8)
    play(send, row(cols, { 0: NaN }))
    send({ t: 'reverbs', reverbs: [{ settings: HALL, row: row(cols, { 0: NaN }) }] })
    const out = run(p, 1, 50, (b) => noiseBlock(b))
    expect(out.every((v) => v === 0)).toBe(true)
  })

  it('broken node rows and orders are refused: no NaN, every node still runs', () => {
    const { p, send, cols, node } = mixer(1, 0, 2)
    send({ t: 'nodes', rows: [row(cols, { 0: 1, 999: 1, [-1]: 1 }), row(cols, { [node(0) + 1]: Infinity })], order: [1, 1, 7] })
    play(send, row(cols, { [node(0) + 1]: 1, [node(1) + 1]: 1 }))
    const out = run(p, 1, 50, (b) => noiseBlock(b))
    expect(out.every(Number.isFinite)).toBe(true)
    expect(out.slice(40 * Q).some((v) => v !== 0)).toBe(true)
  })
})

/** Flat channel EQ, HPF off. */
const flat = (edit: (p: EqParams) => void = () => {}): EqParams => {
  const p: EqParams = {
    hpf: { on: false, freq: 80, slope: -12 },
    eq: {
      on: true,
      type: 'I',
      att: 0,
      bands: [
        { type: 'hshelf', q: 0.7, freq: 10000, gain: 0 },
        { type: 'peak', q: 0.7, freq: 4000, gain: 0 },
        { type: 'peak', q: 0.7, freq: 1000, gain: 0 },
        { type: 'lshelf', q: 0.7, freq: 125, gain: 0 },
      ],
    },
  }
  edit(p)
  return p
}

const sineBlock = (f: number, b: number, amp = 0.25) => Float32Array.from({ length: Q }, (_, i) => amp * Math.sin((2 * Math.PI * f * (b * Q + i)) / FS))
const rmsDb = (x: Float32Array) => 10 * Math.log10(x.reduce((e, v) => e + v * v, 0) / x.length)

describe('mixing worklet: processing nodes with HPF and EQ (nodeGraph.ts, eqDsp.ts)', () => {
  it('a node with a flat EQ passes its input exactly, PRE EQ and POST EQ, with no delay', () => {
    const { p, send, cols, node } = mixer(1, 8, 2, 1)
    // node 0: a channel on input 1; node 1: a bus fed by the channel's POST EQ; the tap reads the bus POST EQ
    send({ t: 'nodes', rows: [row(cols, { 0: 1 }), row(cols, { [node(0) + 1]: 1 })], order: [0, 1] })
    send({ t: 'eq', designs: [designEq(FS, flat()), designEq(FS, flat((p) => (p.hpf = null)))] })
    play(send, row(cols, { [node(1) + 1]: 1 }))
    const out = run(p, 1, 80, (b) => noiseBlock(b + 1))
    for (let b = 60; b < 80; b++) {
      const x = noiseBlock(b + 1)
      for (let n = 0; n < Q; n++) expect(out[b * Q + n]).toBeCloseTo(x[n], 5)
    }
  })

  it('the EQ changes the sound: +12 dB at 1 kHz boosts a 1 kHz tone, a 100 Hz tone is left alone', () => {
    const boost = designEq(FS, flat((p) => Object.assign(p.eq.bands[2], { gain: 12, freq: 1000, q: 2 })))
    for (const [f, want] of [
      [1000, 12],
      [100, 0],
    ]) {
      const { p, send, cols, node } = mixer(1, 0, 1)
      send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
      send({ t: 'eq', designs: [boost] })
      play(send, row(cols, { [node(0) + 1]: 1 }))
      const out = run(p, 1, 300, (b) => sineBlock(f, b))
      const x = Float32Array.from({ length: 100 * Q }, (_, i) => 0.25 * Math.sin((2 * Math.PI * f * i) / FS))
      expect(rmsDb(out.subarray(200 * Q)) - rmsDb(x)).toBeCloseTo(want, 0)
    }
  })

  it('PRE EQ is after the HPF and before the EQ; POST EQ after both', () => {
    const d = designEq(FS, flat((p) => ((p.hpf!.on = true), (p.hpf!.freq = 200), (p.eq.att = -20))))
    const level = (col: (k: number) => number, f: number) => {
      const { p, send, cols, node } = mixer(1, 0, 1)
      send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
      send({ t: 'eq', designs: [d] })
      play(send, row(cols, { [col(node(0))]: 1 }))
      return rmsDb(run(p, 1, 300, (b) => sineBlock(f, b)).subarray(200 * Q)) - rmsDb(Float32Array.from({ length: 100 * Q }, (_, i) => 0.25 * Math.sin((2 * Math.PI * f * i) / FS)))
    }
    expect(level((c) => c, 1000)).toBeCloseTo(0, 0) // PRE EQ: HPF passes 1 kHz, no ATT yet
    expect(level((c) => c, 50)).toBeLessThan(-20) // the HPF works at PRE EQ
    expect(level((c) => c + 1, 1000)).toBeCloseTo(-20, 0) // ATT after PRE EQ
  })

  it('bus meters: PRE EQ reads the sum, PRE FADER and POST ON read after the EQ; node peaks are reported', () => {
    const { p, send, cols } = mixer(1, 0, 1, 1)
    let msg: Extract<FromMixWorklet, { t: 'peak' }> | null = null
    p.port.postMessage = (m) => void (m.t === 'peak' && (msg = m))
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat((p) => ((p.hpf = null), (p.eq.att = -20))))] })
    send({ t: 'stages', stages: [[1, 1, 0.5]] })
    run(p, 1, 400, (b) => sineBlock(1000, b))
    const m = msg as Extract<FromMixWorklet, { t: 'peak' }> | null
    expect(m).not.toBeNull()
    const [preEq, preFader, postOn] = m!.peaks[0]
    expect(preEq).toBeCloseTo(0.25, 2)
    expect(preFader).toBeCloseTo(0.025, 3)
    expect(postOn).toBeCloseTo(0.0125, 3)
    expect(m!.nodes[0]).toBeCloseTo(0.25, 2)
    expect(m!.nodes[1]).toBeCloseTo(0.025, 3)
  })

  it('RTA: a node after its EQ is posted to the analyzer; none is posted while the RTA is off', async () => {
    const { bandLevels } = await import('./rta')
    const { RTA_BANDS } = await import('../model/meter')
    const { p, send, cols } = mixer(1, 0, 1)
    const got: Float32Array[] = []
    p.port.postMessage = (m) => m.t === 'rta' && got.push(m.samples)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat())] })
    send({ t: 'stages', stages: [[1, 1, 1]] })
    run(p, 1, 100, (b) => sineBlock(1000, b))
    expect(got.length).toBe(0)
    send({ t: 'rta', src: { nodes: [{ node: 0, post: true, stage: -1 }] } })
    run(p, 1, 100, (b) => sineBlock(1000, b))
    expect(got.length).toBeGreaterThan(2)
    const lv = bandLevels(got.at(-1)!, FS)
    const peak = lv.indexOf(Math.max(...lv))
    expect(Math.abs(RTA_BANDS[peak] - 1000) / 1000).toBeLessThan(0.15)
    send({ t: 'rta', src: null })
    const n = got.length
    run(p, 1, 100, (b) => sineBlock(1000, b))
    expect(got.length).toBe(n)
  })

  it('RTA on a bus reads it at POST ON (RM p121)', async () => {
    const { bandLevels } = await import('./rta')
    const { p, send, cols } = mixer(1, 0, 1, 1)
    let last: Float32Array | null = null
    p.port.postMessage = (m) => void (m.t === 'rta' && (last = m.samples))
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat())] })
    send({ t: 'stages', stages: [[1, 1, 0.5]] })
    send({ t: 'rta', src: { nodes: [{ node: 0, post: true, stage: 0 }] } })
    run(p, 1, 200, (b) => sineBlock(1000, b))
    const full = Math.max(...bandLevels(last!, FS))
    send({ t: 'stages', stages: [[1, 1, 1]] })
    run(p, 1, 200, (b) => sineBlock(1000, b))
    expect(Math.max(...bandLevels(last!, FS)) - full).toBeCloseTo(6, 0)
  })

  it('a node with no input is silent: its columns read exact zeros, then the EQ tail stops', () => {
    const { p, send, cols, node } = mixer(1, 0, 1)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat((p) => Object.assign(p.eq.bands[2], { gain: 18, q: 10 })))] })
    play(send, row(cols, { [node(0) + 1]: 1 }))
    const out = run(p, 1, 3000, (b) => (b < 100 ? noiseBlock(b) : null))
    expect(out.subarray(2000 * Q).every((v) => v === 0)).toBe(true)
  })

  it('an EQ change while playing glides: no step bigger than the boosted tone itself makes', () => {
    const { p, send, cols, node } = mixer(1, 0, 1)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat())] })
    play(send, row(cols, { [node(0) + 1]: 1 }))
    const loud = designEq(FS, flat((p) => Object.assign(p.eq.bands[2], { gain: 18, freq: 1000, q: 1 })))
    const out = new Float32Array(400 * Q)
    for (let b = 0; b < 400; b++) {
      if (b === 200) send({ t: 'eq', designs: [loud] })
      const outs = [
        [new Float32Array(Q), new Float32Array(Q)],
        [new Float32Array(Q), new Float32Array(Q)],
      ]
      p.process([[sineBlock(1000, b)]], outs)
      out.set(outs[0][0], b * Q)
    }
    let jump = 0
    for (let i = 150 * Q; i < out.length; i++) jump = Math.max(jump, Math.abs(out[i] - out[i - 1]))
    expect(jump).toBeLessThan(0.3) // a 1 kHz sine of 0.25 × 7.94 steps up to 0.28
  })

  it('a loop between two nodes runs with a quantum of delay and stays finite (RM p138 NOTE)', () => {
    const { p, send, cols, node } = mixer(1, 0, 2)
    // node 0 = input + node 1 POST EQ ×0.9, node 1 = node 0 POST EQ: a feedback loop just under unity
    send({ t: 'nodes', rows: [row(cols, { 0: 1, [node(1) + 1]: 0.9 }), row(cols, { [node(0) + 1]: 1 })], order: [0, 1] })
    play(send, row(cols, { [node(1) + 1]: 1 }))
    const out = run(p, 1, 2000, (b) => noiseBlock(b))
    expect(out.every((v) => Number.isFinite(v))).toBe(true)
    expect(out.some((v) => v !== 0)).toBe(true)
  })

  it('fast enough: a busy show (26 channels with HPF and EQ, 35 buses, 170 taps, 8 reverbs) stays well under half of real time', { timeout: 60000 }, () => {
    const inputs = 29
    const channels = 88
    const buses = 35
    const { p, send, cols, node } = mixer(inputs, 8, channels + buses, buses)
    const post = (k: number) => node(k) + 1
    // 26 channels on the tracks; every channel feeds STEREO L/R and 6 MIX buses; MIX feed STEREO and MATRIX
    const rows = Array.from({ length: channels + buses }, (_, k) => {
      if (k < 26) return row(cols, { [k]: 1 })
      if (k < channels) return []
      const b = k - channels
      const set: Record<number, number> = {}
      for (let c = 0; c < 26; c++) if (b < 2 || (b + c) % 4 === 0) set[post(c)] = 0.1
      if (b < 3 || b >= 27) for (let m = 0; m < 24; m++) set[post(channels + 3 + m)] = 0.1
      return row(cols, set)
    })
    send({ t: 'nodes', rows, order: rows.map((_, k) => k) })
    const busy = designEq(FS, flat((p) => ((p.hpf!.on = true), p.eq.bands.forEach((b) => (b.gain = 3)))))
    send({ t: 'eq', designs: rows.map(() => busy) })
    send({ t: 'stages', stages: Array.from({ length: buses }, () => [1, 1, 1]) })
    // taps: each reads a bus and a channel, a third also two reverb returns
    send({ t: 'taps', taps: Array.from({ length: 170 }, (_, k) => row(cols, { [post(channels + (k % buses))]: 0.5, [post(k % 26)]: 0.5, ...(k % 3 === 0 ? { [inputs + (k % 16)]: 0.1 } : {}) })), play: [0, 1, 2, 3] })
    send({ t: 'reverbs', reverbs: Array.from({ length: 8 }, (_, k) => ({ settings: { tone: (['hall', 'room', 'plate'] as const)[k % 3], time: 3, preDelay: 0.02 }, row: row(cols, { [post(channels + 3 + 16 + k)]: 1 }) })) })
    const ins = Array.from({ length: inputs }, (_, i) => [noiseBlock(i + 1)])
    const outs = [
      [new Float32Array(Q), new Float32Array(Q)],
      [new Float32Array(Q), new Float32Array(Q)],
    ]
    for (let b = 0; b < 200; b++) p.process(ins, outs) // warm up
    const blocks = Math.round((4 * FS) / Q)
    // Alone this measures ~30 % on a cloud machine; with the whole suite running in parallel (and on CI's
    // shared runners) 34-41 % (19 Dec 2026). The limit is half of real time: far from a dropout (100 %),
    // and a real slowdown of the mixer still breaks it.
    const limit = 1 / 2
    const load = fastest(4000 * limit, () => { for (let b = 0; b < blocks; b++) p.process(ins, outs) }, 5) / 4000
    console.log(`mixer, busy show: ${(load * 100).toFixed(1)}% of real time`)
    expect(load).toBeLessThan(limit)
  })
})

describe('mixing worklet: dynamics after the EQ (dynDsp.ts)', () => {
  const comp = dynSettings({ ...createDynamics('COMPRESSOR'), on: true, threshold: -30, ratio: RATIOS.indexOf(Infinity), knee: 0, attack: 0, release: 50 }, FS)!

  it('a compressor on a node lowers its POST EQ column; PRE EQ is untouched; GR is reported', () => {
    const { p, send, cols, node } = mixer(1, 0, 1)
    const peaks: FromMixWorklet[] = []
    p.port.postMessage = (m) => peaks.push(m)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat())] })
    send({ t: 'dyn', nodes: [{ dyn: [comp], keys: [KEY_SELF_EQ] }] })
    send({ t: 'taps', taps: [row(cols, { [node(0) + 1]: 1 }), row(cols, { [node(0)]: 1 })], play: [0, 1, 1, 1] })
    const out = run(p, 1, 400, (b) => sineBlock(1000, b, 0.5))
    expect(rmsDb(out.subarray(300 * Q))).toBeCloseTo(-30 - 3, 0) // a sine's RMS is 3 dB under its peak
    const last = peaks.filter((m) => m.t === 'peak').at(-1) as Extract<FromMixWorklet, { t: 'peak' }>
    expect(20 * Math.log10(last.gr[0])).toBeLessThan(-20)
    expect(20 * Math.log10(last.eqOut[0])).toBeCloseTo(-6, 0)
  })

  it('switched off (null) the node is exactly as without dynamics', () => {
    const { p, send, cols, node } = mixer(1, 0, 1)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat())] })
    send({ t: 'dyn', nodes: [{ dyn: [comp], keys: [KEY_SELF_EQ] }] })
    send({ t: 'dyn', nodes: [{ dyn: [null], keys: [KEY_SELF_EQ] }] })
    play(send, row(cols, { [node(0) + 1]: 1 }))
    const out = run(p, 1, 60, (b) => noiseBlock(b + 1))
    for (let b = 40; b < 60; b++) {
      const x = noiseBlock(b + 1)
      for (let n = 0; n < Q; n++) expect(out[b * Q + n]).toBeCloseTo(x[n], 5)
    }
  })

  it('DUCKING keyed by another node: the key node runs first and lowers this one', () => {
    const duck = dynSettings({ ...createDynamics('DUCKING'), on: true, threshold: -40, range: -20, attack: 0, hold: 2, decay: 50 }, FS)!
    const { p, send, cols, node } = mixer(2, 0, 2)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 }), row(cols, { 1: 1 })], order: [1, 0] })
    send({ t: 'eq', designs: [designEq(FS, flat()), designEq(FS, flat())] })
    send({ t: 'dyn', nodes: [{ dyn: [duck], keys: [node(1) + 1] }, null] })
    play(send, row(cols, { [node(0) + 1]: 1 }))
    const loud = run(p, 2, 300, (b, i) => sineBlock(i ? 300 : 1000, b, 0.25))
    expect(rmsDb(loud.subarray(200 * Q))).toBeCloseTo(-12 - 3 - 20, 0)
  })
})

describe('mixing worklet: rack units (rackDsp.ts)', () => {
  const geq = rackSideSettings({ kind: 'geq', bands: Array.from({ length: 31 }, (_, i) => (i === 17 ? -12 : 0)) }, FS)

  it('a GEQ fed by its patch: its output column carries the processed input, -12 dB at 1 kHz', () => {
    const { p, send, cols, rack } = mixer(1, 0, 0, 0, 2)
    send({ t: 'racks', settings: [null, [geq, null]], rows: [[[], []], [row(cols, { 0: 1 }), []]] })
    play(send, row(cols, { [rack(1)]: 1 }))
    const out = run(p, 1, 400, (b) => sineBlock(1000, b))
    expect(rmsDb(out.subarray(300 * Q)) - rmsDb(Float32Array.from({ length: 100 * Q }, (_, i) => 0.25 * Math.sin((2 * Math.PI * 1000 * i) / FS)))).toBeCloseTo(-12, 0)
  })

  it('an idle rack (no settings) costs nothing: its columns stay silent', () => {
    const { p, send, cols, rack } = mixer(1, 0, 0, 0, 1)
    send({ t: 'racks', settings: [[null, null]], rows: [[row(cols, { 0: 1 }), []]] })
    play(send, row(cols, { [rack(0)]: 1 }))
    const out = run(p, 1, 50, (b) => noiseBlock(b))
    expect(out.every((v) => v === 0)).toBe(true)
  })

  it('an insert through a rack unit processes the node: POST EQ lowered, PRE EQ untouched', () => {
    const { p, send, cols, node } = mixer(1, 0, 1, 0, 1)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat())] })
    send({ t: 'racks', settings: [[geq, null]], rows: [[[], []]] })
    send({ t: 'inserts', nodes: [[{ slot: 0, side: 0, pre: true }]] })
    send({ t: 'taps', taps: [row(cols, { [node(0) + 1]: 1 }), row(cols, { [node(0)]: 1 })], play: [0, 1, 1, 1] })
    const ref = Float32Array.from({ length: 100 * Q }, (_, i) => 0.25 * Math.sin((2 * Math.PI * 1000 * i) / FS))
    const out = run(p, 1, 400, (b) => sineBlock(1000, b))
    expect(rmsDb(out.subarray(300 * Q)) - rmsDb(ref)).toBeCloseTo(-12, 0)
  })

  it('an insert returning from a source column (OMNI IN): the node carries that column from the insert on', () => {
    const { p, send, cols, node } = mixer(2, 0, 1, 0, 0)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat((x) => (x.hpf = null)))] })
    send({ t: 'inserts', nodes: [[{ slot: -1, side: 0, pre: false, cols: [1] }]] })
    play(send, row(cols, { [node(0) + 1]: 1 }))
    const out = run(p, 2, 60, (b, i) => (i === 0 ? noiseBlock(b + 1) : sineBlock(1000, b)))
    const ref = sineBlock(1000, 50)
    for (let n = 0; n < Q; n++) expect(out[50 * Q + n]).toBeCloseTo(ref[n], 5)
  })

  it('the Dante network: LATENCY delays only its inputs, 24 bit rounds, a restart is silent, late packets leave gaps', () => {
    const { p, send, cols } = mixer(2, 0, 1)
    const dante = { t: 'dante' as const, inputs: [0], ms: 1, bit: 32 as const, down: false, late: false }
    send({ t: 'taps', taps: [row(cols, { 0: 1 }), row(cols, { 1: 1 }), []], play: [0, 1, 2, 2] })
    send(dante)
    const both = (blocks: number, level = 0.5) => {
      const l: number[] = []
      const r: number[] = []
      for (let b = 0; b < blocks; b++) {
        const outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
        p.process([[new Float32Array(Q).fill(level)], [new Float32Array(Q).fill(level)]], outs)
        l.push(...outs[0][0])
        r.push(...outs[0][1])
      }
      return { l, r }
    }
    both(40, 0)
    const first = both(4)
    expect(first.l.findIndex((v) => v !== 0) - first.r.findIndex((v) => v !== 0)).toBe(44) // 1 ms at 44.1 kHz
    both(60)
    const fine = Math.fround(0.01 + 2 ** -25)
    expect(both(20, fine).l.at(-1)).toBeCloseTo(fine, 10)
    send({ ...dante, bit: 24 })
    expect(both(20, fine).l.at(-1)! * 2 ** 23 % 1).toBe(0)
    send({ ...dante, down: true })
    const down = both(20)
    expect(down.l.at(-1)).toBe(0)
    expect(down.r.at(-1)).toBeCloseTo(0.5, 5)
    send({ ...dante, late: true })
    const late = both(700)
    const gone = late.l.slice(5000).filter((v) => v === 0).length / (late.l.length - 5000)
    expect(gone).toBeGreaterThan(0.01)
    expect(gone).toBeLessThan(0.15)
    expect(late.r.slice(5000).every((v) => v !== 0)).toBe(true)
  })

  it('rack meters: a premium processor reports its gain reduction and levels, an Automixer channel its automix gain', () => {
    const { p, send, cols, rack } = mixer(2, 0, 0, 0, 2)
    const comp = { kind: 'premium' as const, type: 'Portico5043', params: { IN: 'ON', FB: 'OFF', THRESHOLD: -30, RATIO: 10, ATTACK: 20, RELEASE: 100, GAIN: 0 } }
    const ch = (k: number) => ({ kind: 'automix' as const, ch: k, group: 0, mode: 'auto' as const, weight: 0, mute: false })
    send({ t: 'racks', settings: [[comp, null], [ch(0), ch(1)]], rows: [[row(cols, { 0: 1 }), []], [row(cols, { 0: 1 }), row(cols, { 1: 1 })]] })
    play(send, row(cols, { [rack(0)]: 1, [rack(1)]: 1 }))
    let last: number[] = []
    p.port.postMessage = (m) => void (m.t === 'peak' && (last = m.racks))
    run(p, 2, 400, (b) => sineBlock(1000, b, 0.5))
    // slot 0 side L: GR about -21 dB, input peak 0.5
    expect(last[0]).toBeLessThan(-15)
    expect(last[1]).toBeCloseTo(0.5, 1)
    expect(last[2]).toBeLessThan(0.1)
    // slot 1: two equal talkers, -3 dB each
    expect(last[6]).toBeCloseTo(-3, 0)
    expect(last[9]).toBeCloseTo(-3, 0)
  })

  it('a PREMIUM RACK processor fed by its patch: Portico5043 turns a loud tone down', () => {
    const { p, send, cols, rack } = mixer(1, 0, 0, 0, 1)
    const comp = { kind: 'premium' as const, type: 'Portico5043', params: { IN: 'ON', FB: 'OFF', THRESHOLD: -30, RATIO: 10, ATTACK: 20, RELEASE: 100, GAIN: 0 } }
    send({ t: 'racks', settings: [[comp, null]], rows: [[row(cols, { 0: 1 }), []]] })
    play(send, row(cols, { [rack(0)]: 1 }))
    const out = run(p, 1, 400, (b) => sineBlock(1000, b, 0.5))
    expect(rmsDb(out.subarray(300 * Q))).toBeLessThan(-9 - 15)
  })

  it('PREMIUM RACK STEREO: linked, a quiet R is turned down with a loud L (RM p145)', () => {
    const level = (stereo: boolean) => {
      const { p, send, cols, rack } = mixer(2, 0, 0, 0, 1)
      const comp = { kind: 'premium' as const, type: 'Portico5043', params: { IN: 'ON', FB: 'OFF', THRESHOLD: -30, RATIO: 10, ATTACK: 20, RELEASE: 100, GAIN: 0 }, stereo }
      send({ t: 'racks', settings: [[comp, comp]], rows: [[row(cols, { 0: 1 }), row(cols, { 1: 1 })]] })
      play(send, row(cols, { [rack(0) + 1]: 1 }))
      const out = run(p, 2, 400, (b, i) => sineBlock(1000, b, i === 0 ? 0.5 : 0.01))
      return rmsDb(out.subarray(300 * Q))
    }
    expect(level(true)).toBeLessThan(level(false) - 10)
  })

  it('Automixer: one talker 0 dB, two equal talkers -3 dB each (Dugan, RM p135); man stays at 0 dB, mute is silent', () => {
    const ch = (k: number, mode: 'man' | 'auto' | 'mute' = 'auto') => ({ kind: 'automix' as const, ch: k, group: 0, mode, weight: 0, mute: false })
    const level = (a: ReturnType<typeof ch>, b: ReturnType<typeof ch>, talkB: boolean) => {
      const { p, send, cols, rack } = mixer(2, 0, 0, 0, 1)
      send({ t: 'racks', settings: [[a, b]], rows: [[row(cols, { 0: 1 }), row(cols, { 1: 1 })]] })
      play(send, row(cols, { [rack(0)]: 1 }))
      const out = run(p, 2, 400, (blk, i) => (i === 0 ? sineBlock(1000, blk) : talkB ? sineBlock(700, blk) : null))
      return rmsDb(out.subarray(300 * Q)) - rmsDb(Float32Array.from({ length: 100 * Q }, (_, i) => 0.25 * Math.sin((2 * Math.PI * 1000 * i) / FS)))
    }
    expect(level(ch(0), ch(1), false)).toBeCloseTo(0, 0)
    expect(level(ch(0), ch(1), true)).toBeCloseTo(-3, 0)
    expect(level(ch(0, 'man'), ch(1), true)).toBeCloseTo(0, 1)
    expect(level(ch(0, 'mute'), ch(1), true)).toBeLessThan(-80)
    // another group does not share
    expect(level(ch(0), { ...ch(1), group: 1 }, true)).toBeCloseTo(0, 0)
    // weight -10 dB on the other channel: this one keeps more of the gain
    expect(level(ch(0), { ...ch(1), weight: -10 }, true)).toBeGreaterThan(-1)
  })

})

describe('mixing worklet: delays (delayDsp.ts)', () => {
  /** One click at sample `at` of block `block`, silence (null) after block `until`. */
  const click = (block: number, at: number, until = Infinity) => (b: number) => {
    if (b > until) return null
    const x = new Float32Array(Q)
    if (b === block) x[at] = 1
    return x
  }
  const first = (x: Float32Array) => x.findIndex((v) => Math.abs(v) > 0.5)

  it('INPUT DELAY 10 ms: POST EQ comes 441 samples later, PRE EQ is not delayed', () => {
    for (const [post, want] of [
      [1, 5 * Q + 3 + 441],
      [0, 5 * Q + 3],
    ]) {
      const { p, send, cols, node } = mixer(1, 0, 1)
      send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
      send({ t: 'eq', designs: [designEq(FS, flat((x) => (x.hpf = null)))] })
      send({ t: 'delays', nodes: [10], taps: [] })
      play(send, row(cols, { [node(0) + post]: 1 }))
      expect(first(run(p, 1, 20, click(5, 3)))).toBe(want)
    }
  })

  it('the delayed sound still comes out after the input has stopped', () => {
    const { p, send, cols, node } = mixer(1, 0, 1)
    send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
    send({ t: 'eq', designs: [designEq(FS, flat((x) => (x.hpf = null)))] })
    send({ t: 'delays', nodes: [100], taps: [] })
    play(send, row(cols, { [node(0) + 1]: 1 }))
    expect(first(run(p, 1, 60, click(2, 0, 2)))).toBe(2 * Q + 4410)
  })

  it('OUTPUT PORT / MONITOR DELAY: a delayed tap, read by a later tap through its column', () => {
    const { p, send, cols } = mixer(1, 0)
    send({ t: 'delays', nodes: [], taps: [10] })
    // tap 0: the port (delayed); tap 1: the speakers, reading tap 0's column
    send({ t: 'taps', taps: [row(cols, { 0: 1 }), [cols, 1]], play: [1, 1, 1, 1] })
    expect(first(run(p, 1, 20, click(5, 3)))).toBe(5 * Q + 3 + 441)
  })

  it('back to 0 ms: no delay', () => {
    const { p, send, cols } = mixer(1, 0)
    send({ t: 'delays', nodes: [], taps: [10] })
    send({ t: 'taps', taps: [row(cols, { 0: 1 }), [cols, 1]], play: [1, 1, 1, 1] })
    run(p, 1, 5, click(1, 0))
    send({ t: 'delays', nodes: [], taps: [0] })
    expect(first(run(p, 1, 20, click(5, 3)))).toBe(5 * Q + 3)
  })
})

describe('mixing worklet: KEY IN FILTER on the cue (tapFilter)', () => {
  const sine = (f: number) => (b: number) => Float32Array.from({ length: Q }, (_, i) => Math.sin((2 * Math.PI * f * (b * Q + i)) / FS))
  const rms = (x: Float32Array) => Math.sqrt(x.slice(x.length / 2).reduce((a, v) => a + v * v, 0) / (x.length / 2))

  it('a 1 kHz HPF on the played taps takes out 100 Hz and keeps 5 kHz', () => {
    const hpf = keyFilterBiquad(FS, 'HPF', 1000, 0.7)!
    for (const [f, lo, hi] of [[100, 0, 0.05], [5000, 0.6, 0.75]]) {
      const { p, send, cols } = mixer(1, 0)
      send({ t: 'taps', taps: [row(cols, { 0: 1 })], play: [0, 0, 0, 0] })
      send({ t: 'tapFilter', taps: [0], biquad: hpf })
      const v = rms(run(p, 1, 60, sine(f)))
      expect(v).toBeGreaterThanOrEqual(lo)
      expect(v).toBeLessThanOrEqual(hi)
    }
  })

  it('no filter: the tap plays as it is', () => {
    const { p, send, cols } = mixer(1, 0)
    send({ t: 'taps', taps: [row(cols, { 0: 1 })], play: [0, 0, 0, 0] })
    send({ t: 'tapFilter', taps: [0], biquad: keyFilterBiquad(FS, 'HPF', 1000, 0.7) })
    send({ t: 'tapFilter', taps: [], biquad: null })
    expect(rms(run(p, 1, 60, sine(100)))).toBeGreaterThan(0.6)
  })
})

describe('mixing worklet: reverb knobs (reverbDsp.ts)', () => {
  it('E/R BAL. 100 % sent while the reverb runs: the late tail goes away', () => {
    const tail = (erBal: number) => {
      const { p, send, cols } = mixer(1, 1)
      play(send, row(cols, { 1: 1 }))
      send({ t: 'reverbs', reverbs: [{ settings: { ...HALL, time: 2 }, row: row(cols, { 0: 1 }) }] })
      run(p, 1, 10, () => null)
      send({ t: 'reverbs', reverbs: [{ settings: { ...HALL, time: 2, erBal }, row: row(cols, { 0: 1 }) }] })
      const out = run(p, 1, 400, (b) => (b < 100 ? noiseBlock(b + 3) : null))
      let e = 0
      for (let i = 200 * Q; i < 300 * Q; i++) e += out[i] ** 2
      return e
    }
    expect(tail(1)).toBeLessThan(tail(0) * 1e-6)
  })
})

describe('mixing worklet: a reverb rebuilt while playing (tone, ROOM SIZE)', () => {
  it('no gap while the new reverb waits for its pre-delay: the old one rings until it starts', () => {
    const { p, send, cols } = mixer(1, 1)
    play(send, row(cols, { 1: 1 }))
    const s = { ...HALL, time: 2, preDelay: 0.12 }
    send({ t: 'reverbs', reverbs: [{ settings: s, row: row(cols, { 0: 1 }) }] })
    run(p, 1, 200, (b) => noiseBlock(b + 5))
    send({ t: 'reverbs', reverbs: [{ settings: { ...s, size: 1.3 }, row: row(cols, { 0: 1 }) }] })
    const out = run(p, 1, 200, (b) => noiseBlock(b + 300))
    let zeros = 0
    let longest = 0
    for (const v of out) {
      zeros = v === 0 ? zeros + 1 : 0
      longest = Math.max(longest, zeros)
    }
    expect(longest).toBeLessThan(8)
  })
})

it('taps played after the four speaker ones go to output 2: the lines to the other console', () => {
  const { p, send, cols } = mixer(2, 0)
  send({ t: 'taps', taps: [row(cols, {}), row(cols, {}), row(cols, {}), row(cols, {}), row(cols, { 0: 1 }), row(cols, { 1: 0.5 }), row(cols, { 0: 0.25 })], play: [0, 1, 2, 3, 4, 5, 6] })
  const ch = () => new Float32Array(Q)
  const outs = [[ch(), ch()], [ch(), ch()], [ch(), ch(), ch()]]
  for (let b = 0; b < 40; b++) p.process([[ch().fill(1)], [ch().fill(1)]], outs)
  expect(outs[2].map((c) => +c[Q - 1].toFixed(3))).toEqual([1, 0.5, 0.25])
  expect(outs[0][0][Q - 1]).toBe(0)
  // a line that went silent is silent, not the last block again
  const quiet = [[ch(), ch()], [ch(), ch()], [ch(), ch(), ch()]]
  send({ t: 'taps', taps: Array.from({ length: 4 }, () => row(cols, {})), play: [0, 1, 2, 3] })
  p.process([[ch().fill(1)], [ch().fill(1)]], quiet)
  expect(quiet[2][0][Q - 1]).toBe(0)
})

describe('delays and clicks of the real console', () => {
  const impulse = (b: number) => Float32Array.from({ length: Q }, (_, i) => (b === 60 && i === 0 ? 1 : 0))
  const peakAt = (x: Float32Array) => x.reduce((best, v, i) => (Math.abs(v) > Math.abs(x[best]) ? i : best), 0)

  it('a rack insert delays its channel by RACK_INSERT_MS, also when the unit does nothing (OM p54)', () => {
    const at = (inserts: number) => {
      const { p, send, cols, node } = mixer(1, 0, 1, 0, 2)
      send({ t: 'nodes', rows: [row(cols, { 0: 1 })], order: [0] })
      send({ t: 'inserts', nodes: [Array.from({ length: inserts }, (_, k) => ({ slot: k, side: 0 as const, pre: false }))] })
      play(send, row(cols, { [node(0) + 1]: 1 }))
      return peakAt(run(p, 1, 80, impulse)) - 60 * Q
    }
    const n = Math.round((RACK_INSERT_MS / 1000) * FS)
    expect(at(0)).toBe(0)
    expect(at(1)).toBe(n)
    expect(at(2)).toBe(2 * n)
  })

  it('the head amp PAD: one short click on that input, then exactly the input again', () => {
    const { p, send, cols } = mixer(2, 0)
    play(send, row(cols, { 0: 1, 1: 1 }))
    const src = (b: number) => (b >= 0 ? new Float32Array(Q) : null)
    run(p, 2, 40, src)
    send({ t: 'click', inputs: [0] })
    const out = run(p, 2, 40, src)
    expect(Math.max(...out.map(Math.abs))).toBeGreaterThan(0.01)
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(0.2)
    expect(out.subarray(Math.round(0.01 * FS)).every((v) => v === 0)).toBe(true)
  })

  it('word clock UNLOCK crackles on what is played until it locks; locked adds nothing', () => {
    const { p, send, cols } = mixer(1, 0)
    play(send, row(cols, { 0: 1 }))
    const quiet = () => new Float32Array(Q)
    const sec = Math.round(FS / Q)
    expect(run(p, 1, sec, quiet).every((v) => v === 0)).toBe(true)
    send({ t: 'clock', ok: false })
    expect(run(p, 1, 2 * sec, quiet).filter((v) => Math.abs(v) > 0.01).length).toBeGreaterThan(20)
    send({ t: 'clock', ok: true })
    run(p, 1, 10, quiet) // the noise of the change itself (RM p219 NOTE)
    expect(run(p, 1, sec, quiet).every((v) => v === 0)).toBe(true)
  })
})
