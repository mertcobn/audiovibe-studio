// What the 26 Dec 2026 gap list added to the mixer: the recorder's tape, MIX CUE and SOLO, the channel's LPF, shelves, bypass,
// EQ ATT, delay, matrix sends, direct outs and insert chain, the oscillator's modes, TALKBACK's gain, HPF and dimmer, COMM.
import { beforeAll, describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import type { Dm7Peaks, Dm7Piece, ToDm7Worklet } from './protocol'
import { inputMap, portGains, stateGains, stripProcs } from './params'
import { rackMessage } from './rackParams'
import { createDm7State, type Dm7State } from '../model/state'
import { activeInputs } from '../model/patch'
import { toggleCueChannel, toggleCueOut } from '../model/cue'
import { setPremiumType } from '../model/rack'
import { setRoute } from '../model/sendPoint'
import { toggleTalkGc } from '../model/monitor'

const FS = 48000
const Q = 128
interface Proc {
  port: { onmessage: ((e: { data: ToDm7Worklet }) => void) | null; postMessage: (m: Dm7Peaks | Dm7Piece) => void }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
}
let Ctor: new (o: { processorOptions: { inputs: number } }) => Proc
beforeAll(async () => {
  const g = globalThis as Record<string, unknown>
  g.sampleRate = FS
  g.AudioWorkletProcessor = class { port = { onmessage: null, postMessage: () => {} } }
  g.registerProcessor = (_: string, c: typeof Ctor) => (Ctor = c)
  await import('./dm7Worklet')
})

/** INPUT 1 (0.5) and INPUT 2 (0.25) as a level or a sine of `hz`. */
function mixer(fn: (d: Draft<Dm7State>) => void = () => {}, hz = 0) {
  const p = new Ctor({ processorOptions: { inputs: 2 } })
  const pieces: Dm7Piece[] = []
  let meters: Dm7Peaks | undefined
  p.port.postMessage = (m) => { if (m.t === 'piece') pieces.push(m); else meters = m }
  const send = (m: ToDm7Worklet) => p.port.onmessage!({ data: m })
  let s = createDm7State()
  const apply = (next: Dm7State) => {
    s = next
    send({ t: 'inputs', map: inputMap('dm7-1', ['dm7-1:IN1', 'dm7-1:IN2'], [], activeInputs(s.patch), s) })
    send({ t: 'proc', strips: stripProcs(s, FS) })
    send({ t: 'gains', gains: stateGains(s) })
    send(rackMessage(s, FS))
  }
  apply(produce(s, (d) => {
    d.channels[0].fader = 0; d.channels[0].pan = -63
    d.channels[1].fader = 0; d.channels[1].pan = 63
    d.stereo.fader = 0; d.monitor.phones = 0
    fn(d)
  }))
  let t = 0
  return {
    pieces, send, state: () => s, meters: () => meters!,
    edit: (f: (d: Draft<Dm7State>) => void) => apply(produce(s, f)),
    /** Peaks of the phones L/R over the last 16 of `blocks` quanta, and one jack's. */
    run(blocks = 40) {
      const pk = [0, 0]
      for (let b = 0; b < blocks; b++) {
        const x = Float32Array.from({ length: Q }, (_, i) => 0.5 * (hz ? Math.sin((2 * Math.PI * hz * (t + i)) / FS) : 1))
        t += Q
        const outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)]]
        p.process([[x], [x.map((v) => v / 2)]], outs)
        if (b >= blocks - 16) outs[0].forEach((o, k) => { for (const v of o) pk[k] = Math.max(pk[k], Math.abs(v)) })
      }
      return { l: pk[0], r: pk[1] }
    },
  }
}
const db = (a: number, b: number) => 20 * Math.log10(a / b)

