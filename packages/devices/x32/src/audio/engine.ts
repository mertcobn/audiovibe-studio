// The X32's mixer in the shared audio engine (@audiovibe/engine): the engine plays the source into the
// X32's inputs (preamp gain and AD per port, "x32-1:IN5"), this mixer worklet mixes them (x32Worklet.ts)
// and plays the phones or the listened stage on the computer's speakers.

import { createStore } from 'zustand/vanilla'
import { engineGraph, feeds, listening, listenRows, MAX_FEEDS, MeterPoint, routing, SAMPLE_RATE, setPortGains, setSoundHold, startEngine } from '@audiovibe/engine'
import workletUrl from './x32Worklet.ts?worker&url'
import { fxRuns, inputsOf, nodeProcs, portGains, portUnity, stateGains } from './params'
import { N_JACKS, N_NODES, type FromX32Worklet, type NodeProc, type ToX32Worklet, type X32Peaks } from './protocol'
import { OUTPUT_JACKS } from '../layout'
import { x32Live } from '../live'

/** Meter levels, dBFS (ballistics of the engine's meters); gate/comp gain reduction in dB (≤ 0). */
export interface X32Meters {
  stripIn: number[]
  nodes: number[]
  gate: number[]
  comp: number[]
  jacks: number[]
  main: [number, number]
  /** The solo bus L/R (M/C SOLO meter while anything is soloed). */
  solo: [number, number]
  /** USB recorder input and player output, L/R. */
  rec: [number, number]
  play: [number, number]
}

export const x32Meters = createStore<X32Meters>(() => ({ stripIn: [], nodes: [], gate: [], comp: [], jacks: [], main: [-Infinity, -Infinity], solo: [-Infinity, -Infinity], rec: [-Infinity, -Infinity], play: [-Infinity, -Infinity] }))

/** The USB recorder's listener for recorded audio and the player's position (usb.ts). */
let usbListener: ((m: FromX32Worklet) => void) | null = null
export function onUsbMessage(cb: ((m: FromX32Worklet) => void) | null): void {
  usbListener = cb
}

/** A message to the mixer for the USB recorder/player; false: the mixer is not running. */
export function postUsb(m: Extract<ToX32Worklet, { t: 'usbRec' | 'usbPlay' }>, transfer: Transferable[] = []): boolean {
  if (!node) return false
  node.port.postMessage(m, transfer)
  return true
}

/** The mixer's sample rate (the engine's). */
export const x32SampleRate = (): number => ctx?.sampleRate ?? SAMPLE_RATE

/** The engine's AudioContext (decodes files for the USB player), or null before it starts. */
export const x32Context = (): AudioContext | null => ctx

let node: AudioWorkletNode | null = null
let ctx: AudioContext | null = null
let outs: GainNode[] = []
let started = false
let analyser: AnalyserNode | null = null
let fftBuf: Float32Array<ArrayBuffer> | null = null
let active = false
/** What the worklet already has, per node. */
let sentProc: string[] = []

function post(m: ToX32Worklet) {
  node?.port.postMessage(m)
}

/** Start the shared engine and build the X32's mixer in its context. Safe to call more than once. */
export async function startX32Audio(): Promise<void> {
  active = true
  if (started) {
    setOutputs()
    pushAll()
    return
  }
  started = true
  await startEngine()
  const g = engineGraph()
  if (!g) return
  try {
    ctx = g.ctx
    await ctx.audioWorklet.addModule(workletUrl)
    node = new AudioWorkletNode(ctx, 'x32-mix', {
      numberOfInputs: MAX_FEEDS,
      numberOfOutputs: 3,
      outputChannelCount: [2, 2, 1],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { inputs: MAX_FEEDS },
    })
    node.port.onmessage = (e: MessageEvent<FromX32Worklet>) => {
      if (e.data.t === 'meters') updateMeters(e.data)
      else usbListener?.(e.data)
    }
    for (let i = 0; i < MAX_FEEDS; i++) g.tracks.connect(node, i, i)
    outs = [ctx.createGain(), ctx.createGain()]
    outs.forEach((gain, k) => {
      gain.gain.value = active ? 1 : 0
      node!.connect(gain, k)
      gain.connect(k === 0 ? g.main : g.sub)
    })
    sentProc = []
    sentFx = []
    pushAll()
    routing.subscribe(pushInputs)
    listening.subscribe(pushListen)
    x32Live.subscribe((s, old) => {
      if (s.state !== old.state || s.deviceId !== old.deviceId) pushState()
    })
  } catch (err) {
    console.error('X32 mixer failed to start', err)
  }
}

/** Silences the X32 (another mixer plays, or the workspace closed); its ports lose their gains. */
export function stopX32Audio(): void {
  active = false
  setOutputs()
  setPortGains('x32', {})
  setSoundHold('x32-meters', false)
  setSoundHold('x32-osc', false)
}

function setOutputs() {
  if (ctx) for (const g of outs) g.gain.setTargetAtTime(active ? 1 : 0, ctx.currentTime, 0.01)
}

function pushAll() {
  pushInputs()
  pushState()
  pushListen()
}

function pushInputs() {
  const id = x32Live.getState().deviceId
  const state = x32Live.getState().state
  if (!node || !id || !state) return
  post({ t: 'inputs', ...inputsOf(id, feeds().map((f) => f.port), state) })
}

let sentSources = ''
let sentFx: string[] = []

let lastId: string | null = null

