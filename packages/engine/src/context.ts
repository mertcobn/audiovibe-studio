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
import { feedFactor, seekPosition, toBlocks, type SourceChannel, type SourceList } from './source'
import { fetchCached, pruneSoundCaches, soundCacheName } from './soundCache'
import { idleGate } from './idle'
import { OwnedValues } from './ports'
import { buildStage, rioStage, type StageNodes } from './rioOut'
import type { PacketTrack } from './stream/packets'
import type { FromStream, StreamInput, ToStream } from './stream/protocol'
import type { FromDaw, ToDaw } from './daw/protocol'

/** The files are 44.1 kHz; running the context at the same rate avoids resampling on decode. */
export const SAMPLE_RATE = 44100

/**
 * Mixer outputs of the source: one per place a track is plugged into (a track split to two Rios is
 * two feeds). 26 tracks through a splitter to two Rios are 52; an upload has up to 144 tracks (two
 * CL5s' 72 inputs).
 */
export const MAX_FEEDS = 144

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
  /** The Rio output stage (rioOut.ts): a mixer connects its stage output (STAGE_MAX channels) here. */
  stage: AudioNode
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

/** A decoded track, as the worklet keeps it: 16-bit blocks (`toBlocks`), null for silence. */
export interface TrackData {
  blocks: (ArrayBuffer | null)[]
  length: number
}

/**
 * Tracks the page gives itself instead of the site's files (the user's uploads, or none for a silent
 * source). `key` names the list: the same key is not loaded again. `load` gives null for a missing track.
 */
export interface TrackSource {
  key: string
  channels: SourceChannel[]
  /** 16-bit blocks, or compressed packets (played only where the stream worker runs). */
  load: (index: number) => Promise<TrackData | PacketTrack | null>
  /** Live (the DAW plugin): the channels sound from startDaw, nothing is loaded or played. */
  live?: boolean
}

const isPackets = (t: TrackData | PacketTrack): t is PacketTrack => 'codec' in t

/** null: the site's tracks from `audioBase`. */
let custom: TrackSource | null = null
/** What the worklet holds now (or is loading). */
let loadedKey: string | null = null
/** The page's own tracks the worklet holds, in order (file → length in frames); null: the site's files. */
let held: { file: string; length: number }[] | null = null
/** A seek asked for while loading: done once the length is known. */
let pendingSeek: number | null = null
/** Bumped on every new source: a load of an older one stops. */
let generation = 0

/** Plays these tracks (or, with null, the site's): replaces what is loaded once the engine runs. */
export function setSource(src: TrackSource | null): void {
  custom = src
  if (graph) void loadSource()
}

/**
 * The audio runs while a workspace is open and something sounds: the source plays, a meter still
 * falls, or a mixer holds it (setSoundHold). Otherwise the AudioContext rests (idle.ts, roadmap B6).
 */
const gate = idleGate({
  run: () => {
    const ctx = graph?.ctx
    if (ctx && ctx.state === 'suspended') void ctx.resume()
  },
  rest: () => {
    const ctx = graph?.ctx
    if (ctx && ctx.state === 'running') void ctx.suspend()
  },
})
gate.set({ active: true, playing: transport.getState().playing })
transport.subscribe((s, prev) => {
  if (s.playing !== prev.playing) gate.set({ playing: s.playing })
})

/** Off while no workspace is open: no sound, and clicks do not wake it. */
export function setEngineActive(on: boolean): void {
  gate.set({ active: on })
}

/**
 * Something besides the source sounds or may sound (a mixer's oscillator, talkback, a reverb tail or
 * its meters still falling): keeps the audio running while the source is paused.
 */
export function setSoundHold(key: string, on: boolean): void {
  gate.hold(key, on)
}

