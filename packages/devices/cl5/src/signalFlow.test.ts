// The CL5's signal flow end to end: the console model as the panel builds it (ui/audioBridge.ts
// mixArgs), sent to one running mixing worklet the way audio/engine.ts postMix does, driven block by
// block. Levels in dB, unity, [ON], pan, CUE, pre/post sends, bus routing, insert, meters, a changed
// route leaving nothing behind, and a feedback loop through an effect return.
import { beforeAll, describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import type { FromMixWorklet, MixOptions, SparseRow, ToMixWorklet } from './audio/mixWorklet'
import { newSent, processingMessages, type MixArgs } from './audio/engine'
import { mixArgs } from './ui/audioBridge'
import { setDeviceOutput } from './model/dante'
import { createInitialConsole, type ConsoleState } from './model/console'
import { createFrontPanel } from './model/frontPanel'
import { dbToStep, UNITY_STEP } from './model/fader'
import { CONSOLE_SOURCES, FX_WET_SOURCES, NODE_IDS, BUS_IDS, RACK_OUT_SOURCES } from './model/consoleSources'
import type { Listener } from '@audiovibe/engine'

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
  await import('./audio/mixWorklet')
})

/** postMix of audio/engine.ts with one feed per input column (feed k plays into basis[k]). */
function post(send: (m: ToMixWorklet) => void, m: MixArgs, sent: ReturnType<typeof newSent>) {
  const byRow = (row: number[] | null): SparseRow => {
    const out: SparseRow = []
    if (row) for (let c = 0; c < row.length; c++) if (row[c] !== 0) out.push(c, row[c])
    return out
  }
  send({ t: 'nodes', rows: m.graph.rows.map(byRow), order: m.graph.order })
  for (const msg of processingMessages(m.graph, sent)) send(msg)
  if (m.dante) send({ t: 'dante', inputs: m.basis.flatMap((b, k) => (b.startsWith('OMNI') ? [] : [k])), ms: m.dante.latency, bit: m.dante.bit, down: m.dante.down, late: m.dante.late })
  send({ t: 'stages', stages: m.stages })
  const { rioOut, omniOut, cue, monitor, speakers, subs, rack } = m.taps
  const rows = [...rioOut, ...omniOut, ...cue, ...monitor, ...speakers, ...subs]
  const k = rows.length
  rows.push(...rack)
  send({ t: 'taps', taps: rows.map(byRow), play: [k - 4, k - 3, k - 2, k - 1] })
  send({ t: 'delays', nodes: m.graph.delays ?? [], taps: [...(m.taps.rioDelays ?? []), ...(m.taps.omniDelays ?? [])] })
  send({ t: 'reverbs', reverbs: m.reverbs.map((r) => (r ? { settings: r.settings, row: byRow(r.row), ...(r.rowR ? { rowR: byRow(r.rowR) } : {}) } : null)) })
  send({ t: 'racks', settings: [], rows: m.rackRows.map(([l, r]) => [byRow(l), byRow(r)]) })
}

