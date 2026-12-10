// Channel level meters (RM p119-123). The level comes from the source signal at the
// I/O device inputs and follows the real patch chain, so a broken patch shows no signal.

import type { ConsoleState } from './console'
import { signalSides } from './lrMono'
import { danteSourceOf } from './headamp'
import { isInput } from './ids'
import { insertBefore, insertPasses } from './insert'
import { oscActive, oscSide, OSC_PORTS } from './oscillator'
import { nodeIndex, type NodePoint } from './consoleSources'

/** Input metering points (RM p120). */
export const INPUT_METER_POINTS = ['PRE GC', 'PRE D.GAIN', 'POST D.GAIN', 'PRE FADER', 'POST ON'] as const
export type InputMeterPoint = (typeof INPUT_METER_POINTS)[number]
/** Output metering points (RM p120). */
export const OUTPUT_METER_POINTS = ['PRE EQ', 'PRE FADER', 'POST ON'] as const
export type OutputMeterPoint = (typeof OUTPUT_METER_POINTS)[number]

/** METER screen settings (RM p119-121); console settings outside the scenes. */
export interface MeterSettings {
  inputPoint: InputMeterPoint
  outputPoint: OutputMeterPoint
  peakHold: boolean
  showSendLevel: boolean
  /** RTA METER screen (RM p121-122). */
  rta: {
    /** Output channel analyzed: MIX/MTRX id, "STL", "STR", "MONO" or "LR" (STEREO L+R). */
    source: string
    cursor: { on: boolean; freq: number; level: number }
    cueOverride: boolean
    ballistics: boolean
    speed: 'FAST' | 'SLOW'
    hold: boolean
  }
}

/**
 * Initial values from the RM p119 screenshots, taken at Initial Data (all faders -∞):
 * PRE D.GAIN and POST ON lit, SHOW SEND LEVEL on, PEAK HOLD off. TODO(verify)
 */
export function createMeterSettings(): MeterSettings {
  return {
    inputPoint: 'PRE D.GAIN',
    outputPoint: 'POST ON',
    peakHold: false,
    showSendLevel: true,
    // RTA: the RM p121 screenshot shows MIX1 and FAST lit. TODO(verify): other initial values
    rta: { source: 'MIX1', cursor: { on: false, freq: 1000, level: -20 }, cueOverride: false, ballistics: false, speed: 'FAST', hold: false },
  }
}

/**
 * Peak level (dBFS, after the head amp and AD converter) at each I/O device input:
 * levels[device][input - 1]. Missing entries carry no signal.
 */
export type DeviceInputLevels = Record<number, ArrayLike<number>>

/**
 * Levels of the mixer nodes measured by the audio engine (engine.ts nodeMeters, nodeGraph.ts), dBFS
 * before the digital gain: levels[2k] PRE EQ, levels[2k + 1] POST EQ of node k. Empty while the
 * engine has not measured anything.
 */
export type NodeLevels = ArrayLike<number>

/** A node's measured level, or undefined without a measurement. */
export function nodeLevel(nodes: NodeLevels, id: string, point: NodePoint): number | undefined {
  if (!nodes.length) return undefined
  const k = nodeIndex(id)
  return k < 0 ? undefined : (nodes[2 * k + (point === 'POST EQ' ? 1 : 0)] ?? -Infinity)
}

/**
 * Level of an input channel at the metering point, in dBFS (-Infinity: no signal). Up to POST D.GAIN
 * it follows the patched source; PRE FADER and POST ON come after the HPF and EQ, so they read the
 * channel's node as the mixer measured it (`nodes`), or without one the source (the EQ flat).
 * The dynamics' effect reaches PRE FADER and POST ON through the node levels.
 */
export function inputChannelLevel(c: ConsoleState, channelId: string, levels: DeviceInputLevels, point: InputMeterPoint, ports: PortLevels = {}, nodes: NodeLevels = []): number {
  if (!isInput(channelId)) return -Infinity
  const afterEq = point === 'PRE FADER' || point === 'POST ON'
  const raw = (afterEq ? nodeLevel(nodes, channelId, 'POST EQ') : undefined) ?? sourceLevel(c, channelId, levels, ports)
  if (raw === -Infinity) return -Infinity
  const ch = c.channels[channelId]
  if (point === 'PRE GC' || point === 'PRE D.GAIN') return raw
  const level = raw + ch.digitalGain
  // An active insert before the metering point carries whatever returns (insert.ts).
  if ((point === 'PRE FADER' || point === 'POST ON') && insertBefore(ch, point) && !insertPasses(c, channelId)) return -Infinity
  if (point === 'POST ON' && !ch.on) return -Infinity
  return level
}

