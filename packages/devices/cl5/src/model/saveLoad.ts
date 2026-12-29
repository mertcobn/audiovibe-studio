// SAVE/LOAD (CLAUDE.md rule 6, decision 22): the console is saved as a versioned JSON file and
// loaded back. On the console this is the "ALL" file on a USB flash drive (RM p211-216); the site
// downloads and opens a file instead. The file holds the whole console memory: current scene,
// scene list, libraries, USER SETUP, Recall Safe, monitor and setup. The MONITOR LEVEL knob
// (frontPanel.ts) rides along; it is not console memory.

import type { ConsoleState } from './console'
import { createInitialConsole } from './console'
import { createFrontPanel, type FrontPanelState } from './frontPanel'
import { splitPremiumLibrary } from './library'
import { fixNumber } from './fileRanges'

/** audiovibe's mixer file (docs/mikser-dosyasi.md, @audiovibe/device-kit mixerFile.ts): 'audiovibe.<model>'. */
export const SAVE_APP = 'audiovibe.cl5'
/** The name files carried before 29 Dec 2026 (the project's old name): they still open. */
export const LEGACY_SAVE_APP = 'cl5-demo-learning'
export const SAVE_VERSION = 1

/** -Infinity (fader −∞, dimmer) does not survive JSON: it is written as a tagged string. */
const NEG_INF = '__-Infinity__'
const POS_INF = '__Infinity__'

export function serializeConsole(c: ConsoleState, now: Date, frontPanel?: FrontPanelState): string {
  // the UNDO memories of the scene list are not part of a file. TODO(verify)
  const scenes = { ...c.scenes, storeUndo: null, recallUndo: null, listUndo: null }
  return JSON.stringify(
    { app: SAVE_APP, version: SAVE_VERSION, saved: now.toISOString(), console: { ...c, scenes }, ...(frontPanel && { frontPanel }) },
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
 *
 * Security scan, 13 Dec 2026: a number out of its range (-99999, NaN, ∞ where ∞ means nothing)
 * takes the factory value back (`fixNumber`), and an empty (null) item in a list of objects makes
 * the file invalid. Items of a list are checked, not filled: they may differ in shape (effect types).
 */
function mergeDefaults(def: unknown, got: unknown, path = '', fill = true): unknown {
  if (got === undefined || def === undefined || def === null) return got === undefined ? def : got
  const d = kind(def)
  const g = kind(got)
  if (d === 'object') {
    if (g !== 'object') throw new BadFile(path)
    const out: Record<string, unknown> = fill ? { ...(def as Record<string, unknown>) } : {}
    for (const [k, v] of Object.entries(got as Record<string, unknown>)) {
      if (k === '__proto__') continue
      out[k] = mergeDefaults((def as Record<string, unknown>)[k], v, `${path}.${k}`, fill)
    }
    return out
  }
  if (d === 'array') {
    const a = def as unknown[]
    const b = got as unknown[]
    // lists sized by the mounted I/O devices (DEVICE MOUNT, RM p231) change size; every other list has the console's size
    if (g !== 'array' || (a.length > 0 && b.length !== a.length && !/^\.dante\./.test(path))) throw new BadFile(path)
    // an item may be empty where a list holds optional things (REMOTE HA, keys, patch points), never in a list of objects
    const emptyOk = a.length === 0 || a.some((x) => x === null) || !['object', 'array'].includes(kind(a[0]))
    return b.map((x, i) => {
      if (x === null) {
        if (!emptyOk) throw new BadFile(`${path}[${i}]`)
        return x
      }
      return mergeDefaults(a[i] ?? a[0], x, `${path}[${i}]`, false)
    })
  }
  // effect and Premium Rack parameters are numbers or text depending on the type (RATIO: COMP260S 2.5, COMP276S "4")
  if (g !== d && g !== 'null' && !/\.params\.|\.units\[/.test(path)) throw new BadFile(path)
  // a number may not be empty: the factory value comes back
  if (d === 'number' && g !== 'string') return g === 'null' ? def : fixNumber(def as number, got as number, path)
  return got
}

export type LoadResult = { ok: true; console: ConsoleState; frontPanel: FrontPanelState } | { ok: false; error: string }

export function parseConsole(text: string): LoadResult {
  let data: { app?: string; version?: number; console?: unknown; frontPanel?: unknown }
  try {
    data = JSON.parse(text, (_k, v) => (v === NEG_INF ? -Infinity : v === POS_INF ? Infinity : v))
  } catch {
    return { ok: false, error: 'Not a valid file.' }
  }
  if ((data?.app !== SAVE_APP && data?.app !== LEGACY_SAVE_APP) || typeof data.version !== 'number' || !data.console) return { ok: false, error: 'Not a CL5 file.' }
  if (data.version > SAVE_VERSION) return { ok: false, error: 'This file was saved by a newer version.' }
  const raw = data.console as { libraries?: unknown }
  if (raw.libraries && typeof raw.libraries === 'object') raw.libraries = splitPremiumLibrary(raw.libraries as Record<string, unknown>)
  // A file without the knob opens with it at the site's default; what older files say of PHONES and TALKBACK LEVEL is left out.
  try {
    const { monitorLevel } = mergeDefaults(createFrontPanel(), data.frontPanel) as FrontPanelState
    return { ok: true, console: mergeDefaults(createInitialConsole(), data.console) as ConsoleState, frontPanel: { monitorLevel } }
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

/**
 * WITH DANTE SETUP AND I/O DEVICE (RM p212 13): when off, the loaded file leaves the console's
 * DANTE SETUP, I/O device settings and word clock as they are. SECONDARY PORT and CONSOLE ID are
 * never changed by a load, even when it is on (RM p212 NOTE).
 */
export function withDanteSetup(current: ConsoleState, loaded: ConsoleState, withDante: boolean): ConsoleState {
  const keep = current.system.danteSetup
  const danteSetup = withDante ? { ...loaded.system.danteSetup, consoleId: keep.consoleId, secondary: keep.secondary } : keep
  return {
    ...loaded,
    dante: withDante ? loaded.dante : current.dante,
    system: { ...loaded.system, danteSetup, wordClock: withDante ? loaded.system.wordClock : current.system.wordClock },
  }
}
