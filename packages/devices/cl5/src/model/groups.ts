// DCA groups and mute groups (RM p65-72): assignment, the level a DCA adds, muting,
// mute safe, temporary unmute and the [ON] key lamp.

import type { ConsoleState } from './console'
import { stepToDb } from './fader'

/** Mute group DIMMER: -∞, or -60 … 0 dB in 1 dB steps. TODO(verify): the manuals give no range. */
export const DIMMER_MIN_DB = -60

export function turnDimmer(db: number, detents: number): number {
  const v = db === -Infinity ? DIMMER_MIN_DB - 1 : db
  const n = Math.min(0, v + detents)
  return n < DIMMER_MIN_DB ? -Infinity : n
}

const dbToLinear = (db: number) => (db === -Infinity ? 0 : Math.pow(10, db / 20))

export function toggleDcaAssign(c: ConsoleState, id: string, g: number): void {
  const ch = c.channels[id]
  ch.dca[g] = !ch.dca[g]
}

export function toggleMuteAssign(c: ConsoleState, id: string, g: number): void {
  const ch = c.channels[id]
  ch.mute[g] = !ch.mute[g]
}

export function toggleMuteSafe(c: ConsoleState, id: string): void {
  c.channels[id].muteSafe = !c.channels[id].muteSafe
}

/** CLEAR ALL: removes every channel from the selected group (RM p66, p71). */
export function clearGroup(c: ConsoleState, kind: 'dca' | 'mute', g: number): void {
  for (const ch of Object.values(c.channels)) ch[kind][g] = false
}

/**
 * Level a channel's DCA groups add, in dB. With several groups the levels of all their
 * faders add up (RM p65 NOTE). No group: 0 dB.
 */
export function dcaLevelDb(c: ConsoleState, id: string): number {
  let db = 0
  c.channels[id].dca.forEach((on, g) => {
    if (on) db += stepToDb(c.dcas[g].fader)
  })
  return db
}

/** True while an assigned DCA group is switched off or an assigned mute group is muted (mute safe excepted). */
export function groupMuted(c: ConsoleState, id: string): boolean {
  const ch = c.channels[id]
  if (ch.dca.some((on, g) => on && !c.dcas[g].on)) return true
  return !ch.muteSafe && ch.mute.some((on, g) => on && c.muteGroups[g].on)
}

/**
 * Gain the groups leave on a channel: 1 when not muted (or temporarily unmuted), 0 when a
 * DCA mutes it or a muting group's dimmer is -∞, otherwise the lowest dimmer level (RM p71).
 */
export function groupGain(c: ConsoleState, id: string): number {
  const ch = c.channels[id]
  if (!groupMuted(c, id) || ch.tempUnmute) return 1
  if (ch.dca.some((on, g) => on && !c.dcas[g].on)) return 0
  let db = Infinity
  ch.mute.forEach((on, g) => {
    if (on && c.muteGroups[g].on) db = Math.min(db, c.muteGroups[g].dimmer)
  })
  return dbToLinear(db)
}

/** The channel passes signal: [ON] is on and no group mutes it, unless temporarily unmuted. */
export function channelAudible(c: ConsoleState, id: string): boolean {
  const ch = c.channels[id]
  return ch.on && groupGain(c, id) > 0
}

/** [ON] key LED: lit, dark, or blinking while a group mutes the channel (RM p69, p72). */
export function onLamp(c: ConsoleState, id: string): 'on' | 'off' | 'blink' {
  const ch = c.channels[id]
  if (!ch.on) return 'off'
  return groupMuted(c, id) && !ch.tempUnmute ? 'blink' : 'on'
}

/**
 * [ON] key of a channel (RM p69 examples). While a group mutes the channel the key
 * temporarily unmutes it (switching it on if it was off); pressed again it mutes it again.
 */
export function pressChannelOn(c: ConsoleState, id: string, preview = false): void {
  const ch = c.channels[id]
  // RM p73: "in PREVIEW mode, any operation during mute with pressing of the [ON] key is disabled"
  if (preview && groupMuted(c, id)) return
  if (!groupMuted(c, id)) {
    ch.on = !ch.on
    ch.tempUnmute = false
    return
  }
  if (!ch.on) {
    ch.on = true
    ch.tempUnmute = true
    return
  }
  ch.tempUnmute = !ch.tempUnmute
}

/** A change of a group's mute state ends temporary unmutes of its members (RM p69 example 2). */
function endTempUnmutes(c: ConsoleState, kind: 'dca' | 'mute', g: number): void {
  for (const ch of Object.values(c.channels)) if (ch[kind][g]) ch.tempUnmute = false
}

/** DCA [ON] key. */
export function setDcaOn(c: ConsoleState, g: number, on: boolean): void {
  c.dcas[g].on = on
  endTempUnmutes(c, 'dca', g)
}

/** MUTE GROUP MASTER button (or a USER DEFINED key assigned to it). */
export function setMuteMaster(c: ConsoleState, g: number, on: boolean): void {
  c.muteGroups[g].on = on
  endTempUnmutes(c, 'mute', g)
}