describe('RECORDER', () => {
  it('records its Recorder Input (STEREO A) with its Gain', () => {
    const m = mixer((d) => { d.recorder.inGain = -6 })
    m.run(4)
    m.send({ t: 'tape', record: true })
    m.run(8)
    m.send({ t: 'tape', record: false })
    expect(m.pieces.at(-1)!.end).toBe(true)
    const l = m.pieces.find((x) => x.l.length)!.l
    expect(db(l[600], 0.5)).toBeCloseTo(-6, 1)
  })
  it('a song plays on the Playback Out channels in place of their input, and says when it ended', () => {
    const m = mixer((d) => { d.recorder.outs = [0, -1] })
    m.send({ t: 'tape', song: [new Float32Array(Q * 100).fill(0.1), new Float32Array(Q * 100)], play: true })
    expect(m.run(20).l).toBeCloseTo(0.1, 3)
    m.run(100)
    expect(m.meters().tape.pos).toBe(Q * 100)
    expect(m.run(8).l).toBeCloseTo(0.5, 3)
  })
  it('its CUE plays the recorder input or the playback on CUE A, not both', () => {
    const m = mixer((d) => { d.channels[0].fader = -138; d.recorder.inputs = ['stR', 'stR']; toggleCueOut(d, 'rec in') })
    expect(m.run().l).toBeCloseTo(0.25, 3)
    m.edit((d) => toggleCueOut(d, 'rec out'))
    expect(m.run().l).toBe(0)
  })
})

describe('CUE and SOLO (RM p.232-234)', () => {
  const both = (mode: string) => (d: Draft<Dm7State>) => { d.monitor.cueMode = mode; toggleCueChannel(d, 0); toggleCueChannel(d, 1) }
  it('Mix CUE hears every cued channel, Last CUE the last', () => {
    expect(mixer(both('mix')).run().l).toBeCloseTo(0.75, 3)
    expect(mixer(both('last')).run().l).toBeCloseTo(0.25, 3)
  })
  it('PFL Trim, Follow Pan and MONO', () => {
    const m = mixer((d) => { toggleCueChannel(d, 0); d.monitor.cues[0].inTrim = -6 })
    expect(db(m.run().r, 0.5)).toBeCloseTo(-6, 1)
    m.edit((d) => { d.monitor.cues[0].inTrim = 0; d.monitor.cues[0].followPan = true })
    expect(m.run().r).toBeCloseTo(0, 3)
    m.edit((d) => { d.monitor.cues[0].mono = true })
    const o = m.run()
    expect(o.l).toBeCloseTo(o.r, 5)
  })
  it('PFL Pre Filter hears the channel before its HPF', () => {
    const m = mixer((d) => { d.channels[0].hpf = { on: true, freq: 1000, slope: -24 }; toggleCueChannel(d, 0) }, 50)
    expect(m.run().l).toBeLessThan(0.01)
    m.edit((d) => { d.monitor.cues[0].inPt = 'PFL PRE FILTER' })
    expect(m.run().l).toBeCloseTo(0.5, 2)
  })
  it('SOLO leaves only the cued channel on the buses; a SOLO Safe channel stays', () => {
    const m = mixer((d) => { d.monitor.solo = true; toggleCueChannel(d, 0); d.patch.outputs[1] = 'stR' })
    m.send({ t: 'listen', hear: 'stage', rows: [Array.from({ length: 18 }, (_, i) => (i === 1 ? 1 : 0)), [], [], []] })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.monitor.soloSafe[1] = true })
    expect(m.run().l).toBeCloseTo(0.25, 3)
  })
})

