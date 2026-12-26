// The console's MIDI jacks and TC IN in the browser. MIDI: the computer's ports (Web MIDI: Chrome, Edge, Firefox; Safari has none), all of
// them together, for the console and the DSP engine alike. TC IN: the sound of the computer's input. The browser asks the user for either
// only when the console needs it.

import { produce, type Draft } from 'immer'
import { midiLamps } from './midiLamps'
import ltcUrl from './audio/ltcWorklet.ts?worker&url'
import { editPm7, pm7Live, replacePm7 } from './live'
import { tcIn, tcLost } from './model/events'
import { settle } from './model/links'
import { ccSent, clockTempo, echoes, midiWanted, onMidiSend, receive } from './model/midi'
import { MtcReader, type TcRead } from './model/timeCode'
import type { Pm7State } from './model/state'

const LAMP_MS = 120
/** Without code for this long it has stopped, ms. */
const LOST_MS = 300
const off: Partial<Record<'tx' | 'rx', ReturnType<typeof setTimeout>>> = {}
function flash(which: 'tx' | 'rx') {
  if (!midiLamps.getState()[which]) midiLamps.setState({ [which]: true })
  clearTimeout(off[which])
  off[which] = setTimeout(() => midiLamps.setState({ [which]: false }), LAMP_MS)
}

let access: MIDIAccess | null = null
let asked = false
let stop: (() => void) | null = null
let receiving = false
let lost: ReturnType<typeof setTimeout> | undefined
let ticks: number[] = []
const mtc = new MtcReader()
const live = () => pm7Live.getState().state

function send(b: readonly number[]) {
  if (!stop || !access) return
  for (const port of access.outputs.values()) port.send([...b])
  flash('tx')
}
/** An edit that takes linked channels along, as one of the panel. */
function edit(fn: (d: Draft<Pm7State>) => void) {
  const s = live()
  if (s) replacePm7(settle(s, produce(s, (d) => { fn(d) })))
}
function timeCode(r: TcRead) {
  editPm7((d) => tcIn(d, r.parts, Date.now(), r.late))
  clearTimeout(lost)
  lost = setTimeout(() => editPm7((d) => tcLost(d, Date.now() - LOST_MS)), LOST_MS)
}

/** One message from a port; `at`: when, ms. */
export function heard(b: readonly number[], at: number): void {
  const s = live()
  if (!s || !b.length) return
  if (b[0] !== 0xfe) flash('rx')
  if (b[0] === 0xf8) {
    // 24 clocks to a beat
    ticks = [...ticks.filter((t) => at - t < 3000), at].slice(-49)
    if (ticks.length > 24 && (ticks.length - 1) % 24 === 0) { const bpm = 60000 / ((at - ticks[0]) / ((ticks.length - 1) / 24)); editPm7((d) => clockTempo(d, bpm)) }
  } else {
    const time = s.events.source.startsWith('MTC') ? mtc.feed(b) : null
    if (time) timeCode(time)
    receiving = true
    try { edit((d) => receive(d, b)) } finally { receiving = false }
  }
  if (echoes(s, b)) send(b)
}

function listen() {
  if (access) for (const port of access.inputs.values()) port.onmidimessage = (e) => { if (stop && e.data) heard([...e.data], e.timeStamp) }
}
async function askPorts() {
  asked = true
  try {
    access = await navigator.requestMIDIAccess({ sysex: true }).catch(() => navigator.requestMIDIAccess())
    access.onstatechange = listen
    listen()
  } catch {
    // no Web MIDI in this browser, or the user said no
  }
}

let input: { stream: MediaStream; ctx: AudioContext } | null = null
let wantsInput = false
function closeInput() {
  input?.stream.getTracks().forEach((t) => t.stop())
  void input?.ctx.close()
  input = null
}
async function openInput() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    const ctx = new AudioContext()
    input = { stream, ctx }
    await ctx.audioWorklet.addModule(ltcUrl)
    if (!wantsInput) return closeInput()
    const node = new AudioWorkletNode(ctx, 'pm7-ltc', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
    node.port.onmessage = (e: MessageEvent<number[]>) => { if (live()?.events.source === 'TC IN') timeCode({ parts: e.data, late: 1 }) }
    ctx.createMediaStreamSource(stream).connect(node)
  } catch {
    // no input, or the user said no
    closeInput()
  }
}

function needs() {
  const s = live()
  if (stop && s && !asked && midiWanted(s)) void askPorts()
  const want = !!stop && s?.events.source === 'TC IN'
  if (want === wantsInput) return
  wantsInput = want
  if (want) void openInput()
  else closeInput()
}

/** The PM7 on screen plays: its jacks work from here to `stopPm7Midi`. */
export function startPm7Midi(): void {
  if (stop) return
  const offSend = onMidiSend((b) => { if (!receiving) send(b) })
  const offEdit = pm7Live.subscribe((now, old) => {
    if (now.state && old.state && now.deviceId === old.deviceId && now.state !== old.state && !receiving) ccSent(old.state, now.state).forEach(send)
    if (now.state !== old.state) needs()
  })
  stop = () => { offSend(); offEdit() }
  needs()
}
export function stopPm7Midi(): void {
  stop?.()
  stop = null
  clearTimeout(lost)
  needs()
}
