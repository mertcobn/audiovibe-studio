// The CL5's mixing engine (mixWorklet.ts), built in the context of the shared audio engine
// (@audiovibe/engine): it sums the Rio inputs the source plays into (the engine's `tracks`, one per
// source track, plugged into the Rio input `routing` says) into the buses with the gains of
// model/signalPath.ts. The computer's speakers play its `speakers` taps: the console's PHONES output
// or the stage the panel listens to (audioBridge.ts). After the Rio inputs the mixing engine takes
// the console's own sources (model/consoleSources.ts): the oscillator (oscWorklet.ts) and the
// TALKBACK jack, played by the computer's microphone.

import { createStore } from 'zustand/vanilla'
import { engineGraph, feeds, MAX_FEEDS, MeterPoint, STAGE_MAX, rioMeters, rioOutMeters, routing, SAMPLE_RATE, setSoundHold, startEngine } from '@audiovibe/engine'
import mixWorkletUrl from './mixWorklet.ts?worker&url'
import oscWorkletUrl from './oscWorklet.ts?worker&url'
import type { FromMixWorklet, MixOptions, RtaTap, SparseRow, StageGains, ToMixWorklet } from './mixWorklet'
import type { RackSideSettings } from './rackDsp'
import { bandLevels } from './rta'
import type { RackEffectSettings } from './rackEffect'
import { designEq, type EqParams } from './eqDsp'
import { dynSettings, keyFilterBiquad, type DynSource } from './dynDsp'
import { rackSideSettings, type RackSideProc } from './rackDsp'
import type { ToOscWorklet } from './oscWorklet'
import type { OscParams } from './oscillatorDsp'
import { jackLevels, type ConsoleJacks } from './jackLevels'
import type { DanteAudio } from '../model/danteAudio'
import type { ChannelInsert } from '../model/rackProc'
import { BUS_IDS, CONSOLE_SOURCES, FX_WET_SOURCES, NODE_IDS, RACK_OUT_SOURCES } from '../model/consoleSources'

// The source player and the Rio input meters are the engine's; the screens read them from here.
export {
  pause,
  play,
  rioMeters,
  rioOutMeters,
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
 * Dynamics meters per node (NODE_IDS order): gr[2k + d] the gain reduction of processor d in dB
 * (0 = none, negative = reducing), eqOut[k] the level after the EQ, before the dynamics, dBFS.
 */
/**
 * Meters of the processing rack units (premium processors, Automixer channels), per rack slot side
 * (model/rackProc.ts rackSlotIndex × 2 + side): gain reduction (or automix gain), input and output
 * level, dB.
 */
/** Rack units: gain reduction, input, output per side; dynEq: a Dynamic EQ's two band gains now per side (dB); fxGr[n-1]: EFFECT rack n's GAIN REDUCTION meters (dB). */
export const rackMeters = createStore<{ gr: number[]; in: number[]; out: number[]; dynEq: number[]; fxGr: number[][] }>(() => ({ gr: [], in: [], out: [], dynEq: [], fxGr: [] }))
export const dynMeters = createStore<{ gr: number[]; eqOut: number[] }>(() => ({ gr: [], eqOut: [] }))
/** OMNI OUT 1-8 jack levels, dBFS, for the stage speakers' SIGNAL lamps. */
export const omniOutMeters = createStore<{ levels: number[] }>(() => ({ levels: [] }))

/** CUE L/R and MONITOR L/R/C levels, dBFS (monitorPath.ts), for the CUE and MONITOR meters. */
export const monitorMeters = createStore<{ cue: number[]; monitor: number[] }>(() => ({ cue: [], monitor: [] }))

/** Mixer inputs for the lines from the project's other CL5 (audioBridge.ts MAX_LINKS). */
const LINK_INPUTS = 32

let ctx: AudioContext | null = null
let mix: AudioWorkletNode | null = null
let osc: AudioWorkletNode | null = null
let oscParams: OscParams | null = null
let oscLoaded = false
/** The computer's microphone after the AD, on the TALKBACK jack of every console. */
let micOut: AudioNode | null = null
let micWanted = false
let micAsked = false
let started = false
/** The CL5's outputs to the computer's speakers (full range, subs): 0 while it is closed (the engine keeps running). */
let outGains: GainNode[] = []

/** Off while the console is closed in audiovibe studio: the CL5 is silent, the engine and the source go on. */
let active = true
export function setAudioActive(on: boolean): void {
  active = on
  if (ctx) for (const g of [...outGains, ...(other?.gains ?? []), ...(extra?.gains ?? [])]) g.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.01)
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
    const tracks = MAX_FEEDS
    await ctx.audioWorklet.addModule(mixWorkletUrl)
    mix = mixNode(ctx)
    mix.port.onmessage = (e: MessageEvent<FromMixWorklet>) => {
      const m = e.data
      if (m.t === 'rta') {
        if (rtaSpec) rtaLevels.setState({ levels: bandLevels(m.samples, ctx?.sampleRate ?? SAMPLE_RATE), at: performance.now() })
        return
      }
      updateBusMeters(m.peaks)
      updateTapMeters(m.taps)
      updateNodeMeters(m.nodes)
      updateDynMeters(m.gr, m.eqOut)
      updateRackMeters(m.racks, m.dynEq, m.fxGr)
    }
    for (let i = 0; i < tracks; i++) g.tracks.connect(mix, i, i)
    await loadOscillator(ctx)
    osc = oscillatorInto(ctx, mix)
    pushOsc()
    if (micWanted) void connectMic()
    // Output 0 full range into the speakers, output 1 into the subs' low-pass path (the engine's)
    outGains = [ctx.createGain(), ctx.createGain(), ctx.createGain()]
    outGains.forEach((gain, k) => {
      gain.gain.value = active ? 1 : 0
      // output 2 is the line to the other console: the Rio output stage is output 3
      mix!.connect(gain, k < 2 ? k : 3)
      gain.connect(k === 0 ? g.main : k === 1 ? g.sub : g.stage)
    })
    pushMix()
    buildOther()
    buildExtra()
    // The panel's cables move a track to another Rio input
    routing.subscribe(() => {
      pushMix()
      if (other && otherMix) postMix(other.node, otherMix, other.sent)
      if (extra && extraMix) postMix(extra.node, extraMix, extra.sent)
    })
  } catch (err) {
    console.error('Console mixer failed to start', err)
  }
}

