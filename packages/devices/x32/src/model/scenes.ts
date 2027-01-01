// SCENES and LIBRARY (UM p33-36): a scene keeps the whole mix (every setting but the display pages,
// the scene list and the library); GO recalls the picked scene, UNDO goes back to before the last
// recall. A library preset keeps one channel's processing (not its fader, mute, solo or input).

import type { Draft } from 'immer'
import { FX_DEFS } from './fx'
import { CHAN_SAFE_IDS, CONFIG_PREFS, PARAM_SAFE, parseX32State, SCENE_SLOTS, stripId, stripIndex, type Preset, type Scene, type Snippet, type Strip, type X32State } from './state'

/** The mix part of a state, as a scene stores it. */
export function snapOf(s: X32State): unknown {
  const { ui: _ui, scenes: _scenes, library: _library, libFx: _lf, libRoute: _lr, sceneSkip: _sk, snippets: _sn, cues: _cu, snipFilter: _sf, paramSafe: _ps, chanSafe: _cs, libScope: _ls, ...mix } = s
  void _sk
  void _sn
  void _cu
  void _sf
  void _ps
  void _cs
  void _ls
  void _ui
  void _scenes
  void _library
  void _lf
  void _lr
  return JSON.parse(JSON.stringify(mix))
}

/** The console's own preferences (X32 /-prefs: rate, brightness, remote, network, card, clock…): no scene changes them. */
const ownSetup = (of: X32State['setup'], now: X32State['setup']): X32State['setup'] => ({
  ...of, rate: now.rate, lcd: now.lcd, led: now.led, remote: now.remote, net: now.net, card: now.card, prefs: now.prefs, clockOffset: now.clockOffset, showControl: now.showControl, lamp: now.lamp,
})

/** A state with the mix of `snap` and everything else of `s` (a broken snap repairs like a save). */
export function withSnap(s: X32State, snap: unknown): X32State {
  const mix = parseX32State({ ...(snap && typeof snap === 'object' ? snap : {}), version: 1 })
  return { ...mix, setup: ownSetup(mix.setup, s.setup), cues: s.cues, ui: s.ui, scenes: s.scenes, library: s.library, libFx: s.libFx, libRoute: s.libRoute, sceneSkip: s.sceneSkip, snippets: s.snippets, snipFilter: s.snipFilter, paramSafe: s.paramSafe, chanSafe: s.chanSafe, libScope: s.libScope }
}

export function saveScene(s: X32State, slot: number, name: string): X32State {
  if (slot < 0 || slot >= SCENE_SLOTS) return s
  const scenes = s.scenes.slice()
  scenes[slot] = { name: name.slice(0, 32), snap: snapOf(s) } satisfies Scene
  return { ...s, scenes, ui: { ...s.ui, scene: slot, sceneLoaded: slot } }
}

let undo: unknown = null
/** The scene Copy took (SCENES › utility). */
let clip: Scene | null = null
export const sceneClip = (): Scene | null => clip
export const copyScene = (sc: Scene): void => void (clip = JSON.parse(JSON.stringify(sc)))
/** The settings before a start-up with UNDO held (UNDO brings them back). */
let boot: X32State | null = null
export const keepBoot = (s: X32State | null): void => void (boot = s)
export const takeBoot = (): X32State | null => { const b = boot; boot = null; return b }
/** Another console comes on screen: what UNDO and Paste keep is of the one before, maybe of another project. */
export function forgetScenes(): void {
  undo = null
  clip = null
  boot = null
}

/** Fields each param safe item keeps (UM 7.13.4), by PARAM_SAFE index. */
const SAFE_FIELDS: Record<string, string[]> = {
  HA: ['gain', 'phantom'],
  Config: ['name', 'color', 'source', 'lowCut', 'delay', 'link', 'invert', 'tap'],
  EQ: ['eq'],
  'Gate/Comp': ['gate', 'dyn'],
  Comp: ['dyn'],
  Insert: ['insert', 'insertSlot', 'insertPos'],
  Groups: ['dca', 'muteGroups'],
  'Fader/Pan/Mute': ['fader', 'pan', 'mute', 'lr', 'mono', 'monoLevel'],
  Sends: ['sends', 'matrix'],
}

