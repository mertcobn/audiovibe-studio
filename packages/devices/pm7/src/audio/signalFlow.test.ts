// The PM7's signal flow end to end, through one running mixer worklet (as in the browser): every level, bus,
// processor, cue, monitor and output jack that the panel's keys and knobs change is heard here.
import { beforeAll, describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import { JACKS, POINTS, type Pm7Peaks, type Pm7Piece, type ToPm7Worklet } from './protocol'
import { RTA_BANDS, rtaLevels } from './rta'
import { auxFeeds, boardFeeds, inputMap, jackFeeds, keyMap, portDsp, portGains, procs, stateGains } from './params'
import { rackUnits, rackWires } from './rackParams'
import { insertUnit, mountAuto, mountBoard, mountGeq, mountPlug, setBand, setPlug, setSource } from '../model/rack'
import { portIn, portOut } from '../model/ioState'
import { createPm7State, DELAY_POINTS, DIRECT_POINTS, INSERT_POINTS, type Pm7State } from '../model/state'
import { pressKey } from '../model/panel'
import { toggleGc } from '../model/params'
import { sounding } from '../model/scenes'

const FS = 48000
const Q = 128
const PORTS = ['pm7-1:IN1', 'pm7-1:IN2']
interface Proc {
  port: { onmessage: ((e: { data: ToPm7Worklet }) => void) | null; postMessage: (m: Pm7Peaks) => void }
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
}
let Ctor: new () => Proc

beforeAll(async () => {
  const g = globalThis as Record<string, unknown>
  g.sampleRate = FS
  g.AudioWorkletProcessor = class {
    port = { onmessage: null, postMessage: () => {} }
  }
  g.registerProcessor = (_: string, c: typeof Ctor) => (Ctor = c)
  await import('./pm7Worklet')
})

/** One running PM7: feeds 0 and 1 on OMNI IN 1 and 2, constant 0.5 and 0, or a sine of `hz` on the first. */
function mixer(start: Pm7State, ports = PORTS) {
  const p = new Ctor()
  const meters: Pm7Peaks[] = []
  const got: { t: string }[] = []
  p.port.postMessage = (m) => { got.push(m); if (m.t === 'meters') meters.push(m) }
  const send = (m: ToPm7Worklet) => p.port.onmessage!({ data: m })
  let s = start
  let hz = 0
  let n = 0
  const amp = [0.5, 0]
  const sent = new Map<number, string>()
  const sentRack = new Map<string, string>()
  const apply = (next: Pm7State) => {
    s = next
    const play = sounding(s)
    send({ t: 'inputs', map: inputMap('pm7-1', ports, [], play), keys: keyMap('pm7-1', ports, [], play), jacks: jackFeeds('pm7-1', ports, [], play), aux: auxFeeds('pm7-1', ports, [], play), boards: boardFeeds('pm7-1', ports, [], play), ...portDsp('pm7-1', ports, [], play, FS) })
    send({ t: 'proc', list: procs(play, FS, sent) })
    send({ t: 'rack', units: rackUnits(play, FS, sentRack), wires: rackWires(play) })
    send({ t: 'gains', gains: stateGains(play) })
  }
  apply(start)
  let outs: Float32Array[][] = []
  return {
    get state() { return s },
    edit(fn: (d: Draft<Pm7State>) => void) { apply(produce(s, fn)) },
    key(k: string, shift = false) { apply(produce(s, (d) => pressKey(d, k, { shift }))) },
    jack(k: number) { send({ t: 'listen', hear: 'stage', rows: [Array.from({ length: JACKS }, (_, i) => (i === k ? 1 : 0)), [], [], []] }) },
    phones(stage: number[][] = []) { send({ t: 'listen', hear: 'phones', rows: [[], [], [], []], stage }) },
    send,
    pieces: () => got.filter((x) => x.t === 'piece') as unknown as Pm7Piece[],
    feed(k: number, v: number) { amp[k] = v },
    sine(f: number) { hz = f },
    /** Runs and gives the peaks of the last `Q` × 24 samples. */
    run(blocks = 60) {
      let l = 0
      let r = 0
      let stage = 0
      const tail: number[] = []
      for (let b = 0; b < blocks; b++) {
        const ins = amp.map((a) => {
          const x = new Float32Array(Q)
          for (let i = 0; i < Q; i++) x[i] = hz ? a * Math.sin((2 * Math.PI * hz * (n + i)) / FS) : a
          return [x]
        })
        n += Q
        outs = [[new Float32Array(Q), new Float32Array(Q)], [new Float32Array(Q), new Float32Array(Q)], Array.from({ length: 16 }, () => new Float32Array(Q))]
        p.process(ins, outs)
        if (b >= blocks - 24) {
          for (let i = 0; i < Q; i++) {
            stage = Math.max(stage, Math.abs(outs[2][2][i]))
            l = Math.max(l, Math.abs(outs[0][0][i]))
            r = Math.max(r, Math.abs(outs[0][1][i]))
            tail.push(outs[0][0][i])
          }
        }
      }
      return { l, r, stage, tail, meters: meters[meters.length - 1] }
    },
  }
}

/** CH 1 from OMNI IN 1 and CH 2 from OMNI IN 2, faders at 0 dB, MONITOR A at 0 dB: PHONES play STEREO A. */
const open = (fn: (d: Draft<Pm7State>) => void = () => {}) => produce(createPm7State(), (d) => {
  d.patch.inputs[0] = 'OMNI 1'
  d.patch.inputs[1] = 'OMNI 2'
  d.channels[0].fader = d.channels[1].fader = 0
  d.monitor.knob = [150 / 199, 150 / 199]
  d.monitor.phones = [150 / 199, 150 / 199]
  for (const c of d.channels) c.eq.on = false
  fn(d)
})
const db = (v: number) => 20 * Math.log10(Math.abs(v))
const CH1 = 0
/** Peak of a node at one of the worklet's points. */
const at = (m: Pm7Peaks, node: number, point: number) => m.nodes[node * POINTS + point]

describe('PM7 signal flow (one running mixer)', () => {
  it('everything at 0 dB, pan centre: the input comes out unchanged (OM p.28: nominal at centre)', () => {
    const o = mixer(open()).run()
    expect(o.l).toBeCloseTo(0.5, 4)
    expect(o.r).toBeCloseTo(0.5, 4)
  })
  it('pan hard left: +3 dB left, nothing right', () => {
    const o = mixer(open((d) => { d.channels[0].pan = -63 })).run()
    expect(db(o.l / 0.5)).toBeCloseTo(3.01, 1)
    expect(o.r).toBeCloseTo(0, 6)
  })
  it('fader dB is heard as dB; −∞ is silence', () => {
    const m = mixer(open())
    for (const f of [-6, -20, 10]) {
      m.edit((d) => { d.channels[0].fader = f })
      expect(db(m.run().l / 0.5)).toBeCloseTo(f, 1)
    }
    m.edit((d) => { d.channels[0].fader = -138 })
    expect(m.run().l).toBe(0)
  })
  it('[ON], a mute group and a DCA that is off silence the channel; the DCA fader adds dB; ISOLATE keeps out of both', () => {
    const m = mixer(open((d) => { d.channels[0].dca[2] = true; d.channels[0].muteGroups[4] = true }))
    m.edit((d) => { d.channels[0].on = false })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.channels[0].on = true; d.muteGroups[4] = true })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.muteGroups[4] = false; d.dcas[2].fader = -10 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.dcas[2].on = false })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.channels[0].isolate = true })
    expect(m.run().l).toBeCloseTo(0.5, 3)
  })
  it('digital gain and Ø act before the filters', () => {
    const m = mixer(open((d) => { d.channels[0].dgain = -6; d.channels[0].invert = true }))
    const o = m.run()
    expect(db(o.l / 0.5)).toBeCloseTo(-6, 1)
    expect(o.tail[o.tail.length - 1]).toBeLessThan(0)
  })
  it('INPUT A/B switches the source', () => {
    const m = mixer(open((d) => { d.patch.inputsB[0] = 'OMNI 2'; d.channels[1].on = false }))
    m.edit((d) => { d.patch.useB[0] = true })
    expect(m.run().l).toBe(0)
  })
  it.each([6, 12, 18, 24])('HPF at %i dB/oct: an octave below it falls by that much more', (slope) => {
    const at = (hz: number) => {
      const m = mixer(open((d) => { Object.assign(d.channels[0].hpf, { on: true, freq: 2000, slope }) }))
      m.sine(hz)
      return db(m.run(400).l)
    }
    expect(at(500) - at(250)).toBeCloseTo(slope, -0.3)
    expect(db(10 ** (at(2000) / 20) / 0.5)).toBeCloseTo(-3, 0)
  })
  it.each([6, 12])('LPF at %i dB/oct', (slope) => {
    const at = (hz: number) => {
      const m = mixer(open((d) => { Object.assign(d.channels[0].lpf, { on: true, freq: 1000, slope }) }))
      m.sine(hz)
      return db(m.run(200).l)
    }
    expect(Math.abs(at(4000) - at(8000) - slope)).toBeLessThan(2)
  })
  it('EQ: a band boosts at its frequency, its bypass and EQ off take it away; a shelf reaches the end', () => {
    const m = mixer(open((d) => { d.channels[0].eq.on = true; d.channels[0].eq.bands[2].freq = 3000; d.channels[0].eq.bands[2].gain = -12 }))
    m.sine(3000)
    expect(db(m.run(200).l / 0.5)).toBeCloseTo(-12, 0)
    m.edit((d) => { d.channels[0].eq.bands[2].bypass = true })
    expect(db(m.run(200).l / 0.5)).toBeCloseTo(0, 1)
    m.edit((d) => { Object.assign(d.channels[0].eq, { highShelf: true }); d.channels[0].eq.bands[3].freq = 1000; d.channels[0].eq.bands[3].gain = -10 })
    m.sine(12000)
    expect(db(m.run(200).l / 0.5)).toBeCloseTo(-10, 0)
  })
  it.each(['LEGACY COMP', 'COMP260'])('%s turns a loud signal down and lights the gain reduction', (type) => {
    const m = mixer(open((d) => { Object.assign(d.channels[0].dyn[1], { on: true, type, threshold: -30, ratio: 4, attack: 1, release: 50, knee: 0 }) }))
    m.sine(1000)
    const o = m.run(400)
    // 24 dB over the threshold at 4:1: 18 dB less
    expect(db(o.l / 0.5)).toBeGreaterThan(-20)
    expect(db(o.l / 0.5)).toBeLessThan(-15)
    expect(db(o.meters.dyn2[CH1])).toBeLessThan(-14)
  })
  it('GATE closes under its threshold by RANGE', () => {
    const m = mixer(open((d) => { Object.assign(d.channels[0].dyn[0], { on: true, type: 'GATE', threshold: -20, range: -40, attack: 0, hold: 1, release: 10 }) }))
    m.feed(0, 0.01)
    expect(db(m.run(400).l / 0.01)).toBeCloseTo(-40, 0)
  })
  it('DUCKING, EXPANDER and DE-ESSER run', () => {
    const with_ = (type: string, more: object, amp: number, hz = 0) => {
      const m = mixer(open((d) => { Object.assign(d.channels[0].dyn[0], { on: true, type, attack: 0, hold: 1, release: 10, knee: 0, ...more }) }))
      m.feed(0, amp)
      if (hz) m.sine(hz)
      return db(m.run(400).l / amp)
    }
    expect(with_('DUCKING', { threshold: -20, range: -30 }, 0.5)).toBeCloseTo(-30, 0)
    expect(with_('EXPANDER', { threshold: -20, ratio: 2 }, 0.01)).toBeLessThan(-10)
    expect(with_('DE-ESSER', { threshold: -30, freq: 6000, q: 1 }, 0.5, 6000)).toBeLessThan(-6)
    expect(with_('DE-ESSER', { threshold: -30, freq: 6000, q: 4 }, 0.5, 200)).toBeGreaterThan(-1)
  })
  it('DELAY holds the sound back', () => {
    const m = mixer(open((d) => { d.channels[0].delay = { on: true, ms: 100, point: 'PRE FADER' } }))
    expect(m.run(37).l).toBe(0)
    expect(m.run(60).l).toBeCloseTo(0.5, 3)
  })
  it('SILK colours an OMNI IN: more TEXTURE, more overtones; RED and BLUE differ', () => {
    const harmonics = (silk: Pm7State['channels'][0]['silk'], hz: number) => {
      const m = mixer(open((d) => { d.channels[0].silk = silk }))
      m.sine(hz)
      const x = m.run(300).tail
      // all energy but the tone's own
      let a = 0, b = 0, all = 0
      x.forEach((v, i) => { const w = (2 * Math.PI * hz * i) / FS; a += v * Math.sin(w); b += v * Math.cos(w); all += v * v })
      return Math.sqrt(Math.max(0, all / x.length - (2 * (a * a + b * b)) / x.length ** 2))
    }
    const off = harmonics({ on: false, color: 'BLUE', texture: 10 }, 125)
    const low = harmonics({ on: true, color: 'BLUE', texture: 2 }, 125)
    const high = harmonics({ on: true, color: 'BLUE', texture: 10 }, 125)
    expect(off).toBeLessThan(1e-4)
    expect(low).toBeGreaterThan(off)
    expect(high).toBeGreaterThan(low * 2)
    expect(harmonics({ on: true, color: 'RED', texture: 10 }, 125)).toBeLessThan(high / 2)
    expect(harmonics({ on: true, color: 'RED', texture: 10 }, 3000)).toBeGreaterThan(harmonics({ on: true, color: 'BLUE', texture: 10 }, 3000))
  })
  it('GAIN COMPENSATION: the head amp moves, the level stays (OM p.25)', () => {
    const m = mixer(open((d) => { d.channels[0].gain = 30; d.selected = 'ch 1' }))
    m.edit((d) => toggleGc(d, 'ch 1'))
    m.edit((d) => { d.channels[0].gain = 45 })
    expect(portGains('pm7-1', m.state, [])['pm7-1:IN1']).toBe(30)
    m.edit((d) => toggleGc(d, 'ch 1'))
    expect(portGains('pm7-1', m.state, [])['pm7-1:IN1']).toBe(45)
  })

  it('MIX send: post follows the fader and [ON], pre does neither; OMNI OUT plays the MIX', () => {
    const m = mixer(open((d) => { d.channels[0].sends.level[2] = -10; d.patch.outputs[4] = 'mix 3' }))
    m.jack(4)
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.channels[0].fader = -10 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-20, 1)
    m.edit((d) => { d.channels[0].sends.pre[2] = true })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.mixes[2].fader = -5 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-15, 1)
    m.edit((d) => { d.channels[0].sends.on[2] = false })
    expect(m.run().l).toBe(0)
  })
  it('a listened Rio OUT jack plays on its channel of the Rio output stage (output 2), not on the speakers', () => {
    const m = mixer(open((d) => { d.channels[0].sends.level[2] = -10; d.patch.outputs[4] = 'mix 3' }))
    m.phones([[], [], Array.from({ length: JACKS }, (_, i) => (i === 4 ? 1 : 0))])
    const o = m.run()
    expect(db(o.stage / 0.5)).toBeCloseTo(-10, 1)
  })
  it('a stereo MIX pair takes the send pan; a FIXED bus takes the channel at 0 dB', () => {
    const m = mixer(open((d) => {
      d.buses.stereo[0] = true
      d.channels[0].sends.level[0] = d.channels[0].sends.level[1] = 0
      d.channels[0].sends.pan[0] = 63
      d.patch.outputs.splice(0, 3, 'mix 1', 'mix 2', 'mix 3')
      d.buses.fixed[1] = true
    }))
    m.jack(0)
    expect(m.run().l).toBeCloseTo(0, 6)
    m.jack(1)
    expect(db(m.run().l / 0.5)).toBeCloseTo(3.01, 1)
    m.jack(2)
    expect(m.run().l).toBeCloseTo(0.5, 3)
  })
  it('channel → MATRIX, MIX → MATRIX, STEREO → MATRIX', () => {
    const base = open((d) => { d.patch.outputs[0] = 'mtx 5' })
    const hear = (fn: (d: Draft<Pm7State>) => void) => { const m = mixer(produce(base, fn)); m.jack(0); return m.run().l }
    expect(hear(() => {})).toBe(0)
    expect(hear((d) => { d.channels[0].sends.level[64] = 0 })).toBeCloseTo(0.5, 3)
    expect(hear((d) => { d.channels[0].sends.level[0] = 0; d.mixes[0].sends.level[4] = -6 })).toBeCloseTo(0.25, 2)
    expect(hear((d) => { d.stereos[0].sends.level[4] = -6 })).toBeCloseTo(0.5, 2)
  })
  it('an output bus has its own EQ, dynamics, delay, DCA and [ON]', () => {
    const m = mixer(open((d) => { d.stereos[0].eq.bands[4].gain = -12; d.stereos[0].eq.bands[4].freq = 1000 }))
    m.sine(1000)
    expect(db(m.run(200).l / 0.5)).toBeCloseTo(-12, 0)
    m.edit((d) => { d.stereos[0].eq.on = false; Object.assign(d.stereos[0].dyn[0], { on: true, threshold: -30, ratio: 1000, attack: 0, knee: 0 }) })
    expect(db(m.run(300).l)).toBeCloseTo(-30, -0.4)
    m.edit((d) => { d.stereos[0].dyn[0].on = false; d.stereos[0].dca[0] = true; d.dcas[0].fader = -20 })
    expect(db(m.run(400).l / 0.5)).toBeCloseTo(-20, 0)
    m.edit((d) => { d.stereos[0].on = false })
    expect(m.run().l).toBe(0)
  })
  it('the two sides of STEREO keep their balance under a compressor', () => {
    const m = mixer(open((d) => { d.channels[0].pan = -40; d.stereos[0].eq.on = false }))
    const a = m.run(100)
    m.edit((d) => { Object.assign(d.stereos[0].dyn[0], { on: true, threshold: -30, ratio: 10, attack: 1, knee: 0 }) })
    const b = m.run(400)
    expect(b.l).toBeLessThan(a.l / 2)
    expect(b.l / b.r).toBeCloseTo(a.l / a.r, 2)
  })
  it('STEREO B, and MONO on both sides', () => {
    const m = mixer(open((d) => { d.channels[0].toStereo = [false, true]; d.channels[0].pan = -63; d.patch.outputs.splice(0, 2, 'st b l', 'st b r') }))
    expect(m.run().l).toBe(0)
    m.jack(1)
    expect(m.run().l).toBeCloseTo(0, 6)
    m.edit((d) => { d.stereos[1].mono = true })
    const r = m.run().l
    m.jack(0)
    expect(m.run().l).toBeCloseTo(r, 6)
    expect(r).toBeGreaterThan(0.3)
  })

  it('[CUE] puts the channel before its fader in the phones; CUE LEVEL turns the CUE OUT only (OM p.36)', () => {
    const m = mixer(open((d) => { d.channels[0].fader = -138; d.selected = 'ch 1'; d.patch.outputs[0] = 'cue a l' }))
    expect(m.run().l).toBe(0)
    m.key('cue-l-1')
    const o = m.run()
    expect(o.l).toBeCloseTo(0.5, 3)
    expect(o.meters.taps[4]).toBeGreaterThan(0.4)
    m.edit((d) => { d.cue.level[0] = -20 })
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.jack(0)
    expect(db(m.run().l / 0.5)).toBeCloseTo(-20, 1)
    m.phones()
    m.key('cue-l-1')
    expect(m.run().l).toBe(0)
  })
  it('CUE of a DCA plays its members after their faders; of a MIX the bus after its fader', () => {
    const m = mixer(open((d) => { d.channels[0].dca[0] = true; d.channels[0].fader = -10; d.channels[0].toStereo = [false, false]; d.channels[0].sends.level[0] = 0; d.mixes[0].fader = -5 }))
    m.edit((d) => { d.cue.on[120 + 60 + 24 + 2] = true })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.cue.on.fill(false); d.cue.on[120] = true })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-15, 1)
  })
  it('CUE B is heard on MONITOR B, not in PHONES A', () => {
    const m = mixer(open((d) => { d.channels[0].fader = -138; d.cue.on[0] = true; d.cue.dest[0] = 2; d.patch.outputs.splice(0, 2, 'mon b l', 'cue b l') }))
    expect(m.run().l).toBe(0)
    for (const j of [0, 1]) {
      m.jack(j)
      expect(m.run().l).toBeCloseTo(0.5, 3)
    }
  })
  it('the headphones in PHONES B hear MONITOR B and CUE B at its own LEVEL; LEVEL LINK adds the monitor knob and fader (OM p.36, p.72, p.167)', () => {
    const m = mixer(open((d) => { d.channels[0].fader = -138; d.cue.on[0] = true; d.cue.dest[0] = 2 }))
    expect(m.run().l).toBe(0)
    m.key('phones-jack-2')
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.monitor.fader[1] = -10 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.monitor.link[1] = false; d.monitor.knob[1] = 0 })
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.monitor.phones[1] = 0 })
    expect(m.run().l).toBe(0)
  })
  it('MONITOR: knob and fader set the phones, DIMMER and [ON] only the MONITOR OUT (OM p.36, p.166)', () => {
    const m = mixer(open((d) => { d.patch.outputs[0] = 'mon a l' }))
    m.edit((d) => { d.monitor.fader[0] = -10 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.monitor.dimmer = true })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.jack(0)
    expect(db(m.run().l / 0.5)).toBeCloseTo(-30, 1)
    m.phones()
    m.edit((d) => { d.monitor.dimmer = false; d.monitor.on[0] = false })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.jack(0)
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.monitor.on[0] = true; d.monitor.knob[0] = 0 })
    expect(m.run().l).toBe(0)
  })
  it('TALKBACK reaches the buses it is assigned to while it is on', () => {
    const m = mixer(open((d) => { d.patch.outputs[0] = 'mix 2'; d.talk.groups[0]['mix 2'] = true; d.monitor.talkbackLevel = 0.75 }))
    m.jack(0)
    expect(m.run(400).l).toBe(0)
    m.key('talkback-on')
    expect(m.run(400).l).toBeGreaterThan(0.01)
  })
  it('PORT - PORT plays an input straight into an output (OM p.160)', () => {
    const m = mixer(open((d) => { d.portToPort['OUT 0'] = 'OMNI 1'; d.patch.outputs[0] = 'mix 2'; d.channels[0].on = false }))
    m.jack(0)
    expect(m.run().l).toBeCloseTo(0.5, 3)
  })
  it('MONITOR: DELAY, MONO, DIRECT IN on its side, CENTER CH, EQ (OM p.163-166)', () => {
    const m = mixer(open((d) => {
      Object.assign(d.monitor, { defines: [['din 1', '', '', '', '', '', '', ''], ...d.monitor.defines.slice(1)], outMode: ['MONO', 'LCR'] })
      d.monitor.directIn[0] = { port: 'OMNI 1', side: 'L' }
      d.patch.outputs.splice(0, 3, 'mon a l', 'mon a r', 'mon a c')
    }))
    expect(m.run().r).toBe(0)
    m.jack(1)
    expect(m.run().l).toBeCloseTo(0.25, 3)
    m.edit((d) => { d.monitor.outMode[0] = 'LCR'; d.monitor.directIn[0].side = 'C' })
    expect(m.run().l).toBe(0)
    m.jack(2)
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.monitor.outMode[0] = 'LR+C DOWNMIX' })
    m.jack(1)
    expect(m.run().l).toBeCloseTo(0.5 * Math.SQRT1_2, 3)
    m.edit((d) => { d.monitor.center[0] = false })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.monitor.center[0] = true; d.monitor.delay[0] = { on: true, ms: 300 } })
    expect(m.run(30).l).toBe(0)
    m.sine(1000)
    m.edit((d) => { d.monitor.delay[0].on = false; d.monitor.eq[0].bands[4].gain = -12 })
    expect(db(m.run(200).l / (0.5 * Math.SQRT1_2))).toBeCloseTo(-12, 0)
  })
  it('CUE INTERRUPT off leaves the monitor its source, dimmed by DIMMER ON CUE; the phones take the cue all the same (OM p.163-164, p.171)', () => {
    const m = mixer(open((d) => { d.monitor.interrupt[0] = false; d.patch.outputs[0] = 'mon a l'; d.channels[0].fader = -10; d.cue.on[0] = true }))
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.jack(0)
    expect(db(m.run().l / 0.5)).toBeCloseTo(-30, 1)
  })
  it('cue points, trims, FOLLOW PAN, UNITY, CUE OUT MODE (OM p.172-173)', () => {
    const m = mixer(open((d) => { d.channels[0].fader = -10; d.channels[0].pan = -63; d.cue.on[0] = true; d.channels[0].eq.bands[0].gain = 0; d.cue.inTrim[0] = -6 }))
    expect(db(m.run().l / 0.5)).toBeCloseTo(-6, 1)
    m.edit((d) => { d.cue.inPoint[0] = 'AFL' })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.cue.followPan[0] = true })
    expect(m.run().r).toBe(0)
    m.edit((d) => { d.cue.inPoint[0] = 'PFL PRE FILTER'; Object.assign(d.channels[0], { hpf: { on: true, freq: 500, slope: 24 }, dgain: 6 }) })
    expect(db(m.run().l / 0.5)).toBeCloseTo(3, 1)
    m.edit((d) => { d.cue.on[0] = false; d.channels[0].hpf.on = false; d.channels[0].dgain = 0; d.channels[0].dca[2] = true; d.dcas[2].fader = -20; d.cue.on[120 + 60 + 24 + 2 + 2] = true })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-30, 1)
    m.edit((d) => { d.cue.unity[0] = true })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.cue.dcaPoint[0] = 'POST PAN'; d.cue.outMode[0] = 'MONO'; d.patch.outputs[0] = 'cue a r' })
    expect(m.run().r).toBe(0)
    m.jack(0)
    expect(m.run().l).toBeGreaterThan(0.05)
  })
  it('SOLO mutes the channels that are neither cued nor on SOLO SAFE (OM p.175-176)', () => {
    const m = mixer(open((d) => { d.cue.solo = true; d.cue.on[1] = true; d.patch.outputs[0] = 'st a l' }))
    m.jack(0)
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.channels[0].soloSafe = true })
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.channels[0].soloSafe = false; d.cue.on[1] = false; d.cue.on[120] = true })
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.stereos[0].soloSafe = true })
    expect(m.run().l).toBeCloseTo(0.5, 3)
  })
  it('OSCILLATOR: sines into channels and buses, two of them odd and even, noise in bursts (OM p.177-180)', () => {
    const m = mixer(open((d) => { d.patch.inputs[0] = ''; Object.assign(d.osc, { on: true, level: [-6, -20], to: { 'ch 1': true } }) }))
    expect(db(m.run().l)).toBeCloseTo(-6, 1)
    m.edit((d) => { d.osc.to = { 'mix 1': true, 'mix 2': true }; d.osc.mode = 'SINE WAVE 2CH'; d.patch.outputs.splice(0, 2, 'mix 1', 'mix 2') })
    m.jack(0)
    expect(db(m.run().l)).toBeCloseTo(-6, 1)
    m.jack(1)
    expect(db(m.run().l)).toBeCloseTo(-20, 1)
    m.edit((d) => { Object.assign(d.osc, { mode: 'BURST NOISE', width: 0.1, interval: 1 }) })
    const o = m.run(24)
    expect(o.l).toBeGreaterThan(0.001)
    expect(o.meters.extra[2]).toBeGreaterThan(0.001)
    m.run(40)
    expect(m.run(30).l).toBe(0)
    m.edit((d) => { d.osc.on = false })
    expect(m.run().l).toBe(0)
  })
  it('TALKBACK: DIM LEVEL FOR BUSES, a second input, TALKBACK OUT (OM p.182-183)', () => {
    const m = mixer(open((d) => { d.monitor.talkback = true; d.talk.groups[0]['st a l'] = true; d.patch.outputs.splice(0, 2, 'st a l', 'tb'); d.talk.dimBus = -10 }))
    m.jack(0)
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.jack(1)
    expect(m.run().l).toBe(0)
    m.edit((d) => { Object.assign(d.talk.input, { port: 'OMNI 1', on: true }) })
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.talk.out = false })
    expect(m.run().l).toBe(0)
  })
  it('PREVIEW: the mix before goes on sounding while the panel is changed (OM p.338)', () => {
    const m = mixer(open())
    m.key('scene-preview')
    m.edit((d) => { d.channels[0].fader = -138 })
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.key('scene-preview')
    expect(m.run().l).toBeCloseTo(0.5, 3)
  })
  it('OVERLAY goes on sounding in PREVIEW', () => {
    const m = mixer(open((d) => { d.overlay.offsets['fader|ch 1'] = -10 }))
    m.key('overlay', true)
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.key('scene-preview')
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
  })
  it('the console switched off is silent and dark', () => {
    const m = mixer(open())
    m.edit((d) => { d.ui.popup = 'off' })
    const o = m.run()
    expect(o.l).toBe(0)
    expect(at(o.meters, CH1, 1)).toBe(0)
  })
  it('meters: inputs before the filters, outputs after [ON] (OM p.192)', () => {
    const m = mixer(open((d) => { d.channels[0].fader = -20; d.channels[0].dgain = -6 }))
    const o = m.run(200)
    expect(db(at(o.meters, CH1, 1) / 0.5)).toBeCloseTo(-6, 1)
    // the reports are taken before the fader; the engine adds it (audio/engine.ts)
    expect(db(at(o.meters, 204, 6) / 0.5)).toBeCloseTo(-26, 1)
    m.edit((d) => { d.stereos[0].on = false })
    expect(stateGains(m.state).out[204]).toBe(0)
  })

  it('FOLLOW: a PRE send follows [ON] from the factory, the fader and the DCAs when set to (OM p.219)', () => {
    const m = mixer(open((d) => { d.channels[0].sends.level[2] = 0; d.channels[0].sends.pre[2] = true; d.channels[0].fader = -10; d.channels[0].dca[0] = true; d.dcas[0].fader = -5; d.patch.outputs[4] = 'mix 3' }))
    m.jack(4)
    expect(db(m.run().l / 0.5)).toBeCloseTo(0, 1)
    m.edit((d) => { d.channels[0].sends.follow[2] = 1 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-10, 1)
    m.edit((d) => { d.channels[0].sends.follow[2] = 5 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-15, 1)
    m.edit((d) => { d.channels[0].on = false })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-15, 1)
    m.edit((d) => { d.channels[0].sends.follow[2] = 2 })
    expect(m.run().l).toBe(0)
  })
  it('DIRECT OUT at each of its points, with its level, [ON] and FOLLOW (OM p.211-212)', () => {
    const m = mixer(open((d) => {
      const c = d.channels[0]
      Object.assign(c, { dgain: -3, fader: -10 })
      c.dyn.forEach((x) => Object.assign(x, { on: true, type: 'LEGACY COMP', threshold: 0, ratio: 1, attack: 0, gain: -4 }))
      c.eq = { ...c.eq, on: true, type: 'LEGACY', lowShelf: true, bands: c.eq.bands.map((b, i) => ({ ...b, freq: i ? b.freq : 1000, gain: i ? 0 : -6 })) }
      c.direct.on = true
      d.patch.outputs[3] = 'dout 1'
    }))
    m.jack(3)
    const heard = DIRECT_POINTS.map((point) => { m.edit((d) => { d.channels[0].direct.point = point }); return db(m.run(120).l / 0.5) })
    ;[-3, -3, -9, -13, -17, -27, -27].forEach((v, i) => expect(heard[i]).toBeCloseTo(v, 0))
    m.edit((d) => { d.channels[0].direct = { on: true, level: -10, point: 'PRE FILTER', follow: 1 } })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-23, 0)
    m.edit((d) => { d.channels[0].direct.on = false })
    expect(m.run().l).toBe(0)
  })
  it('KEY IN SOURCE: a gate opened by another channel; the KEY IN FILTER takes what it hears; an input port can be the key', () => {
    const m = mixer(open((d) => {
      Object.assign(d.channels[0].dyn[0], { on: true, type: 'GATE', threshold: -20, range: -138, attack: 0, hold: 1, release: 5, keySrc: 'ch 2' })
      d.channels[1].toStereo = [false, false]
    }))
    expect(m.run(100).l).toBeLessThan(0.001)
    m.feed(1, 0.5)
    expect(m.run(100).l).toBeCloseTo(0.5, 2)
    m.edit((d) => { Object.assign(d.channels[0].dyn[0], { keyFilter: 'HPF', keyFreq: 1000 }) })
    expect(m.run(400).l).toBeLessThan(0.001)
    m.edit((d) => { Object.assign(d.channels[0].dyn[0], { keyFilter: '', keySrc: 'OMNI 2' }); d.patch.inputs[1] = '' })
    expect(m.run(100).l).toBeCloseTo(0.5, 2)
    m.feed(1, 0)
    expect(m.run(400).l).toBeLessThan(0.001)
  })
  it('KEY IN CUE puts the key signal in the phones (OM p.204)', () => {
    const m = mixer(open((d) => { d.channels[1].fader = -138; d.channels[0].dyn[1].keySrc = 'ch 2' }))
    m.feed(1, 0.25)
    m.edit((d) => { d.cue.key = 'ch 1|1' })
    expect(m.run().l).toBeCloseTo(0.25, 3)
    m.edit((d) => { d.cue.key = 'ch 1|0' })
    expect(m.run().l).toBeCloseTo(0.5, 3)
  })
  it('LCR: at CSR 100 % the centre plays STEREO B only, at 0 % STEREO A only (OM p.226)', () => {
    const m = mixer(open((d) => { d.channels[0].lcr = { on: true, send: true, csr: 100 }; d.patch.outputs.splice(0, 2, 'st a l', 'st b l') }))
    const both = () => [0, 1].map((k) => { m.jack(k); return m.run().l })
    expect(both()[0]).toBeCloseTo(0, 5)
    expect(both()[1]).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.channels[0].lcr.csr = 0 })
    expect(both()[0]).toBeCloseTo(0.5, 3)
    expect(both()[1]).toBeCloseTo(0, 5)
    m.edit((d) => { d.channels[0].lcr.send = false })
    expect(both()).toEqual([0, 0])
  })
  it('DELAY POINT: a POST FADER delay leaves PRE sends undelayed; every point delays the channel', () => {
    for (const point of DELAY_POINTS) {
      const m = mixer(open((d) => { d.channels[0].delay = { on: true, ms: 200, point }; d.channels[0].sends.level[2] = 0; d.channels[0].sends.pre[2] = true; d.patch.outputs.splice(0, 2, 'st a l', 'mix 3') }))
      m.jack(0)
      expect(m.run(24).l).toBe(0)
      m.jack(1)
      expect(m.run(24).l > 0.4).toBe(point === 'POST FADER')
      m.jack(0)
      expect(m.run(60).l).toBeCloseTo(0.5, 2)
    }
  })
  it('MUTE GROUP DIMMER LEVEL: a muted channel is turned down by it (OM p.236)', () => {
    const m = mixer(open((d) => { d.channels[0].muteGroups[1] = true; d.muteGroups[1] = true }))
    expect(m.run().l).toBe(0)
    m.edit((d) => { d.muteDimmer[1] = -20 })
    expect(db(m.run().l / 0.5)).toBeCloseTo(-20, 1)
  })
  it('RTA: a 1 kHz sine after the EQ stands at its level at 1 kHz', () => {
    const m = mixer(open((d) => { d.ui.graph.rta = true; d.ui.popup = 'ch/eq/1ch' }))
    m.sine(1000)
    const bars = rtaLevels(m.run(80).meters.waves[0], FS)
    const top = bars.indexOf(Math.max(...bars))
    expect(RTA_BANDS[top] / 1000).toBeCloseTo(1, 1)
    expect(Math.abs(bars[top] + 6)).toBeLessThan(1.5)
    expect(bars[top - 20]).toBeLessThan(-60)
  })

  // ---- the racks (OM p.246-297)

  /** RupertComp830 as a plain gain of `db`. */
  const amp = (d: Draft<Pm7State>, at: number, db: number, to: string, ver = 'STEREO') => {
    mountPlug(d, at, 'RupertComp830', ver, to)
    for (const k of d.rack.units[at].params.keys()) { setPlug(d, at, k, 'THRESHOLD', 0); setPlug(d, at, k, 'GAIN', db) }
  }
  const quiet = (d: Draft<Pm7State>) => { d.channels[0].fader = -20 }
  it('INSERT: heard at every point with [ON], not without; BYPASS passes through', () => {
    const m = mixer(open((d) => { quiet(d); amp(d, 0, 6, 'ins 0 0 ch 1') }))
    m.feed(0, 0.1)
    m.sine(1000)
    const dry = m.run(80).l
    for (const point of INSERT_POINTS) {
      m.edit((d) => { d.channels[0].insert[0] = true; d.channels[0].insertPoint[0] = point })
      expect(db(m.run(80).l / dry), point).toBeCloseTo(6, 0)
    }
    m.edit((d) => { d.rack.units[0].bypass[0] = true })
    expect(db(m.run(80).l / dry)).toBeCloseTo(0, 1)
  })
  it('INSERT blocks A-D and INSERT 1, 2 add up; outputs, STEREO and the monitor have them too', () => {
    const m = mixer(open((d) => {
      quiet(d)
      amp(d, 0, 6, 'ins 0 0 ch 1')
      amp(d, 3, 6, 'ins 0 3 ch 1')
      amp(d, 6, 6, 'ins 1 1 ch 1')
      amp(d, 9, 6, 'ins 0 0 st a')
      amp(d, 12, 6, 'ins 0 0 ph a')
      amp(d, 16, 6, 'ins 0 0 mon a')
    }))
    m.feed(0, 0.02)
    m.sine(1000)
    const dry = m.run(80).l
    m.edit((d) => { d.channels[0].insert[0] = true })
    expect(db(m.run(80).l / dry)).toBeCloseTo(12, 0)
    m.edit((d) => { d.channels[0].insert[1] = true })
    expect(db(m.run(80).l / dry)).toBeCloseTo(18, 0)
    m.edit((d) => { d.stereos[0].insert[0] = true })
    const o = m.run(80)
    expect(db(o.l / dry)).toBeCloseTo(24, 0)
    expect(db(o.r / dry)).toBeCloseTo(24, 0)
    m.edit((d) => { d.phones[0].insert = true })
    expect(db(m.run(80).r / dry)).toBeCloseTo(30, 0)
    m.edit((d) => { d.monitor.plug = 1 })
    expect(db(m.run(80).r / dry)).toBeCloseTo(24, 0)
    m.edit((d) => { d.phones[1].insert = true; setSource(d, { kind: 'plug', at: 12, side: 0 }, 'ins 0 0 ph b l'); setSource(d, { kind: 'plug', at: 12, side: 1 }, 'ins 0 0 ph b r') })
    expect(db(m.run(80).r / dry)).toBeCloseTo(30, 0)
    m.edit((d) => { d.monitor.plug = 0 })
    const mon = m.run(80).meters.taps[1]
    m.edit((d) => { d.monitor.insert[0] = true })
    expect(db(m.run(80).meters.taps[1] / mon)).toBeCloseTo(6, 0)
  })
  it('DIRECT OUT from POST ON has the inserts at POST ON, one from PRE FADER does not (OM p.29)', () => {
    const m = mixer(open((d) => { amp(d, 0, 6, 'ins 0 0 ch 1'); Object.assign(d.channels[0], { insert: [true, false], insertPoint: ['POST ON', 'PRE EQ'] }); Object.assign(d.channels[0].direct, { on: true, level: 0, point: 'POST ON' }); d.patch.outputs[0] = 'dout 1' }))
    m.feed(0, 0.1)
    m.sine(1000)
    m.jack(0)
    expect(db(m.run(80).l / 0.1)).toBeCloseTo(6, 0)
    m.edit((d) => { d.channels[0].direct.point = 'PRE FADER' })
    expect(db(m.run(80).l / 0.1)).toBeCloseTo(0, 0)
  })
  it('OUTBOARD: the insert goes out on its port and the channel plays what comes back (OM p.206-208)', () => {
    const m = mixer(open((d) => { d.channels[1].fader = -138; mountBoard(d, 0, 0, 'ch 1'); d.patch.outputs[0] = 'iout 0 0 ch 1'; d.rack.boards[0].in[0] = 'OMNI 2' }))
    m.feed(0, 0.5)
    m.feed(1, 0.1)
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.edit((d) => { d.channels[0].insert[0] = true })
    expect(m.run().l).toBeCloseTo(0.1, 3)
    const io = m.run().meters.rack.o0.io
    expect([io[0], io[2]].map((x) => Number(x.toFixed(2)))).toEqual([0.5, 0.1])
    m.jack(0)
    expect(m.run().l).toBeCloseTo(0.5, 3)
    m.phones()
    m.edit((d) => { d.rack.boards[0].in[0] = '' })
    expect(m.run().l).toBe(0)
  })
  it('a STEREO plug-in on two channels turns both down alike, a DUAL one each its own', () => {
    for (const ver of ['STEREO', 'DUAL']) {
      const m = mixer(open((d) => {
        mountPlug(d, 0, 'RupertComp830', ver)
        d.rack.units[0].params.forEach((_, k) => { setPlug(d, 0, k, 'THRESHOLD', -40); setPlug(d, 0, k, 'RATIO', 10) })
        setSource(d, { kind: 'plug', at: 0, side: 0 }, 'ins 0 0 ch 1')
        setSource(d, { kind: 'plug', at: 0, side: 1 }, 'ins 0 0 ch 2')
        d.channels[0].insert[0] = d.channels[1].insert[0] = true
        d.channels[0].fader = -138
      }))
      m.sine(1000)
      m.feed(1, 0.005)
      const o = m.run(200)
      if (ver === 'STEREO') expect(db(o.l / 0.005)).toBeLessThan(-15)
      else expect(db(o.l / 0.005)).toBeGreaterThan(-3)
    }
  })
  it('a reverb between a MIX and a channel: SEND in, the channel plays it, and it rings on', () => {
    const m = mixer(open((d) => {
      mountPlug(d, 0, 'REV-X', '')
      setSource(d, { kind: 'plug', at: 0, side: 0 }, 'mix 1')
      setSource(d, { kind: 'plug', at: 0, side: 1 }, 'mix 1')
      d.patch.inputs[4] = 'PLUG 1 L'
      d.channels[4].fader = 0
      d.channels[0].toStereo = [false, false]
      d.channels[0].sends.on[0] = true
      d.channels[0].sends.level[0] = 0
      d.mixes[0].fader = 0
    }))
    m.sine(500)
    const on = m.run(200)
    expect(on.l).toBeGreaterThan(0.01)
    expect(on.meters.rack['p0.0'].io[0]).toBeGreaterThan(0.1)
    m.feed(0, 0)
    expect(m.run(60).l).toBeGreaterThan(0.003)
    m.edit((d) => { d.channels[4].on = false })
    expect(m.run(60).l).toBe(0)
  })
  it('GEQ and PEQ in an insert; GEQ ON', () => {
    const m = mixer(open((d) => {
      quiet(d)
      mountGeq(d, 0, '31BandGEQ', 'ins 0 0 ch 1')
      d.channels[0].insert[0] = true
    }))
    m.sine(1000)
    const dry = m.run(80).l
    m.edit((d) => setBand(d, 0, 17, 10))
    expect(db(m.run(120).l / dry)).toBeCloseTo(10, 0)
    m.edit((d) => { d.rack.geq[0].on = false })
    expect(db(m.run(120).l / dry)).toBeCloseTo(0, 1)
    m.edit((d) => {
      mountGeq(d, 2, '8BandPEQ', 'ins 0 0 ch 1')
      Object.assign(d.rack.geq[2].peq!.bands[4], { freq: 1000, gain: -9 })
    })
    expect(db(m.run(120).l / dry)).toBeCloseTo(-9, 0)
  })
  it('Automixer: channels of one group share one gain; override and mute', () => {
    const m = mixer(open((d) => {
      mountAuto(d, 32)
      for (const i of [0, 1]) {
        setSource(d, { kind: 'auto', at: i, side: 0 }, `ins 0 0 ch ${i + 1}`)
        d.channels[i].insert[0] = true
        d.channels[i].insertPoint[0] = 'POST ON'
      }
    }))
    m.sine(1000)
    m.feed(1, 0.5)
    const o = m.run(300)
    expect(20 * Math.log10(o.meters.rack.a0.gr[0])).toBeCloseTo(-3, 1)
    m.edit((d) => { d.rack.auto.ch[1].mode = 'mute' })
    const one = m.run(300)
    expect(20 * Math.log10(one.meters.rack.a0.gr[0])).toBeCloseTo(0, 1)
    expect(one.meters.rack.a1.gr[0]).toBeLessThan(0.001)
    m.edit((d) => { d.rack.auto.mute[0] = true })
    expect(m.run(900).l).toBeLessThan(0.001)
  })
  it('CUE of a plug-in is heard in the phones', () => {
    const m = mixer(open((d) => {
      quiet(d)
      amp(d, 0, 6, 'ins 0 0 ch 1')
      d.channels[0].insert[0] = true
      insertUnit(d, 0, 0, 0, 'ch 1')
    }))
    m.sine(1000)
    m.feed(0, 0.1)
    m.edit((d) => { d.ui.rk.cue[0] = 'plug 0 0' })
    expect(db(m.run(80).l / 0.1)).toBeCloseTo(6, 0)
  })
})

