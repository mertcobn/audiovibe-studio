// Üçüncü mikser, REC (gerçek tarayıcıda, sesle): Yamaha kaynağı Rio'dan, X32 splitter'dan alır.
// Çalıştırma: E2E_OPUS=<Opus kopyaları> node e2e/rec.mjs  (dev sunucusu yoksa kendisi açar, port 5201)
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
    await sp?.screenshot({ path: OUT + `rec-fail-${fails.length}.png` }).catch(() => {})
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
const bar = sp.getByRole('region', { name: 'Hazır kayıtlar' })
const results = {}


const add = (name) => sp.getByRole('button', { name: `${name} ekle`, exact: true }).click()
async function project(name, devices) {
  await sp.goto(BASE + '/login')
  const preview = sp.getByRole('button', { name: /Önizlemeyi aç/ })
  await preview.or(sp.getByRole('link', { name: '+ Yeni proje' }).first()).first().waitFor()
  if (await preview.isVisible()) await preview.click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill(name)
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Hazır kayıtlar' }).click()
  for (const d of devices) await add(d)
}
async function open() {
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Cihazları aç →' }).click()
}
async function heard(tab, key) {
  await sp.getByRole('tab', { name: tab, exact: true }).click()
  await sp.waitForTimeout(1500)
  await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Hazır kayıtlar"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 90000 })
  await bar.getByRole('button', { name: 'Başa al' }).click()
  await sp.waitForTimeout(3000)
  const db = await peak(4000)
  results[key] = db
  await sp.screenshot({ path: OUT + `rec-${key}.png` })
  expect(db > -60, `${tab} ${db}`)
}

await step('CL5 + Rio, X32, X32: two splitters come by themselves, a fourth mixer cannot be added', async () => {
  await project('REC X32', ['Yamaha CL5', 'Yamaha Rio3224-D', 'Behringer X32', 'Behringer X32'])
  expect(await sp.getByRole('button', { name: 'Yamaha DM7 ekle', exact: true }).isDisabled(), 'fourth mixer')
  await sp.screenshot({ path: OUT + 'rec-setup.png', fullPage: true })
  await open()
  await sp.getByRole('tab', { name: 'Splitter 2' }).or(sp.getByRole('tab', { name: 'Analog splitter 32 2' })).first().waitFor()
  expect((await sp.getByRole('tab', { name: 'X32 2' }).textContent()).includes('REC'), 'REC on the third tab')
})
await step('FOH CL5, MON X32 and REC X32 all hear the source', async () => {
  await heard('CL5 1', 'cl5-foh')
  await heard('X32 1', 'x32-mon')
  await heard('X32 2', 'x32-rec')
  expect((await bar.getByRole('button', { name: 'REC' }).getAttribute('aria-pressed')) === 'true', 'REC picked')
})
await step('Sahne: REC at the left side of the stage', async () => {
  await sp.getByRole('tab', { name: 'Sahne', exact: true }).click()
  await sp.locator('[data-plate="x32-2"][data-at="rec"]').waitFor()
  await sp.screenshot({ path: OUT + 'rec-stage.png' })
})
for (const [rec, model, key] of [['DM7 1', 'Yamaha DM7', 'dm7-rec'], ['PM7 1', 'Yamaha RIVAGE PM7', 'pm7-rec'], ['CL5 3', 'Yamaha CL5', 'cl5-rec']]) {
  await step(`two CL5s and ${model} as REC: it hears the Rio, no splitter`, async () => {
    await project(`REC ${model}`, ['Yamaha CL5', 'Yamaha CL5', 'Yamaha Rio3224-D', model])
    await open()
    await heard('CL5 1', `${key}-foh`)
    await sp.getByRole('tab', { name: rec, exact: true }).click()
    await bar.getByRole('button', { name: 'REC' }).click()
    await heard(rec, key)
    expect(await sp.getByRole('tab', { name: /plitter/ }).count() === 0, 'no splitter')
  })
}
await step('three CL5s on the stage: the monitor CL5\'s PA still plays while the REC tab is open', async () => {
  await sp.getByRole('tab', { name: 'Sahne', exact: true }).click()
  for (const [pa, out] of [['PA L', 'OMNI OUT 7'], ['PA R', 'OMNI OUT 8']]) {
    await sp.getByRole('button', { name: `${pa} IN`, exact: true }).click()
    await sp.getByRole('button', { name: `CL5 2 ${out}`, exact: true }).click()
  }
  await bar.getByRole('button', { name: 'Sahne' }).click()
  await heard('CL5 2', 'cl5-stage-mon')
  // FOH is the other console here, the monitor one the extra
  await heard('CL5 3', 'cl5-stage-rec')
  expect((await bar.getByRole('button', { name: 'Sahne' }).getAttribute('aria-pressed')) === 'true', 'stage heard')
  expect(Math.abs(results['cl5-stage-rec'] - results['cl5-stage-mon']) < 3, 'same level from the REC tab')
  // the PAs unplugged: nothing else was playing
  await sp.getByRole('tab', { name: 'Sahne', exact: true }).click()
  for (const out of ['OMNI OUT 7', 'OMNI OUT 8']) await sp.getByRole('button', { name: `CL5 2 ${out}`, exact: true }).click()
  await sp.waitForTimeout(800)
  const off = await peak()
  results.unplugged = off
  expect(off === -Infinity || off < -90, `unplugged ${off}`)
})