/** A recalled mix with what SCENES › param safe and chan safe protect taken from the console as it was. */
function withSafes(now: X32State, next: X32State): X32State {
  const keep = <T>(cur: T[], nxt: T[], fields: string[]) =>
    nxt.map((c, k) => ({ ...c, ...Object.fromEntries(fields.filter((f) => f in (cur[k] as object)).map((f) => [f, (cur[k] as Record<string, unknown>)[f]])) }))
  let out = { ...next }
  PARAM_SAFE.forEach((item, i) => {
    if (!now.paramSafe[i]) return
    const [area, what] = item.split(': ')
    if (area === 'In') out.strips = keep(now.strips, out.strips, SAFE_FIELDS[what] ?? [])
    else if (area === 'Bus') out.buses = keep(now.buses, out.buses, SAFE_FIELDS[what] ?? [])
    else if (what === 'Config') out = { ...out, setup: now.setup, monitor: now.monitor }
    else if (what === 'Solo') {
      out.strips = keep(now.strips, out.strips, ['solo'])
      out.buses = keep(now.buses, out.buses, ['solo'])
      out.matrices = keep(now.matrices, out.matrices, ['solo'])
      out.dcas = keep(now.dcas, out.dcas, ['solo'])
      out = { ...out, main: { ...out.main, solo: now.main.solo }, mainC: { ...out.mainC, solo: now.mainC.solo } }
    } else if (what === 'Routing') out.strips = keep(now.strips, out.strips, ['source'])
    else if (what === 'Out Patch') out = { ...out, routing: now.routing }
  })
  CHAN_SAFE_IDS.forEach((id, i) => {
    if (!now.chanSafe[i]) return
    const n = Number(/\d+$/.exec(id)?.[0] ?? 0) - 1
    const k = stripIndex(id)
    if (k >= 0) out.strips = out.strips.map((c, j) => (j === k ? now.strips[k] : c))
    else if (id.startsWith('bus')) out.buses = out.buses.map((c, j) => (j === n ? now.buses[n] : c))
    else if (id.startsWith('mtx')) out.matrices = out.matrices.map((c, j) => (j === n ? now.matrices[n] : c))
    else if (id.startsWith('dca')) out.dcas = out.dcas.map((c, j) => (j === n ? now.dcas[n] : c))
    else if (id.startsWith('slot')) out.fx = out.fx.map((c, j) => (j === n ? now.fx[n] : c))
    else if (id === 'main') out.main = now.main
    else if (id === 'mainc') out.mainC = now.mainC
  })
  return out
}

const SAFE_MAIN = CONFIG_PREFS.indexOf('Safe Main Levels')
const ADVANCE = CONFIG_PREFS.indexOf('Scene Advance')
/** UNDO goes back to `s`. */
export function markUndo(s: X32State): void {
  undo = snapOf(s)
}

/** The next saved scene that is not skipped (UM 7.13.1), or the same. */
function nextScene(s: X32State, slot: number): number {
  for (let k = slot + 1; k < SCENE_SLOTS; k++) if (s.scenes[k] && !s.sceneSkip[k]) return k
  return slot
}

/** Recalls a scene (GO), but not what the safes protect. Keeps what UNDO brings back. */
export function recallScene(s: X32State, slot: number): X32State {
  const sc = s.scenes[slot]
  if (!sc) return s
  undo = snapOf(s)
  const next = withSafes(s, withSnap(s, sc.snap))
  // SETUP › config: Safe Main Levels keeps the main faders, Scene Advance picks the next scene
  const main = s.setup.prefs[SAFE_MAIN] ? { main: { ...next.main, fader: s.main.fader }, mainC: { ...next.mainC, fader: s.mainC.fader } } : {}
  return { ...next, ...main, ui: { ...next.ui, scene: s.setup.prefs[ADVANCE] ? nextScene(s, slot) : slot, sceneLoaded: slot } }
}

// ---- snippets (UM 7.13.3) ----

export const snippetName = (slot: number): string => `Snippet ${String(slot).padStart(2, '0')}`

