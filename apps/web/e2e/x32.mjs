// X32 turu (gerçek tarayıcıda, sesle): Rio'suz proje, kaynak doğrudan X32'nin girişlerine.
// Çalıştırma: E2E_OPUS=<Opus kopyaları> node e2e/x32.mjs  (dev sunucusu yoksa kendisi açar, port 5201)
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const BASE = 'http://localhost:5201'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const OPUS = process.env.E2E_OPUS
if (!OPUS) { console.log('E2E_OPUS yok'); process.exit(1) }

let pass = 0
const fails = []
async function step(name, fn) {
  try { await fn(); pass++; console.log(`  ok   ${name}`) }
  catch (e) {
    fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message ?? e).split('\n').slice(0, 3).join(' / ')}`)
    await sp?.screenshot({ path: OUT + `x32-fail-${fails.length}.png` }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5201', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
const sp = await ctx.newPage()
const errors = []
sp.on('pageerror', (e) => errors.push(String(e)))
sp.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await sp.route(/\/audio\/ch\d+\.m4a$/, (r) => r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${r.request().url().match(/(ch\d+)\.m4a$/)[1]}.opus`) }))
await sp.addInitScript(() => {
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
const bar = sp.getByRole('region', { name: 'Sitenin sesleri' })
const results = {}

await step('X32 + 2 PA + the site\'s sounds: the source plugs into X32 IN 1-26; PHONES plays', async () => {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('X32 denemesi')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Behringer X32 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Sitenin sesleri' }).click()
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
  await sp.getByRole('tab', { name: 'Sahne', exact: true }).click()
  await sp.getByRole('button', { name: 'PA ekle', exact: true }).click()
  await sp.getByRole('dialog', { name: 'PA türü' }).getByRole('button', { name: 'Line array' }).click()
  await sp.getByRole('tab', { name: 'X32 1' }).click()
  await sp.getByRole('button', { name: 'MUTE 01' }).waitFor()
  await sp.mouse.click(5, 300)
  await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Sitenin sesleri"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 90000 })
  await bar.getByRole('button', { name: 'Başa al' }).click()
  await sp.waitForTimeout(4000)
  const db = await peak(4000)
  results.phones = db
  await sp.screenshot({ path: OUT + 'x32-front.png' })
  expect(db > -60, `PHONES ${db}`)
})
await step('MUTE MAIN silences the PHONES (the monitor hears the main bus)', async () => {
  await sp.getByRole('button', { name: 'MUTE MAIN' }).click()
  await sp.waitForTimeout(400)
  const db = await peak()
  results.muted = db
  expect(db === -Infinity || db < -90, `muted ${db}`)
  await sp.getByRole('button', { name: 'MUTE MAIN' }).click()
})
await step('the rear: IN 1 is plugged, a PA on OUT 16 / OUT 15 is heard on Sahne', async () => {
  await sp.getByRole('tab', { name: 'Sahne', exact: true }).click()
  for (const [pa, out] of [['PA L', 'OUT 16'], ['PA R', 'OUT 15']]) {
    // keyboard: the flown array's item is tall (its jack is on the floor), its middle is empty air
    await sp.getByRole('button', { name: pa, exact: true }).press('Enter')
    const pick = sp.getByRole('region', { name: `${pa} IN` }).getByRole('button', { name: `X32 1 ${out}`, exact: true })
    expect((await pick.textContent()).includes('Main'), `${out} shows the Main bus: ${await pick.textContent()}`)
    await pick.click()
    await sp.getByRole('button', { name: 'Kapat' }).click()
  }
  expect(await sp.locator('[data-cable="pa-1:IN"]').count() === 1, 'PA L cable on the floor')
  await sp.getByRole('tab', { name: 'X32 1' }).click()
  await sp.getByRole('button', { name: 'Arka panel' }).click()
  await sp.waitForTimeout(400)
  await sp.screenshot({ path: OUT + 'x32-rear.png' })
  await bar.getByRole('button', { name: 'Sahne' }).click()
  await sp.waitForTimeout(800)
  const db = await peak()
  results.stage = db
  expect(db > -60, `PA ${db}`)
  await sp.getByRole('button', { name: 'Ön panel' }).click()
})
await step('ROUTING: OUT 15/16 patched to OFF silence the PAs; back to Main L/R they play', async () => {
  await sp.getByRole('button', { name: 'ROUTING', exact: true }).click()
  await sp.getByRole('button', { name: 'PAGE RIGHT' }).click()
  const enc = (n) => sp.getByRole('button', { name: `ENCODER ${n}`, exact: true })
  // out 1-16 (UM 7.4.2): 1st encoder the output, 3rd the category, 4th the source, its push connects
  const row = async (r) => {
    await enc(1).focus()
    for (let i = 0; i < 20; i++) await sp.keyboard.press('ArrowDown')
    for (let i = 0; i < r; i++) await sp.keyboard.press('ArrowUp')
  }
  for (const r of [14, 15]) {
    await row(r)
    await enc(3).focus()
    await sp.keyboard.press('ArrowDown')
    await enc(4).focus()
    await sp.keyboard.press('Enter')
  }
  await sp.waitForTimeout(600)
  const off = await peak()
  results.routedOff = off
  expect(off === -Infinity || off < -90, `routed off ${off}`)
  for (const [r, n] of [[14, 0], [15, 1]]) {
    await row(r)
    await enc(3).focus()
    await sp.keyboard.press('ArrowUp')
    await enc(4).focus()
    for (let i = 0; i < n; i++) await sp.keyboard.press('ArrowUp')
    await sp.keyboard.press('Enter')
  }
  await sp.waitForTimeout(600)
  const on = await peak()
  results.routedOn = on
  await sp.screenshot({ path: OUT + 'x32-routing.png' })
  expect(on > -60, `routed back ${on}`)
  await sp.getByRole('button', { name: 'HOME', exact: true }).click()
})
await step('a change on the console is kept after a reload', async () => {
  await bar.getByRole('button', { name: 'Kulaklık' }).click()
  await sp.getByRole('button', { name: 'MUTE 05' }).click()
  await sp.waitForTimeout(4000)
  await sp.reload()
  await sp.getByRole('button', { name: 'MUTE 05' }).waitFor({ timeout: 20000 })
  expect((await sp.getByRole('button', { name: 'MUTE 05' }).getAttribute('aria-pressed')) === 'true', 'MUTE 05 not kept')
})

console.log(JSON.stringify(results))
console.log(errors.length ? `console errors:\n${errors.slice(0, 5).join('\n')}` : 'no console errors')
console.log(`${pass} ok, ${fails.length} fail`)
await browser.close()
server?.kill()
process.exit(fails.length ? 1 : 0)
