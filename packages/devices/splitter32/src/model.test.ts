import { deviceModelContract } from '@audiovibe/device-kit/testing'
import { expect, it } from 'vitest'
import { CANVAS, FLANGE, FRONT_JACKS, REAR_JACKS, jackName } from './layout'
import { splitter32Model } from './model'
import { parseSplitter32State } from './state'

const range = (p: string) => Array.from({ length: 32 }, (_, i) => `${p}${i + 1}`)
const ids = [...range('IN'), ...range('A'), ...range('B')]

deviceModelContract(splitter32Model, ids)

it('every catalog jack is drawn once: IN and A on the front, B on the rear', () => {
  expect(FRONT_JACKS.map((j) => j.id).sort()).toEqual([...range('IN'), ...range('A')].sort())
  expect(REAR_JACKS.map((j) => j.id).sort()).toEqual(range('B').sort())
})

it('the connectors fit the panel and do not overlap; the rear is seen from behind (1 on the right)', () => {
  for (const list of [FRONT_JACKS, REAR_JACKS]) {
    for (const j of list) {
      expect(j.x - FLANGE.w > 0 && j.x + FLANGE.w < CANVAS.width && j.y - FLANGE.h > 0 && j.y + FLANGE.h < CANVAS.height, j.id).toBe(true)
      for (const k of list) if (k !== j) expect(Math.abs(j.x - k.x) >= 2 * FLANGE.w || Math.abs(j.y - k.y) >= 2 * FLANGE.h, `${j.id} ${k.id}`).toBe(true)
    }
  }
  const x = (id: string) => [...FRONT_JACKS, ...REAR_JACKS].find((j) => j.id === id)!.x
  expect(x('IN1')).toBeLessThan(x('IN16'))
  expect(x('B1')).toBeGreaterThan(x('B16'))
})

it('names its jacks as printed', () => {
  expect([jackName('IN5'), jackName('A12'), jackName('B32')]).toEqual(['INPUT 5', 'A OUT 12', 'B OUT 32'])
})

it('keeps the GND LIFT switches; broken ones are off', () => {
  const s = parseSplitter32State({ lift: [true, 'x', true] })
  expect(s.lift.slice(0, 4)).toEqual([true, false, true, false])
  expect(s.lift).toHaveLength(32)
})