/** Browsers start audio only after a user gesture: called from the first click. */
export function resumeEngine(): void {
  if (gate.wanted() && graph && graph.ctx.state === 'suspended') void graph.ctx.resume()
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
    // 'playback': the browser's larger output buffer. With a DAW (or anything busy) beside it, the default
    // smallest buffer misses its deadline now and then and crackles; ~20 ms more latency is not heard here.
    const ctx = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'playback' })
    if (!gate.wanted()) void ctx.suspend()
    await ctx.audioWorklet.addModule(workletUrl)
    const tracks = new AudioWorkletNode(ctx, 'rio-input', {
      numberOfInputs: 0,
      numberOfOutputs: MAX_FEEDS,
      outputChannelCount: Array<number>(MAX_FEEDS).fill(1),
      processorOptions: { tracks: 0, outputs: MAX_FEEDS },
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
    const stage: StageNodes = buildStage(ctx, speakers, sub, tracks)
    const applyStage = () => stage.apply(rioStage.getState(), Array.from({ length: MAX_FEEDS }, (_, k) => feeds()[k]?.port ?? ''))
    rioStage.subscribe(applyStage)
    routing.subscribe(applyStage)
    applyStage()
    graph = { ctx, tracks, main: speakers, sub, stage: stage.input }
    send({ t: 'loop', on: transport.getState().loop })
    pushMap()
    window.addEventListener('pointerdown', resumeEngine, { capture: true })
    await setupStream(tracks)
    resumeDaw()
    void loadSource()
  } catch (err) {
    console.error('Audio engine failed to start', err)
    transport.setState({ status: 'error' })
  }
}

/** Loads the current source into the worklet, unless it holds it already. */
async function loadSource(): Promise<void> {
  const ctx = graph?.ctx
  if (!ctx) return
  const key = custom ? `tracks:${custom.key}` : `files:${audioBase}`
  if (key === loadedKey) return
  loadedKey = key
  const gen = ++generation
  if (custom?.live) {
    send({ t: 'clear' })
    held = null
    pendingSeek = null
    transport.setState({ status: 'ready', loaded: 0, total: 0, channels: custom.channels, position: 0, duration: 0 })
    pushGains()
    return
  }
  const live = () => gen === generation
  // Where to be once loaded: the place asked for (a project's own), else where the song was.
  const want = pendingSeek ?? transport.getState().position
  if (stream) return streamSource(stream, gen, live, want)
  try {
    let channels: SourceChannel[]
    let loadOne: (i: number) => Promise<TrackData | null>
    /** Tracks already in the worklet: a channel added or removed loads only what is new, and the song plays on. */
    let kept: number[] = []
    if (custom) {
      channels = custom.channels
      const src = custom
      // Without the stream worker compressed tracks cannot play (they are made only where it runs).
      loadOne = async (i) => {
        const t = await src.load(i)
        return t && !isPackets(t) ? t : null
      }
      const before = held ?? []
      const from = channels.map((c) => before.findIndex((h) => h.file === c.file))
      if (held && from.some((i) => i >= 0)) send({ t: 'reorder', from })
      else send({ t: 'clear' })
      kept = held ? from.map((i) => (i >= 0 ? before[i].length : -1)) : channels.map(() => -1)
      held = channels.map((c, k) => ({ file: c.file, length: Math.max(0, kept[k]) }))
    } else {
      send({ t: 'clear' })
      held = null
      const base = audioBase
      transport.setState({ status: 'loading', loaded: 0, total: 0, channels: [], position: 0, duration: 0 })
      const list = (await (await fetch(`${base}channels.json`)).json()) as SourceList
      channels = list.channels
      // Download everything at once (from the browser's cache after the first visit, soundCache.ts);
      // decode a few at a time.
      const cacheName = soundCacheName(list.version)
      void pruneSoundCaches(cacheName)
      const downloads = channels.map((c) => fetchCached(`${base}${c.file}`, cacheName))
      // A failed download is reported once, by the decode loop below.
      for (const d of downloads) d.catch(() => {})
      loadOne = async (i) => {
        const audio = await ctx.decodeAudioData(await downloads[i])
        const blocks = toBlocks(audio.getChannelData(0))
        return { blocks: blocks.map((b) => (b ? b.buffer : null)), length: audio.length }
      }
      kept = channels.map(() => -1)
    }
    if (!live()) return
    const longest = kept.reduce((a, b) => Math.max(a, b), 0)
    const loaded = kept.filter((l) => l >= 0).length
    const position = Math.min(transport.getState().position, longest / SAMPLE_RATE)
    transport.setState({ status: 'loading', loaded, total: channels.length, channels, position, duration: longest / SAMPLE_RATE })
    // Starting over (nothing kept): go back to `want` once the length is known.
    if (!kept.some((l) => l >= 0)) pendingSeek = want
    pushMap()
    await load(channels, kept, loadOne, live)
  } catch (err) {
    if (!live()) return
    // Asking for the same source again tries again.
    loadedKey = null
    console.error('Audio source failed to load', err)
    transport.setState({ status: 'error' })
  }
}