describe('USB recorder', () => {
  const song = (l: number, r: number, n = FS): [Float32Array, Float32Array] => [new Float32Array(n).fill(l), new Float32Array(n).fill(r)]
  it('records what its inputs are patched to, after the GAIN, and hears it on CUE', () => {
    const m = mixer(open((d) => {
      d.channels[0].fader = -138
      d.patch.rec = ['dout 1', 'st a l']
      Object.assign(d.channels[0].direct, { on: true, point: 'PRE FADER' })
      d.recorder.gain[0] = -6
      d.ui.rk.cue[0] = 'usb in'
    }))
    m.run(40)
    m.send({ t: 'tape', record: true })
    const heard = m.run(100)
    m.send({ t: 'tape', record: false })
    const all = m.pieces()
    expect(all.at(-1)!.end).toBe(true)
    expect(all.reduce((n, x) => n + x.l.length, 0)).toBe(100 * Q)
    expect(all[0].l.at(-1)).toBeCloseTo(0.25, 2)
    expect(heard.l).toBeCloseTo(0.25, 2)
    expect(heard.meters.usb[0]).toBeCloseTo(0.25, 2)
  })
  it('plays a song into the channels it is patched to, pauses and says when it ended', () => {
    const m = mixer(open((d) => {
      d.patch.inputs[0] = 'USB 1'
      d.patch.inputs[1] = 'USB 2'
      d.channels[0].pan = -63
      d.channels[1].pan = 63
      d.recorder.gain[1] = -6
    }))
    m.send({ t: 'tape', song: song(0.4, 0.2, 200 * Q), play: true })
    const o = m.run(100)
    expect(o.r / o.l).toBeCloseTo(0.5, 2)
    expect(o.meters.usb[2]).toBeCloseTo(0.2, 2)
    m.send({ t: 'tape', play: false })
    expect(m.run(60).l).toBeCloseTo(0, 3)
    expect(m.run(40).meters.tape).toEqual({ pos: 100 * Q, ended: false })
    m.send({ t: 'tape', play: true })
    m.run(130)
    expect(m.run(40).meters.tape.pos).toBe(200 * Q)
  })
})

