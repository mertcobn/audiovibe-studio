// X32 + DAW turu (gerçek tarayıcıda): sahte eklenti hub'ı çok tonlu sinyal yollar; MUTE, GAIN, HCut, RTA duyulan seste ölçülür.
// Çalıştırma: node e2e/x32daw.mjs  (dev sunucusu yoksa kendisi açar, port 5201; ses dosyası gerekmez)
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

let pass = 0
const fails = []
async function step(name, fn) {
  try { await fn(); pass++; console.log(`  ok   ${name}`) }
  catch (e) {
    fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message ?? e).split('\n').slice(0, 3).join(' / ')}`)
    await sp?.screenshot({ path: OUT + `x32daw-fail-${fails.length}.png` }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }
async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5201', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}
const TONES = [100, 300, 1000, 3000, 10000]
const hub = await startFakeHub({ channels: 1, tones: TONES })
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: process.env.X32_PAGES ? 4 : 1, locale: 'tr-TR' })
const sp = await ctx.newPage()
const errors = []
sp.on('pageerror', (e) => errors.push(String(e)))
await sp.addInitScript(() => {
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__a) {
      window.__a = this.context.createAnalyser(); window.__a.fftSize = 8192; window.__a.smoothingTimeConstant = 0; orig.call(this, window.__a)
    }
    return orig.call(this, dest, ...rest)
  }
})
/** The level heard at each tone (dB; the analyser's own scale). */
const heard = async (wait = 900) => {
  await sp.waitForTimeout(wait)
  return sp.evaluate((tones) => {
    const a = window.__a
    const d = new Float32Array(a.frequencyBinCount)
    a.getFloatFrequencyData(d)
    const hz = a.context.sampleRate / a.fftSize
    return tones.map((f) => { const b = Math.round(f / hz); return Math.round(Math.max(d[b - 1], d[b], d[b + 1]) * 10) / 10 })
  }, TONES)
}
const enc = (n) => sp.getByRole('button', { name: `ENCODER ${n}`, exact: true })
const turn = async (n, detents) => { await enc(n).focus(); for (let i = 0; i < Math.abs(detents); i++) await sp.keyboard.press(detents > 0 ? 'ArrowUp' : 'ArrowDown') }
const push = async (n) => { await enc(n).focus(); await sp.keyboard.press('Enter') }
const gain = () => sp.getByRole('slider', { name: 'GAIN', exact: true })
const setGain = async (to) => {
  await gain().focus()
  for (let i = 0; i < 400; i++) {
    const v = Number(await gain().getAttribute('aria-valuenow'))
    if (Math.abs(v - to) < 0.2) return
    await sp.keyboard.press(v < to ? 'ArrowUp' : 'ArrowDown')
  }
}
let flat

await step('X32 + DAW: the plugin connects, PHONES hears every tone', async () => {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('X32 DAW')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Behringer X32 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'DAW', exact: true }).click()
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
  await sp.getByRole('tab', { name: 'X32 1' }).click()
  await sp.getByRole('button', { name: 'MUTE 01' }).waitFor()
  await sp.mouse.click(5, 300)
  await sp.getByText(/Bağlı/).first().waitFor({ timeout: 20000 })
  flat = await heard(3000)
  console.log('       flat', flat.join(' '), 'gain', await gain().getAttribute('aria-valuenow'))
  expect(flat.every((v) => v > -60), `flat ${flat}`)
})
await step('GAIN: the first gain plays the DAW as it is; −12 dB on the knob is 12 dB less', async () => {
  const at = Number(await gain().getAttribute('aria-valuenow'))
  await setGain(at - 10)
  const down = await heard()
  console.log('       gain', at, '→', await gain().getAttribute('aria-valuenow'), down.join(' '))
  expect(Math.abs(flat[2] - down[2] - 10) < 1, `moved ${flat[2] - down[2]}`)
  await setGain(at)
})
await step('MUTE 01 silences the channel', async () => {
  await sp.getByRole('button', { name: 'MUTE 01', exact: true }).click()
  const m = await heard()
  console.log('       muted', m.join(' '))
  expect(m.every((v) => v < -90), `muted ${m}`)
  await sp.getByRole('button', { name: 'MUTE 01', exact: true }).click()
})
await step('HCut at 250 Hz: 1 kHz and up go away', async () => {
  await sp.getByRole('button', { name: 'EQ VIEW' }).click()
  await sp.getByRole('button', { name: 'HIGH', exact: true }).click()
  await turn(5, 1) // HShv → HCut
  await turn(2, -100)
  const c = await heard()
  await sp.screenshot({ path: OUT + 'x32daw-eq.png' })
  expect(flat[2] - c[2] > 15 && flat[4] - c[4] > 45, `cut ${c}`)
})
/** The RTA's bar heights at the tones (0-1 of the graph). */
const bars = async () => {
  await sp.waitForTimeout(900)
  return sp.evaluate((tones) => {
    const box = document.querySelector('.x32-screen [data-rta="bars"] path')
    const all = [...(box?.getAttribute('d') ?? '').matchAll(/M([\d.]+) \d+v-([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2]) / 220])
    return tones.map((f) => {
      const x = 20 + (Math.round((Math.log10(f / 20) / 3) * 99) / 100) * 760
      return Math.max(0, ...all.filter(([bx]) => Math.abs(bx - x) < 9).map(([, h]) => Math.round(h * 100) / 100))
    })
  }, TONES)
}
await step('METERS › rta: the monitor, then the selected channel after and before its EQ', async () => {
  await sp.getByRole('button', { name: 'METERS', exact: true }).click()
  for (let i = 0; i < 4; i++) await sp.getByRole('button', { name: 'PAGE RIGHT' }).click()
  const mon = await bars()
  await sp.screenshot({ path: OUT + 'x32daw-rta.png' })
  await turn(6, -1)
  await push(6)
  const post = await bars()
  await push(5)
  const pre = await bars()
  console.log('       monitor', mon.join(' '), '· post EQ', post.join(' '), '· pre EQ', pre.join(' '))
  expect(mon[0] > 0.4 && mon[4] < mon[0] - 0.3, `monitor ${mon}`)
  expect(post[4] < post[0] - 0.3, `post ${post}`)
  expect(Math.abs(pre[4] - pre[0]) < 0.15, `pre ${pre}`)
})
await step('the spectrograph draws; HOME\'s EQ lies on the RTA', async () => {
  await push(2)
  await sp.waitForTimeout(1500)
  expect(((await sp.locator('.x32-screen [data-rta="spectro"] image').getAttribute('href')) ?? '').length > 500, 'no picture')
  await sp.screenshot({ path: OUT + 'x32daw-spectro.png' })
  await sp.getByRole('button', { name: 'EQ VIEW' }).click()
  await sp.waitForTimeout(500)
  expect(((await sp.locator('.x32-screen [data-rta="bars"] path').getAttribute('d')) ?? '').length > 50, 'no bars on the EQ')
})

// X32_PAGES=1: a picture of every tab of every page to compare with the manual; X32_PAGES=HOME-4,EFFECTS-0 only those
if (process.env.X32_PAGES) {
  const only = process.env.X32_PAGES.split(',')
  const PAGES = { HOME: 7, METERS: 5, ROUTING: 8, SETUP: 7, LIBRARY: 3, EFFECTS: 9, 'MUTE GRP': 1, UTILITY: 1 }
  const shot = async (name) => { if (only[0] !== '1' && !only.includes(name)) return; await sp.waitForTimeout(150); await sp.locator('.x32-screen').screenshot({ path: `${OUT}page-${name}.png` }) }
  for (const [page, n] of Object.entries(PAGES)) {
    await sp.getByRole('button', { name: page, exact: true }).click()
    for (let i = 0; i < n; i++) { await shot(`${page}-${i}`); await sp.getByRole('button', { name: 'PAGE RIGHT' }).click() }
  }
  for (const v of ['SCENES VIEW', 'MONITOR VIEW', 'ASSIGN VIEW', 'USB RECORDER VIEW']) {
    const b = sp.getByRole('button', { name: v, exact: true })
    await b.click()
    for (let i = 0; i < 6; i++) { await shot(`${v}-${i}`); await sp.getByRole('button', { name: 'PAGE RIGHT' }).click() }
  }
}

if (errors.length) console.log(`page errors:\n${errors.slice(0, 5).join('\n')}`)
console.log(`${pass} ok, ${fails.length} fail`)
await browser.close()
await hub.stop()
server?.kill()
process.exit(fails.length ? 1 : 0)
