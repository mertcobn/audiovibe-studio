// Text shown on the panel and screen: strip labels, send values, patch names.

import { isDca, isMonitor, isPair, type StripTarget } from '../model/banks'
import { channelLabel, isInput } from '../model/ids'
import type { ConsoleState } from '../model/console'
import { portName, portsOfSource } from '../model/patch'
import { formatDb, stepToDb } from '../model/fader'
import type { KnobColor } from './screen/widgets'

/** Send knob colors by group of four, matching the SELECTED CHANNEL send knobs (OM p20). */
export const SEND_GROUP_COLORS: KnobColor[] = ['pink', 'blue', 'cyan', 'purple']

export function stripLabel(target: StripTarget): string {
  if (target === '') return ''
  if (isDca(target)) return target
  if (isMonitor(target)) return 'MONI' // as the output ports name it (RM p20)
  if (target === 'ST') return 'STEREO'
  if (isPair(target)) return `ST IN${target.slice(4)}`
  return channelLabel(target)
}

export function sendValue(level: number): string {
  const db = stepToDb(level)
  return db === -Infinity ? '-∞' : formatDb(db).replace(/\.\d+$/, (m) => (Math.abs(db) >= 10 ? '' : m.slice(0, 2)))
}

/** PATCH button text for a channel: the input port, or the first output port fed by the channel. */
export function patchLabel(c: ConsoleState, id: string): string {
  if (isInput(id)) return portName(c.patch.input[id])
  return portName(portsOfSource(c.patch, id)[0] ?? null)
}
