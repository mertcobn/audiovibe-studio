import { describe, expect, it } from 'vitest'
import { pageStep } from './pageTabs'

const tabs = (on: number, disabled: number[] = [], n = 4) => Array.from({ length: n }, (_, i) => ({ on: i === on, disabled: disabled.includes(i) }))

// RM p201 PAGE CHANGE PREVIOUS/NEXT PAGE; a page is a tab (OM p19)
describe('PAGE CHANGE previous/next page', () => {
  it('moves one tab either way', () => {
    expect(pageStep(tabs(1), 1)).toBe(2)
    expect(pageStep(tabs(1), -1)).toBe(0)
  })
  it('stops at the first and last page', () => {
    expect(pageStep(tabs(3), 1)).toBeNull()
    expect(pageStep(tabs(0), -1)).toBeNull()
  })
  it('skips disabled tabs', () => {
    expect(pageStep(tabs(0, [1, 2]), 1)).toBe(3)
    expect(pageStep(tabs(0, [1, 2, 3]), 1)).toBeNull()
  })
  it('does nothing without a lit tab', () => {
    expect(pageStep(tabs(-1), 1)).toBeNull()
  })
})
