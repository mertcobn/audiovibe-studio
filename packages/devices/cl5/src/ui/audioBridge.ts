// Connects the console model to the audio engine. The computer's speakers play the console's PHONES
// output, or, when the panel listens to the stage, the speakers and in-ears plugged
// into the jacks of this console's Rio and its OMNI OUT (@audiovibe/engine listening).

import { listening, listenRows, offStage, rioStage, setHeadAmpHpf, stageRows, type Hear, type Listener } from '@audiovibe/engine'
import { compensatedGains, headAmpHpf } from '../model/gainComp'
import { padSwitches } from '../model/headamp'
import { masterFrequency } from '../model/systemSetup'
import type { OscParams } from '../audio/oscillatorDsp'
import { connectMic, initAudio, padClick, setMix, setOscillator, setRioGains } from '../audio/engine'
import type { MixArgs } from '../audio/engine'
import type { StageGains } from '../audio/mixWorklet'
import { consoleDeviceId, isVirtual, onlineDevices, onlineIo, type OnlineDevice } from '../model/danteSetup'
import { makeBasis, omniInKey, portKey } from '../model/sourceBasis'
import { OMNI_COUNT } from '../model/patch'

/** The engine's names of the OMNI IN jacks. */
const OMNI_IN_PORTS = Array.from({ length: OMNI_COUNT }, (_, i) => omniInKey(i + 1))
import { BUS_IDS, outputStage } from '../model/signalPath'
import { RACK_METER_PORTS, rackPortRows, rackProcFeeds, reverbFeeds } from '../model/rackPath'
import { rackProcs } from '../model/rackProc'
import { consoleGraph } from '../model/nodeGraph'
import { danteAudio } from '../model/danteAudio'
import { deviceOutputDelays, inputDelays, portDelayMs } from '../model/delays'
import { MAX_TAP_COLS } from '../audio/delayDsp'
import { deviceOutputFeeds, portFeeds } from '../model/outputPorts'
import { keyInCueFilter, monitorFeeds } from '../model/monitorPath'
import { oscPortRows, OSC_PORTS } from '../model/oscillator'
import { talkbackJackRow, TB_PORT } from '../model/talkback'
import { aesFirst, aesPair, patchedRioJacks, REAR_PORTS, rioOutKey, yieldedJacks } from '../model/jacks'
import { monitorLevelGain, type FrontPanelState } from '../model/frontPanel'
import type { ConsoleState } from '../model/console'
import { processing, useStore } from './store'
import { useFrontPanel } from './frontPanelStore'
import { endReboot, useNetwork } from './network'

/**
 * The I/O devices the console hears and feeds: mounted and on the network (not VIRTUAL, RM p154).
 * On its own the CL5 has one, the stage Rio3224-D (Y001); in audiovibe studio every switched-on Rio.
 */
function liveDevices(c: ConsoleState): OnlineDevice[] {
  const setup = c.system.danteSetup
  return onlineIo().filter((o) => c.dante.devices.some((d) => d.id === o.id && d.model === o.model && !isVirtual(setup, d)))
}

/** Dante lines one console can take from the other (one audio node output: 32 channels). */
export const MAX_LINKS = 32

/** The two CL5s of a project on one network: which of the other console's Dante outputs this one hears, and which of its own it sends. */
export interface ConsoleLink {
  /** CONSOLE ID of the other console (null: none, or off the network). */
  from: number | null
  /** This console's Dante outputs the other one hears (its linkChannels). */
  send: number[]
}
const NO_LINK: ConsoleLink = { from: null, send: [] }

/** The Dante outputs of console `from` this console hears: the console mounted, and patched on DANTE INPUT PATCH. */
export function linkChannels(c: ConsoleState, from: number | null): number[] {
  if (from === null || c.system.danteSetup.consoleId === 'OFF') return []
  const id = consoleDeviceId(from)
  if (!c.dante.devices.some((d) => d.id === id && d.model === 'CL5')) return []
  const chs = c.dante.inputPatch.flatMap((s) => (s?.device === id ? [s.ch] : []))
  return [...new Set(chs)].sort((a, b) => a - b).slice(0, MAX_LINKS)
}

