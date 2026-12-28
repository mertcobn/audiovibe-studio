// Rio menüleri turu (gerçek tarayıcıda, İŞ 2, 28 Aralık 2026): CL5 + Rio3224-D3 + Rio3224-D2 ve sitenin sesleri.
// Menülere tuşlarla ve fareyle girer, değer değiştirir, çıkar; ayarlar sayfa yenilenince kalır; D3'te çevrilen
// gain CL5'e gider (yenilenince CL5 Rio'ya kendi head amp'ını yazar, değer yine aynıysa CL5 almıştır);
// D2 CL5'in ağındayken HA READ ONLY (OM p.20) ve Shift + tık ile panel kilidi (OM p.24).
// Çalıştırma: node e2e/rio.mjs (port 5203)
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const BASE = 'http://localhost:5203'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

let pass = 0
const fails = []
let sp
async function step(name, fn) {
  try { await fn(); pass++; console.log(`  ok   ${name}`) }
  catch (e) {
    fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message ?? e).split('\n').slice(0, 3).join(' / ')}`)
    await sp?.screenshot({ path: OUT + `rio-fail-${fails.length}.png` }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5203', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
sp = await ctx.newPage()
const errors = []
sp.on('pageerror', (e) => errors.push(String(e)))

/** The saved settings of the project's device of `type` (device state is stored gzip-packed: "gz1:" + base64). */
const saved = (type) => sp.evaluate(async (type) => {
  const open = async (v) => {
    if (typeof v !== 'string' || !v.startsWith('gz1:')) return v
    const bytes = Uint8Array.from(atob(v.slice(4)), (c) => c.charCodeAt(0))
    return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text())
  }
  for (const [k, raw] of Object.entries(localStorage)) {
    if (!k.startsWith('av.ws.')) continue
    const ws = JSON.parse(raw)
    const d = ws.devices?.find((x) => x.type === type)
    if (d) return (await open(ws.deviceState))?.[d.id] ?? null
  }
  return null
}, type)
const tab = async (name) => { await sp.getByRole('tab', { name, exact: true }).click(); await sp.waitForTimeout(700) }
const lcd = () => sp.locator('.riod3-root [data-display]').textContent()
const d3key = async (k, n = 1) => { await sp.locator('svg.riod3-front').focus(); for (let i = 0; i < n; i++) await sp.keyboard.press(k) }
const SAVE = 4000 // otomatik kayıt en geç 2 sn, CL5 kaydı 1,5 sn; CI yükü için pay

await step('project: CL5, Rio3224-D3, Rio3224-D2 and the site\'s sounds', async () => {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('Rio menüleri')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  for (const n of ['Yamaha CL5', 'Yamaha Rio3224-D3', 'Yamaha Rio3224-D2']) await sp.getByRole('button', { name: `${n} ekle`, exact: true }).click()
  await sp.getByRole('button', { name: 'Sitenin sesleri' }).click()
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
  await tab('CL5 1')
  await sp.locator('.cl5-root').waitFor()
})

let before
await step('D3: PHONES/METER → METER IN, the switch opens the edit screen, turning sets GAIN, Back returns (RM p.26)', async () => {
  await tab('Rio3224-D3 1')
  await sp.locator('.riod3-root [data-control="power"][data-on="true"]').waitFor()
  await sp.waitForTimeout(SAVE) // the CL5 has sent its head amps
  before = (await saved('rio3224d3')).ha[0].gain
  await d3key('p', 2)
  expect(/IN/.test(await lcd()), `METER IN shown: ${await lcd()}`)
  await d3key('Enter')
  expect(/GAIN/.test(await lcd()), `edit screen: ${await lcd()}`)
  await d3key('ArrowUp', 5)
  await sp.waitForTimeout(SAVE)
  const after = (await saved('rio3224d3')).ha[0].gain
  expect(after === Math.min(66, before + 5), `GAIN ${before} → ${after}`)
  await d3key('Backspace')
  expect(!/GAIN/.test(await lcd()), 'back on METER IN')
  await sp.screenshot({ path: OUT + 'rio-d3-meter.png' })
})

await step('D3: the gain set on its panel is the CL5\'s too (after reload the CL5 writes its own back: still the same)', async () => {
  await sp.reload()
  await tab('CL5 1')
  await sp.locator('.cl5-root').waitFor()
  await tab('Rio3224-D3 1')
  await sp.waitForTimeout(SAVE)
  const g = (await saved('rio3224d3')).ha[0].gain
  expect(g === Math.min(66, before + 5), `after reload GAIN ${g}, expected ${before + 5}`)
})

await step('D3: MENU/HOME → SETUP → FAN SPEED HIGH, kept after reload (RM p.20)', async () => {
  await d3key('m')
  await d3key('Enter') // SETUP
  await d3key('ArrowUp', 3) // UNIT ID → START UP → SEC.PORT → FAN SPEED
  expect(/FAN/.test(await lcd()), `FAN SPEED page: ${await lcd()}`)
  await d3key('Enter')
  await d3key('ArrowUp')
  await d3key('Enter')
  await sp.waitForTimeout(SAVE)
  expect((await saved('rio3224d3')).setup.fanSpeed === 1, 'FAN SPEED saved as HIGH')
  await d3key('m') // home
})

await step('D2: on the CL5\'s network it shows HA READ ONLY and its panel cannot turn the gain (OM p.20)', async () => {
  await tab('Rio3224-D2 1')
  await sp.locator('.riod2-root [data-icon="ha-read-only"]').waitFor()
  const g = (await saved('rio3224d2'))?.ha?.[0]?.gain
  await sp.locator('svg.riod2-front').focus()
  await sp.keyboard.press('ArrowRight') // shows the cursor
  for (let i = 0; i < 3; i++) await sp.keyboard.press('ArrowUp')
  await sp.waitForTimeout(SAVE)
  expect((await saved('rio3224d2'))?.ha?.[0]?.gain === g, 'gain unchanged while HA READ ONLY')
})

await step('D2: the MENU label goes through the menus to SETUP; FAN SPEED HIGH is set with the switch and kept (OM p.18-19)', async () => {
  const menu = sp.locator('.riod2-root [data-control="menu"]')
  for (let i = 0; i < 6; i++) { await menu.click(); await sp.waitForTimeout(80) }
  expect(/UNIT ID/.test(await sp.locator('.riod2-root [data-display]').textContent()), 'SETUP menu shown')
  await sp.locator('svg.riod2-front').focus()
  for (let i = 0; i < 3; i++) await sp.keyboard.press('ArrowRight') // UNIT ID → … → FAN SPEED
  await sp.keyboard.press('ArrowUp')
  await sp.keyboard.press('Enter')
  await sp.waitForTimeout(SAVE)
  expect((await saved('rio3224d2')).setup.fanSpeed === 1, 'FAN SPEED saved as HIGH')
  await sp.reload()
  await tab('Rio3224-D2 1')
  await sp.waitForTimeout(1000)
  expect((await saved('rio3224d2')).setup.fanSpeed === 1, 'FAN SPEED still HIGH after reload')
})

await step('D2: Shift + click holds ◄, ► and the encoder; after 3 s the panel locks, and again unlocks (OM p.24)', async () => {
  const ctl = (id) => sp.locator(`.riod2-root [data-control="${id}"]`)
  const hold3 = async () => {
    for (const id of ['dec', 'inc', 'encoder']) await ctl(id).click({ modifiers: ['Shift'] })
    await sp.waitForTimeout(3600)
    for (const id of ['dec', 'inc', 'encoder']) await ctl(id).click()
    await sp.waitForTimeout(SAVE)
  }
  await hold3()
  expect((await saved('rio3224d2')).panelLock === true, 'panel locked')
  await sp.locator('.riod2-root [data-icon="panel-lock"]').waitFor()
  await hold3()
  expect((await saved('rio3224d2')).panelLock === false, 'panel unlocked')
})

await step('no page errors', async () => expect(errors.length === 0, errors.join(' | ')))

await browser.close()
if (server) process.kill(-server.pid, 'SIGTERM') || server.kill()
console.log(`\n${pass} passed, ${fails.length} failed`)
process.exit(fails.length ? 1 : 0)