describe('channel processing', () => {
  it('LPF and the filter slopes', () => {
    const at = (slope: number) => mixer((d) => { d.channels[0].lpf = { on: true, freq: 1000, slope } }, 4000).run(200).l
    expect(db(at(-6), 0.5)).toBeCloseTo(-12.5, 0)
    expect(db(at(-12), 0.5)).toBeLessThan(-23)
    const hp = (slope: number) => mixer((d) => { d.channels[0].hpf = { on: true, freq: 1000, slope } }, 250).run(200).l
    expect(db(hp(-24), 0.5)).toBeLessThan(-45)
    expect(db(hp(-18), 0.5)).toBeLessThan(-34)
  })
  it('a low shelf lifts what is far below its frequency, a bell does not; Bypass and EQ ATT', () => {
    const set = (f: (e: Dm7State['channels'][0]['eq']) => void) => mixer((d) => { d.channels[0].eq.bands[0] = { freq: 1000, gain: -12, q: 1, bypass: false }; f(d.channels[0].eq) }, 60).run(200).l
    expect(db(set((e) => { e.loShelf = true }), 0.5)).toBeCloseTo(-12, 0)
    expect(db(set((e) => { e.loShelf = false }), 0.5)).toBeGreaterThan(-0.5)
    expect(db(set((e) => { e.loShelf = true; e.bands[0].bypass = true }), 0.5)).toBeCloseTo(0, 1)
    expect(db(set((e) => { e.bands[0].gain = 0; e.att = -6 }), 0.5)).toBeCloseTo(-6, 1)
  })
  it('Delay holds the channel back by its ms', () => {
    const m = mixer((d) => { d.channels[0].delay = { on: true, ms: 100, point: 'PRE FADER' } })
    expect(m.run(30).l).toBe(0)
    expect(m.run(60).l).toBeCloseTo(0.5, 3)
  })
  it('dynamics types: Ducking keyed by another channel lowers this one', () => {
    const m = mixer((d) => { Object.assign(d.channels[0].dyn1, { on: true, type: 'Ducking', threshold: -30, range: -20, key: 1, attack: 1 }) })
    expect(db(m.run(200).l, 0.5)).toBeCloseTo(-20, 0)
    m.edit((d) => { d.patch.inputs[1] = 'NONE' })
    expect(m.run(3000).l).toBeCloseTo(0.5, 1)
  })
  it('a channel sends to a MATRIX and to a port (Direct Out)', () => {
    const m = mixer((d) => { d.channels[0].mtx[2] = { level: -6, on: true, pre: false }; d.patch.outputs[0] = 'mtx3'; d.patch.outputs[1] = 'ch2'; d.channels[1].direct.on = true })
    const row = (k: number) => Array.from({ length: 18 }, (_, i) => (i === k ? 1 : 0))
    m.send({ t: 'listen', hear: 'stage', rows: [row(0), row(1), [], []] })
    const o = m.run()
    expect(db(o.l, 0.5)).toBeCloseTo(-6, 1)
    expect(o.r).toBeCloseTo(0.25, 3)
  })
  it('two Premium racks on one channel run one after the other; Insert OFF passes them by', () => {
    const m = mixer((d) => {
      for (const r of [0, 1]) { setPremiumType(d, r, 'Portico5033'); d.rack.premium[r].ch = 0; const p = JSON.parse(d.rack.premium[r].params); p.TRIM = -6; d.rack.premium[r].params = JSON.stringify(p) }
    }, 1000)
    expect(db(m.run(200).l, 0.5)).toBeCloseTo(-12, 0)
    m.edit((d) => { d.channels[0].insOn = false })
    expect(db(m.run(200).l, 0.5)).toBeCloseTo(0, 1)
  })
})

describe('send, Direct Out and insert points (RM p.117, p.161, p.258-259)', () => {
  /** CH 1's Direct Out on OMNI OUT 1 and a pre send on OMNI OUT 2, a -6 dB insert and an EQ ATT of -12 dB. */
  const points = (fn: (d: Draft<Dm7State>) => void, hz = 1000) => mixer((d) => {
    const c = d.channels[0]
    setPremiumType(d, 0, 'Portico5033'); d.rack.premium[0].ch = 0
    d.rack.premium[0].params = JSON.stringify({ ...JSON.parse(d.rack.premium[0].params), TRIM: -6 })
    c.direct.on = true; c.fader = -20; c.sends[1] = { level: 0, on: true, pre: true }
    c.eq.att = -12
    d.patch.outputs[0] = 'ch1'; d.patch.outputs[1] = 'mix2'
    fn(d)
  }, hz)
  const jack = (m: ReturnType<typeof mixer>, k: number) => { m.run(200); m.run(60); return db(m.meters().jacks[k], 0.5) }
  it('Direct Out: before the filter, before the EQ, after it, before and after the fader', () => {
    const at = (point: string) => jack(points((d) => { d.channels[0].direct.point = point }), 0)
    for (const [p, v] of [['PRE FILTER', 0], ['PRE DYN1', 0], ['PRE PROC', 0], ['MID PROC', -12], ['PRE FADER', -18], ['POST FADER', -38], ['POST ON', -38]] as const) expect(at(p), p).toBeCloseTo(v, 0)
  })
  it('Pre Filter is before the HPF, Pre DYN1 after it', () => {
    const at = (pre: number) => { const m = points((d) => { d.channels[0].hpf = { on: true, freq: 1000, slope: -24 }; setRoute(d.channels[0], 1, { pre }) }, 125); return jack(m, 1) }
    expect(at(0)).toBeCloseTo(0, 0)
    expect(at(1)).toBeLessThan(-40)
  })
  it('the insert sits at Pre Filter, Pre DYN1, Pre Fader or Post ON', () => {
    const at = (insPt: string, point: string) => jack(points((d) => { d.channels[0].insPt = insPt; d.channels[0].direct.point = point }), 0)
    expect(at('PRE FILTER', 'PRE FILTER')).toBeCloseTo(-6, 0)
    expect(at('PRE DYN1', 'PRE FILTER')).toBeCloseTo(0, 0)
    expect(at('PRE DYN1', 'PRE DYN1')).toBeCloseTo(-6, 0)
    expect(at('POST ON', 'PRE FADER')).toBeCloseTo(-12, 0)
    expect(at('POST ON', 'POST FADER')).toBeCloseTo(-32, 0)
    expect(at('POST ON', 'POST ON')).toBeCloseTo(-38, 0)
  })
  it('an insert after [ON] plays into STEREO and is heard in an AFL cue', () => {
    const m = points((d) => { d.channels[0].insPt = 'POST ON' })
    expect(db(m.run(200).l, 0.5)).toBeCloseTo(-38, 0)
    m.edit((d) => { d.monitor.cuePost = true; toggleCueChannel(d, 0) })
    expect(db(m.run(200).l, 0.5)).toBeCloseTo(-38, 0)
  })
  it('a delay after the fader leaves the pre sends undelayed', () => {
    const m = mixer((d) => {
      d.channels[0].delay = { on: true, ms: 100, point: 'POST FADER' }
      d.channels[0].sends[1] = { level: 0, on: true, pre: true }; d.channels[0].sends[2] = { level: 0, on: true, pre: false }
      d.patch.outputs[1] = 'mix2'; d.patch.outputs[2] = 'mix3'
    })
    expect(m.run(30).l).toBe(0)
    expect(m.meters().jacks[1]).toBeCloseTo(0.5, 3)
    expect(m.meters().jacks[2]).toBe(0)
    expect(m.run(60).l).toBeCloseTo(0.5, 3)
  })
})

