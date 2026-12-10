// Messages between the engine (context.ts) and the stream worker (worker.ts).
import type { PacketTrack } from './packets'

/** A track's sound as the worker gets it: an m4a file, compressed packets, 16-bit blocks, or nothing. */
export type StreamInput =
  | { kind: 'mp4'; bytes: ArrayBuffer }
  | { kind: 'packets'; track: PacketTrack }
  | { kind: 'pcm'; blocks: (ArrayBuffer | null)[]; length: number }
  | null

export type ToStream =
  /** The worklet's stream port (rioWorklet.ts 'port'). */
  | { t: 'port'; port: MessagePort }
  /** A new source: tracks by id, in order. The worker keeps what it holds of ids it knows and asks for the rest. */
  | { t: 'source'; gen: number; ids: string[] }
  | { t: 'track'; gen: number; index: number; input: StreamInput }
  | { t: 'loop'; on: boolean }

export type FromStream =
  /** These tracks of the source are new to the worker: send them ('track'). */
  | { t: 'need'; gen: number; indices: number[] }
  /** Every track arrived: their lengths in frames at 44.1 kHz (0: missing or unreadable). */
  | { t: 'meta'; gen: number; lengths: number[]; failed: number[] }
  /** Tracks whose blocks at the playhead are there, of `total`; ready when equal. */
  | { t: 'progress'; gen: number; loaded: number; total: number }
