// The PM7's mixer in the shared audio engine (@audiovibe/engine): the engine plays the source into the PM7's inputs
// (head amp per port, "pm7-1:IN5", "Y1.5"), the mixer worklet mixes them (pm7Worklet.ts) and plays the phones or the
// listened stage on the computer's speakers. Built like the DM7's (dm7 audio/engine.ts).

import { rackUnits, rackWires } from './rackParams'
import { engineGraph, feeds, listening, listenRows, MAX_FEEDS, offStage, rioStage, STAGE_MAX, stageRows, MeterPoint, rioMeters, rioOutMeters, routing, SAMPLE_RATE, setPortGains, setSoundHold, startEngine } from '@audiovibe/engine'
import workletUrl from './pm7Worklet.ts?worker&url'
import { pm7Live } from '../live'
import { startPm7Midi, stopPm7Midi } from '../midi'
import { pm7Meters, type Pm7Meters } from '../meters'
import { stripLevel } from '../model/gains'
import type { Pm7State } from '../model/state'
import { openCard } from '../model/io'
import { channelPort, rackOutJacks, rioOutJacks } from '../model/patch'
import { outputTrims } from '../model/maint'
import { sounding } from '../model/scenes'
import { SELECTABLE, stripOf } from '../model/strips'
import { auxFeeds, boardFeeds, inputMap, jackFeeds, keyMap, listenJacks, portDsp, portGains, procs, racksOf, stateGains } from './params'
import { recorderSettings, setRecorderBackend, takePiece, tapeAt, type SongWriter } from '../recorder'
import type { ToSongWorker } from './songWorker'
import { rtaLevels } from './rta'
import { JACKS, POINTS, STA_L, type Pm7Peaks, type Pm7Piece, type ToPm7Worklet } from './protocol'

let node: AudioWorkletNode | null = null
let ctx: AudioContext | null = null
let outs: GainNode[] = []
let started = false
let active = false
/** The processing the worklet already has, per node. */
const sent = new Map<number, string>()
let sentMap = ''
const sentRack = new Map<string, string>()
let sentWires = ''

const racks = () => { const { state } = pm7Live.getState(); return state ? racksOf(state) : [] }
function post(m: ToPm7Worklet) {
  node?.port.postMessage(m)
}

/** Start the shared engine and build the PM7's mixer in its context. Safe to call more than once. */
export async function startPm7Audio(): Promise<void> {
  active = true
  startPm7Midi()
  if (started) {
    connectRecorder()
    setOutputs()
    push()
    pushListen()
    return
  }
  started = true
  await startEngine()
  const g = engineGraph()
  if (!g) return
  try {
    ctx = g.ctx
    await ctx.audioWorklet.addModule(workletUrl)
    node = new AudioWorkletNode(ctx, 'pm7-mix', { numberOfInputs: MAX_FEEDS, numberOfOutputs: 3, outputChannelCount: [2, 2, STAGE_MAX], channelCount: 1, channelCountMode: 'explicit' })
    node.port.onmessage = (e: MessageEvent<Pm7Peaks | Pm7Piece>) => (e.data.t === 'piece' ? takePiece(e.data.l, e.data.r, e.data.end) : updateMeters(e.data))
    for (let i = 0; i < MAX_FEEDS; i++) g.tracks.connect(node, i, i)
    outs = [g.main, g.sub, g.stage].map((to, k) => {
      const gain = g.ctx.createGain()
      gain.gain.value = active ? 1 : 0
      node!.connect(gain, k)
      gain.connect(to)
      return gain
    })
    push()
    pushListen()
    connectRecorder()
    routing.subscribe(push)
    listening.subscribe(pushListen)
    rioStage.subscribe(pushListen)
    pm7Live.subscribe((s, old) => {
      push()
      if (s.units !== old.units || s.state?.racks !== old.state?.racks || s.state?.dante !== old.state?.dante || s.state?.setup.trim !== old.state?.setup.trim) pushListen()
    })
  } catch (err) {
    console.error('PM7 mixer failed to start', err)
  }
}

/** Silences the PM7 (another mixer plays, or the workspace closed); its ports lose their gains. */
export function stopPm7Audio(): void {
  active = false
  stopPm7Midi()
  setRecorderBackend(null)
  setOutputs()
  setPortGains('pm7', {})
  setSoundHold('pm7-meters', false)
  pm7Meters.setState(pm7Meters.getInitialState(), true)
  if (pm7Live.getState().units.length || racks().length) rioOutMeters.setState({ jacks: {} })
}

