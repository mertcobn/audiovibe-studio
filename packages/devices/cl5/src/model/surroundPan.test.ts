import { describe, expect, it } from 'vitest'
import { createSurroundPan, frText, hardPan, lrText, turnSurround, pressSurroundPanKey } from './surroundPan'

describe('surround pan (RM p44-46)', () => {
  it('position texts', () => {
    expect([lrText(-63), lrText(0), lrText(34)]).toEqual(['L63', 'C', 'R34'])
    expect([frText(63), frText(0), frText(-20)]).toEqual(['F63', 'C', 'R20'])
  })
  it('ranges: L63-R63, R63-F63, DIV 0-100', () => {
    const p = createSurroundPan()
    turnSurround(p, 'lr', -100, false)
    turnSurround(p, 'fr', 100, false)
    turnSurround(p, 'div', 200, false)
    expect([p.lr, p.fr, p.div]).toEqual([-63, 63, 100])
    expect(hardPan(p)).toBe(true)
  })
})

describe('SURROUND PAN keys (RM p202)', () => {
  it('"x ON" toggles a bus assign; PANNING sets a hard pan', () => {
    const p = createSurroundPan()
    pressSurroundPanKey(p, 'Ls ON')
    expect(p.on.Ls).toBe(false)
    pressSurroundPanKey(p, 'PANNING Rs')
    expect([p.lr, p.fr]).toEqual([63, -63])
    pressSurroundPanKey(p, 'PANNING Center')
    expect([p.lr, p.fr]).toEqual([0, 0])
  })
})
