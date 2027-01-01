// The DM7 mixer worklet run in Node: AudioWorkletProcessor, registerProcessor and sampleRate stubbed.
import { activeInputs } from '../model/patch'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Dm7Peaks, ToDm7Worklet } from './protocol'
import { inputGains, inputMap, portGains, stateGains, stripProcs } from './params'
import { createDm7State, MONITOR_SOURCE_IDS, OFF_DB, type Dm7State } from '../model/state'

const FS = 44100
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

const dc = (v: number) => new Float32Array(Q).fill(v)

/** A mixer with input 0 = `port`, set to `s`; runs a few quanta of a constant input. */
function run(s: Dm7State, opts: { port?: string; hear?: 'phones' | 'stage'; rows?: number[][]; blocks?: number } = {}) {
  const p = new Ctor({ processorOptions: { inputs: 2 } })
  const meters: Dm7Peaks[] = []
  p.port.postMessage = (m) => meters.push(m)
  const send = (m: ToDm7Worklet) => p.port.onmessage!({ data: m })
  send({ t: 'inputs', map: inputMap('dm7-1', [opts.port ?? 'dm7-1:IN1'], [], activeInputs(s.patch), s), gains: inputGains('dm7-1', [opts.port ?? 'dm7-1:IN1'], [], activeInputs(s.patch), s) })
  send({ t: 'proc', strips: stripProcs(s, FS) })
  send({ t: 'gains', gains: stateGains(s) })
  if (opts.hear) send({ t: 'listen', hear: opts.hear, rows: (opts.rows ?? [[], [], [], []]) as [number[], number[], number[], number[]] })
  let outs: Float32Array[][] = []
  for (let b = 0; b < (opts.blocks ?? 4); b++) {
    outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
    p.process([[dc(0.5)], []], outs)
  }
  return { outs, meters }
}

function open(): Dm7State {
  const s = createDm7State()
  s.channels[0].fader = 0
  s.monitor.phones = 0
  return s
}

