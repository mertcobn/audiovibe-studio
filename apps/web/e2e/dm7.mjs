// DM7 turu (gerçek tarayıcıda): DM7 kataloğda, kaynak Rio'dan gelir (Mert 19 Aralık 2026).
// Ses (aşama 4): kaynak Rio'ya takılı, Dante ile DM7'ye gelir, DM7 Rio'nun head amp'ını açar, PHONES duyulur
// (E2E_OPUS gerekir, panel.mjs gibi). Çalıştırma: node e2e/dm7.mjs (port 5202)
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const BASE = 'http://localhost:5202'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

let pass = 0
const fails = []
async function step(name, fn) {
  try { await fn(); pass++; console.log(`  ok   ${name}`) }
  catch (e) {
    fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message ?? e).split('\n').slice(0, 3).join(' / ')}`)
    await sp?.screenshot({ path: OUT + `dm7-fail-${fails.length}.png` }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5202', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
const sp = await ctx.newPage()
const OPUS = process.env.E2E_OPUS
const withSound = !!(OPUS && existsSync(OPUS))
if (withSound) {
  // Chromium cannot decode AAC: Opus copies of the site's tracks
  await sp.route(/\/audio\/ch\d+\.m4a$/, (r) => r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${r.request().url().match(/(ch\d+)\.m4a$/)[1]}.opus`) }))
  // measures what goes to the computer's speakers
  await sp.addInitScript(() => {
    const orig = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (dest instanceof AudioDestinationNode && !window.__a) { window.__a = this.context.createAnalyser(); window.__a.fftSize = 4096; orig.call(this, window.__a) }
      return orig.call(this, dest, ...rest)
    }
  })
}
const peak = (ms = 1500) => sp.evaluate(async (ms) => {
  let p = 0
  for (let k = 0; k < ms / 40; k++) { const d = new Float32Array(4096); window.__a?.getFloatTimeDomainData(d); for (const v of d) p = Math.max(p, Math.abs(v)); await new Promise((r) => setTimeout(r, 40)) }
  return p ? 20 * Math.log10(p) : -Infinity
}, ms)
const errors = []
sp.on('pageerror', (e) => errors.push(String(e)))
sp.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await step('DM7 + the site\'s sounds, no Rio: nothing is plugged in, the panel does not remark on it', async () => {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('DM7 denemesi')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Yamaha DM7 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Hazır kayıtlar' }).click()
  await sp.waitForTimeout(300)
  expect((await sp.getByText('Rio yok').count()) === 0, 'a remark on the missing Rio')
})
await step('a Rio is added (the source plugs into the Rio)', async () => {
  await sp.getByRole('button', { name: 'Yamaha Rio3224-D ekle', exact: true }).click()
  await sp.waitForTimeout(300)
  expect((await sp.getByText('Rio yok').count()) === 0, 'a remark on the Rio')
})
await step('the DM7 tab opens front and rear', async () => {
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Cihazları aç →' }).click()
  await sp.getByRole('tab', { name: 'DM7 1' }).click()
  await sp.waitForTimeout(800)
  await sp.screenshot({ path: OUT + 'dm7-front.png' })
  await sp.getByRole('button', { name: 'Arka panel' }).click()
  await sp.waitForTimeout(400)
  await sp.screenshot({ path: OUT + 'dm7-rear.png' })
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('CH PARAMETER (RM p.260-265): Pan touched twice opens TO STEREO with ST/LCR and CSR; Delay opens DELAY SCALE', async () => {
  await sp.getByRole('button', { name: 'Ön panel' }).click().catch(() => {})
  const pan = sp.locator('[data-touch="sc-pan"]').first()
  await pan.click(); await pan.click()
  await sp.locator('[data-sheet="cw-tostereo"]').waitFor()
  await sp.locator('[data-screen-btn="cw-lcr-mode"]').click()
  await sp.locator('[data-screen-btn="cw-csr"]').waitFor()
  await sp.screenshot({ path: OUT + 'dm7-tostereo.png' })
  await sp.locator('[data-screen-btn="cw-st-mode"]').click()
  await sp.locator('[data-screen-btn="cw-tostereo-close"]').click()
  const delay = sp.locator('[data-touch="sc-delay"]').first()
  await delay.click(); await delay.click()
  await sp.locator('[data-sheet="cw-delay"]').waitFor()
  await sp.locator('[data-screen-btn="cw-delay-scale"]').click()
  await sp.locator('[data-sheet="delay-scale"]').waitFor()
  await sp.locator('[data-screen-btn="delay-scale-sample"]').click()
  await sp.screenshot({ path: OUT + 'dm7-delayscale.png' })
  await sp.locator('[data-screen-btn="delay-scale-close"]').click()
  await sp.locator('[data-screen-btn="cw-delay-close"]').click()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('a DM7 Control is added under the DM7: at its side, in a tab of its own, in step with it; Remote takes it off the side', async () => {
  await sp.getByRole('tab', { name: 'DM7 1', exact: true }).click()
  await sp.getByRole('tab', { name: /Cihaz/ }).last().click()
  await sp.getByRole('button', { name: 'Yamaha DM7 Control ekle', exact: true }).click()
  expect(await sp.getByRole('button', { name: 'Yamaha DM7 Control ekle', exact: true }).isDisabled(), 'a second one for one DM7')
  await sp.getByRole('tab', { name: 'DM7 1', exact: true }).click()
  await sp.locator('[data-ctl]').waitFor()
  await sp.screenshot({ path: OUT + 'dm7-sidecar.png' })
  await sp.getByRole('tab', { name: 'DM7 Control 1' }).click()
  await sp.locator('[data-key="ctl-dim-a"]').click()
  await sp.locator('[data-key="ctl-assign"]').click()
  await sp.waitForTimeout(300)
  await sp.screenshot({ path: OUT + 'dm7-control.png' })
  await sp.getByRole('button', { name: 'Arka panel' }).click()
  await sp.locator('[data-key="ctl-power"]').click()
  await sp.screenshot({ path: OUT + 'dm7-control-rear.png' })
  await sp.getByRole('tab', { name: 'DM7 1', exact: true }).click()
  expect((await sp.locator('[data-ctl-online]').textContent()) === 'Offline', 'switched off, still Online')
  await sp.getByRole('tab', { name: 'DM7 Control 1' }).click()
  await sp.locator('[data-key="ctl-power"]').click()
  await sp.getByRole('tab', { name: 'DM7 1', exact: true }).click()
  expect((await sp.locator('[data-ctl-online]').textContent()) === 'Online', 'switched on, not Online')
  await sp.screenshot({ path: OUT + 'dm7-control-setup.png' })
  await sp.locator('[data-screen-btn="ctl-mode-1"]').click()
  await sp.locator('[data-ctl]').waitFor({ state: 'detached' })
  await sp.locator('[data-screen-btn="ctl-mode-0"]').click()
  await sp.locator('[data-ctl]').waitFor()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
if (withSound) {
  await step('sound: source → Rio → Dante → DM7 → PHONES (the DM7 opens the Rio head amps)', async () => {
    await sp.getByRole('button', { name: 'Ön panel' }).click().catch(() => {})
    await sp.mouse.click(5, 300) // the browser allows sound after a click
    await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Hazır kayıtlar"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 60000 })
    await sp.waitForTimeout(500)
    const db = await peak(3000)
    expect(db > -60, `PHONES ${db} dBFS`)
  })
}

console.log(errors.length ? `console errors:\n${errors.slice(0, 5).join('\n')}` : 'no console errors')
console.log(`${pass} ok, ${fails.length} fail`)
await browser.close()
server?.kill()
process.exit(fails.length ? 1 : 0)