/**
 * A console mixer. Inputs: the source tracks, the lines from the other console, then the console sources (OSC L, OSC R, TB IN); the
 * reverbs of the 8 EFFECT racks are made inside the mixer (mixWorklet.ts).
 */
function mixNode(c: AudioContext): AudioWorkletNode {
  const inputs = MAX_FEEDS + LINK_INPUTS + CONSOLE_SOURCES.length
  return new AudioWorkletNode(c, 'console-mix', {
    numberOfInputs: inputs,
    numberOfOutputs: 4,
    outputChannelCount: [2, 2, LINK_INPUTS, STAGE_MAX],
    channelCount: 1,
    channelCountMode: 'explicit',
    processorOptions: { inputs, reverbs: FX_WET_SOURCES.length / 2, racks: RACK_OUT_SOURCES.length / 2, nodes: NODE_IDS.length, buses: BUS_IDS.length } satisfies MixOptions,
  })
}

/**
 * The oscillator is not needed for the source to play: if its worklet fails to load (an older
 * browser), the console still sounds and only the oscillator stays silent.
 */
async function loadOscillator(c: AudioContext): Promise<void> {
  try {
    await c.audioWorklet.addModule(oscWorkletUrl)
    oscLoaded = true
  } catch (err) {
    console.error('Oscillator failed to load', err)
  }
}

/** A console's oscillator, plugged into its mixer. */
function oscillatorInto(c: AudioContext, m: AudioWorkletNode): AudioWorkletNode | null {
  if (!oscLoaded) return null
  const node = new AudioWorkletNode(c, 'console-oscillator', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [1, 1] })
  node.connect(m, 0, mixInput('OSC L'))
  node.connect(m, 1, mixInput('OSC R'))
  return node
}

// ---- console mix ----

/** The mixer's processing nodes (model/nodeGraph.ts): input rows, running order, HPF/EQ settings. */
export interface MixGraph {
  rows: (number[] | null)[]
  order: number[]
  eq: EqParams[]
  /** Dynamics after the EQ and their KEY IN columns (model/nodeGraph.ts). */
  dyn: DynSource[][]
  keys: number[][]
  /** Inserts of each node through processing rack units (model/rackProc.ts). */
  inserts: ChannelInsert[][]
  /** Rack units that process, per slot L and R (model/rackProc.ts rackProcs). */
  racks: [RackSideProc | null, RackSideProc | null][]
  /** INPUT DELAY of each node, ms (model/delays.ts inputDelays). */
  delays: number[]
}
let mixGraph: MixGraph = { rows: [], order: [], eq: [], dyn: [], keys: [], inserts: [], racks: [], delays: [] }
/** What a mixer already has, per node (JSON), so only changed filters and processors are sent. */
export interface SentState {
  eq: string[]
  dyn: string[]
  racks: string[]
  inserts: string
  delays: string
  cueFilter: string
  clock: string
  dante?: string
}
export const newSent = (): SentState => ({ eq: [], dyn: [], racks: [], inserts: '', delays: '', cueFilter: '', clock: '' })
let sentEq = newSent()

