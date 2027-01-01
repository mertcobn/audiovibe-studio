// The console's own settings files (RM SAVE/LOAD screen, INTERNAL).
import type { Draft } from 'immer'
import type { Dm7State } from './state'

/** A console file: everything but the stored files themselves, the user keys (and the screens' state). */
export function fileData(s: Dm7State): string {
  const { files: _files, ui: _ui, users: _users, ...rest } = s
  return JSON.stringify(rest)
}

/** Save on INTERNAL: the next free DM7_nnn. */
export function saveInternal(d: Draft<Dm7State>): void {
  const name = (n: number) => `DM7_${String(n).padStart(3, '0')}`
  let n = d.files.length + 1
  while (d.files.some((f) => f.name === name(n))) n++
  d.files.push({ name: name(n), comment: '', stamp: new Date().toISOString().slice(0, 16).replace('T', ' '), data: fileData(d as Dm7State) })
}
