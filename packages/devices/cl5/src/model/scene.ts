// Scene memory (RM p86-101): scenes 000-300, store and recall, Recall Safe and Focus, the scene
// list operations (copy, paste, clear, cut, insert, undo), protect, sort, titles and comments.
// A scene holds the mix parameters and the input/output port patching (RM p86 list); the
// libraries, monitor, meter settings, Recall Safe and the Dante network are console memory and
// stay as they are on a recall.

import type { ChannelState, ConsoleState } from './console'
import { deepCopy } from './clone'
import { DCA_COUNT, isInput, MIX_COUNT } from './ids'
import { headAmpOf } from './headamp'
import { createRecallSafe, globalSafeParams, isRecallSafe, paramsOf, safeUnitOf, SAFE_UNITS, type RecallSafeState, type SafeParam } from './recallSafe'
import { SCENE_000 } from './scene000'
import { activeUser } from './userSetup'
import { formatDate, type DateFormat } from './systemSetup'
import { BLOCK_A_BANKS, BLOCK_C_BANKS } from './banks'

export const SCENE_MAX = 300
export const SCENE_TITLE_MAX = 16 // RM p87 1
export const SCENE_COMMENT_MAX = 32 // RM p87 2

/** The part of the console a scene holds (RM p86). */
export interface SceneData {
  channels: ConsoleState['channels']
  patch: ConsoleState['patch']
  /** Head amps of the I/O devices and the OMNI IN jacks. */
  ha: ConsoleState['dante']['ha']
  omniHa: ConsoleState['omniHa']
  buses: ConsoleState['buses']
  links: ConsoleState['links']
  racks: ConsoleState['racks']
  dcas: ConsoleState['dcas']
  muteGroups: ConsoleState['muteGroups']
  /** External head amps (RM p164 NOTE); missing in scenes stored before they existed. */
  exHa?: ConsoleState['exHa']
  /**
   * Custom fader bank settings and MASTER fader assignment (V2.0 and later, RM p210): stored with
   * the scene from the logged-in user's USER SETUP. Missing in scenes stored before they existed.
   */
  custom?: Record<string, string[]>
  master?: [string, string]
  /** FADER BANK selection of Block A, the Centralogic section and Block C (RM p74 FADER BANK SELECT). */
  banks?: FaderBanks
}

/** Fader bank selection: Block A and C bank index, Centralogic bank (OM p13). */
export interface FaderBanks {
  a: number
  c: number
  centralogic: { mode: 'input' | 'output'; key: number }
}

/** The banks of Scene 000 (scene000.ts). */
export const SCENE_000_BANKS: FaderBanks = {
  a: BLOCK_A_BANKS.findIndex((b) => b.label === SCENE_000.blockABank),
  c: BLOCK_C_BANKS.findIndex((b) => b.label === SCENE_000.blockCBank),
  centralogic: { ...SCENE_000.centralogicBank },
}

/** Per-scene FADE settings (RM p96-97): channels ([SEL] units) and DCA groups ("DCA3"), time 0-60 s. */
export interface SceneFade {
  on: boolean
  time: number
  targets: string[]
}

export type GpiOut = '----' | 'TRIGGER' | 'TALLY'
export const GPI_OUT_COUNT = 5 // TODO(verify): GPI OUT ports of the CL5 (RM p239)

/** Settings a scene carries besides the mix (RM p90-99): focus, fade, GPI OUT, playback link. */
export interface SceneExtras {
  /** FOCUS (RM p95): on/off and the recalled channels/parameters (same layout as Recall Safe, inverted meaning). */
  focusOn: boolean
  focus: RecallSafeState
  fade: SceneFade
  gpi: GpiOut[]
  playback: { on: boolean; song: string | null; offset: number }
}

export interface Scene extends SceneExtras {
  title: string
  comment: string
  /** Time stamp of the store (RM p91 6). */
  time: string
  protect: boolean
  readOnly: boolean
  data: SceneData
}