it('an RPio622 on TWINLANe: its INPUT 1 plays a channel, its OUTPUT 1 what is patched there', () => {
  const start = produce(createPm7State(), (d) => {
    d.racks = [{ unit: 1, psuA: true, psuB: true, v48: true }]
    d.patch.inputs[0] = 'RPIO 1'
    d.patch.twin[0] = 'st a l'
    d.channels[0].fader = 0
    d.stereos[0].fader = 0
  })
  const m = mixer(start, ['M1.1', 'M1.2'])
  m.jack(156)
  expect(m.run().l).toBeGreaterThan(0.2)
  m.edit((d) => { d.channels[0].on = false })
  expect(m.run().l).toBeLessThan(0.001)
  m.edit((d) => { d.channels[0].on = true; d.racks = [] })
  expect(m.run().l).toBeLessThan(0.001)
  m.edit((d) => { d.racks = structuredClone(start.racks); d.io.twin['M1:RY1'] = false })
  expect(m.run().l).toBeLessThan(0.001)
  m.edit((d) => { d.io.twin['M1:RY1'] = true })
  expect(m.run().l).toBeGreaterThan(0.1)
  // the rack's card settings in the I/O RACK window (OM p.117-119) are heard: RY16-ML-SILK Ø, RY16-DA Ø and GAIN
  const was = m.run().tail.at(-1)!
  m.edit((d) => { d.io.in['RPIO 1'] = { ...portIn(), invert: true } })
  expect(m.run().tail.at(-1)! / was).toBeCloseTo(-1, 2)
  m.edit((d) => { d.io.in['RPIO 1'] = portIn(); d.io.out[156] = { ...portOut(), invert: true, trim: -6 } })
  expect(m.run().tail.at(-1)! / was).toBeCloseTo(-0.501, 2)
  // the other ports have head amps too: their windows show their meters
  expect(portGains('pm7-1', start, [])).toMatchObject({ 'M1.2': -6, 'pm7-1:IN1': -6, 'M1.1': start.channels[0].gain })
})

