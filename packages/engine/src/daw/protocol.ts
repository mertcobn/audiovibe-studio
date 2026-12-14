// Messages between the engine (context.ts), the DAW worker (daw/worker.ts) and the worklet's live port.
import type { ToWorklet } from '../rioWorklet'

export type ToDaw =
  /** The worklet's live port (rioWorklet.ts 'livePort'). */
  | { t: 'port'; port: MessagePort }
  /** direct: connect to 127.0.0.1 ourselves (not Safari); else wait for the bridge window's relays. */
  | { t: 'start'; direct: boolean }
  | { t: 'stop' }
  /** Safari bridge: a message from the hub on hubPort, as the bridge window got it. */
  | { t: 'relay'; hubPort: number; data: ArrayBuffer | string }
  /** Safari bridge: the bridge window's socket to hubPort opened or closed. */
  | { t: 'relayState'; hubPort: number; open: boolean }

export type DawStatus = 'off' | 'searching' | 'connected' | 'denied' | 'needBridge'

export type FromDaw =
  | { t: 'status'; status: DawStatus; hubs: number; channels: number[] }
  /** DAW track names by wire channel (0-143). */
  | { t: 'names'; names: Record<number, string> }
  /** Channels that two DAW processes both send (the first one wins). */
  | { t: 'inUse'; channels: number[] }
  /** Jitter buffer health, about once a second: drop-outs since connecting, queued audio (ms). */
  /** underruns: the jitter buffer ran dry; starved: the worklet's rings ran dry (the worker was late). */
  | { t: 'stats'; underruns: number; fillMs: number; starved: number }

/** What the DAW worker sends the worklet. */
export type ToWorkletLive = Extract<ToWorklet, { t: 'live' } | { t: 'liveBlocks' }>

/** The worklet's report on the live port: samples queued in its rings. */
/** fill: samples queued in its rings; written: samples received since live mode began. */
export type FromWorkletLive = { t: 'liveFill'; fill: number; written: number; starved: number }

export interface HubMeta {
  t: 'meta'
  channels: { ch: number; name: string; color: string }[]
}

/** The plugin's port range (packages/daw-plugin/core/WsServer.h). */
export const HUB_PORTS: readonly number[] = Array.from({ length: 10 }, (_, i) => 47410 + i)