/**
 * Level of an input channel at its node's PRE EQ (after the HPF) or POST EQ point, after the digital
 * gain: the IN/OUT meters of the EQ and dynamics windows (RM p59 I, p62). An insert at PRE EQ that
 * does not pass silences the EQ's input. Without a measurement: the source after the digital gain.
 */
export function inputNodeLevel(c: ConsoleState, id: string, point: NodePoint, levels: DeviceInputLevels, ports: PortLevels, nodes: NodeLevels): number {
  if (!isInput(id)) return -Infinity
  const ch = c.channels[id]
  if (point === 'POST EQ' && insertBefore(ch, 'PRE EQ') && !insertPasses(c, id)) return -Infinity
  const raw = nodeLevel(nodes, id, point) ?? sourceLevel(c, id, levels, ports)
  return raw === -Infinity ? raw : raw + ch.digitalGain
}

/** Measured levels of the rack ports, dBFS (FX1L, GEQ3R…; engine.ts rioMeters.ports). */
export type PortLevels = Record<string, number>

/**
 * Peak level of the signal patched to an input channel: a device input, or a rack output measured
 * by the engine (rackPath.ts), or the oscillator sent to the channel (OSC_PORTS). With ST IN LR-MONO the two inputs are mixed; their peaks are added
 * as amplitudes (worst case, TODO(verify) any mix attenuation).
 */
function sourceLevel(c: ConsoleState, channelId: string, levels: DeviceInputLevels, ports: PortLevels): number {
  // The oscillator in place of the patched signal (oscillator.ts), measured by the engine
  if (oscActive(c, channelId)) return ports[OSC_PORTS[oscSide(c, channelId)]] ?? -Infinity
  let amp = 0
  let any = false
  for (const side of signalSides(c, channelId)) {
    const src = danteSourceOf(c, side)
    const port = c.patch.input[side] ?? ''
    const db = src ? levels[src.device]?.[src.ch - 1] : port in ports ? ports[port] : undefined
    if (db === undefined) continue
    any = true
    if (db !== -Infinity) amp += Math.pow(10, db / 20)
  }
  if (!any || amp === 0) return -Infinity
  return 20 * Math.log10(amp)
}

/**
 * Output channel levels measured by the audio engine at the output metering points, in dBFS:
 * levels[id][i] for OUTPUT_METER_POINTS[i]. Missing channels carry no signal.
 */
export type OutputLevels = Record<string, ArrayLike<number>>

/** Level of an output channel at an output metering point (RM p120), in dBFS. */
export function outputChannelLevel(id: string, levels: OutputLevels, point: OutputMeterPoint): number {
  return levels[id]?.[OUTPUT_METER_POINTS.indexOf(point)] ?? -Infinity
}

/** Scale points of the bar meters (panel Meter section OM p10, METER field OM p20), top to bottom. */
export const BAR_METER_POINTS = [0, -3, -6, -9, -12, -15, -18, -24, -30, -40, -50, -60]

/**
 * Height of a bar meter (0-1) on a scale whose points are evenly spaced: 1 at OVER (0 dB), 0 below
 * the last point, linear in dB between two neighbouring points.
 */
export function barMeterPos(db: number, points: number[] = BAR_METER_POINTS): number {
  const n = points.length
  if (db >= points[0]) return 1
  if (!(db >= points[n - 1])) return 0
  const i = points.findIndex((p) => db >= p)
  const frac = (db - points[i]) / (points[i - 1] - points[i])
  return (n - 1 - i + frac) / (n - 1)
}

/** OVER: the signal clips at the channel's input (RM p119). */
export const OVER_DB = 0

/** RTA bands: 1/6 octave from 20 Hz to 20 kHz, 61 bands (RM p121). */
export const RTA_BANDS = Array.from({ length: 61 }, (_, i) => 20 * Math.pow(2, i / 6))
