// The CL5 as a device of audiovibe studio (spec §15, plan 3a). The panel opens the console in a tab,
// keeps its state with the project and exports/imports the console's file. The console itself is
// the CL5_Web site unchanged: its stores are single copies, so one CL5 is open at a time.

import { createElement } from 'react'
import { produce } from 'immer'
import { clearLineCheck, fillLineCheck, setStartupMode, startupConsole, startupMode, type Startup } from './model/lineCheck'
import { parseConsole, SAVE_APP, saveFileName, serializeConsole } from './model/saveLoad'
import { clfToConsole, consoleToClf, isClf } from './model/clfConsole'
import clfTemplateUrl from './model/clf-fixtures/01-bos.CLF?url'
import { createFrontPanel } from './model/frontPanel'
import { setAudioActive, setAudioBase, setOtherMix, setExtraMix } from './audio/engine'
import { linkChannels, mixArgs, setExtraClaim, setOtherClaim, silentLoad, startAudio as bridge } from './ui/audioBridge'
import { yieldedJacks } from './model/jacks'
import { mountOnline, type ConsoleId } from './model/danteSetup'
import { copyHeadAmps, deviceGc, setDeviceGc } from './model/gainComp'
import { portKey } from './model/sourceBasis'
import { rioStage, type Hear, type Listener } from '@audiovibe/engine'
import { Console, CANVAS_H, CANVAS_W } from './ui/Console'
import { RearPanel, REAR_H, REAR_W, type RearPanelProps } from './ui/RearPanel'
import { useFrontPanel } from './ui/frontPanelStore'
import { loadDrive, useDrive } from './ui/drive'
import { liveConsole, processing, useStore } from './ui/store'
import { mountNetwork, setNetwork, setPeer, useNetwork } from './ui/network'
import type { ConsoleState } from './model/console'
import type { FrontPanelState } from './model/frontPanel'
import './ui/console.css'

export const CL5_CANVAS = { width: CANVAS_W, height: CANVAS_H } as const

/** The console at its own size (CANVAS_W × CANVAS_H); the panel scales it into the tab. */
export function CL5View() {
  return createElement(Console, { scale: 1, player: false })
}

export const CL5_REAR_CANVAS = { width: REAR_W, height: REAR_H } as const

/** The rear panel (OM p16): the panel keeps the cables of OMNI IN/OUT 1-8, the view draws the plugs. */
export function CL5RearView(props: RearPanelProps) {
  return createElement(RearPanel, props)
}
export type { RearJack, RearPanelProps } from './ui/RearPanel'

/** What the project keeps of the CL5: its save file (an object, ready for JSON) and the list of SAVE/LOAD. */
export function exportState(): unknown {
  const { files } = useDrive.getState()
  return { ...JSON.parse(exportFile()), ...(files.length && { usbFiles: files }) }
}

/** The windows, copy buffers and SAVE/LOAD list on screen are the last console's, maybe another project's. */
function clearSurface(usbFiles?: unknown): void {
  useStore.getState().editSurface((s) => {
    s.popup = s.chSelect = s.portSelect = s.rackSelect = null
    s.eqBuffer = s.dynBuffer = s.geqBuffer = s.peqBuffer = s.premiumBuffer = s.fxBuffer = null
  })
  loadDrive(usbFiles)
}

/** The CL5's save file as text (SETUP → SAVE/LOAD, RM p211-216). */
export function exportFile(): string {
  return serializeConsole(liveConsole(useStore.getState()), new Date(), useFrontPanel.getState().panel)
}

export function fileName(): string {
  return saveFileName(new Date())
}

export function parseFile(text: string): { ok: true; state: unknown } | { ok: false; error: string } {
  const r = parseConsole(text)
  // a file saved under the project's old name (cl5-demo-learning) is kept under the new one
  if (!r.ok) return { ok: false, error: r.error }
  // the SAVE/LOAD list of the project it came from stays there
  const { usbFiles: _list, ...state } = JSON.parse(text)
  return { ok: true, state: { ...state, app: SAVE_APP } }
}

