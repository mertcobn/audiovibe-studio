// Libraries (OM p23-26, RM p48, p57, p64, p299): EQ, dynamics and channel libraries. Items
// live in console memory, apart from the scenes. Read-only presets are marked "R"; they cannot
// be overwritten, renamed or cleared (OM p25-26).

import { deepCopy } from './clone'
import { createChannel, type ChannelState, type ConsoleState } from './console'
import { createDynamics, dynTypes, RATIOS, type DynamicsState } from './dynamics'
import { applyEq, eqSettings, type EqSettings } from './eq'
import { headAmpOf } from './headamp'
import { channelKind, isInput, type ChannelKind } from './ids'
import { unlinkChannels } from './chlink'
import { createEffect, EFFECT_TYPES, type EffectState } from './effect'
import { createPeqUnit, type PeqUnit } from './peq'
import type { PremiumSnapshot } from './premium'
import { createFactoryDante, type DanteSource } from './dante'
import { PREMIUM_TYPES, type PremiumType } from './rack'
import { CHANNEL_PRESET, DYNAMICS_PRESETS, INPUT_EQ_PRESETS, OUTPUT_EQ_PRESETS } from './libraryPresets'

/** Each Premium Rack processor has its own library (RM p153, p213 PREMIUM tab). */
const PREMIUM_LIBS = { Portico5033: 'p5033', Portico5043: 'p5043', U76: 'u76', 'Opt-2A': 'opt2a', 'EQ-1A': 'eq1a', 'Dynamic EQ': 'dynaEq', 'Buss Comp 369': 'bussComp' } as const satisfies Record<PremiumType, string>
export type PremiumLib = (typeof PREMIUM_LIBS)[PremiumType]
export const premiumLib = (t: PremiumType): PremiumLib => PREMIUM_LIBS[t]
const eachPremium = <T,>(f: (t: PremiumType) => T) => Object.fromEntries((Object.keys(PREMIUM_LIBS) as PremiumType[]).map((t) => [PREMIUM_LIBS[t], f(t)])) as Record<PremiumLib, T>
const isPremiumLib = (k: LibKind): k is PremiumLib => (Object.values(PREMIUM_LIBS) as string[]).includes(k)

export type LibKind = 'inputEq' | 'outputEq' | 'dynamics' | 'inputCh' | 'outputCh' | 'geq' | 'effect' | 'peq' | PremiumLib | 'danteIn'

/** Effect library item: type and parameters; TEMPO is not stored (RM p143). */
export interface EffectSnapshot {
  type: string
  params: EffectState['params']
  mixBal: number
}

/** GEQ library item: the GEQ type and its 31 band gains (RM p153). */
export interface GeqSnapshot {
  module: '31BandGEQ' | 'Flex15GEQ'
  bands: number[]
}

/** Channel library item: channel parameters and, for inputs, the head amp (RM p48). */
export interface ChannelSnapshot {
  kind: ChannelKind
  params: Omit<ChannelState, 'name' | 'color' | 'icon' | 'insertIn' | 'cue' | 'tempUnmute'>
  ha?: { gain: number; phantom: boolean }
}

export interface LibData extends Record<PremiumLib, PremiumSnapshot> {
  inputEq: EqSettings
  outputEq: EqSettings
  dynamics: DynamicsState
  inputCh: ChannelSnapshot
  outputCh: ChannelSnapshot
  geq: GeqSnapshot
  effect: EffectSnapshot
  peq: PeqUnit
  /** DANTE INPUT PATCH LIBRARY (RM p155): the 64 Dante input patches. */
  danteIn: (DanteSource | null)[]
}

export interface LibEntry<K extends LibKind = LibKind> {
  title: string
  readOnly: boolean
  data: LibData[K]
}

export type Libraries = { [K in LibKind]: Record<number, LibEntry<K>> }

export const PREMIUM_LIB_RANGE: [number, number] = [0, 100]

