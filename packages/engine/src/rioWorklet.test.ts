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
