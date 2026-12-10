import 'fake-indexeddb/auto'
import type { PacketTrack, TrackData } from '@audiovibe/engine'
import { clearTracks, deleteTracks, hasTracks, loadTrack, saveTrack } from './audioStore'

it('keeps a channel\'s sound in this browser until it is deleted', async () => {
  const blocks = [new Int16Array([1, 2, 3]).buffer, null]
  await saveTrack('a', { blocks, length: 3 })
  await saveTrack('b', { blocks: [null], length: 1 })
  const back = (await loadTrack('a')) as TrackData | null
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

it('keeps an Opus-compressed channel (packets) as it is', async () => {
  const track: PacketTrack = {
    codec: 'opus', rate: 48000, description: new Uint8Array([1, 2]).buffer, bytes: new Uint8Array([9, 9, 9]).buffer,
    offsets: Uint32Array.from([0, 1]), sizes: Uint32Array.from([1, 2]), starts: Float64Array.from([0, 960]), packetFrames: 960, frames: 1920, preroll: 4,
  }
  await saveTrack('p', track)
  const back = (await loadTrack('p')) as PacketTrack
  expect(back.codec).toBe('opus')
  expect(Array.from(back.sizes)).toEqual([1, 2])
  expect(back.frames).toBe(1920)
})
