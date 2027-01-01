// The DM7's mixer in the shared audio engine (@audiovibe/engine): the engine plays the source into the
// DM7's inputs (head amp per port, "dm7-1:IN5"), this mixer worklet mixes them (dm7Worklet.ts) and
// plays the phones or the listened stage on the computer's speakers. A copy of the X32's (x32 engine.ts).

import { activeInputs } from '../model/patch'
import { engineGraph, feeds, listening, listenRows, MAX_FEEDS, offStage, rioStage, STAGE_MAX, stageRows, MeterPoint, rioOutMeters, routing, SAMPLE_RATE, setPortGains, setSoundHold, startEngine } from '@audiovibe/engine'
import workletUrl from './dm7Worklet.ts?worker&url'
import { rackMessage } from './rackParams'
import { recorderSettings, setRecorderBackend, takePiece, tapeAt } from '../recorder'
import { inputGains, inputMap, listenJacks, portGains, stateGains, stripProcs } from './params'
import { rioOutJacks } from '../model/patch'
import { N_JACKS, type Dm7Peaks, type Dm7Piece, type StripProc, type ToDm7Worklet } from './protocol'
import { dm7Live } from '../live'
import { dm7Meters, type Dm7Meters } from '../meters'

export { dm7Meters, type Dm7Meters } from '../meters'

let node: AudioWorkletNode | null = null
let ctx: AudioContext | null = null
let outs: GainNode[] = []
let started = false
let active = false
/** What the worklet already has, per channel. */
let sentProc: string[] = []
/** The rack the worklet has (JSON). */
let sentRack = ''
let lastId: string | null = null

function post(m: ToDm7Worklet) {
  node?.port.postMessage(m)
}

/** Start the shared engine and build the DM7's mixer in its context. Safe to call more than once. */
export async function startDm7Audio(): Promise<void> {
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
    node = new AudioWorkletNode(ctx, 'dm7-mix', {
      numberOfInputs: MAX_FEEDS,
      numberOfOutputs: 3,
      outputChannelCount: [2, 2, STAGE_MAX],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { inputs: MAX_FEEDS },
    })
    node.port.onmessage = (e: MessageEvent<Dm7Peaks | Dm7Piece>) => (e.data.t === 'piece' ? takePiece(e.data.l, e.data.r, e.data.end) : updateMeters(e.data))
    for (let i = 0; i < MAX_FEEDS; i++) g.tracks.connect(node, i, i)
    outs = [ctx.createGain(), ctx.createGain(), ctx.createGain()]
    outs.forEach((gain, k) => {
      gain.gain.value = active ? 1 : 0
      node!.connect(gain, k)
      gain.connect(k === 0 ? g.main : k === 1 ? g.sub : g.stage)
    })
    sentProc = []
    sentRack = ''
    const c = ctx
    setRecorderBackend({ rate: c.sampleRate, tape: (m) => post({ t: 'tape', ...m }), decode: (data) => c.decodeAudioData(data) })
    pushAll()
    routing.subscribe(pushInputs)
    listening.subscribe(pushListen)
    rioStage.subscribe(pushListen)
    dm7Live.subscribe((s, old) => {
      if (s.state?.dante.outs !== old.state?.dante.outs || s.state?.dante.off !== old.state?.dante.off) pushListen()
      if ((s.state?.patch !== old.state?.patch || s.state?.dante !== old.state?.dante || s.state?.io.in !== old.state?.io.in || s.state?.io.aesInv !== old.state?.io.aesInv || s.state?.monitor.talkback.src !== old.state?.monitor.talkback.src || s.state?.monitor.comm.src !== old.state?.monitor.comm.src) && s.deviceId === old.deviceId) pushInputs()
      if (s.state !== old.state || s.deviceId !== old.deviceId) pushState()
      if (s.units !== old.units) {
        pushInputs()
        pushState()
        pushListen()
      }
    })
  } catch (err) {
    console.error('DM7 mixer failed to start', err)
  }
}

/** Silences the DM7 (another mixer plays, or the workspace closed); its ports lose their gains. */
export function stopDm7Audio(): void {
  active = false
  setOutputs()
  setPortGains('dm7', {})
  setSoundHold('dm7-meters', false)
  if (dm7Live.getState().units.length) rioOutMeters.setState({ jacks: {} })
}

function setOutputs() {
  if (ctx) for (const g of outs) g.gain.setTargetAtTime(active ? 1 : 0, ctx.currentTime, 0.01)
}

function pushAll() {
  pushInputs()
  pushState()
  pushListen()
}

/** The sound stays while the panel previews a scene. */
const held = () => { const { state, deviceId } = dm7Live.getState(); return !!state?.ui.preview && deviceId === lastId }

