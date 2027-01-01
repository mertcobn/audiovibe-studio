// The DM7's signal flow end to end, through one running mixer worklet (as in the browser, one processor
// takes every change): levels in dB, unity, mute, pan, CUE, pre/post sends, bus routing, insert, meters,
// a changed route leaving nothing behind, and a feedback loop through an FX rack.
import { beforeAll, describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import type { Dm7Peaks, ToDm7Worklet } from './protocol'
import { inputMap, stateGains, stripProcs } from './params'
import { rackMessage } from './rackParams'
import { createDm7State, type Dm7State } from '../model/state'

const FS = 48000
const Q = 128
interface Proc {
  port: { onmessage: ((e: { data: ToDm7Worklet }) => void) | null; postMessage: (m: Dm7Peaks) => void }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
}
let Ctor: new (o: { processorOptions: { inputs: number } }) => Proc

beforeAll(async () => {
  const g = globalThis as Record<string, unknown>
  g.sampleRate = FS
  g.AudioWorkletProcessor = class {
    port = { onmessage: null, postMessage: () => {} }
  }
  g.registerProcessor = (_: string, c: typeof Ctor) => (Ctor = c)
  await import('./dm7Worklet')
})

/** One running DM7: feeds 0 and 1 are on rear INPUT 1 and 2 (or the ports given). */
function mixer(start: Dm7State, ports = ['dm7-1:IN1', 'dm7-1:IN2']) {
  const p = new Ctor({ processorOptions: { inputs: 2 } })
  const meters: Dm7Peaks[] = []
  p.port.postMessage = (m) => meters.push(m)
  const send = (m: ToDm7Worklet) => p.port.onmessage!({ data: m })
  let s = start
  const apply = (next: Dm7State) => {
    s = next
    send({ t: 'inputs', map: inputMap('dm7-1', ports, [], s.patch.inputs, s) })
    send({ t: 'proc', strips: stripProcs(s, FS) })
    send({ t: 'gains', gains: stateGains(s) })
    send(rackMessage(s, FS))
  }
  apply(start)
  const feeds = [new Float32Array(Q).fill(0.5), new Float32Array(Q).fill(0)]
  let outs: Float32Array[][] = []
  return {
    edit(fn: (d: Draft<Dm7State>) => void) {
      apply(produce(s, fn))
    },
    listen(rows: number[][]) {
      send({ t: 'listen', hear: 'stage', rows: rows as [number[], number[], number[], number[]] })
    },
    phones(stage: number[][] = []) {
      send({ t: 'listen', hear: 'phones', rows: [[], [], [], []], stage })
    },
    feed(k: number, v: number) {
      feeds[k].fill(v)
    },
    run(blocks = 8) {
      for (let b = 0; b < blocks; b++) {
        outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)], Array.from({ length: 16 }, () => new Float32Array(Q))]
        p.process([[feeds[0]], [feeds[1]]], outs)
      }
      return { l: outs[0][0][Q - 1], r: outs[0][1][Q - 1], outs, meters: meters[meters.length - 1] }
    },
  }
}

/** CH 1 at 0 dB to STEREO, STEREO and PHONES at 0 dB: the phones play STEREO L/R. */
const open = () => produce(createDm7State(), (d) => {
  d.channels[0].fader = 0
  d.stereo.fader = 0
  d.monitor.phones = 0
})
/** A listener row playing jack k (OMNI OUT 1-16 = 0-15). */
const jackRow = (k: number) => Array.from({ length: 18 }, (_, i) => (i === k ? 1 : 0))
const db = (v: number) => 20 * Math.log10(Math.abs(v))