/**
 * The messages that set a mixer's node processing (EQ, dynamics) to `graph`, only for the nodes
 * whose settings changed since `sent`; `col` maps a model column to the mixer's, `tracks` an input
 * column to the mixer inputs that play into it.
 */
export function processingMessages(graph: Pick<MixGraph, 'eq' | 'dyn' | 'keys' | 'inserts' | 'racks'>, sent: SentState, col: (c: number) => number = (c) => c, tracks: (c: number) => number[] = (c) => [c]): ToMixWorklet[] {
  const out: ToMixWorklet[] = []
  const designs = graph.eq.map((p, k) => {
    const key = JSON.stringify(p)
    if (sent.eq[k] === key) return null
    sent.eq[k] = key
    return designEq(SAMPLE_RATE, p)
  })
  if (designs.some((d) => d)) out.push({ t: 'eq', designs })
  const dyn = graph.dyn.map((ds, k) => {
    const settings = ds.map((d) => dynSettings(d, SAMPLE_RATE))
    const keys = (graph.keys[k] ?? []).map((c) => (c >= 0 ? col(c) : c))
    const key = JSON.stringify([settings, keys])
    if (sent.dyn[k] === key) return null
    sent.dyn[k] = key
    return { dyn: settings, keys }
  })
  if (dyn.some((d) => d)) out.push({ t: 'dyn', nodes: dyn })
  const racks = graph.racks.map((pair, k) => {
    const key = JSON.stringify(pair)
    if (sent.racks[k] === key) return null
    sent.racks[k] = key
    return pair.map((p) => rackSideSettings(p, SAMPLE_RATE)) as [RackSideSettings | null, RackSideSettings | null]
  })
  if (racks.some((r) => r)) out.push({ t: 'racks', settings: racks })
  const inserts = graph.inserts.map((list) => list.map((x) => (x.col === undefined ? x : { slot: x.slot, side: x.side, pre: x.pre, cols: x.col >= 0 ? tracks(x.col) : [] })))
  const ins = JSON.stringify(inserts)
  if (sent.inserts !== ins) {
    sent.inserts = ins
    out.push({ t: 'inserts', nodes: inserts })
  }
  return out
}
let mixStages: StageGains[] = []
/** Measured mixes besides the buses, rows over the model's columns; `speakers` L/R are played. */
export interface MixTaps {
  /** The Rios' output jacks: `rioJacks[k]` names row k ("Y1.OUT3"). */
  rioJacks: string[]
  rioOut: number[][]
  omniOut: number[][]
  /**
   * Delay of each Rio jack and OMNI OUT, ms (model/delays.ts). Their taps come first, Rio jacks then
   * OMNI OUT: a speaker row reads a delayed jack at column `width + tap`, after every model column (ui/audioBridge.ts).
   */
  rioDelays: number[]
  omniDelays: number[]
  cue: number[][]
  monitor: number[][]
  speakers: [number[], number[]]
  /** The stage subs, played through the low-pass. */
  subs: [number[], number[]]
  /** Rack inputs and outputs (model/rackPath.ts RACK_METER_PORTS) and the oscillator outputs (OSC_PORTS), measured only. */
  rackPorts: string[]
  rack: number[][]
  /** The Dante outputs the project's other CL5 hears, and their OUTPUT PORT DELAY (ms). */
  links?: number[][]
  /** The Rio output stage (engine rioOut.ts): one row per channel of output 3. */
  stage?: number[][]
  linkDelays?: number[]
  /** KEY IN CUE: the KEY IN FILTER on CUE L/R (and on the speakers while they play the PHONES), RM p62. */
  cueFilter?: { type: 'HPF' | 'BPF' | 'LPF'; freq: number; q: number } | null
  cueFilterSpeakers?: boolean
}
let mixTaps: MixTaps = { rioJacks: [], rioOut: [], omniOut: [], rioDelays: [], omniDelays: [], cue: [], monitor: [], speakers: [[], []], subs: [[], []], rackPorts: [], rack: [] }
/** The effect of each EFFECT rack: settings and input row (and R row of a stereo-in effect) per Rio input (model/rackPath.ts reverbFeeds), or null. */
export type MixReverbs = ({ settings: RackEffectSettings; row: number[]; rowR?: number[] } | null)[]
let mixReverbs: MixReverbs = []
let mixRackRows: MixArgs['rackRows'] = []
let mixClock: MixArgs['clock']
let mixDante: MixArgs['dante']

/** The inputs the model's first columns stand for, in order ("Y1.1" … , "OMNI1" …: model/sourceBasis.ts). */
let mixBasis: string[] = []

