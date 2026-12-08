// USER DEFINED keys that work together with [SEL] keys while held (RM p200-202): SELECTED CH
// ASSIGN of MONITOR, OSCILLATOR and TALKBACK, and SET BY SEL. While such a key is held, the [SEL]
// LEDs show the state of each channel ("lit if assign is ON, or dark if OFF").

import type { ConsoleState } from './console'
import { headAmpOf } from './headamp'
import { isInput, MATRIX_IDS, MIX_IDS } from './ids'
import { MONITOR_DEFINE_MAX } from './monitor'

export type AssignFn = 'MONITOR' | 'OSCILLATOR' | 'TALKBACK'

/** Channels a SELECTED CH ASSIGN key takes (RM p200-202). */
function assignable(fn: AssignFn, id: string): boolean {
  if (fn === 'MONITOR') return MIX_IDS.includes(id) || MATRIX_IDS.includes(id) // "a MIX or MATRIX channel"
  if (fn === 'TALKBACK') return !isInput(id) // "an OUTPUT channel"
  return true // OSCILLATOR: any channel (RM p117)
}

/** The list the key edits: the MONITOR DEFINE sources, the oscillator or the talkback assignment. */
export function assignList(c: ConsoleState, fn: AssignFn): string[] {
  const m = c.monitor
  return fn === 'MONITOR' ? m.monitor.define : fn === 'OSCILLATOR' ? m.oscillator.assign : m.talkback.assign
}

export function setAssignList(c: ConsoleState, fn: AssignFn, list: string[]): void {
  const m = c.monitor
  if (fn === 'MONITOR') m.monitor.define = list.slice(0, MONITOR_DEFINE_MAX)
  else if (fn === 'OSCILLATOR') m.oscillator.assign = [...list]
  else m.talkback.assign = [...list]
}

/** [SEL] of a strip while SELECTED CH ASSIGN is held: its channels' assignment on/off together. */
export function toggleSelectedChAssign(c: ConsoleState, fn: AssignFn, ids: string[]): void {
  const own = ids.filter((id) => assignable(fn, id))
  if (!own.length) return
  const list = assignList(c, fn)
  const on = !list.includes(own[0])
  const rest = list.filter((x) => !own.includes(x))
  setAssignList(c, fn, on ? [...rest, ...own] : rest)
}

/** [SEL] LED of a strip while SELECTED CH ASSIGN is held; undefined when the strip takes no part. */
export function selectedChAssignLamp(c: ConsoleState, fn: AssignFn, ids: string[]): boolean | undefined {
  const own = ids.filter((id) => assignable(fn, id))
  return own.length ? assignList(c, fn).includes(own[0]) : undefined
}

/** [SEL] LED of a strip while SET BY SEL is held: the parameter's on/off state (RM p202). */
export function setBySelLamp(c: ConsoleState, p1: string, ids: string[]): boolean | undefined {
  const ch = c.channels[ids[0]]
  if (!ch) return undefined
  if (p1 === '+48V') return headAmpOf(c, ids[0])?.phantom
  const field = ({ Ø: 'phase', 'INSERT ON': 'insertOn', 'DIRECT OUT ON': 'directOutOn', 'TO STEREO': 'toStereo', 'TO MONO': 'toMono', 'TO LCR': 'lcr', 'GAIN COMPENSATION': 'gc' } as const)[p1 as 'Ø']
  return field ? !!ch[field] : undefined
}