/** Numbers of the list (RM p299): EQ and dynamics 001-199; channel libraries 000-199. TODO(verify): channel numbering */
export const LIB_RANGE: Record<LibKind, [number, number]> = {
  inputEq: [1, 199],
  outputEq: [1, 199],
  dynamics: [1, 199],
  inputCh: [0, 199],
  outputCh: [0, 199],
  geq: [0, 199], // RM p153: 200 items, 000 a read-only preset
  effect: [1, 199], // RM p153: 199 items, 1-27 read-only presets
  peq: [0, 199], // RM p153: like the GEQ library. TODO(verify)
  ...eachPremium((): [number, number] => PREMIUM_LIB_RANGE), // RM p153: 101 items, 000 a preset
  danteIn: [0, 10], // RM p155: ten sets; Data List p37 (RM p290): 0-10, 0 a preset
}

/** The library names of RM p213. TODO(verify) the title of the window */
const PREMIUM_LIB_TITLE: Record<PremiumType, string> = {
  Portico5033: 'PORTICO 5033 LIBRARY',
  Portico5043: 'PORTICO 5043 LIBRARY',
  U76: 'U76 LIBRARY',
  'Opt-2A': 'OPT-2A LIBRARY',
  'EQ-1A': 'EQ-1A LIBRARY',
  'Dynamic EQ': 'DYNAMIC EQ LIBRARY',
  'Buss Comp 369': 'BUSS COMP 369 LIBRARY',
}

export const LIB_TITLE: Record<LibKind, string> = {
  inputEq: 'INPUT EQ LIBRARY',
  outputEq: 'OUTPUT EQ LIBRARY',
  dynamics: 'DYNAMICS LIBRARY',
  inputCh: 'INPUT CH LIBRARY',
  outputCh: 'OUTPUT CH LIBRARY',
  geq: 'GEQ LIBRARY',
  effect: 'EFFECT LIBRARY',
  peq: 'PEQ LIBRARY',
  ...eachPremium((t) => PREMIUM_LIB_TITLE[t]),
  danteIn: 'DANTE INPUT PATCH LIBRARY',
}

/** Numbers of a library as listed: LIST ORDER REVERSE puts the last first (RM p196). */
export function libOrder(kind: LibKind, reverse: boolean): number[] {
  const [first, last] = LIB_RANGE[kind]
  const all = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  return reverse ? all.reverse() : all
}

/** Saves up to Dec 2026 held one Premium Rack library: each item goes to the library of its type. */
export function splitPremiumLibrary(libraries: Record<string, unknown>): Record<string, unknown> {
  const { premium, ...rest } = libraries
  if (!premium || typeof premium !== 'object') return rest
  for (const [n, e] of Object.entries(premium as Record<string, LibEntry<PremiumLib> | null>)) {
    const k = PREMIUM_LIBS[e?.data?.type as PremiumType]
    if (k) rest[k] = { ...(rest[k] as object | undefined), [n]: e }
  }
  return rest
}

/** Library titles are up to 16 characters. TODO(verify) */
export const LIB_TITLE_MAX = 16

const KIND_LABEL: Record<ChannelKind, string> = { mono: 'INPUT', stin: 'ST IN', mix: 'MIX', matrix: 'MATRIX', stereo: 'STEREO', monobus: 'MONO' }

/** What a channel library item holds. TODO(verify): the manuals do not list the parameters; name, color, icon and patching are left out. */
export function snapshotChannel(c: ConsoleState, id: string): ChannelSnapshot {
  const ha = headAmpOf(c, id)
  return deepCopy({ kind: channelKind(id), params: snapshotParams(c.channels[id]), ha: ha && { gain: ha.gain, phantom: ha.phantom } })
}

