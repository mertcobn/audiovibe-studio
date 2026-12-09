import { describe, expect, it, vi } from 'vitest'
import { fetchCached, pruneSoundCaches, soundCacheName } from './soundCache'

/** An in-memory stand-in for the browser's Cache Storage (window.caches). */
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>()
  const open = async (name: string) => {
    let s = stores.get(name)
    if (!s) stores.set(name, (s = new Map()))
    const store = s
    return {
      match: async (url: string) => store.get(url)?.clone(),
      put: async (url: string, r: Response) => {
        store.set(url, r)
      },
    }
  }
  return {
    stores,
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  }
}

const bytes = (...b: number[]) => new Uint8Array(b).buffer
const net = (body: ArrayBuffer, status = 200) => vi.fn(async () => new Response(body, { status }))

describe('site sounds cache', () => {
  it('downloads a file only the first time', async () => {
    const caches = fakeCaches()
    const fetcher = net(bytes(1, 2, 3))
    const first = await fetchCached('/cl5/audio/ch01.m4a', 'sounds-v1', { caches, fetcher })
    const second = await fetchCached('/cl5/audio/ch01.m4a', 'sounds-v1', { caches, fetcher })
    expect([...new Uint8Array(first)]).toEqual([1, 2, 3])
    expect([...new Uint8Array(second)]).toEqual([1, 2, 3])
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('does not keep a failed download and reports it', async () => {
    const caches = fakeCaches()
    const fetcher = net(bytes(), 404)
    await expect(fetchCached('/x.m4a', 'sounds-v1', { caches, fetcher })).rejects.toThrow()
    expect(caches.stores.get('sounds-v1')?.size ?? 0).toBe(0)
  })

  it('still plays without a cache (private window, old browser)', async () => {
    const fetcher = net(bytes(7))
    const out = await fetchCached('/x.m4a', 'sounds-v1', { caches: undefined, fetcher })
    expect([...new Uint8Array(out)]).toEqual([7])
  })

  it('falls back to the network when the cache refuses (full disk)', async () => {
    const caches = {
      open: async () => {
        throw new Error('QuotaExceededError')
      },
      keys: async () => [],
      delete: async () => false,
    }
    const fetcher = net(bytes(9))
    const out = await fetchCached('/x.m4a', 'sounds-v1', { caches, fetcher })
    expect([...new Uint8Array(out)]).toEqual([9])
  })

  it('names the cache after the source list version and drops older ones', async () => {
    const caches = fakeCaches()
    await caches.open(soundCacheName(1))
    await caches.open(soundCacheName(2))
    await caches.open('uploaded-sounds')
    await pruneSoundCaches(soundCacheName(2), caches)
    expect([...caches.stores.keys()].sort()).toEqual([soundCacheName(2), 'uploaded-sounds'].sort())
  })
})