/**
 * The console model as the mixer runs it, rows over the model's columns (model/consoleSources.ts):
 * the inputs of `basis`, then the console's own sources and nodes; the nodes, the output stage of
 * each bus, the taps and the reverbs.
 */
export function setMix(basis: string[], graph: MixGraph, stages: StageGains[], taps: MixTaps, reverbs: MixReverbs = [], rackRows: MixArgs['rackRows'] = [], clock?: MixArgs['clock'], dante?: MixArgs['dante']): void {
  mixBasis = basis
  mixGraph = graph
  mixStages = stages
  mixTaps = taps
  mixReverbs = reverbs
  mixRackRows = rackRows
  mixClock = clock
  mixDante = dante
  pushMix()
}

function pushMix() {
  if (!mix) return
  postMix(mix, { basis: mixBasis, graph: mixGraph, stages: mixStages, taps: mixTaps, reverbs: mixReverbs, rackRows: mixRackRows, clock: mixClock, dante: mixDante }, sentEq)
  wireLinks()
  pushRta()
}

/** Everything a mixer worklet runs (setMix's arguments). */
export interface MixArgs {
  /** The console's name in the project (another CL5 than the one on screen), for its rear jacks' levels. */
  id?: string
  /** Its oscillator's waveform; the console on screen sends its own with setOscillator. */
  osc?: OscParams
  /** The master word clock: its source, and whether it is locked (RM p219); not: the outputs crackle. */
  clock?: { source: string; ok: boolean }
  /** What the Dante network does to the sound (model/danteAudio.ts). */
  dante?: DanteAudio
  basis: string[]
  graph: MixGraph
  stages: StageGains[]
  taps: MixTaps
  reverbs: MixReverbs
  /** The input rows of the processing rack units, per slot L and R (model/rackPath.ts rackProcFeeds). */
  rackRows: [number[] | null, number[] | null][]
}

/** Sends a console model to a mixer worklet; `sent` keeps the processing that node already has. */
function postMix(node: AudioWorkletNode, m: MixArgs, sent: SentState) {
  // Worklet input k carries feed k: a track at the input the panel's cables say (`routing`). Column m
  // of the model is input basis[m]: it sums every feed at that input. The console sources follow
  // (their columns come after the inputs, model/consoleSources.ts), then the reverb sound of each
  // EFFECT rack, L and R (made in the mixer), and every other column keeps its order after them.
  const n = m.basis.length
  const col = new Map(m.basis.map((p, k) => [p, k]))
  const tracksOf: number[][] = Array.from({ length: n }, () => [])
  feeds().forEach((f, k) => {
    const c = col.get(f.port)
    if (c !== undefined) tracksOf[c].push(k)
  })
  // the other console's Dante outputs, in basis order (audioBridge.ts linkChannels)
  m.basis.filter((p) => p.startsWith('CL')).forEach((p, k) => tracksOf[col.get(p)!].push(MAX_FEEDS + k))
  const shift = MAX_FEEDS + LINK_INPUTS - n
  const byRow = (row: number[] | null): SparseRow => {
    const out: SparseRow = []
    if (!row) return out
    for (let c = 0; c < row.length; c++) {
      const g = row[c]
      if (g === 0) continue
      if (c >= n) out.push(c + shift, g)
      else for (const t of tracksOf[c]) out.push(t, g)
    }
    return out
  }
  const byTrack = (rows: number[][]) => rows.map(byRow)
  node.port.postMessage({ t: 'nodes', rows: m.graph.rows.map(byRow), order: m.graph.order } satisfies ToMixWorklet)
  // only the filters and processors that changed are designed and sent
  for (const msg of processingMessages(m.graph, sent, (c) => (c >= n ? c + shift : c), (c) => tracksOf[c] ?? [])) node.port.postMessage(msg)
  node.port.postMessage({ t: 'stages', stages: m.stages } satisfies ToMixWorklet)
  const { rioOut, omniOut, cue, monitor, speakers, subs, rack } = m.taps
  const rows = [...rioOut, ...omniOut, ...cue, ...monitor, ...speakers, ...subs]
  const k = rows.length
  const play = [k - 4, k - 3, k - 2, k - 1]
  // Rack taps last: the played taps keep their place
  rows.push(...rack)
  // then the lines to the other console, on output 2
  const links = m.taps.links ?? []
  links.forEach((_, i) => play.push(rows.length + i))
  const linkAt = rows.length
  rows.push(...links)
  // then the Rio output stage, on output 3 (play: after every link channel, -1 where a line is unused)
  const stage = m.taps.stage ?? []
  while (play.length < 4 + LINK_INPUTS) play.push(-1)
  stage.forEach((_, i) => play.push(rows.length + i))
  rows.push(...stage)
  node.port.postMessage({ t: 'taps', taps: byTrack(rows), play } satisfies ToMixWorklet)
  const tapDelays = [...(m.taps.rioDelays ?? []), ...(m.taps.omniDelays ?? [])]
  if (m.taps.linkDelays?.some((d) => d > 0)) {
    while (tapDelays.length < linkAt) tapDelays.push(0)
    tapDelays.push(...m.taps.linkDelays)
  }
  const delays: ToMixWorklet = { t: 'delays', nodes: m.graph.delays ?? [], taps: tapDelays }
  const dk = JSON.stringify(delays)
  if (sent.delays !== dk) {
    sent.delays = dk
    node.port.postMessage(delays)
  }
  if (m.dante) {
    // every input that comes over Dante: the tracks at the Rios' inputs and the other console's lines
    const inputs = m.basis.flatMap((p, c) => (p.startsWith('OMNI') ? [] : tracksOf[c])).sort((a, b) => a - b)
    const msg: ToMixWorklet = { t: 'dante', inputs, ms: m.dante.latency, bit: m.dante.bit, down: m.dante.down, late: m.dante.late }
    const key = JSON.stringify(msg)
    if (sent.dante !== key) {
      sent.dante = key
      node.port.postMessage(msg)
    }
  }
  if (m.clock && sent.clock !== m.clock.source) {
    // a console that starts locked is told nothing: no noise of a change
    if (sent.clock || !m.clock.ok) node.port.postMessage({ t: 'clock', ok: m.clock.ok } satisfies ToMixWorklet)
    sent.clock = m.clock.source
  }
  const cf = m.taps.cueFilter ?? null
  const cueAt = rioOut.length + omniOut.length
  const filtered = cf ? [cueAt, cueAt + 1, ...(m.taps.cueFilterSpeakers ? [k - 4, k - 3] : [])] : []
  const fk = JSON.stringify([cf, filtered])
  if (sent.cueFilter !== fk) {
    sent.cueFilter = fk
    node.port.postMessage({ t: 'tapFilter', taps: filtered, biquad: cf ? keyFilterBiquad(SAMPLE_RATE, cf.type, cf.freq, cf.q) : null } satisfies ToMixWorklet)
  }
  node.port.postMessage({ t: 'reverbs', reverbs: m.reverbs.map((r) => (r ? { settings: r.settings, row: byRow(r.row), ...(r.rowR ? { rowR: byRow(r.rowR) } : {}) } : null)) } satisfies ToMixWorklet)
  node.port.postMessage({ t: 'racks', settings: [], rows: m.rackRows.map(([l, r]) => [byRow(l), byRow(r)]) } satisfies ToMixWorklet)
}

