// Virtual stage cables (Mert, 6 Oct 2026): a cable can be dragged onto a jack in either direction or
// picked up with a click and plugged with a second click; plugged cables are drawn over the speakers
// and plates with a plug at each end. Screenshots go to the folder given as the first argument.
import { start } from './lib.mjs'
const t = await start()
const { pg, check } = t
const dir = process.argv[2] ?? '/tmp'
const shot = async (n) => pg.screenshot({ path: `${dir}/cables${n}.png` })
const cables = () => pg.evaluate(async () => (await import(performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/ui/stageStore.ts')).pop())).useStage.getState().stage.cables)
const picked = () => pg.evaluate(async () => (await import(performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/ui/stageStore.ts')).pop())).useStage.getState().picked)
await pg.locator('.bar-view button', { hasText: 'STAGE' }).click()
await pg.waitForTimeout(300)
const c = async (sel) => { const b = await pg.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
const loose = () => pg.evaluate(() => document.querySelector('.cables.loose path')?.getAttribute('d') ?? null)
const dragTo = async (from, to, n) => {
  const [x, y] = await c(from); const [jx, jy] = await c(to)
  await pg.mouse.move(x, y); await pg.mouse.down()
  let seen = 0
  for (let k = 1; k <= 8; k++) { await pg.mouse.move(x + (jx - x) * k / 8, y + (jy - y) * k / 8); await pg.waitForTimeout(40); if (await loose()) seen++ }
  await shot(n)
  await pg.mouse.up()
  await pg.waitForTimeout(100)
  return seen
}
// drag DOWN: IEM 1 L (top of stage) → OMNI OUT 3 (FOH, below)
check('drag down: cable follows the whole way', (await dragTo('[data-input="IEM1L"]', '[data-jack="OMNIOUT3"]', 1)) === 8)
check('drag down: plugged into OMNI OUT 3', (await cables()).IEM1L === 'OMNIOUT3' && (await picked()) === null)
await shot(2)
// drag UP: WEDGE 2 → Rio 5
check('drag up: cable follows', (await dragTo('[data-input="W2"]', '[data-jack="RIO5"]', 3)) === 8)
check('drag up: plugged into Rio 5', (await cables()).W2 === 'RIO5')
// drag to nowhere puts it down
const [sx, sy] = await c('[data-input="SFL"]')
await pg.mouse.move(sx, sy); await pg.mouse.down(); await pg.mouse.move(sx + 200, sy + 300, { steps: 5 }); await pg.mouse.up()
check('drag onto the floor: nothing plugged, cable put down', (await cables()).SFL === null && (await picked()) === null)
// click mode still works, both directions
let [x, y] = await c('[data-input="IEM2R"]'); await pg.mouse.click(x, y)
check('click picks up', (await picked()) === 'IEM2R')
const [ox, oy] = await c('[data-jack="OMNIOUT6"]'); await pg.mouse.move(ox - 30, oy - 30, { steps: 6 })
check('click mode: cable follows down', (await loose()) !== null)
await pg.mouse.click(ox, oy)
check('click mode: plugged OMNI OUT 6', (await cables()).IEM2R === 'OMNIOUT6')
;[x, y] = await c('[data-input="SUBR"]'); await pg.mouse.click(x, y)
const [rx, ry] = await c('[data-jack="RIO14"]'); await pg.mouse.move(rx, ry, { steps: 6 })
await pg.mouse.click(rx, ry)
check('click mode up: plugged Rio 14', (await cables()).SUBR === 'RIO14')
;[x, y] = await c('[data-input="W4"]'); await pg.mouse.click(x, y); await pg.mouse.click(x, y)
check('second click on the same input puts it down', (await picked()) === null)
// unplug by pressing a plug
await pg.mouse.click(...(await c('[data-jack="RIO5"]')))
check('press a plug: cable out', (await cables()).W2 === null)
await shot(4)
// plugs on top: the element at the jack centre and at the socket centre is a plug circle of the cable layer
const topAt = (sel) => pg.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); const svg = document.querySelector('.cables:not(.loose)'); svg.style.pointerEvents = 'auto'; svg.querySelectorAll('*').forEach((e) => (e.style.pointerEvents = 'auto')); const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); svg.style.pointerEvents = ''; svg.querySelectorAll('*').forEach((e) => (e.style.pointerEvents = '')); return el?.tagName + '.' + el?.getAttribute('class') }, sel)
check('plug drawn on top of the Rio jack', (await topAt('[data-jack="RIO14"]')).startsWith('circle.plug'), await topAt('[data-jack="RIO14"]'))
check('plug drawn on top of the speaker socket', (await topAt('[data-input="SUBR"]')).startsWith('circle.plug'), await topAt('[data-input="SUBR"]'))
await t.finish()
