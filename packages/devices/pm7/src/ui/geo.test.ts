import { describe, expect, it } from 'vitest'
import { BAYS, faderY, HALF, levelPos, MASTERS, U, X } from './geo'

describe('the front photo’s view', () => {
  it('puts the lane lines where the photo has them (±2 px)', () => {
    // [strip, y, x of the lane's right line on the photo]
    const lines: [number, number, number][] = [
      [BAYS[0][0], 720, 256], [BAYS[0][0], 1200, 232], [BAYS[0][0], 1500, 215],
      [BAYS[1][0], 720, 1211], [BAYS[1][5], 1500, 1428],
      [BAYS[2][4], 1200, 2720], [BAYS[2][4], 1500, 2730], [MASTERS[0], 1500, 3398],
    ]
    for (const [u, y, x] of lines) expect(Math.abs(X(u + HALF, y) - x)).toBeLessThan(2)
  })
  it('goes there and back', () => {
    for (const y of [150, 400, 760, 1000, 1500]) expect(U(X(300, y), y)).toBeCloseTo(300)
  })
  it('follows the printed fader scale', () => {
    expect(faderY(0)).toBe(1294)
    expect(faderY(-138)).toBe(1444)
    expect(levelPos(10)).toBe(1)
    expect(levelPos(-138)).toBe(0)
  })
})
