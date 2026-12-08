// Audio engine: the source player feeding the Rio3224-D inputs (rioWorklet.ts) and the
// console mixing engine (mixWorklet.ts) that sums them into the buses with the gains of
// model/signalPath.ts. The computer's speakers play the `speakers` taps: the console's PHONES
// output (monitorPath.ts) or the virtual stage (model/stage.ts). After the source tracks the
// mixing engine takes the console's own sources (model/consoleSources.ts): the oscillator
// (oscWorklet.ts) and the TALKBACK jack, played by the computer's microphone.

import { createStore } from 'zustand/vanilla'
import workletUrl from './rioWorklet.ts?worker&url'
import mixWorkletUrl from './mixWorklet.ts?worker&url'
import oscWorkletUrl from './oscWorklet.ts?worker&url'
import type { FromWorklet, ToWorklet } from './rioWorklet'
import type { FromMixWorklet, MixOptions, SparseRow, StageGains, ToMixWorklet } from './mixWorklet'
import type { ReverbSettings } from './reverbDsp'
import { designEq, type EqParams } from './eqDsp'
import type { ToOscWorklet } from './oscWorklet'
import type { OscParams } from './oscillatorDsp'
import { BUS_IDS, CONSOLE_SOURCES, FX_WET_SOURCES, NODE_IDS } from '../model/consoleSources'
import { RIO3224_D } from '../model/dante'
import { headAmpFactor, meterBallistics, METER_FALL_DB_PER_S, OVER_HOLD_MS, seekPosition, toBlocks, type SourceChannel, type SourceList } from './source'

/** The files are 44.1 kHz; running the context at the same rate avoids resampling on decode. */
const SAMPLE_RATE = 44100

export interface TransportState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  loaded: number
  total: number
  channels: SourceChannel[]
  playing: boolean
  loop: boolean
  /** Seconds. */
  position: number
  duration: number
}

/** Source player state. The source plays from the start, in a loop, as soon as audio is allowed. */
export const transport = createStore<TransportState>(() => ({
  status: 'idle',
  loaded: 0,
  total: 0,
  channels: [],
  playing: true,
  loop: true,
  position: 0,
  duration: 0,
}))

/**
 * Levels of what an input channel can be patched to, for the meters, dBFS: `levels` the Rio3224-D
 * inputs after head amp and AD (index 0 = input 1), `ports` the rack inputs and outputs
 * (FXIN1L, FX1L…, measured by the mixer, model/rackPath.ts) and the oscillator outputs at their
 * LEVEL ("OSC L", "OSC R", model/oscillator.ts).
 */
export const rioMeters = createStore<{ levels: number[]; ports: Record<string, number> }>(() => ({ levels: [], ports: {} }))

/**
 * Bus levels for the output meters, dBFS: levels[bus][point], buses in the order of
 * signalPath.ts BUS_IDS, points PRE EQ, PRE FADER, POST ON.
 */
export const busMeters = createStore<{ levels: StageGains[] }>(() => ({ levels: [] }))

/**
 * Levels of every mixer node (model/nodeGraph.ts), dBFS: levels[2k] PRE EQ and levels[2k + 1] POST EQ
 * of node k (NODE_IDS order), before the channel's digital gain. The input meters read them after
 * the EQ (PRE FADER, POST ON) and the EQ windows' IN/OUT meters (meter.ts).
 */
export const nodeMeters = createStore<{ levels: number[] }>(() => ({ levels: [] }))
/**
 * Output jack levels of the Rio3224-D, dBFS, index 0 = jack 1 (model/outputPorts.ts). The console
 * has no meter for them; the stage speakers' SIGNAL lamps read them.
 */
export const rioOutMeters = createStore<{ levels: number[] }>(() => ({ levels: [] }))

/** OMNI OUT 1-8 jack levels, dBFS, for the stage speakers' SIGNAL lamps. */
export const omniOutMeters = createStore<{ levels: number[] }>(() => ({ levels: [] }))

/** CUE L/R and MONITOR L/R/C levels, dBFS (monitorPath.ts), for the CUE and MONITOR meters. */
export const monitorMeters = createStore<{ cue: number[]; monitor: number[] }>(() => ({ cue: [], monitor: [] }))

/**
 * The computer's speakers play this much lower, like the amplifier of a PA or a headphone
 * amp: 26 tracks at 0 dB would clip the sound card. The meters show the real levels.
 */
const SPEAKER_TRIM = 0.2