function pushInputs() {
  const { deviceId: id, units, state } = dm7Live.getState()
  if (!node || !id || held()) return
  const ports = feeds().map((f) => f.port)
  const args = [id, ports, units, state ? activeInputs(state.patch) : [], state ?? undefined] as const
  post({ t: 'inputs', map: inputMap(...args), gains: inputGains(...args) })
  const aes = [`${id}:AESIN12`, `${id}:AESIN34`].map((p) => ports.includes(p))
  if (aes.join() !== dm7Live.getState().aes.join()) dm7Live.setState({ aes })
}

function pushState() {
  const { deviceId, state, units } = dm7Live.getState()
  if (deviceId !== lastId) {
    lastId = deviceId
    pushInputs()
  }
  if (!state || !deviceId || held()) return
  recorderSettings(state.recorder)
  if (active) setPortGains('dm7', portGains(deviceId, state, units))
  if (!node) return
  const changed: (StripProc | null)[] = stripProcs(state, SAMPLE_RATE).map((p, k) => {
    const key = JSON.stringify(p)
    if (sentProc[k] === key) return null
    sentProc[k] = key
    return p
  })
  if (changed.some((p) => p)) post({ t: 'proc', strips: changed })
  post({ t: 'gains', gains: stateGains(state) })
  const rack = JSON.stringify(state.rack) + activeInputs(state.patch).join()
  if (rack !== sentRack) {
    sentRack = rack
    post(rackMessage(state, SAMPLE_RATE))
  }
}

/** The listened stage: each listener hears the DM7 jack its cable is plugged into (OMNI OUT 3…, a Rio's OUTPUT 3 over Dante). */
function pushListen() {
  const { hear, listeners } = listening.getState()
  const jacks = listenJacks(dm7Live.getState().units, dm7Live.getState().state?.dante)
  const rows = listenRows(offStage(listeners), jacks, N_JACKS)
  post({ t: 'listen', hear, rows: [rows.main[0], rows.main[1], rows.sub[0], rows.sub[1]], stage: stageRows(jacks, N_JACKS) })
}

const points = { in: new MeterPoint(), nodes: new MeterPoint(), jacks: new MeterPoint(), st: new MeterPoint(), cue: new MeterPoint(), cueB: new MeterPoint(), talk: new MeterPoint(), osc: new MeterPoint(), rec: new MeterPoint(), mon: new MeterPoint(), mons: new MeterPoint(), gate: new MeterPoint(), comp: new MeterPoint() }

function updateMeters(m: Dm7Peaks) {
  if (!active) return
  tapeAt(m.tape.pos / SAMPLE_RATE, m.tape.ended)
  const now = performance.now()
  const prev = dm7Meters.getState()
  const level = (p: MeterPoint, peaks: number[], old: number[]) => {
    const fall = p.fall(now)
    return peaks.map((v, k) => p.level(k, v, old[k] ?? -Infinity, now, fall))
  }
  const gr = (p: MeterPoint, gains: number[], old: number[]) => {
    const fall = p.fall(now)
    return gains.map((g, k) => Math.min(0, -p.level(k, g > 0 ? 1 / g : 1e9, -(old[k] ?? 0), now, fall, false)))
  }
  const next: Dm7Meters = {
    stripIn: level(points.in, m.stripIn, prev.stripIn),
    nodes: level(points.nodes, m.nodes, prev.nodes),
    gate: gr(points.gate, m.gate, prev.gate),
    comp: gr(points.comp, m.comp, prev.comp),
    jacks: level(points.jacks, m.jacks, prev.jacks),
    stereo: level(points.st, m.stereo, prev.stereo) as [number, number],
    cue: level(points.cue, m.cue, prev.cue) as [number, number],
    cueB: level(points.cueB, m.cueB, prev.cueB) as [number, number],
    talk: level(points.talk, m.talk, prev.talk),
    osc: level(points.osc, m.osc, prev.osc),
    rec: level(points.rec, m.rec, prev.rec),
    mon: level(points.mon, m.mon, prev.mon) as [number, number],
    mons: level(points.mons, m.mons, prev.mons),
    loud: m.loud,
    loudMax: [Math.max(prev.loudMax[0], m.loud[0]), Math.max(prev.loudMax[1], m.loud[1])],
    rta: m.rta.map((v, k) => Math.max(v, (prev.rta[k] ?? -Infinity) - 1)),
  }
  dm7Meters.setState(next)
  // the Rio OUTPUT LEDs (rioLevels) read the jacks the DM7 drives over Dante
  const rio: Record<string, number> = {}
  for (const r of rioOutJacks(dm7Live.getState().units, dm7Live.getState().state?.dante)) rio[r.jack] = next.jacks[r.port] ?? -Infinity
  if (Object.keys(rio).length || Object.keys(rioOutMeters.getState().jacks).length) rioOutMeters.setState({ jacks: rio })
  const lit = (v: number) => v > -Infinity
  setSoundHold('dm7-meters', next.nodes.some(lit) || next.jacks.some(lit))
}