// Mert, 30 Aralık 2026: "rio dinlemeyi seçince ekran siyah olmasın, en son hangi mixerdeyse o kalsın"
const RIO_PHONES = 'Rio3224-D3 1 PHONES'
const drawn = async (type) => {
  await sp.locator(`.${type}-root`).first().waitFor({ timeout: 20000 })
  for (const other of ['pm7', 'dm7', 'cl5'].filter((x) => x !== type)) expect(await sp.locator(`.${other}-root`).count() === 0, `${other} drawn too`)
}
const pressed = async (name) => (await bar.getByRole('button', { name, exact: true }).getAttribute('aria-pressed')) === 'true'
await step('PM7, DM7, CL5 and a Rio3224-D3: its PHONES picked, the CL5 on screen stays drawn', async () => {
  await project('Rio PHONES', ['Yamaha RIVAGE PM7', 'Yamaha DM7', 'Yamaha CL5', 'Yamaha RPio622', 'Yamaha Rio3224-D3'])
  await open()
  await sp.getByRole('tab', { name: 'CL5 1', exact: true }).click()
  await drawn('cl5')
  await bar.getByRole('button', { name: RIO_PHONES, exact: true }).click()
  await sp.waitForTimeout(1500)
  await sp.screenshot({ path: OUT + 'rec-rio-phones-cl5.png' })
  // GEÇİCİ: resim günlükten okunur
  for (const l of (await sp.screenshot({ type: 'jpeg', quality: 80 })).toString('base64').match(/.{1,4000}/g)) console.log(`@@IMG ${l}`)
  await drawn('cl5')
  expect(await pressed(RIO_PHONES), 'the Rio is the one heard')
})
await step('the Rio still heard: every mixer tab opened is drawn, also after a reload; REC brings the CL5 back', async () => {
  for (const [tab, type] of [['DM7 1', 'dm7'], ['PM7 1', 'pm7'], ['CL5 1', 'cl5'], ['DM7 1', 'dm7']]) {
    await sp.getByRole('tab', { name: tab, exact: true }).click()
    await drawn(type)
    expect(await pressed(RIO_PHONES), `the Rio is the one heard on ${tab}`)
    await sp.screenshot({ path: OUT + `rec-rio-phones-tab-${type}.png` })
  }
  await sp.waitForTimeout(3000) // saved
  await sp.reload()
  await drawn('dm7')
  expect(await pressed(RIO_PHONES), 'the Rio is the one heard after a reload')
  await bar.getByRole('button', { name: 'REC', exact: true }).click()
  await drawn('cl5')
  expect(await pressed('REC'), 'REC picked')
})

console.log(JSON.stringify(results))
console.log(errors.length ? `console errors:\n${errors.slice(0, 5).join('\n')}` : 'no console errors')
console.log(`${pass} ok, ${fails.length} fail`)
await browser.close()
server?.kill()
process.exit(fails.length ? 1 : 0)