/** Saves the mix with the ticked parameters and channels (snipFilter) as snippet `slot`. */
export function saveSnippet(s: X32State, slot: number): X32State {
  if (slot < 0 || slot >= SCENE_SLOTS) return s
  const snippets = s.snippets.slice()
  snippets[slot] = { name: s.snippets[slot]?.name ?? snippetName(slot), params: [...s.snipFilter.params], chans: [...s.snipFilter.chans], snap: snapOf(s) } satisfies Snippet
  return { ...s, snippets }
}

/** Loads a snippet: only its parameters, only on its channels (console items need no channel). */
export function recallSnippet(s: X32State, slot: number): X32State {
  const sn = s.snippets[slot]
  if (!sn) return s
  undo = snapOf(s)
  const from = withSnap(s, sn.snap)
  const has = (id: string) => sn.chans[CHAN_SAFE_IDS.indexOf(id)]
  const fieldsOf = (area: string) => PARAM_SAFE.flatMap((p, i) => (sn.params[i] && p.startsWith(`${area}: `) ? SAFE_FIELDS[p.split(': ')[1]] ?? [] : []))
  const take = <T extends object>(cur: T, src: T, fields: string[]): T =>
    ({ ...cur, ...Object.fromEntries(fields.filter((f) => f in src).map((f) => [f, (src as Record<string, unknown>)[f]])) })
  const item = (name: string) => sn.params[(PARAM_SAFE as readonly string[]).indexOf(`Console: ${name}`)]
  const input = fieldsOf('In')
  const output = fieldsOf('Bus')
  const solo = item('Solo') ? ['solo'] : []
  return {
    ...s,
    strips: s.strips.map((c, k) => {
      const x = has(stripId(k)) ? take(c, from.strips[k], [...input, ...solo]) : c
      return item('Routing') ? { ...x, source: from.strips[k].source } : x
    }),
    buses: s.buses.map((c, k) => (has(`bus${k + 1}`) ? take(c, from.buses[k], [...output, ...solo]) : c)),
    matrices: s.matrices.map((c, k) => (has(`mtx${k + 1}`) ? take(c, from.matrices[k], [...output, ...solo]) : c)),
    main: has('main') ? take(s.main, from.main, [...output, ...solo]) : s.main,
    mainC: has('mainc') ? take(s.mainC, from.mainC, [...output, ...solo]) : s.mainC,
    dcas: s.dcas.map((c, k) => (has(`dca${k + 1}`) ? from.dcas[k] : c)),
    fx: s.fx.map((c, k) => (has(`slot${k + 1}`) ? from.fx[k] : c)),
    ...(item('Config') ? { setup: from.setup, monitor: from.monitor } : {}),
    ...(item('Out Patch') ? { routing: from.routing } : {}),
  }
}

export const canUndo = (): boolean => undo !== null

/** UNDO: the mix from before the last GO. */
export function undoRecall(s: X32State): X32State {
  if (undo === null) return s
  const next = withSnap(s, undo)
  undo = null
  return next
}

export function deleteScene(s: X32State, slot: number): X32State {
  if (!s.scenes[slot]) return s
  const scenes = s.scenes.slice()
  scenes[slot] = null
  return { ...s, scenes, ui: { ...s.ui, sceneLoaded: s.ui.sceneLoaded === slot ? -1 : s.ui.sceneLoaded } }
}

/** "Scene 03", the name the X32 gives a new scene. */
export const sceneName = (slot: number): string => `Scene ${String(slot).padStart(2, '0')}`

// ---- library ----

type Processing = Omit<Strip, 'fader' | 'mute' | 'solo' | 'source'>

function processingOf(c: Strip): Processing {
  const { fader: _f, mute: _m, solo: _s, source: _src, ...rest } = c
  void _f
  void _m
  void _s
  void _src
  return JSON.parse(JSON.stringify(rest))
}

/** What each LIBRARY › channel recall item loads (LIB_CH_SCOPE order). */
const PRESET_FIELDS: string[][] = [
  ['gain', 'phantom'],
  ['name', 'color', 'lowCut', 'delay', 'link', 'invert', 'insert', 'insertSlot', 'insertPos'],
  ['gate'],
  ['dyn'],
  ['eq'],
  ['sends', 'lr', 'pan', 'mono', 'monoLevel'],
]