/**
 * A powered subwoofer's own low-pass: the stage subs play only the lows. Two 12 dB/oct Butterworth
 * stages (24 dB/oct) at 100 Hz, a common sub crossover. A site estimate, not console data.
 */
const SUB_CROSSOVER_HZ = 100
const SUB_FILTER_STAGES = 2

/** Tracks decoded at the same time while loading. */
const DECODE_AT_ONCE = 4

let ctx: AudioContext | null = null
let rio: AudioWorkletNode | null = null
let mix: AudioWorkletNode | null = null
let osc: AudioWorkletNode | null = null
let oscParams: OscParams | null = null
/** TALKBACK jack: the microphone → TALKBACK LEVEL → AD (decision 45). */
let micGain: GainNode | null = null
let micGainValue = 1
let micWanted = false
let micAsked = false
let started = false
let gainDb: number[] = []

function send(m: ToWorklet, transfer: Transferable[] = []) {
  rio?.port.postMessage(m, transfer)
}

/** Where the 26 source tracks are served from. audiovibe studio serves them under /cl5/audio/. */
let audioBase = `${import.meta.env.BASE_URL}audio/`
export function setAudioBase(base: string): void {
  audioBase = base.endsWith('/') ? base : `${base}/`
}

/** Off while the console's tab is closed in audiovibe studio: no sound, and clicks elsewhere do not wake it. */
let active = true
export function setAudioActive(on: boolean): void {
  active = on
  if (!ctx) return
  if (on && ctx.state === 'suspended') void ctx.resume()
  if (!on && ctx.state === 'running') void ctx.suspend()
}

/** Create the audio graph and load the source tracks. Safe to call more than once. */
export async function initAudio(): Promise<void> {
  if (started) return
  started = true
  try {
    const list = (await (await fetch(`${audioBase}channels.json`)).json()) as SourceList
    const channels = list.channels
    transport.setState({ status: 'loading', total: channels.length, channels })

    ctx = new AudioContext({ sampleRate: SAMPLE_RATE })
    await ctx.audioWorklet.addModule(workletUrl)
    rio = new AudioWorkletNode(ctx, 'rio-input', {
      numberOfInputs: 0,
      numberOfOutputs: channels.length,
      outputChannelCount: channels.map(() => 1),
      processorOptions: { tracks: channels.length },
    })
    rio.port.onmessage = (e: MessageEvent<FromWorklet>) => {
      const m = e.data
      if (m.t === 'pos') transport.setState({ position: m.frame / SAMPLE_RATE })
      else if (m.t === 'end') transport.setState({ playing: false })
      else updateMeters(m.peaks)
    }
    await ctx.audioWorklet.addModule(mixWorkletUrl)
    // Mixer inputs: the source tracks, then the console sources (OSC L, OSC R, TB IN); the
    // reverbs of the 8 EFFECT racks are made inside the mixer (mixWorklet.ts)
    mix = new AudioWorkletNode(ctx, 'console-mix', {
      numberOfInputs: channels.length + CONSOLE_SOURCES.length,
      numberOfOutputs: 2,
      outputChannelCount: [2, 2],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { inputs: channels.length + CONSOLE_SOURCES.length, reverbs: FX_WET_SOURCES.length / 2, nodes: NODE_IDS.length, buses: BUS_IDS.length } satisfies MixOptions,
    })
    mix.port.onmessage = (e: MessageEvent<FromMixWorklet>) => {
      updateBusMeters(e.data.peaks)
      updateTapMeters(e.data.taps)
      updateNodeMeters(e.data.nodes)
    }
    channels.forEach((_, i) => rio!.connect(mix!, i, i))
    await startOscillator(ctx, mix)
    if (micWanted) void connectMic()
    const speakers = ctx.createGain()
    speakers.gain.value = SPEAKER_TRIM
    mix.connect(speakers, 0)
    // Output 1: the stage subs, through their own crossover (model/stage.ts)
    let sub: AudioNode = mix
    for (let k = 0; k < SUB_FILTER_STAGES; k++) {
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = SUB_CROSSOVER_HZ
      lp.Q.value = Math.SQRT1_2
      if (k === 0) mix.connect(lp, 1)
      else sub.connect(lp)
      sub = lp
    }
    sub.connect(speakers)
    speakers.connect(ctx.destination)
    send({ t: 'loop', on: transport.getState().loop })
    pushGains()
    pushMix()

    // Download everything at once. Decode a few at a time: the browser decodes each on its own
    // thread, and only a few full-size float buffers live at once (a track is kept as 16-bit blocks).
    const downloads = channels.map((c) => fetch(`${audioBase}${c.file}`).then((r) => r.arrayBuffer()))
    // A failed download is reported once, by the decode loop below.
    for (const d of downloads) d.catch(() => {})
    const c = ctx
    let longest = 0
    let loaded = 0
    let next = 0
    const decodeNext = async (): Promise<void> => {
      while (next < channels.length) {
        const i = next++
        const audio = await c.decodeAudioData(await downloads[i])
        const blocks = toBlocks(audio.getChannelData(0))
        const buffers = blocks.map((b) => (b ? b.buffer : null))
        send({ t: 'track', index: i, blocks: buffers, length: audio.length }, buffers.filter((b) => b !== null))
        longest = Math.max(longest, audio.length)
        transport.setState({ loaded: ++loaded, duration: longest / SAMPLE_RATE })
      }
    }
    await Promise.all(Array.from({ length: DECODE_AT_ONCE }, decodeNext))
    transport.setState({ status: 'ready' })
    if (transport.getState().playing) send({ t: 'play' })
  } catch (err) {
    console.error('Audio source failed to load', err)
    transport.setState({ status: 'error' })
  }
}