/** One running CL5; `level(port)` sets the constant a feed plays into that input (e.g. 'Y1.1'). */
function mixer(start: ConsoleState) {
  let c = start
  let hear: 'phones' | 'stage' = 'phones'
  let listeners: Listener[] = []
  const first = mixArgs(c, createFrontPanel(), hear, listeners)
  const basis = first.basis
  const p = new Ctor({ processorOptions: { inputs: basis.length + CONSOLE_SOURCES.length, reverbs: FX_WET_SOURCES.length / 2, racks: RACK_OUT_SOURCES.length / 2, nodes: NODE_IDS.length, buses: BUS_IDS.length } })
  const got: FromMixWorklet[] = []
  p.port.postMessage = (m) => got.push(m)
  const send = (m: ToMixWorklet) => p.port.onmessage!({ data: m })
  const sent = newSent()
  const apply = () => post(send, mixArgs(c, createFrontPanel(), hear, listeners), sent)
  apply()
  const feeds = basis.map(() => new Float32Array(Q))
  let outs: Float32Array[][] = []
  return {
    basis,
    edit(fn: (d: Draft<ConsoleState>) => void) {
      c = produce(c, fn)
      apply()
    },
    /** Listen to the stage: computer L plays the jacks in `l`, R those in `r` (e.g. 'OMNIOUT1'). */
    listen(l: string | null, r: string | null) {
      hear = 'stage'
      listeners = [{ place: 'L', sub: false, inputs: [l, null] }, { place: 'R', sub: false, inputs: [r, null] }]
      apply()
    },
    level(port: string, v: number) {
      const k = basis.indexOf(port)
      if (k < 0) throw new Error(`no input ${port} in ${basis.join(',')}`)
      feeds[k].fill(v)
    },
    run(blocks = 60) {
      for (let b = 0; b < blocks; b++) {
        outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
        p.process([...feeds.map((f) => [f]), ...CONSOLE_SOURCES.map(() => [])], outs)
      }
      const peak = got.filter((m) => m.t === 'peak').at(-1) as Extract<FromMixWorklet, { t: 'peak' }> | undefined
      return { l: outs[0][0][Q - 1], r: outs[0][1][Q - 1], outs, peak }
    },
  }
}

/** Factory console with CH1 (on DANTE 1 = Y1.1) and STEREO at 0 dB. */
const open = () => produce(createInitialConsole(), (d) => {
  d.channels.CH1.fader = UNITY_STEP
  d.channels.STL.fader = UNITY_STEP
  d.channels.STR.fader = UNITY_STEP
})
const db = (v: number) => 20 * Math.log10(Math.abs(v))

