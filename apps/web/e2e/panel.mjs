// Panelin uçtan uca turu: gerçek tarayıcıda baştan sona tıklar.
// Çalıştırma: pnpm --filter web e2e  (dev sunucusu yoksa kendisi açar, port 5200)
// Ses adımları için E2E_OPUS: public/cl5/audio'daki parçaların Opus kopyaları (Chromium AAC çözemez;
// yapımı packages/devices/cl5/scripts/e2e/README.md). Yoksa ses adımları atlanır.
import { execSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const BASE = 'http://localhost:5200'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

let pass = 0
const fails = []
async function step(name, fn) {
  try { await fn(); pass++; console.log(`  ok   ${name}`) }
  catch (e) {
    fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message ?? e).split('\n').slice(0, 3).join(' / ')}`)
    await page?.screenshot({ path: OUT + `fail-${fails.length}.png` }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5200', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 60 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', acceptDownloads: true, locale: 'tr-TR' })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const ledOf = (loc) => loc.locator('[data-led]').first().getAttribute('data-led')
const NAME = 'E2E konseri'

await step('signed out → landing page → login page', async () => {
  await page.goto(BASE + '/')
  await page.getByRole('heading', { level: 1, name: 'Canlı ses mikseri simülatörü' }).waitFor()
  await page.getByRole('link', { name: 'Google ile başla' }).first().click()
  await page.waitForURL('**/login')
  expect(await page.getByRole('button', { name: /Google ile devam et/ }).isDisabled(), 'Google button should wait for Plan 2')
})
await step('preview opens an empty panel', async () => {
  await page.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await page.getByText('Henüz proje yok').waitFor()
})
await step('new project → equipment', async () => {
  await page.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await page.getByLabel('Proje adı').fill(NAME)
  await page.getByRole('button', { name: 'Oluştur' }).click()
  await page.getByRole('heading', { name: 'Cihazlar' }).waitFor()
  for (const n of ['Yamaha CL5', 'Yamaha Rio3224-D3', 'Analog splitter 32']) await page.getByRole('button', { name: `${n} ekle`, exact: true }).click()
  expect(await page.getByRole('button', { name: /Band/ }).count() === 0, 'band is not equipment')
  await page.getByRole('button', { name: 'Hazır kayıtlar' }).click()
  expect(await page.getByRole('button', { name: 'Hazır kayıtlar' }).getAttribute('aria-pressed') === 'true', 'source picked')
  await page.screenshot({ path: OUT + 'equipment.png', fullPage: true })
})
await step('workspace tabs follow equipment', async () => {
  await page.getByRole('link', { name: 'Projeye dön' }).click()
  await page.getByRole('link', { name: 'Cihazları aç →' }).click()
  await page.getByRole('tab', { name: 'CL5 1', exact: true }).waitFor()
  const tabs = await page.getByRole('tab').allTextContents()
  expect(JSON.stringify(tabs) === JSON.stringify(['Sahne', 'CL5 1', 'Rio3224-D3 1', 'Analog splitter 32 1', '+ Cihaz']), `tabs: ${tabs}`)
})
await step('Sahne: PA, subs, 3 wedges, 2 IEMs and a Tonmeister come ready', async () => {
  await page.getByRole('tab', { name: 'Sahne', exact: true }).click()
  for (const n of ['PA L', 'PA R', 'Sub L', 'Sub R', 'Wedge 3', 'IEM 2', 'Tonmeister IEM 1']) await page.getByRole('button', { name: `${n} dinle`, exact: true }).waitFor()
  expect(await page.getByRole('button', { name: 'Wedge 4 dinle', exact: true }).count() === 0, 'only 3 wedges')
  await page.screenshot({ path: OUT + 'stage.png' })
})
await step('tabs: drag to reorder, right-click to rename', async () => {
  await page.getByRole('tab', { name: 'Analog splitter 32 1', exact: true }).dragTo(page.getByRole('tab', { name: 'CL5 1', exact: true }))
  let tabs = await page.getByRole('tab').allTextContents()
  expect(tabs[0] === 'Sahne' && tabs[1] === 'Analog splitter 32 1', `after drag: ${tabs}`)
  await page.getByRole('tab', { name: 'Analog splitter 32 1', exact: true }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Adını değiştir' }).click()
  await page.getByRole('textbox', { name: 'Sekme adı' }).fill('FOH splitter')
  await page.keyboard.press('Enter')
  tabs = await page.getByRole('tab').allTextContents()
  expect(tabs.includes('FOH splitter'), `after rename: ${tabs}`)
  await page.screenshot({ path: OUT + 'tabs.png' })
})
await step('splitter tab: front and rear of the unit; its jacks and GND LIFT take clicks', async () => {
  await page.getByRole('tab', { name: 'FOH splitter', exact: true }).click()
  await page.locator('svg.spl-front').waitFor()
  for (const id of ['IN1', 'IN32', 'A16', 'A17']) {
    await page.locator(`[data-jack="${id}"]`).click()
    await page.locator(`[data-jack="${id}"][data-selected="true"]`).waitFor()
    await page.getByRole('button', { name: 'Kapat' }).click()
  }
  await page.screenshot({ path: OUT + 'splitter-front.png' })
  await page.getByRole('button', { name: 'Arka panel' }).click()
  await page.locator('svg.spl-rear').waitFor()
  await page.locator('[data-jack="B1"]').click()
  await page.locator('[data-jack="B1"][data-selected="true"]').waitFor()
  await page.getByRole('button', { name: 'Kapat' }).click()
  await page.locator('[data-control="lift3"]').click()
  await page.locator('[data-control="lift3"][data-on="true"]').waitFor()
  await page.screenshot({ path: OUT + 'splitter-rear.png' })
  await page.locator('[data-control="lift3"]').click()
  await page.locator('[data-control="lift3"][data-on="false"]').waitFor()
  await page.getByRole('button', { name: 'Ön panel' }).click()
})
await step('CL5 and Rio tabs are fitted device views with fullscreen', async () => {
  for (const tab of ['CL5 1', 'Rio3224-D3 1']) {
    await page.getByRole('tab', { name: tab, exact: true }).click()
    await (tab === 'CL5 1' ? page.locator('.cl5-root') : page.getByRole('img', { name: 'Rio3224-D3 1 · Rio3224-D3' })).waitFor()
    expect(await page.getByRole('button', { name: 'Tam ekran' }).isVisible(), `${tab}: fullscreen button`)
  }
  await page.screenshot({ path: OUT + 'rio-light.png' })
})
await step('Rio3224-D tab: the Rio itself; plug a cable from its jack menu; its switches survive reload', async () => {
  await page.getByRole('tab', { name: '+ Cihaz' }).click()
  await page.getByRole('button', { name: 'Rio3224-D ekle' }).click()
  await page.getByRole('tab', { name: 'Rio3224-D 1', exact: true }).click()
  await page.locator('svg.rio-root').waitFor()
  await page.locator('[data-jack="OUT1"]').click()
  await page.getByRole('button', { name: 'IEM 1 L', exact: true }).click()
  await page.getByText('→ IEM 1 L').waitFor()
  await page.screenshot({ path: OUT + 'rio3224d.png' })
  await page.getByRole('button', { name: 'Kabloyu çıkar' }).click()
  await page.getByRole('button', { name: 'Kapat' }).click()
  expect(await page.locator('[data-jack="OUT1"]').getAttribute('data-selected') === 'false', 'menu closed')
  await page.locator('[data-control="master48v"][data-on="true"]').click()
  await page.locator('[data-control="dip2"]').click()
  await page.waitForTimeout(2200) // otomatik kayıt (en geç 2 sn)
  await page.reload()
  await page.getByRole('tab', { name: 'Rio3224-D 1', exact: true }).click()
  await page.locator('[data-control="master48v"][data-on="false"]').waitFor()
  await page.locator('[data-control="dip2"][data-on="true"]').waitFor()
})
await step('Rio3224-D2 tab: the Rio itself; its settings survive reload', async () => {
  await page.getByRole('tab', { name: '+ Cihaz' }).click()
  await page.getByRole('button', { name: 'Rio3224-D2 ekle' }).click()
  await page.getByRole('tab', { name: 'Rio3224-D2 1', exact: true }).click()
  const master = page.locator('[data-control="master48v"]')
  await master.waitFor()
  await master.click()
  await page.locator('[data-jack="IN1"]').click()
  await page.screenshot({ path: OUT + 'rio3224d2.png' })
  await page.getByRole('button', { name: 'Kapat' }).click()
  await page.waitForTimeout(2200) // otomatik kayıt (en geç 2 sn)
  await page.reload()
  await page.getByRole('tab', { name: 'Rio3224-D2 1', exact: true }).click()
  await page.locator('[data-control="master48v"]').waitFor()
  // Device state is stored gzip-packed ("gz1:" + base64); open it to look inside.
  const saved = await page.evaluate(async () => {
    const open = async (v) => {
      if (typeof v !== 'string' || !v.startsWith('gz1:')) return v
      const bytes = Uint8Array.from(atob(v.slice(4)), (c) => c.charCodeAt(0))
      return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text())
    }
    const out = []
    for (const [k, raw] of Object.entries(localStorage)) {
      if (!k.startsWith('av.ws.')) { out.push(raw); continue }
      const ws = JSON.parse(raw)
      out.push(JSON.stringify({ ...ws, deviceState: await open(ws.deviceState) }))
    }
    return out.join(' ')
  })
  expect(/master48v\\?":false/.test(saved), 'D2 state saved with the project')
})
await step('Rio3224-D3 tab: the Rio itself; its power survives reload', async () => {
  await page.getByRole('tab', { name: 'Rio3224-D3 1', exact: true }).click()
  // only the D3's own switch: while the tab changes, the previous Rio's switch (same data-control) can still be there
  const power = page.locator('.riod3-root [data-control="power"]')
  await power.waitFor()
  await page.screenshot({ path: OUT + 'rio3224d3.png' })
  await power.click()
  await page.locator('.riod3-root [data-control="power"][data-on="false"]').waitFor()
  await page.waitForTimeout(4000) // otomatik kayıt en geç 2 sn; CI makinesi yükteyken pay bırak
  await page.reload()
  await page.getByRole('tab', { name: 'Rio3224-D3 1', exact: true }).click()
  await page.locator('.riod3-root [data-control="power"][data-on="false"]').waitFor()
  await page.locator('.riod3-root [data-control="power"]').click()
  await page.locator('.riod3-root [data-control="power"][data-on="true"]').waitFor()
})
await step('CL5 tab: a console change survives reload', async () => {
  await page.getByRole('tab', { name: 'CL5 1', exact: true }).click()
  const on = page.locator('.cl5-root .key-on').first()
  await on.waitFor()
  expect((await on.getAttribute('class')).includes('lit'), 'CH1 ON lit at start')
  await on.click()
  expect(!(await on.getAttribute('class')).includes('lit'), 'CH1 ON off after click')
  await page.waitForTimeout(4000) // CL5 kaydı (1500 ms) + otomatik kayıt (800 ms); CI yükü için pay
  await page.reload()
  await page.getByRole('tab', { name: 'CL5 1', exact: true }).click()
  await page.locator('.cl5-root .key-on').first().waitFor()
  expect(!(await page.locator('.cl5-root .key-on').first().getAttribute('class')).includes('lit'), 'CH1 ON still off after reload')
  await page.screenshot({ path: OUT + 'cl5-tab.png' })
})
await step('flip: the CL5 rear has OMNI IN/OUT 1-8 with cable menus; the Rio3224-D2 rear; back to the front', async () => {
  await page.getByRole('tab', { name: 'CL5 1', exact: true }).click()
  await page.getByRole('button', { name: 'Arka panel' }).click()
  await page.locator('.cl5-rear').waitFor()
  expect((await page.locator('.cl5-rear [data-jack^="OMNI"]').count()) === 16, '16 OMNI jacks')
  // the whole console is in its frame, in every window size and in fullscreen
  const size = page.viewportSize()
  const cut = () => page.locator('.cl5-rear svg').evaluate((svg) => {
    const r = svg.getBoundingClientRect()
    let box = { left: 0, top: 0, right: innerWidth, bottom: Infinity }
    // in fullscreen nothing outside the fullscreen element clips
    for (let e = svg.parentElement; e; e = e === document.fullscreenElement ? null : e.parentElement) {
      if (getComputedStyle(e).overflowX === 'visible') continue
      const b = e.getBoundingClientRect()
      box = { left: Math.max(box.left, b.left), top: Math.max(box.top, b.top), right: Math.min(box.right, b.right), bottom: Math.min(box.bottom, b.bottom) }
    }
    return r.width < 100 || r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1
  })
  for (const [width, height] of [[1920, 1080], [1470, 800], [1100, 700], [390, 844], [size.width, size.height]]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(300)
    await page.screenshot({ path: OUT + `cl5-rear-${width}.png` })
    expect(!(await cut()), `the rear fits at ${width} × ${height}`)
  }
  await page.getByRole('button', { name: 'Tam ekran', exact: true }).click()
  await page.waitForFunction(() => document.fullscreenElement)
  await page.waitForTimeout(300)
  await page.screenshot({ path: OUT + 'cl5-rear-full.png' })
  expect(!(await cut()), 'the rear fits in fullscreen')
  await page.evaluate(() => document.exitFullscreen())
  await page.waitForFunction(() => !document.fullscreenElement)
  await page.locator('.cl5-rear [data-jack="OMNIOUT1"]').click()
  await page.getByRole('complementary', { name: 'Kablo' }).waitFor()
  await page.screenshot({ path: OUT + 'cl5-rear.png' })
  await page.getByRole('button', { name: 'Kapat' }).click()
  await page.getByRole('button', { name: 'Ön panel' }).click()
  await page.locator('.cl5-root').waitFor()
  await page.getByRole('tab', { name: 'Rio3224-D2 1', exact: true }).click()
  // sekme yüklenmeden basılırsa düğme hâlâ CL5'inkidir (CI'da bir kez böyle kırıldı)
  await page.locator('[data-control="master48v"]').waitFor()
  await page.getByRole('button', { name: 'Arka panel' }).click()
  await page.getByRole('img', { name: /Rio3224-D2 rear/ }).waitFor()
  await page.screenshot({ path: OUT + 'rio3224d2-rear.png' })
  await page.getByRole('button', { name: 'Ön panel' }).click()
  await page.locator('[data-control="master48v"]').waitFor()
})
await step('Sahne: IEM L/R from Rio OUT 1/2, PA and subs from OUT 3-6 → cables on the floor, LED green', async () => {
  await page.getByRole('tab', { name: 'Sahne', exact: true }).click()
  for (const n of ['Wedge 1', 'Wedge 2', 'Wedge 3', 'IEM 2', 'Tonmeister IEM 1']) await page.getByRole('button', { name: `${n} çıkar`, exact: true }).click()
  // cables go both ways: press the jack, then the input; drag from the input onto a jack; drag from a jack onto an input
  await page.getByRole('button', { name: 'Rio3224-D3 1 OUT 1', exact: true }).click()
  await page.getByRole('button', { name: 'IEM 1 L', exact: true }).click()
  await page.getByRole('button', { name: 'IEM 1 R', exact: true }).dragTo(page.getByRole('button', { name: 'Rio3224-D3 1 OUT 2', exact: true }))
  await page.getByRole('button', { name: 'Rio3224-D3 1 OUT 3', exact: true }).dragTo(page.getByRole('button', { name: 'PA L IN', exact: true }))
  // the rest of the PA and subs too, so the project is fully wired (sidebar LED green)
  for (const [n, out] of [['PA R', 4], ['Sub L', 5], ['Sub R', 6]]) {
    await page.getByRole('button', { name: `${n} IN`, exact: true }).click()
    await page.getByRole('button', { name: `Rio3224-D3 1 OUT ${out}`, exact: true }).click()
  }
  expect(await page.locator('[data-cable="pa-1:IN"]').count() === 1, 'PA L cable dragged from the jack')
  expect(await page.locator('[data-cable="iem-1:L"]').count() === 1 && await page.locator('[data-cable="iem-1:R"]').count() === 1, 'cables drawn')
  await page.waitForTimeout(1000) // otomatik kayıt (800 ms)
  expect((await ledOf(page.getByRole('navigation', { name: 'Projeler' }).getByRole('link', { name: NAME }))) === 'ok', 'sidebar LED')
})
await step('Sahne fullscreen: the arrows go through the tabs and fullscreen stays', async () => {
  await page.getByRole('tab', { name: 'Sahne', exact: true }).click()
  await page.getByRole('button', { name: 'Tam ekran', exact: true }).click()
  await page.waitForFunction(() => document.fullscreenElement?.getAttribute('role') === 'tabpanel')
  // the order of the tab row, without + Cihaz (the row is outside the fullscreen area, so it is read, not seen)
  const order = (await page.getByRole('tab').allTextContents()).slice(0, -1)
  const selected = (name) => page.getByRole('tab', { name, exact: true, selected: true }).waitFor({ state: 'attached' })
  await page.keyboard.press('ArrowRight')
  await selected(order[1])
  await page.keyboard.press('ArrowLeft')
  await selected('Sahne')
  await page.keyboard.press('ArrowLeft') // wraps round to the last device
  await selected(order.at(-1))
  expect(await page.evaluate(() => document.fullscreenElement?.getAttribute('role')) === 'tabpanel', 'still fullscreen')
  await page.screenshot({ path: OUT + 'fullscreen.png' })
  await page.evaluate(() => document.exitFullscreen())
  await page.waitForFunction(() => !document.fullscreenElement)
})
await step('dark mode + reload keeps cables and theme', async () => {
  await page.getByRole('button', { name: 'Hesap menüsü' }).click()
  await page.getByRole('menuitemradio', { name: 'Koyu' }).click()
  await page.keyboard.press('Escape')
  await page.reload()
  await page.getByRole('tab', { name: 'Sahne', exact: true }).click()
  await page.locator('[data-cable="iem-1:L"]').waitFor()
  expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'theme after reload')
  expect(await page.locator('[data-cable="iem-1:R"]').count() === 1, 'cables after reload')
  await page.screenshot({ path: OUT + 'stage-dark.png' })
})
let exported, mixerFile
await step('export downloads the project file', async () => {
  await page.getByRole('link', { name: 'Proje sayfası' }).click()
  await page.getByRole('button', { name: 'Dışa aktar' }).click()
  await page.screenshot({ path: OUT + 'export-menu.png' })
  const [mx] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'CL5 1 dosyasını dışa aktar' }).click()])
  mixerFile = OUT + mx.suggestedFilename()
  await mx.saveAs(mixerFile)
  expect(mx.suggestedFilename() === 'CL5 1.json', `mixer file name ${mx.suggestedFilename()}`)
  expect(readFileSync(mixerFile, 'utf8').length > 1000, 'mixer file content')
  await page.getByRole('button', { name: 'Dışa aktar' }).click()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Projeyi dışa aktar' }).click()])
  exported = OUT + dl.suggestedFilename()
  await dl.saveAs(exported)
  const data = JSON.parse(readFileSync(exported, 'utf8'))
  expect(data.app === 'audiovibe-workspace' && data.devices.length === 10, `file content: ${data.devices.length} devices`)
  expect(data.cables.filter((c) => c.from.startsWith('builtin:') && c.to.startsWith('rio3224d3-1:IN')).length === 26, 'site sounds plugged into the first Rio')
  expect(dl.suggestedFilename() === `${NAME}.audiovibe.json`, `file name ${dl.suggestedFilename()}`)
})
await step('import makes a second copy', async () => {
  await page.getByLabel('Projeyi içe aktar').setInputFiles(exported)
  await page.getByRole('navigation', { name: 'Projeler' }).getByRole('link', { name: NAME }).nth(1).waitFor()
  expect((await page.getByRole('navigation', { name: 'Projeler' }).getByRole('link', { name: NAME }).count()) === 2, 'two projects')
})
await step('foreign file shows an error', async () => {
  await page.getByLabel('Projeyi içe aktar').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"x"}') })
  await page.getByText('Bu bir audiovibe dosyası değil.').waitFor()
})
await step('mixer file import opens a project with that CL5', async () => {
  await page.getByLabel('Mikser dosyasını içe aktar').setInputFiles(mixerFile)
  await page.waitForURL(/\/equipment$/)
  await page.getByRole('group', { name: 'Ses kaynağı' }).getByRole('button', { name: 'Sessiz' }).click()
  await page.getByRole('button', { name: 'Cihazları aç →' }).click()
  await page.waitForURL(/\/w\//)
  await page.locator('.cl5-root .key-on').first().waitFor()
  expect(!(await page.locator('.cl5-root .key-on').first().getAttribute('class')).includes('lit'), 'imported CH1 ON is off')
})
await step('blank page warns before leaving unsaved work', async () => {
  await page.getByRole('link', { name: 'Taslak aç' }).first().click()
  await page.getByRole('button', { name: 'Yamaha CL5 ekle', exact: true }).click()
  await page.getByRole('navigation', { name: 'Projeler' }).getByRole('link').first().click()
  await page.getByRole('dialog', { name: 'Değişiklikler kaydedilsin mi?' }).waitFor()
  await page.getByRole('button', { name: 'Kaydetmeden çık' }).click()
  await page.waitForURL(/\/p\//)
  await page.screenshot({ path: OUT + 'project-dark.png' })
})

// ---------- Ses (Plan 3b): ortak motor, sekmeler arası, PHONES ve Sahne ----------
const OPUS = process.env.E2E_OPUS
if (OPUS && existsSync(OPUS)) {
  const sctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
  const sp = await sctx.newPage()
  sp.on('pageerror', (e) => errors.push(String(e)))
  sp.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  // E2E_AAC=1: the real m4a files (streamed with WebCodecs); otherwise Opus copies, decoded whole
  if (!process.env.E2E_AAC) await sp.route(/\/audio\/ch\d+\.m4a$/, (r) => r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${r.request().url().match(/(ch\d+)\.m4a$/)[1]}.opus`) }))
  // Bilgisayarın hoparlörüne giden sesi ölçer
  await sp.addInitScript(() => {
    performance.setResourceTimingBufferSize(5000) // the pages load over 250 modules; the steps look store.ts up there
    const orig = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (dest instanceof AudioDestinationNode && !window.__a) { window.__a = this.context.createAnalyser(); window.__a.fftSize = 4096; orig.call(this, window.__a) }
      return orig.call(this, dest, ...rest)
    }
  })
  const peak = (ms = 1500) => sp.evaluate(async (ms) => {
    let p = 0
    for (let k = 0; k < ms / 40; k++) { const d = new Float32Array(4096); window.__a?.getFloatTimeDomainData(d); for (const v of d) p = Math.max(p, Math.abs(v)); await new Promise((r) => setTimeout(r, 40)) }
    return p ? 20 * Math.log10(p) : -Infinity
  }, ms)
  const bar = sp.getByRole('region', { name: 'Hazır kayıtlar' })
  /** CL5'in kendi mağazasında düzenleme (konsoldan yapmak uzun sürer). */
  const editCl5 = (code) => sp.evaluate(async (code) => {
    const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/devices/cl5/src/ui/store.ts')).pop()
    ;(await import(url)).useStore.getState().editConsole(new Function('c', code))
  }, code)

  await step('sound: CL5 + Rio + the site\'s sounds → PHONES as in 3a (intro ≈ −39 dBFS)', async () => {
    await sp.goto(BASE + '/login')
    await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
    await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
    await sp.getByLabel('Proje adı').fill('Ses denemesi')
    await sp.getByRole('button', { name: 'Oluştur' }).click()
    for (const n of ['Yamaha CL5', 'Yamaha Rio3224-D2']) await sp.getByRole('button', { name: `${n} ekle`, exact: true }).click()
    await sp.getByRole('button', { name: 'Hazır kayıtlar' }).click()
    await sp.getByRole('link', { name: 'Projeye dön' }).click()
    await sp.getByRole('link', { name: 'Cihazları aç →' }).click()
    await sp.getByRole('tab', { name: 'CL5 1' }).click()
    await sp.mouse.click(5, 300) // tarayıcı sesi ilk tıklamayla açar
    await bar.getByRole('button', { name: 'Başa al' }).waitFor()
    await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Hazır kayıtlar"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 60000 })
    await bar.getByRole('button', { name: 'Başa al' }).click()
    await sp.waitForTimeout(200)
    const db = await peak(3000)
    expect(Math.abs(db + 39) <= 1.5, `intro peak ${db.toFixed(1)} dBFS`)
  })
  await step('sound goes on in the Rio tab', async () => {
    await sp.getByRole('tab', { name: 'Rio3224-D2 1' }).click()
    await sp.waitForTimeout(300)
    const db = await peak()
    expect(db > -60, `Rio tab ${db}`)
  })
  await step('Sahne: a listened wedge on Rio OUT 1 plays; unplugged it is silent', async () => {
    // CH5 → MIX 1 → DANTE 1 → Rio OUTPUT 1 (RM p16 factory patch; the Rio OUTPUT PATCH is empty at the factory)
    await editCl5(`c.dante.outputPatch[1][0] = 1; c.channels.CH5.sends[0].level = 823; c.channels.CH5.sends[0].on = true; c.channels.MIX1.fader = 823; c.channels.MIX1.on = true; c.dante.ha[1][4].gain = 40`)
    await sp.getByRole('tab', { name: 'Sahne', exact: true }).click()
    await sp.getByRole('button', { name: 'Wedge 1 IN', exact: true }).click()
    await sp.getByRole('button', { name: 'Rio3224-D2 1 OUT 1', exact: true }).click()
    await sp.getByRole('button', { name: 'Wedge 1 dinle', exact: true }).click()
    await bar.getByRole('button', { name: 'Sahne' }).click()
    await sp.waitForTimeout(600)
    const on = await peak()
    expect(on > -60, `wedge ${on}`)
    await sp.getByRole('button', { name: 'Rio3224-D2 1 OUT 1', exact: true }).click() // a used jack: the cable comes out
    await sp.waitForTimeout(600)
    const off = await peak()
    expect(off === -Infinity, `unplugged ${off}`)
    await bar.getByRole('button', { name: 'Kulaklık' }).click()
  })
  await step('Wedge 1 dinle on Kulaklık: the stage is heard instead; Kulaklık again', async () => {
    await sp.waitForTimeout(400)
    const phones = await peak()
    expect(phones > -60, `PHONES ${phones}`)
    const listen = sp.getByRole('button', { name: 'Wedge 1 dinle', exact: true })
    expect((await listen.getAttribute('aria-pressed')) === 'false', 'Dinle shows off while on PHONES')
    await listen.click()
    await sp.waitForTimeout(600)
    expect((await bar.getByRole('button', { name: 'Sahne' }).getAttribute('aria-pressed')) === 'true', 'switched to Sahne')
    const db = await peak()
    expect(db === -Infinity, `unplugged wedge listened ${db}`)
    // PA and subs stay listened to: the player's Kulaklık takes you back
    await bar.getByRole('button', { name: 'Kulaklık' }).click()
    await sp.waitForTimeout(600)
    const back = await peak()
    expect(back > -60, `Kulaklık again ${back}`)
  })
  await step('leaving the workspace suspends the sound', async () => {
    await sp.getByRole('link', { name: 'Proje sayfası' }).click()
    await sp.waitForURL(/\/p\//)
    await sp.waitForTimeout(500)
    expect((await sp.evaluate(() => window.__a?.context.state)) === 'suspended', 'context not suspended')
  })
  await step('Yüklediğim sesler: a dropped wav is compressed in the background and plays; paused, the audio rests', async () => {
    const wav = OUT + 'tone.wav'
    execSync(`ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=440:duration=8" -f lavfi -i "sine=frequency=660:duration=8" -filter_complex "[0][1]amerge=inputs=2,volume=0.5" -ar 48000 -c:a pcm_s24le ${wav}`)
    const id = sp.url().match(/\/p\/([^/?#]+)/)[1]
    await sp.goto(`${BASE}/p/${id}/equipment`)
    await sp.getByRole('button', { name: 'Yüklediğim sesler' }).click()
    await sp.locator('input[type=file][aria-label="Dosya ekle"]').setInputFiles(wav)
    await sp.getByRole('group', { name: 'Yüklediğim sesler' }).getByText('tone L').waitFor({ timeout: 30000 })
    const stored = await sp.evaluate(() => new Promise((res) => {
      const req = indexedDB.open('audiovibe-audio')
      req.onsuccess = () => { const g = req.result.transaction('tracks').objectStore('tracks').getAll(); g.onsuccess = () => res(g.result.map((t) => t.codec ?? 'pcm')) }
    }))
    expect(stored.length === 2 && stored.every((c) => c === 'opus'), `stored as ${stored}`)
    await sp.waitForTimeout(1200) // otomatik kayıt (800 ms)
    await sp.goto(`${BASE}/w/${id}`)
    await sp.getByRole('tab', { name: 'CL5 1' }).click()
    await sp.mouse.click(5, 300)
    const ubar = sp.getByRole('region', { name: 'Yüklediğim sesler' })
    await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Yüklediğim sesler"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 30000 })
    await ubar.getByRole('button', { name: 'Başa al' }).click({ timeout: 10000 }).catch(async (e) => { throw new Error(`bar: ${await ubar.textContent()} ${e.message.split('\n')[0]}`) })
    await sp.waitForTimeout(300)
    const db = await peak(2000)
    expect(db > -60, `uploads on PHONES ${db}`)
    await ubar.getByRole('button', { name: 'Duraklat' }).click()
    await sp.waitForFunction(() => window.__a?.context.state === 'suspended', null, { timeout: 15000 })
    await ubar.getByRole('button', { name: 'Oynat' }).click()
    await sp.waitForFunction(() => window.__a?.context.state === 'running', null, { timeout: 5000 })
  })
  await sctx.close()
} else console.log('  skip sound steps (no E2E_OPUS)')

// DAW eklentisi (spec 2026-12-13-daw-eklentisi): sahte hub 8 kanal yollar; ses dosyası gerekmez.
{
  const { startFakeHub } = await import('./fakeHub.mjs')
  let hub = await startFakeHub({ channels: 8 })
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
  const dp = await dctx.newPage()
  dp.on('pageerror', (e) => errors.push(String(e)))
  dp.on('console', (m) => m.type() === 'error' && !/127\.0\.0\.1:474|ERR_CONNECTION_REFUSED/.test(m.text() + (m.location()?.url ?? '')) && errors.push(m.text()))
  await dp.addInitScript(() => {
    const orig = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (dest instanceof AudioDestinationNode && !window.__a) { window.__a = this.context.createAnalyser(); window.__a.fftSize = 4096; orig.call(this, window.__a) }
      return orig.call(this, dest, ...rest)
    }
  })
  const dpeak = () => dp.evaluate(async () => {
    let p = 0
    for (let k = 0; k < 40; k++) { const d = new Float32Array(4096); window.__a?.getFloatTimeDomainData(d); for (const v of d) p = Math.max(p, Math.abs(v)); await new Promise((r) => setTimeout(r, 40)) }
    return p ? 20 * Math.log10(p) : -Infinity
  })
  const dbar = dp.getByRole('region', { name: 'DAW' })
  await step('DAW: the fake plugin connects, 8 channels, Rio IN 1 SIG lights, PHONES hears it', async () => {
    await dp.goto(BASE + '/login')
    await dp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
    await dp.getByRole('link', { name: '+ Yeni proje' }).first().click()
    await dp.getByLabel('Proje adı').fill('DAW denemesi')
    await dp.getByRole('button', { name: 'Oluştur' }).click()
    for (const n of ['Yamaha CL5', 'Yamaha Rio3224-D2']) await dp.getByRole('button', { name: `${n} ekle`, exact: true }).click()
    await dp.getByRole('button', { name: 'DAW', exact: true }).click()
    await dp.getByRole('link', { name: 'Projeye dön' }).click()
    await dp.getByRole('link', { name: 'Cihazları aç →' }).click()
    await dp.getByRole('tab', { name: 'Rio3224-D2 1' }).click()
    await dp.mouse.click(5, 300) // tarayıcı sesi ilk tıklamayla açar
    await dbar.getByText('Bağlı · 8 kanal').waitFor({ timeout: 10000 })
    await dp.locator('[data-led="IN1-SIG"][data-on="true"]').waitFor({ timeout: 5000 })
    expect(await dbar.getByRole('button', { name: 'Oynat' }).count() === 0, 'no player buttons')
    const db = await dpeak()
    expect(db > -60, `PHONES ${db}`)
    await dp.screenshot({ path: OUT + 'daw.png' })
    await dp.getByRole('tab', { name: '+ Cihaz' }).click()
  })
  await step('DAW: the plugin closes → Plugin aranıyor; it comes back → Bağlı', async () => {
    await hub.stop()
    await dbar.getByText('Plugin aranıyor').waitFor({ timeout: 10000 })
    hub = await startFakeHub({ channels: 8, port: 47411 })
    await dbar.getByText('Bağlı · 8 kanal').waitFor({ timeout: 10000 })
  })
  await hub.stop()
  await dctx.close()
}

await step('no console errors', async () => expect(errors.length === 0, errors.join(' | ')))

await browser.close()
server?.kill()
console.log(`\n${pass} pass, ${fails.length} FAIL${fails.length ? ': ' + fails.join(', ') : ''}`)
process.exit(fails.length ? 1 : 0)
