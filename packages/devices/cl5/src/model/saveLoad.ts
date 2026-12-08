// SAVE/LOAD (CLAUDE.md rule 6, decision 22): the console is saved as a versioned JSON file and
// loaded back. On the console this is the "ALL" file on a USB flash drive (RM p211-216); the site
// downloads and opens a file instead. The file holds the whole console memory: current scene,
// scene list, libraries, USER SETUP, Recall Safe, monitor and setup. The virtual stage (cables,
// listen switches, stage.ts) rides along in the same file (Mert, 5 Oct 2026); it is not console memory.

import type { ConsoleState } from './console'
import { createInitialConsole } from './console'
import { createStage, type StageState } from './stage'

export const SAVE_APP = 'cl5-demo-learning'
export const SAVE_VERSION = 1

/** -Infinity (fader −∞, dimmer) does not survive JSON: it is written as a tagged string. */
const NEG_INF = '__-Infinity__'
const POS_INF = '__Infinity__'

export function serializeConsole(c: ConsoleState, now: Date, stage?: StageState): string {
  // the UNDO memories of the scene list are not part of a file. TODO(verify)
  const scenes = { ...c.scenes, storeUndo: null, recallUndo: null, listUndo: null }
  return JSON.stringify(
    { app: SAVE_APP, version: SAVE_VERSION, saved: now.toISOString(), console: { ...c, scenes }, ...(stage && { stage }) },
    (_k, v) => (v === -Infinity ? NEG_INF : v === Infinity ? POS_INF : v),
  )
}

/** A part of the file whose type does not fit the console: the file is damaged. */
class BadFile extends Error {}

const kind = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)

/**
 * Fill what a file lacks from a fresh console, so files from earlier versions of the site still
 * load: objects are merged key by key, arrays and values come from the file. A part whose type
 * does not fit (an object where the console has a value, a list of the wrong size …) makes the
 * whole file invalid: loading it would take the console down. Values may be empty (null) where
 * the console has a value (an empty patch), and lists of devices may change size (DEVICE MOUNT).
 * Break session, 7 Oct 2026: a damaged file used to load and crash the page on the next render.
 */
function mergeDefaults(def: unknown, got: unknown, path = ''): unknown {
  if (got === undefined || def === undefined || def === null) return got === undefined ? def : got
  const d = kind(def)
  const g = kind(got)
  if (d === 'object') {
    if (g !== 'object') throw new BadFile(path)
    const out: Record<string, unknown> = { ...(def as Record<string, unknown>) }
    for (const [k, v] of Object.entries(got as Record<string, unknown>)) out[k] = mergeDefaults((def as Record<string, unknown>)[k], v, `${path}.${k}`)
    return out
  }
  if (d === 'array') {
    const a = def as unknown[]
    const b = got as unknown[]
    // lists sized by the mounted I/O devices (DEVICE MOUNT, RM p231) change size; every other list has the console's size
    if (g !== 'array' || (a.length > 0 && b.length !== a.length && !/^\.dante\./.test(path))) throw new BadFile(path)
    // items keep their type; an item may be empty where a list holds optional things (REMOTE HA, keys)
    b.forEach((x, i) => x !== null && mergeDefaults(a[i] ?? a[0], x, `${path}[${i}]`))
    return got
  }
  // effect and Premium Rack parameters are numbers or text depending on the type (RATIO: COMP260S 2.5, COMP276S "4")
  if (g !== d && g !== 'null' && !/\.params\.|\.units\[/.test(path)) throw new BadFile(path)
  return got
}

export type LoadResult = { ok: true; console: ConsoleState; stage: StageState } | { ok: false; error: string }

export function parseConsole(text: string): LoadResult {
  let data: { app?: string; version?: number; console?: unknown; stage?: unknown }
  try {
    data = JSON.parse(text, (_k, v) => (v === NEG_INF ? -Infinity : v === POS_INF ? Infinity : v))
  } catch {
    return { ok: false, error: 'Not a valid file.' }
  }
  if (data?.app !== SAVE_APP || typeof data.version !== 'number' || !data.console) return { ok: false, error: 'Not a CL5 Demo Learning file.' }
  if (data.version > SAVE_VERSION) return { ok: false, error: 'This file was saved by a newer version.' }
  // A file saved before the stage existed opens with an empty stage.
  try {
    return { ok: true, console: mergeDefaults(createInitialConsole(), data.console) as ConsoleState, stage: mergeDefaults(createStage(), data.stage) as StageState }
  } catch (e) {
    if (e instanceof BadFile) return { ok: false, error: 'Not a valid file.' }
    throw e
  }
}

/** File name: CL5_yyyymmdd_hhmm.json. */
export function saveFileName(now: Date): string {
  const p = (x: number) => String(x).padStart(2, '0')
  return `CL5_${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}.json`
}
