// Shared helpers for the 8th-session test scripts (panel.mjs, chjob.mjs, …).
// The page is driven with clicks; results are read from the DOM and, where the DOM
// does not show a value, from the app's own Zustand store (Vite serves the same module).
import { chromium } from 'playwright-core'
import { readFileSync, existsSync } from 'node:fs'

export const URL = process.env.E2E_URL ?? 'http://localhost:5199/'
const OPUS = process.env.E2E_OPUS ?? '/tmp/e2e/opus' // Opus copies of public/audio (Chromium cannot decode AAC)

export async function start({ audio = false, init = null, args = [], allowErrors = null } = {}) {
  const b = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium',
    args: ['--autoplay-policy=no-user-gesture-required', ...args],
  })
  const pg = await b.newPage({ viewport: { width: 1800, height: 1100 }, acceptDownloads: true })
  const errs = []
  pg.on('pageerror', (e) => errs.push(e.message))
  // React warnings (duplicate keys etc.) arrive as console errors; failed audio loads are expected without Opus copies
  const consoleErrs = new Set()
  // `allowErrors`: a RegExp for console errors the script provokes on purpose
  pg.on('console', (m) => m.type() === 'error' && !/audio|Failed to load resource|EncodingError|net::ERR/i.test(m.text()) && !allowErrors?.test(m.text()) && consoleErrs.add(m.text().slice(0, 160)))
  if (audio && existsSync(OPUS)) {
    await pg.route(/\/audio\/ch\d+\.m4a$/, (r) => {
      const f = r.request().url().match(/ch\d+/)[0]
      r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${f}.opus`) })
    })
  } else await pg.route(/\/audio\/ch\d+\.m4a$/, (r) => r.abort())
  // The app's own store module (after a hot update its URL carries ?t=…; importing the bare path would give a second copy)
  await pg.addInitScript(() => {
    window.storeUrl = () =>
      performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/ui/store.ts')).pop() ?? '/src/ui/store.ts'
  })
  if (init) await pg.addInitScript(init)
  await pg.goto(URL, { waitUntil: 'domcontentloaded' })
  await pg.waitForSelector('.touch-screen')
  await pg.waitForTimeout(800)
  let pass = 0, fail = 0
  const fails = []
  const check = (name, ok, extra = '') => {
    if (ok) pass++
    else { fail++; fails.push(name) }
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || extra === '' ? '' : ' :: ' + extra))
  }
  const ts = pg.locator('.touch-screen')
  /** Evaluates an expression on the store state `s` (and module `m` = store.ts). */
  const st = (expr) =>
    pg.evaluate(async (e) => {
      const m = await import(storeUrl())
      const s = m.useStore.getState()
      return new Function('s', 'm', 'return ' + e)(s, m)
    }, expr)
  /** Runs a statement with the store (s = state getter result, m = module). */
  const run = (code) =>
    pg.evaluate(async (c) => {
      const m = await import(storeUrl())
      return new Function('s', 'm', c)(m.useStore.getState(), m)
    }, code)
  /** How loud Rio input n (1-26) is at the STEREO output (POST ON, L + R), from signalPath.ts with the app's state. */
  const listen = (n) =>
    pg.evaluate(async (i) => {
      const m = await import(storeUrl())
      const p = await import('/src/model/signalPath.ts')
      const c = m.useStore.getState().console
      const f = p.busFeeds(c, Number(Object.keys(c.dante.ha)[0]), 26)
      return Math.abs(f.STL[i - 1]) * p.outputStage(c, 'STL').postOn + Math.abs(f.STR[i - 1]) * p.outputStage(c, 'STR').postOn
    }, n)
  const press = async (loc) => {
    await loc.dispatchEvent('pointerdown')
    await loc.dispatchEvent('pointerup')
  }
  const hold = async (loc, ms) => {
    await loc.dispatchEvent('pointerdown')
    await pg.waitForTimeout(ms)
    await loc.dispatchEvent('pointerup')
  }
  const lit = (loc) => loc.evaluate((e) => ['lit', 'sb-lit', 'on'].some((k) => e.classList.contains(k)))
  const cls = (loc) => loc.evaluate((e) => e.className)
  const blocks = pg.locator('.section.block')
  const blockA = blocks.nth(0).locator('.strip')
  const central = pg.locator('.centralogic .strip')
  const blockC = blocks.nth(2).locator('.strip')
  const master = blocks.nth(3).locator('.strip')
  /** Turns multifunction knob n (0-7) by clicks (+ = clockwise). */
  const mf = async (n, clicks = 1) => {
    const enc = central.nth(n).locator('.encoder')
    for (let i = 0; i < Math.abs(clicks); i++) await enc.dispatchEvent('wheel', { deltaY: clicks > 0 ? -100 : 100 })
  }
  const fa = (t) => pg.locator('.fa-btn', { hasText: t }).first()
  const notice = async () => ((await ts.locator('.screen-notice').count()) ? await ts.locator('.screen-notice').textContent() : '')
  /** Takes fader i by its cap and moves the cap's centre to `frac` of the track (only the cap is held). */
  const clickTrack = async (strips, i, frac = 0.1) => {
    const r = await strips.nth(i).locator('.fader-track').boundingBox()
    const c = await strips.nth(i).locator('.fader-cap').boundingBox()
    await pg.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
    await pg.mouse.down()
    await pg.mouse.move(r.x + r.width / 2, r.y + r.height * frac, { steps: 5 })
    await pg.mouse.up()
  }
  const dragFader = async (strips, i, dy, shift = false) => {
    const r = await strips.nth(i).locator('.fader-cap').boundingBox()
    if (shift) await pg.keyboard.down('Shift')
    await pg.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
    await pg.mouse.down()
    await pg.mouse.move(r.x + r.width / 2, r.y + r.height / 2 + dy, { steps: 5 })
    await pg.mouse.up()
    if (shift) await pg.keyboard.up('Shift')
  }
  const type = async (s) => {
    for (const ch of s)
      await ts.locator('.kb-key', { hasText: new RegExp('^' + ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click()
  }
  /** Scrolls a CategoryList (▲/▼) until the selected row matches `cat`. */
  const pickCat = async (cat, root = ts) => {
    const onEl = root.locator('.cat-row.on')
    const on = { textContent: async () => ((await onEl.count()) ? (await onEl.first().textContent()).replace(/\s+/g, ' ') : '') }
    const re = cat instanceof RegExp ? cat : new RegExp(cat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    for (let i = 0; i < 40 && !re.test((await on.textContent()) ?? ''); i++) await root.locator('.cat-arrows button').nth(1).click()
    for (let i = 0; i < 40 && !re.test((await on.textContent()) ?? ''); i++) await root.locator('.cat-arrows button').nth(0).click()
    return re.test((await on.textContent()) ?? '')
  }
  const finish = async () => {
    check('no page errors', errs.length === 0, errs.join(' | '))
    check('no console errors', consoleErrs.size === 0, [...consoleErrs].join(' | '))
    console.log(`${pass} pass, ${fail} fail`)
    if (fails.length) console.log('FAILED: ' + fails.join('; '))
    await b.close()
  }
  return { b, pg, ts, st, run, listen, check, press, hold, lit, cls, blocks, blockA, central, blockC, master, mf, fa, notice, clickTrack, dragFader, type, pickCat, finish, errs }
}
