// The site's DAW source ("audiovibe Send", apps/web daw/) as the DM7's LIVE REC / DAW REMOTE screens
// show it: the panel writes it here, the screens read it.
import { useSyncExternalStore } from 'react'

export interface Dm7Daw {
  status: 'off' | 'searching' | 'connected' | 'denied' | 'needBridge'
  /** DAW track names by wire channel (1 = index 0). */
  tracks: string[]
}

let daw: Dm7Daw = { status: 'off', tracks: [] }
const subs = new Set<() => void>()

export function setDm7Daw(next: Dm7Daw): void {
  if (next.status === daw.status && next.tracks.join('\n') === daw.tracks.join('\n')) return
  daw = next
  subs.forEach((f) => f())
}

export const dm7Daw = {
  get: () => daw,
  subscribe(f: () => void) {
    subs.add(f)
    return () => { subs.delete(f) }
  },
}

export const useDm7Daw = (): Dm7Daw => useSyncExternalStore(dm7Daw.subscribe, dm7Daw.get)
