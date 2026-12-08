// The CL5 as a device of audiovibe studio (spec §15, plan 3a). The panel opens the console in a tab,
// keeps its state with the project and exports/imports the console's file. The console itself is
// the CL5_Web site unchanged: its stores are single copies, so one CL5 is open at a time.

import { createElement } from 'react'
import { produce } from 'immer'
import { createInitialConsole } from './model/console'
import { applyLineCheck } from './model/lineCheck'
import { parseConsole, saveFileName, serializeConsole } from './model/saveLoad'
import { createFrontPanel } from './model/frontPanel'
import { setAudioActive, setAudioBase } from './audio/engine'
import { startAudio as bridge } from './ui/audioBridge'
import { Console, CANVAS_H, CANVAS_W } from './ui/Console'
import { useFrontPanel } from './ui/frontPanelStore'
import { useStore } from './ui/store'
import './ui/console.css'

export const CL5_CANVAS = { width: CANVAS_W, height: CANVAS_H } as const

/** The console at its own size (2546 × 1300); the panel scales it into the tab. */
export function CL5View() {
  return createElement(Console, { scale: 1, player: false })
}

/** The whole console and its front-panel knobs, as the CL5's save file (an object, ready for JSON). */
export function exportState(): unknown {
  return JSON.parse(exportFile())
}

/** The CL5's save file as text (SETUP → SAVE/LOAD, RM p211-216). */
export function exportFile(): string {
  return serializeConsole(useStore.getState().console, new Date(), useFrontPanel.getState().panel)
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
  useStore.getState().loadConsole(produce(createInitialConsole(), applyLineCheck))
  useFrontPanel.getState().loadPanel(createFrontPanel())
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
  useStore.getState().loadConsole(r.console)
  useFrontPanel.getState().loadPanel(r.frontPanel)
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
export function factoryState(): unknown {
  return JSON.parse(serializeConsole(produce(createInitialConsole(), applyLineCheck), new Date(), createFrontPanel()))
}
