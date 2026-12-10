// @ts-expect-error: node's types are not part of this browser package (the test runs in node)
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readMp4 } from './mp4'
import { packetAt } from './packets'

const file = (n: string) => {
  const b = readFileSync(new URL(`../../../../apps/web/public/cl5/audio/${n}`, import.meta.url))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}

it('reads the packet table of a site track (ffprobe: 9666 packets, 9896878 frames at 44.1 kHz, 1024 priming)', () => {
  const t = readMp4(file('ch01.m4a'))
  expect(t.codec).toBe('mp4a.40.2')
  expect(t.rate).toBe(44100)
  expect(t.sizes.length).toBe(9666)
  expect(t.starts[0]).toBe(-1024)
  expect(t.starts[1]).toBe(0)
  expect(t.frames).toBeGreaterThanOrEqual(9896800)
  expect(t.frames).toBeLessThanOrEqual(9896878 + 1)
  // AudioSpecificConfig: AAC LC (2), 44.1 kHz (index 4), mono → 0x12 0x08
  expect([...new Uint8Array(t.description!)].slice(0, 2)).toEqual([0x12, 0x08])
  // packets are inside the file and one after another
  const last = t.sizes.length - 1
  expect(t.offsets[last] + t.sizes[last]).toBeLessThanOrEqual(t.bytes.byteLength)
  expect(t.offsets[1]).toBe(t.offsets[0] + t.sizes[0])
})

it('finds the packet of a frame', () => {
  const t = readMp4(file('ch01.m4a'))
  expect(packetAt(t, -5000)).toBe(0)
  expect(packetAt(t, 0)).toBe(1)
  expect(packetAt(t, 1023)).toBe(1)
  expect(packetAt(t, 1024)).toBe(2)
  expect(packetAt(t, 1e12)).toBe(t.sizes.length - 1)
})

it('every site track reads', () => {
  for (let k = 1; k <= 26; k++) expect(readMp4(file(`ch${String(k).padStart(2, '0')}.m4a`)).frames).toBeGreaterThan(44100 * 60)
})

it('a file that is not an m4a is refused', () => {
  expect(() => readMp4(new Uint8Array(64).buffer)).toThrow()
})