/**
 * The oscillator is not needed for the source to play: if its worklet fails to load (an older
 * browser), the console still sounds and only the oscillator stays silent.
 */
async function startOscillator(c: AudioContext, m: AudioWorkletNode): Promise<void> {
  try {
    await c.audioWorklet.addModule(oscWorkletUrl)
    osc = new AudioWorkletNode(c, 'console-oscillator', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [1, 1] })
    osc.connect(m, 0, mixInput('OSC L'))
    osc.connect(m, 1, mixInput('OSC R'))
    pushOsc()
  } catch (err) {
    console.error('Oscillator failed to load', err)
    osc = null
  }
}

/** Browsers start audio only after a user gesture: call from the first click. */
export function resumeAudio(): void {
  if (active && ctx && ctx.state === 'suspended') void ctx.resume()
}

// ---- console mix ----

/** The mixer's processing nodes (model/nodeGraph.ts): input rows, running order, HPF/EQ settings. */
export interface MixGraph {
  rows: (number[] | null)[]
  order: number[]
  eq: EqParams[]
}
let mixGraph: MixGraph = { rows: [], order: [], eq: [] }
/** The EQ settings last sent per node (JSON), so only changed filters are designed and sent. */
let sentEq: string[] = []
let mixStages: StageGains[] = []
/** Measured mixes besides the buses, each row per Rio input; `speakers` L/R are played. */
export interface MixTaps {
  rioOut: number[][]
  omniOut: number[][]
  cue: number[][]
  monitor: number[][]
  speakers: [number[], number[]]
  /** The stage subs, played through the low-pass. */
  subs: [number[], number[]]
  /** Rack inputs and outputs (model/rackPath.ts RACK_METER_PORTS) and the oscillator outputs (OSC_PORTS), measured only. */
  rackPorts: string[]
  rack: number[][]
}
let mixTaps: MixTaps = { rioOut: [], omniOut: [], cue: [], monitor: [], speakers: [[], []], subs: [[], []], rackPorts: [], rack: [] }
/** The reverb of each EFFECT rack: settings and input row per Rio input (model/rackPath.ts reverbFeeds), or null. */
export type MixReverbs = ({ settings: ReverbSettings; row: number[] } | null)[]
let mixReverbs: MixReverbs = []

/**
 * The console model as the mixer runs it, rows over the model's columns (model/consoleSources.ts):
 * the nodes, the output stage of each bus, the taps and the reverbs.
 */
export function setMix(graph: MixGraph, stages: StageGains[], taps: MixTaps, reverbs: MixReverbs = []): void {
  mixGraph = graph
  mixStages = stages
  mixTaps = taps
  mixReverbs = reverbs
  pushMix()
}

