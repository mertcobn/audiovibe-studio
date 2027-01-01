// The USB sticks of the mixers (X32, DM7, PM7 recorders): a list and its files in this browser (IndexedDB).
// Every mixer of every project has its own stick; its key starts with the project's id ('<project>/<mixer>'),
// so what is recorded in one project is never seen in another (Mert, 1 Ocak 2027: "projeye bağlı kalması lazım").
// Without IndexedDB, or with a full one, what could not be written lasts as long as the page.

const DB = 'audiovibe-usb'
/** The sticks before 1 January 2027: one for the whole browser. They are not shown; clearSticks deletes them. */
const OLD_DBS = ['audiovibe-x32-usb', 'audiovibe-dm7-usb', 'audiovibe-pm7-usb']
type Store = 'lists' | 'files'

/** What this browser did not keep. */
const memory = { lists: new Map<string, unknown>(), files: new Map<string, unknown>() }

let opening: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore('lists'); req.result.createObjectStore('files') }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((err: unknown) => { opening = null; throw err })
  return opening
}
/** False when this browser keeps nothing. */
async function run(stores: Store[], mode: IDBTransactionMode, fn: (tx: IDBTransaction) => void): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false
  try {
    const d = await db()
    await new Promise<void>((resolve, reject) => {
      const tx = d.transaction(stores, mode)
      fn(tx)
      tx.oncomplete = () => resolve()
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
    return true
  } catch (err) {
    console.warn('USB stick: this browser does not keep the files', err)
    return false
  }
}
async function read<T>(store: Store, key: string): Promise<T | undefined> {
  if (memory[store].has(key)) return memory[store].get(key) as T
  let req: IDBRequest | undefined
  await run([store], 'readonly', (tx) => { req = tx.objectStore(store).get(key) })
  return req?.readyState === 'done' && !req.error ? (req.result as T | undefined) : undefined
}
async function write(store: Store, key: string, x: unknown): Promise<void> {
  // the newest stays readable while it is being written
  memory[store].set(key, x)
  if (await run([store], 'readwrite', (tx) => { tx.objectStore(store).put(x, key) }) && memory[store].get(key) === x) memory[store].delete(key)
}

const fileKey = (stick: string, id: string | number) => `${stick}:${id}`

export const readList = <T>(stick: string) => read<T>('lists', stick)
export const writeList = (stick: string, list: unknown) => write('lists', stick, list)
export const readFile = <T>(stick: string, id: string | number) => read<T>('files', fileKey(stick, id))
export const writeFile = (stick: string, id: string | number, file: unknown) => write('files', fileKey(stick, id), file)
export async function dropFiles(stick: string, ids: (string | number)[]): Promise<void> {
  const keys = ids.map((id) => fileKey(stick, id))
  for (const k of keys) memory.files.delete(k)
  await run(['files'], 'readwrite', (tx) => { for (const k of keys) tx.objectStore('files').delete(k) })
}

/** Every stick of a project goes, but those in `keep`. */
export async function dropSticks(project: string, keep: string[] = []): Promise<void> {
  const gone = (key: string) => key.startsWith(`${project}/`) && !keep.some((k) => key === k || key.startsWith(`${k}:`))
  for (const m of Object.values(memory)) for (const k of [...m.keys()]) if (gone(k)) m.delete(k)
  await run(['lists', 'files'], 'readwrite', (tx) => {
    for (const name of ['lists', 'files'] as const) {
      const s = tx.objectStore(name)
      const req = s.getAllKeys()
      req.onsuccess = () => { for (const k of req.result) if (gone(String(k))) s.delete(k) }
    }
  })
}

/** Every stick in this browser (account deletion). */
export async function clearSticks(): Promise<void> {
  for (const m of Object.values(memory)) m.clear()
  await run(['lists', 'files'], 'readwrite', (tx) => { tx.objectStore('lists').clear(); tx.objectStore('files').clear() })
  if (typeof indexedDB !== 'undefined') for (const name of OLD_DBS) indexedDB.deleteDatabase(name)
}
