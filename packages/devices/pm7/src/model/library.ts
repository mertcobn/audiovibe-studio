// The libraries (OM p.93-95). `ui.sub` 'lib|<kind>|<which>' is the open one, `ui.lib` the number on its knob; what a preset
// holds is JSON of the parts it sets, repaired when it is recalled.

import type { Draft } from 'immer'
import { clearOffsets, setOffset } from './overlay'
import { createPm7State, repairPart, type LibItem, type Pm7State, type Strip } from './state'
import { applyTempo, pasteGeq } from './rack'
import { repairPlug } from './rackState'
import { isChannel, SELECTABLE, stripOf } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
/** All of them together (OM p.93; the picture on p.94 says 300, the text 600). */
export const LIB_MAX = 600
export const LIB_NUMBERS = 200

interface Library { title: string; get: (s: S, which: string) => unknown; set: (d: D, raw: unknown, which: string) => void; type?: (s: S, which: string) => string }
let made: Pm7State | undefined
const factory = () => (made ??= createPm7State())
const nameParts = (x: { name: string; color: string; icon: string }) => ({ name: x.name, color: x.color, icon: x.icon })
const names = (title: string, of: (s: S) => { name: string; color: string; icon: string }[]): Library => ({
  title: `${title} NAME LIBRARY`,
  get: (s) => of(s).map(nameParts),
  set: (d, raw) => { repairPart(of(factory()).map(nameParts), raw).forEach((v, i) => { Object.assign(of(d)[i], v) }) },
})
/** Which strips are in each group: one string of 0 and 1 a strip. */
const groups = (s: S, key: 'dca' | 'muteGroups') => SELECTABLE.map((id) => stripOf(s, id)![key].map((v) => (v ? '1' : '0')).join(''))
function setGroups(d: D, key: 'dca' | 'muteGroups', raw: unknown): void {
  const list = Array.isArray(raw) ? raw : []
  SELECTABLE.forEach((id, i) => { const x = stripOf(d, id)!; x[key].forEach((_, n) => { x[key][n] = String(list[i] ?? '')[n] === '1' }) })
}
const field = (raw: unknown, key: string) => (raw as Record<string, unknown> | null)?.[key]
const selected = (s: S) => stripOf(s, s.selected)!
const kindOfStrip = (x: Strip | Draft<Strip>) => (isChannel(x) ? 'INPUT' : 'OUTPUT')

/** What a CH library leaves alone: the name, which has a library of its own, and the safes. TODO(verify) the manual names only "the HA setting". */
const OWN = ['name', 'color', 'icon', 'recallSafe', 'muteSafe', 'soloSafe', 'isolate']
const without = (x: object) => Object.fromEntries(Object.entries(x).filter(([k]) => !OWN.includes(k)))
const busType = (id: string) => (id.startsWith('mix') ? 'MIX' : id.startsWith('mtx') ? 'MATRIX' : id.startsWith('st') ? 'STEREO' : 'INPUT')
const channel = (title: string): Library => ({
  title, type: (s) => busType(s.selected),
  get: (s) => without(selected(s)),
  // what the preset does not hold is set as from the factory (OM p.94)
  set: (d, raw) => { Object.assign(selected(d), without(repairPart(stripOf(factory(), d.selected)!, raw))) },
})

