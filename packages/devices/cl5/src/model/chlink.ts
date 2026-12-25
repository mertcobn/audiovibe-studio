// Channel Link (RM p76-80): link groups of input channels or of output channels; the
// selected parameters of one member follow onto the others.

import type { ChannelState, ConsoleState } from './console'
import { dbToStep, stepToDb } from './fader'
import { HA_GAIN_MAX, HA_GAIN_MIN, headAmpOf } from './headamp'
import { channelKind, isInput, MATRIX_COUNT, MIX_COUNT, stereoPartner } from './ids'

export const INPUT_LINK_PARAMS = [
  'HA', 'HPF', 'EQ', 'DYNAMICS 1', 'DYNAMICS 2', 'MIX SEND', 'MATRIX SEND', 'FADER', 'CH ON', 'TO STEREO',
  'DIGITAL GAIN', 'INSERT', 'DIRECT OUT', 'MIX ON', 'MATRIX ON', 'DCA', 'MUTE', 'DELAY',
] as const // RM p78 table
export const OUTPUT_LINK_PARAMS = ['EQ', 'DYNAMICS', 'INSERT', 'MATRIX SEND', 'MATRIX ON', 'FADER', 'CH ON', 'TO STEREO', 'DCA', 'MUTE'] as const // RM p79
export type LinkParam = (typeof INPUT_LINK_PARAMS)[number] | (typeof OUTPUT_LINK_PARAMS)[number]

export interface LinkGroup {
  /** Group letter shown on the screens (A, B, C …). */
  letter: string
  members: string[]
  params: Partial<Record<LinkParam, boolean>>
  /** SEND PARAMETER: MIX 1-24 then MATRIX 1-8 (input groups); outputs use the MATRIX part. */
  sends: boolean[]
}

export interface LinkState {
  input: LinkGroup[]
  output: LinkGroup[]
}

export function createLinks(): LinkState {
  return { input: [], output: [] }
}

const side = (id: string): 'input' | 'output' => (isInput(id) ? 'input' : 'output')

export function groupOf(c: ConsoleState, id: string): LinkGroup | undefined {
  return c.links[side(id)].find((g) => g.members.includes(id))
}

/** A new group: every parameter linked except CH ON and MUTE, every bus selected (RM p77 screenshot). TODO(verify) */
function newGroup(letter: string, input: boolean): LinkGroup {
  const params: Partial<Record<LinkParam, boolean>> = {}
  for (const p of input ? INPUT_LINK_PARAMS : OUTPUT_LINK_PARAMS) params[p] = p !== 'CH ON' && p !== 'MUTE'
  return { letter, members: [], params, sends: Array(MIX_COUNT + MATRIX_COUNT).fill(true) }
}

function nextLetter(groups: LinkGroup[]): string {
  for (let i = 0; i < 26; i++) {
    const l = String.fromCharCode(65 + i)
    if (!groups.some((g) => g.letter === l)) return l
  }
  return '?'
}

/** A channel with its stereo partner: the L and R of an ST IN channel are always linked (RM p77 NOTE). */
function unit(id: string): string[] {
  const p = channelKind(id) === 'stin' ? stereoPartner(id) : undefined
  return p ? [id, p] : [id]
}

function removeMember(c: ConsoleState, id: string): void {
  const groups = c.links[side(id)]
  for (const g of groups) g.members = g.members.filter((m) => m !== id)
  // A group needs two channels (an ST IN pair alone is not a link group)
  c.links[side(id)] = groups.filter((g) => new Set(g.members.map((m) => unit(m).sort()[0])).size >= 2)
}

/**
 * LINK in CH LINK SET (RM p80): the selected channels form one group. Channels already in
 * another group leave it (RM p78 NOTE). Inputs and outputs cannot share a group (RM p76).
 */
export function linkChannels(c: ConsoleState, ids: string[]): void {
  const sel = ids.flatMap(unit).filter((id, i, a) => a.indexOf(id) === i)
  const kinds = new Set(sel.map(side))
  if (sel.length < 2 || kinds.size !== 1) return
  const k = side(sel[0])
  const existing = sel.map((id) => groupOf(c, id)).find((g) => g !== undefined)
  const keep = existing ? { ...existing, members: [...existing.members] } : newGroup(nextLetter(c.links[k]), k === 'input')
  for (const id of sel) removeMember(c, id)
  keep.members = [...new Set([...keep.members.filter((m) => !sel.includes(m)), ...sel])]
  c.links[k] = [...c.links[k].filter((g) => g.letter !== keep.letter), keep].sort((a, b) => a.letter.localeCompare(b.letter))
}

/** UNLINK in CH LINK SET: the selected channels leave their groups. */
export function unlinkChannels(c: ConsoleState, ids: string[]): void {
  for (const id of ids.flatMap(unit)) removeMember(c, id)
}

