// RPio622 turu (gerçek tarayıcıda): kaynak RPio622'ye takılı, TWINLANe ile PM7'ye gelir, PM7 head amp'ını açar, PHONES
// duyulur; PATCH ve SYSTEM CONFIG rack'i gösterir. Ses için E2E_OPUS gerekir (panel.mjs gibi). Çalıştırma: node e2e/rpio622.mjs (port 5204)
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const BASE = 'http://localhost:5204'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

let pass = 0
const fails = []
async function step(name, fn) {
  try { await fn(); pass++; console.log(`  ok   ${name}`) }
  catch (e) {
    fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message ?? e).split('\n').slice(0, 3).join(' / ')}`)
    await sp?.screenshot({ path: OUT + `rpio622-fail-${fails.length}.png` }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5204', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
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

const tab = (name) => sp.getByRole('tab', { name }).click().then(() => sp.waitForTimeout(700))
const lit = (id) => sp.locator(`[data-led="${id}"]`).first().getAttribute('data-on')

await step('PM7 + RPio622 + the site\'s sounds: no "Rio yok", the source is in the RPio622', async () => {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('RPio622 denemesi')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Yamaha RIVAGE PM7 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Yamaha RPio622 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Hazır kayıtlar' }).click()
  await sp.waitForTimeout(300)
  expect((await sp.getByText('PM7 1: Rio yok').count()) === 0, 'warning shown')
})
await step('its tab opens front and rear, 26 plugs in RY 1 and 2', async () => {
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Cihazları aç →' }).click()
  await tab('PM7 1')
  await tab('RPio622 1')
  await sp.locator('.rp622 [data-jack]').first().waitFor({ state: 'attached' })
  expect((await sp.locator('.rp622 [data-jack]').count()) === 96, 'not 96 connectors')
  expect((await sp.locator('.rp622 .rio-plug').count()) === 26, `${await sp.locator('.rp622 .rio-plug').count()} plugs`)
  await sp.screenshot({ path: OUT + 'rpio622-front.png' })
  await sp.getByRole('button', { name: 'Arka panel' }).click()
  await sp.waitForTimeout(400)
  await sp.screenshot({ path: OUT + 'rpio622-rear.png' })
  await sp.getByRole('button', { name: 'Ön panel' }).click()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('PM7: PATCH has the ports of M1, SYSTEM CONFIG the rack', async () => {
  await tab('PM7 1')
  const c = sp.locator('[data-bay-screen="c"]')
  await c.locator('[data-btn="open|c|patch"]').first().click()
  await sp.waitForTimeout(400)
  await sp.screenshot({ path: OUT + 'rpio622-patch.png' })
  expect(/M1/.test(await c.textContent()), 'no M1 in PATCH')
  await c.locator('[data-btn="open|c|patch"]').first().click()
  await c.locator('[data-btn="open|c|setup"]').first().click()
  await c.locator('[data-btn="page|setup/config"]').first().click()
  await c.locator('[data-rack="M1"]').waitFor()
  await sp.screenshot({ path: OUT + 'rpio622-config.png' })
  await c.locator('[data-btn^="close"]').first().click()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
if (withSound) {
  await step('sound: source → RPio622 → TWINLANe → PM7 → PHONES', async () => {
    await sp.mouse.click(5, 300)
    await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Hazır kayıtlar"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 60000 })
    await sp.waitForTimeout(500)
    const db = await peak(3000)
    expect(db > -60, `PHONES ${db} dBFS`)
  })
  await step('SIG lamps of the inputs and of OUTPUT 15 (STEREO A L in the opening patch) light', async () => {
    await tab('RPio622 1')
    const seen = new Set()
    for (let k = 0; k < 40; k++) { for (const id of ['IN1-SIG', 'OUT15-SIG']) if ((await lit(id)) === 'true') seen.add(id); await sp.waitForTimeout(100) }
    await sp.screenshot({ path: OUT + 'rpio622-playing.png' })
    expect(seen.size === 2, `lit: ${[...seen]}`)
  })
  await step('both power switches off: PHONES is silent, every lamp dark', async () => {
    for (const p of ['A', 'B']) await sp.locator(`.rp622 [data-key="power-${p}"]`).first().click()
    await sp.waitForTimeout(1200)
    expect((await sp.locator('.rp622 [data-led][data-on="true"]').count()) === 0, 'a lamp is lit')
    const db = await peak(1000)
    expect(db < -60, `PHONES ${db} dBFS`)
  })
}

// Mert, 30 Aralık 2026: PM7 ile RPio622 ikisi de ekliyse ses RPio622'den gelir; Rio önce eklenmiş olsa da
// the box's own drawing first (the page is busy playing), then its plugs
const plugs = async (name, want) => {
  await tab(name)
  await sp.waitForFunction(([label, n]) => {
    const here = document.querySelector('[role=tab][aria-selected=true]')?.textContent?.includes(label)
    return here && document.querySelectorAll('[data-jack]').length > 40 && document.querySelectorAll('.rio-plug').length === n
  }, [name, want], { timeout: 15000 }).catch(() => {})
  return sp.locator('.rio-plug').count()
}
const devices = () => sp.getByRole('link', { name: 'Cihazları aç →' }).click()
const loud = async (what) => {
  if (!withSound) return
  await sp.mouse.click(5, 300)
  await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Hazır kayıtlar"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 60000 })
  await sp.waitForTimeout(800)
  const db = await peak(3000)
  expect(db > -60, `${what}: PHONES ${db} dBFS`)
}
const config = async () => {
  await tab('PM7 1')
  const c = sp.locator('[data-bay-screen="c"]')
  const page = c.locator('[data-btn="page|setup/config"]').first()
  const open = c.locator('[data-btn="open|c|setup"]').first()
  await open.waitFor() // never coming was a real fault (black console, ui/lazyView.tsx), not a slow machine
  // closing SYSTEM CONFIG goes back to SETUP, which the console keeps open: SETUP pressed then closes it
  for (let k = 0; k < 4 && !(await page.waitFor({ timeout: 1500 }).then(() => true, () => false)); k++) await open.click()
  await page.click({ timeout: 5000 })
  await sp.waitForTimeout(400)
  return c
}
await step('PM7 + Rio3224-D3, the console opened and touched: the source plays from the Rio', async () => {
  await sp.goto(BASE + '/panel')
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('Rio ve RPio622')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Yamaha RIVAGE PM7 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Yamaha Rio3224-D3 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Hazır kayıtlar' }).click()
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await devices()
  const c = await config()
  expect((await c.locator('[data-rack="M1"]').count()) === 0, 'a rack in M1 already')
  await c.locator('[data-btn^="close"]').first().click()
  await loud('Rio')
  expect((await plugs('Rio3224-D3 1', 26)) === 26, 'not 26 plugs in the Rio')
  await sp.waitForTimeout(1800)
})
await step('RPio622 added after them: it is in M1 by itself, the 26 plugs move into it, PHONES still sounds', async () => {
  await sp.locator('[data-tab="add"]').click()
  await sp.getByRole('button', { name: 'Yamaha RPio622 ekle', exact: true }).click()
  await sp.waitForTimeout(400)
  if (!(await sp.locator('[data-tab="pm7-1"]').count())) await devices()
  const c = await config()
  await c.locator('[data-rack="M1"]').waitFor({ timeout: 5000 }).catch(() => { throw new Error('no RPio622 in M1') })
  await sp.screenshot({ path: OUT + 'rpio622-m1.png' })
  await c.locator('[data-btn^="close"]').first().click()
  await loud('RPio622')
  const n = [await plugs('RPio622 1', 26), await plugs('Rio3224-D3 1', 0)]
  expect(n.join() === '26,0', `plugs: RPio622, Rio = ${n}`)
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
console.log(errors.length ? `console errors:\n${errors.slice(0, 5).join('\n')}` : 'no console errors')
console.log(`${pass} ok, ${fails.length} fail`)
await browser.close()
server?.kill()
process.exit(fails.length ? 1 : 0)