const LIBRARIES: Record<string, Library> = {
  'ch-in': channel('INPUT CH LIBRARY'),
  'ch-out': channel('OUTPUT CH LIBRARY'),
  eq: {
    title: 'EQ LIBRARY', type: (s) => kindOfStrip(selected(s)),
    get: (s) => { const { eq, hpf, lpf } = selected(s); return { eq, hpf, lpf } },
    set: (d, raw) => { const { eq, hpf, lpf } = stripOf(factory(), d.selected)!; Object.assign(selected(d), repairPart({ eq, hpf, lpf }, raw)) },
  },
  dyn: {
    title: 'DYNAMICS LIBRARY', type: (s, n) => selected(s).dyn[Number(n)]?.type ?? '',
    get: (s, n) => selected(s).dyn[Number(n)],
    set: (d, raw, n) => { const x = selected(d); const base = stripOf(factory(), d.selected)!.dyn[Number(n)]; if (base) x.dyn[Number(n)] = repairPart(base, raw) },
  },
  'name-ch': names('INPUT', (s) => s.channels),
  'name-mix': names('MIX/ST', (s) => [...s.mixes, ...s.stereos]),
  'name-mtx': names('MATRIX', (s) => s.matrices),
  dca: {
    title: 'DCA NAME/ASSIGN LIBRARY',
    get: (s) => ({ names: s.dcas.map(nameParts), to: groups(s, 'dca') }),
    set: (d, raw) => { repairPart(factory().dcas.map(nameParts), field(raw, 'names')).forEach((v, i) => { Object.assign(d.dcas[i], v) }); setGroups(d, 'dca', field(raw, 'to')) },
  },
  mute: {
    title: 'MUTE NAME/ASSIGN LIBRARY',
    get: (s) => ({ names: s.muteNames, to: groups(s, 'muteGroups') }),
    set: (d, raw) => { d.muteNames = repairPart(factory().muteNames, field(raw, 'names')); setGroups(d, 'muteGroups', field(raw, 'to')) },
  },
}
// a plug-in's own presets: only for the same type (OM p.261); `which`: '<unit>.<side>'
const plugAt = (s: S, which: string) => { const [at, side] = which.split('.').map(Number); return { at, side, u: s.rack.units[at] } }
LIBRARIES.plug = {
  title: 'PLUG-IN LIBRARY', type: (s, n) => plugAt(s, n).u?.type ?? '',
  get: (s, n) => { const { u, side } = plugAt(s, n); return u && { version: u.version, params: u.params[side], title: u.title[side] } },
  set: (d, raw, n) => {
    const { at, side, u } = plugAt(d, n)
    const made = u && repairPlug({ type: u.type, version: u.version, params: [field(raw, 'params')], title: [field(raw, 'title')] })
    if (!made) return
    u.params[side] = made.params[0]
    u.title[side] = made.title[0]
    applyTempo(d.rack.units[at])
  },
}
LIBRARIES.geq = {
  title: 'GEQ LIBRARY',
  get: (s, n) => { const u = s.rack.geq[n]; return u && { type: u.type, gain: u.gain, limit: u.limit } },
  set: (d, raw, n) => { pasteGeq(d, Number(n), false, JSON.stringify(raw)) },
}
LIBRARIES.peq = {
  title: 'EQ LIBRARY', type: () => '8BandPEQ',
  get: (s, n) => { const u = s.rack.geq[n]; return u && { type: u.type, limit: u.limit, gain: u.gain, peq: u.peq } },
  set: (d, raw, n) => { pasteGeq(d, Number(n), false, JSON.stringify(raw)) },
}
LIBRARIES.setup = {
  title: 'USER SETUP LIBRARY',
  get: (s) => userSetup(s),
  set: (d, raw) => { const { encoders, ...rest } = repairPart(userSetup(factory()), raw); Object.assign(d, rest); d.ui.encoders = encoders },
}
LIBRARIES.overlay = {
  title: 'OVERLAY LIBRARY',
  get: (s) => ({ offsets: s.overlay.offsets, exclude: s.overlay.exclude }),
  set: (d, raw) => {
    clearOffsets(d)
    d.overlay.exclude = Object.fromEntries(Object.entries((field(raw, 'exclude') ?? {}) as Record<string, unknown>).filter(([, v]) => v === true)) as Record<string, boolean>
    for (const [key, v] of Object.entries((field(raw, 'offsets') ?? {}) as Record<string, unknown>)) if (typeof v === 'number') setOffset(d, key, v)
  },
}
/** Recalls a preset without its window: `kind` 'eq', 'dyn|0'… on a strip ('' the selected one). */
export function recallPreset(d: D, kind: string, no: number, id: string): void {
  const [name, which = ''] = kind.split('|')
  const x = d.libs[name]?.find((p) => p.no === no)
  if (!x) return
  const was = d.selected
  if (id && stripOf(d, id)) d.selected = id
  try { LIBRARIES[name].set(d, JSON.parse(x.data), which) } catch { /* a damaged preset sets nothing */ }
  d.selected = was
}
/** Everything under USER SETUP: preferences, custom fader banks, USER DEFINED keys and knobs. */
const userSetup = (s: S) => ({ prefs: s.prefs, custom: s.custom, customNames: s.customNames, masters: s.masters, udk: s.udk, encoders: s.ui.encoders })
export const LIB_KINDS = Object.keys(LIBRARIES)

/** The open library: its presets, what is chosen and what a new one would be. */
export function openLibrary(s: S) {
  const [verb, kind, which = ''] = s.ui.sub.split('|')
  const lib = LIBRARIES[kind]
  if (verb !== 'lib' || !lib) return null
  const type = lib.type?.(s, which) ?? ''
  const at: LibItem | undefined = s.libs[kind].find((x) => x.no === s.ui.lib)
  return { kind, which, title: lib.title, type, list: s.libs[kind], at, conflict: (x: LibItem) => /^(eq|plug|ch-in|ch-out)$/.test(kind) && x.type !== type, recalls: (x: LibItem) => kind === 'ch-out' || !/^(eq|plug)$/.test(kind) || x.type === type }
}
export const libUsage = (s: S) => LIB_KINDS.reduce((n, k) => n + s.libs[k].length, 0)

/** The verbs 'lib-store', 'lib-update', 'lib-recall', 'lib-delete'; `sure`: the question has been answered. */
export function pressLibrary(d: D, verb: string, a: string, sure = false): void {
  const o = openLibrary(d)
  if (!o) return
  const lib = LIBRARIES[o.kind]
  const no = d.ui.lib
  const ask = (what: string, line: string) => { d.ui.over = [`${what} CONFIRMATION`, line, `${verb}~sure`].join('|') }
  switch (verb) {
    case 'lib-pick': d.ui.lib = Number(a); return
    case 'lib-store': case 'lib-update':
      if (libUsage(d) >= LIB_MAX && !o.at) return
      if (!sure) return ask(verb === 'lib-store' ? 'STORE' : 'UPDATE', `${verb === 'lib-store' ? 'Store' : 'Update'} preset ${no}?`)
      d.libs[o.kind] = [...d.libs[o.kind].filter((x) => x.no !== no), {
        no, title: o.at?.title ?? (/^(eq|dyn|ch-in|ch-out)$/.test(o.kind) ? selected(d).name : o.kind === 'plug' ? o.type : `Preset ${no}`), type: o.type, data: JSON.stringify(lib.get(d, o.which)),
      }].sort((x, y) => x.no - y.no)
      return
    case 'lib-recall': if (o.at && o.recalls(o.at)) { try { lib.set(d, JSON.parse(o.at.data), o.which) } catch { /* a damaged preset sets nothing */ } } return
    case 'lib-delete':
      if (!o.at) return
      if (!sure) return ask('DELETE', `Delete preset ${no}?`)
      d.libs[o.kind] = d.libs[o.kind].filter((x) => x.no !== no)
  }
}
export const libTitle = (s: S, no: string) => { const o = openLibrary(s); return o && s.libs[o.kind].find((x) => x.no === Number(no)) }
