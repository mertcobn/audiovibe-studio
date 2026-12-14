// The Rio input worklet run in Node: head amp gain, AD clip and the head amp HPF.
import { beforeAll, describe, expect, it } from 'vitest'
import type { ToWorklet } from './rioWorklet'
import { BLOCK } from './source'

const FS = 44100
const Q = 128
interface Proc {
  port: { onmessage: ((e: { data: ToWorklet }) => void) | null; postMessage: (m: unknown) => void }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
}
let Ctor: new (o: { processorOptions: { tracks: number; outputs: number } }) => Proc

beforeAll(async () => {
  const g = globalThis as Record<string, unknown>
  g.sampleRate = FS
  g.AudioWorkletProcessor = class {
    port = { onmessage: null, postMessage: () => {} }
  }
  g.registerProcessor = (_: string, c: typeof Ctor) => (Ctor = c)
  await import('./rioWorklet')
})

/** A track of one sine, 4 blocks long. */
function sineTrack(f: number, amp = 0.5): ArrayBuffer[] {
  return Array.from({ length: 4 }, (_, b) => Int16Array.from({ length: BLOCK }, (_, i) => Math.round(32767 * amp * Math.sin((2 * Math.PI * f * (b * BLOCK + i)) / FS))).buffer)
}

/** Plays a sine through one Rio input with HPF `hpf` (Hz, 0 = off); level change in dB. */
function levelDb(f: number, hpf: number): number {
  const p = new Ctor({ processorOptions: { tracks: 1, outputs: 1 } })
  const send = (m: ToWorklet) => p.port.onmessage!({ data: m })
  send({ t: 'track', index: 0, blocks: sineTrack(f), length: 4 * BLOCK })
  send({ t: 'map', tracks: [0] })
  send({ t: 'gain', factors: [1] })
  send({ t: 'hpf', freqs: [hpf] })
  send({ t: 'play' })
  let e = 0
  let n = 0
  for (let b = 0; b < 100; b++) {
    const out = [[new Float32Array(Q)]]
    p.process([], out)
    if (b > 50) for (const v of out[0][0]) (e += v * v), n++
  }
  return 10 * Math.log10(e / n / (0.5 * 0.5 * 0.5))
}

describe('Rio head amp HPF (rioWorklet.ts)', () => {
  it('off: the input as it is', () => {
    expect(levelDb(50, 0)).toBeCloseTo(0, 0)
  })
  it('80 Hz, -12 dB/oct: 50 Hz about 8.6 dB lower, 1 kHz unchanged', () => {
    expect(levelDb(50, 80)).toBeCloseTo(-8.6, 0)
    expect(levelDb(1000, 80)).toBeCloseTo(0, 0)
  })
})