describe('CL5 signal flow (one running mixer)', () => {
  it('fader dB is heard as dB: 0, −6, −20 and +10 dB; −∞ is silence', () => {
    const m = mixer(open())
    m.level('Y1.1', 0.5)
    const ref = m.run().l
    for (const f of [-6, -20, 10]) {
      m.edit((d) => { d.channels.CH1.fader = dbToStep(f) })
      expect(db(m.run().l) - db(ref)).toBeCloseTo(f, 1)
    }
    m.edit((d) => { d.channels.CH1.fader = 0 })
    expect(m.run(200).l).toBe(0)
  })

  it('unity: a PRE send at 0 dB into MIX 1 at 0 dB comes out of OMNI OUT 1 unchanged', () => {
    const m = mixer(produce(open(), (d) => {
      d.channels.CH1.sends[0] = { ...d.channels.CH1.sends[0], on: true, level: UNITY_STEP, pre: true }
      d.channels.MIX1.fader = UNITY_STEP
    }))
    m.level('Y1.1', 0.5)
    m.listen('OMNIOUT1', null)
    expect(m.run().l).toBeCloseTo(0.5, 5)
  })

  // OM p16, p21: DIGITAL OUT carries STEREO L and R from the factory; one AES/EBU cable has both channels.
  it('DIGITAL OUT and a Rio AES/EBU OUT carry both their channels on one cable: a speaker plays L+R', () => {
    const m = mixer(produce(open(), (d) => {
      d.patch.output.DANTE9 = 'STL'
      d.patch.output.DANTE10 = 'STR'
      setDeviceOutput(d.dante, 1, 17, 9)
      setDeviceOutput(d.dante, 1, 18, 10)
    }))
    m.level('Y1.1', 0.5)
    m.listen('OMNIOUT7', 'DIGOUT')
    const a = m.run(200)
    expect(a.r).toBeCloseTo(a.l, 4)
    m.edit((d) => { d.channels.CH1.pan = 63 }) // only R
    m.listen('OMNIOUT8', 'DIGOUT')
    const b = m.run(200)
    expect(b.r).toBeCloseTo(b.l / 2, 4)
    m.listen('OMNIOUT8', 'Y1.OUT17')
    expect(m.run(200).r).toBeCloseTo(b.l / 2, 4)
    m.edit((d) => { d.patch.outPort.DANTE10 = { ...(d.patch.outPort.DANTE10 ?? { gain: 0, phase: false }), phase: true } as never })
    expect(m.run(200).r).toBeCloseTo(-b.l / 2, 4)
  })

  it('[ON] off is silence and on again brings the same level back', () => {
    const m = mixer(open())
    m.level('Y1.1', 0.5)
    const ref = m.run().l
    m.edit((d) => { d.channels.CH1.on = false })
    expect(m.run(200).l).toBe(0)
    m.edit((d) => { d.channels.CH1.on = true })
    expect(m.run(200).l).toBeCloseTo(ref, 5)
  })

  it('pan: centre −3 dB a side, hard right only R (heard on OMNI OUT 7/8 = STEREO L/R)', () => {
    const m = mixer(open())
    m.level('Y1.1', 0.5)
    m.listen('OMNIOUT7', 'OMNIOUT8')
    const centre = m.run()
    expect(db(centre.l)).toBeCloseTo(db(centre.r), 3)
    m.edit((d) => { d.channels.CH1.pan = 63 })
    const right = m.run(200)
    expect(right.l).toBe(0)
    expect(db(right.r) - db(centre.r)).toBeCloseTo(3.01, 1)
  })

  it('CUE (PFL) takes over the phones with the cued channel, whatever its fader', () => {
    const m = mixer(open())
    m.level('Y1.1', 0.5)
    m.level('Y1.2', 0.25)
    const all = m.run().l
    m.edit((d) => { d.channels.CH2.cue = true })
    const cued = m.run(200).l
    expect(Math.abs(cued)).toBeGreaterThan(0.01)
    // only CH 2 now (its fader is at −∞): halving its input halves the phones
    m.level('Y1.2', 0.125)
    expect(m.run(200).l).toBeCloseTo(cued / 2, 4)
    m.level('Y1.2', 0.25)
    m.edit((d) => { d.channels.CH2.cue = false })
    expect(m.run(200).l).toBeCloseTo(all, 4)
  })

  it('pre-fader sends keep playing with the fader down, post-fader sends follow it (OMNI OUT 1/2)', () => {
    const m = mixer(produce(open(), (d) => {
      d.channels.CH1.sends[0] = { ...d.channels.CH1.sends[0], on: true, level: UNITY_STEP, pre: true }
      d.channels.CH1.sends[1] = { ...d.channels.CH1.sends[1], on: true, level: dbToStep(-6), pre: false }
      d.channels.MIX1.fader = UNITY_STEP
      d.channels.MIX2.fader = UNITY_STEP
    }))
    m.level('Y1.1', 0.5)
    m.listen('OMNIOUT1', 'OMNIOUT2')
    let o = m.run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(db(o.r)).toBeCloseTo(db(0.5) - 6, 1)
    m.edit((d) => { d.channels.CH1.fader = 0 })
    o = m.run(200)
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(o.r).toBe(0)
  })

  it('bus routing: MIX → STEREO (TO ST) and MIX → MATRIX → OMNI OUT', () => {
    const m = mixer(produce(open(), (d) => {
      d.channels.CH1.toStereo = false
      d.channels.CH1.sends[4] = { ...d.channels.CH1.sends[4], on: true, level: UNITY_STEP, pre: false }
      d.channels.MIX5.fader = UNITY_STEP
      d.channels.MIX5.sends[0] = { ...d.channels.MIX5.sends[0], on: true, level: UNITY_STEP }
      d.channels.MTRX1.fader = UNITY_STEP
      d.patch.output.OMNIOUT6 = 'MTRX1'
    }))
    m.level('Y1.1', 0.5)
    m.listen('OMNIOUT7', 'OMNIOUT6')
    let o = m.run()
    expect(o.l).toBe(0) // MIX 5 not yet to STEREO
    expect(o.r).toBeCloseTo(0.5, 4) // MIX 5 → MATRIX 1 → OMNI OUT 6
    m.edit((d) => { d.channels.MIX5.toStereo = true })
    o = m.run(200)
    expect(Math.abs(o.l)).toBeGreaterThan(0.1)
  })

  it('an insert (returned from OMNI IN 1) replaces what the channel plays; off, it plays as before', () => {
    const m = mixer(open())
    m.level('Y1.1', 0.5)
    m.level('OMNI1', 0.125)
    const dry = m.run().l
    m.edit((d) => { d.channels.CH1.insertOn = true; d.channels.CH1.insertIn[0] = 'OMNI1' })
    expect(m.run(200).l).toBeCloseTo(dry / 4, 4)
    m.edit((d) => { d.channels.CH1.insertOn = false })
    expect(m.run(200).l).toBeCloseTo(dry, 4)
  })

  it('an insert returned from DANTE 40 plays the Rio input patched there; its out reaches the Rio jack through DANTE', () => {
    const m = mixer(produce(open(), (d) => {
      d.dante.inputPatch[39] = { device: 1, ch: 7 }
      d.patch.output.DANTE50 = 'INS1:CH1'
      d.dante.outputPatch[1][0] = 50
    }))
    m.level('Y1.1', 0.5)
    m.level('Y1.7', 0.125)
    const dry = m.run().l
    m.edit((d) => { d.channels.CH1.insertOn = true; d.channels.CH1.insertIn[0] = 'DANTE40' })
    expect(m.run(200).l).toBeCloseTo(dry / 4, 4)
    m.listen('Y1.OUT1', null)
    expect(m.run(200).l).toBeCloseTo(0.5, 4)
  })

  it('meters: a tap meter reads the level it plays', () => {
    const m = mixer(produce(open(), (d) => {
      d.channels.CH1.sends[0] = { ...d.channels.CH1.sends[0], on: true, level: UNITY_STEP, pre: true }
      d.channels.MIX1.fader = UNITY_STEP
    }))
    m.level('Y1.1', 0.5)
    const o = m.run(200)
    expect(Math.max(...o.peak!.taps)).toBeCloseTo(0.5, 3)
  })

  it('a changed route leaves nothing behind: CH 1 from DANTE 1 to DANTE 2, then unpatched; OMNI OUT 1 to NO ASSIGN', () => {
    const m = mixer(open())
    m.level('Y1.1', 0.5)
    m.level('Y1.2', 0.25)
    const one = m.run().l
    m.edit((d) => { d.patch.input.CH1 = 'DANTE2' })
    expect(m.run(200).l).toBeCloseTo(one / 2, 4)
    m.edit((d) => { d.patch.input.CH1 = null })
    expect(m.run(200).l).toBe(0)
    m.edit((d) => {
      d.patch.input.CH1 = 'DANTE1'
      d.channels.CH1.sends[0] = { ...d.channels.CH1.sends[0], on: true, level: UNITY_STEP, pre: true }
      d.channels.MIX1.fader = UNITY_STEP
    })
    m.listen('OMNIOUT1', null)
    expect(m.run(200).l).toBeCloseTo(0.5, 4)
    m.edit((d) => { d.patch.output.OMNIOUT1 = null })
    expect(m.run(200).l).toBe(0)
  })

  it('a feedback loop (FX 8 on MIX 24, returned on ST IN 8 and sent back to MIX 24 at +10 dB) stays finite and stops when broken', () => {
    const m = mixer(produce(open(), (d) => {
      d.channels.CH1.sends[23] = { ...d.channels.CH1.sends[23], on: true, level: UNITY_STEP, pre: false }
      d.channels.MIX24.fader = dbToStep(10)
      for (const id of ['STIN8L', 'STIN8R']) {
        d.channels[id].fader = dbToStep(10)
        d.channels[id].sends[23] = { ...d.channels[id].sends[23], on: true, level: dbToStep(10), pre: false }
      }
    }))
    m.level('Y1.1', 0.5)
    let o = m.run()
    for (let k = 0; k < 20; k++) {
      o = m.run(200)
      for (const ch of [...o.outs[0], ...o.outs[1]]) expect(ch.every(Number.isFinite)).toBe(true)
    }
    m.level('Y1.1', 0)
    m.edit((d) => { for (const id of ['STIN8L', 'STIN8R']) d.channels[id].sends[23].on = false })
    // the delay's own repeats die away too (a few seconds)
    expect(Math.abs(m.run(44100 / 128 * 12).l)).toBeLessThan(1e-3)
  })
})