/** Load the missing tracks (kept[i] < 0) a few at a time (each is kept as 16-bit blocks) and hand them to the worklet. */
async function load(channels: SourceChannel[], kept: number[], loadOne: (i: number) => Promise<TrackData | null>, live: () => boolean): Promise<void> {
  let longest = kept.reduce((a, b) => Math.max(a, b), 0)
  let loaded = kept.filter((l) => l >= 0).length
  const todo = channels.map((_, i) => i).filter((i) => kept[i] < 0)
  let next = 0
  const loadNext = async (): Promise<void> => {
    while (next < todo.length && live()) {
      const i = todo[next++]
      const track = await loadOne(i)
      if (!live()) return
      if (track) {
        const buffers = track.blocks
        send({ t: 'track', index: i, blocks: buffers, length: track.length }, buffers.filter((b) => b !== null))
        longest = Math.max(longest, track.length)
        if (held?.[i]) held[i].length = track.length
      }
      transport.setState({ loaded: ++loaded, duration: longest / SAMPLE_RATE })
    }
  }
  await Promise.all(Array.from({ length: DECODE_AT_ONCE }, loadNext))
  if (!live()) return
  transport.setState({ status: 'ready' })
  if (pendingSeek !== null) seekTo(pendingSeek)
  if (transport.getState().playing) send({ t: 'play' })
}

// ---- streaming (stream/worker.ts, roadmap B4) ----

/** The stream worker, where the browser has WebCodecs: it feeds the worklet, the main thread only hands it files. */
let stream: Worker | null = null
/** The browser decodes AAC with WebCodecs: the site's m4a files stream; otherwise they are decoded whole here. */
let streamAac = false
/** Replies to 'source', by generation. */
const needWaiters = new Map<number, (indices: number[]) => void>()
/** The song's length is known for this generation (meta arrived). */
let metaGen = -1

async function setupStream(node: AudioWorkletNode): Promise<void> {
  if (typeof Worker === 'undefined' || typeof AudioDecoder === 'undefined' || typeof MessageChannel === 'undefined') return
  try {
    const w = new Worker(new URL('./stream/worker.ts', import.meta.url), { type: 'module' })
    const ch = new MessageChannel()
    node.port.postMessage({ t: 'port', port: ch.port1 } satisfies ToWorklet, [ch.port1])
    w.postMessage({ t: 'port', port: ch.port2 } satisfies ToStream, [ch.port2])
    w.postMessage({ t: 'loop', on: transport.getState().loop } satisfies ToStream)
    w.onmessage = (e: MessageEvent<FromStream>) => fromStream(e.data)
    streamAac = await AudioDecoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: SAMPLE_RATE, numberOfChannels: 1 })
      .then((r) => !!r.supported, () => false)
    stream = w
  } catch (err) {
    console.warn('Audio stream worker not available', err)
  }
}

function fromStream(m: FromStream) {
  if (m.t === 'need') {
    needWaiters.get(m.gen)?.(m.indices)
    needWaiters.delete(m.gen)
    return
  }
  if (m.gen !== generation) return
  if (m.t === 'meta') {
    metaGen = m.gen
    const longest = m.lengths.reduce((a, b) => Math.max(a, b), 0)
    transport.setState({ duration: longest / SAMPLE_RATE })
    if (m.failed.length) console.warn('Audio source: tracks not loaded', m.failed)
    if (m.lengths.length && m.failed.length === m.lengths.length) {
      loadedKey = null
      transport.setState({ status: 'error' })
      return
    }
    if (pendingSeek !== null) {
      const s = seekPosition(pendingSeek, 0, longest / SAMPLE_RATE)
      pendingSeek = null
      transport.setState({ position: s })
      send({ t: 'seek', frame: s * SAMPLE_RATE })
    }
    if (transport.getState().playing) send({ t: 'play' })
  } else if (m.t === 'progress') {
    const tr = transport.getState()
    if (tr.status !== 'loading' || metaGen !== m.gen) return
    if (m.loaded >= m.total) transport.setState({ status: 'ready', loaded: tr.total })
    else transport.setState({ loaded: Math.round((m.loaded / Math.max(1, m.total)) * tr.total) })
  }
}

