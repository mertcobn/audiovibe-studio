import { isChunkLoadError, reloadOnce } from './chunkReload'
import { memoryStorage } from './data/repo'

it('recognises chunk load errors from each browser', () => {
  expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/Cl5Tab-b_ktSTrP.js'))).toBe(true)
  expect(isChunkLoadError(new TypeError('error loading dynamically imported module: https://x/a.js'))).toBe(true)
  expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
  expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true)
  expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
  expect(isChunkLoadError(null)).toBe(false)
})

it('reloads once, then not again within 30 seconds, then again later', () => {
  const storage = memoryStorage()
  const reload = vi.fn()
  expect(reloadOnce({ storage, reload, now: 1_000 })).toBe(true)
  expect(reload).toHaveBeenCalledTimes(1)
  expect(reloadOnce({ storage, reload, now: 20_000 })).toBe(false)
  expect(reload).toHaveBeenCalledTimes(1)
  expect(reloadOnce({ storage, reload, now: 40_000 })).toBe(true)
  expect(reload).toHaveBeenCalledTimes(2)
})

it('without storage it does not reload (no loop possible)', () => {
  const reload = vi.fn()
  const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } } as unknown as Storage
  expect(reloadOnce({ storage: broken, reload, now: 1 })).toBe(false)
  expect(reload).not.toHaveBeenCalled()
})
