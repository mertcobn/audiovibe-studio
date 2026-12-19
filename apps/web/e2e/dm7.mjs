// DM7 turu (gerçek tarayıcıda): DM7 kataloğda, kaynak Rio'dan gelir (Mert 19 Aralık 2026); Rio yoksa uyarı.
// Ses (Rio → Dante → DM7) aşama 4'te bu tura eklenir. Çalıştırma: node e2e/dm7.mjs (port 5202)
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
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
const errors = []
sp.on('pageerror', (e) => errors.push(String(e)))
sp.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await step('DM7 + the site\'s sounds, no Rio: nothing is plugged in, the panel says "Rio yok"', async () => {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('DM7 denemesi')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Yamaha DM7 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Sitenin sesleri' }).click()
  await sp.getByText('DM7 1: Rio yok').first().waitFor()
})
await step('with a Rio the warning goes away (the source plugs into the Rio)', async () => {
  await sp.getByRole('button', { name: 'Yamaha Rio3224-D ekle', exact: true }).click()
  await sp.waitForTimeout(300)
  expect((await sp.getByText('DM7 1: Rio yok').count()) === 0, 'warning still shown')
})
await step('the DM7 tab opens front and rear', async () => {
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
  await sp.getByRole('tab', { name: 'DM7 1' }).click()
  await sp.waitForTimeout(800)
  await sp.screenshot({ path: OUT + 'dm7-front.png' })
  await sp.getByRole('button', { name: 'Arka panel' }).click()
  await sp.waitForTimeout(400)
  await sp.screenshot({ path: OUT + 'dm7-rear.png' })
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})

console.log(errors.length ? `console errors:\n${errors.slice(0, 5).join('\n')}` : 'no console errors')
console.log(`${pass} ok, ${fails.length} fail`)
await browser.close()
server?.kill()
process.exit(fails.length ? 1 : 0)
