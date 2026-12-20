// The DM7's mixer in the shared audio engine (@audiovibe/engine): the engine plays the source into the
// DM7's inputs (head amp per port, "dm7-1:IN5"), this mixer worklet mixes them (dm7Worklet.ts) and
// plays the phones or the listened stage on the computer's speakers. A copy of the X32's (x32 engine.ts).

import { activeInputs } from '../model/patch'
import { engineGraph, feeds, listening, listenRows, MAX_FEEDS, MeterPoint, rioOutMeters, routing, SAMPLE_RATE, setPortGains, setSoundHold, startEngine } from '@audiovibe/engine'
import workletUrl from './dm7Worklet.ts?worker&url'
import { rackMessage } from './rackParams'
import { recEnded, setRecorderBackend, type RecorderBackend } from '../recorder'
import { inputMap, listenJacks, portGains, stateGains, stripProcs } from './params'
import { rioOutJacks } from '../model/patch'
import { N_JACKS, type Dm7Peaks, type StripProc, type ToDm7Worklet } from './protocol'
import { OUTPUT_JACKS } from '../layout'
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
      numberOfOutputs: 2,
      outputChannelCount: [2, 2],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { inputs: MAX_FEEDS },
    })
    node.port.onmessage = (e: MessageEvent<Dm7Peaks>) => {
      if (e.data.t === 'meters') updateMeters(e.data)
    }
    for (let i = 0; i < MAX_FEEDS; i++) g.tracks.connect(node, i, i)
    outs = [ctx.createGain(), ctx.createGain()]
    outs.forEach((gain, k) => {
      gain.gain.value = active ? 1 : 0
      node!.connect(gain, k)
      gain.connect(k === 0 ? g.main : g.sub)
    })
    sentProc = []
    sentRack = ''
    setRecorderBackend(recorderBackend(ctx, outs[0]))
    pushAll()
    routing.subscribe(pushInputs)
    listening.subscribe(pushListen)
    dm7Live.subscribe((s, old) => {
      if ((s.state?.patch.inputs !== old.state?.patch.inputs || s.state?.monitor.talkback.src !== old.state?.monitor.talkback.src) && s.deviceId === old.deviceId) pushInputs()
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

function pushInputs() {
  const { deviceId: id, units, state } = dm7Live.getState()
  if (!node || !id) return
  post({ t: 'inputs', map: inputMap(id, feeds().map((f) => f.port), units, state ? activeInputs(state.patch) : [], state?.monitor.talkback.src) })
}

function pushState() {
  const { deviceId, state, units } = dm7Live.getState()
  if (deviceId !== lastId) {
    lastId = deviceId
    pushInputs()
  }
  if (!state || !deviceId) return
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
  const rack = JSON.stringify(state.rack) + state.patch.inputs.join()
  if (rack !== sentRack) {
    sentRack = rack
    post(rackMessage(state, SAMPLE_RATE))
  }
}

/** The listened stage: each listener hears the DM7 jack its cable is plugged into (OMNI OUT 3…, a Rio's OUTPUT 3 over Dante). */
function pushListen() {
  const { hear, listeners } = listening.getState()
  const jacks = listenJacks(dm7Live.getState().units)
  const rows = listenRows(listeners, jacks, N_JACKS)
  post({ t: 'listen', hear, rows: [rows.main[0], rows.main[1], rows.sub[0], rows.sub[1]] })
}

const points = { in: new MeterPoint(), nodes: new MeterPoint(), jacks: new MeterPoint(), st: new MeterPoint(), cue: new MeterPoint(), mon: new MeterPoint(), gate: new MeterPoint(), comp: new MeterPoint() }

function updateMeters(m: Dm7Peaks) {
  if (!active) return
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
    mon: level(points.mon, m.mon, prev.mon) as [number, number],
    loud: m.loud,
    loudMax: [Math.max(prev.loudMax[0], m.loud[0]), Math.max(prev.loudMax[1], m.loud[1])],
    rta: m.rta.map((v, k) => Math.max(v, (prev.rta[k] ?? -Infinity) - 1)),
  }
  dm7Meters.setState(next)
  // the Rio OUTPUT LEDs (rioLevels) read the jacks the DM7 drives over Dante
  const rio: Record<string, number> = {}
  for (const r of rioOutJacks(dm7Live.getState().units)) rio[r.jack] = next.jacks[OUTPUT_JACKS.indexOf(r.omni)] ?? -Infinity
  if (Object.keys(rio).length || Object.keys(rioOutMeters.getState().jacks).length) rioOutMeters.setState({ jacks: rio })
  const lit = (v: number) => v > -Infinity
  setSoundHold('dm7-meters', next.nodes.some(lit) || next.jacks.some(lit))
}

/** RECORDER (recorder.ts): records the DM7's main output with a MediaRecorder; a take plays on the computer. */
function recorderBackend(c: AudioContext, src: AudioNode): RecorderBackend {
  let rec: MediaRecorder | null = null
  let dest: MediaStreamAudioDestinationNode | null = null
  let chunks: Blob[] = []
  let t0 = 0
  const audio = new Audio()
  audio.onended = recEnded
  return {
    start() {
      dest = c.createMediaStreamDestination()
      src.connect(dest)
      rec = new MediaRecorder(dest.stream)
      chunks = []
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.start()
      t0 = performance.now()
    },
    stop() {
      const r = rec
      const d = dest
      rec = null
      dest = null
      if (!r) return Promise.resolve(null)
      return new Promise((done) => {
        r.onstop = () => {
          if (d) src.disconnect(d)
          done({ url: URL.createObjectURL(new Blob(chunks, { type: r.mimeType })), seconds: (performance.now() - t0) / 1000 })
        }
        r.stop()
      })
    },
    play(url) {
      audio.src = url
      void audio.play()
    },
    pause() {
      audio.pause()
    },
  }
}