describe('I/O rack and CS1 port settings', () => {
  const two = (fn: (d: Draft<Pm7State>) => void = () => {}) => produce(createPm7State(), (d) => { d.patch.inputs[0] = 'OMNI 1'; d.patch.inputs[1] = 'OMNI 2'; for (const c of [0, 1]) { d.channels[c].fader = 0; d.channels[c].pan = c ? 63 : -63; d.channels[c].eq.on = false } d.patch.outputs[0] = 'st a l'; d.patch.outputs[1] = 'st a r'; fn(d) })
  const level = (m: ReturnType<typeof mixer>, jack: number) => { m.jack(jack); return m.run() }
  it('Ø of a port turns its signal round; its HPF takes the lows', () => {
    const m = mixer(two())
    m.sine(40)
    m.jack(0)
    const flat = m.run(200)
    m.edit((d) => { d.io.in['OMNI 1'] = { ...portIn(), hpf: { on: true, freq: 400 } } })
    const cut = m.run(200)
    const pk = (r: typeof flat) => Math.max(...r.tail.map(Math.abs))
    expect(pk(cut)).toBeLessThan(pk(flat) * 0.05)
  })
  it('M/S makes L = M + S and R = M − S', () => {
    const m = mixer(two((d) => { d.io.in['OMNI 1'] = { ...portIn(), ms: true, sGain: 0 } }))
    m.feed(1, 0.25)
    const dc = (r: { tail: number[] }) => r.tail.at(-1)!
    const l = dc(level(m, 0))
    const r = dc(level(m, 1))
    expect(l / r).toBeCloseTo(3, 1)
    m.edit((d) => { d.io.in['OMNI 1']!.sGain = -96 })
    expect(dc(level(m, 0)) / dc(level(m, 1))).toBeCloseTo(1, 2)
  })
  it('an output jack has its own delay, Ø and gain', () => {
    const m = mixer(two())
    m.jack(0)
    const was = m.run().tail.at(-1)!
    m.edit((d) => { d.io.out[0] = { ...portOut(), invert: true, trim: -6 } })
    expect(m.run().tail.at(-1)! / was).toBeCloseTo(-0.501, 2)
    m.edit((d) => { d.io.out[0] = { ...portOut(), delay: { on: true, ms: 100 } } })
    m.run(100)
    m.feed(0, 0)
    // 100 ms = 37.5 blocks: the sound still stands after 20, not after 60
    expect(Math.abs(m.run(20).tail.at(-1)!)).toBeGreaterThan(0.01)
    expect(Math.abs(m.run(40).tail.at(-1)!)).toBeLessThan(0.001)
  })
})