/** An mp4/m4a file ('ftyp' box first): anything else the browser decodes whole. */
const isMp4 = (b: ArrayBuffer) => b.byteLength > 8 && String.fromCharCode(...new Uint8Array(b, 4, 4)) === 'ftyp'

/** Load a source through the stream worker: it keeps what it holds, asks for the rest. */
async function streamSource(w: Worker, gen: number, live: () => boolean, want: number): Promise<void> {
  try {
    const post = (m: ToStream, transfer: Transferable[] = []) => w.postMessage(m, transfer)
    let channels: SourceChannel[]
    let input: (i: number) => Promise<StreamInput>
    if (custom) {
      const src = custom
      channels = src.channels
      input = async (i) => {
        const t = await src.load(i)
        if (!t) return null
        if (isPackets(t)) return { kind: 'packets', track: t }
        return { kind: 'pcm', blocks: t.blocks, length: t.length }
      }
    } else {
      const base = audioBase
      transport.setState({ status: 'loading', loaded: 0, total: 0, channels: [], position: 0, duration: 0 })
      const list = (await (await fetch(`${base}channels.json`)).json()) as SourceList
      channels = list.channels
      const cacheName = soundCacheName(list.version)
      void pruneSoundCaches(cacheName)
      const ctx = graph!.ctx
      input = async (i) => {
        const bytes = await fetchCached(`${base}${channels[i].file}`, cacheName)
        if (streamAac && isMp4(bytes)) return { kind: 'mp4', bytes }
        // No AAC in WebCodecs here: decoded whole by the browser, then streamed from 16-bit blocks.
        const audio = await ctx.decodeAudioData(bytes)
        const blocks = toBlocks(audio.getChannelData(0))
        return { kind: 'pcm', blocks: blocks.map((b) => (b ? b.buffer : null)), length: audio.length }
      }
    }
    if (!live()) return
    const ids = channels.map((c) => (custom ? `u:${c.file}` : `s:${audioBase}${c.file}`))
    const need = await new Promise<number[]>((resolve) => {
      needWaiters.set(gen, resolve)
      post({ t: 'source', gen, ids })
    })
    if (!live()) return
    const keptSome = need.length < channels.length
    transport.setState({ status: 'loading', loaded: 0, total: channels.length, channels, ...(keptSome ? {} : { position: 0, duration: 0 }) })
    if (!keptSome) pendingSeek = want
    pushMap()
    // Site files: all downloads at once (from the cache after the first visit); decoding a few at a time.
    const at = streamAac || custom ? need.length : DECODE_AT_ONCE
    let next = 0
    let failed = false
    const one = async (): Promise<void> => {
      while (next < need.length && live()) {
        const i = need[next++]
        let data: StreamInput = null
        try {
          data = await input(i)
        } catch (err) {
          console.error('Audio source: track failed', channels[i]?.file, err)
          failed = true
        }
        if (!live()) return
        const transfer: Transferable[] = !data ? [] : data.kind === 'mp4' ? [data.bytes] : data.kind === 'packets' ? [data.track.bytes] : data.blocks.filter((b): b is ArrayBuffer => b !== null)
        post({ t: 'track', gen, index: i, input: data }, transfer)
      }
    }
    await Promise.all(Array.from({ length: Math.max(1, at) }, one))
    if (failed && live() && !custom) loadedKey = null // asking for the site's sounds again tries again
  } catch (err) {
    if (!live()) return
    loadedKey = null
    console.error('Audio source failed to load', err)
    transport.setState({ status: 'error' })
  }
}

// ---- Rio head amps ----

/** Head amp gain (dB) of each port the mixer controls ("Y1.5", "OMNI3"); a port without one is silent. */
export function setHeadAmpGains(gains: Record<Port, number>): void {
  setPortGains('default', gains)
}

const owners = new OwnedValues()
const unityOwners = new OwnedValues()
/** Gain (dB, Rio scale) at which a port passes a live source unchanged (feedFactor). */
let liveUnity: Record<Port, number> = {}