describe('MONITOR (RM p.225-228, p.235-236): delay, Center, Out Mode, plug-ins', () => {
  const jacks = ['monAL', 'monAR', 'monAC', 'monBL', 'monAML', 'monAMC']
  /** CH 1 (0.5) left, CH 2 (0.25) right, MONITOR A's outputs on OMNI OUT 1-3. */
  const mon = (fn: (d: Draft<Dm7State>) => void, hz = 0) => mixer((d) => { d.monitor.level = 0; jacks.forEach((j, k) => { d.patch.outputs[k] = j }); fn(d) }, hz)
  const at = (m: ReturnType<typeof mixer>, blocks = 60) => { m.run(200); m.run(blocks); return m.meters().jacks.slice(0, 6) }
  /** STEREO B as the centre: MONO path, CH 1 only, in DEFINE 1. */
  const centre = (d: Draft<Dm7State>) => { d.mono.monoSum = true; d.channels[0].toStereo = d.channels[1].toStereo = false; d.channels[0].toStereoB = true; const def = d.monitor.defines[0]; def[def.length - 2] = def[def.length - 1] = true }
  it('the delay holds the monitor and, at Post Delay, the phones; METER OUT and Pre Delay are not delayed', () => {
    const late = (fn: (d: Draft<Dm7State>) => void) => { const m = mon((d) => { d.monitor.mon[0].delay = { on: true, ms: 100 }; fn(d) }); const r = m.run(30); return { ...r, jacks: m.meters().jacks, m } }
    const a = late(() => {})
    expect([a.l, a.jacks[0]]).toEqual([0, 0])
    expect(a.jacks[4]).toBeCloseTo(0.5, 3)
    expect(a.m.run(60).l).toBeCloseTo(0.5, 3)
    expect(late((d) => { d.monitor.ph[0].monPre = true }).l).toBeCloseTo(0.5, 3)
    expect(late((d) => { d.monitor.mon[0].delay.on = false }).l).toBeCloseTo(0.5, 3)
  })
  it('the cue goes through the same delay, or before it with Point CUE at Pre Delay', () => {
    const cue = (pre: boolean) => { const m = mon((d) => { d.monitor.mon[0].delay = { on: true, ms: 100 }; d.monitor.ph[0].cuePre = pre; toggleCueChannel(d, 0) }); return m.run(30).l }
    expect(cue(false)).toBe(0)
    expect(cue(true)).toBeCloseTo(0.5, 3)
  })
  it('LCR: the centre has its own output; LR + C DOWNMIX puts it in L and R at -3 dB; Center CH off leaves it out', () => {
    const side = at(mon((d) => { centre(d) }))[2]
    expect(side).toBeGreaterThan(0.1)
    const lcr = at(mon(centre))
    expect([lcr[0], lcr[1]]).toEqual([0, 0])
    expect(lcr[5]).toBeCloseTo(side, 4)
    const down = at(mon((d) => { centre(d); d.monitor.mon[0].mode = 'DOWNMIX' }))
    expect(down[0]).toBeCloseTo(side * Math.SQRT1_2, 3)
    expect(down[1]).toBeCloseTo(side * Math.SQRT1_2, 3)
    expect(down[2]).toBe(0)
    for (const mode of ['LCR', 'DOWNMIX', 'MONO']) expect(at(mon((d) => { centre(d); d.monitor.mon[0].mode = mode; d.monitor.mon[0].center = false })).slice(0, 3), mode).toEqual([0, 0, 0])
  })
  it('the phones hear the centre in both ears until their Center CH is off', () => {
    const ph = (on: boolean) => mon((d) => { centre(d); d.monitor.ph[0].center = on }).run(60)
    expect(ph(true).l).toBeGreaterThan(0.1)
    expect(ph(true).r).toBeCloseTo(ph(true).l, 5)
    expect(ph(false)).toEqual({ l: 0, r: 0 })
  })
  it('MONO: L and R at -3 dB each on both outputs', () => {
    const j = at(mon((d) => { d.monitor.mon[0].mode = 'MONO' }))
    expect(j[0]).toBeCloseTo(0.75 * Math.SQRT1_2, 3)
    expect(j[1]).toBeCloseTo(j[0], 5)
  })
  it('CUE Interrupt plays the cue on the monitor outputs, COMM Interrupt adds COMM', () => {
    const j = (on: boolean) => at(mon((d) => { d.monitor.mon[0].cueInt = on; toggleCueChannel(d, 1) }))
    expect(j(true)[0]).toBeCloseTo(0.25, 3)
    expect(j(false)[0]).toBeCloseTo(0.5, 3)
    const comm = (on: boolean) => at(mon((d) => { d.patch.inputs[1] = 'NONE'; Object.assign(d.monitor.comm, { src: 2, hpfOn: false }); d.monitor.mon[0].comm = on }))[1]
    expect(comm(false)).toBe(0)
    expect(comm(true)).toBeCloseTo(0.25, 2)
  })
  it('the dimmer is on the monitor outputs, not in the phones', () => {
    const m = mon((d) => { d.monitor.dim = true; d.monitor.dimLevel = -20 })
    expect(at(m)[0]).toBeCloseTo(0.05, 3)
    expect(m.run(60).l).toBeCloseTo(0.5, 3)
  })
  it('DIM B leaves MONITOR A alone (the DM7 Control has a key for each)', () => {
    expect(at(mon((d) => { d.monitor.dimB = true; d.monitor.dimLevel = -20 }))[0]).toBeCloseTo(0.5, 3)
  })
  it('plug-ins on MONITOR L/R/C and on PHONES, each with its Insert ON', () => {
    const put = (d: Draft<Dm7State>, r: number, ch: number) => { setPremiumType(d, r, 'Portico5033'); d.rack.premium[r].ch = ch; d.rack.premium[r].params = JSON.stringify({ ...JSON.parse(d.rack.premium[r].params), TRIM: -6 }) }
    const m = mon((d) => { put(d, 0, 120); put(d, 1, 126) }, 1000)
    const j = at(m, 200)
    expect(db(j[0], 0.5)).toBeCloseTo(-6, 0)
    expect(db(j[1], 0.25)).toBeCloseTo(0, 0)
    expect(db(m.run(200).l, 0.5)).toBeCloseTo(-6, 0)
    m.edit((d) => { d.monitor.mon[0].insOn = false; d.monitor.phIns = false })
    expect(db(at(m, 200)[0], 0.5)).toBeCloseTo(0, 0)
    expect(db(m.run(200).l, 0.5)).toBeCloseTo(0, 0)
  })
})

