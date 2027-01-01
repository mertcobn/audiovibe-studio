// Mikser kayıtları projede kalır (Mert, 1 Ocak 2027): CL5 SAVE/LOAD listesi, X32 / DM7 / PM7 USB kaydedicisi.
// Her mikser: kaydet → sayfayı yenile (liste durur) → mikseri sil, yenisini ekle (boş) → yeni proje (boş).
// Çalıştırma: node e2e/kayitlar.mjs  (dev sunucusu yoksa kendisi açar, port 5203)
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }
const BASE = 'http://localhost:5203'
const ROOT = new URL('../../../packages/devices/', import.meta.url).pathname
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const up = async () => { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await up())) {
  server = spawn(process.execPath, [new URL('../node_modules/vite/bin/vite.js', import.meta.url).pathname, '--port', '5203', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250))
}
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR', acceptDownloads: true })
const pg = await ctx.newPage()
pg.setDefaultTimeout(8000)
const errors = []
pg.on('pageerror', (e) => errors.push(String(e)))
let fails = 0
const check = (name, ok, got) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` (${JSON.stringify(got)})`}`); if (!ok) fails++ }

const MIXERS = {
  cl5: { add: 'Yamaha CL5 ekle', tab: 'CL5 1' },
  x32: { add: 'Behringer X32 ekle', tab: 'X32 1', file: 'x32/src/audio/usb.ts', list: 'm.usbStore.getState().files', rec: 'await m.addRecording(new Float32Array(4800), new Float32Array(4800), 48000)' },
  dm7: { add: 'Yamaha DM7 ekle', tab: 'DM7 1', file: 'dm7/src/recorder.ts', list: 'm.dm7Usb.getState().items', rec: 'REC' },
  pm7: { add: 'RIVAGE PM7 ekle', tab: 'PM7 1', file: 'pm7/src/recorder.ts', list: 'm.pm7Usb.getState().items', rec: 'REC' },
}
const inPage = (m, body) => pg.evaluate(async ([url, body]) => { const m = await import(url); return new Function('m', `return (async () => { ${body} })()`)(m) }, [`/@fs${ROOT}${m.file}`, body])
const addMixer = async (m) => {
  await pg.getByRole('button', { name: new RegExp(m.add) }).first().click()
  await pg.waitForTimeout(300)
  const silent = pg.getByRole('button', { name: 'Sessiz' })
  if (await silent.count() && (await silent.getAttribute('aria-pressed')) !== 'true') await silent.click()
  await pg.getByRole('link', { name: 'Projeye dön' }).click()
}
const open = async (m) => {
  const link = pg.getByRole('link', { name: 'Cihazları aç →' })
  await link.or(pg.getByRole('tab', { name: m.tab })).first().waitFor()
  if (await link.count()) await link.click()
  await pg.getByRole('tab', { name: m.tab }).click()
  await pg.waitForTimeout(1500)
}
const newProject = async (m, name) => {
  await pg.goto(BASE + '/panel')
  await pg.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await pg.getByLabel('Proje adı').fill(name)
  await pg.getByRole('button', { name: 'Oluştur' }).click()
  await addMixer(m)
  await open(m)
  return pg.url().replace(/[?].*/, '')
}
const openSaveLoad = async () => {
  if (await pg.locator('.svl-list').count()) return
  await pg.locator('.faa-btn, .fa-btn, button').filter({ hasText: /^SETUP$/ }).first().click()
  await pg.locator('.setup-btn', { hasText: 'SAVE/LOAD' }).first().click()
}
const count = async (id, m) => {
  if (id !== 'cl5') return inPage(m, `await new Promise((r) => setTimeout(r, 300)); return ${m.list}.length`)
  await openSaveLoad()
  return (await pg.locator('.svl-list .svl-c1').allTextContents()).filter((t) => t && t !== 'FILE NAME').length
}
const save = async (id, m) => {
  if (id === 'cl5') {
    await openSaveLoad()
    await pg.locator('.svl-btn', { hasText: 'SAVE' }).click()
    return pg.waitForFunction(() => /\.CLF$/.test(document.querySelector('.svl-msg')?.textContent ?? ''), null, { timeout: 10000 })
  }
  await inPage(m, m.rec !== 'REC' ? m.rec : `await m.openStick(); m.setRecorderBackend({ rate: 48000, tape() {}, decode() {}, file: () => ({ add() {}, end: async () => new ArrayBuffer(8) }) }); const set = { gain: [0, 0], single: true, repeat: false, format: 'WAV 16bit', rate: '48kHz' }; m.ask('rec', set); m.ask('play', set); m.takePiece(new Float32Array(480), new Float32Array(480), false); m.ask('stop', set); m.takePiece(new Float32Array(0), new Float32Array(0), true)`)
}

await pg.goto(BASE + '/login')
await pg.getByRole('button', { name: /Önizlemeyi aç/ }).click()
for (const [id, m] of Object.entries(MIXERS)) {
  if (process.argv[2] && process.argv[2] !== id) continue
  try {
    const url = await newProject(m, `${id} bir`)
    await save(id, m)
    const n = id === 'cl5' ? 2 : 1
    check(`${id}: kayıt listede`, (await count(id, m)) === n, await count(id, m))
    await pg.waitForTimeout(4500) // otomatik kayıt
    await pg.reload()
    await pg.waitForTimeout(2500)
    check(`${id}: sayfa yenilenince duruyor`, (await count(id, m)) === n, await count(id, m))
    const two = await newProject(m, `${id} iki`)
    check(`${id}: yeni proje boş`, (await count(id, m)) === 0, await count(id, m))
    if (id === 'cl5') await pg.screenshot({ path: OUT + 'kayitlar-yeni-cl5.png' })
    check(`${id}: iki ayrı proje`, two !== url, two)
    await pg.goto(url)
    await open(m)
    check(`${id}: ilk projede duruyor`, (await count(id, m)) === n, await count(id, m))
    // mikseri sil, yenisini ekle
    await pg.getByRole('button').filter({ hasText: /^Çıkar$/ }).first().click()
    await pg.getByRole('dialog').getByRole('button', { name: 'Çıkar' }).click()
    await pg.waitForTimeout(3000)
    await pg.goto(url.replace('/w/', '/p/') + '/equipment')
    await addMixer(m)
    await open(m)
    check(`${id}: silinip yeniden eklenen boş`, (await count(id, m)) === 0, await count(id, m))
  } catch (e) {
    fails++
    console.log(`  FAIL ${id}: ${String(e.message ?? e).split('\n').slice(0, 4).join(' / ')}`)
    await pg.screenshot({ path: OUT + `kayitlar-fail-${id}.png` })
  }
}
check('sayfa hatası yok', errors.length === 0, errors.slice(0, 3))
await browser.close()
server?.kill()
process.exit(fails ? 1 : 0)
