// GLOBAL PASTE (RM p93-94): copy settings of chosen channels or parameters from the current
// console into a range of stored scenes. The parameters are chosen once per tab and apply to
// every chosen channel ("You cannot select different parameters from different channels").

import type { ChannelState, ConsoleState } from './console'
import { deepCopy } from './clone'
import { stripChannels } from './banks'
import { headAmpOfPort } from './headamp'
import { isInput, MIX_COUNT } from './ids'
import { FIELDS, KEEP, snapshotScene, type SceneData, type SceneMemory } from './scene'
import type { SafeParam } from './recallSafe'

export type GpTab = 'INPUT' | 'OUTPUT' | 'RACK' | 'PATCH/OTHERs' | 'DCA'

/** Parameter buttons of the INPUT tab, in the RM p93 screenshot's rows. */
export const GP_INPUT_PARAMS = [
  ['DCA ASSIGN', 'INPUT PATCH', 'NAME', 'HA', 'DIGITAL GAIN', 'HPF', 'EQ'],
  ['DYNA1', 'DYNA2', 'DELAY', 'MIX SEND', 'MATRIX SEND', 'FADER', 'TO ST'],
  ['INSERT', 'INSERT PATCH', 'DIRECT OUT', 'MIX ON', 'MATRIX ON', 'CH ON', 'MONO'],
] as const

/** OUTPUT tab (RM p94 table). TODO(verify): button layout, no screenshot */
export const GP_OUTPUT_PARAMS = [
  ['DCA ASSIGN', 'OUTPUT PATCH', 'NAME', 'EQ', 'DYNA1', 'INSERT', 'INSERT PATCH'],
  ['FADER', 'CH ON', 'TO ST/BAL', 'MONO', 'MATRIX SEND', 'MATRIX ON', 'WITH SEND'],
] as const

/** PATCH/OTHERs tab (RM p94). */
export const GP_OTHERS = ['INPUT PATCH', 'OUTPUT PATCH', 'INPUT NAME', 'OUTPUT NAME', 'HA', 'CH LINK', 'MUTE GROUP NAME', 'CUSTOM FADER BANK'] as const

export interface GlobalPasteSel {
  input: { units: string[]; all: boolean; params: string[] }
  output: { units: string[]; all: boolean; params: string[] }
  /** SEND PARAMETER (RM p93 screenshot): the MIX (0-23) and MATRIX (24-31) buses MIX/MATRIX SEND and ON apply to. */
  buses: number[]
  dca: { units: number[]; all: boolean; levelOn: boolean; name: boolean }
  /** RACK tab: rack units 1A-16B / 1A-8B (RM p94: each unit of a dual rack apart). */
  rack: { geq: boolean[]; effect: boolean[]; premium: boolean[] }
  others: string[]
}

/** Starting selection: ALL on, nothing chosen; SEND PARAMETER all buses. TODO(verify) */
export function createGlobalPaste(): GlobalPasteSel {
  return {
    input: { units: [], all: true, params: [] },
    output: { units: [], all: true, params: [] },
    buses: Array.from({ length: 32 }, (_, i) => i),
    dca: { units: [], all: true, levelOn: false, name: false },
    rack: { geq: Array(32).fill(false), effect: Array(16).fill(false), premium: Array(16).fill(false) },
    others: [],
  }
}

/** Parameter button press: ALL and the single parameters exclude each other (as in Recall Safe). */
export function toggleGpParam(s: { all: boolean; params: string[] }, p: string): void {
  if (p === 'ALL') {
    s.all = !s.all
    if (s.all) s.params = []
    return
  }
  s.params = s.params.includes(p) ? s.params.filter((x) => x !== p) : [...s.params, p]
  if (s.params.length) s.all = false
}

const setPorts = (dst: SceneData, src: SceneData, match: (source: string) => boolean) => {
  for (const port of Object.keys(dst.patch.output)) if (match(dst.patch.output[port] ?? '')) dst.patch.output[port] = null
  for (const [port, v] of Object.entries(src.patch.output)) if (v && match(v)) dst.patch.output[port] = v
}

/** The head amp behind a channel's port, in a scene's data. */
function haIn(d: SceneData, dante: ConsoleState['dante'], id: string) {
  const fake = { omniHa: d.omniHa, dante: { ...dante, ha: d.ha }, patch: d.patch } as ConsoleState
  return headAmpOfPort(fake, d.patch.input[id] ?? null)
}

