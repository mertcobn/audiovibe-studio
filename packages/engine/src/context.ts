// The shared audio engine of audiovibe studio (spec §6.1-6.2, plan 3b): one AudioContext while a
// workspace is open, the source player (the site's 26 tracks) playing into the inputs of every Rio
// on the network (head amp + AD, rioWorklet.ts), and the computer's speakers. A mixer device
// (the CL5) builds its own mixing graph in this context: it reads the feeds from `tracks`
// (one output per feed, `routing` says which track goes to which port, "Y<unit>.<input>") and plays
// its computer output into `main` and `sub`.

import { createStore } from 'zustand/vanilla'
import workletUrl from './rioWorklet.ts?worker&url'
import type { FromWorklet, ToWorklet } from './rioWorklet'
import { MeterPoint } from './meters'
import { headAmpFactor, seekPosition, toBlocks, type SourceChannel, type SourceList } from './source'
import { fetchCached, pruneSoundCaches, soundCacheName } from './soundCache'

/** The files are 44.1 kHz; running the context at the same rate avoids resampling on decode. */
export const SAMPLE_RATE = 44100

/**
 * Mixer outputs of the source: one per place a track is plugged into (a track split to two Rios is
 * two feeds). 26 tracks through a splitter to two Rios are 52.
 */
export const MAX_FEEDS = 64

/** An input a source track is plugged into: "Y1.5" (Rio UNIT ID 1, input 5) or "OMNI3" (the mixer's OMNI IN 3). */
export type Port = string
export const rioPort = (unit: number, input: number): Port => `Y${unit}.${input}`