/** The model's first columns: every input of the live devices ("Y1.1" … "Y1.32", "Y2.1" …), then OMNI IN 1-8. */
function inputPorts(devices: OnlineDevice[]): string[] {
  return [...devices.flatMap((d) => Array.from({ length: d.inputs }, (_, i) => portKey(d.id, i + 1))), ...OMNI_IN_PORTS]
}

/** The head amp gains last heard, to hear their PAD switch; null: none yet (a console just loaded does not click). */
let heardGains: Record<string, number> | null = null

/** Around loading a console: its head amps are set at once, silently. */
export function silentLoad(load: () => void): void {
  heardGains = null
  endReboot()
  load()
  heardGains = null
}

function pushGains(c: ConsoleState) {
  const gains: Record<string, number> = {}
  for (const d of liveDevices(c)) (c.dante.ha[d.id] ?? []).forEach((h, i) => (gains[portKey(d.id, i + 1)] = h.gain))
  // The console's own head amps on its OMNI IN jacks (OM p16)
  c.omniHa.forEach((h, i) => (gains[omniInKey(i + 1)] = h.gain))
  const own = compensatedGains(c, gains)
  const was = heardGains
  heardGains = gains
  const pads = was ? Object.keys(gains).filter((p) => p in was && padSwitches(was[p], gains[p])) : []
  if (pads.length) padClick(pads)
  // GC the other console set on a port no channel of this one hears
  setRioGains(otherClaim ? compensatedGains(otherClaim.console, own) : own)
  setHeadAmpHpf(headAmpHpf(c, liveDevices(c).map((d) => d.id), useNetwork.getState().hpfHz))
}

/** The project's other CL5 (device.ts setOtherConsole) and whether it is the FOH: the Rio outputs it keeps. */
interface OtherClaim {
  console: ConsoleState
  foh: boolean
  /** The lines between the two consoles, from this console's side. */
  link?: ConsoleLink
}
let otherClaim: OtherClaim | null = null
/** With three CL5s, the third one that sounds (device.ts setExtraConsole) while it comes before this one: it keeps its Rio outputs. */
let extraClaim: ConsoleState | null = null
let extraKey = ''
let otherKey = ''
let repush: (() => void) | null = null

export function setOtherClaim(x: OtherClaim | null): void {
  otherClaim = x
  const key = x ? JSON.stringify([x.foh, patchedRioJacks(x.console), x.link]) : ''
  if (key === otherKey) return
  otherKey = key
  repush?.()
}

export function setExtraClaim(c: ConsoleState | null): void {
  extraClaim = c
  const key = c ? JSON.stringify(patchedRioJacks(c)) : ''
  if (key === extraKey) return
  extraKey = key
  repush?.()
}

function pushMix(c: ConsoleState, panel: FrontPanelState) {
  const { hear, listeners } = listening.getState()
  const yielded = otherClaim ? yieldedJacks(c, otherClaim.console, !otherClaim.foh) : []
  if (extraClaim) yielded.push(...yieldedJacks(c, extraClaim, false))
  const m = mixArgs(c, panel, hear, listeners, yielded, otherClaim?.link, useNetwork.getState().rebooting)
  setMix(m.basis, m.graph, m.stages, m.taps, m.reverbs, m.rackRows, m.clock, m.dante)
}

/**
 * The console model as a mixer runs it: what the computer's speakers play is the console's PHONES
 * output (`hear` 'phones') or the listened speakers plugged into its jacks ('stage').
 */
