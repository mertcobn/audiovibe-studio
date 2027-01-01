// The "USB flash drive" of SETUP › SAVE/LOAD: the names of the files saved or loaded on this console. The files
// themselves go to the computer. The list is kept with the project's CL5 (device.ts exportState), so another
// project or a new CL5 starts with an empty one (Mert, 1 Ocak 2027). It is not part of a saved file.

import { create } from 'zustand'

export interface DriveFile {
  name: string
  /** ISO date. */
  stamp: string
}
const MAX_FILES = 50

/** Newest first. */
export const useDrive = create<{ files: DriveFile[] }>(() => ({ files: [] }))

export function remember(name: string, stamp: Date, at = 0): void {
  const files = useDrive.getState().files.filter((f) => f.name !== name)
  files.splice(at, 0, { name, stamp: stamp.toISOString() })
  useDrive.setState({ files: files.slice(0, MAX_FILES) })
}

/** The list a project kept; anything broken in it is left out. */
export function loadDrive(raw: unknown): void {
  const ok = (f: unknown): f is DriveFile => {
    const x = f as Partial<DriveFile> | null
    return typeof x?.name === 'string' && x.name !== '' && typeof x.stamp === 'string' && !Number.isNaN(Date.parse(x.stamp))
  }
  useDrive.setState({ files: (Array.isArray(raw) ? raw : []).filter(ok).slice(0, MAX_FILES).map(({ name, stamp }) => ({ name, stamp })) })
}