function pushState() {
  const { deviceId, state } = x32Live.getState()
  const sources = state ? [...state.strips.map((c) => c.source), ...state.routing.userIn, ...state.routing.userOut, ...state.routing.xlr, state.ui.power].join() : ''
  if (deviceId !== lastId || sources !== sentSources) {
    lastId = deviceId
    sentSources = sources
    pushInputs()
  }
  if (!state || !deviceId) return
  if (active) setPortGains('x32', portGains(deviceId, state), portUnity(deviceId, state))
  setSoundHold('x32-osc', active && state.osc.on)
  if (!node) return
  const procs = nodeProcs(state, SAMPLE_RATE)
  const changed: (NodeProc | null)[] = procs.map((p, k) => {
    const key = JSON.stringify(p)
    if (sentProc[k] === key) return null
    sentProc[k] = key
    return p
  })
  if (changed.some((p) => p)) post({ t: 'proc', nodes: changed })
  const runs = fxRuns(state, SAMPLE_RATE).map((r, k) => {
    const key = JSON.stringify(r)
    if (sentFx[k] === key) return null
    sentFx[k] = key
    return r
  })
  if (runs.some((r) => r)) post({ t: 'fx', slots: runs })
  post({ t: 'gains', gains: stateGains(state, SAMPLE_RATE) })
}

/** The listened stage: each listener hears the X32 jack its cable is plugged into (OUT 15, AUX OUT 2…). */
function pushListen() {
  const { hear, listeners } = listening.getState()
  const jacks = Object.fromEntries(OUTPUT_JACKS.map((j, k) => [j, Array.from({ length: N_JACKS }, (_, i) => (i === k ? 1 : 0))]))
  const rows = listenRows(listeners, jacks, N_JACKS)
  post({ t: 'listen', hear, rows: [rows.main[0], rows.main[1], rows.sub[0], rows.sub[1]] })
}

const points = { in: new MeterPoint(), nodes: new MeterPoint(), jacks: new MeterPoint(), main: new MeterPoint(), solo: new MeterPoint(), gate: new MeterPoint(), comp: new MeterPoint(), rec: new MeterPoint(), play: new MeterPoint() }

function updateMeters(m: X32Peaks) {
  if (!active) return
  const now = performance.now()
  const prev = x32Meters.getState()
  const level = (p: MeterPoint, peaks: number[], old: number[]) => {
    const fall = p.fall(now)
    return peaks.map((v, k) => p.level(k, v, old[k] ?? -Infinity, now, fall))
  }
  // gain reduction falls back to 0 dB like a meter falls
  const gr = (p: MeterPoint, gains: number[], old: number[]) => {
    const fall = p.fall(now)
    return gains.map((g, k) => Math.min(0, -p.level(k, g > 0 ? 1 / g : 1e9, -(old[k] ?? 0), now, fall, false)))
  }
  const next: X32Meters = {
    stripIn: level(points.in, m.stripIn, prev.stripIn),
    nodes: level(points.nodes, m.nodes, prev.nodes),
    gate: gr(points.gate, m.gate, prev.gate),
    comp: gr(points.comp, m.comp, prev.comp),
    jacks: level(points.jacks, m.jacks, prev.jacks),
    main: level(points.main, m.mainOut, prev.main) as [number, number],
    solo: level(points.solo, m.solo ?? [0, 0], prev.solo) as [number, number],
    rec: level(points.rec, m.rec, prev.rec) as [number, number],
    play: level(points.play, m.play, prev.play) as [number, number],
  }
  x32Meters.setState(next)
  const lit = (v: number) => v > -Infinity
  setSoundHold('x32-meters', next.nodes.some(lit) || next.jacks.some(lit))
}

export { N_NODES }

/** The RTA's bands (UM 5.19: 100, from 20 Hz to 20 kHz) and their centres. */
export const RTA_BANDS = 100
export const RTA_FREQS = Array.from({ length: RTA_BANDS }, (_, i) => 20 * Math.pow(1000, i / (RTA_BANDS - 1)))
/** A full scale sine reads 0 dB: half of it is in the negative frequencies (6 dB) and the analyser's
 * Blackman window takes 7.5 dB. */
const RTA_CAL = 13.6

/** Band levels, dBFS, from the analyser's bins (dB). Low bands are narrower than a bin: read between two. */
export function bandsOf(bins: ArrayLike<number>, binHz: number): number[] {
  const half = Math.pow(1000, 0.5 / (RTA_BANDS - 1))
  return RTA_FREQS.map((f) => {
    const lo = f / half / binHz
    const hi = (f * half) / binHz
    const at = f / binHz
    const k = Math.min(bins.length - 2, Math.floor(at))
    let m = bins[k] + (bins[k + 1] - bins[k]) * (at - k)
    if (!Number.isFinite(m)) m = -Infinity
    for (let b = Math.ceil(lo); b <= hi && b < bins.length; b++) m = Math.max(m, bins[b])
    return m + RTA_CAL
  })
}

/** The RTA's levels now: what the worklet sends to output 2 (params.ts rtaTap). */
export function rtaBands(): number[] | null {
  if (!ctx || !node || !active) return null
  if (!analyser) {
    analyser = ctx.createAnalyser()
    analyser.fftSize = 8192
    analyser.smoothingTimeConstant = 0.6
    node.connect(analyser, 2)
    fftBuf = new Float32Array(analyser.frequencyBinCount)
  }
  analyser.getFloatFrequencyData(fftBuf!)
  return bandsOf(fftBuf!, ctx.sampleRate / analyser.fftSize)
}