export function mixArgs(c: ConsoleState, panel: FrontPanelState, hear: Hear, listeners: Listener[], yielded: readonly string[] = [], link: ConsoleLink = NO_LINK, down = false): MixArgs {
  const devices = liveDevices(c)
  const ports = [...inputPorts(devices), ...linkChannels(c, link.from).map((ch) => portKey(consoleDeviceId(link.from!), ch))]
  const basis = makeBasis(ports)
  const n = ports.length
  // Every channel and bus is a node with its HPF and EQ (nodeGraph.ts); effect sends and returns
  // through the racks included (rackPath.ts)
  const graph = consoleGraph(c, basis, n)
  const feeds = graph.feeds
  const monLevel = monitorLevelGain(panel.monitorLevel)
  const mon = monitorFeeds(c, basis, n, feeds, monLevel)
  // Each Rio's OUTPUT 1-16 and AES/EBU 17-24 through its OUTPUT PATCH (RM p155-156)
  const rioJacks: string[] = []
  const rioOut: number[][] = []
  const rioDelays: number[] = []
  for (const d of devices) {
    if (!d.outputs) continue
    const delays = deviceOutputDelays(c, d.id)
    deviceOutputFeeds(c, d.id, basis, n, feeds, monLevel)
      .forEach((row, k) => {
        const jack = rioOutKey(d.id, k + 1)
        rioJacks.push(jack)
        // a jack the other console drives (model/jacks.ts yieldedJacks) carries nothing from this one
        rioOut.push(down || yielded.includes(jack) ? row.map(() => 0) : row)
        rioDelays.push(delays[k] ?? 0)
      })
  }
  const omni = portFeeds(c, basis, n, REAR_PORTS, feeds, monLevel)
  const linkPorts = link.send.map((ch) => `DANTE${ch}`)
  const lines = portFeeds(c, basis, n, linkPorts, feeds, monLevel)
  const omniDelays = REAR_PORTS.map((j) => portDelayMs(c, j))
  const width = mon.phones[0].length
  // A jack with a delay is heard through its delayed tap (mixWorklet.ts): Rio jacks, then the rear ports
  const jacks: Record<string, number[]> = {}
  const jackDelays = [...rioDelays, ...omniDelays]
  let wide = width
  ;[...rioJacks, ...REAR_PORTS].forEach((j, t) => {
    const row = t < rioJacks.length ? rioOut[t] : omni[j]
    if (!(jackDelays[t] > 0) || t >= MAX_TAP_COLS) return void (jacks[j] = row)
    const unit = Array<number>(width + t + 1).fill(0)
    unit[width + t] = 1
    jacks[j] = unit
    wide = Math.max(wide, unit.length)
  })
  // One AES/EBU cable carries two channels (OM p21)
  for (const j of rioJacks) {
    const m = /^(.*\.OUT)(\d+)$/.exec(j)!
    if (aesFirst(Number(m[2])) && jacks[`${m[1]}${Number(m[2]) + 1}`]) jacks[j] = aesPair(jacks[j], jacks[`${m[1]}${Number(m[2]) + 1}`])
  }
  jacks.DIGOUT = aesPair(jacks.DIGOUTL, jacks.DIGOUTR)
  const out =
    hear === 'stage'
      ? listenRows(offStage(listeners), jacks, wide)
      : { main: mon.phones, sub: [Array<number>(width).fill(0), Array<number>(width).fill(0)] }
  const source = c.system.wordClock
  return {
    osc: oscParams(c),
    clock: { source, ok: masterFrequency(source) !== 'UNLOCK' },
    dante: danteAudio(c.system.danteSetup, onlineDevices().length + 1, down),
    basis: ports,
    graph: { rows: graph.rows, order: graph.order, eq: graph.eq, dyn: graph.dyn, keys: graph.keys, inserts: graph.inserts, racks: rackProcs(c), delays: inputDelays(c) },
    stages: BUS_IDS.map((b) => {
      const s = outputStage(c, b)
      return [s.preEq, s.preFader, s.postOn] satisfies StageGains
    }),
    taps: {
      rioJacks,
      rioOut,
      omniOut: REAR_PORTS.map((j) => omni[j]),
      rioDelays,
      omniDelays,
      cue: mon.cue,
      monitor: mon.monitor,
      // The computer's speakers: the console's PHONES output or the stage (Mert, decision 34)
      speakers: [out.main[0], out.main[1]],
      subs: [out.sub[0], out.sub[1]],
      rackPorts: [...RACK_METER_PORTS, ...OSC_PORTS, TB_PORT],
      rack: [...rackPortRows(c, basis, n, feeds), ...oscPortRows(c, n), talkbackJackRow(n)],
      links: linkPorts.map((p) => (down ? lines[p].map(() => 0) : lines[p])),
      // the listened Rio OUT jacks, for the Rio output stage (its OUTPUT GAIN, PHS, DLY)
      stage: stageRows(jacks, wide),
      linkDelays: linkPorts.map((p) => portDelayMs(c, p)),
      cueFilter: keyInCueFilter(c),
      cueFilterSpeakers: hear === 'phones',
    },
    // The reverbs of the EFFECT racks (model/reverb.ts)
    reverbs: reverbFeeds(c, basis, n, feeds),
    // The rack units that process (model/rackProc.ts), fed by their patch
    rackRows: rackProcFeeds(c, basis, n, feeds),
  }
}

