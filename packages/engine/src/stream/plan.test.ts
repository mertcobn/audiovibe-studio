import { expect, it } from 'vitest'
import { SEG, wantedSegments } from './plan'

it('from the start: the next segments in order, nothing behind', () => {
  expect(wantedSegments(0, SEG * 100, true, SEG * 3, SEG)).toEqual([0, 1, 2, 3])
})

it('mid-song: ahead first, then behind', () => {
  expect(wantedSegments(SEG * 10 + 5, SEG * 100, true, SEG * 2, SEG * 2)).toEqual([10, 11, 12, 9, 8])
})

it('near the end: looping wraps to the start, not looping stops', () => {
  expect(wantedSegments(SEG * 98, SEG * 100, true, SEG * 3, 0)).toEqual([98, 99, 0, 1])
  expect(wantedSegments(SEG * 98, SEG * 100, false, SEG * 3, 0)).toEqual([98, 99])
})

it('a song shorter than the window is held whole, once', () => {
  expect(wantedSegments(SEG, SEG * 3 - 1, true, SEG * 10, SEG * 10)).toEqual([1, 2, 0])
  expect(wantedSegments(0, 0, true)).toEqual([])
})