function pushMix() {
  if (!mix) return
  const { channels } = transport.getState()
  // Worklet input i carries track i, which plays into Rio input channels[i].input; the console
  // sources follow (their columns come after the Rio inputs, model/consoleSources.ts), then the
  // reverb sound of each EFFECT rack, L and R (made in the mixer).
  // and every other column (console sources, reverbs, nodes) keeps its order after them.
  const n = RIO3224_D.inputs
  const tracksOf: number[][] = Array.from({ length: n }, () => [])
  channels.forEach((c, t) => tracksOf[c.input - 1]?.push(t))
  const shift = channels.length - n
  const byRow = (row: number[] | null): SparseRow => {
    const out: SparseRow = []
    if (!row) return out
    for (let m = 0; m < row.length; m++) {
      const g = row[m]
      if (g === 0) continue
      if (m >= n) out.push(m + shift, g)
      else for (const t of tracksOf[m]) out.push(t, g)
    }
    return out
  }
  const byTrack = (rows: number[][]) => rows.map(byRow)
  mix.port.postMessage({ t: 'nodes', rows: mixGraph.rows.map(byRow), order: mixGraph.order } satisfies ToMixWorklet)
  // only the filters that changed are designed and sent
  const designs = mixGraph.eq.map((p, k) => {
    const key = JSON.stringify(p)
    if (sentEq[k] === key) return null
    sentEq[k] = key
    return designEq(SAMPLE_RATE, p)
  })
  if (designs.some((d) => d)) mix.port.postMessage({ t: 'eq', designs } satisfies ToMixWorklet)
  mix.port.postMessage({ t: 'stages', stages: mixStages } satisfies ToMixWorklet)
  const { rioOut, omniOut, cue, monitor, speakers, subs, rack } = mixTaps
  const rows = [...rioOut, ...omniOut, ...cue, ...monitor, ...speakers, ...subs]
  const k = rows.length
  const play = [k - 4, k - 3, k - 2, k - 1]
  // Rack taps last: the played taps keep their place
  rows.push(...rack)
  mix.port.postMessage({ t: 'taps', taps: byTrack(rows), play } satisfies ToMixWorklet)
  mix.port.postMessage({ t: 'reverbs', reverbs: mixReverbs.map((r) => (r ? { settings: r.settings, row: byRow(r.row) } : null)) } satisfies ToMixWorklet)
}

// ---- oscillator ----

/** Waveform settings of the oscillator (RM p117-118); its levels and ASSIGN are mixer gains. */
export function setOscillator(params: OscParams): void {
  oscParams = params
  pushOsc()
}

function pushOsc() {
  if (osc && oscParams) osc.port.postMessage({ t: 'params', params: oscParams } satisfies ToOscWorklet)
}

/** Mixer input of a console source: after the source tracks. */
function mixInput(src: (typeof CONSOLE_SOURCES)[number]): number {
  return transport.getState().channels.length + CONSOLE_SOURCES.indexOf(src)
}

// ---- talkback ----

/** The computer's microphone on the TALKBACK jack: 'none' until talkback asks for it. */
export const talkbackMic = createStore<{ status: 'none' | 'asking' | 'on' | 'denied' }>(() => ({ status: 'none' }))

/**
 * Plug the computer's microphone into the TALKBACK jack (decision 45): asks the browser once.
 * TALKBACK LEVEL is its gain, then the AD clips at 0 dBFS. The browser's echo canceller stays on
 * (speakers near the mic feed back); its gain control is off so the knob sets the level.
 */
export async function connectMic(): Promise<void> {
  micWanted = true
  if (!ctx || !mix || micAsked) return
  micAsked = true
  talkbackMic.setState({ status: 'asking' })
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } })
    const src = ctx.createMediaStreamSource(stream)
    micGain = ctx.createGain()
    micGain.channelCount = 1
    micGain.channelCountMode = 'explicit'
    micGain.gain.value = micGainValue
    // AD: hard clip at 0 dBFS (a WaveShaper clamps its input to -1…1)
    const ad = ctx.createWaveShaper()
    ad.curve = new Float32Array([-1, 1])
    src.connect(micGain).connect(ad).connect(mix, 0, mixInput('TB IN'))
    talkbackMic.setState({ status: 'on' })
  } catch (err) {
    console.warn('Talkback mic not available', err)
    talkbackMic.setState({ status: 'denied' })
  }
}

/** TALKBACK LEVEL knob gain (model/stage.ts talkbackLevelGain). */
export function setTalkbackGain(gain: number): void {
  micGainValue = gain
  if (micGain && ctx) micGain.gain.setTargetAtTime(gain, ctx.currentTime, 0.02)
}

// ---- meters ----

/** A meter's level from the peaks of one report: ballistics and OVER hold (source.ts). */
class MeterPoint {
  private last = 0
  /** Per meter: time until which a clip keeps the meter at OVER. */
  private overUntil: number[] = []

