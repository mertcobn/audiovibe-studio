// The X32's MIDI jacks are the computer's MIDI ports (Web MIDI: Chrome, Edge, Firefox; Safari has none).
// The browser is asked for them only when the console uses MIDI (model/midi.ts midiWanted): the prompt
// would otherwise come up for everyone. Everything is sent to all ports and heard from all of them.

import { createStore } from 'zustand/vanilla'
import { editX32, replaceX32, x32Live } from '../live'
import { onCueMidi } from '../model/cues'
import { cueBytes, dawActive, dawFader, dawIn, dawKey, midiWanted, receive, sentByAssign, type Bytes, type DawKey } from '../model/midi'
import { loadScene } from '../ui/screen/specs'

/** SETUP › remote shows this: not asked for yet, refused or missing, or the names of the ports. */
export const midiPorts = createStore<{ status: 'off' | 'none' | 'on'; ins: string[]; outs: string[] }>(() => ({ status: 'off', ins: [], outs: [] }))

let access: MIDIAccess | null = null
let asked = false
let active = false
let receiving = false
let zone = 0
let stop: (() => void) | null = null

const live = () => x32Live.getState().state
const usable = () => {
  const s = live()
  return active && !!s && midiWanted(s) && s.ui.power === 'on'
}

function send(out: Bytes[]) {
  if (!access || !out.length || !usable()) return
  for (const port of access.outputs.values()) for (const b of out) port.send(b)
}

function heard(e: MIDIMessageEvent) {
  const s = live()
  if (!e.data || !s || !usable()) return
  const b = [...e.data]
  receiving = true
  try {
    if (dawActive(s)) {
      const r = dawIn(s, b, zone)
      zone = r.zone
      send(r.out)
      if (r.state !== s) replaceX32(() => r.state)
    }
    replaceX32((x) => {
      const r = receive(x, b)
      return r.scene !== undefined && x.scenes[r.scene] ? loadScene(r.state, r.scene) : r.state
    })
  } finally {
    receiving = false
  }
}

function listen() {
  if (!access) return
  for (const port of access.inputs.values()) port.onmidimessage = heard
  const names = (m: MIDIInputMap | MIDIOutputMap) => [...m.values()].map((p) => p.name ?? '')
  midiPorts.setState({ status: 'on', ins: names(access.inputs), outs: names(access.outputs) })
}

async function ask() {
  if (asked || !usable()) return
  asked = true
  try {
    access = await navigator.requestMIDIAccess()
    access.onstatechange = listen
    listen()
  } catch {
    // no Web MIDI in this browser, or the user said no
    midiPorts.setState({ status: 'none' })
  }
}

/** The X32 on screen plays: its MIDI works from here to the returned call. */
export function startX32Midi(): () => void {
  stop?.()
  active = true
  const offCue = onCueMidi((m) => send(cueBytes(m)))
  const offEdit = x32Live.subscribe((now, old) => {
    if (now.state && old.state && now.deviceId === old.deviceId && now.state !== old.state && !receiving) send(sentByAssign(old.state, now.state))
    void ask()
  })
  void ask()
  const end = () => {
    active = false
    offCue()
    offEdit()
    if (stop === end) stop = null
  }
  stop = end
  return end
}

/** A key of the group section in DAW REMOTE. */
export function pressDaw(kind: DawKey, i: number, down: boolean): void {
  replaceX32((s) => {
    const r = dawKey(s, kind, i, down)
    send(r.out)
    return r.state
  })
}

const touched: (ReturnType<typeof setTimeout> | null)[] = Array(8).fill(null)
/** A group fader in DAW REMOTE; half a second without a move is a let go. */
export function moveDaw(i: number, pos: number): void {
  replaceX32((s) => {
    const r = dawFader(s, i, pos, touched[i] ? 'move' : 'touch')
    send(r.out)
    return r.state
  })
  if (touched[i]) clearTimeout(touched[i])
  touched[i] = setTimeout(() => {
    touched[i] = null
    const s = live()
    if (s) send(dawFader(s, i, pos, 'release').out)
  }, 500)
}

/** The DAW REMOTE key: the group section is the DAW's, or the console's again. */
export const toggleDaw = (): void => editX32((d) => void (d.ui.daw.on = d.setup.remote.on && !d.ui.daw.on))
