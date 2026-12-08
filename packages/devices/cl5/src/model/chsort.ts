// CH SORT in the CH JOB menu (RM p81-84): CH COPY MODE, CH MOVE MODE and CH DEFAULT MODE.
// Channels are picked with the [SEL] keys. A "unit" is what one [SEL] key selects: a mono input
// ("CH5"), an ST IN channel ("STIN3", both sides), a MIX or MATRIX ("MIX2", "MTRX1"), STEREO
// ("ST", both sides) or MONO.
//
// The manual does not list which parameters each operation includes. The choices below are
// estimates, kept here in one place. TODO(verify) on a real CL5:
// - COPY copies every channel parameter, name, color and icon included, but no patching:
//   the input patch, INSERT IN ports and the output ports fed by insert/direct outs stay.
// - MOVE moves everything a channel has, its input patch and insert/direct out patching included,
//   the channel's link group membership and its Recall Safe settings.
// - DEFAULT returns the channel parameters to Scene 000; patching, link groups and Recall Safe stay.
// - After COPY the selections stay; after MOVE they are cleared. After DEFAULT the TARGET CHs
//   field is cleared (RM p84 NOTE).
// - MODULE PARAMETERS and WITH MIX/MATRIX SEND are both on when the window opens.

import { createChannel, type ChannelState, type ConsoleState } from './console'
import { stripChannels, type StripTarget } from './banks'
import { safeUnitOf } from './recallSafe'
import { ALL_CHANNEL_IDS, channelKind, isInput, MIX_COUNT, MONO_INPUT_IDS, ST_IN_COUNT } from './ids'

export type SortMode = 'copy' | 'move' | 'default'

/** Selection in a CH COPY / MOVE / DEFAULT window. `dests` holds the TARGET CHs of DEFAULT. */
export interface SortSelection {
  mode: SortMode
  source: string | null
  dests: string[]
  /** COPY TARGET (MIX/MATRIX sources, RM p82). */
  module: boolean
  withSend: boolean
}

export function createSortSelection(mode: SortMode): SortSelection {
  return { mode, source: null, dests: [], module: true, withSend: true }
}

export const ST_IN_UNITS = Array.from({ length: ST_IN_COUNT }, (_, i) => `STIN${i + 1}`)

/** The unit a strip's [SEL] key selects, or undefined (DCA and empty strips). */
export function unitOf(target: StripTarget): string | undefined {
  return stripChannels(target).length ? target : undefined
}

/** Channel ids of a unit. */
export const unitChannels = stripChannels

/** RM p81: copies run between input channels, STEREO and MONO, MIX channels, MATRIX channels. */
export type CopyGroup = 'input' | 'stmono' | 'mix' | 'matrix'

export function copyGroup(unit: string): CopyGroup {
  const kind = channelKind(unitChannels(unit)[0])
  if (kind === 'mono' || kind === 'stin') return 'input'
  if (kind === 'stereo' || kind === 'monobus') return 'stmono'
  return kind
}

/** RM p82: moves run between input channels or between ST IN channels. */
export function moveGroup(unit: string): 'mono' | 'stin' | undefined {
  const kind = channelKind(unitChannels(unit)[0])
  return kind === 'mono' || kind === 'stin' ? kind : undefined
}

/** True when `unit` may be a destination (target) for the window's current source. */
export function canPick(s: SortSelection, unit: string): boolean {
  if (s.mode === 'default') return true
  if (s.source === null || unit === s.source) return false
  if (s.mode === 'copy') return copyGroup(unit) === copyGroup(s.source)
  return moveGroup(s.source) !== undefined && moveGroup(unit) === moveGroup(s.source)
}

/**
 * A [SEL] key while the window is open (RM p81-84). The first key picks the source, later keys
 * pick destinations: several for COPY (pressing one again removes it), one for MOVE (another key
 * replaces it). In DEFAULT every key toggles its channel in TARGET CHs.
 */
export function pressSortSel(s: SortSelection, unit: string): void {
  if (s.mode === 'default') {
    s.dests = s.dests.includes(unit) ? s.dests.filter((u) => u !== unit) : [...s.dests, unit]
    return
  }
  if (s.source === null) {
    if (s.mode === 'move' && moveGroup(unit) === undefined) return
    s.source = unit
    s.dests = []
    return
  }
  if (!canPick(s, unit)) return
  if (s.mode === 'move') s.dests = [unit]
  else s.dests = s.dests.includes(unit) ? s.dests.filter((u) => u !== unit) : [...s.dests, unit]
}

/** The COPY / MOVE / DEFAULT button is active (RM p81, p83, p84 screenshots: grayed out until then). */
export function canExecute(s: SortSelection): boolean {
  if (s.mode === 'default') return s.dests.length > 0
  if (s.source === null || s.dests.length === 0) return false
  if (s.mode === 'copy' && (copyGroup(s.source) === 'mix' || copyGroup(s.source) === 'matrix')) return s.module || s.withSend
  return true
}

