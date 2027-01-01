// The delays the mixer runs (audio/delayDsp.ts), in ms:
// - INPUT DELAY of the input channels (RM p40-42), just before the fader: PRE FADER metering is
//   "immediately before INPUT DELAY" (RM p119).
// - OUTPUT PORT DELAY (RM p56, p299) of each output port, on the jack it reaches.
// - MONITOR DELAY (RM p105): delays the MONITOR OUT signal; with AUTO BYPASS on it is bypassed
//   while a cue is on.
// The CL5 has no delay on the output channels themselves: output timing is set on the ports (RM p56).

import type { ConsoleState } from './console'
import { NODE_IDS } from './consoleSources'
import { isInput } from './ids'
import { activeCueGroup } from './monitor'

/** INPUT DELAY of each node, NODE_IDS order (0: off, or a bus). */
export function inputDelays(c: ConsoleState): number[] {
  return NODE_IDS.map((id) => {
    const d = c.channels[id].delay
    return isInput(id) && d.on ? d.ms : 0
  })
}

/** MONITOR DELAY now: 0 when off, or bypassed by AUTO BYPASS while a cue is on. */
export function monitorDelayMs(c: ConsoleState): number {
  const d = c.monitor.monitor.delay
  if (!d.on) return 0
  if (d.autoBypass && activeCueGroup(c) !== null) return 0
  return d.ms
}

/** The delay of an output port: its OUTPUT PORT DELAY, plus MONITOR DELAY when it carries MONITOR OUT. */
export function portDelayMs(c: ConsoleState, port: string): number {
  const s = c.patch.outPort[port]
  const own = s?.delayOn ? s.delayMs : 0
  const mon = /^MONI[LRC]$/.test(c.patch.output[port] ?? '') ? monitorDelayMs(c) : 0
  return own + mon
}

/**
 * Per output jack of an I/O device: the delay of the console Dante output patched to it, and the trip
 * over the network (DANTE SETUP LATENCY, danteAudio.ts). An output with nothing on it has none.
 */
export function deviceOutputDelays(c: ConsoleState, device: number): number[] {
  return (c.dante.outputPatch[device] ?? []).map((n) => (n === null || !c.patch.output[`DANTE${n}`] ? 0 : portDelayMs(c, `DANTE${n}`) + c.system.danteSetup.latency))
}
