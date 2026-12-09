import { clampView, FIT, panBy, zoomAt, ZOOM_MAX } from './zoom'

const box = { w: 1000, h: 500 }
const fit = { w: 1000, h: 500 } // the content fills the box at zoom 1

it('the fitted view cannot move', () => {
  expect(panBy(FIT, 200, 100, box, fit)).toEqual(FIT)
})

it('zooming at a point keeps that point under the pointer', () => {
  const v = zoomAt(FIT, 2, 250, 125, box, fit)
  expect(v.z).toBe(2)
  // content left edge: (1000 - 2000) / 2 + x; the point 250 was a quarter in, stays a quarter in
  const left = (box.w - fit.w * v.z) / 2 + v.x
  expect((250 - left) / (fit.w * v.z)).toBeCloseTo(0.25)
})

it('zoom stays between fitted and ×4; panning stops at the edges', () => {
  expect(zoomAt(FIT, 0.5, 0, 0, box, fit)).toEqual(FIT)
  expect(zoomAt(FIT, 100, 500, 250, box, fit).z).toBe(ZOOM_MAX)
  const v = panBy({ z: 2, x: 0, y: 0 }, 10_000, -10_000, box, fit)
  expect(v).toEqual({ z: 2, x: 500, y: -250 })
})

it('zooming back to 1 recentres', () => {
  expect(clampView({ z: 1, x: 300, y: 40 }, box, fit)).toEqual(FIT)
})
