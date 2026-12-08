import { describe, expect, it } from 'vitest'
import { CATALOG } from '../../../../apps/web/src/domain/catalog'
import { CANVAS, FRONT_JACKS, jackName } from './layout'

const rio = CATALOG.find((t) => t.type === 'rio3224d')!

describe('Rio3224-D front panel layout', () => {
  it('has a place for every jack id of the catalog, and nothing else', () => {
    const ids = FRONT_JACKS.flatMap((j) => j.ids).sort()
    expect(ids).toEqual(rio.jacks.map((j) => j.id).sort())
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has 32 inputs, 16 outputs and 4 AES/EBU connectors (2 channels each)', () => {
    expect(FRONT_JACKS.filter((j) => j.kind === 'in')).toHaveLength(32)
    expect(FRONT_JACKS.filter((j) => j.kind === 'out')).toHaveLength(16)
    const aes = FRONT_JACKS.filter((j) => j.kind === 'aes')
    expect(aes.map((j) => j.ids)).toEqual([['OUT17', 'OUT18'], ['OUT19', 'OUT20'], ['OUT21', 'OUT22'], ['OUT23', 'OUT24']])
  })

  it('keeps every connector inside the canvas, none overlapping another', () => {
    for (const j of FRONT_JACKS) {
      expect(j.x - j.r).toBeGreaterThan(0)
      expect(j.y - j.r).toBeGreaterThan(0)
      expect(j.x + j.r).toBeLessThan(CANVAS.width)
      expect(j.y + j.r).toBeLessThan(CANVAS.height)
    }
    for (let a = 0; a < FRONT_JACKS.length; a++)
      for (let b = a + 1; b < FRONT_JACKS.length; b++) {
        const p = FRONT_JACKS[a], q = FRONT_JACKS[b]
        expect(Math.hypot(p.x - q.x, p.y - q.y), `${p.ids} / ${q.ids}`).toBeGreaterThan(p.r + q.r)
      }
  })

  it('keeps the real proportions of a 5U 19-inch unit (480 × 220 mm)', () => {
    expect(CANVAS.width).toBe(2400)
    expect(CANVAS.panelHeight / CANVAS.width).toBeCloseTo(220 / 480, 3)
  })

  it('names jacks the way the panel prints them', () => {
    expect(jackName('IN5')).toBe('INPUT 5')
    expect(jackName('OUT12')).toBe('OUTPUT 12')
    expect(jackName('OUT17')).toBe('AES/EBU 17-18')
    expect(jackName('OUT24')).toBe('AES/EBU 23-24')
  })
})