describe('OSCILLATOR (RM p.239-241)', () => {
  const osc = (f: (o: Dm7State['monitor']['osc']) => void) => mixer((d) => { d.channels[0].fader = d.channels[1].fader = -138; Object.assign(d.monitor.osc, { on: true, level: -6 }); f(d.monitor.osc) })
  it('plays into an input channel, into MONITOR', () => {
    expect(mixer((d) => { d.patch.inputs[0] = 'NONE'; Object.assign(d.monitor.osc, { on: true, level: -6 }); d.monitor.osc.chs[0] = true }).run().l).toBeCloseTo(0.5, 1)
    expect(osc((o) => { o.mon = true }).run().l).toBeCloseTo(0.5, 1)
  })
  it('Sine Wave 2ch gives the odd side its own level and the even side its own', () => {
    const o = osc((x) => { x.type = 'sine2'; x.st = true; x.level2 = -20 }).run()
    expect(db(o.l, 1)).toBeCloseTo(-6, 0)
    expect(db(o.r, 1)).toBeCloseTo(-20, 0)
  })
  it('Burst is silent between its bursts; the LPF takes the highs of pink noise', () => {
    const m = osc((x) => { x.type = 'burst'; x.st = true; x.width = 0.1; x.interval = 1 })
    expect(m.run(16).l).toBeGreaterThan(0.01)
    m.run(60)
    expect(m.run(20).l).toBe(0)
    const rough = (lpfOn: boolean) => osc((x) => { x.type = 'pink'; x.st = true; x.lpfOn = lpfOn; x.lpf = 100 }).run(200).l
    expect(rough(true)).toBeLessThan(rough(false))
  })
})