export interface SceneMemory {
  scenes: Record<number, Scene>
  /** Scene number currently loaded (RM p86 SCENE field). */
  current: number
  /** Most recently recalled scene (LAST SCENE button, RM p89 9). */
  last: number
  /** CURRENT SETTING field (RM p91 7): what the next store writes besides the mix. */
  currentSetting: SceneExtras & { comment: string }
  /** COPY / CUT buffer (RM p91). */
  buffer: Scene | null
  /** Undo memories: STORE UNDO, RECALL UNDO and the list operations' UNDO (RM p89-92). */
  storeUndo: { numbers: number[]; before: (Scene | undefined)[] } | null
  /** `banks`: the panel's fader banks at the recall. */
  recallUndo: { data: SceneData; current: number; banks?: FaderBanks } | null
  listUndo: Record<number, Scene> | null
}

/** Focus at its neutral state: every channel and parameter is recalled. */
export function createFocus(): RecallSafeState {
  const f = createRecallSafe()
  for (const ch of Object.values(f.channels)) {
    ch.safe = true
    ch.all = true
  }
  for (const d of f.dcas) d.all = true
  // WITH SEND is dark in the FOCUS field of the RM p95 screenshot. TODO(verify)
  for (const ch of Object.values(f.channels)) ch.withSend = false
  for (const g of Object.keys(f.global) as (keyof RecallSafeState['global'])[]) f.global[g] = true
  f.geq.fill(true)
  f.effect.fill(true)
  f.premium.fill(true)
  return f
}

export function createExtras(): SceneExtras {
  return {
    focusOn: false,
    focus: createFocus(),
    fade: { on: false, time: 0, targets: [] },
    gpi: Array(GPI_OUT_COUNT).fill('----'),
    playback: { on: false, song: null, offset: 0 },
  }
}

export function snapshotScene(c: ConsoleState, banks: FaderBanks = SCENE_000_BANKS): SceneData {
  const u = activeUser(c.users)
  return deepCopy({
    custom: u.custom,
    master: u.master,
    banks,
    channels: c.channels,
    patch: c.patch,
    ha: c.dante.ha,
    omniHa: c.omniHa,
    buses: c.buses,
    links: c.links,
    racks: c.racks,
    dcas: c.dcas,
    muteGroups: c.muteGroups,
    exHa: c.exHa,
  })
}

/** Scene 000 (RM p86): read-only, the initial mix parameters. */
export function createSceneMemory(initial: SceneData): SceneMemory {
  const s000: Scene = {
    title: SCENE_000.title,
    comment: 'Initial Setting Data', // RM p88 screenshot
    time: '',
    protect: false,
    readOnly: true,
    data: initial,
    ...createExtras(),
  }
  return {
    scenes: { 0: s000 },
    current: 0,
    last: 0,
    currentSetting: { ...createExtras(), comment: s000.comment },
    buffer: null,
    storeUndo: null,
    recallUndo: null,
    listUndo: null,
  }
}

/** Store is refused on 000 and on protected scenes (RM p86 NOTE). */
export function canStore(m: SceneMemory, n: number): boolean {
  const s = m.scenes[n]
  return n > 0 && n <= SCENE_MAX && !s?.readOnly && !s?.protect
}

