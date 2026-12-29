// audiovibe's mixer file (docs/mikser-dosyasi.md): one mixer as a JSON file, shared on its own or
// opened as a new project. Every mixer's file starts with the same fields:
//   app      'audiovibe.<model>' (audiovibe.cl5, audiovibe.dm7, audiovibe.pm7, audiovibe.x32)
//   version  the file's version (1)
//   saved    when it was saved (ISO time)
// then the mixer's settings: `state` for the DM7, PM7 and X32; `console` and `frontPanel` for the
// CL5 (its save file, packages/devices/cl5/src/model/saveLoad.ts, which keeps its own copy of the name).

export const MIXER_FILE_VERSION = 1
/** The CL5's save files from before 29 Dec 2026 (the project's old name); they still open. */
export const LEGACY_CL5_APP = 'cl5-demo-learning'

/** 'audiovibe.dm7' */
export const mixerFileApp = (model: string): string => `audiovibe.${model}`

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The file of a mixer whose settings are one state object (DM7, PM7, X32), as JSON text. */
export function writeMixerFile(model: string, state: unknown, now: Date = new Date()): string {
  return JSON.stringify({ app: mixerFileApp(model), version: MIXER_FILE_VERSION, saved: now.toISOString(), state })
}

/** Which mixer a file (parsed JSON) is for ('cl5', 'dm7' …), or null when it is no mixer file. */
export function mixerFileModel(data: unknown): string | null {
  if (!isObj(data) || typeof data.app !== 'string') return null
  if (data.app === LEGACY_CL5_APP) return 'cl5'
  return /^audiovibe\.([a-z0-9]+)$/.exec(data.app)?.[1] ?? null
}

/**
 * The settings of a state-bodied mixer file (DM7, PM7, X32), or null when the file is not that mixer's,
 * was saved by a newer version of the site or has no settings. The mixer's own parser checks them.
 */
export function readMixerState(data: unknown, model: string): unknown {
  if (!isObj(data) || data.app !== mixerFileApp(model)) return null
  if (typeof data.version !== 'number' || data.version > MIXER_FILE_VERSION || !isObj(data.state)) return null
  return data.state
}

/** A file name from the mixer's label on the project ('FOH DM7.json'); unsafe characters are dropped. */
export function mixerFileName(label: string, fallback: string, ext = '.json'): string {
  return `${label.replace(/[\\/:*?"<>|]+/g, ' ').trim() || fallback}${ext}`
}
