// The CL5 as a device of audiovibe studio (spec §15, plan 3a). The panel opens the console in a tab,
// keeps its state with the project and exports/imports the console's file. The console itself is
// the CL5_Web site unchanged: its stores are single copies, so one CL5 is open at a time.

import { createElement } from 'react'
import { produce } from 'immer'
import { clearLineCheckNames, fillLineCheckNames, setStartupMode, startupConsole, startupMode, type Startup } from './model/lineCheck'
import { parseConsole, saveFileName, serializeConsole } from './model/saveLoad'
import { createFrontPanel } from './model/frontPanel'
import { setAudioActive, setAudioBase, setOtherMix } from './audio/engine'
import { mixArgs, setOtherClaim, startAudio as bridge } from './ui/audioBridge'
import { yieldedJacks } from './model/jacks'
import { mountOnline } from './model/danteSetup'
import type { Hear, Listener } from '@audiovibe/engine'
import { Console, CANVAS_H, CANVAS_W } from './ui/Console'
import { RearPanel, REAR_H, REAR_W, type RearPanelProps } from './ui/RearPanel'
import { useFrontPanel } from './ui/frontPanelStore'
import { liveConsole, processing, useStore } from './ui/store'
import { mountNetwork, setNetwork, useNetwork } from './ui/network'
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

/** The whole console and its front-panel knobs, as the CL5's save file (an object, ready for JSON). */
export function exportState(): unknown {
  return JSON.parse(exportFile())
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
  return r.ok ? { ok: true, state: JSON.parse(text) } : { ok: false, error: r.error }
}

/** Factory console (Scene 000) with the line check, front-panel knobs at the site defaults. */
export function resetState(): void {
  useStore.getState().loadConsole(startupConsole())
  useFrontPanel.getState().loadPanel(createFrontPanel())
  mountNetwork()
}

/**
 * audiovibe studio: which sounds the project plays. 'lineCheck' (the site's): a fresh console names
 * CH1-26 after them with low starting gains. 'plain' (the user's own, or none): factory names, icons
 * and gains, faders at 0 dB. Set before resetState / importState / factoryState.
 */
export function setStartup(mode: Startup): void {
  setStartupMode(mode)
}

/** The source changed while this console is open: CH1-26 names follow (only where the user has not renamed them). */
export function convertNames(mode: Startup): void {
  setStartupMode(mode)
  useStore.getState().editConsole((c) => (mode === 'plain' ? clearLineCheckNames(c) : fillLineCheckNames(c)))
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
  // The user's own sounds: a console saved with the site's channel names takes the factory ones back.
  useStore.getState().loadConsole(startupMode() === 'plain' ? produce(r.console, clearLineCheckNames) : r.console)
  useFrontPanel.getState().loadPanel(r.frontPanel)
  mountNetwork()
  return true
}

/** Called when the console memory or a front-panel knob changes (not when only a selection changes). */
export function onStateChange(cb: () => void): () => void {
  const a = useStore.subscribe((s, old) => s.console !== old.console && cb())
  const b = useFrontPanel.subscribe((s, old) => s.panel !== old.panel && cb())
  return () => {
    a()
    b()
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
}

/**
 * The Rios on stage (audiovibe studio): UNIT ID and model of every switched-on Rio of the project.
 * They are the console's Dante network: mounted when they appear (DEVICE MOUNT, REMOTE HA ASSIGN),
 * VIRTUAL when they go (switched off or removed). Their inputs and outputs carry sound.
 */
export function setIoDevices(list: { unit: number; model: string }[]): void {
  setNetwork(list.map((d) => ({ id: d.unit, model: d.model })))
}

/** The head amps of Rio `unit` as the console sets them (index 0 = input 1); empty when it has none. */
export function getHeadAmps(unit = 1): HeadAmpSetting[] {
  return (processing(useStore.getState()).dante.ha[unit] ?? []).map(({ gain, phantom, hpf }) => ({ gain, phantom, hpf }))
}

/**
 * Rio `unit`'s own panel changed its head amps (audiovibe studio keeps the Rio and the console the same).
 * Only differing inputs are written; equal settings change nothing (no loop back through onHeadAmpChange).
 */
export function setHeadAmps(ha: HeadAmpSetting[], unit = 1): void {
  const cur = useStore.getState().console.dante.ha[unit] ?? []
  const differs = (i: number) => ha[i] && cur[i] && (cur[i].gain !== ha[i].gain || cur[i].phantom !== ha[i].phantom || cur[i].hpf !== ha[i].hpf)
  if (!cur.some((_, i) => differs(i))) return
  useStore.getState().editConsole((c) => {
    c.dante.ha[unit].forEach((h, i) => {
      if (!ha[i]) return
      h.gain = ha[i].gain
      h.phantom = ha[i].phantom
      h.hpf = ha[i].hpf
    })
  })
}

/** Called when the console changes the head amps of any Rio. */
export function onHeadAmpChange(cb: () => void): () => void {
  return useStore.subscribe((s, old) => s.console.dante.ha !== old.console.dante.ha && cb())
}

/** The second CL5 of a project, as the other console's mixer runs it (`setOtherConsole`). */
export interface OtherConsole {
  /** Its saved state (exportState); missing or broken: the factory console. */
  state: unknown
  /** 'phones': the computer's speakers play its PHONES; 'stage' its jacks the `listeners` are plugged into. */
  hear: Hear
  listeners: Listener[]
  /** The other console is the project's FOH (its first CL5): it keeps a Rio output both consoles patch (model/jacks.ts yieldedJacks). */
  foh?: boolean
}

let otherParsed: { state: unknown; console: ConsoleState; panel: FrontPanelState } | null = null
let otherWanted: OtherConsole | null = null

/**
 * A project with two CL5s (FOH and monitor): the one on screen is the loaded console; the other one
 * sounds too, from its saved state, mounted on the same Rios. null: there is no other console.
 */
export function setOtherConsole(o: OtherConsole | null): void {
  otherWanted = o
  pushOther()
}

function pushOther() {
  const o = otherWanted
  if (!o) {
    otherParsed = null
    setOtherClaim(null)
    setOtherMix(null)
    return
  }
  if (otherParsed?.state !== o.state) {
    let r: ReturnType<typeof parseConsole> = { ok: false, error: '' }
    try {
      if (o.state && typeof o.state === 'object') r = parseConsole(JSON.stringify(o.state))
    } catch {
      // broken: factory console
    }
    otherParsed = r.ok
      ? { state: o.state, console: r.console, panel: r.frontPanel }
      : { state: o.state, console: startupConsole(), panel: createFrontPanel() }
  }
  // the Rios of the project, as on the loaded console (DEVICE MOUNT)
  const p = otherParsed!
  const c = produce(p.console, (d) => void mountOnline(d.dante, d.system.danteSetup))
  const foh = !!o.foh
  setOtherClaim({ console: c, foh })
  setOtherMix(mixArgs(c, p.panel, o.hear, o.listeners, yieldedJacks(c, processing(useStore.getState()), foh)))
}

useNetwork.subscribe(pushOther)
// the loaded console patches a Rio output: the other one may have to give it up, or may take it back
useStore.subscribe((s, old) => {
  if (otherWanted && processing(s).dante.outputPatch !== processing(old).dante.outputPatch) pushOther()
})