/** The empty CL Editor file that a .CLF starts from (fetched once). */
let clfTemplate: Promise<Uint8Array> | null = null
const getClfTemplate = () =>
  (clfTemplate ??= fetch(clfTemplateUrl).then(async (r) => {
    if (!r.ok) throw new Error(`CLF template ${r.status}`)
    return new Uint8Array(await r.arrayBuffer())
  }).catch((e) => { clfTemplate = null; throw e }))

/**
 * A saved state (exportState / factoryState / the project's record) as a CL settings file (.CLF, RM p211),
 * the same file SETUP → SAVE/LOAD downloads. Null when the state is not a CL5 save.
 */
export async function stateToClf(state: unknown): Promise<Uint8Array | null> {
  let r: ReturnType<typeof parseConsole>
  try {
    r = parseConsole(JSON.stringify(state))
  } catch {
    return null
  }
  return r.ok ? consoleToClf(r.console, await getClfTemplate()) : null
}

/** Whether these bytes are a CL settings file (.CLF). */
export { isClf }

/**
 * A .CLF as a saved state (like exportState): the values whose place in the file is known, over a fresh
 * console. Null when the file cannot be read.
 */
export function clfToState(bytes: Uint8Array, mode: Startup = startupMode()): unknown {
  if (!isClf(bytes)) return null
  try {
    return JSON.parse(serializeConsole(clfToConsole(startupConsole(mode), bytes), new Date(), createFrontPanel()))
  } catch {
    return null
  }
}

/** Factory console (Scene 000) with the line check, front-panel knobs at the site defaults. */
export function resetState(): void {
  clearSurface()
  silentLoad(() => {
    useStore.getState().loadConsole(startupConsole())
    useFrontPanel.getState().loadPanel(createFrontPanel())
    mountNetwork()
  })
}

/**
 * audiovibe studio: which sounds the project plays. 'lineCheck' (the site's): a fresh console names
 * CH1-26 after them with low starting gains. 'plain' (the user's own, or none): factory names, icons
 * and gains, faders at 0 dB. Set before resetState / importState / factoryState.
 */
export function setStartup(mode: Startup): void {
  setStartupMode(mode)
}

/** The source changed while this console is open: CH1-26 names and the Rios' gains follow (only where the user has not changed them). */
export function convertStartup(mode: Startup): void {
  setStartupMode(mode)
  silentLoad(() => useStore.getState().editConsole((c) => (mode === 'plain' ? clearLineCheck(c) : fillLineCheck(c))))
}

/** Loads a saved state. Broken or foreign data opens the factory console and returns false. */
export function importState(data: unknown): boolean {
  let r: ReturnType<typeof parseConsole>
  try {
    r = data && typeof data === 'object' ? parseConsole(JSON.stringify(data)) : { ok: false, error: '' }
  } catch {
    r = { ok: false, error: '' }
  }
  if (!r.ok) {
    resetState()
    return false
  }
  const { console: loaded, frontPanel } = r
  clearSurface((data as { usbFiles?: unknown }).usbFiles)
  silentLoad(() => {
    useStore.getState().loadConsole(loaded)
    useFrontPanel.getState().loadPanel(frontPanel)
    mountNetwork()
  })
  return true
}

/** Called when the console memory, a front-panel knob or the SAVE/LOAD list changes (not when only a selection changes). */
export function onStateChange(cb: () => void): () => void {
  const a = useStore.subscribe((s, old) => s.console !== old.console && cb())
  const b = useFrontPanel.subscribe((s, old) => s.panel !== old.panel && cb())
  const d = useDrive.subscribe(() => cb())
  return () => {
    a()
    b()
    d()
  }
}