/** The head amp PAD of these inputs ("Y1.25", "OMNI3") switched: a click on what plays into them, on every console. */
export function padClick(ports: string[]): void {
  const inputs = feeds().flatMap((f, k) => (ports.includes(f.port) ? [k] : []))
  if (!inputs.length) return
  for (const node of [mix, other?.node, extra?.node]) node?.port.postMessage({ t: 'click', inputs } satisfies ToMixWorklet)
}

// ---- the other console ----
// A project with two CL5s (FOH and monitor, audiovibe studio): the console on screen is the one
// above; the other one runs here, from its saved state, in a second mixer of its own, with its own
// oscillator and the talkback mic; the computer's speakers add its PHONES or its stage jacks. Of its
// meters only the output jacks are seen while it is off screen (the Rios' lamps, the stage's cables).

interface Beside {
  /** 'other' or 'extra', for its sound holds. */
  key: string
  node: AudioWorkletNode
  gains: GainNode[]
  osc: AudioWorkletNode | null
  oscSent: string
  sent: SentState
  meter: MeterPoint
  levels: number[]
  jacks: ConsoleJacks | null
}
let other: Beside | null = null
let otherMix: MixArgs | null = null

/** The other console's model (null: there is none). Its mixer is built the first time, removed with null. */
export function setOtherMix(m: MixArgs | null): void {
  otherMix = m
  if (!m) {
    dropOther()
    return
  }
  if (other) {
    postBeside(other, m)
    wireLinks()
  } else buildOther()
}

/**
 * The Dante lines between the two consoles: output 2 of one mixer into the link inputs of the other,
 * 3 ms later (two mixers may feed each other; the browser needs a delay in such a loop). Each way is
 * connected the first time a line is used and stays until the other console leaves.
 */
let linkNodes: { toOther: DelayNode | null; toMine: DelayNode | null } = { toOther: null, toMine: null }
function wireLinks() {
  if (!mix || !other) return
  if (!linkNodes.toOther && mixTaps.links?.length) linkNodes.toOther = linkLine(mix, other.node)
  if (!linkNodes.toMine && otherMix?.taps.links?.length) linkNodes.toMine = linkLine(other.node, mix)
}

