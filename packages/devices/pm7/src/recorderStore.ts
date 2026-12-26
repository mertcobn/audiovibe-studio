// The USB recorder's stick between visits: its title list and its songs in this browser (IndexedDB). recorder.ts decides
// what is on it. Without IndexedDB (tests, some private windows) the stick lasts as long as the page.

import type { Pcm } from './audio/tape'
import type { UsbItem, UsbState } from './recorder'

export interface StickList { items: UsbItem[]; saved: UsbState['saved'] }
const LIST = 'list'

let opening: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('audiovibe-pm7-usb', 1)
    req.onupgradeneeded = () => { req.result.createObjectStore('list'); req.result.createObjectStore('songs') }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((err: unknown) => { opening = null; throw err })
  return opening
}
async function run<T>(store: 'list' | 'songs', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  if (typeof indexedDB === 'undefined') return undefined
  try {
    const d = await db()
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = d.transaction(store, mode)
      const req = fn(tx.objectStore(store))
      tx.oncomplete = () => resolve(req ? req.result : undefined)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } catch (err) {
    // a full or closed store: the song still plays until the page is left
    console.warn('PM7 recorder: this browser does not keep the songs', err)
    return undefined
  }
}

export const readList = () => run<StickList>('list', 'readonly', (s) => s.get(LIST))
export const writeList = (x: StickList) => run('list', 'readwrite', (s) => { s.put(x, LIST) })
/** The file of a song; those of the first version are samples at the engine's rate. */
export const readSong = (id: number) => run<ArrayBuffer | Pcm>('songs', 'readonly', (s) => s.get(id))
export const writeSong = (id: number, file: ArrayBuffer) => run('songs', 'readwrite', (s) => { s.put(file, id) })
export const dropSongs = (ids: number[]) => run('songs', 'readwrite', (s) => { for (const id of ids) s.delete(id) })
