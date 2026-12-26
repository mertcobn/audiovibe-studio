import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { createPm7State } from '../model/state'
import { squeeze, textWidth } from './fit'
import { LcdName, L } from './parts'
import { S } from './Screens'

const svg = (x: React.ReactNode) => render(<svg>{x}</svg>).container.querySelector('text')!
it('an LCD keeps short names as they are and squeezes 8 characters into the glass', () => {
  for (const short of ['ch 1', 'Kick In', createPm7State().channels[119].name]) expect(svg(<LcdName x={0} y={0} s={12.6} max={60}>{short}</LcdName>).getAttribute('textLength')).toBeNull()
  for (const long of ['Kick Out', 'SnareUp1', 'SnareDn', 'WWWWWWWW']) {
    const t = svg(<LcdName x={0} y={0} s={12.6} max={45}>{long}</LcdName>)
    expect(Number(t.getAttribute('textLength')) * 1.14).toBeCloseTo(45)
    expect(t.textContent).toBe(long)
  }
  expect(svg(<L x={0} y={0} s={9}>0.00</L>).getAttribute('textLength')).toBeNull()
})
it('a name on a touch screen stays within its box', () => {
  expect(svg(<S x={0} y={0} s={6.8} max={21}>SnareUp2</S>).getAttribute('textLength')).toBe('21')
  expect(svg(<S x={0} y={0} s={6.8} max={21}>MX12</S>).getAttribute('textLength')).toBeNull()
})
it('widths: letters without a table entry count as wide ones', () => {
  expect(textWidth('screen', 'A1', 10)).toBeCloseTo(12.8)
  expect(textWidth('lcd', 'ğ', 10)).toBe(8)
  expect(squeeze(10)).toEqual({})
})
