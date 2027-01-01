// DAW gain turu (gerçek tarayıcıda): CL5, DM7 ve PM7 sitenin sesleriyle açılıp kaydedilir, kaynak DAW'a çevrilir;
// sahte eklentinin tonu PHONES'ta yeni bir DAW projesindekiyle aynı seviyede duyulmalı, kanalın [ON] tuşu susturmalı.
// Çalıştırma: node e2e/dawgain.mjs  (dev sunucusu yoksa kendisi açar, port 5201; ses dosyası gerekmez)
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { startFakeHub } from './fakeHub.mjs'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const BASE = 'http://localhost:5201'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5201', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}
const hub = await startFakeHub({ channels: 1 })
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
let fails = 0
// `on`: the [ON] key of the channel the DAW's first track reaches, `next`: the one beside it (an edit, so that the console is saved);
// a key's name where the drawing has them (a change of the canvas does not move those), else the place on the page
const MIXERS = [
  { add: 'Yamaha CL5', tab: 'CL5 1', on: [337, 605], next: [358, 605] },
  { add: 'Yamaha DM7', tab: 'DM7 1', on: [650, 627], next: [626, 627] },
  { add: 'Yamaha RIVAGE PM7', tab: 'PM7 1', on: 'on-l-1', next: 'on-l-2' },
]

/** The DAW's 1 kHz as heard (dB peak) in a new project; `site`: opened and saved with the site's sounds first. */
async function run({ add, tab, on, next }, site) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
  const sp = await ctx.newPage()
  await sp.addInitScript(() => {
    const orig = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dest, ...rest) {
      if (dest instanceof AudioDestinationNode && !window.__a) { window.__a = this.context.createAnalyser(); window.__a.fftSize = 8192; orig.call(this, window.__a) }
      return orig.call(this, dest, ...rest)
    }
  })
  const press = (key) => (typeof key === 'string' ? sp.locator(`[data-key="${key}"]`).click() : sp.mouse.click(...key))
  const heard = async () => {
    await sp.waitForTimeout(1500)
    return sp.evaluate(() => { const d = new Float32Array(8192); window.__a?.getFloatTimeDomainData(d); return Math.round(20 * Math.log10(Math.max(1e-6, ...d.map(Math.abs))) * 10) / 10 })
  }
  try {
    await sp.goto(BASE + '/login')
    await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
    await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
    await sp.getByLabel('Proje adı').fill('DAW gain')
    await sp.getByRole('button', { name: 'Oluştur' }).click()
    await sp.getByRole('button', { name: `${add} ekle`, exact: true }).click()
    await sp.getByRole('button', { name: 'Yamaha Rio3224-D ekle', exact: true }).click()
    const source = (name) => sp.getByRole('button', { name, exact: true }).click()
    const open = async () => {
      await sp.getByRole('link', { name: 'Projeye dön' }).click()
      await sp.getByRole('link', { name: 'Cihazları aç →' }).click()
      await sp.getByRole('tab', { name: tab }).click()
      await sp.waitForTimeout(3500)
    }
    await source(site ? 'Hazır kayıtlar' : 'DAW')
    await open()
    if (site) {
      await press(next)
      await sp.waitForTimeout(2500) // saved
      await sp.getByRole('link', { name: 'Proje sayfası' }).click()
      await sp.goto(sp.url().split('?')[0] + '/equipment')
      await source('DAW')
      await open()
    }
    await sp.mouse.click(5, 300)
    await sp.getByText(/Bağlı/).first().waitFor({ timeout: 20000 })
    const level = await heard()
    await sp.screenshot({ path: `${OUT}dawgain-${tab.slice(0, 3)}-${site ? 'site' : 'new'}.png` })
    if (!site) return { level }
    await press(on)
    return { level, muted: await heard() }
  } catch (e) {
    await sp.screenshot({ path: `${OUT}dawgain-fail-${tab.slice(0, 3)}.png` }).catch(() => {})
    throw e
  } finally { await ctx.close() }
}
for (const m of MIXERS) {
  try {
    const fresh = await run(m, false)
    const was = await run(m, true)
    const ok = fresh.level > -60 && Math.abs(was.level - fresh.level) < 1 && was.muted < -90
    if (!ok) fails++
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m.tab}: new DAW project ${fresh.level} dB, switched from the site's sounds ${was.level} dB, [ON] off ${was.muted} dB`)
  } catch (e) { fails++; console.log(`  FAIL ${m.tab} ${String(e).split('\n')[0]}`) }
}
await browser.close()
await hub.stop()
server?.kill()
process.exit(fails ? 1 : 0)