// ---------------------------------------------------------------------------
// COPY
// ---------------------------------------------------------------------------

/** Channel state a copy leaves alone (see the header): monitoring and insert patching. */
const NOT_COPIED = ['cue', 'tempUnmute', 'insertIn'] as const satisfies (keyof ChannelState)[]

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

function copyModule(from: ChannelState, to: ChannelState): void {
  const keep = Object.fromEntries(NOT_COPIED.map((k) => [k, to[k]]))
  Object.assign(to, clone(from), keep)
}

/** Send slot that feeds a bus unit on channel `id`, or undefined if it has none. */
function sendSlot(id: string, bus: string): number | undefined {
  const n = Number(bus.replace(/\D/g, '')) - 1
  if (bus.startsWith('MIX')) return isInput(id) ? n : undefined
  if (channelKind(id) === 'matrix') return undefined
  return isInput(id) ? MIX_COUNT + n : n
}

/** COPY (RM p81-82): the source settings overwrite each destination. */
export function copyChannels(c: ConsoleState, s: SortSelection): void {
  if (!canExecute(s) || s.mode !== 'copy' || s.source === null) return
  const src = s.source
  const group = copyGroup(src)
  const bus = group === 'mix' || group === 'matrix'
  const from = unitChannels(src).map((id) => clone(c.channels[id]))
  for (const dest of s.dests) {
    if (copyGroup(dest) !== group || dest === src) continue
    if (!bus || s.module) {
      // A stereo channel copies side by side; a mono source goes to both sides of a stereo destination
      unitChannels(dest).forEach((id, i) => copyModule(from[Math.min(i, from.length - 1)], c.channels[id]))
    }
    if (bus && s.withSend) {
      // WITH MIX SEND / WITH MATRIX SEND: the sends every channel makes to the source bus
      for (const id of ALL_CHANNEL_IDS) {
        const a = sendSlot(id, src)
        const b = sendSlot(id, dest)
        if (a !== undefined && b !== undefined) c.channels[id].sends[b] = clone(c.channels[id].sends[a])
      }
    }
  }
}

// ---------------------------------------------------------------------------
// MOVE
// ---------------------------------------------------------------------------

/**
 * Where each channel ends up after moving `src` to `dst` (RM p82-83): the source lands on the
 * destination and the channels in between shift one place toward the source. Old id → new id.
 */
export function moveMap(src: string, dst: string): Record<string, string> {
  const g = moveGroup(src)
  if (g === undefined || moveGroup(dst) !== g || src === dst) return {}
  const list = g === 'mono' ? MONO_INPUT_IDS : ST_IN_UNITS
  const order = list.filter((u) => u !== src)
  order.splice(list.indexOf(dst), 0, src)
  const map: Record<string, string> = {}
  order.forEach((oldUnit, k) => {
    if (oldUnit === list[k]) return
    const olds = unitChannels(oldUnit)
    const news = unitChannels(list[k])
    olds.forEach((id, i) => (map[id] = news[i]))
  })
  return map
}

const ROUTED = /^(INS[12]|DO):(.+)$/

/** MOVE (RM p82-83). */
export function moveChannel(c: ConsoleState, src: string, dst: string): void {
  const map = moveMap(src, dst)
  const olds = Object.keys(map)
  if (!olds.length) return
  const channels = Object.fromEntries(olds.map((id) => [id, clone(c.channels[id])]))
  const inputs = Object.fromEntries(olds.map((id) => [id, c.patch.input[id]]))
  for (const id of olds) {
    c.channels[map[id]] = channels[id]
    c.patch.input[map[id]] = inputs[id]
  }
  // Insert outs and direct outs on the output patch follow their channel
  for (const [port, source] of Object.entries(c.patch.output)) {
    const m = source && ROUTED.exec(source)
    if (m && map[m[2]]) c.patch.output[port] = `${m[1]}:${map[m[2]]}`
  }
  for (const g of c.links.input) g.members = g.members.map((id) => map[id] ?? id)
  // The channel's Recall Safe settings go with it
  const units = [...new Set(olds.map(safeUnitOf))]
  const safe = Object.fromEntries(units.map((u) => [u, clone(c.recallSafe.channels[u])]))
  for (const u of units) c.recallSafe.channels[safeUnitOf(map[unitChannels(u)[0]])] = safe[u]
}

// ---------------------------------------------------------------------------
// DEFAULT
// ---------------------------------------------------------------------------

/** DEFAULT (RM p84): the target channels return to their Scene 000 settings. */
export function defaultChannels(c: ConsoleState, units: string[]): void {
  for (const id of units.flatMap(unitChannels)) c.channels[id] = createChannel(id)
}
