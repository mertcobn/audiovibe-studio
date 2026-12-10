// What the console's output ports carry (OM p63 Block Diagram; RM p16-19, p21-25) and which of
// them reach the jacks of a Rio3224-D through its OUTPUT PATCH (RM p155-156).
//
// A port carries the source patched to it on OUTPUT PORT / PATCH/NAME / INSERT/DIRECT OUT:
//   MIX, MTRX, STL, STR, MONO   the output channel's output (POST ON, after its insert)
//   DO:<ch>          the direct out of an input channel, at its DIRECT OUT point (RM p24)
//   INS1/2:<ch>      an insert out, at the channel's insert point (RM p21-23)
// then the port's own GAIN and Ø (OUTPUT PORT, RM p299). Like the buses, everything is a linear
//   MONIL/R/C, CUEL/R  MONITOR OUT and CUE OUT (monitorPath.ts)
// gain from each input of the source I/O device. OUTPUT PORT DELAY is not a gain: delays.ts, run by the mixer on the jack's tap.

import type { Source } from './sourceBasis'
import type { ConsoleState } from './console'
import { stepToDb } from './fader'
import { isInput } from './ids'
import { insertBefore, insertPasses } from './insert'
import { monitorFeeds, monitorSourceRow, type MonitorFeeds } from './monitorPath'
import { busFeeds, busRow, channelRow, isBus, outputLevel, postDigitalGain, postOnGain, type BusFeeds, type BusId, type ChannelPoint } from './signalPath'
import type { NodePoint } from './consoleSources'
import { zeroRow } from './consoleSources'

const dbToLinear = (db: number) => (db === -Infinity ? 0 : Math.pow(10, db / 20))

/** Gain of an input channel's direct out (RM p24): its point, DIRECT ON and DIRECT OUT LEVEL. */
export function directOutGain(c: ConsoleState, id: string): number {
  const ch = c.channels[id]
  if (!ch.directOutOn) return 0
  const level = dbToLinear(stepToDb(ch.directOutLevel))
  // Each point taps the signal after an insert placed at or before it (block diagram).
  if (ch.directOutPoint !== 'PRE HPF' && insertBefore(ch, ch.directOutPoint) && !insertPasses(c, id)) return 0
  const at = ch.directOutPoint === 'POST ON' ? postOnGain(c, id) : postDigitalGain(c, id)
  return at * level
}

/** Gain of an input channel's insert out: the signal at its insert point, before the insert itself (RM p21). */
export function insertOutGain(c: ConsoleState, id: string): number {
  return c.channels[id].insertPoint === 'POST ON' ? postOnGain(c, id) : postDigitalGain(c, id)
}

/** Gain of an output channel's insert out, relative to its bus signal at busInsertOutPoint. */
function busInsertOutGain(c: ConsoleState, id: BusId): number {
  return c.channels[id].insertPoint === 'POST ON' ? outputLevel(c, id) : 1
}

/** Where an insert out reads its channel: PRE EQ, or after the EQ (PRE FADER, POST ON). */
const insertOutPoint = (c: ConsoleState, id: string): NodePoint => (c.channels[id].insertPoint === 'PRE EQ' ? 'PRE EQ' : 'POST EQ')

/** Where a direct out reads its channel (RM p24): PRE HPF, PRE EQ, or after the EQ. */
const directOutPoint = (c: ConsoleState, id: string): ChannelPoint => {
  const p = c.channels[id].directOutPoint
  return p === 'PRE HPF' || p === 'PRE EQ' ? p : 'POST EQ'
}

/** Linear gain of the OUTPUT PORT settings: GAIN and Ø (RM p299). Rack inputs have none. */
export function portGain(c: ConsoleState, port: string): number {
  const s = c.patch.outPort[port]
  if (!s) return 1
  const g = dbToLinear(s.gain)
  return s.phase ? -g : g
}

/**
 * Per output port, the linear gain from each input of an I/O device (index 0 = input 1).
 * `bus` lets a caller pass busFeeds it already computed; `monitorLevel` is the MONITOR LEVEL
 * knob's gain on MONITOR OUT (RM p103).
 */
export function portFeeds(c: ConsoleState, device: Source, inputs: number, ports: string[], bus: BusFeeds = busFeeds(c, device, inputs), monitorLevel = 1): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  let mon: MonitorFeeds | undefined
  for (const port of ports) {
    const row = zeroRow(inputs)
    out[port] = row
    const source = c.patch.output[port]
    if (!source) continue
    const k = portGain(c, port)
    const monRow = /^(MONI|CUE)[LRC]$/.test(source) ? monitorSourceRow((mon ??= monitorFeeds(c, device, inputs, bus, monitorLevel)), source) : undefined
    if (monRow) {
      monRow.forEach((f, i) => (row[i] = f * k))
      continue
    }
    const m = /^(DO|INS[12]):(.+)$/.exec(source)
    const id = m ? m[2] : source
    if (isBus(id)) {
      const g = m ? busInsertOutGain(c, id) : outputStageGain(c, id)
      busRow(bus, id, inputs, m ? insertOutPoint(c, id) : 'POST EQ').forEach((f, i) => (row[i] = f * g * k))
      continue
    }
    if (!m || !isInput(id)) continue
    const direct = m[1] === 'DO'
    const g = (direct ? directOutGain(c, id) : insertOutGain(c, id)) * k
    if (g === 0) continue
    channelRow(c, bus, id, device, inputs, direct ? directOutPoint(c, id) : insertOutPoint(c, id))?.forEach((f, i) => (row[i] += f * g))
  }
  return out
}

/** STEREO/MONO channel output: POST ON, cut when its insert does not pass. */
function outputStageGain(c: ConsoleState, id: BusId): number {
  return insertPasses(c, id) ? outputLevel(c, id) : 0
}

/** Dante output port of console Dante channel n. */
const dantePort = (n: number) => `DANTE${n}`

/**
 * Per output jack of an I/O device (index 0 = jack 1), the linear gain from each input of the
 * source device: the console's Dante output patched to the jack in the device's OUTPUT PATCH.
 */
export function deviceOutputFeeds(c: ConsoleState, outDevice: number, srcDevice: Source, inputs: number, bus?: BusFeeds, monitorLevel = 1): number[][] {
  const patch = c.dante.outputPatch[outDevice] ?? []
  const ports = [...new Set(patch.filter((n): n is number => n !== null).map(dantePort))]
  const feeds = portFeeds(c, srcDevice, inputs, ports, bus, monitorLevel)
  return patch.map((n) => (n === null ? zeroRow(inputs) : feeds[dantePort(n)]))
}