  /** dB the meter falls since the last report. */
  fall(now: number): number {
    const f = (Math.min(now - this.last, 200) / 1000) * METER_FALL_DB_PER_S
    this.last = now
    return f
  }

  /** `over`: a clip holds the meter at OVER (not for levels the meters offset later). */
  level(k: number, peak: number, prev: number, now: number, fall: number, over = true): number {
    const db = peak > 0 ? 20 * Math.log10(peak) : -Infinity
    if (over && db >= 0) this.overUntil[k] = now + OVER_HOLD_MS
    return (this.overUntil[k] ?? 0) > now ? 0 : meterBallistics(prev, db, fall)
  }
}

const rioMeter = new MeterPoint()

function updateMeters(peaks: number[]) {
  const now = performance.now()
  const fall = rioMeter.fall(now)
  const { channels } = transport.getState()
  const prev = rioMeters.getState().levels
  const levels: number[] = Array(RIO3224_D.inputs).fill(-Infinity)
  peaks.forEach((p, i) => {
    const input = channels[i]?.input
    if (!input) return
    levels[input - 1] = rioMeter.level(input - 1, p, prev[input - 1] ?? -Infinity, now, fall)
  })
  rioMeters.setState({ levels })
}

const busMeter = new MeterPoint()

function updateBusMeters(peaks: StageGains[]) {
  const now = performance.now()
  const fall = busMeter.fall(now)
  const prev = busMeters.getState().levels
  const levels = peaks.map((pts, b) => pts.map((p, k) => busMeter.level(b * 3 + k, p, prev[b]?.[k] ?? -Infinity, now, fall)) as StageGains)
  busMeters.setState({ levels })
}

const nodeMeter = new MeterPoint()

function updateNodeMeters(peaks: number[]) {
  const now = performance.now()
  const fall = nodeMeter.fall(now)
  const prev = nodeMeters.getState().levels
  nodeMeters.setState({ levels: peaks.map((p, k) => nodeMeter.level(k, p, prev[k] ?? -Infinity, now, fall, false)) })
}

const tapMeter = new MeterPoint()
let tapLevels: number[] = []

/** Tap peaks in the order of pushMix(): Rio jacks, OMNI OUT jacks, CUE L/R, MONITOR L/R/C, speakers, subs, rack ports. */
function updateTapMeters(peaks: number[]) {
  const now = performance.now()
  const fall = tapMeter.fall(now)
  tapLevels = peaks.map((p, k) => tapMeter.level(k, p, tapLevels[k] ?? -Infinity, now, fall))
  const a = mixTaps.rioOut.length
  const o = a + mixTaps.omniOut.length
  const b = o + mixTaps.cue.length
  rioOutMeters.setState({ levels: tapLevels.slice(0, a) })
  omniOutMeters.setState({ levels: tapLevels.slice(a, o) })
  monitorMeters.setState({ cue: tapLevels.slice(o, b), monitor: tapLevels.slice(b, b + mixTaps.monitor.length) })
  const r = b + mixTaps.monitor.length + 4 // speakers and subs
  rioMeters.setState({ ports: Object.fromEntries(mixTaps.rackPorts.map((p, k) => [p, tapLevels[r + k] ?? -Infinity])) })
}

// ---- transport ----

export function play(): void {
  transport.setState({ playing: true })
  if (transport.getState().status === 'ready') send({ t: 'play' })
}

export function pause(): void {
  transport.setState({ playing: false })
  send({ t: 'pause' })
}

/** Stop: pause and go back to the start. */
export function stop(): void {
  pause()
  seekTo(0)
}

export function seekTo(seconds: number): void {
  const { duration } = transport.getState()
  const s = seekPosition(seconds, 0, duration)
  transport.setState({ position: s })
  send({ t: 'seek', frame: s * SAMPLE_RATE })
}

export function seekBy(delta: number): void {
  const { position, duration } = transport.getState()
  seekTo(seekPosition(position, delta, duration))
}

export function setLoop(on: boolean): void {
  transport.setState({ loop: on })
  send({ t: 'loop', on })
}

// ---- Rio3224-D head amps ----

/** Head amp gain (dB) of each Rio input, index 0 = input 1. */
export function setRioGains(gains: number[]): void {
  gainDb = gains
  pushGains()
}

function pushGains() {
  const { channels } = transport.getState()
  if (!channels.length || !gainDb.length) return
  send({ t: 'gain', factors: channels.map((c) => headAmpFactor(gainDb[c.input - 1] ?? -Infinity, c.refGain)) })
}