function linkLine(from: AudioWorkletNode, to: AudioWorkletNode): DelayNode {
  const delay = ctx!.createDelay(0.1)
  delay.delayTime.value = 0.003
  const split = ctx!.createChannelSplitter(LINK_INPUTS)
  from.connect(delay, 2)
  delay.connect(split)
  for (let k = 0; k < LINK_INPUTS; k++) split.connect(to, k, MAX_FEEDS + k)
  linkNodesSplit.set(delay, split)
  return delay
}
const linkNodesSplit = new Map<DelayNode, ChannelSplitterNode>()

function unwireLinks() {
  if (linkNodes.toOther && mix) mix.disconnect(linkNodes.toOther)
  for (const [delay, split] of linkNodesSplit) {
    delay.disconnect()
    split.disconnect()
  }
  linkNodesSplit.clear()
  linkNodes = { toOther: null, toMine: null }
}

function buildOther() {
  const g = engineGraph()
  if (!ctx || !g || !mix || other || !otherMix) return
  other = besideNode(ctx, g, 'other', () => otherMix)
  postBeside(other, otherMix)
  wireLinks()
}

/** A mixer that plays besides the console on screen: every feed in, its speaker outputs into the computer's. */
function besideNode(ac: AudioContext, g: NonNullable<ReturnType<typeof engineGraph>>, key: string, args: () => MixArgs | null): Beside {
  const node = mixNode(ac)
  for (let i = 0; i < MAX_FEEDS; i++) g.tracks.connect(node, i, i)
  const gains = [ac.createGain(), ac.createGain(), ac.createGain()]
  gains.forEach((gain, k) => {
    gain.gain.value = active ? 1 : 0
    node.connect(gain, k < 2 ? k : 3)
    gain.connect(k === 0 ? g.main : k === 1 ? g.sub : g.stage)
  })
  micOut?.connect(node, 0, mixInput('TB IN'))
  const b: Beside = { key, node, gains, osc: oscillatorInto(ac, node), oscSent: '', sent: newSent(), meter: new MeterPoint(), levels: [], jacks: null }
  node.port.onmessage = (e: MessageEvent<FromMixWorklet>) => {
    const m = args()
    if (e.data.t === 'peak' && m) updateBesideMeters(b, m, e.data.taps)
  }
  return b
}

function postBeside(b: Beside, m: MixArgs) {
  postMix(b.node, m, b.sent)
  const params = JSON.stringify(m.osc)
  if (!b.osc || !m.osc || params === b.oscSent) return
  b.oscSent = params
  b.osc.port.postMessage({ t: 'params', params: m.osc } satisfies ToOscWorklet)
  setSoundHold(`cl5-${b.key}-osc`, m.osc.running)
}

function updateBesideMeters(b: Beside, m: MixArgs, peaks: number[]) {
  const now = performance.now()
  const fall = b.meter.fall(now)
  const { rioJacks, omniOut } = m.taps
  const n = rioJacks.length + omniOut.length
  b.levels = peaks.slice(0, n).map((p, k) => b.meter.level(k, p, b.levels[k] ?? -Infinity, now, fall))
  b.jacks = { id: m.id, rio: Object.fromEntries(rioJacks.map((j, k) => [j, b.levels[k] ?? -Infinity])), rear: b.levels.slice(rioJacks.length) }
  publishJacks()
  // what it plays besides the jacks (its PHONES, a reverb's tail) keeps the audio awake too
  setSoundHold(`cl5-${b.key}-taps`, peaks.some((p) => p > 0 && lit(20 * Math.log10(p))))
}

function dropBeside({ key, node, gains, osc: own }: Beside) {
  node.disconnect()
  own?.disconnect()
  own?.port.close()
  micOut?.disconnect(node)
  setSoundHold(`cl5-${key}-osc`, false)
  setSoundHold(`cl5-${key}-taps`, false)
  gains.forEach((gain) => gain.disconnect())
  try {
    engineGraph()?.tracks.disconnect(node)
  } catch {
    // already gone
  }
  node.port.close()
}

function dropOther() {
  if (!other) return
  unwireLinks()
  dropBeside(other)
  other = null
  publishJacks()
}

// The third CL5 of a project (device.ts setExtraConsole): like the other console, without Dante lines.
let extra: Beside | null = null
let extraMix: MixArgs | null = null

export function setExtraMix(m: MixArgs | null): void {
  extraMix = m
  if (m && extra) postBeside(extra, m)
  else if (m) buildExtra()
  else if (extra) {
    dropBeside(extra)
    extra = null
    publishJacks()
  }
}

