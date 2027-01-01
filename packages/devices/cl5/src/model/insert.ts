// Insert and direct out (RM p20-25).
// Insert outs and direct outs are output-patch sources: an output port fed by "INS1:CH3"
// carries the insert 1 send of CH3, one fed by "DO:CH3" its direct out. Insert ins are
// input ports stored on the channel.

import { isDraft } from 'immer'
import type { ConsoleState, ChannelState } from './console'
import { channelKind, isInput, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS } from './ids'
import {
  ALL_OUTPUT_PORTS,
  dante,
  FX_INPUT_PORTS,
  geqPortsFor,
  OMNI_COUNT,
  omni,
  PR_INPUT_PORTS,
  slot,
  SLOT_CHANNELS,
  type PatchState,
  type PortCategory,
} from './patch'

export type InsertPoint = 'PRE EQ' | 'PRE FADER' | 'POST ON'
export type DirectOutPoint = 'PRE HPF' | 'PRE EQ' | 'PRE FADER' | 'POST ON'
export const INSERT_POINTS: InsertPoint[] = ['PRE EQ', 'PRE FADER', 'POST ON'] // RM p21
export const DIRECT_OUT_POINTS: DirectOutPoint[] = ['PRE HPF', 'PRE EQ', 'PRE FADER', 'POST ON'] // RM p24

const seq = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i + 1))
const rack = (prefix: string) => Array.from({ length: 8 }, (_, i) => [`${prefix}${i + 1}L`, `${prefix}${i + 1}R`]).flat()
const slotCat = (s: number): PortCategory => ({ label: `SLOT ${s}`, ports: seq(SLOT_CHANNELS, (n) => slot(s, n)) })

/**
 * DANTE ports for INSERT OUT and IN. Mert's wish (1 Jan 2027): the console's own list stops at OMNI, SLOT
 * and the racks (RM V3.1 p23, V5.8 p26); there an insert out reaches DANTE from the OUTPUT PORT window only.
 */
const danteCats: PortCategory[] = [
  { label: 'DANTE1-32', ports: seq(32, dante) },
  { label: 'DANTE33-64', ports: seq(32, (n) => dante(n + 32)) },
]

/** Channels that have inserts: input channels (not ST IN, absent from the RM p20 table), MIX, MATRIX, STEREO, MONO. */
export function hasInsert(id: string): boolean {
  return channelKind(id) !== 'stin'
}

export function insertOutSource(id: string, n: 1 | 2): string {
  return `INS${n}:${id}`
}

export function directOutSource(id: string): string {
  return `DO:${id}`
}

/** Output port fed by a source (insert out, direct out), or null. */
export function portOfSource(p: PatchState, source: string): string | null {
  return ALL_OUTPUT_PORTS.find((port) => p.output[port] === source) ?? null
}

/** PORT SELECT categories for INSERT OUT (RM p23). Rack inputs are fed like output ports. */
export function insertOutCategories(id: string): PortCategory[] {
  return [
    { label: 'OMNI', ports: seq(OMNI_COUNT, (n) => `OMNIOUT${n}`) },
    slotCat(1),
    slotCat(2),
    slotCat(3),
    { label: 'GEQ RACK', ports: geqPortsFor(isInput(id), 'in') },
    { label: 'EFFECT RACK', ports: FX_INPUT_PORTS },
    { label: 'PREMIUM RACK', ports: PR_INPUT_PORTS },
    ...danteCats,
  ]
}

/** PORT SELECT categories for INSERT IN (RM p23). */
export function insertInCategories(id: string): PortCategory[] {
  return [
    { label: 'OMNI', ports: seq(OMNI_COUNT, omni) },
    slotCat(1),
    slotCat(2),
    slotCat(3),
    { label: 'GEQ RACK', ports: geqPortsFor(isInput(id), 'out') },
    { label: 'EFFECT RACK', ports: rack('FX') },
    { label: 'PREMIUM RACK', ports: rack('PR') },
    ...danteCats,
  ]
}

/** PORT SELECT categories for DIRECT OUT PATCH (RM p25). */
export const DIRECT_OUT_CATEGORIES: PortCategory[] = [
  { label: 'OMNI/REC', ports: [...seq(OMNI_COUNT, (n) => `OMNIOUT${n}`), 'RECINL', 'RECINR'] },
  slotCat(1),
  slotCat(2),
  slotCat(3),
  { label: 'DANTE1-32', ports: seq(32, dante) },
  { label: 'DANTE33-64', ports: seq(32, (n) => dante(n + 32)) },
]

/**
 * Port select button for an insert out or a direct out: the source moves to that port;
 * pressing its current port again removes it.
 */
export function pressSourcePort(p: PatchState, source: string, port: string): void {
  const was = p.output[port] === source
  for (const q of ALL_OUTPUT_PORTS) if (p.output[q] === source) p.output[q] = null
  if (!was) p.output[port] = source
}

/** INSERT IN port select button; pressing the current port again clears it. */
export function pressInsertIn(ch: ChannelState, n: 1 | 2, port: string): void {
  ch.insertIn[n - 1] = ch.insertIn[n - 1] === port ? null : port
}

// ---------------------------------------------------------------------------
// Insert resources (RM p20): limits per channel group, separately for INSERT OUT and IN
// ---------------------------------------------------------------------------

export interface InsertGroup {
  label: string
  ids: string[]
  limit: number
}