/** A file of the USB recorder, written in a worker of its own. */
function songWriter(format: string, from: number, rate: number): SongWriter {
  const w = new Worker(new URL('./songWorker.ts', import.meta.url), { type: 'module' })
  const tell = (m: ToSongWorker, move: Transferable[] = []) => w.postMessage(m, move)
  tell({ t: 'open', format, from, rate })
  return {
    add: (l, r) => tell({ t: 'add', l, r }, [l.buffer, r.buffer]),
    end: () => new Promise((done) => {
      const close = (data: ArrayBuffer | null) => { w.terminate(); done(data) }
      w.onmessage = (e: MessageEvent<ArrayBuffer | null>) => close(e.data)
      w.onerror = () => close(null)
      tell({ t: 'end' })
    }),
  }
}
/** The USB recorder plays and records while this mixer does. */
function connectRecorder() {
  const c = ctx
  if (!c || !node || !active) return
  setRecorderBackend({ rate: c.sampleRate, tape: (m) => post({ t: 'tape', ...m }), decode: (data) => c.decodeAudioData(data), file: (format, rate) => songWriter(format, c.sampleRate, rate) })
  const set = pm7Live.getState().state?.recorder
  if (set) recorderSettings(set)
}

function setOutputs() {
  if (ctx) for (const g of outs) g.gain.setTargetAtTime(active ? 1 : 0, ctx.currentTime, 0.01)
}

/** The console on screen, as far as the worklet does not have it yet. */
function push() {
  const { deviceId, state, units } = pm7Live.getState()
  if (!state || !deviceId) return
  const s = sounding(state)
  if (active) setPortGains('pm7', portGains(deviceId, s, units))
  if (!node) return
  const ports = feeds().map((f) => f.port)
  const map = inputMap(deviceId, ports, units, s)
  const keys = keyMap(deviceId, ports, units, s)
  const jacks = jackFeeds(deviceId, ports, units, s)
  const aux = auxFeeds(deviceId, ports, units, s)
  const boards = boardFeeds(deviceId, ports, units, s)
  const dsp = portDsp(deviceId, ports, units, s, SAMPLE_RATE)
  const key = JSON.stringify([map, keys, jacks, aux, boards, dsp])
  if (key !== sentMap) {
    sentMap = key
    post({ t: 'inputs', map, keys, jacks, aux, boards, ...dsp })
  }
  const rack = rackUnits(s, SAMPLE_RATE, sentRack)
  const wires = rackWires(s)
  const wired = JSON.stringify(wires)
  if (rack.length || wired !== sentWires) post({ t: 'rack', units: rack, wires: wired !== sentWires ? wires : null })
  sentWires = wired
  const list = procs(s, SAMPLE_RATE, sent)
  if (list.length) post({ t: 'proc', list })
  post({ t: 'gains', gains: stateGains(s) })
}

/** The listened stage: each listener hears the jack its cable is plugged into (OMNI OUT 3…, a Rio's OUTPUT 3). */
function pushListen() {
  const { hear, listeners } = listening.getState()
  const live = pm7Live.getState().state
  const jacks = listenJacks(pm7Live.getState().units, racks(), live ? outputTrims(live) : {})
  const rows = listenRows(offStage(listeners), jacks, JACKS)
  post({ t: 'listen', hear, rows: [rows.main[0], rows.main[1], rows.sub[0], rows.sub[1]], stage: stageRows(jacks, JACKS) })
}

const points = { nodes: new MeterPoint(), dyn1: new MeterPoint(), dyn2: new MeterPoint(), jacks: new MeterPoint(), taps: new MeterPoint(), usb: new MeterPoint() }
const last = { nodes: [] as number[], dyn1: [] as number[], dyn2: [] as number[], jacks: [] as number[], taps: [] as number[], usb: [] as number[] }
/** Place in METER_POINTS of the METERING POINT names (OM p.192). */
const POINT_OF: Record<string, number> = { 'PRE HPF': 1, 'PRE EQ': 2, 'PRE FADER': 6, 'POST ON': 8 }
let rackAt = 0
const toDb = (g: number) => (g > 0 ? 20 * Math.log10(g) : -Infinity)