function buildExtra() {
  const g = engineGraph()
  if (!ctx || !g || !mix || extra || !extraMix) return
  extra = besideNode(ctx, g, 'extra', () => extraMix)
  postBeside(extra, extraMix)
}

// ---- real time analyzer ----

/**
 * What a real time analyzer reads: a mixer node (an input channel or a bus) after its EQ or before
 * it, a bus at POST ON (the RTA METER screen's output channels, RM p121), the CUE signal (CUE
 * OVERRIDE, RM p122 5) or a rack port (the GEQ and PEQ edit windows, RM p130, p133).
 */
export type RtaSpec = { node: string | string[]; post: boolean; postOn?: boolean } | { cue: true } | { rackPort: string }

/** The 61 band levels of the analysed signal, dB (rta.ts), and when they came. */
export const rtaLevels = createStore<{ levels: number[]; at: number }>(() => ({ levels: [], at: 0 }))

let rtaSpec: RtaSpec | null = null

/** Start (or stop, with null) the analyzer on a signal. One analyzer: the screen shown last wins. */
export function setRta(spec: RtaSpec | null): void {
  rtaSpec = spec
  rtaLevels.setState({ levels: [], at: 0 })
  pushRta()
}

function rtaTap(spec: RtaSpec): RtaTap | null {
  if ('node' in spec) {
    const ids = typeof spec.node === 'string' ? [spec.node] : spec.node
    const nodes = ids.map((id) => ({ node: NODE_IDS.indexOf(id), post: spec.post, stage: spec.postOn ? BUS_IDS.indexOf(id) : -1 })).filter((x) => x.node >= 0)
    return nodes.length ? { nodes } : null
  }
  const { rioOut, omniOut, cue, monitor, rackPorts } = mixTaps
  const cueAt = rioOut.length + omniOut.length
  if ('cue' in spec) return { taps: cue.map((_, k) => cueAt + k) }
  const k = rackPorts.indexOf(spec.rackPort)
  return k < 0 ? null : { taps: [cueAt + cue.length + monitor.length + 4 + k] }
}

function pushRta() {
  if (!mix) return
  mix.port.postMessage({ t: 'rta', src: rtaSpec ? rtaTap(rtaSpec) : null } satisfies ToMixWorklet)
}

// ---- oscillator ----

/** Waveform settings of the oscillator (RM p117-118); its levels and ASSIGN are mixer gains. */
export function setOscillator(params: OscParams): void {
  oscParams = params
  pushOsc()
}

function pushOsc() {
  // A running oscillator sounds while the source is paused: the audio must not rest (roadmap B6).
  setSoundHold('cl5-osc', !!oscParams?.running)
  if (osc && oscParams) osc.port.postMessage({ t: 'params', params: oscParams } satisfies ToOscWorklet)
}

/** Mixer input of a console source: after the feeds. */
function mixInput(src: (typeof CONSOLE_SOURCES)[number]): number {
  return MAX_FEEDS + LINK_INPUTS + CONSOLE_SOURCES.indexOf(src)
}

// ---- talkback ----

/** The computer's microphone on the TALKBACK jack: 'none' until talkback asks for it. */
export const talkbackMic = createStore<{ status: 'none' | 'asking' | 'on' | 'denied' }>(() => ({ status: 'none' }))

/**
 * Plug the computer's microphone into the TALKBACK jack (decision 45): asks the browser once.
 * It enters at 0 dB (the site has no TALKBACK LEVEL knob), then the AD clips at 0 dBFS. The browser's echo canceller stays on
 * (speakers near the mic feed back); its gain control is off.
 */
export async function connectMic(): Promise<void> {
  micWanted = true
  if (!ctx || !mix || micAsked) return
  micAsked = true
  talkbackMic.setState({ status: 'asking' })
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } })
    const src = ctx.createMediaStreamSource(stream)
    const micGain = ctx.createGain()
    micGain.channelCount = 1
    micGain.channelCountMode = 'explicit'
    // AD: hard clip at 0 dBFS (a WaveShaper clamps its input to -1…1)
    const ad = ctx.createWaveShaper()
    ad.curve = new Float32Array([-1, 1])
    src.connect(micGain).connect(ad)
    for (const node of [mix, other?.node, extra?.node]) if (node) ad.connect(node, 0, mixInput('TB IN'))
    micOut = ad
    talkbackMic.setState({ status: 'on' })
    setSoundHold('cl5-mic', true)
  } catch (err) {
    console.warn('Talkback mic not available', err)
    talkbackMic.setState({ status: 'denied' })
  }
}

// ---- meters ----

const busMeter = new MeterPoint()

