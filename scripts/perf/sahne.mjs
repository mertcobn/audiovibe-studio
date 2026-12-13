// Dolu sahnenin ölçümü: en çok cihaz (2 PA, 2 Sub cardioid 8 kutu, 2 Side fill, 16 wedge, 15 IEM) ve 52 kablo.
// Çalıştırma (depo kökünden, önce `pnpm --filter web build`): PERF_OPUS=/tmp/e2e/opus node scripts/perf/sahne.mjs
// Ölçülenler: Sahne sekmesinin açılışı, plan geçişi, bir cihaz seçme, çalarken ana iş parçacığı (salondan / plandan), JS belleği.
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
const view = page.getByRole('img', { name: 'Sahne görünümü' })
await view.waitFor()
await page.getByRole('button', { name: 'PA ekle' }).click()
await page.getByRole('button', { name: 'Line array' }).click()
await page.getByRole('button', { name: 'Sub ekle' }).click()
await page.getByRole('button', { name: 'Cardioid' }).click()
const more = page.getByRole('button', { name: 'Kutu +' })
while (await more.isEnabled()) await more.click()
await page.getByRole('button', { name: 'Ekle', exact: true }).click()
await page.getByRole('button', { name: 'Side fill ekle' }).click()
const wedge = page.getByRole('button', { name: 'Wedge ekle', exact: true })
while (await wedge.isEnabled()) await wedge.click()
const iem = page.getByRole('button', { name: 'IEM ekle', exact: true })
while (await iem.isEnabled()) await iem.click()

// ---- 52 kablo: her girişe ilk boş çıkış ----
let cables = 0
const items = await view.locator('g[role=button]').evaluateAll((gs) => gs.map((g) => g.getAttribute('aria-label')))
for (const label of items.filter((l) => /^(PA|Sub|Side fill|Wedge|IEM) /.test(l) && !l.endsWith(' TX'))) {
  await page.getByRole('button', { name: label, exact: true }).dispatchEvent('click')
  const menu = page.getByRole('complementary', { name: label })
  for (const region of await menu.getByRole('region').all()) {
    const free = region.locator('button:not([disabled])').first()
    if (await free.count()) { await free.click(); cables++ }
  }
  await page.getByRole('button', { name: 'Kapat' }).click()
}
const devices = await view.locator('g[role=button]').count()
log(`Dolu sahne: ${devices} çizilen öğe, ${cables} kablo`)

// ---- açılış ----
const open = async () => {
  await page.getByRole('tab', { name: 'CL5 1', exact: true }).click()
  await page.locator('.cl5-root').waitFor()
  const t0 = Date.now()
  await page.getByRole('tab', { name: 'Sahne', exact: true }).click()
  await page.waitForFunction((n) => document.querySelectorAll('svg[aria-label="Sahne görünümü"] [data-cable]').length >= n, cables)
  return Date.now() - t0
}
const opens = []
for (let i = 0; i < 3; i++) opens.push(await open())
log(`Sahne sekmesine geçiş (CL5'ten, kablolar çizilene kadar): ${opens.join(' / ')} ms`)

const timed = async (fn) => { const t0 = Date.now(); await fn(); return Date.now() - t0 }
const plan = page.getByRole('button', { name: 'Plan', exact: true })
const vb = () => view.getAttribute('viewBox')
const flip = async () => { const before = await vb(); await plan.click(); await page.waitForFunction((b) => document.querySelector('svg[aria-label="Sahne görünümü"]').getAttribute('viewBox') !== b, before) }
log(`Plan açma / kapama: ${await timed(flip)} / ${await timed(flip)} ms`)
log(`Bir wedge seçme (menü açılana kadar): ${await timed(async () => { await page.getByRole('button', { name: 'Wedge 8', exact: true }).dispatchEvent('click'); await page.getByRole('complementary', { name: 'Wedge 8' }).waitFor() })} ms`)
await page.getByRole('button', { name: 'Kapat' }).click()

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
  await busy('Çalarken, Sahne sekmesi salondan bakış, Sahne dinleme (37 hoparlör/IEM)')
  await plan.click()
  await busy('Çalarken, plan görünümü')
  await plan.click()
  await page.getByLabel('Neredesin').selectOption({ label: 'IEM 3' })
  await busy('Çalarken, IEM 3 yerinde duruyor')
} else log('ses adımları atlandı (PERF_OPUS yok)')
await busy('Duraklatılmış değil, boşta Sahne sekmesi', 4)
log(`JS belleği: ${((await metric('JSHeapUsedSize')) / 1048576).toFixed(0)} MB`)
log(`Konsol hataları: ${errors.length}`)
await browser.close()
server.kill()
