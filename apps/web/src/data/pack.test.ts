import { packJson, unpackJson, isPacked, MAX_UNPACKED } from './pack'

it('packs JSON into a short gzip text and reads it back the same', async () => {
  // A console-like state: much repetition, like a CL5 save (~800 KB raw).
  const big = { channels: Array.from({ length: 72 }, (_, i) => ({ name: `ch ${i + 1}`, eq: Array(8).fill({ g: 0, f: 1000, q: 0.7 }), on: true })) }
  const raw = JSON.stringify(big).length
  const packed = await packJson(big)
  expect(isPacked(packed)).toBe(true)
  expect(packed.length).toBeLessThan(raw / 10)
  expect(await unpackJson(packed)).toEqual(big)
})

it('keeps non-ASCII text (Turkish names)', async () => {
  const v = { name: 'Gitar şğüİç ★' }
  expect(await unpackJson(await packJson(v))).toEqual(v)
})

it('unreadable packed text gives undefined, not an error', async () => {
  expect(await unpackJson('gz1:@@not-base64@@')).toBeUndefined()
  expect(await unpackJson('gz1:aGVsbG8=')).toBeUndefined()
  expect(isPacked({})).toBe(false)
  expect(isPacked('hello')).toBe(false)
})

test('sıkıştırma bombası: sınırı aşan kayıt açılmaz', async () => {
  const big = await packJson('a'.repeat(MAX_UNPACKED + 10))
  expect(await unpackJson(big)).toBeUndefined()
  expect(await unpackJson(await packJson({ x: 'a'.repeat(1000) }))).toEqual({ x: 'a'.repeat(1000) })
})
