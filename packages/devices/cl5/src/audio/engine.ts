// The CL5's mixing engine (mixWorklet.ts), built in the context of the shared audio engine
// (@audiovibe/engine): it sums the Rio inputs the source plays into (the engine's `tracks`, one per
// source track, plugged into the Rio input `routing` says) into the buses with the gains of
// model/signalPath.ts. The computer's speakers play its `speakers` taps: the console's PHONES output
// or the stage the panel listens to (audioBridge.ts). After the Rio inputs the mixing engine takes
// the console's own sources (model/consoleSources.ts): the oscillator (oscWorklet.ts) and the
// TALKBACK jack, played by the computer's microphone.

import { createStore } from 'zustand/vanilla'
import { engineGraph, MeterPoint, rioMeters, routing, SAMPLE_RATE, startEngine, trackInputs, transport } from '@audiovibe/engine'
import mixWorkletUrl from './mixWorklet.ts?worker&url'
import oscWorkletUrl from './oscWorklet.ts?worker&url'
import type { FromMixWorklet, MixOptions, SparseRow, StageGains, ToMixWorklet } from './mixWorklet'
import type { ReverbSettings } from './reverbDsp'
import { designEq, type EqParams } from './eqDsp'
import type { ToOscWorklet } from './oscWorklet'
import type { OscParams } from './oscillatorDsp'
import { BUS_IDS, CONSOLE_SOURCES, FX_WET_SOURCES, NODE_IDS } from '../model/consoleSources'
import { RIO3224_D } from '../model/dante'

// The source player and the Rio input meters are the engine's; the screens read them from here.
export {
  pause,
  play,
  rioMeters,
  seekBy,
  seekTo,
  setAudioBase,
  setHeadAmpGains as setRioGains,
  setLoop,
  stop,
  transport,
  type TransportState,
} from '@audiovibe/engine'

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

let ctx: AudioContext | null = null
let mix: AudioWorkletNode | null = null
let osc: AudioWorkletNode | null = null
let oscParams: OscParams | null = null
/** TALKBACK jack: the microphone → TALKBACK LEVEL → AD (decision 45). */
let micGain: GainNode | null = null
let micGainValue = 1
let micWanted = false
let micAsked = false
let started = false
/** The CL5's outputs to the computer's speakers (full range, subs): 0 while it is closed (the engine keeps running). */
let outGains: GainNode[] = []

/** Off while the console is closed in audiovibe studio: the CL5 is silent, the engine and the source go on. */
let active = true
export function setAudioActive(on: boolean): void {
  active = on
  if (ctx) for (const g of outGains) g.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.01)
}

/** Start the shared engine and build the console's mixer in its context. Safe to call more than once. */
export async function initAudio(): Promise<void> {
  if (started) return
  started = true
  await startEngine()
  const g = engineGraph()
  if (!g) return
  try {
    ctx = g.ctx
    const tracks = transport.getState().channels.length
    await ctx.audioWorklet.addModule(mixWorkletUrl)
    // Mixer inputs: the source tracks, then the console sources (OSC L, OSC R, TB IN); the
    // reverbs of the 8 EFFECT racks are made inside the mixer (mixWorklet.ts)
    mix = new AudioWorkletNode(ctx, 'console-mix', {
      numberOfInputs: tracks + CONSOLE_SOURCES.length,
      numberOfOutputs: 2,
      outputChannelCount: [2, 2],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { inputs: tracks + CONSOLE_SOURCES.length, reverbs: FX_WET_SOURCES.length / 2, nodes: NODE_IDS.length, buses: BUS_IDS.length } satisfies MixOptions,
    })
    mix.port.onmessage = (e: MessageEvent<FromMixWorklet>) => {
      updateBusMeters(e.data.peaks)
      updateTapMeters(e.data.taps)
      updateNodeMeters(e.data.nodes)
    }
    for (let i = 0; i < tracks; i++) g.tracks.connect(mix, i, i)
    await startOscillator(ctx, mix)
    if (micWanted) void connectMic()
    // Output 0 full range into the speakers, output 1 into the subs' low-pass path (the engine's)
    outGains = [ctx.createGain(), ctx.createGain()]
    outGains.forEach((gain, k) => {
      gain.gain.value = active ? 1 : 0
      mix!.connect(gain, k)
      gain.connect(k === 0 ? g.main : g.sub)
    })
    pushMix()
    // The panel's cables move a track to another Rio input
    routing.subscribe(pushMix)
  } catch (err) {
    console.error('Console mixer failed to start', err)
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
  // Worklet input t carries track t, which plays into the Rio input the panel's cables say
  // (`routing`); the console sources follow (their columns come after the Rio inputs,
  // model/consoleSources.ts), then the reverb sound of each EFFECT rack, L and R (made in the mixer),
  // and every other column (console sources, reverbs, nodes) keeps its order after them.
  const tracks = transport.getState().channels.length
  const n = RIO3224_D.inputs
  const tracksOf: number[][] = Array.from({ length: n }, () => [])
  trackInputs().forEach((input, t) => input && tracksOf[input - 1]?.push(t))
  const shift = tracks - n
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

/** TALKBACK LEVEL knob gain (model/frontPanel.ts talkbackLevelGain). */
export function setTalkbackGain(gain: number): void {
  micGainValue = gain
  if (micGain && ctx) micGain.gain.setTargetAtTime(gain, ctx.currentTime, 0.02)
}

// ---- meters ----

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