export function savePreset(d: Draft<X32State>, slot: number, stripId: string): void {
  const k = stripIndex(stripId)
  if (k < 0 || slot < 0 || slot >= d.library.length) return
  const c = d.strips[k] as Strip
  d.library[slot] = { name: (c.name || stripId).slice(0, 32), strip: processingOf(c) } satisfies Preset
}

/** Loads a preset into a strip: what the recall list has on (UM 7.6.1); fader, mute, solo and input stay. */
export function loadPreset(s: X32State, slot: number, stripId: string): X32State {
  const k = stripIndex(stripId)
  const p = s.library[slot]
  if (k < 0 || !p) return s
  const c = s.strips[k]
  const saved = (p.strip ?? {}) as Record<string, unknown>
  const fields = PRESET_FIELDS.flatMap((f, i) => (s.libScope.ch[i] ? f : [])).filter((f) => f in saved)
  const merged = { ...c, ...Object.fromEntries(fields.map((f) => [f, saved[f]])) }
  const raw = { ...s, strips: s.strips.map((x, i) => (i === k ? merged : x)) }
  const parsed = parseX32State(raw)
  return { ...s, strips: s.strips.map((x, i) => (i === k ? parsed.strips[k] : x)) }
}

// ---- effect and routing libraries (UM 7.6.2, 7.6.3) ----

/** Saves effect slot `fx` (0-7) as preset `slot`. */
export function saveFxPreset(d: Draft<X32State>, slot: number, fx: number): void {
  const f = d.fx[fx]
  if (!f || slot < 0 || slot >= d.libFx.length) return
  d.libFx[slot] = { name: FX_DEFS[f.type].name.slice(0, 32), fx: JSON.parse(JSON.stringify({ type: f.type, params: f.params })) }
}

/** Loads effect preset `slot` into effect slot `fx` (its type and parameters; the slot keeps its source). */
export function loadFxPreset(d: Draft<X32State>, slot: number, fx: number): void {
  const p = d.libFx[slot]
  if (!p || !d.fx[fx]) return
  const raw = JSON.parse(JSON.stringify(d)) as X32State
  raw.fx[fx] = { ...(p.fx as object), source: raw.fx[fx].source } as X32State['fx'][number]
  d.fx[fx] = parseX32State(raw).fx[fx]
}

/** Saves the routing (channel inputs, OUT 1-16, AUX OUT) as preset `slot`. */
export function saveRoutePreset(d: Draft<X32State>, slot: number): void {
  if (slot < 0 || slot >= d.libRoute.length) return
  d.libRoute[slot] = { name: `Routing ${slot + 1}`, routing: JSON.parse(JSON.stringify({ ...d.routing, sources: d.strips.map((c) => c.source) })) }
}

/** What each LIBRARY › routing recall item loads (LIB_ROUTE_SCOPE order, after channel inputs). */
const ROUTE_FIELDS: string[][] = [[], ['out', 'outTap', 'outDelay'], ['aux', 'auxTap'], ['p16', 'p16Tap'], ['card'], ['aes50a', 'aes50b'], ['xlr', 'userOut']]

/** Loads routing preset `slot`: what the recall list has on (UM 7.6.3). */
export function loadRoutePreset(d: Draft<X32State>, slot: number): void {
  const p = d.libRoute[slot]
  if (!p) return
  const r = (p.routing ?? {}) as Record<string, unknown> & { sources?: unknown[] }
  const raw = JSON.parse(JSON.stringify(d)) as { routing: Record<string, unknown>; strips: { source: unknown }[] }
  ROUTE_FIELDS.forEach((fields, i) => {
    if (d.libScope.route[i]) for (const f of fields) if (f in r) raw.routing[f] = r[f]
  })
  if (d.libScope.route[0] && Array.isArray(r.sources)) raw.strips.forEach((c, k) => void (c.source = r.sources![k]))
  const parsed = parseX32State(raw)
  d.routing = parsed.routing
  parsed.strips.forEach((c, k) => void (d.strips[k].source = c.source))
}