/** Copy one parameter of a channel from `src` to `dst`. */
function copyParam(src: SceneData, dst: SceneData, dante: ConsoleState['dante'], id: string, p: string, buses: number[]): void {
  const s = src.channels[id]
  const d = dst.channels[id]
  if (!s || !d) return
  const fields = FIELDS[(p === 'TO ST/BAL' ? 'TO ST' : p) as SafeParam] ?? []
  for (const f of fields) (d as unknown as Record<string, unknown>)[f] = deepCopy(s[f])
  if (p === 'TO ST/BAL') d.pan = s.pan
  if (p === 'DYNA1') d.dynamics[0] = deepCopy(s.dynamics[0])
  if (p === 'DYNA2') d.dynamics[1] = deepCopy(s.dynamics[1])
  if (p === 'MIX SEND' || p === 'MATRIX SEND' || p === 'MIX ON' || p === 'MATRIX ON') {
    const mix = p.startsWith('MIX')
    d.sends = d.sends.map((x, i) => {
      const bus = isInput(id) ? i : MIX_COUNT + i
      if ((bus < MIX_COUNT) !== mix || !buses.includes(bus)) return x
      return p.endsWith('ON') ? { ...x, on: s.sends[i].on } : { ...s.sends[i], on: x.on }
    })
  }
  if (p === 'INPUT PATCH') dst.patch.input[id] = src.patch.input[id] ?? null
  if (p === 'OUTPUT PATCH') setPorts(dst, src, (v) => v === id)
  if (p === 'INSERT PATCH') setPorts(dst, src, (v) => v === `INS1:${id}` || v === `INS2:${id}`)
  if (p === 'DIRECT OUT') setPorts(dst, src, (v) => v === `DO:${id}`)
  if (p === 'HA') {
    const from = haIn(src, dante, id)
    const to = haIn(dst, dante, id)
    if (from && to) Object.assign(to, deepCopy(from))
  }
  if (p === 'WITH SEND') {
    // the sends of every source into this bus (RM p94 WITH SEND FROM SOURCE CHs)
    const mix = /^MIX(\d+)$/.exec(id)
    const mtx = /^MTRX(\d+)$/.exec(id)
    for (const other of Object.keys(dst.channels)) {
      const i = mix ? (isInput(other) ? Number(mix[1]) - 1 : -1) : mtx ? (isInput(other) ? MIX_COUNT : 0) + Number(mtx[1]) - 1 : -1
      if (i >= 0 && dst.channels[other].sends[i]) dst.channels[other].sends[i] = { ...src.channels[other].sends[i] }
    }
  }
}

function copyWholeChannel(src: SceneData, dst: SceneData, dante: ConsoleState['dante'], id: string, buses: number[]): void {
  const keep = Object.fromEntries(KEEP.map((k) => [k, dst.channels[id][k]])) as Partial<ChannelState>
  dst.channels[id] = { ...deepCopy(src.channels[id]), ...keep }
  for (const p of isInput(id) ? ['INPUT PATCH', 'INSERT PATCH', 'DIRECT OUT', 'HA'] : ['OUTPUT PATCH', 'INSERT PATCH']) copyParam(src, dst, dante, id, p, buses)
}

/** Paste into scene data: everything the selection names, taken from `src`. */
export function pasteInto(src: SceneData, dst: SceneData, dante: ConsoleState['dante'], sel: GlobalPasteSel, tab: GpTab): void {
  if (tab === 'INPUT' || tab === 'OUTPUT') {
    const t = tab === 'INPUT' ? sel.input : sel.output
    for (const unit of t.units)
      for (const id of stripChannels(unit as never)) {
        if (t.all) copyWholeChannel(src, dst, dante, id, sel.buses)
        else for (const p of t.params) copyParam(src, dst, dante, id, p, sel.buses)
      }
  }
  if (tab === 'DCA') {
    for (const i of sel.dca.units) {
      const s = src.dcas[i]
      const d = dst.dcas[i]
      if (sel.dca.all) dst.dcas[i] = { ...deepCopy(s), cue: d.cue }
      else {
        if (sel.dca.levelOn) Object.assign(d, { fader: s.fader, on: s.on })
        if (sel.dca.name) d.name = s.name
      }
    }
  }
  if (tab === 'RACK') {
    const racks = (list: boolean[], from: unknown[], to: unknown[]) => list.forEach((on, i) => on && (to[Math.floor(i / 2)] = deepCopy(from[Math.floor(i / 2)])))
    racks(sel.rack.geq, src.racks.geq, dst.racks.geq)
    racks(sel.rack.effect, src.racks.fx, dst.racks.fx)
    racks(sel.rack.premium, src.racks.premium, dst.racks.premium)
    if (sel.rack.geq[0] || sel.rack.geq[1]) dst.racks.automix = deepCopy(src.racks.automix)
  }
  if (tab === 'PATCH/OTHERs') {
    const ids = Object.keys(dst.channels)
    for (const o of sel.others) {
      if (o === 'INPUT PATCH') for (const id of ids.filter(isInput)) for (const p of ['INPUT PATCH', 'INSERT PATCH', 'DIRECT OUT']) copyParam(src, dst, dante, id, p, sel.buses)
      if (o === 'OUTPUT PATCH') for (const id of ids.filter((x) => !isInput(x))) for (const p of ['OUTPUT PATCH', 'INSERT PATCH']) copyParam(src, dst, dante, id, p, sel.buses)
      if (o === 'INPUT NAME' || o === 'OUTPUT NAME') for (const id of ids.filter((x) => isInput(x) === (o === 'INPUT NAME'))) copyParam(src, dst, dante, id, 'NAME', sel.buses)
      if (o === 'HA') {
        dst.ha = deepCopy(src.ha)
        dst.omniHa = deepCopy(src.omniHa)
      }
      if (o === 'CH LINK') dst.links = deepCopy(src.links)
      if (o === 'MUTE GROUP NAME') dst.muteGroups = dst.muteGroups.map((g, i) => ({ ...g, name: src.muteGroups[i].name }))
      // custom fader bank settings are part of the scene from V2.0 (RM p93, p210)
      if (o === 'CUSTOM FADER BANK') dst.custom = deepCopy(src.custom)
    }
  }
}

/**
 * PASTE (RM p93 step 6): the selection of the shown tab from the current console into scenes
 * from-to that hold a scene. TODO(verify): whether read-only and protected scenes are skipped
 * (taken as skipped, like PASTE in the scene list).
 */
export function globalPaste(c: ConsoleState, m: SceneMemory, sel: GlobalPasteSel, tab: GpTab, from: number, to: number): number[] {
  const src = snapshotScene(c)
  const done: number[] = []
  for (let n = Math.min(from, to); n <= Math.max(from, to); n++) {
    const s = m.scenes[n]
    if (!s || s.readOnly || s.protect) continue
    pasteInto(src, s.data, c.dante, sel, tab)
    done.push(n)
  }
  return done
}