describe('DM7 mixer worklet', () => {
  it('INPUT 1 → CH 1 at 0 dB, centre, reaches the phones through STEREO at −3 dB', () => {
    const { outs } = run(open())
    expect(outs[0][0][Q - 1]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
    expect(outs[0][1][Q - 1]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
  })

  it('the phase of OMNI IN 1, the gain, phase and delay of OMNI OUT 3 are heard (I/O DEVICE)', () => {
    const s = open()
    s.io.in[0].inv = true
    expect(run(s).outs[0][0][Q - 1]).toBeCloseTo(-0.5 * Math.SQRT1_2, 4)
    s.channels[0].sends[2] = { level: 0, on: true, pre: false }
    const row = Array<number>(18).fill(0)
    row[2] = 1
    const out = (blocks = 4) => run(s, { hear: 'stage', rows: [row, [], [], []], blocks }).outs[0][0]
    Object.assign(s.io.out[2], { inv: true, gain: 20 * Math.log10(0.5) })
    expect(out()[Q - 1]).toBeCloseTo(0.25, 4)
    // 441 samples: silent in the 4th block (384-511) till sample 57, all there in the 6th
    Object.assign(s.io.out[2], { assign: true, on: true, ms: 10 })
    expect([out(4)[50], out(6)[Q - 1]]).toEqual([0, expect.closeTo(0.25, 4)])
  })

  it('a muted channel is silent; INPUT 2 does not reach CH 1', () => {
    const s = open()
    s.channels[0].mute = true
    expect(run(s).outs[0][0][Q - 1]).toBe(0)
    expect(run(open(), { port: 'dm7-1:IN2' }).outs[0][0][Q - 1]).toBe(0)
  })

  it('a post-fader MIX 3 send plays on OMNI OUT 3 when a speaker there is listened', () => {
    const s = open()
    s.channels[0].sends[2] = { level: 0, on: true, pre: false }
    const row = Array<number>(18).fill(0)
    row[2] = 1
    const { outs } = run(s, { hear: 'stage', rows: [row, [], [], []] })
    expect(outs[0][0][Q - 1]).toBeCloseTo(0.5, 4)
    expect(outs[0][1][Q - 1]).toBe(0)
  })

  it('MIX 1 → MATRIX 1 is metered on the matrix node', () => {
    const s = open()
    s.channels[0].sends[0] = { level: 0, on: true, pre: true }
    s.mixes[0].matrix[0] = { level: 0, on: true, pre: false }
    const { meters } = run(s, { blocks: 400 })
    const m = meters[meters.length - 1]
    expect(m.nodes[120 + 48 + 2]).toBeCloseTo(0.5, 3)
    expect(m.stripIn[0]).toBeCloseTo(0.5, 3)
  })

  it('the HPF removes DC', () => {
    const s = open()
    s.channels[0].hpf = { on: true, freq: 100, slope: -12 }
    const { outs } = run(s, { blocks: 2000 })
    expect(Math.abs(outs[0][0][Q - 1])).toBeLessThan(0.01)
  })

  it('port gains: engine head amp = DM7 gain for INPUT 1-32', () => {
    const s = createDm7State()
    s.channels[4].gain = 30
    const g = portGains('dm7-1', s)
    expect(g['dm7-1:IN5']).toBe(30)
    expect(Object.keys(g)).toHaveLength(32)
  })
})

describe('DM7 over Dante (Rio)', () => {
  it('a source in Rio Y1 input 1 reaches CH 33 (DANTE 1, training video #5)', () => {
    const p = new Ctor({ processorOptions: { inputs: 2 } })
    const send = (m: ToDm7Worklet) => p.port.onmessage!({ data: m })
    const s = open()
    s.channels[0].fader = OFF_DB
    s.channels[32].fader = 0
    send({ t: 'inputs', map: inputMap('dm7-1', ['Y1.1'], [1]) })
    send({ t: 'proc', strips: stripProcs(s, FS) })
    send({ t: 'gains', gains: stateGains(s) })
    let outs: Float32Array[][] = []
    for (let b = 0; b < 4; b++) {
      outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
      p.process([[dc(0.5)], []], outs)
    }
    expect(outs[0][0][Q - 1]).toBeCloseTo(0.5 * Math.SQRT1_2, 4)
  })

  it('the DM7 sets the Rio head amps: CH 37 gain → Y1.5, CH 5 gain → INPUT 5', () => {
    const s = createDm7State()
    s.channels[36].gain = 30
    s.channels[4].gain = 12
    const g = portGains('dm7-1', s, [1])
    expect(g['Y1.5']).toBe(30)
    expect(g['dm7-1:IN5']).toBe(12)
  })

  it('a hand patch moves the channel: CH 33 = OMNI 3 takes INPUT 3 and sets its head amp', () => {
    const s = createDm7State()
    s.patch.inputs[32] = 'OMNI 3'
    s.patch.inputs[2] = 'NONE'
    s.channels[32].gain = 20
    expect(inputMap('dm7-1', ['Y1.1', 'dm7-1:IN3'], [1], s.patch.inputs)[32]).toEqual([1])
    const g = portGains('dm7-1', s, [1])
    expect(g['dm7-1:IN3']).toBe(20)
    expect(g['Y1.1']).toBeUndefined()
  })
})

describe('DM7 Input A / B and the MONITOR and CUE outputs (training video #12)', () => {
  const stageJack0 = (s: Dm7State) => {
    const rows = [[1, ...Array(17).fill(0)], [], [], []]
    return run(s, { hear: 'stage', rows, blocks: 6 }).outs[0][0][Q - 1]
  }
  it('Input Select B plays Input B: a blank B is silent, B = OMNI 1 plays INPUT 1', () => {
    const s = open()
    s.patch.useB[0] = true
    expect(run(s).outs[0][0][Q - 1]).toBe(0)
    s.patch.inputsB[0] = 'OMNI 1'
    expect(run(s).outs[0][0][Q - 1]).toBeCloseTo(0.5 * Math.SQRT1_2, 3) // through STEREO, centre −3 dB
    s.patch.useB[0] = false
    s.patch.inputs[0] = 'OMNI 2'
    expect(run(s).outs[0][0][Q - 1]).toBe(0)
  })
  it('an OMNI OUT patched to MONITOR A L plays MONITOR A at its level, nothing with Output off', () => {
    const s = open()
    s.monitor.level = 0
    s.patch.outputs[0] = 'monAL'
    expect(stageJack0(s)).toBeCloseTo(0.5 * Math.SQRT1_2, 3) // STEREO A L at 0 dB monitor level
    s.monitor.out = false
    expect(stageJack0(s)).toBe(0)
  })
  it('an OMNI OUT patched to MONITOR B L plays MONITOR B (its own DEFINE)', () => {
    const s = open()
    s.monitor.levelB = 0
    s.patch.outputs[0] = 'monBL'
    expect(stageJack0(s)).toBeCloseTo(0.5 * Math.SQRT1_2, 3) // DEFINE 1: STEREO A
    s.monitor.srcB = 2 // DEFINE 3: empty
    expect(stageJack0(s)).toBe(0)
  })
  it('an OMNI OUT patched to CUE A L plays the cued channel, nothing when nothing is cued', () => {
    const s = open()
    s.channels[0].fader = -138
    s.patch.outputs[0] = 'cueL'
    expect(stageJack0(s)).toBe(0)
    s.ui.cue = 0
    expect(stageJack0(s)).toBeCloseTo(0.5, 3)
  })
})

describe('DM7 jacks the stage hears', () => {
  it('Rio Y1 OUTPUT 3 is the DANTE OUT 3 jack column, not OMNI OUT 3', async () => {
    const { listenJacks } = await import('./params')
    const j = listenJacks([1])
    expect(j['Y1.OUT3'].indexOf(1)).toBe(18 + 2)
    expect(j.OUT3.indexOf(1)).toBe(2)
    expect(j['Y2.OUT3']).toBeUndefined()
  })
})

describe('DM7 MONITOR: CUE, source, oscillator', () => {
  it('a cued channel plays in the phones (PFL), even with its fader down', () => {
    const s = open()
    s.channels[0].fader = -138
    s.ui.cue = 0
    const { outs } = run(s)
    expect(outs[0][0][Q - 1]).toBeCloseTo(0.5, 3)
  })
  it('monitor source MIX 2 puts MIX 2 in the phones instead of STEREO', () => {
    const s = open()
    s.channels[0].toStereo = false
    s.channels[0].sends[1] = { level: 0, on: true, pre: false }
    // DEFINE 2 = MIX 2, played by MONITOR A; DEFINE 1 (factory: STEREO A L/R) has nothing from MIX 2
    s.monitor.defines[1][MONITOR_SOURCE_IDS.indexOf('mix2')] = true
    s.monitor.srcA = 1
    expect(run(s).outs[0][0][Q - 1]).toBeCloseTo(0.5, 3)
    s.monitor.srcA = 0
    expect(run(s).outs[0][0][Q - 1]).toBe(0)
  })
  it('the phones hear the selected MONITOR (A or B), each with its own DEFINE', () => {
    const s = open()
    s.channels[0].toStereo = false
    s.channels[0].sends[1] = { level: 0, on: true, pre: false }
    s.monitor.defines[1][MONITOR_SOURCE_IDS.indexOf('mix2')] = true
    s.monitor.srcB = 1
    expect(run(s).outs[0][0][Q - 1]).toBe(0)
    s.monitor.sel = 'B'
    expect(run(s).outs[0][0][Q - 1]).toBeCloseTo(0.5, 3)
  })
  it('the CUE A and MONITOR meters and the STEREO A loudness are reported', () => {
    const s = open()
    s.ui.cue = 0
    const last = run(s, { blocks: 400 }).meters.at(-1)!
    expect(last.cue[0]).toBeGreaterThan(0)
    expect(last.mon[0]).toBeGreaterThan(0)
    expect(last.loud).toHaveLength(2)
    s.ui.cue = -1
    expect(run(s, { blocks: 400 }).meters.at(-1)!.cue[0]).toBe(0)
  })
  it('the oscillator plays into STEREO with no input', () => {
    const s = open()
    s.channels[0].mute = true
    s.monitor.osc = { ...s.monitor.osc, on: true, level: 0, st: true }
    const { outs } = run(s, { blocks: 8 })
    expect(Math.max(...outs[0][0].map(Math.abs))).toBeGreaterThan(0.5)
  })
})

describe('DM7 TALKBACK (RM p.243)', () => {
  it('talkback on plays the TALKBACK jack test voice into STEREO at its level; off is silent', () => {
    const s = open()
    s.channels[0].mute = true
    s.monitor.talkback = { ...s.monitor.talkback, st: true, level: 0 }
    expect(Math.max(...run(s, { blocks: 40 }).outs[0][0].map(Math.abs))).toBe(0)
    s.ui.talkback = true
    let pk = 0
    const p = run(s, { blocks: 40 })
    pk = Math.max(...p.outs[0][0].map(Math.abs))
    expect(pk).toBeGreaterThan(0.01)
  })
  it('talkback from INPUT 1 sends that jack to the assigned MIX', () => {
    const s = open()
    s.channels[0].mute = true
    s.ui.talkback = true
    s.monitor.talkback = { ...s.monitor.talkback, src: 1, level: 0, st: false, mixes: s.monitor.talkback.mixes.map((_, k) => k === 0) }
    s.mixes[0].fader = 0
    s.mixes[0].toStereo = true
    const { outs } = run(s)
    expect(Math.abs(outs[0][0][Q - 1])).toBeGreaterThan(0.1)
  })
})

describe('DM7 RACK', () => {
  const runRack = async (s: Dm7State, blocks: number, input: number | Float32Array = 0.5) => {
    const { rackMessage } = await import('./rackParams')
    const p = new Ctor({ processorOptions: { inputs: 2 } })
    const send = (m: ToDm7Worklet) => p.port.onmessage!({ data: m })
    send({ t: 'inputs', map: inputMap('dm7-1', ['dm7-1:IN1'], [], activeInputs(s.patch)) })
    send({ t: 'proc', strips: stripProcs(s, FS) })
    send({ t: 'gains', gains: stateGains(s) })
    send(rackMessage(s, FS))
    let peakL = 0
    for (let b = 0; b < blocks; b++) {
      const outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
      p.process([[typeof input === 'number' ? dc(input) : input], []], outs)
      if (b >= blocks / 2) peakL = Math.max(peakL, ...outs[0][0].map(Math.abs))
    }
    return peakL
  }
  it('an FX rack fed from MIX 1 returns through the input channel patched to it (factory CH 97/98)', async () => {
    const s = open()
    s.channels[0].toStereo = false
    s.channels[0].sends[0] = { level: 0, on: true, pre: false }
    s.mixes[0].fader = 0
    s.channels[96].fader = 0
    s.channels[97].fader = 0
    s.rack.fx[0] = { type: 'Stereo Delay', on: true, src: -1, ret: 0, tempo: 0, params: [1, 1, 0, 1, 20, 20000] }
    expect(await runRack(s, 8)).toBe(0)
    s.rack.fx[0].src = 0
    expect(await runRack(s, 8)).toBeGreaterThan(0.1)
    s.channels[96].mute = true
    s.channels[97].mute = true
    expect(await runRack(s, 8)).toBe(0)
    s.channels[96].mute = false
    s.patch.inputs[96] = 'NONE'
    s.patch.inputs[97] = 'NONE'
    expect(await runRack(s, 8)).toBe(0)
  })
  it('an EQ rack set to PEQ on STEREO cuts its band', async () => {
    const s = open()
    s.channels[0].mute = true
    s.monitor.osc = { ...s.monitor.osc, on: true, level: 0, st: true, freq: 1000 }
    const flat = await runRack(s, 60)
    s.rack.geq[0].node = 48
    s.rack.geq[0].kind = 'PEQ'
    s.rack.geq[0].peq[4] = { freq: 1000, gain: -18, q: 2 }
    expect(await runRack(s, 60)).toBeLessThan(flat * 0.3)
  })
  it('a DaNSe rack inserted on CH 1 pulls a quiet input down', async () => {
    const { setPremiumType } = await import('../model/rack')
    const { produce } = await import('immer')
    const s = open()
    const plain = await runRack(s, 200, 0.001)
    const s2 = produce(s, (d) => { setPremiumType(d, 0, 'DaNSe'); d.rack.premium[0].ch = 0; d.rack.premium[0].params = JSON.stringify({ ...JSON.parse(d.rack.premium[0].params), THRESHOLD: -20, LINK: 1, GAIN1: -24, TIGHTNESS: 50 }) })
    expect(await runRack(s2, 200, 0.001)).toBeLessThan(plain * 0.3)
  })
  it('Dynamic EQ4 on CH 2: Key In takes CH 1 or a MIX, and KEY IN CUE is heard until a [CUE] key', async () => {
    const { setPremiumType } = await import('../model/rack')
    const tone = Float32Array.from({ length: Q }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 3 * i) / Q)) // 1125 Hz
    const at = (keySrc: number, more: Record<string, string | number> = {}, fn: (s: Dm7State) => void = () => {}) => {
      const s = open()
      s.patch.inputs[1] = 'OMNI 1'
      s.channels[0].toStereo = false
      s.channels[0].sends[0] = { level: 0, on: true, pre: false }
      s.mixes[0].fader = 0
      s.channels[1].fader = 0
      setPremiumType(s, 0, 'Dynamic EQ4')
      const u = JSON.parse(s.rack.premium[0].params) as Record<string, string | number>
      const names = Object.keys(u)
      for (const n of names) {
        if (n.endsWith('KEY IN')) u[n] = 'EXT'
        if (n.endsWith('FREQUENCY')) u[n] = 1125
        if (n.endsWith('THRESHOLD')) u[n] = -50
      }
      Object.assign(u, Object.fromEntries(Object.entries(more).map(([k, v]) => [names.find((n) => n.endsWith(k))!, v])))
      Object.assign(s.rack.premium[0], { ch: 1, keySrc, params: JSON.stringify(u) })
      fn(s)
      return runRack(s, 200, tone)
    }
    const idle = await at(-1)
    expect(idle).toBeGreaterThan(0.2)
    expect(await at(0)).toBeLessThan(idle * 0.7)
    expect(await at(120)).toBeLessThan(idle * 0.7)
    expect(await at(121)).toBeCloseTo(idle, 3) // nothing goes to MIX 2
    const off = (s: Dm7State) => { s.channels[1].mute = true }
    expect(await at(0, {}, off)).toBe(0)
    expect(await at(0, { 'KEY IN CUE': 'ON' }, off)).toBeGreaterThan(0.1)
    // CH 3 cued: silent
    expect(await at(0, { 'KEY IN CUE': 'ON' }, (s) => { off(s); s.ui.cue = 2 })).toBe(0)
  })
  it('a GEQ on STEREO cuts its band', async () => {
    const s = open()
    s.channels[0].mute = true
    s.monitor.osc = { ...s.monitor.osc, on: true, level: 0, st: true, freq: 1000 }
    const flat = await runRack(s, 60)
    s.rack.geq[0].node = 48
    s.rack.geq[0].bands[17] = -15
    const cut = await runRack(s, 60)
    expect(cut).toBeLessThan(flat * 0.5)
  })
  it('a Premium rack inserted on CH 1 changes its sound', async () => {
    const { setPremiumType } = await import('../model/rack')
    const { produce } = await import('immer')
    const s = open()
    s.channels[0].fader = 0
    const plain = await runRack(s, 40, 0.9)
    const s2 = produce(s, (d) => { setPremiumType(d, 0, 'U76'); d.rack.premium[0].ch = 0 })
    expect(await runRack(s2, 40, 0.9)).not.toBeCloseTo(plain, 3)
  })

  it("RTA: the selected channel's spectrum comes with the meters; RTA off or another channel selected sends none of it", () => {
    const s = open()
    const { meters } = run(s, { blocks: 400 })
    const last = meters[meters.length - 1]
    // a DC input sits in no band: every band is far below the input, none above the floor by much
    expect(last.rta.length).toBe(31)
    expect(Math.max(...last.rta)).toBeLessThan(-30)
    const off = open()
    off.ui.rta = false
    expect(run(off, { blocks: 400 }).meters.at(-1)!.rta).toEqual([])
    const other = open()
    other.ui.selected = 5
    expect(Math.max(...run(other, { blocks: 400 }).meters.at(-1)!.rta)).toBe(-120)
  })

})

describe('DM7 CUE B and talkback outputs (RM CUE Settings, TALKBACK Talkback Output)', () => {
  it('the cued channel feeds CUE A, CUE B or both; talkback reaches the jacks picked in Talkback Output', async () => {
    const { stateGains } = await import('./params')
    const { createDm7State } = await import('../model/state')
    const s = createDm7State()
    s.ui.cue = 4
    s.monitor.cueDest[4] = 'B'
    s.monitor.talkback.outs[2] = true
    const g = stateGains(s)
    expect([g.mon.cueA.src, g.mon.cueB.src]).toEqual([[], [4, 1, 1]].map((l) => l.map((v) => expect.closeTo(v, 6))))
    expect(g.tb.jacks[2]).toBe(1)
    expect(g.tb.jacks[3]).toBe(0)
    s.monitor.cueDest[4] = 'AB'
    expect([stateGains(s).mon.cueA.src[0], stateGains(s).mon.cueB.src[0]]).toEqual([4, 4])
  })
})