/** Starts the sound (loads the 26 tracks from `audioBase` the first time) and wakes it. */
export function startAudio(audioBase: string): void {
  setAudioBase(audioBase)
  bridge()
  setAudioActive(true)
}

/** Silences the console while its tab is closed. */
export function suspendAudio(): void {
  setAudioActive(false)
}

/** A fresh console's save file (factory + line check, default knobs), without touching the open console. */
export function factoryState(mode: Startup = startupMode()): unknown {
  return JSON.parse(serializeConsole(startupConsole(mode), new Date(), createFrontPanel()))
}

/** Head amp of one Rio input as the console sets it (I/O DEVICE HA, RM p31). */
export interface HeadAmpSetting {
  gain: number
  phantom: boolean
  hpf: boolean
  /** GC of the port (RM p31); left out where no channel takes it (get) or nothing is said of it (set). */
  gc?: boolean
  gcGain?: number
}

/**
 * The Rios on stage (audiovibe studio): UNIT ID and model of every switched-on Rio of the project.
 * They are the console's Dante network: mounted when they appear (DEVICE MOUNT, REMOTE HA ASSIGN),
 * VIRTUAL when they go (switched off or removed). Their inputs and outputs carry sound. Of several with
 * one UNIT ID the first works and the ID is marked CONFLICT / DUPLICATE (RM p154).
 */
export function setIoDevices(list: { unit: number; model: string }[]): void {
  setNetwork(list.map((d) => ({ id: d.unit, model: d.model })))
}

/** Called when the console asks a Rio to blink its LEDs (I/O DEVICE, a held Rio button, RM p156). */
export { onIdentify } from './ui/network'

/** The head amps of Rio `unit` as the console sets them (index 0 = input 1); empty when it has none. */
export function getHeadAmps(unit = 1): HeadAmpSetting[] {
  const c = processing(useStore.getState())
  const gcs = deviceGc(c)
  return (c.dante.ha[unit] ?? []).map(({ gain, phantom, hpf }, i) => ({ gain, phantom, hpf, ...gcs.get(portKey(unit, i + 1)) }))
}

/**
 * Rio `unit`'s own panel changed its head amps (audiovibe studio keeps the Rio and the console the same).
 * `silent`: starting gains, set without the click of the head amp's PAD.
 * Only differing inputs are written; equal settings change nothing (no loop back through onHeadAmpChange).
 */
export function setHeadAmps(ha: HeadAmpSetting[], unit = 1, silent = false): void {
  const cur = useStore.getState().console.dante.ha[unit] ?? []
  const differs = (i: number) => ha[i] && cur[i] && (cur[i].gain !== ha[i].gain || cur[i].phantom !== ha[i].phantom || cur[i].hpf !== ha[i].hpf)
  const gcs = deviceGc(useStore.getState().console)
  const gcDiffers = (i: number) => {
    const g = gcs.get(portKey(unit, i + 1))
    return !!g && !!ha[i] && ha[i].gc !== undefined && (g.gc !== ha[i].gc || (g.gc && g.gcGain !== ha[i].gcGain))
  }
  if (!cur.some((_, i) => differs(i) || gcDiffers(i))) return
  const write = () => useStore.getState().editConsole((c) => {
    c.dante.ha[unit].forEach((h, i) => {
      if (!ha[i]) return
      h.gain = ha[i].gain
      h.phantom = ha[i].phantom
      h.hpf = ha[i].hpf
    })
    setDeviceGc(c, unit, ha)
  })
  if (silent) silentLoad(write)
  else write()
}

/** The HPF cutoffs set on Rio `unit`'s own panel, in Hz (index 0 = input 1): heard, and shown by HA HPF (RM p59 O). */
export { setHpfHz as setHeadAmpHpfHz } from './ui/network'

/** Called when the console changes the head amps of any Rio, or their GC. */
export function onHeadAmpChange(cb: () => void): () => void {
  return useStore.subscribe((s, old) => (s.console.dante.ha !== old.console.dante.ha || (s.console.channels !== old.console.channels && gcKey(s.console) !== gcKey(old.console))) && cb())
}