export const INSERT_GROUPS: InsertGroup[] = [
  { label: 'CH1-CH16', ids: MONO_INPUT_IDS.slice(0, 16), limit: 16 },
  { label: 'CH17-CH32', ids: MONO_INPUT_IDS.slice(16, 32), limit: 16 },
  { label: 'CH33-CH48', ids: MONO_INPUT_IDS.slice(32, 48), limit: 16 },
  { label: 'CH49-CH64', ids: MONO_INPUT_IDS.slice(48, 64), limit: 16 },
  { label: 'CH65-CH72', ids: MONO_INPUT_IDS.slice(64), limit: 8 },
  { label: 'MIX/ST/MONO', ids: [...MIX_IDS, 'STL', 'STR', 'MONO'], limit: 30 }, // 24 in surround mode
  { label: 'MATRIX', ids: MATRIX_IDS, limit: 8 },
]

export function insertGroupOf(id: string): InsertGroup | undefined {
  return INSERT_GROUPS.find((g) => g.ids.includes(id))
}

/** INSERT OUT and INSERT IN in use in a group: each patched insert 1 or 2 counts once. */
export function insertUse(c: ConsoleState, g: InsertGroup): { out: number; in: number } {
  let out = 0
  let inn = 0
  for (const id of g.ids) {
    for (const n of [1, 2] as const) {
      if (portOfSource(c.patch, insertOutSource(id, n))) out++
      if (c.channels[id].insertIn[n - 1]) inn++
    }
  }
  return { out, in: inn }
}

/** Inserts over the limit, "CH2:2"; one set per console state (the signal path asks for every channel). */
const overLimit = new WeakMap<ConsoleState, Set<string>>()

function findOverLimit(c: ConsoleState): Set<string> {
  const over = new Set<string>()
  for (const g of INSERT_GROUPS) {
    let out = 0
    let inn = 0
    // INSERT 1 before INSERT 2, the lower channel first
    for (const n of [1, 2] as const) {
      for (const id of g.ids) {
        const o = !!portOfSource(c.patch, insertOutSource(id, n))
        const i = !!c.channels[id].insertIn[n - 1]
        if ((o && ++out > g.limit) || (i && ++inn > g.limit)) over.add(`${id}:${n}`)
      }
    }
  }
  return over
}

/** An insert past its group's limit (RM p20-21) does nothing: the channel's signal goes on without it. */
export function insertWorks(c: ConsoleState, id: string, n: 1 | 2): boolean {
  if (isDraft(c)) return !findOverLimit(c).has(`${id}:${n}`)
  let over = overLimit.get(c)
  if (!over) overLimit.set(c, (over = findOverLimit(c)))
  return !over.has(`${id}:${n}`)
}

// ---------------------------------------------------------------------------
// Signal through the insert loop
// ---------------------------------------------------------------------------

/** Rack input that an effect/premium/GEQ rack output returns: FX1L ← FXIN1L. */
function rackInputOf(port: string): string | null {
  const m = /^(FX|PR|GEQ)(\d+)([LR])$/.exec(port)
  return m ? `${m[1]}IN${m[2]}${m[3]}` : null
}

/**
 * Does the channel signal survive an active insert? Inserts 1 and 2 are in series (RM p21).
 * An unused insert passes the signal. An insert with a return port carries what comes back:
 * a rack fed by this same insert passes it through unprocessed (CLAUDE.md signal rule 4);
 * an OMNI IN return brings back what is plugged into the jack (in audiovibe studio a cable from
 * the panel), a DANTE return what plays into the I/O device input patched to it; any other return has no source in the virtual system, so the signal is lost. An insert
 * with a send but no return loses the signal, and so does an insert switched on with nothing
 * patched at all (plan §4.1).
 */
export function insertPasses(c: ConsoleState, id: string): boolean {
  const ch = c.channels[id]
  if (!ch.insertOn) return true
  let used = false
  for (const n of [1, 2] as const) {
    if (!insertWorks(c, id, n)) {
      used = true
      continue
    }
    const out = portOfSource(c.patch, insertOutSource(id, n))
    const ret = ch.insertIn[n - 1]
    if (!out && !ret) continue
    used = true
    // an OMNI IN or DANTE return: what comes back from the jack replaces the signal (rackProc.ts channelInserts)
    if (ret && /^(OMNI|DANTE)\d+$/.test(ret)) continue
    if (!ret || !out || rackInputOf(ret) !== out) return false
  }
  return used
}

/** Signal order of the insert points for a metering decision. */
const ORDER: Record<InsertPoint | 'PRE GC' | 'PRE D.GAIN' | 'POST D.GAIN', number> = {
  'PRE GC': 0,
  'PRE D.GAIN': 1,
  'POST D.GAIN': 2,
  'PRE EQ': 3,
  'PRE FADER': 4,
  'POST ON': 5,
}

/** True if the insert sits before (or at) a point in the channel. */
export function insertBefore(ch: ChannelState, point: keyof typeof ORDER): boolean {
  return ORDER[ch.insertPoint] <= ORDER[point]
}

/**
 * Insert point of a channel; with APPLY TO ALL INPUT/OUTPUT on, every input (or output)
 * channel takes the same point (RM p21).
 */
export function setInsertPoint(c: ConsoleState, id: string, point: InsertPoint, applyAll: boolean): void {
  const ids = applyAll ? Object.keys(c.channels).filter((x) => hasInsert(x) && isInput(x) === isInput(id)) : [id]
  for (const x of ids) c.channels[x].insertPoint = point
}

/** Direct out point; APPLY TO ALL INPUT sets every input channel (RM p24). */
export function setDirectOutPoint(c: ConsoleState, id: string, point: DirectOutPoint, applyAll: boolean): void {
  const ids = applyAll ? MONO_INPUT_IDS : [id]
  for (const x of ids) c.channels[x].directOutPoint = point
}