function updateMeters(m: Pm7Peaks) {
  const { state } = pm7Live.getState()
  if (!active || !state) return
  const now = performance.now()
  const level = (p: MeterPoint, peaks: ArrayLike<number>, old: number[]) => {
    const fall = p.fall(now)
    return Array.from(peaks, (v, k) => p.level(k, v, old[k] ?? -Infinity, now, fall))
  }
  const gr = (p: MeterPoint, gains: ArrayLike<number>, old: number[]) => {
    const fall = p.fall(now)
    return Array.from(gains, (g, k) => Math.min(0, -p.level(k, g > 0 ? 1 / g : 1e9, -(old[k] ?? 0), now, fall, false)))
  }
  last.nodes = level(points.nodes, m.nodes, last.nodes)
  last.dyn1 = gr(points.dyn1, m.dyn1, last.dyn1)
  last.dyn2 = gr(points.dyn2, m.dyn2, last.dyn2)
  last.jacks = level(points.jacks, m.jacks, last.jacks)
  last.taps = level(points.taps, m.taps, last.taps)
  last.usb = level(points.usb, m.usb, last.usb)
  tapeAt(m.tape.pos / SAMPLE_RATE, m.tape.ended)
  // the racks: levels fall as the others do, gain reductions are as they are
  const drop = Math.min(100, ((now - rackAt) / 1000) * 26)
  rackAt = now
  const oldRack = pm7Meters.getState().rack
  const rack: Pm7Meters['rack'] = Object.fromEntries(Object.entries(m.rack).map(([id, u]) => [id, { io: u.io.map((v, k) => Math.max(toDb(v), (oldRack[id]?.io[k] ?? -Infinity) - drop)), gr: u.gr, x: u.x }]))
  for (const u of Object.values(rack)) u.io = u.io.map((v) => (v < -90 ? -Infinity : v))
  // nodes and SELECTABLE run alike up to STEREO, whose two sides show as one: the louder, the more reduced
  const byStrip = (v: number[], pick: (...x: number[]) => number) =>
    Object.fromEntries(SELECTABLE.map((id, i) => [id, i < STA_L ? v[i] : pick(v[STA_L + 2 * (i - STA_L)], v[STA_L + 2 * (i - STA_L) + 1])]))
  const s = sounding(state)
  const strips: Record<string, number> = {}
  const pts: Record<string, number[]> = {}
  SELECTABLE.forEach((id, i) => {
    const at = (n: number) => last.nodes.slice(n * POINTS, (n + 1) * POINTS)
    const p = i < STA_L ? at(i) : at(STA_L + 2 * (i - STA_L)).map((v, k) => Math.max(v, at(STA_L + 2 * (i - STA_L) + 1)[k]))
    const { fader, on } = stripLevel(s, id, stripOf(s, id)!)
    p.push(p[6] + toDb(fader), p[6] + toDb(fader * on))
    pts[id] = p
    strips[id] = p[POINT_OF[id.startsWith('ch') ? state.ui.meterIn : state.ui.meterOut]]
  })
  const old = pm7Meters.getState()
  const held = state.ui.peakHold ? Object.fromEntries(SELECTABLE.map((id) => [id, Math.max(strips[id], old.held?.[id] ?? -Infinity)])) : undefined
  const t = last.taps
  const hears = (k: number) => toDb(state.monitor.on[k] ? 1 : 0) + state.monitor.fader[k]
  const cueDb = (k: number) => state.cue.level[k]
  pm7Meters.setState({
    strips, held, points: pts, rack,
    dyn1: byStrip(last.dyn1, Math.min),
    dyn2: byStrip(last.dyn2, Math.min),
    mon: [t[0] + hears(0), t[1] + hears(0), t[2] + hears(1), t[3] + hears(1)],
    cue: [t[4] + cueDb(0), t[5] + cueDb(0)], cueB: [t[6] + cueDb(1), t[7] + cueDb(1)], monC: [t[8] + hears(0), t[9] + hears(1)], extra: Array.from(m.extra, toDb), usb: last.usb, jacks: last.jacks, ...portLevels(state),
    ...rta(m.waves, state.ui.graph, old),
  })
  // the OUTPUT lamps of the Rios and RPio622s read the jacks the PM7 drives
  const rio = Object.fromEntries([...rioOutJacks(pm7Live.getState().units), ...rackOutJacks(racksOf(state))].map((r) => [r.jack, last.jacks[r.port]]))
  if (Object.keys(rio).length || Object.keys(rioOutMeters.getState().jacks).length) rioOutMeters.setState({ jacks: rio })
  const lit = (v: number) => v > -Infinity
  setSoundHold('pm7-meters', last.nodes.some(lit) || last.jacks.some(lit) || last.usb.some(lit) || Object.values(rack).some((u) => u.io.some(lit)))
}

/** The input ports of the open card window (io.ts). */
function portLevels(s: Pm7State): Pick<Pm7Meters, 'ins' | 'locked'> {
  const ports = openCard(s)?.card.ins
  if (!ports?.length) return { ins: undefined, locked: undefined }
  const { deviceId, units } = pm7Live.getState()
  const { inputs } = rioMeters.getState()
  const at = ports.map((p): [string, string | null] => [p, channelPort(deviceId ?? '', units, p, racksOf(s))])
  const cables = new Set(feeds().map((f) => f.port))
  return { ins: Object.fromEntries(at.map(([p, q]) => [p, (q && inputs[q]) ?? -Infinity])) as Record<string, number>, locked: at.flatMap(([p, q]) => (q && cables.has(q) ? [p] : [])) }
}

/** BALLISTICS: how far a bar may fall with each report, dB. TODO(verify) Yamaha prints no rates for FAST and SLOW. */
const FALL = { off: Infinity, fast: 1.5, slow: 0.4 }
function rta(waves: Float32Array[], g: Pm7State['ui']['graph'], old: Pm7Meters): Pick<Pm7Meters, 'rta' | 'rtaHeld'> {
  if (!waves.length) return { rta: undefined, rtaHeld: undefined }
  // HOLD: the graph stays as it is
  if (g.hold && old.rta) return {}
  const fall = !g.ballistics ? FALL.off : g.slow ? FALL.slow : FALL.fast
  const each = waves.map((w) => rtaLevels(w, SAMPLE_RATE))
  const bars = each[0].map((v, k) => Math.max(v, each[1]?.[k] ?? -Infinity)).map((v, k) => Math.max(v, (old.rta?.[k] ?? -Infinity) - fall))
  return { rta: bars, rtaHeld: g.peak ? bars.map((v, k) => Math.max(v, old.rtaHeld?.[k] ?? -Infinity)) : undefined }
}
