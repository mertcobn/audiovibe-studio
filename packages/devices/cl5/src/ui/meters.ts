// Channel meter levels for the UI. Input channels: source levels from the audio engine, routed
// through the console's patch by the model (meter.ts). Output channels: bus levels measured by
// the audio engine's mixer (mixWorklet.ts) at the output metering points.

import { useStore as useZustand } from 'zustand'
import { busMeters, dynMeters, monitorMeters, nodeMeters, rackMeters, rioMeters } from '../audio/engine'
import { rackSlotIndex } from '../model/rackProc'
import type { RackKind } from '../model/rack'
import { nodeIndex } from '../model/consoleSources'
import { isDca, stripChannels, type StripTarget } from '../model/banks'
import { ALL_CHANNEL_IDS, isInput } from '../model/ids'
import { portKey } from '../model/sourceBasis'
import { BAR_METER_POINTS, inputChannelLevel, inputNodeLevel, outputChannelLevel, OUTPUT_METER_POINTS, OVER_DB, type OutputLevels, type OutputMeterPoint } from '../model/meter'
import { BUS_IDS } from '../model/signalPath'
import { CONSOLE_SOURCES } from '../model/consoleSources'
import { talkbackInputSource } from '../model/talkback'
import type { ConsoleState } from '../model/console'
import type { NodePoint } from '../model/consoleSources'
import { processing, useStore } from './store'

/** Strip meter LED points (OM p11): the highest one reached, so strips re-render only when a LED changes. */
const LED_POINTS = [0, -6, -12, -18, -30, -60]

function ledStep(db: number): number {
  return LED_POINTS.find((p) => db >= p) ?? -Infinity
}

/** The engine's bus levels by output channel id. */
function outputLevels(levels: ArrayLike<number>[]): OutputLevels {
  return Object.fromEntries(BUS_IDS.map((id, b) => [id, levels[b] ?? []]))
}

/** Level of an output channel at a metering point (default: the METER screen's output point). */
function outputLevel(c: ConsoleState, id: string, levels: ArrayLike<number>[], point?: OutputMeterPoint): number {
  return outputChannelLevel(id, outputLevels(levels), point ?? c.meter.outputPoint)
}

/** Highest level among channels, inputs and outputs, each at its metering point. */
function useLevel(ids: string[]): number {
  const c = useStore(processing)
  // PRE FADER and POST ON come after the EQ: measured at the channel's node (meter.ts)
  const afterEq = c.meter.inputPoint === 'PRE FADER' || c.meter.inputPoint === 'POST ON'
  const level = (m: { inputs: Record<string, number>; ports: Record<string, number> }, nodes: number[]) => {
    let max = -Infinity
    for (const id of ids) if (isInput(id)) max = Math.max(max, inputChannelLevel(c, id, byDevice(m.inputs), c.meter.inputPoint, m.ports, nodes))
    return max
  }
  const fromSource = useZustand(rioMeters, (m) => (afterEq ? -Infinity : level(m, [])))
  const fromNodes = useZustand(nodeMeters, (n) => (afterEq ? level(rioMeters.getState(), n.levels) : -Infinity))
  const inputs = afterEq ? fromNodes : fromSource
  const outputs = useZustand(busMeters, (m) => {
    let max = -Infinity
    for (const id of ids) if (!isInput(id)) max = Math.max(max, outputLevel(c, id, m.levels))
    return max
  })
  return Math.max(inputs, outputs)
}

/**
 * Level of a strip, rounded to the strip meter LEDs (both sides of a stereo pair). A DCA strip
 * shows the highest level among its member channels. TODO(verify): the manuals do not say what
 * the DCA strip meter shows.
 */
export function useStripLed(target: StripTarget): number {
  const c = useStore(processing)
  const ids = isDca(target) ? ALL_CHANNEL_IDS.filter((id) => c.channels[id].dca[Number(target.slice(3)) - 1]) : stripChannels(target)
  return ledStep(useLevel(ids))
}

/** OVER / ΣCLIP: the channel's input clips; an output channel reaches 0 dBFS. */
export function useOver(id: string): boolean {
  return useLevel([id]) >= OVER_DB
}

const halfDb = (db: number) => (db === -Infinity ? db : Math.round(db * 2) / 2)

/** CUE and MONITOR meters (monitorPath.ts): [kind, index] in engine.ts monitorMeters. */
const MONITOR_METERS: Record<string, ['cue' | 'monitor', number]> = {
  CUEL: ['cue', 0],
  CUER: ['cue', 1],
  MONIL: ['monitor', 0],
  MONIR: ['monitor', 1],
  MONIC: ['monitor', 2],
}

/**
 * Level of an output channel in dBFS at the selected output metering point (RM p120), or at
 * `point`; or of CUE L/R ("CUEL", "CUER") and MONITOR L/R/C ("MONIL", …). `quantize` (default:
 * 0.5 dB steps) lets a meter re-render only when it moves visibly.
 */
export function useOutputDb(id: string, point?: OutputMeterPoint, quantize: (db: number) => number = halfDb): number {
  const c = useStore(processing)
  const mon = MONITOR_METERS[id]
  const bus = useZustand(busMeters, (m) => (mon ? -Infinity : quantize(outputLevel(c, id, m.levels, point))))
  const monitor = useZustand(monitorMeters, (m) => (mon ? quantize(m[mon[0]][mon[1]] ?? -Infinity) : -Infinity))
  return mon ? monitor : bus
}