/**
 * Head amp gain (dB, Rio scale) of the ports one device sets itself (an X32's own inputs, "x32-1:IN5"),
 * besides the CL5's (setHeadAmpGains): one never drops the other's. An empty record removes the owner's.
 * `unity`: per port, the gain at which the DAW's sound passes unchanged (none: the source's refGain).
 */
export function setPortGains(owner: string, gains: Record<Port, number>, unity: Record<Port, number> = {}): void {
  gainDb = owners.set(owner, gains)
  liveUnity = unityOwners.set(owner, unity)
  pushGains()
}

/** Head amp HPF cutoff (Hz) of each port that has it on ("Y1.5", "OMNI3"); others have none. */
export function setHeadAmpHpf(freqs: Record<Port, number>): void {
  hpfHz = freqs
  pushGains()
}

let hpfHz: Record<Port, number> = {}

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
      return c ? feedFactor(gainDb[f.port], c.refGain, !!custom?.live, liveUnity[f.port]) : 0
    }),
  })
  send({ t: 'hpf', freqs: Array.from({ length: MAX_FEEDS }, (_, k) => (list[k] ? (hpfHz[list[k].port] ?? 0) : 0)) })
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

// A meter still falling keeps the audio running, so a resting engine leaves every meter dark.
rioMeters.subscribe((m) => {
  const lit = (r: Record<string, number>) => Object.values(r).some((v) => v > -Infinity)
  gate.hold('meters', lit(m.inputs) || lit(m.ports))
})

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
  const { duration, status } = transport.getState()
  // While loading the length is not known yet: the seek waits for it (a project's own place).
  pendingSeek = status === 'loading' && !(stream && metaGen === generation) ? seconds : null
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
  stream?.postMessage({ t: 'loop', on } satisfies ToStream)
}

// ---- DAW plugin (daw/worker.ts, spec 2026-12-13-daw-eklentisi §6) ----

let daw: Worker | null = null
let dawWanted: { direct: boolean } | null = null
const dawListeners = new Set<(m: FromDaw) => void>()

function ensureDaw(): Worker | null {
  if (daw || !graph || typeof Worker === 'undefined') return daw
  const w = new Worker(new URL('./daw/worker.ts', import.meta.url), { type: 'module' })
  const ch = new MessageChannel()
  graph.tracks.port.postMessage({ t: 'livePort', port: ch.port1 } satisfies ToWorklet, [ch.port1])
  w.postMessage({ t: 'port', port: ch.port2 } satisfies ToDaw, [ch.port2])
  w.onmessage = (e: MessageEvent<FromDaw>) => {
    const m = e.data
    if (m.t === 'status') setSoundHold('daw', m.status === 'connected')
    dawListeners.forEach((f) => f(m))
  }
  daw = w
  return w
}

/**
 * Live sound from the DAW plugin into the Rio inputs (the track index is the DAW channel). direct:
 * connect to the plugin on 127.0.0.1 from a worker (Chrome asks for permission once: call from a
 * click); false (Safari): wait for relayDaw from the bridge window.
 */
export function startDaw(o: { direct: boolean }): void {
  dawWanted = o
  ensureDaw()?.postMessage({ t: 'start', direct: o.direct } satisfies ToDaw)
}

export function stopDaw(): void {
  dawWanted = null
  daw?.postMessage({ t: 'stop' } satisfies ToDaw)
  setSoundHold('daw', false)
}

/** Safari bridge: a message the bridge window got from the hub on hubPort. */
export function relayDaw(hubPort: number, data: ArrayBuffer | string): void {
  daw?.postMessage({ t: 'relay', hubPort, data } satisfies ToDaw, data instanceof ArrayBuffer ? [data] : [])
}

/** Safari bridge: its socket to hubPort opened or closed. */
export function relayDawState(hubPort: number, open: boolean): void {
  daw?.postMessage({ t: 'relayState', hubPort, open } satisfies ToDaw)
}

export function onDawMessage(cb: (m: FromDaw) => void): () => void {
  dawListeners.add(cb)
  return () => dawListeners.delete(cb)
}

/** Called once the graph exists: a start asked for before it was built. */
function resumeDaw(): void {
  if (dawWanted) startDaw(dawWanted)
}
