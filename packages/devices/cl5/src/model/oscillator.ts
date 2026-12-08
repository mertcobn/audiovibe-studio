// The oscillator's signal in the console (RM p114-118, OM p63 Block Diagram). The settings live in
// monitor.ts (OscillatorState); the audio engine generates the waveform (audio/oscWorklet.ts).
//
// Where it enters (RM p114 signal flow, OM p63):
// - An input channel (CH 1-72, ST IN 1L-8R): a switch at the very start of the channel, before the
//   PRE D.GAIN meter, puts the oscillator in place of the patched signal.
// - A bus (MIX 1-24, MATRIX 1-8, STEREO L/R, MONO): added onto the bus, so it goes through the
//   output channel like the rest of the bus.
// Only while OUTPUT is on (RM p118: "If you turn this button on, the oscillator signal will be
// sent to the input channel or bus you selected").
//
// The model's signal rows (consoleSources.ts) carry two oscillator columns: ODD(L) and EVEN(R).
// SINE WAVE 2CH plays a different sine on each (RM p117-118); the other modes use the ODD(L)
// column only. The LEVEL knobs are the column gains.

import type { ConsoleState } from './console'
import { channelKind } from './ids'
import { sourceColumn, zeroRow } from './consoleSources'

/** Index of an oscillator column in a signal row: 0 = ODD(L), 1 = EVEN(R). */
export const oscColumn = (inputs: number, side: 0 | 1): number => sourceColumn(inputs, side ? 'OSC R' : 'OSC L')

/** Names of the oscillator outputs measured by the audio engine, for the meters (engine.ts rioMeters.ports). */
export const OSC_PORTS = ['OSC L', 'OSC R'] as const

const dbToLinear = (db: number) => Math.pow(10, db / 20)

/**
 * The side of SINE WAVE 2CH a channel or bus receives: odd channels, ST IN L and STEREO L get
 * ODD(L), even ones and the R sides EVEN(R) (RM p118: "the signal set to ODD(L) is output in MIX1,
 * and the signal set to EVEN(R) is output in MIX2"). TODO(verify): MONO gets ODD(L). Other modes: ODD(L).
 */
export function oscSide(c: ConsoleState, id: string): 0 | 1 {
  if (c.monitor.oscillator.mode !== 'SINE WAVE 2CH') return 0
  const kind = channelKind(id)
  if (kind === 'stin' || kind === 'stereo') return id.endsWith('R') ? 1 : 0
  if (kind === 'monobus') return 0
  return Number(id.replace(/\D/g, '')) % 2 ? 0 : 1
}

/** Linear gain of an oscillator column: its LEVEL knob, 0 while OUTPUT is off (RM p117-118). */
export function oscGain(c: ConsoleState, side: 0 | 1): number {
  const o = c.monitor.oscillator
  if (!o.output) return 0
  if (side === 1) return o.mode === 'SINE WAVE 2CH' ? dbToLinear(o.levelR) : 0
  return dbToLinear(o.level)
}

/** True when the oscillator is sent to this input channel or bus now. */
export function oscActive(c: ConsoleState, id: string): boolean {
  const o = c.monitor.oscillator
  return o.output && o.assign.includes(id)
}

/** The oscillator signal sent to a channel or bus as a signal row, or null when none is sent. */
export function oscRow(c: ConsoleState, id: string, inputs: number): number[] | null {
  if (!oscActive(c, id)) return null
  const side = oscSide(c, id)
  const row = zeroRow(inputs)
  row[oscColumn(inputs, side)] = oscGain(c, side)
  return row
}

/** The oscillator outputs (OSC_PORTS) as signal rows, measured by the audio engine for the meters. */
export function oscPortRows(c: ConsoleState, inputs: number): number[][] {
  return ([0, 1] as const).map((side) => {
    const row = zeroRow(inputs)
    row[oscColumn(inputs, side)] = oscGain(c, side)
    return row
  })
}
