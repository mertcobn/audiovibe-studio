import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PM7_CANVAS } from '../layout'
import { FrontEdge } from './FrontEdge'

afterEach(cleanup)
const edge = (light = 0) => render(<svg><FrontEdge phones={[0.5, 0.2]} plug={0} light={light} /></svg>).container
const count = (c: Element, sel: string) => c.querySelectorAll(sel).length

describe('the front edge of the CSD-R7', () => {
  it('keeps every control', () => {
    const c = edge()
    expect([...c.querySelectorAll('[data-knob]')].map((e) => e.getAttribute('data-knob')).sort()).toEqual(['light', 'phones-1', 'phones-2'])
    expect([...c.querySelectorAll('[data-key]')].map((e) => e.getAttribute('data-key'))).toEqual(['phones-jack-1', 'phones-jack-2'])
    expect(count(c, '.pm7-cord')).toBe(1)
  })
  it('has the hardware of the photo: a silver hanger, two cable guards, six black screws', () => {
    const c = edge()
    expect(count(c, '[data-part="hanger"]')).toBe(1)
    expect(count(c, '[data-part="guard"]')).toBe(2)
    expect(count(c, 'use[href="#pm7-screw-black"]')).toBe(6)
    expect(count(c, 'use[href="#pm7-screw-light"]')).toBe(0)
  })
  it('leads each dial to its 0 and 10', () => {
    const c = edge()
    expect(count(c, '[data-part="scale-end"]')).toBe(2)
    expect([...c.querySelectorAll('text')].map((t) => t.textContent).filter((t) => t === '0' || t === '10')).toEqual(['0', '10', '0', '10'])
  })
  it('is vented left of the plate only (OM p.72): 4 rows, the middle two with two gaps', () => {
    const runs = [...edge().querySelectorAll('[data-part="vents"] path')].map((p) => p.getAttribute('d')!.match(/[\d.]+/g)!.map(Number))
    expect([...new Set(runs.map((r) => r[1]))]).toHaveLength(4)
    expect(runs).toHaveLength(8)
    expect(Math.max(...runs.map((r) => r[2]))).toBeLessThan(2873)
  })
  it('stands between the cheeks on whole feet (Yamaha drawing), none cut off by the canvas', () => {
    const c = edge()
    expect(count(c, '[data-part="stand"]')).toBe(2)
    expect(count(c, '[data-part="rubber"]')).toBe(3)
    const bottoms = [...c.querySelectorAll('[data-part="rubber"]')].map((p) => Math.max(...p.getAttribute('d')!.match(/[\d.]+/g)!.map(Number).filter((_, i) => i % 2)))
    expect(Math.max(...bottoms)).toBeLessThan(PM7_CANVAS.height)
  })
})