export function createLibraries(): Libraries {
  const libs: Libraries = { inputEq: {}, outputEq: {}, dynamics: {}, inputCh: {}, outputCh: {}, geq: {}, effect: {}, peq: {}, ...eachPremium(() => ({})), danteIn: {} }
  // Item 0 of the Dante input patch library: the factory patch. TODO(verify) its title and contents
  libs.danteIn[0] = { title: 'Initial Data', readOnly: true, data: createFactoryDante().inputPatch }
  // TODO(verify): title of PEQ preset 000 (taken as the initial unit)
  // Item 000 is a read-only preset (RM p153); taken as the initial values of any processor. TODO(verify)
  for (const t of PREMIUM_TYPES) libs[premiumLib(t)][0] = { title: 'Initial Data', readOnly: true, data: { type: null, params: {} } }
  libs.peq[0] = { title: 'Initial Data', readOnly: true, data: createPeqUnit() }
  // Effect presets 1-27 are effect types 1-27 (RM p153). TODO(verify): their parameter values
  EFFECT_TYPES.slice(0, 27).forEach((t, i) => {
    const fx = createEffect(t.type)
    libs.effect[i + 1] = { title: t.title, readOnly: true, data: { type: t.type, params: fx.params, mixBal: fx.mixBal } }
  })
  // TODO(verify): title and type of GEQ preset 000 (taken as a flat 31BandGEQ)
  libs.geq[0] = { title: 'Initial Data', readOnly: true, data: { module: '31BandGEQ', bands: Array(31).fill(0) } }
  const flat = (id: string) => eqSettings(createChannel(id), id)
  INPUT_EQ_PRESETS.forEach(({ title, bands }, i) => {
    const data = flat('CH1')
    // model bands run HIGH, H-MID, L-MID, LOW; the list LOW to HIGH
    data.eq.bands = [...bands].reverse().map(([type, gain, freq, q]) => ({ type, gain, freq, q: q ?? 0.7 }))
    libs.inputEq[i + 1] = { title, readOnly: true, data }
  })
  OUTPUT_EQ_PRESETS.forEach((title, i) => (libs.outputEq[i + 1] = { title, readOnly: true, data: flat('MIX1') }))
  DYNAMICS_PRESETS.forEach(([title, type, values], i) => {
    const { ratio, ...rest } = values
    const data = { ...createDynamics(type), ...rest }
    if (ratio !== undefined) data.ratio = RATIOS.indexOf(ratio)
    libs.dynamics[i + 1] = { title, readOnly: true, data }
  })
  const initial = (id: string) => ({ kind: channelKind(id), params: snapshotParams(createChannel(id)) })
  libs.inputCh[0] = { title: CHANNEL_PRESET, readOnly: true, data: { ...initial('CH1'), ha: { gain: -6, phantom: false } } }
  libs.outputCh[0] = { title: CHANNEL_PRESET, readOnly: true, data: initial('MIX1') }
  return libs
}

function snapshotParams(ch: ChannelState): ChannelSnapshot['params'] {
  const { name: _n, color: _c, icon: _i, insertIn: _in, cue: _cue, tempUnmute: _t, ...params } = ch
  return params
}

/** Info column on the right of the list (OM p24 NOTE): EQ input/output, dynamics type, channel type. */
export function entryInfo(kind: LibKind, e: LibEntry): string {
  if (kind === 'dynamics') return (e.data as DynamicsState).type
  if (kind === 'inputCh' || kind === 'outputCh') return KIND_LABEL[(e.data as ChannelSnapshot).kind]
  if (kind === 'geq') return (e.data as GeqSnapshot).module
  if (kind === 'effect') return (e.data as EffectSnapshot).type
  if (isPremiumLib(kind)) return (e.data as PremiumSnapshot).type ?? ''
  return ''
}

/** STORE: not into a read-only item (OM p25 NOTE). Existing data is overwritten. */
export function storeEntry<K extends LibKind>(libs: Libraries, kind: K, n: number, title: string, data: LibData[K]): boolean {
  const cur = libs[kind][n]
  if (cur?.readOnly) return false
  ;(libs[kind] as Record<number, LibEntry<K>>)[n] = { title: title.slice(0, LIB_TITLE_MAX), readOnly: false, data: deepCopy(data) }
  return true
}

