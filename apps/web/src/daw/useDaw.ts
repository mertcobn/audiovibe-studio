// DAW bağlantısının durumu (spec 2026-12-13-daw-eklentisi §6): motorun DAW işçisinden gelenler, panelin her yerinden okunur.
import { onDawMessage, relayDaw, relayDawState, startDaw, stopDaw, type DawStatus, type FromDaw } from '@audiovibe/engine'
import { useSyncExternalStore } from 'react'
import { listenBridge, openBridge as openBridgeWindow } from './bridge'

export interface DawState {
  status: DawStatus
  hubs: number
  /** Wire channels (0-143) sounding now. */
  channels: number[]
  /** DAW track names by wire channel. */
  names: Record<number, string>
  inUse: number[]
  /** Jitter buffer: drop-outs since connecting, queued audio (ms). */
  underruns: number
  starved: number
  fillMs: number
}

const OFF: DawState = { status: 'off', hubs: 0, channels: [], names: {}, inUse: [], underruns: 0, fillMs: 0, starved: 0 }
let state = OFF
const subs = new Set<() => void>()
const set = (next: DawState) => {
  state = next
  subs.forEach((f) => f())
}

export const dawStore = {
  get: () => state,
  subscribe(f: () => void) {
    subs.add(f)
    return () => { subs.delete(f) }
  },
  receive(m: FromDaw) {
    if (m.t === 'status') set({ ...state, status: m.status, hubs: m.hubs, channels: m.channels })
    else if (m.t === 'names') set({ ...state, names: m.names })
    else if (m.t === 'inUse') set({ ...state, inUse: m.channels })
    else set({ ...state, underruns: m.underruns, fillMs: m.fillMs, starved: m.starved })
  },
  reset: () => set(OFF),
}

/** Safari (and every browser on iOS): no direct connection from an https page to 127.0.0.1. */
export function needsBridge(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /Safari/.test(ua) && !/Chrome|Chromium|Edg\/|OPR\/|Android|Firefox/.test(ua)
}

let offEngine: (() => void) | null = null
let offBridge: (() => void) | null = null

/** The DAW source is selected (true) or not: starts / stops the engine's DAW link. */
export function setDawWanted(on: boolean): void {
  if (!on) {
    offBridge?.()
    offBridge = null
    offEngine?.()
    offEngine = null
    stopDaw()
    dawStore.reset()
    return
  }
  if (offEngine) return
  offEngine = onDawMessage((m) => dawStore.receive(m))
  const bridge = needsBridge()
  if (bridge) offBridge = listenBridge(relayDaw, relayDawState)
  startDaw({ direct: !bridge })
}

/** Chrome's local network permission: asked from this click. */
export function connectDaw(): void {
  startDaw({ direct: true })
}

export function openBridge(): void {
  openBridgeWindow()
}

export function useDaw(): DawState {
  return useSyncExternalStore(dawStore.subscribe, dawStore.get, dawStore.get)
}
