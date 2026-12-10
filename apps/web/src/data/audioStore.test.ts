import 'fake-indexeddb/auto'
import { clearTracks, deleteTracks, hasTracks, loadTrack, saveTrack } from './audioStore'

it('keeps a channel\'s sound in this browser until it is deleted', async () => {
  const blocks = [new Int16Array([1, 2, 3]).buffer, null]
  await saveTrack('a', { blocks, length: 3 })
  await saveTrack('b', { blocks: [null], length: 1 })
  const back = await loadTrack('a')
  expect(back?.length).toBe(3)
  expect(Array.from(new Int16Array(back!.blocks[0]!))).toEqual([1, 2, 3])
  expect(back?.blocks[1]).toBeNull()
  expect(await hasTracks(['a', 'b', 'c'])).toEqual(new Set(['a', 'b']))
  await deleteTracks(['a'])
  expect(await loadTrack('a')).toBeNull()
  expect(await hasTracks(['a', 'b'])).toEqual(new Set(['b']))
})

it('clearTracks empties this browser of every uploaded sound', async () => {
  await saveTrack('c1', { blocks: [], length: 1 } as unknown as Parameters<typeof saveTrack>[1])
  await saveTrack('c2', { blocks: [], length: 1 } as unknown as Parameters<typeof saveTrack>[1])
  await clearTracks()
  expect(await hasTracks(['c1', 'c2'])).toEqual(new Set())
})
