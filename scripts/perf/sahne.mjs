// Dolu sahnenin ölçümü (sade sahne): en çok cihaz (PA L/R, Sub L/R, side fill çifti, 8 wedge, 7 IEM + Tonmeister) ve her girişte kablo.
// Çalıştırma (depo kökünden, önce `pnpm --filter web build`): PERF_OPUS=/tmp/e2e/opus node scripts/perf/sahne.mjs
// Ölçülenler: Sahne sekmesinin açılışı, bir girişi eline alma, kablo takma, çalarken ana iş parçacığı, JS belleği.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const ROOT = new URL('../../', import.meta.url).pathname
const WEB = ROOT + 'apps/web'
const require = createRequire(WEB + '/package.json')
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const OPUS = process.env.PERF_OPUS ?? process.env.E2E_OPUS
const PORT = 5301
const BASE = `http://localhost:${PORT}`

const server = spawn('pnpm', ['exec', 'vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: WEB, stdio: 'ignore' })
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE)).ok) break } catch { /* not yet */ } await sleep(250) }
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
if (OPUS && existsSync(OPUS)) {
  await page.route(/\/audio\/ch\d+\.m4a$/, (r) => r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${r.request().url().match(/(ch\d+)\.m4a$/)[1]}.opus`) }))
}
const cdp = await ctx.newCDPSession(page)
await cdp.send('Performance.enable')
const metric = async (name) => (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === name).value
const out = []
const log = (s) => { out.push(s); console.log(s) }

// ---- kurulum ----
await page.goto(BASE + '/login')
await page.getByRole('button', { name: /Önizlemeyi aç/ }).click()
await page.getByRole('link', { name: '+ Yeni proje' }).first().click()
await page.getByLabel('Proje adı').fill('Dolu sahne')
await page.getByRole('button', { name: 'Oluştur' }).click()
for (const n of ['Yamaha CL5', 'Yamaha Rio3224-D3', 'Yamaha Rio3224-D3', 'Yamaha Rio3224-D3']) await page.getByRole('button', { name: `${n} ekle`, exact: true }).click()
await page.getByRole('group', { name: 'Ses kaynağı' }).getByRole('button', { name: 'Sitenin sesleri' }).click()
await page.getByRole('link', { name: 'Projeye dön' }).click()
await page.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
await page.getByRole('tab', { name: 'Sahne', exact: true }).click()
const view = page.getByRole('group', { name: 'Sahne', exact: true })
await page.getByRole('button', { name: 'PA L dinle' }).waitFor()
await page.getByRole('button', { name: 'Side fill ekle' }).click()
const wedge = page.getByRole('button', { name: 'Wedge ekle', exact: true })
while (await wedge.isEnabled()) await wedge.click()
const iem = page.getByRole('button', { name: 'IEM ekle', exact: true })
for (let i = 0; i < 7; i++) await iem.click()
await page.getByRole('button', { name: 'Tonmeister IEM ekle' }).click()

// ---- her girişe ilk boş jak ----
let cables = 0
const ends = await view.locator('[data-input]').evaluateAll((gs) => gs.map((g) => g.getAttribute('data-input')))
for (const end of ends) {
  await view.locator(`[data-input="${end}"]`).click()
  await view.locator('[data-jack]:not([data-used])').first().click()
  cables++
}
const devices = await view.locator('[data-card]').count()
log(`Dolu sahne: ${devices} kart, ${cables} kablo`)

// ---- açılış ----
const open = async () => {
  await page.getByRole('tab', { name: 'CL5 1', exact: true }).click()
  await page.locator('.cl5-root').waitFor()
  const t0 = Date.now()
  await page.getByRole('tab', { name: 'Sahne', exact: true }).click()
  await page.waitForFunction((n) => document.querySelectorAll('[data-cable]').length >= n, cables)
  return Date.now() - t0
}
const opens = []
for (let i = 0; i < 3; i++) opens.push(await open())
log(`Sahne sekmesine geçiş (CL5'ten, kablolar çizilene kadar): ${opens.join(' / ')} ms`)

const timed = async (fn) => { const t0 = Date.now(); await fn(); return Date.now() - t0 }
log(`Bir girişi eline alma: ${await timed(async () => { await view.locator('[data-input="wedge-8:IN"]').click(); await page.waitForSelector('[data-input="wedge-8:IN"][aria-pressed="true"]') })} ms`)
await page.keyboard.press('Escape')

// ---- çalarken ----
const busy = async (label, secs = 8) => {
  const a = await metric('TaskDuration')
  await sleep(secs * 1000)
  const b = await metric('TaskDuration')
  log(`${label}: ana iş parçacığı %${(((b - a) / secs) * 100).toFixed(1)}`)
}
await page.mouse.click(5, 300)
const bar = page.getByRole('region', { name: 'Sitenin sesleri' })
if (OPUS && existsSync(OPUS)) {
  await page.waitForFunction(() => !document.querySelector('[role=region][aria-label="Sitenin sesleri"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 90000 })
  await bar.getByRole('button', { name: 'Sahne' }).click()
  await sleep(1500)
  await busy('Çalarken, Sahne sekmesi, Sahne dinleme (PA ve sub)')
} else log('ses adımları atlandı (PERF_OPUS yok)')
await busy('Sahne sekmesi açık', 4)
log(`JS belleği: ${((await metric('JSHeapUsedSize')) / 1048576).toFixed(0)} MB`)
log(`Konsol hataları: ${errors.length}`)
await browser.close()
server.kill()