/** One place a track plays into. */
export interface Feed {
  track: number
  port: Port
}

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
 * Where the source tracks are plugged in: feed k (the mixer's input k) plays `track` into `port`.
 * Set by the panel from the project's cables; until then each track plays into its `channels.json`
 * input of Rio Y1. At most MAX_FEEDS.
 */
export const routing = createStore<{ feeds: Feed[] | null }>(() => ({ feeds: null }))

/** The feeds: the panel's cables, or `channels.json` into Rio Y1. */
export function feeds(): Feed[] {
  return routing.getState().feeds ?? transport.getState().channels.map((c, track) => ({ track, port: rioPort(1, c.input) }))
}

export function setFeeds(list: Feed[]): void {
  routing.setState({ feeds: list.slice(0, MAX_FEEDS) })
  pushMap()
}

/**
 * Levels for the meters, dBFS: `inputs` per port (Rio inputs after head amp and AD), `ports` other
 * points a mixer measures (the CL5 writes its rack and oscillator ports here).
 */
export const rioMeters = createStore<{ inputs: Record<Port, number>; ports: Record<string, number> }>(() => ({ inputs: {}, ports: {} }))

/** Output jack levels, dBFS, by jack ("Y1.OUT3", "OMNIOUT2"): the mixer writes them, the Rios' LEDs read them. */
export const rioOutMeters = createStore<{ jacks: Record<string, number> }>(() => ({ jacks: {} }))

/**
 * The computer's speakers play this much lower, like the amplifier of a PA or a headphone amp: 26
 * tracks at 0 dB would clip the sound card. The meters show the real levels.
 */
const SPEAKER_TRIM = 0.2

/**
 * A powered subwoofer's own low-pass: the subs play only the lows. Two 12 dB/oct Butterworth stages
 * (24 dB/oct) at 100 Hz, a common sub crossover. A site estimate, not console data.
 */
const SUB_CROSSOVER_HZ = 100
const SUB_FILTER_STAGES = 2

/** Tracks decoded at the same time while loading. */
const DECODE_AT_ONCE = 4

export interface EngineGraph {
  ctx: AudioContext
  /** MAX_FEEDS mono outputs, one per feed (after the head amp and AD of the input it is plugged into). */
  tracks: AudioWorkletNode
  /** The computer's speakers: full range, and the subs' low-pass path. */
  main: AudioNode
  sub: AudioNode
}

let graph: EngineGraph | null = null
let starting: Promise<void> | null = null
/** Head amp gain (dB) of each port. */
let gainDb: Record<Port, number> = {}

/** Where the 26 source tracks are served from (audiovibe studio: /cl5/audio/). */
let audioBase = '/cl5/audio/'
export function setAudioBase(base: string): void {
  audioBase = base.endsWith('/') ? base : `${base}/`
}

/** Off while no workspace is open: no sound, and clicks do not wake it. */
let active = true
export function setEngineActive(on: boolean): void {
  active = on
  const ctx = graph?.ctx
  if (!ctx) return
  if (on && ctx.state === 'suspended') void ctx.resume()
  if (!on && ctx.state === 'running') void ctx.suspend()
}

/** Browsers start audio only after a user gesture: called from the first click. */
export function resumeEngine(): void {
  if (active && graph && graph.ctx.state === 'suspended') void graph.ctx.resume()
}

export function engineGraph(): EngineGraph | null {
  return graph
}

function send(m: ToWorklet, transfer: Transferable[] = []) {
  graph?.tracks.port.postMessage(m, transfer)
}

/**
 * Create the audio graph and start loading the source tracks. Resolves when the graph is built
 * (the tracks keep loading); safe to call more than once.
 */
export function startEngine(): Promise<void> {
  starting ??= build()
  return starting
}

async function build(): Promise<void> {
  try {
    const list = (await (await fetch(`${audioBase}channels.json`)).json()) as SourceList
    const channels = list.channels
    transport.setState({ status: 'loading', total: channels.length, channels })

    const ctx = new AudioContext({ sampleRate: SAMPLE_RATE })
    if (!active) void ctx.suspend()
    await ctx.audioWorklet.addModule(workletUrl)
    const tracks = new AudioWorkletNode(ctx, 'rio-input', {
      numberOfInputs: 0,
      numberOfOutputs: MAX_FEEDS,
      outputChannelCount: Array<number>(MAX_FEEDS).fill(1),
      processorOptions: { tracks: channels.length, outputs: MAX_FEEDS },
    })
    tracks.port.onmessage = (e: MessageEvent<FromWorklet>) => {
      const m = e.data
      if (m.t === 'pos') transport.setState({ position: m.frame / SAMPLE_RATE })
      else if (m.t === 'end') transport.setState({ playing: false })
      else updateMeters(m.peaks)
    }
    const speakers = ctx.createGain()
    speakers.gain.value = SPEAKER_TRIM
    speakers.connect(ctx.destination)
    // The subs' path: their own crossover, then the same speakers
    const sub = ctx.createGain()
    let last: AudioNode = sub
    for (let k = 0; k < SUB_FILTER_STAGES; k++) {
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = SUB_CROSSOVER_HZ
      lp.Q.value = Math.SQRT1_2
      last.connect(lp)
      last = lp
    }
    last.connect(speakers)
    graph = { ctx, tracks, main: speakers, sub }
    send({ t: 'loop', on: transport.getState().loop })
    pushMap()
    window.addEventListener('pointerdown', resumeEngine, { capture: true })
    const cacheName = soundCacheName(list.version)
    void pruneSoundCaches(cacheName)
    void load(ctx, channels, cacheName)
  } catch (err) {
    console.error('Audio engine failed to start', err)
    transport.setState({ status: 'error' })
  }
}

/**
 * Download everything at once (from the browser's cache after the first visit, soundCache.ts);
 * decode a few at a time (each track is kept as 16-bit blocks).
 */
async function load(ctx: AudioContext, channels: SourceChannel[], cacheName: string): Promise<void> {
  try {
    const downloads = channels.map((c) => fetchCached(`${audioBase}${c.file}`, cacheName))
    // A failed download is reported once, by the decode loop below.
    for (const d of downloads) d.catch(() => {})
    let longest = 0
    let loaded = 0
    let next = 0
    const decodeNext = async (): Promise<void> => {
      while (next < channels.length) {
        const i = next++
        const audio = await ctx.decodeAudioData(await downloads[i])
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

// ---- Rio head amps ----

/** Head amp gain (dB) of each port the mixer controls ("Y1.5", "OMNI3"); a port without one is silent. */
export function setHeadAmpGains(gains: Record<Port, number>): void {
  gainDb = gains
  pushGains()
}

/** Which track each output plays, then the gains. */
function pushMap() {
  if (!graph) return
  const list = feeds()
  send({ t: 'map', tracks: Array.from({ length: MAX_FEEDS }, (_, k) => list[k]?.track ?? -1) })
  pushGains()
}

function pushGains() {
  const { channels } = transport.getState()
  if (!graph || !channels.length) return
  const list = feeds()
  send({
    t: 'gain',
    factors: Array.from({ length: MAX_FEEDS }, (_, k) => {
      const f = list[k]
      const c = f && channels[f.track]
      return c ? headAmpFactor(gainDb[f.port] ?? -Infinity, c.refGain) : 0
    }),
  })
}

// ---- meters ----

const rioMeter = new MeterPoint()

/** Meter slot of each port (the meter keeps its ballistics per slot). */
const meterSlot = new Map<Port, number>()

function updateMeters(peaks: number[]) {
  const now = performance.now()
  const fall = rioMeter.fall(now)
  const list = feeds()
  const prev = rioMeters.getState().inputs
  const inputs: Record<Port, number> = {}
  peaks.forEach((p, k) => {
    const f = list[k]
    if (!f) return
    let slot = meterSlot.get(f.port)
    if (slot === undefined) meterSlot.set(f.port, (slot = meterSlot.size))
    const v = rioMeter.level(slot, p, prev[f.port] ?? -Infinity, now, fall)
    inputs[f.port] = Math.max(inputs[f.port] ?? -Infinity, v)
  })
  rioMeters.setState({ inputs })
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
