import { describe, expect, it } from 'vitest'
import { project } from './project'

describe('stage projection', () => {
  it('plan maps metres linearly, the same scale everywhere', () => {
    const a = project('plan', { x: 0, y: 0 })
    const b = project('plan', { x: 2, y: -3 })
    expect(b.x - a.x).toBeCloseTo(2 * a.s)
    expect(b.y - a.y).toBeCloseTo(-3 * a.s)
    expect(b.s).toBe(a.s)
  })

  it('room makes far things smaller and higher on the screen', () => {
    const near = project('room', { x: 1, y: 0 })
    const far = project('room', { x: 1, y: -8 })
    expect(far.s).toBeLessThan(near.s)
    expect(far.y).toBeLessThan(near.y)
    expect(Math.abs(far.x)).toBeLessThan(Math.abs(near.x))
  })

  it('plan shortens the house: FOH sits just below the stage', () => {
    const front = project('plan', { x: 0, y: 0 })
    const foh = project('plan', { x: 0, y: 18 })
    expect((foh.y - front.y) / front.s).toBeLessThan(7)
    expect(foh.y).toBeGreaterThan(project('plan', { x: 0, y: 3 }).y)
  })

  it('room: something up in the air (a flown array) sits higher than its floor point', () => {
    expect(project('room', { x: 0, y: -1 }, 6).y).toBeLessThan(project('room', { x: 0, y: -1 }).y)
  })
})