/**
 * Two CL5s on the same Rios: a Rio's head amps are its own, so what the loaded console sets the other
 * one has too. The other console's saved state with them; the same object when nothing differs, or
 * when there is no (readable) state.
 */
export function shareHeadAmps(state: unknown): unknown {
  try {
    const live = processing(useStore.getState())
    return produce(state as { console: ConsoleState }, (d) => void copyHeadAmps(live, d.console))
  } catch {
    return state
  }
}

/** The loaded console takes the head amps of its Rios from the other console's saved state. */
export function takeHeadAmps(state: unknown): void {
  let r: ReturnType<typeof parseConsole>
  try {
    r = parseConsole(JSON.stringify(state))
  } catch {
    return
  }
  if (!r.ok) return
  const from = r.console
  const next = produce(useStore.getState().console, (d) => void copyHeadAmps(from, d))
  if (next !== useStore.getState().console) silentLoad(() => useStore.getState().editConsole((d) => void copyHeadAmps(from, d)))
}

/** Another CL5 of a project, as the other console's mixer runs it (`setOtherConsole`). */
export interface OtherConsole {
  /** Its saved state (exportState); missing or broken: the factory console. */
  state: unknown
  /** 'phones': the computer's speakers play its PHONES; 'stage' its jacks the `listeners` are plugged into. */
  hear: Hear
  listeners: Listener[]
  /** The other console is the project's FOH (its first CL5): it keeps a Rio output both consoles patch (model/jacks.ts yieldedJacks). */
  foh?: boolean
  /** Its place among the project's mixers (3: the recording console) and the loaded console's: the CONSOLE ID it takes when both have the same. */
  seat?: number
  mySeat?: number
  /** Its id in the project: its rear jacks' levels are named with it (audio/jackLevels.ts). */
  id?: string
}

/** The GC settings of a console, to see a change (channels change at every fader move). */
let gcMemo: { channels: ConsoleState['channels']; key: string }[] = []
function gcKey(c: ConsoleState): string {
  const hit = gcMemo.find((m) => m.channels === c.channels)
  if (hit) return hit.key
  const key = Object.values(c.channels).map((ch) => (ch.gc ? ch.gcGain : '')).join()
  gcMemo = [{ channels: c.channels, key }, ...gcMemo.slice(0, 2)]
  return key
}

interface Parsed { state: unknown; console: ConsoleState; panel: FrontPanelState }
let otherParsed: Parsed | null = null
let otherWanted: OtherConsole | null = null
let extraParsed: Parsed | null = null
let extraWanted: OtherConsole | null = null

/** A saved state as a console (missing or broken: the factory one); `was` when it is the same state. */
function parsedOf(state: unknown, was: Parsed | null): Parsed {
  if (was?.state === state && was) return was
  let r: ReturnType<typeof parseConsole> = { ok: false, error: '' }
  try {
    if (state && typeof state === 'object') r = parseConsole(JSON.stringify(state))
  } catch {
    // broken: factory console
  }
  return r.ok ? { state, console: r.console, panel: r.frontPanel } : { state, console: startupConsole(), panel: createFrontPanel() }
}

/**
 * A project with two CL5s (FOH and monitor): the one on screen is the loaded console; the other one
 * sounds too, from its saved state, mounted on the same Rios. null: there is no other console.
 */
export function setOtherConsole(o: OtherConsole | null): void {
  otherWanted = o
  push()
}

/**
 * Three CL5s (FOH, monitor and recording) listened to on the stage: the third one sounds besides the loaded and the
 * other one, from its saved state. It comes after the other one (a Rio output both patch stays with the other);
 * `foh`: it comes before the loaded one. No Dante lines to it. null: none.
 */
export function setExtraConsole(o: OtherConsole | null): void {
  extraWanted = o
  push()
}