describe('DM7 signal flow (one running mixer)', () => {
  it('fader dB is heard as dB: 0, −6, −20 and +10 dB; −∞ is silence', () => {
    const m = mixer(open())
    const ref = m.run().l
    for (const f of [-6, -20, 10]) {
      m.edit((d) => { d.channels[0].fader = f })
      expect(db(m.run().l) - db(ref)).toBeCloseTo(f, 1)
    }
    m.edit((d) => { d.channels[0].fader = -138 })
    expect(m.run().l).toBe(0)
  })

  it('unity: hard left, every level at 0 dB, the input comes out unchanged', () => {
    const m = mixer(produce(open(), (d) => { d.channels[0].pan = -63 }))
    const o = m.run()
    expect(o.l).toBeCloseTo(0.5, 6)
    expect(o.r).toBe(0)
  })

  it('mute is silence and unmuting brings the same level back', () => {
    const m = mixer(open())
    const ref = m.run().l
    m.edit((d) => { d.channels[0].mute = true })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.channels[0].mute = false })
    expect(m.run().l).toBeCloseTo(ref, 6)
  })

  it('pan: centre −3 dB a side, hard right only R', () => {
    const m = mixer(open())
    expect(db(m.run().l)).toBeCloseTo(db(0.5) - 3.01, 1)
    m.edit((d) => { d.channels[0].pan = 63 })
    const o = m.run()
    expect(o.l).toBe(0)
    expect(o.r).toBeCloseTo(0.5, 6)
  })

  it('CUE (PFL) takes over the phones with the cued channel, before its fader', () => {
    const m = mixer(produce(open(), (d) => { d.channels[1].fader = -138; d.patch.inputs[1] = 'OMNI 2' }))
    m.feed(1, 0.25)
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 4) // CH 2 is down: only CH 1 plays
    m.edit((d) => { d.ui.cue = 1 })
    expect(m.run().l).toBeCloseTo(0.25, 4)
    m.edit((d) => { d.ui.cue = -1 })
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
  })

  it('CUE on an output (A to D strips, OUT and DCA banks) takes over the phones, before its fader', () => {
    const m = mixer(produce(open(), (d) => {
      d.patch.inputs[1] = 'OMNI 2'
      d.channels[1].fader = -138
      d.channels[0].sends[0] = { level: 0, on: true, pre: true }
      d.mixes[0].fader = -138 // MIX 1 down: CUE is before the fader
      d.channels[1].dca[0] = true
    }))
    m.feed(1, 0.25)
    m.phones()
    const base = 0.5 * Math.SQRT1_2
    expect(m.run().l).toBeCloseTo(base, 4)
    m.edit((d) => { d.ui.cueOut = 'mix 1'; d.monitor.cues[0].outPt = 'PFL' })
    let o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4) // MIX 1 is mono: CH 1 at 0 dB, both sides
    expect(o.r).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.ui.cueOut = 'st'; d.stereo.fader = -138 })
    o = m.run()
    expect(o.l).toBeCloseTo(base, 4) // STEREO L/R before its fader
    expect(o.r).toBeCloseTo(base, 4)
    m.edit((d) => { d.ui.cueOut = 'mono'; d.channels[0].pan = -63; d.channels[0].toStereoB = true; d.mono.fader = -138 })
    o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4) // STEREO B before its fader, hard left
    expect(o.r).toBeCloseTo(0, 4)
    m.edit((d) => { d.mono.monoSum = true })
    o = m.run()
    expect(o.l).toBeCloseTo(0.25, 4) // set to MONO: (L + R) / 2 on both sides
    expect(o.r).toBeCloseTo(0.25, 4)
    m.edit((d) => { d.ui.cueOut = 'dca 1'; d.stereo.fader = 0; d.channels[0].pan = 0 })
    expect(m.run().l).toBeCloseTo(0.25, 4) // DCA 1 is CH 2 only, before its fader
    m.edit((d) => { d.ui.cueOut = 'dca 1'; d.ui.cue = 0 })
    expect(m.run().l).toBeCloseTo(0.5, 4) // a channel cue wins
    m.edit((d) => { d.ui.cueOut = ''; d.ui.cue = -1 })
    expect(m.run().l).toBeCloseTo(base, 4)
  })

  it('a listened Rio OUT jack goes to its channel of the Rio output stage (output 2), whatever the speakers play', () => {
    const m = mixer(produce(open(), (d) => {
      d.patch.outputs[0] = 'stbL'
      d.channels[0].toStereoB = true
      d.channels[0].pan = -63
    }))
    m.phones([[], [], [], jackRow(0)])
    const o = m.run()
    expect(o.outs[2][3][Q - 1]).toBeCloseTo(0.5, 4)
    expect(o.outs[2][0][Q - 1]).toBe(0)
  })

  it('STEREO B (ST mode): its own on/off per channel and MIX, the same pan; fader and ON; MONO; patched to OMNI OUT', () => {
    const m = mixer(produce(open(), (d) => {
      d.patch.outputs[0] = 'stbL'
      d.patch.outputs[1] = 'stbR'
      d.channels[0].pan = -63
    }))
    m.listen([jackRow(0), jackRow(1), [], []])
    let o = m.run()
    expect([o.l, o.r]).toEqual([0, 0]) // CH 1 is not on STEREO B (factory)
    m.edit((d) => { d.channels[0].toStereoB = true })
    o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(o.r).toBeCloseTo(0, 4)
    m.edit((d) => { d.mono.fader = -6 })
    expect(m.run().l).toBeCloseTo(0.5 * 10 ** (-6 / 20), 4)
    m.edit((d) => { d.mono.fader = 0; d.mono.monoSum = true })
    o = m.run()
    expect(o.l).toBeCloseTo(0.25, 4)
    expect(o.r).toBeCloseTo(0.25, 4)
    m.edit((d) => { d.mono.mute = true })
    expect(m.run().l).toBe(0)
    // a MIX on STEREO B
    m.edit((d) => {
      d.mono.mute = false
      d.mono.monoSum = false
      d.channels[0].toStereoB = false
      d.channels[0].sends[0] = { level: 0, on: true, pre: true }
      d.mixes[0].fader = 0
      d.mixes[0].toStereoB = true
    })
    o = m.run()
    expect(o.l).toBeCloseTo(0.5 * Math.SQRT1_2, 4) // MIX 1 centre on STEREO B
    expect(o.r).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
  })

  it('pre-fader sends keep playing with the fader down, post-fader sends follow it (heard on OMNI OUT)', () => {
    const m = mixer(produce(open(), (d) => {
      d.mixes[0].fader = 0
      d.mixes[1].fader = 0
      d.channels[0].sends[0] = { level: 0, on: true, pre: true }
      d.channels[0].sends[1] = { level: -6, on: true, pre: false }
    }))
    m.listen([jackRow(0), jackRow(1), [], []])
    let o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(db(o.r)).toBeCloseTo(db(0.5) - 6, 1)
    m.edit((d) => { d.channels[0].fader = -138 })
    o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(o.r).toBe(0)
  })

  it('bus routing: MIX → STEREO (TO ST) and MIX → MATRIX → OMNI OUT', () => {
    const m = mixer(produce(open(), (d) => {
      d.channels[0].toStereo = false
      d.channels[0].sends[4] = { level: 0, on: true, pre: false }
      d.mixes[4].fader = 0
      d.mixes[4].matrix[0] = { level: 0, on: true, pre: false }
      d.matrices[0].fader = 0
      d.patch.outputs[15] = 'mtx1'
    }))
    expect(m.run().l).toBe(0) // MIX 5 not yet to STEREO
    m.edit((d) => { d.mixes[4].toStereo = true })
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    m.listen([jackRow(15), [], [], []])
    expect(m.run().l).toBeCloseTo(0.5, 4)
  })

  it('an insert (Premium rack on CH 1) changes what the channel plays; taken out, it plays as before', () => {
    const m = mixer(open())
    const dry = m.run(40).l
    m.edit((d) => { d.rack.premium[0] = { ...d.rack.premium[0], type: 'Opt-2A', on: true, ch: 0 } })
    expect(Math.abs(m.run(400).l - dry)).toBeGreaterThan(1e-3)
    m.edit((d) => { d.rack.premium[0].ch = -1 })
    expect(m.run(40).l).toBeCloseTo(dry, 4)
  })

  it('meters: the input meter reads the input peak, STEREO its output', () => {
    const m = mixer(open())
    const o = m.run(400)
    expect(o.meters.stripIn[0]).toBeCloseTo(0.5, 4)
    expect(o.meters.stereo[0]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    expect(o.meters.stripIn[1]).toBe(0)
  })

  it('a changed route leaves nothing behind: repatching CH 1 from INPUT 1 to INPUT 2, then off', () => {
    const m = mixer(open())
    m.feed(1, 0.25)
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    m.edit((d) => { d.patch.inputs[0] = 'OMNI 2' })
    expect(m.run().l).toBeCloseTo(0.25 * Math.SQRT1_2, 4)
    m.edit((d) => { d.patch.inputs[0] = 'NONE' })
    expect(m.run(40).l).toBe(0)
    // and an output repatch: OMNI OUT 1 from MIX 1 to nothing
    m.edit((d) => { d.patch.inputs[0] = ''; d.channels[0].sends[0] = { level: 0, on: true, pre: true }; d.mixes[0].fader = 0 })
    m.listen([jackRow(0), [], [], []])
    expect(m.run().l).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.patch.outputs[0] = 'off' })
    expect(m.run().l).toBe(0)
  })

  it('a feedback loop (FX 1 returned on CH 97 and sent back into its own MIX at +10 dB) stays finite and stops when broken', () => {
    const m = mixer(produce(open(), (d) => {
      d.rack.fx[0] = { ...d.rack.fx[0], type: 'Mono Delay', on: true, src: 0, ret: 0, params: [1, 0, 100, 1, 20, 20000] }
      d.channels[0].sends[0] = { level: 0, on: true, pre: false }
      d.channels[96].fader = 10
      d.channels[96].sends[0] = { level: 10, on: true, pre: false }
      d.mixes[0].fader = 10
    }))
    for (let k = 0; k < 20; k++) {
      const o = m.run(200)
      for (const ch of [...o.outs[0], ...o.outs[1]]) expect(ch.every(Number.isFinite)).toBe(true)
      // the loop really runs (the return grows past full scale) and stays bounded
      if (k === 19) {
        expect(o.meters.stripIn[96]).toBeGreaterThan(1)
        expect(o.meters.nodes[120]).toBeLessThan(1000)
      }
    }
    m.feed(0, 0)
    m.edit((d) => { d.channels[96].sends[0].on = false })
    const o = m.run(48000 / 128 * 3)
    expect(Math.abs(o.l)).toBeLessThan(1e-3)
  })
})