describe('USB and rack ports outside the channels', () => {
  const song = (): [Float32Array, Float32Array] => [new Float32Array(FS * 2).fill(0.5), new Float32Array(FS * 2).fill(0.5)]
  it('DIRECT IN and the RTA hear the USB recorder', () => {
    const m = mixer(produce(createPm7State(), (d) => { d.monitor.directIn[0] = { port: 'USB 1', side: 'L' }; d.monitor.defines[0][0] = 'din 1'; d.monitor.defines[0][1] = ''; d.rta.src = ['USB 1', '']; d.rta.cue = 'OFF'; d.ui.graph.rta = true; d.patch.outputs[0] = 'mon a l' }))
    m.jack(0)
    m.send({ t: 'tape', song: song(), play: true })
    expect(Math.abs(m.run().tail.at(-1)!)).toBeGreaterThan(0.1)
  })
  it('KEY IN SOURCE hears the USB recorder', () => {
    const m = mixer(produce(createPm7State(), (d) => { d.patch.inputs[0] = 'OMNI 1'; d.channels[0].fader = 0; d.channels[0].dyn[0].on = true; d.channels[0].dyn[0].keySrc = 'USB 1'; d.channels[0].dyn[0].range = -138; d.patch.outputs[0] = 'st a l' }))
    m.jack(0)
    const shut = Math.abs(m.run(400).tail.at(-1)!)
    m.send({ t: 'tape', song: song(), play: true })
    expect(Math.abs(m.run(100).tail.at(-1)!)).toBeGreaterThan(shut * 20)
  })
})
