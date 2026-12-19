import { centreOn, clampView, FIT, panBy, viewportOf, zoomAt, ZOOM_MAX } from './zoom'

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

it('the view glides toward its target and lands on it', async () => {
  const { approach } = await import('./zoom')
  let v = FIT
  const target = { z: 2, x: 100, y: -50 }
  for (let i = 0; i < 60; i++) v = approach(v, target, 0.3)
  expect(v).toEqual(target)
  expect(approach(FIT, target, 0.3).z).toBeCloseTo(1.3)
})

it('the content transform: centred, then moved by the pan', async () => {
  const { transformOf } = await import('./zoom')
  // a 1000 × 500 content at fitted scale 0.5 in a 600 × 400 box, zoom 2, pan (10, 0)
  expect(transformOf({ z: 2, x: 10, y: 0 }, 0.5, { w: 600, h: 400 }, 1000, 500)).toBe('translate(-190px, -50px) scale(1)')
})

it('the navigator: the part on screen as fractions, and centring on a point of the content', () => {
  expect(viewportOf(FIT, box, fit)).toEqual({ x: 0, y: 0, w: 1, h: 1 })
  const v = { z: 2, x: 0, y: 0 }
  const r = viewportOf(v, box, fit)
  expect(r.w).toBeCloseTo(0.5)
  expect(r.x).toBeCloseTo(0.25)
  const left = centreOn(v, 0, 0, box, fit) // as far left and up as it goes
  expect(left).toEqual({ z: 2, x: 500, y: 250 })
  expect(viewportOf(left, box, fit).x).toBeCloseTo(0)
  const c = centreOn(v, 0.7, 0.5, box, fit)
  const rc = viewportOf(c, box, fit)
  expect(rc.x + rc.w / 2).toBeCloseTo(0.7)
})