describe('TALKBACK and COMM (RM p.242-244)', () => {
  const talk = (f: (t: Dm7State['monitor']['talkback']) => void, hz = 0) => mixer((d) => {
    d.channels[0].fader = d.channels[1].fader = -138
    d.ui.talkback = true
    Object.assign(d.monitor.talkback, { src: 1, st: true, level: 0, hpfOn: false })
    f(d.monitor.talkback)
  }, hz)
  it('its HPF takes the lows', () => {
    const on = (hpfOn: boolean) => talk((t) => { t.hpfOn = hpfOn; t.hpf = 400 }, 60).run(200).l
    expect(on(false)).toBeCloseTo(0.5, 1)
    expect(on(true)).toBeLessThan(0.05)
  })
  it('A.Gain sets the head amp of its port; GC keeps the talkback level while it turns', () => {
    const s = produce(createDm7State(), (d) => { d.monitor.talkback.src = 1; d.patch.inputs[0] = 'NONE'; d.monitor.talkback.gain = 20 })
    expect(portGains('dm7-1', s)['dm7-1:IN1']).toBe(20)
    const m = talk((t) => { t.gain = 10 })
    m.edit((d) => { toggleTalkGc(d, 'talkback'); d.monitor.talkback.gain = 16 })
    expect(db(m.run().l, 0.5)).toBeCloseTo(-6, 1) // the head amp gives the 6 dB, the compensation takes them back
  })
  it('Dimmer For Buses lowers the bus it talks to while it talks', () => {
    const m = talk((t) => { t.src = 2; t.dim = -20 })
    m.edit((d) => { d.channels[0].fader = 0 })
    expect(m.run().l).toBeCloseTo(0.5 * 0.1 + 0.25, 2)
    m.edit((d) => { d.ui.talkback = false })
    expect(m.run().l).toBeCloseTo(0.5, 2)
  })
  it('COMM Input comes into the phones over the monitor', () => {
    const m = mixer((d) => { d.channels[0].fader = d.channels[1].fader = -138; Object.assign(d.monitor.comm, { src: 1, on: true, level: 0, hpfOn: false }) })
    expect(m.run().l).toBeCloseTo(0.5, 2)
  })
})

describe('PATCH › Sub In and Recording (RM p.167-168)', () => {
  it('a port joins an output bus with its ATT', () => {
    const m = mixer((d) => { d.channels[0].fader = d.channels[1].fader = -138; d.patch.sub.stL = { src: 'OMNI 1', att: -6 } })
    expect(db(m.run().l, 0.5)).toBeCloseTo(-6, 1)
  })
  it('Virtual Sound Check plays the checked channels from their Playback In', () => {
    const m = mixer((d) => { d.patch.rec.check[0] = true; d.patch.rec.playIn[0] = 'OMNI 2'; d.patch.rec.vsc = true })
    expect(m.run().l).toBeCloseTo(0.25, 3)
  })
})