/** The oscillator's waveform settings (RM p117-118); its LEVEL and ASSIGN are in the mixer gains. */
function pushOsc(c: ConsoleState) {
  setOscillator(oscParams(c))
}

function oscParams(c: ConsoleState): OscParams {
  const o = c.monitor.oscillator
  return { mode: o.mode, freq: o.freq, freqR: o.freqR, hpf: o.hpf, lpf: o.lpf, width: o.width, interval: o.interval, running: o.output }
}

let bridged = false

/** Connects the stores to the engine and starts loading the sound. Safe to call more than once. */
export function startAudio(): void {
  if (bridged) return
  bridged = true
  pushGains(processing(useStore.getState()))
  pushOsc(processing(useStore.getState()))
  const panel = () => useFrontPanel.getState().panel
  const push = () => pushMix(processing(useStore.getState()), panel())
  repush = push
  push()
  // In PREVIEW mode the sound follows the current scene, not the previewed one (RM p100)
  useStore.subscribe((st, old) => {
    const s = processing(st)
    const prev = processing(old)
    // The gains follow the head amps and which Rios are live: a console loaded while its Rio is on
    // the network mounts it afterwards (DEVICE MOUNT) without touching the head amps (Mert, 10 Aralık 2026:
    // "riolar açık başlıyor ama ses gelmiyor")
    if (s.dante !== prev.dante || s.omniHa !== prev.omniHa || s.system.danteSetup !== prev.system.danteSetup || s.channels !== prev.channels || s.patch !== prev.patch) pushGains(s)
    if (s.monitor.oscillator !== prev.monitor.oscillator) pushOsc(s)
    // The mic goes into the TALKBACK jack the first time talkback is turned on (decision 45)
    if (s.monitor.talkback.on && !prev.monitor.talkback.on) void connectMic()
    // Faders, pan, patch and inserts change the bus gains.
    if (s !== prev) pushMix(s, panel())
  })
  // MONITOR LEVEL
  useFrontPanel.subscribe((st, old) => {
    if (st.panel.monitorLevel !== old.panel.monitorLevel) push()
  })
  // The panel's PHONES / stage switch, its cables and listen switches
  listening.subscribe(push)
  rioStage.subscribe(push)
  // The Rios on the network (audiovibe studio)
  useNetwork.subscribe(() => {
    pushGains(processing(useStore.getState()))
    push()
  })
  // The engine wakes the sound on the first click (browsers keep it suspended until then)
  void initAudio()
}