/**
 * Level of a meter of the MONITOR screen and windows (RM p104-117): CUE L/R and MONITOR L/R/C (as
 * useOutputDb), the console sources measured by the engine ("OSC L", "OSC R", "TB IN"), or
 * "TB INPUT": the port picked in INPUT TO TALKBACK.
 */
export function useMonitorSectionDb(id: string): number {
  const c = useStore(processing)
  const out = useOutputDb(id in MONITOR_METERS ? id : '')
  const port = useZustand(rioMeters, (m) => {
    if ((CONSOLE_SOURCES as readonly string[]).includes(id)) return halfDb(m.ports[id] ?? -Infinity)
    const src = id === 'TB INPUT' ? talkbackInputSource(c) : null
    return src ? halfDb(m.inputs[portKey(src.device, src.ch)] ?? -Infinity) : -Infinity
  })
  return id in MONITOR_METERS ? out : port
}

/** OVER of output channels: one of them reaches 0 dBFS at any output metering point. TODO(verify) */
export function useOutputOver(ids: string[]): boolean {
  return useZustand(busMeters, (m) => ids.some((id) => OUTPUT_METER_POINTS.some((pt) => outputChannelLevel(id, outputLevels(m.levels), pt) >= OVER_DB)))
}

/** The highest LED point a level reaches on the bar meters (BAR_METER_POINTS). */
export const barLed = (db: number) => BAR_METER_POINTS.find((p) => db >= p) ?? -Infinity

/**
 * Level of a channel in whole dB before (PRE EQ) or after its EQ (POST EQ), for the IN/OUT meters
 * of the processor windows (RM p59 I, p62): an input channel's node after its digital gain, an
 * output channel's PRE EQ or PRE FADER meter. POST EQ is after the dynamics too.
 */
export function useChannelDb(id: string, point: NodePoint): number {
  const c = useStore(processing)
  const input = useZustand(nodeMeters, (n) => {
    if (!isInput(id)) return -Infinity
    const m = rioMeters.getState()
    return Math.round(inputNodeLevel(c, id, point, byDevice(m.inputs), m.ports, n.levels))
  })
  const output = useOutputDb(id, point === 'PRE EQ' ? 'PRE EQ' : 'PRE FADER', Math.round)
  return isInput(id) ? input : output
}

const devicesOf = new WeakMap<Record<string, number>, Record<number, number[]>>()

/** The engine's input levels by port ("Y2.5") as the meters take them: per Dante device, index 0 = input 1. */
export function byDevice(inputs: Record<string, number>): Record<number, number[]> {
  let out = devicesOf.get(inputs)
  if (out) return out
  out = {}
  for (const [port, db] of Object.entries(inputs)) {
    const m = /^Y(\d+)\.(\d+)$/.exec(port)
    if (m) (out[Number(m[1])] ??= [])[Number(m[2]) - 1] = db
  }
  devicesOf.set(inputs, out)
  return out
}

/**
 * Level after a channel's EQ and before its dynamics (the EQ window's OUT, the dynamics window's
 * IN, RM p59, p62), whole dB; input channels after their digital gain.
 */
export function useEqOutDb(id: string): number {
  const gain = useStore((s) => (isInput(id) ? s.console.channels[id].digitalGain : 0))
  return useZustand(dynMeters, (m) => {
    const db = m.eqOut[nodeIndex(id)] ?? -Infinity
    return db === -Infinity ? db : Math.round(db + gain)
  })
}

/** Gain reduction of a channel's dynamics processor d, dB (0 = none, negative = reducing), in 1 dB steps. */
export function useGrDb(id: string, d: 0 | 1): number {
  return useZustand(dynMeters, (m) => Math.round(m.gr[2 * nodeIndex(id) + d] ?? 0))
}

/**
 * A processing rack unit's meter (premium processors, Automixer channels; rackDsp.ts takeMeters):
 * gain reduction or automix gain (dB ≤ 0, 0 = none), or input/output level, in 0.5 dB steps.
 */
export function useRackMeterDb(kind: RackKind, n: number, side: 0 | 1, what: 'gr' | 'in' | 'out'): number {
  return useZustand(rackMeters, (m) => {
    const v = m[what][2 * rackSlotIndex(kind, n) + side] ?? (what === 'gr' ? 0 : -Infinity)
    return v === -Infinity ? v : Math.round(v * 2) / 2
  })
}

/** A Dynamic EQ band's gain now (dB, 0.25 dB steps): the moving curve of its window (RM p150). */
export function useDynEqDb(n: number, side: 0 | 1, band: 1 | 2): number {
  return useZustand(rackMeters, (m) => m.dynEq[4 * rackSlotIndex('premium', n) + 2 * side + band - 1] ?? 0)
}

/** An EFFECT rack's GAIN REDUCTION meter k (COMP260/276 channel, M.BAND band), dB ≤ 0 in 1 dB steps (RM p140-141). */
export function useFxGrDb(n: number, k: number): number {
  return useZustand(rackMeters, (m) => m.fxGr[n - 1]?.[k] ?? 0)
}