describe('live mode: DAW sound (spec §6.4)', () => {
  function live(outputs: number) {
    const p = new Ctor({ processorOptions: { tracks: 0, outputs } })
    const peaks: number[][] = []
    p.port.postMessage = (m: unknown) => {
      const x = m as { t: string; peaks?: number[] }
      if (x.t === 'peak') peaks.push(x.peaks!)
    }
    const send = (m: ToWorklet) => p.port.onmessage!({ data: m })
    send({ t: 'live', on: true })
    const blocks = (frames: number, channels: number[], value: (ch: number, i: number) => number) => {
      const data = new Int16Array(channels.length * frames)
      channels.forEach((c, k) => {
        for (let i = 0; i < frames; i++) data[k * frames + i] = value(c, i)
      })
      send({ t: 'liveBlocks', frames, channels: new Uint8Array(channels), data })
    }
    const run = () => {
      const out = Array.from({ length: outputs }, () => [new Float32Array(Q)])
      p.process([], out)
      return out.map((o) => o[0])
    }
    return { send, blocks, run, peaks }
  }

  it('blocks for channel 4 reach the output mapped to track 4, with head amp gain', () => {
    const w = live(2)
    w.send({ t: 'map', tracks: [4, -1] })
    w.send({ t: 'gain', factors: [2, 1] })
    for (let i = 0; i < 20; i++) w.run() // gain glides to its target (half the way per quantum)
    w.blocks(441, [4], () => 8192)
    const [a, b] = w.run()
    expect(a[0]).toBeCloseTo((8192 / 32767) * 2, 3)
    expect(a[127]).toBeCloseTo((8192 / 32767) * 2, 3)
    expect(b.every((v) => v === 0)).toBe(true)
  })

  it('an unmapped channel is silent', () => {
    const w = live(1)
    w.send({ t: 'map', tracks: [3] })
    w.send({ t: 'gain', factors: [1] })
    w.blocks(441, [5], () => 8000)
    expect(w.run()[0].every((v) => v === 0)).toBe(true)
  })

  it('underrun gives zeros, no exception, and continues when blocks come back', () => {
    const w = live(1)
    w.send({ t: 'map', tracks: [0] })
    w.send({ t: 'gain', factors: [1] })
    for (let i = 0; i < 6; i++) w.run()
    w.blocks(200, [0], () => 16000)
    const first = w.run()[0]
    expect(first[0]).toBeGreaterThan(0.4)
    const second = w.run()[0]
    expect(second.slice(0, 72).every((v) => v > 0.4)).toBe(true)
    expect(second.slice(72).every((v) => v === 0)).toBe(true)
    expect(w.run()[0].every((v) => v === 0)).toBe(true)
    w.blocks(441, [0], () => 16000)
    expect(w.run()[0][0]).toBeGreaterThan(0.4)
  })

  it('a channel missing from a block is silent for that block', () => {
    const w = live(2)
    w.send({ t: 'map', tracks: [0, 1] })
    w.send({ t: 'gain', factors: [1, 1] })
    for (let i = 0; i < 6; i++) w.run()
    w.blocks(128, [0, 1], () => 16000)
    w.blocks(128, [0], () => 16000)
    w.run()
    const [a, b] = w.run()
    expect(a[0]).toBeGreaterThan(0.4)
    expect(b.every((v) => v === 0)).toBe(true)
  })

  it('peaks are reported for live channels', () => {
    const w = live(1)
    w.send({ t: 'map', tracks: [0] })
    w.send({ t: 'gain', factors: [1] })
    for (let i = 0; i < 6; i++) w.run()
    for (let i = 0; i < 20; i++) {
      w.blocks(128, [0], () => 16384)
      w.run()
    }
    expect(Math.max(...w.peaks.map((p) => p[0]))).toBeGreaterThan(0.45)
  })

  it('live off: file playback works as before', () => {
    const w = live(1)
    w.send({ t: 'live', on: false })
    w.send({ t: 'track', index: 0, blocks: sineTrack(1000), length: 4 * BLOCK })
    w.send({ t: 'map', tracks: [0] })
    w.send({ t: 'gain', factors: [1] })
    w.send({ t: 'play' })
    for (let i = 0; i < 6; i++) w.run()
    expect(w.run()[0].some((v) => Math.abs(v) > 0.1)).toBe(true)
  })
})

describe('live mode: fill report for the DAW worker', () => {
  it('reports the ring fill on the live port', () => {
    const p = new Ctor({ processorOptions: { tracks: 0, outputs: 1 } })
    const send = (m: ToWorklet) => p.port.onmessage!({ data: m })
    const got: { t: string; fill?: number; written?: number }[] = []
    const port = { onmessage: null as ((e: { data: ToWorklet }) => void) | null, postMessage: (m: { t: string; fill?: number; written?: number }) => got.push(m) }
    send({ t: 'livePort', port: port as unknown as MessagePort })
    port.onmessage!({ data: { t: 'live', on: true } })
    port.onmessage!({ data: { t: 'liveBlocks', frames: 1000, channels: new Uint8Array([0]), data: new Int16Array(1000) } })
    for (let i = 0; i < 4; i++) p.process([], [[new Float32Array(Q)]])
    const fills = got.filter((m) => m.t === 'liveFill')
    expect(fills.length).toBeGreaterThan(0)
    expect(fills[fills.length - 1].fill).toBe(1000 - 4 * Q)
    // all it has received since live mode began: the worker subtracts it from what it sent (in flight)
    expect(fills[fills.length - 1].written).toBe(1000)
  })

  it('counts each time the rings run dry while playing (the worker was late), once per drop-out', () => {
    const p = new Ctor({ processorOptions: { tracks: 0, outputs: 1 } })
    const send = (m: ToWorklet) => p.port.onmessage!({ data: m })
    const got: { t: string; starved?: number }[] = []
    const port = { onmessage: null as ((e: { data: ToWorklet }) => void) | null, postMessage: (m: { t: string; starved?: number }) => got.push(m) }
    send({ t: 'livePort', port: port as unknown as MessagePort })
    const run = (n: number) => { for (let i = 0; i < n; i++) p.process([], [[new Float32Array(Q)]]) }
    port.onmessage!({ data: { t: 'live', on: true } })
    run(4) // nothing yet: not a drop-out
    const block = () => port.onmessage!({ data: { t: 'liveBlocks', frames: 300, channels: new Uint8Array([0]), data: new Int16Array(300) } })
    block()
    run(6) // 300 samples last 2.3 quanta: then dry for several quanta, one drop-out
    block()
    run(6) // a second one
    const last = got.filter((m) => m.t === 'liveFill').pop()!
    expect(last.starved).toBe(2)
  })
})