/** Time stamp as on the RM p88 screenshot: "08/01/2014 11:00:13". */
export function timeStamp(d: Date): string {
  const p = (x: number) => String(x).padStart(2, '0')
  return `${p(d.getMonth() + 1)}/${p(d.getDate())}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** A time stamp for the SCENE LIST: date in the DATE/TIME window's format (RM p225 3), and time. */
export function shownTimeStamp(t: string, f: DateFormat): [string, string] {
  const x = /^(\d\d)\/(\d\d)\/(\d{4}) (.+)$/.exec(t)
  return x ? [formatDate(new Date(Number(x[3]), Number(x[1]) - 1, Number(x[2])), f), x[4]] : ['', '']
}

/**
 * STORE (RM p86-87): the mix and the CURRENT SETTING into one or more scene numbers. The last
 * stored number becomes the current scene. STORE UNDO keeps what was there (RM p89 A).
 */
export function storeScenes(c: ConsoleState, m: SceneMemory, numbers: number[], title: string, comment: string, now: Date, banks?: FaderBanks): boolean {
  const ok = numbers.filter((n) => canStore(m, n))
  if (!ok.length) return false
  m.storeUndo = { numbers: ok, before: ok.map((n) => (m.scenes[n] ? deepCopy(m.scenes[n]) : undefined)) }
  const data = snapshotScene(c, banks)
  const { comment: _c, ...extras } = m.currentSetting
  for (const n of ok) {
    m.scenes[n] = {
      title: title.slice(0, SCENE_TITLE_MAX),
      comment: comment.slice(0, SCENE_COMMENT_MAX),
      time: timeStamp(now),
      protect: false,
      readOnly: false,
      data: deepCopy(data),
      ...deepCopy(extras),
    }
  }
  m.currentSetting.comment = comment.slice(0, SCENE_COMMENT_MAX)
  m.current = ok[ok.length - 1]
  return true
}

/** STORE UNDO: valid right after an overwrite store (RM p89 A NOTE). */
export function canStoreUndo(m: SceneMemory): boolean {
  return !!m.storeUndo && m.storeUndo.before.some((b) => b !== undefined)
}

export function storeUndo(m: SceneMemory): void {
  const u = m.storeUndo
  // also from a USER DEFINED key, which has no disabled state: only after an overwrite store
  if (!u || !canStoreUndo(m)) return
  u.numbers.forEach((n, i) => {
    const b = u.before[i]
    if (b) m.scenes[n] = b
    else delete m.scenes[n]
  })
  m.storeUndo = null
}

// ---------------------------------------------------------------------------
// Recall with Recall Safe and Focus (RM p73-76, p94-95)
// ---------------------------------------------------------------------------

/** Channel fields per Recall Safe parameter (RM p75 table). Fields under no parameter follow ALL. */
export const FIELDS: Partial<Record<SafeParam, (keyof ChannelState)[]>> = {
  HA: ['phase', 'gc', 'agDgLink'],
  HPF: ['hpf'],
  EQ: ['eq'],
  'DIGITAL GAIN': ['digitalGain'],
  FADER: ['fader'],
  'CH ON': ['on'],
  'TO ST': ['toStereo', 'pan', 'lcr', 'lcrOn', 'csr', 'panMode'],
  BAL: ['pan', 'toStereo'],
  MONO: ['toMono'],
  INSERT: ['insertOn', 'insertPoint'],
  'INSERT PATCH': ['insertIn'],
  'DIRECT OUT': ['directOutOn', 'directOutPoint', 'directOutLevel'],
  DELAY: ['delay'],
  NAME: ['name', 'color', 'icon'],
  'DCA ASSIGN': ['dca'],
}

/** Operator state of a channel that a recall never changes. */
export const KEEP: (keyof ChannelState)[] = ['cue', 'tempUnmute']

/** Is a parameter excluded from this recall, by Recall Safe or by the scene's Focus (RM p95 NOTE)? */
export function excluded(r: RecallSafeState, focus: RecallSafeState | null, id: string, p: SafeParam): boolean {
  if (isRecallSafe(r, id, p)) return true
  if (!focus) return false
  // FOCUS PARAMETER globals (RM p95 4): an off global leaves its parameters out, like Recall Safe's globals on
  const inverted = { ...focus, global: Object.fromEntries(Object.entries(focus.global).map(([k, v]) => [k, !v])) as RecallSafeState['global'] }
  if (globalSafeParams(inverted, safeUnitOf(id)).includes(p)) return true
  const f = focus.channels[safeUnitOf(id)]
  return !f || !f.safe || !(f.all || f.params.includes(p))
}

/** Recall Safe with the held units on; a unit with no safe parameter is safe as a whole. */
function heldSafe(r: RecallSafeState, held: string[]): RecallSafeState {
  if (!held.length) return r
  const on = held.filter((u) => r.channels[u]).map((u) => [u, { ...r.channels[u], safe: true, all: r.channels[u].all || !r.channels[u].params.length }])
  return { ...r, channels: { ...r.channels, ...Object.fromEntries(on) } }
}

/** The whole channel is kept: Recall Safe ALL, or Focus leaves it out entirely. */
function wholeChannelKept(r: RecallSafeState, focus: RecallSafeState | null, id: string): boolean {
  const ch = r.channels[safeUnitOf(id)]
  if (ch?.safe && ch.all) return true
  if (!focus) return false
  const f = focus.channels[safeUnitOf(id)]
  return !f || !f.safe || (!f.all && f.params.length === 0)
}

/** Owner of an output-patch source for the safe check: [channel, parameter]. */
export function sourceOwner(src: string | null | undefined): [string, SafeParam] | null {
  if (!src) return null
  let m = /^INS[12]:(.+)$/.exec(src)
  if (m) return [m[1], 'INSERT PATCH']
  m = /^DO:(.+)$/.exec(src)
  if (m) return [m[1], 'DIRECT OUT']
  return [src, 'OUTPUT PATCH']
}

/**
 * Recall a scene into the console (RM p89). Excluded parameters keep their current values;
 * channel links and bus settings are always recalled (RM p73 NOTE) unless the CH LINK global is
 * safe. TODO(verify): the parameters a field belongs to (FIELDS), and that a rack is kept when
 * either of its A/B Recall Safe buttons is on.
 *
 * `held`: units whose [SEL] is held during the recall, Recall Safe for this one (RM p73 NOTE).
 * `banks`: the fader banks on the panel, for RECALL UNDO.
 */
export function recallScene(c: ConsoleState, m: SceneMemory, n: number, held: string[] = [], banks?: FaderBanks): boolean {
  const scene = m.scenes[n]
  if (!scene) return false
  const r = heldSafe(c.recallSafe, held)
  const focus = scene.focusOn ? scene.focus : null
  const ex = (id: string, p: SafeParam) => excluded(r, focus, id, p)
  const prev = snapshotScene(c)
  const next = deepCopy(scene.data)
  m.recallUndo = { data: prev, current: m.current, ...(banks && { banks }) }

  // channels
  for (const id of Object.keys(next.channels)) {
    const cur = prev.channels[id]
    const ch = next.channels[id]
    for (const k of KEEP) (ch as unknown as Record<string, unknown>)[k] = cur[k]
    if (wholeChannelKept(r, focus, id)) {
      next.channels[id] = { ...cur }
      continue
    }
    const unitParams = paramsOf(safeUnitOf(id))
    for (const p of unitParams) {
      if (!ex(id, p)) continue
      for (const f of FIELDS[p] ?? []) (ch as unknown as Record<string, unknown>)[f] = cur[f]
      if (p === 'DYNA1' || p === 'DYNA2') ch.dynamics = (p === 'DYNA1' ? [cur.dynamics[0], ch.dynamics[1]] : [ch.dynamics[0], cur.dynamics[1]]) as ChannelState['dynamics']
      if (p === 'MIX SEND' || p === 'MATRIX SEND' || p === 'MIX ON' || p === 'MATRIX ON') {
        const mix = p.startsWith('MIX')
        ch.sends = ch.sends.map((s, i) => {
          const isMix = isInput(id) && i < MIX_COUNT
          if (isMix !== mix) return s
          return p.endsWith('ON') ? { ...s, on: cur.sends[i].on } : { ...cur.sends[i], on: s.on }
        })
      }
    }
  }
  // WITH MIX SEND / WITH MATRIX SEND: the sends into a safe bus stay (RM p75)
  for (const unit of SAFE_UNITS) {
    const s = r.channels[unit]
    if (!s.safe || !s.withSend) continue
    const mix = /^MIX(\d+)$/.exec(unit)
    const mtx = /^MTRX(\d+)$/.exec(unit)
    if (!mix && !mtx) continue
    for (const id of Object.keys(next.channels)) {
      const idx = mix ? (isInput(id) ? Number(mix[1]) - 1 : -1) : isInput(id) ? MIX_COUNT + Number(mtx![1]) - 1 : Number(mtx![1]) - 1
      if (idx >= 0 && next.channels[id].sends[idx]) next.channels[id].sends[idx] = { ...prev.channels[id].sends[idx] }
    }
  }
  // input patch
  for (const id of Object.keys(next.patch.input)) if (isInput(id) && ex(id, 'INPUT PATCH')) next.patch.input[id] = prev.patch.input[id]
  // output patch: a port keeps its source when the current or recalled source's owner is excluded
  for (const port of new Set([...Object.keys(next.patch.output), ...Object.keys(prev.patch.output)])) {
    const owners = [sourceOwner(prev.patch.output[port]), sourceOwner(next.patch.output[port])].filter((o): o is [string, SafeParam] => !!o && !!next.channels[o[0]])
    if (owners.some(([id, p]) => ex(id, p))) next.patch.output[port] = prev.patch.output[port] ?? null
  }
  // head amps: excluded with HA (per channel through its port, or globally)
  const keepHa = r.global.HA || (!!focus && !focus.global.HA)
  // DCA groups
  next.dcas = next.dcas.map((d, i) => {
    const cur = prev.dcas[i]
    const s = r.dcas[i]
    const f = focus?.dcas[i]
    const out = { ...d, cue: cur.cue }
    if (s.all || (f && !f.all && !f.levelOn && !f.name)) return { ...cur }
    if (s.levelOn || (f && !f.all && !f.levelOn)) Object.assign(out, { fader: cur.fader, on: cur.on })
    if (s.name || (f && !f.all && !f.name)) out.name = cur.name
    return out
  })
  if (r.global['MUTE NAME'] || (focus && !focus.global['MUTE NAME'])) next.muteGroups = next.muteGroups.map((g, i) => ({ ...g, name: prev.muteGroups[i].name }))
  if (r.global['CH LINK'] || (focus && !focus.global['CH LINK'])) next.links = prev.links
  // racks: Recall Safe per rack A/B, Focus per rack
  const rackKept = (list: boolean[], fl: boolean[] | undefined, i: number) => list[i * 2] || list[i * 2 + 1] || (!!fl && !fl[i * 2] && !fl[i * 2 + 1])
  next.racks.geq = next.racks.geq.map((x, i) => (rackKept(r.geq, focus?.geq, i) ? prev.racks.geq[i] : x))
  next.racks.fx = next.racks.fx.map((x, i) => (rackKept(r.effect, focus?.effect, i) ? prev.racks.fx[i] : x))
  next.racks.premium = next.racks.premium.map((x, i) => (rackKept(r.premium, focus?.premium, i) ? prev.racks.premium[i] : x))
  if (rackKept(r.geq, focus?.geq, 0)) next.racks.automix = prev.racks.automix

  Object.assign(c, { channels: next.channels, patch: next.patch, buses: next.buses, links: next.links, racks: next.racks, dcas: next.dcas, muteGroups: next.muteGroups })
  // OUTPUT PORT delay, gain and phase are not scene data (RM p86 list; SAVE/LOAD keeps them apart, p213)
  c.patch.outPort = deepCopy(prev.patch.outPort)
  // custom fader banks (RM p210) unless Recall Safe / Focus CUSTOM BANK keeps them (RM p74, p95)
  const user = activeUser(c.users)
  if (next.custom && !(r.global['CUSTOM BANK'] || (focus && !focus.global['CUSTOM BANK']))) user.custom = next.custom
  // MASTER fader assignment goes with FADER BANK SELECT (RM p74). TODO(verify): which of A/B/C covers it (C here)
  if (next.master && !r.faderBank[2]) user.master = next.master
  if (!keepHa) {
    // a Rio's head amps follow the scene only with REMOTE HA ASSIGN WITH RECALL (RM p234); a Rio the
    // scene does not know (mounted later) keeps its own
    const withRecall = (unit: number) => c.system.danteSetup.remoteHa.some((x) => x?.device === unit && x.withRecall)
    const ha = deepCopy(prev.ha)
    for (const [unit, list] of Object.entries(next.ha)) if (withRecall(Number(unit))) ha[Number(unit)] = list
    c.dante.ha = ha
    c.omniHa = next.omniHa
    if (next.exHa) c.exHa = next.exHa
  }
  // per-channel HA safe: the channel's current port keeps its head amp (RM p75)
  if (!keepHa) {
    const old = { ...c, dante: { ...c.dante, ha: prev.ha }, omniHa: prev.omniHa, patch: prev.patch } as ConsoleState
    for (const id of Object.keys(c.channels)) {
      if (!isInput(id) || !ex(id, 'HA')) continue
      const before = headAmpOf(old, id)
      const after = headAmpOf(c, id)
      if (before && after) Object.assign(after, before)
    }
  }
  m.last = n
  m.current = n
  m.currentSetting = { ...deepCopy({ focusOn: scene.focusOn, focus: scene.focus, fade: scene.fade, gpi: scene.gpi, playback: scene.playback }), comment: scene.comment }
  return true
}

/**
 * Fader banks a recall selects (RM p74 FADER BANK SELECT A, B, C): the blocks whose FADER BANK
 * SELECT Recall Safe is off take the scene's bank.
 */
export function recalledBanks(r: RecallSafeState, data: SceneData): Partial<FaderBanks> {
  const b = data.banks
  if (!b) return {}
  return { ...(!r.faderBank[0] && { a: b.a }), ...(!r.faderBank[1] && { centralogic: { ...b.centralogic } }), ...(!r.faderBank[2] && { c: b.c }) }
}

/** RECALL UNDO (RM p89 2): back to the mix before the last recall. */
export function recallUndo(c: ConsoleState, m: SceneMemory): boolean {
  const u = m.recallUndo
  if (!u) return false
  Object.assign(c, { channels: u.data.channels, patch: u.data.patch, buses: u.data.buses, links: u.data.links, racks: u.data.racks, dcas: u.data.dcas, muteGroups: u.data.muteGroups, omniHa: u.data.omniHa })
  const user = activeUser(c.users)
  if (u.data.custom) user.custom = u.data.custom
  if (u.data.master) user.master = u.data.master
  c.dante.ha = u.data.ha
  if (u.data.exHa) c.exHa = u.data.exHa
  m.current = u.current
  m.recallUndo = null
  return true
}

// ---------------------------------------------------------------------------
// Scene list operations (RM p90-92)
// ---------------------------------------------------------------------------

const keepUndo = (m: SceneMemory) => (m.listUndo = deepCopy(m.scenes))

export function canCopy(m: SceneMemory, n: number): boolean {
  return !!m.scenes[n]
}

export function copyScene(m: SceneMemory, n: number): void {
  if (m.scenes[n]) m.buffer = deepCopy({ ...m.scenes[n], readOnly: false, protect: false })
}

export function pasteScenes(m: SceneMemory, numbers: number[]): boolean {
  if (!m.buffer) return false
  const ok = numbers.filter((n) => canStore(m, n))
  if (!ok.length) return false
  keepUndo(m)
  for (const n of ok) m.scenes[n] = deepCopy(m.buffer)
  return true
}

/** CLEAR: not read-only or protected scenes (RM p92 NOTE). */
export function clearScenes(m: SceneMemory, numbers: number[]): boolean {
  const ok = numbers.filter((n) => m.scenes[n] && canStore(m, n))
  if (!ok.length) return false
  keepUndo(m)
  for (const n of ok) delete m.scenes[n]
  return true
}

/** CUT: delete and copy; the following scenes move down by one (RM p92). */
export function cutScene(m: SceneMemory, n: number): boolean {
  if (!m.scenes[n] || !canStore(m, n)) return false
  keepUndo(m)
  copyScene(m, n)
  const next: Record<number, Scene> = {}
  for (const [k, s] of Object.entries(m.scenes)) {
    const i = Number(k)
    if (i < n) next[i] = s
    else if (i > n) next[i - 1] = s
  }
  m.scenes = next
  return true
}

/** Highest stored scene number. */
const lastStored = (m: SceneMemory) => Math.max(0, ...Object.keys(m.scenes).map(Number))

/**
 * INSERT: the buffer at n, `count` times; the following scenes move up (RM p92). Not available
 * when scenes would pass 300, nor in front of an R scene (its group starts at 001, RM p88).
 * TODO(verify): protected scenes at or after n move too.
 */
export function canInsert(m: SceneMemory, n: number, count = 1): boolean {
  return !!m.buffer && n > 0 && !m.scenes[n]?.readOnly && lastStored(m) + count <= SCENE_MAX && n + count - 1 <= SCENE_MAX
}

export function insertScenes(m: SceneMemory, n: number, count = 1): boolean {
  if (!canInsert(m, n, count)) return false
  keepUndo(m)
  const next: Record<number, Scene> = {}
  for (const [k, s] of Object.entries(m.scenes)) {
    const i = Number(k)
    next[i < n ? i : i + count] = s
  }
  for (let k = 0; k < count; k++) next[n + k] = deepCopy(m.buffer!)
  m.scenes = next
  return true
}

export function listUndo(m: SceneMemory): void {
  if (!m.listUndo) return
  m.scenes = m.listUndo
  m.listUndo = null
}

/**
 * Protect symbol of the selected scene (RM p88 5): each press goes on: none, Protect, R, none.
 * R only on consecutive scenes from 001, so R is skipped while the scene before is not R, and an
 * R scene followed by an R scene keeps it (the group has no gap). 000 stays R.
 * TODO(verify): the order of the presses.
 */
export function toggleProtect(m: SceneMemory, n: number): void {
  const s = m.scenes[n]
  if (!s || n === 0) return
  if (s.readOnly) {
    if (!m.scenes[n + 1]?.readOnly) s.readOnly = false
    return
  }
  s.readOnly = s.protect && !!m.scenes[n - 1]?.readOnly
  s.protect = !s.protect
}

/** LOAD: the console's R scenes are not overwritten by the file's (RM p88). */
export function keepReadOnly(mine: SceneMemory, loaded: SceneMemory): SceneMemory {
  const own = Object.entries(mine.scenes).filter(([n, s]) => Number(n) > 0 && s.readOnly)
  return own.length ? { ...loaded, scenes: { ...loaded.scenes, ...Object.fromEntries(own) } } : loaded
}

export type SceneSort = { key: 'NO' | 'TITLE' | 'COMMENT' | 'TIME'; desc: boolean }

/**
 * Rows of the list in sort order: every number 000-300 by number, or the stored scenes by title,
 * comment or time stamp (RM p88 2, p90 1). TODO(verify): empty numbers in the other orders.
 */
export function sceneRows(m: SceneMemory, sort: SceneSort): number[] {
  if (sort.key === 'NO') {
    const all = Array.from({ length: SCENE_MAX + 1 }, (_, i) => i)
    return sort.desc ? all.reverse() : all
  }
  const nums = Object.keys(m.scenes).map(Number)
  const val = (n: number) => {
    const s = m.scenes[n]
    if (sort.key === 'TITLE') return s.title
    if (sort.key === 'COMMENT') return s.comment
    const t = /^(\d\d)\/(\d\d)\/(\d{4}) (.+)$/.exec(s.time)
    return t ? `${t[3]}${t[1]}${t[2]} ${t[4]}` : ''
  }
  nums.sort((a, b) => val(a).localeCompare(val(b), 'en', { numeric: true }) || a - b)
  return sort.desc ? nums.reverse() : nums
}

/** DCA names for the fade targets ("DCA1"…"DCA16"). */
export const FADE_DCAS = Array.from({ length: DCA_COUNT }, (_, i) => `DCA${i + 1}`)

/** SCENE LIST rows as shown: LIST ORDER REVERSE turns the NO. order around (RM p196). */
export function sceneListRows(m: SceneMemory, sort: SceneSort, reverse: boolean): number[] {
  return sceneRows(m, sort.key === 'NO' && reverse ? { key: 'NO', desc: !sort.desc } : sort)
}

/**
 * SCENE UP/DOWN = LIST UP/DOWN (RM p196): [INC]/[DEC] in the SCENE windows move the selection one
 * row up/down the list as shown. TODO(verify): that [INC] (▲) is the row above
 */
export function listStep(rows: number[], from: number, dir: 1 | -1): number {
  const at = rows.indexOf(from)
  if (at < 0) return rows[0] ?? from
  return rows[Math.min(rows.length - 1, Math.max(0, at - dir))]
}

/** Next stored scene after/before the current one (INC/DEC RECALL, RM p89 NOTE). */
export function nearestScene(m: SceneMemory, from: number, dir: 1 | -1): number | null {
  for (let n = from + dir; n >= 0 && n <= SCENE_MAX; n += dir) if (m.scenes[n]) return n
  return null
}

// ---------------------------------------------------------------------------
// Focus, fade, GPI OUT and playback link settings (RM p94-100)
// ---------------------------------------------------------------------------

/** Settings edited by a SET button: a stored scene's, or the CURRENT SETTING (RM p91 7). */
export type SceneSlot = number | 'current'

export function extrasOf(m: SceneMemory, slot: SceneSlot): SceneExtras | undefined {
  return slot === 'current' ? m.currentSetting : m.scenes[slot]
}

/**
 * FOCUS field indicators (RM p95 screenshot): RACK, HA, IN PATCH, OUT PATCH, IN, OUT, WITH SEND,
 * DCA and OTHER PARAMs light when everything they stand for is recalled. TODO(verify) the rules
 */
export function focusIndicators(f: RecallSafeState): Record<string, boolean> {
  const full = (u: string) => f.channels[u].safe && f.channels[u].all
  const inputs = SAFE_UNITS.filter((u) => isInput(u.startsWith('STIN') ? `${u}L` : u))
  const outputs = SAFE_UNITS.filter((u) => !inputs.includes(u))
  return {
    RACK: [...f.geq, ...f.effect, ...f.premium].every(Boolean),
    HA: f.global.HA,
    'IN PATCH': f.global['INPUT PATCH'],
    'OUT PATCH': f.global['OUTPUT PATCH'],
    IN: inputs.every(full),
    OUT: outputs.every(full),
    'WITH SEND': SAFE_UNITS.some((u) => f.channels[u].withSend),
    DCA: f.dcas.every((d) => d.all),
    'OTHER PARAMs': f.global['INPUT NAME'] && f.global['OUTPUT NAME'] && f.global['MUTE NAME'] && f.global['CH LINK'] && f.global['CUSTOM BANK'] && f.faderBank.every(Boolean),
  }
}

/** FADE TIME 0.0-60.0 s (RM p97 2). TODO(verify) step 0.1 s */
export const FADE_TIME_MAX = 60

export function turnFadeTime(t: number, detents: number, fine: boolean): number {
  return Math.round(Math.max(0, Math.min(FADE_TIME_MAX, t + detents * (fine ? 0.1 : 0.5))) * 10) / 10
}

/** GPI OUT button: ---- → TRIGGER → TALLY (RM p98 1). */
export function nextGpi(g: GpiOut): GpiOut {
  return g === '----' ? 'TRIGGER' : g === 'TRIGGER' ? 'TALLY' : '----'
}

/** OFFSET 0.0-99.0 s in 0.5 s steps (RM p100 7). */
export function turnOffset(t: number, detents: number): number {
  return Math.max(0, Math.min(99, t + detents * 0.5))
}

/**
 * Fader moves of a recall with FADE on (RM p96): the selected channels and DCA groups travel from
 * their faders before the recall to the recalled ones over the fade time. Ids: channel ids and
 * "DCA1"…; values: fader steps [from, to]. Faders that did not change are left out.
 */
export function fadeMoves(before: ConsoleState, after: ConsoleState, fade: SceneFade, channelsOf: (unit: string) => string[]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {}
  if (!fade.on || fade.time <= 0) return out
  for (const t of fade.targets) {
    const d = /^DCA(\d+)$/.exec(t)
    if (d) {
      const i = Number(d[1]) - 1
      if (before.dcas[i].fader !== after.dcas[i].fader) out[t] = [before.dcas[i].fader, after.dcas[i].fader]
      continue
    }
    for (const id of channelsOf(t)) if (before.channels[id].fader !== after.channels[id].fader) out[id] = [before.channels[id].fader, after.channels[id].fader]
  }
  return out
}