// ---------------------------------------------------------------------------
// Following linked parameters
// ---------------------------------------------------------------------------

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** Copy the parameters a link group shares from `src` to `dst` (absolute values). */
function copyParams(g: LinkGroup, before: ChannelState, src: ChannelState, dst: ChannelState, input: boolean): void {
  const on = (p: LinkParam) => !!g.params[p]
  if (on('HPF') && !same(before.hpf, src.hpf)) dst.hpf = clone(src.hpf)
  if (on('EQ') && !same(before.eq, src.eq)) dst.eq = clone(src.eq)
  if ((on('DYNAMICS 1') || on('DYNAMICS')) && !same(before.dynamics[0], src.dynamics[0])) dst.dynamics[0] = clone(src.dynamics[0])
  if (on('DYNAMICS 2') && !same(before.dynamics[1], src.dynamics[1])) dst.dynamics[1] = clone(src.dynamics[1])
  if (on('DIGITAL GAIN') && before.digitalGain !== src.digitalGain) dst.digitalGain = src.digitalGain
  if (on('INSERT') && (before.insertOn !== src.insertOn || before.insertPoint !== src.insertPoint)) {
    dst.insertOn = src.insertOn
    dst.insertPoint = src.insertPoint
  }
  if (on('DIRECT OUT') && (before.directOutOn !== src.directOutOn || before.directOutLevel !== src.directOutLevel || before.directOutPoint !== src.directOutPoint)) {
    dst.directOutOn = src.directOutOn
    dst.directOutLevel = src.directOutLevel
    dst.directOutPoint = src.directOutPoint
  }
  if (on('CH ON') && before.on !== src.on) dst.on = src.on
  if (on('TO STEREO') && (before.toStereo !== src.toStereo || before.toMono !== src.toMono)) {
    dst.toStereo = src.toStereo
    dst.toMono = src.toMono
  }
  if (on('DCA') && !same(before.dca, src.dca)) dst.dca = [...src.dca]
  if (on('MUTE') && !same(before.mute, src.mute)) dst.mute = [...src.mute]
  if (on('DELAY') && !same(before.delay, src.delay)) dst.delay = clone(src.delay)
  // Sends to the buses chosen in SEND PARAMETER (RM p78): level + PRE/POST, and on/off
  src.sends.forEach((s, i) => {
    const dest = input ? i : MIX_COUNT + i
    if (!g.sends[dest] || !dst.sends[i]) return
    const matrix = dest >= MIX_COUNT
    if (on(matrix ? 'MATRIX SEND' : 'MIX SEND') && (before.sends[i].level !== s.level || before.sends[i].pre !== s.pre)) {
      dst.sends[i].level = s.level
      dst.sends[i].pre = s.pre
    }
    if (on(matrix ? 'MATRIX ON' : 'MIX ON') && before.sends[i].on !== s.on) dst.sends[i].on = s.on
  })
}

/** Move a fader by the same number of dB, keeping the level differences (RM p78 NOTE). */
function followFader(beforeStep: number, srcStep: number, dstStep: number): number {
  const a = stepToDb(beforeStep)
  const b = stepToDb(srcStep)
  if (b === -Infinity || a === -Infinity) return srcStep
  return dbToStep(stepToDb(dstStep) + (b - a))
}

/**
 * After an edit (`prev` → `next`, plain states), make the other members of each link group
 * follow the member that changed, writing into `out` (a draft of `next`). Any member can lead.
 * Fader and head amp gain keep their relative differences; the rest is copied. `alone`: the channels
 * whose [SEL] is held; their fader and head amp gain are not linked meanwhile (RM p78 NOTE).
 */
export function syncLinks(prev: ConsoleState, next: ConsoleState, out: ConsoleState, alone: readonly string[] = []): void {
  for (const k of ['input', 'output'] as const) {
    for (const g of next.links[k]) {
      // Compare the plain states: a draft's objects never equal the previous ones
      const src = g.members.find((id) => prev.channels[id] && prev.channels[id] !== next.channels[id])
      const haSrc = g.params.HA ? g.members.find((id) => !alone.includes(id) && headAmpOf(prev, id)?.gain !== headAmpOf(next, id)?.gain) : undefined
      if (!src && !haSrc) continue
      const srcUnit = new Set(unit(src ?? haSrc!))
      for (const id of g.members) {
        if (srcUnit.has(id)) continue
        if (src) {
          const before = prev.channels[src]
          const now = next.channels[src]
          const dst = out.channels[id]
          copyParams(g, before, now, dst, k === 'input')
          if (g.params.FADER && !alone.includes(src) && !alone.includes(id) && before.fader !== now.fader) dst.fader = followFader(before.fader, now.fader, dst.fader)
        }
        if (haSrc) {
          const d = (headAmpOf(next, haSrc)?.gain ?? 0) - (headAmpOf(prev, haSrc)?.gain ?? 0)
          const ha = headAmpOf(out, id)
          // Each member's head amp moves by the same number of dB (RM p78 NOTE); shared ports move once
          if (ha && !alone.includes(id) && headAmpOf(next, id) !== headAmpOf(next, haSrc)) ha.gain = Math.max(HA_GAIN_MIN, Math.min(HA_GAIN_MAX, ha.gain + d))
        }
      }
    }
  }
}
