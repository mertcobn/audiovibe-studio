// The site's source tracks (40 MB) are kept in the browser's Cache Storage after the first
// download, so later visits load them from disk. The cache is named after the `version` of
// channels.json: raising it makes every browser download the tracks again and drop the old copy.
// Without Cache Storage (private window, an http page, a full disk) the tracks come from the network.

const PREFIX = 'audiovibe-site-sounds-v'

export const soundCacheName = (version: number): string => `${PREFIX}${version}`

/** The parts of the browser's CacheStorage used here. */
export interface SoundCacheStorage {
  open(name: string): Promise<{
    match(url: string): Promise<Response | undefined>
    put(url: string, response: Response): Promise<void>
  }>
  keys(): Promise<string[]>
  delete(name: string): Promise<boolean>
}

interface Options {
  caches?: SoundCacheStorage
  fetcher?: (url: string) => Promise<Response>
}

const browserCaches = (): SoundCacheStorage | undefined =>
  typeof caches === 'undefined' ? undefined : (caches as unknown as SoundCacheStorage)

/** The file's bytes: from the cache if it is there, otherwise downloaded and kept. */
export async function fetchCached(url: string, cacheName: string, opts: Options = {}): Promise<ArrayBuffer> {
  const store = 'caches' in opts ? opts.caches : browserCaches()
  const fetcher = opts.fetcher ?? ((u: string) => fetch(u))
  const cache = store ? await store.open(cacheName).catch(() => null) : null
  const hit = await cache?.match(url).catch(() => undefined)
  if (hit) return hit.arrayBuffer()
  const response = await fetcher(url)
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  if (cache) await cache.put(url, response.clone()).catch(() => {})
  return response.arrayBuffer()
}

/** Delete the site-sound caches of other versions; other caches (the user's own sounds) are left alone. */
export async function pruneSoundCaches(keep: string, store: SoundCacheStorage | undefined = browserCaches()): Promise<void> {
  if (!store) return
  try {
    const names = await store.keys()
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== keep).map((n) => store.delete(n)))
  } catch {
    // A cache that cannot be listed is left as it is.
  }
}