export function clearEntry(libs: Libraries, kind: LibKind, n: number): boolean {
  if (!libs[kind][n] || libs[kind][n].readOnly) return false
  delete libs[kind][n]
  return true
}

export function renameEntry(libs: Libraries, kind: LibKind, n: number, title: string): void {
  const e = libs[kind][n]
  if (e && !e.readOnly) e.title = title.slice(0, LIB_TITLE_MAX)
}

/** Library of a channel's EQ or channel parameters. */
export const eqLib = (id: string): LibKind => (isInput(id) ? 'inputEq' : 'outputEq')
export const chLib = (id: string): LibKind => (isInput(id) ? 'inputCh' : 'outputCh')

/**
 * Whether an item can be recalled into a channel (OM p25): dynamics only into a processor that
 * offers the item's type; channel items of another output type can be recalled ("CONFLICT").
 */
export function canRecall(kind: LibKind, e: LibEntry | undefined, id: string, d: 0 | 1 = 0): boolean {
  if (!e) return false
  if (kind === 'dynamics') return dynTypes(id, d).includes((e.data as DynamicsState).type)
  if (kind === 'geq' || kind === 'effect' || kind === 'peq' || isPremiumLib(kind)) return true // checked by the window (canPasteGeq, effectAllowed)
  if (kind === 'inputEq' || kind === 'inputCh') return isInput(id)
  return !isInput(id)
}

/** Output channel library: the item's channel type differs from the selected channel's (OM p25). */
export function isConflict(e: LibEntry | undefined, id: string): boolean {
  return !!e && 'kind' in (e.data as object) && (e.data as ChannelSnapshot).kind !== channelKind(id)
}

/** Dynamics library: which processors an item can go into ("1", "2" or "1 2"), shown in the list (OM p24 NOTE). */
export function dynSlots(e: LibEntry<'dynamics'>): string {
  const t = e.data.type
  const s = [['CH1', 0], ['CH1', 1]].filter(([id, d]) => dynTypes(id as string, d as 0 | 1).includes(t)).map(([, d]) => (d as number) + 1)
  return s.join(' ')
}

export function recallEq(c: ConsoleState, id: string, e: LibEntry): void {
  applyEq(c.channels[id], e.data as EqSettings)
}

export function recallDyn(c: ConsoleState, id: string, d: 0 | 1, e: LibEntry): void {
  c.channels[id].dynamics[d] = deepCopy(e.data as DynamicsState)
}

/**
 * Channel library recall (OM p25): parameters the item does not hold for this channel type get
 * their default value; name, color, icon and patching stay. The channel leaves its link group.
 */
export function recallChannel(c: ConsoleState, id: string, e: LibEntry): void {
  const snap = e.data as ChannelSnapshot
  const ch = c.channels[id]
  const base = createChannel(id)
  const p = deepCopy(snap.params)
  // MATRIX channels have no sends: a MIX/STEREO item into a MATRIX (or the reverse) keeps the defaults
  if (p.sends.length !== base.sends.length) p.sends = base.sends
  // LR-MONO SELECT exists only on ST IN channels (RM p42)
  if (channelKind(id) !== 'stin') p.lrMono = base.lrMono
  Object.assign(ch, p)
  const ha = headAmpOf(c, id)
  if (ha && snap.ha) {
    ha.gain = snap.ha.gain
    ha.phantom = snap.ha.phantom
  }
  unlinkChannels(c, [id])
}

/**
 * Effect library recall into EFFECT rack n: type, parameters and the item's title; TEMPO stays
 * (RM p143). HQ.PITCH and FREEZE items cannot go to an even rack (RM p140 NOTE).
 */
export function recallEffect(c: ConsoleState, n: number, e: LibEntry): boolean {
  const d = e.data as EffectSnapshot
  if (n % 2 === 0 && (d.type === 'HQ.PITCH' || d.type === 'FREEZE')) return false
  const r = c.racks.fx[n - 1]
  r.effect = d.type
  r.fx = { ...r.fx, title: e.title, params: deepCopy(d.params), mixBal: d.mixBal, solo: [] }
  return true
}