// the Rio output stage changed: the other consoles' stage rows follow
rioStage.subscribe(() => {
  if (otherWanted || extraWanted) push()
})

function push() {
  pushing = true
  try {
    pushOther()
    pushExtra()
  } finally {
    pushing = false
  }
}

function pushOther() {
  const o = otherWanted
  if (!o) {
    otherParsed = null
    setPeer(null)
    setOtherClaim(null)
    setOtherMix(null)
    return
  }
  // the Rios of the project, as on the loaded console (DEVICE MOUNT)
  const p = (otherParsed = parsedOf(o.state, otherParsed))
  const foh = !!o.foh
  const ids = consoleIds(useStore.getState().console.system.danteSetup.consoleId, p.console.system.danteSetup.consoleId, foh, o)
  if (ids.mine !== useStore.getState().console.system.danteSetup.consoleId) {
    useStore.getState().editConsole((d) => void (d.system.danteSetup.consoleId = ids.mine))
  }
  const live = processing(useStore.getState())
  const c = produce(p.console, (d) => {
    mountOnline(d.dante, d.system.danteSetup)
    copyHeadAmps(live, d)
    d.system.danteSetup.consoleId = ids.his
  })
  // the consoles see each other on the network unless one has CONSOLE ID OFF
  const net = ids.mine !== 'OFF' && ids.his !== 'OFF'
  const his = net ? (ids.his as number) : null
  const mine = net ? (ids.mine as number) : null
  setPeer(his)
  setOtherClaim({ console: c, foh, link: { from: his, send: linkChannels(c, mine) } })
  setOtherMix({ ...mixArgs(c, p.panel, o.hear, o.listeners, yieldedJacks(c, live, foh), { from: mine, send: linkChannels(live, his) }), id: o.id })
}

/** After pushOther: the extra console gives way to the other one. */
function pushExtra() {
  const o = extraWanted
  if (!o) {
    if (!extraParsed) return
    extraParsed = null
    setExtraClaim(null)
    setExtraMix(null)
    return
  }
  const p = (extraParsed = parsedOf(o.state, extraParsed))
  const live = processing(useStore.getState())
  const c = produce(p.console, (d) => {
    mountOnline(d.dante, d.system.danteSetup)
    copyHeadAmps(live, d)
  })
  setExtraClaim(o.foh ? c : null)
  const yielded = [...(otherParsed ? yieldedJacks(c, otherParsed.console, false) : []), ...yieldedJacks(c, live, !!o.foh)]
  setExtraMix({ ...mixArgs(c, p.panel, o.hear, o.listeners, yielded), id: o.id })
}

/** CONSOLE IDs of the two consoles: factory consoles are both #1 (RM p227), so the later one takes the first free ID, the recording one #3. */
function consoleIds(mine: ConsoleId, his: ConsoleId, hisIsFoh: boolean, seats: { seat?: number; mySeat?: number }): { mine: ConsoleId; his: ConsoleId } {
  if (mine === 'OFF' || mine !== his) return { mine, his }
  const free: ConsoleId = (hisIsFoh ? seats.mySeat : seats.seat) === 3 && mine !== 3 ? 3 : mine === 1 ? 2 : 1
  return hisIsFoh ? { mine: free, his } : { mine, his: free }
}

// setPeer changes the network too: no second round for it
let pushing = false
function repushOther() {
  if (!pushing && otherWanted) push()
}
useNetwork.subscribe(repushOther)
// What the loaded console changes for the other one: a Rio output it patches (the other one may have to
// give it up, or may take it back), the Rios' head amps and GC, the lines between them, its CONSOLE ID
useStore.subscribe((s, old) => {
  if (!otherWanted) return
  const [a, b] = [processing(s), processing(old)]
  if (a.dante !== b.dante || a.system.danteSetup !== b.system.danteSetup || gcKey(a) !== gcKey(b)) repushOther()
})