function updateBusMeters(peaks: StageGains[]) {
  const now = performance.now()
  const fall = busMeter.fall(now)
  const prev = busMeters.getState().levels
  const levels = peaks.map((pts, b) => pts.map((p, k) => busMeter.level(b * 3 + k, p, prev[b]?.[k] ?? -Infinity, now, fall)) as StageGains)
  busMeters.setState({ levels })
  setSoundHold('cl5-buses', levels.some((pts) => pts.some(lit)))
}

const nodeMeter = new MeterPoint()

function updateNodeMeters(peaks: number[]) {
  const now = performance.now()
  const fall = nodeMeter.fall(now)
  const prev = nodeMeters.getState().levels
  const levels = peaks.map((p, k) => nodeMeter.level(k, p, prev[k] ?? -Infinity, now, fall, false))
  nodeMeters.setState({ levels })
  setSoundHold('cl5-nodes', levels.some(lit))
}

/** A meter still lit keeps the audio running (a reverb tail, a falling meter): it rests only once all are dark. */
const lit = (v: number) => v > -Infinity

const grMeter = new MeterPoint()
const eqOutMeter = new MeterPoint()

function updateDynMeters(gr: number[] | undefined, eqOut: number[] | undefined) {
  if (!gr || !eqOut) return
  const now = performance.now()
  const prev = dynMeters.getState()
  // GR: the reduction shown falls back to 0 dB like a meter falls
  const grFall = grMeter.fall(now)
  const grDb = gr.map((g, k) => -grMeter.level(k, g > 0 ? 1 / g : 1e9, -(prev.gr[k] ?? 0), now, grFall, false))
  const fall = eqOutMeter.fall(now)
  const eqDb = eqOut.map((p, k) => eqOutMeter.level(k, p, prev.eqOut[k] ?? -Infinity, now, fall, false))
  dynMeters.setState({ gr: grDb.map((v) => (v > 0 ? 0 : v)), eqOut: eqDb })
}

const rackGrMeter = new MeterPoint()
const rackInMeter = new MeterPoint()
const rackOutMeter = new MeterPoint()

function updateRackMeters(racks: number[] | undefined, dynEq: number[] = [], fxGr: number[][] = []) {
  if (!racks) return
  const now = performance.now()
  const prev = rackMeters.getState()
  const n = racks.length / 3
  const grFall = rackGrMeter.fall(now)
  const inFall = rackInMeter.fall(now)
  const outFall = rackOutMeter.fall(now)
  const gr: number[] = []
  const lin: number[] = []
  const lout: number[] = []
  for (let k = 0; k < n; k++) {
    const g = racks[3 * k]
    gr.push(Math.min(0, -rackGrMeter.level(k, Math.pow(10, -g / 20), -(prev.gr[k] ?? 0), now, grFall, false)))
    lin.push(rackInMeter.level(k, racks[3 * k + 1], prev.in[k] ?? -Infinity, now, inFall, false))
    lout.push(rackOutMeter.level(k, racks[3 * k + 2], prev.out[k] ?? -Infinity, now, outFall, false))
  }
  rackMeters.setState({ gr, in: lin, out: lout, dynEq: dynEq.map((v) => Math.round(v * 4) / 4), fxGr: fxGr.map((r) => r.map((v) => Math.round(v))) })
}

const tapMeter = new MeterPoint()
let tapLevels: number[] = []
let myJacks: ConsoleJacks | null = null

/** The output jacks of every console that plays. */
function publishJacks() {
  rioOutMeters.setState({ jacks: jackLevels([myJacks, other?.jacks, extra?.jacks].filter((j) => !!j)) })
}

/** Tap peaks in the order of pushMix(): Rio jacks, OMNI OUT jacks, CUE L/R, MONITOR L/R/C, speakers, subs, rack ports. */
function updateTapMeters(peaks: number[]) {
  const now = performance.now()
  const fall = tapMeter.fall(now)
  tapLevels = peaks.map((p, k) => tapMeter.level(k, p, tapLevels[k] ?? -Infinity, now, fall))
  const a = mixTaps.rioOut.length
  const o = a + mixTaps.omniOut.length
  const b = o + mixTaps.cue.length
  myJacks = { rio: Object.fromEntries(mixTaps.rioJacks.map((j, k) => [j, tapLevels[k] ?? -Infinity])), rear: tapLevels.slice(a, o) }
  publishJacks()
  omniOutMeters.setState({ levels: tapLevels.slice(a, o) })
  monitorMeters.setState({ cue: tapLevels.slice(o, b), monitor: tapLevels.slice(b, b + mixTaps.monitor.length) })
  const r = b + mixTaps.monitor.length + 4 // speakers and subs
  rioMeters.setState({ ports: Object.fromEntries(mixTaps.rackPorts.map((p, k) => [p, tapLevels[r + k] ?? -Infinity])) })
  setSoundHold('cl5-taps', tapLevels.some(lit))
}
