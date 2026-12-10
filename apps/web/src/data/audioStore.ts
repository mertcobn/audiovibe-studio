// The sounds of "Yüklediğim sesler" stay in this browser (Mert, 9 Aralık 2026: "kullanıcının
// yükledikleri kendi lokalinde"): IndexedDB, one record per channel: Opus packets (roadmap B3, the
// stream worker decodes them while playing) or, from before and where Opus is missing, 16-bit blocks.
import type { PacketTrack, TrackData } from '@audiovibe/engine'

const DB = 'audiovibe-audio'
const STORE = 'tracks'

let opening: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((err: unknown) => {
    opening = null
    throw err
  })
  return opening
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then((d) => new Promise<T | undefined>((resolve, reject) => {
    const tx = d.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req ? req.result : undefined)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  }))
}

export async function saveTrack(id: string, track: TrackData | PacketTrack): Promise<void> {
  await run('readwrite', (s) => s.put(track, id))
}

/** The channel's sound, or null when this browser does not have it. */
export async function loadTrack(id: string): Promise<TrackData | PacketTrack | null> {
  const t = await run<TrackData | PacketTrack>('readonly', (s) => s.get(id))
  if (!t) return null
  if ('codec' in t) return typeof t.bytes?.byteLength === 'number' && typeof t.sizes?.length === 'number' && typeof t.frames === 'number' ? t : null
  return Array.isArray(t.blocks) && typeof t.length === 'number' ? t : null
}

/** Which of these channels this browser has. */
export async function hasTracks(ids: string[]): Promise<Set<string>> {
  const keys = (await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) ?? []
  const have = new Set(keys.map(String))
  return new Set(ids.filter((id) => have.has(id)))
}

export async function deleteTracks(ids: string[]): Promise<void> {
  if (!ids.length || typeof indexedDB === 'undefined') return
  await run('readwrite', (s) => {
    for (const id of ids) s.delete(id)
  })
}

/** Every uploaded sound in this browser (account deletion). */
export async function clearTracks(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  await run('readwrite', (s) => s.clear())
}
