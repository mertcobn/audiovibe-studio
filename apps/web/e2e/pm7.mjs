// PM7 turu (gerçek tarayıcıda): PM7 kataloğda, kaynak Rio'dan gelir (Mert 19 Aralık 2026).
// Ses (aşama 4): kaynak Rio'ya takılı, Dante ile PM7'ye gelir, PM7 Rio'nun head amp'ını açar, PHONES duyulur
// (E2E_OPUS gerekir, panel.mjs gibi). Çalıştırma: node e2e/pm7.mjs (port 5203)
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const BASE = 'http://localhost:5203'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

let pass = 0
const fails = []
async function step(name, fn) {
  try { await fn(); pass++; console.log(`  ok   ${name}`) }
  catch (e) {
    fails.push(name); console.log(`  FAIL ${name}\n       ${String(e.message ?? e).split('\n').slice(0, 3).join(' / ')}`)
    await sp?.screenshot({ path: OUT + `pm7-fail-${fails.length}.png` }).catch(() => {})
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5203', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}
// what the computer's input hears: ten seconds of SMPTE time code from 01:00:00:00, 25 frames a second
const TC = OUT + 'ltc.wav'
{
  const fs = 48000
  const x = Buffer.alloc(44 + fs * 20)
  x.write('RIFF', 0); x.writeUInt32LE(36 + fs * 20, 4); x.write('WAVEfmt ', 8); x.writeUInt32LE(16, 16); x.writeUInt16LE(1, 20); x.writeUInt16LE(1, 22); x.writeUInt32LE(fs, 24); x.writeUInt32LE(fs * 2, 28); x.writeUInt16LE(2, 32); x.writeUInt16LE(16, 34); x.write('data', 36); x.writeUInt32LE(fs * 20, 40)
  let [level, at] = [9000, 0]
  for (let f = 0; f < 250; f++) {
    const bits = Array(80).fill(0)
    const put = (from, v, n) => { for (let k = 0; k < n; k++) bits[from + k] = (v >> k) & 1 }
    put(0, (f % 25) % 10, 4); put(8, Math.floor((f % 25) / 10), 2); put(16, Math.floor(f / 25), 4); put(48, 1, 4)
    ;[...'0011111111111101'].forEach((b, i) => { bits[64 + i] = Number(b) })
    // 24 samples to a bit
    for (const b of bits) for (const half of [0, 1]) { if (!half || b) level = -level; for (let i = 0; i < 12; i++) x.writeInt16LE(level, 44 + 2 * at++) }
  }
  writeFileSync(TC, x)
}
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${TC}`] })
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

await step('PM7 + the site\'s sounds, no Rio: nothing is plugged in, the panel does not remark on it', async () => {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('PM7 denemesi')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  await sp.getByRole('button', { name: 'Yamaha RIVAGE PM7 ekle', exact: true }).click()
  await sp.getByRole('button', { name: 'Hazır kayıtlar' }).click()
  await sp.waitForTimeout(300)
  expect((await sp.getByText('Rio yok').count()) === 0, 'a remark on the missing Rio')
})
await step('a Rio is added (the source plugs into the Rio)', async () => {
  await sp.getByRole('button', { name: 'Yamaha Rio3224-D ekle', exact: true }).click()
  await sp.waitForTimeout(300)
  expect((await sp.getByText('Rio yok').count()) === 0, 'a remark on the Rio')
})
await step('the PM7 tab opens front and rear', async () => {
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Cihazları aç →' }).click()
  await sp.getByRole('tab', { name: 'PM7 1' }).click()
  await sp.waitForTimeout(800)
  await sp.screenshot({ path: OUT + 'pm7-front.png' })
  await sp.getByRole('button', { name: 'Arka panel' }).click()
  await sp.waitForTimeout(400)
  await sp.screenshot({ path: OUT + 'pm7-rear.png' })
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('the touch screen: a touch on the EQ opens CH PARAMETER, a tab changes the page, X closes', async () => {
    await sp.getByRole('button', { name: 'Ön panel' }).click().catch(() => {})
    await sp.locator('[data-bay-screen="c"] [data-btn^="win|"][data-btn*="ch/eq"]').first().click()
    await sp.getByText('SHOW GRAPH').waitFor()
    await sp.screenshot({ path: OUT + 'pm7-eq.png' })
    await sp.locator('[data-btn="tab|ch/dyn"]').click()
    await sp.getByText('KEY IN').first().waitFor()
    await sp.locator('[data-btn^="close"]').first().click()
    await sp.waitForFunction(() => !document.querySelector('[data-bay-screen="c"]').textContent.includes('CH PARAMETER'))
    expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('every menu of the menu bar opens and closes, SCENE STORE too', async () => {
  const c = sp.locator('[data-bay-screen="c"]')
  for (const m of ['patch', 'setup', 'monitor', 'job', 'scene/list']) {
    const menu = c.locator(`[data-btn="open|c|${m}"]`).first()
    const before = await c.textContent()
    await menu.click()
    await sp.waitForTimeout(250)
    expect((await c.textContent()) !== before, `${m} did not open`)
    await sp.screenshot({ path: OUT + `pm7-menu-${m.split('/')[0]}.png` })
    if (m !== 'scene/list') { await menu.click(); await sp.waitForTimeout(150) }
  }
  await c.locator('[data-btn="scn-open|store"]').click()
  await sp.getByText('SCENE STORE').first().waitFor()
  await c.locator('[data-btn^="close"]').first().click()
  await c.locator('[data-btn="open|c|scene/list"]').first().click()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('RACK&REC: a REV-X mounted from its window stands in rack a', async () => {
  const c = sp.locator('[data-bay-screen="c"]')
  await c.locator('[data-btn^="open|c|rack"]').first().click()
  await c.locator('[data-btn^="rk-mount|"]').first().click()
  await c.locator('[data-btn^="rk-pick|REV-X"]').first().click()
  await c.locator('[data-btn^="rk-mount-ok"]').first().click()
  await c.locator('[data-btn^="rk-assign-ok"]').first().click()
  await sp.waitForTimeout(300)
  expect((await c.textContent()).includes('REV-X'), 'no REV-X in the rack')
  await sp.screenshot({ path: OUT + 'pm7-rack.png' })
  for (const tab of ['insert', 'alloc', 'geq', 'rec']) { await c.locator(`[data-btn$="rack/${tab}"], [data-btn$="|${tab}"]`).first().click(); await sp.waitForTimeout(150) }
  expect(await c.getByText('TITLE LIST').count() + await c.getByText('REC').count() > 0, 'USB RECORDER did not open')
  await c.locator('[data-btn^="close"], [data-btn^="open|c|rack"]').first().click()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('Pairing (OM p.97): the pair button opens CHANNEL PAIRING, LINK TO and OK pair, the button again defeats it', async () => {
  // whatever the steps before left open over the screens is closed first
  for (let i = 0; i < 4 && (await sp.locator('[data-popup]').count()); i++) {
    const shut = sp.locator('[data-popup] [data-btn^="close"]').first()
    if (await shut.count()) await shut.click(); else await sp.locator('[data-btn^="open|c|rack"]').first().click()
    await sp.waitForTimeout(200)
  }
  const pair = sp.locator('[data-bay-screen="c"] [data-btn^="pair-open|"]')
  const turned = !(await pair.count())
  // the pair button is on the SELECTED CHANNEL VIEW: the centre bay's [VIEW] key brings it up
  if (turned) { await sp.locator('[data-key="view-c"]').first().click(); await sp.waitForTimeout(300) }
  const press = async () => {
    try { await pair.click({ timeout: 5000 }) } catch (e) {
      const why = await pair.evaluate((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} top=${top?.outerHTML.slice(0, 160)}` }).catch(() => 'not in the page')
      throw new Error(`pair button: ${why} (${String(e).split('\n')[0]})`)
    }
  }
  await press()
  await sp.getByText('CHANNEL PAIRING').first().waitFor()
  await sp.locator('[data-popup="pair"] [data-btn^="pair-to|"]').last().click()
  await sp.screenshot({ path: OUT + 'pm7-pairing.png' })
  await sp.locator('[data-popup="pair"] [data-btn="ok"]').first().click()
  await sp.waitForFunction(() => !document.querySelector('[data-popup="pair"]'))
  await sp.screenshot({ path: OUT + 'pm7-paired.png' })
  await press()
  if (turned) await sp.locator('[data-key="view-c"]').first().click()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
if (withSound) {
  await step('sound: source → Rio → Dante → PM7 → PHONES (the PM7 opens the Rio head amps)', async () => {
    await sp.getByRole('button', { name: 'Ön panel' }).click().catch(() => {})
    await sp.mouse.click(5, 300) // the browser allows sound after a click
    await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Hazır kayıtlar"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 60000 })
    await sp.waitForTimeout(500)
    const db = await peak(3000)
    expect(db > -60, `PHONES ${db} dBFS`)
  })
  await step('the meters move while the source plays', async () => {
    const lit = () => sp.locator('[data-bay-screen]').first().evaluate((el) => el.innerHTML)
    const seen = new Set()
    for (let i = 0; i < 6; i++) { seen.add(await lit()); await sp.waitForTimeout(200) }
    await sp.screenshot({ path: OUT + 'pm7-playing.png' })
    expect(seen.size > 2, `the touch screen stood still (${seen.size} pictures)`)
  })
  await step('the MASTER fader pulled down with the mouse silences PHONES', async () => {
    const box = await sp.locator('[data-fader="m-1"]').boundingBox()
    await sp.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await sp.mouse.down()
    await sp.mouse.move(box.x + box.width / 2, box.y + 400, { steps: 8 })
    await sp.mouse.up()
    await sp.waitForTimeout(500)
    const db = await peak(1000)
    expect(db < -60, `PHONES ${db} dBFS`)
  })
}

await step('USB RECORDER: an MP3 is recorded, written and played', async () => {
  const c = sp.locator('[data-bay-screen="c"]')
  await c.locator('[data-btn^="open|c|rack"]').first().click()
  await c.locator('[data-btn$="rack/rec"]').first().click()
  await c.locator('[data-btn^="rec-format"]').first().click()
  await c.locator('[data-btn="rec-set|format|MP3 192kbps"]').click()
  await c.locator('[data-btn="rec-set|ok"]').click()
  await c.locator('[data-btn="rec-do|rec"]').click()
  await c.locator('[data-btn="rec-do|play"]').click()
  await sp.waitForTimeout(2500)
  await c.locator('[data-btn="rec-do|stop"]').click()
  await c.getByText('REC_0001').first().waitFor()
  await sp.waitForTimeout(1500)
  await c.locator('[data-btn="rec-do|play"]').click()
  await sp.waitForTimeout(1500)
  await sp.screenshot({ path: OUT + 'pm7-rec.png' })
  const file = await sp.evaluate(() => new Promise((done) => { const q = indexedDB.open('audiovibe-usb'); q.onsuccess = () => { const g = q.result.transaction('files').objectStore('files').getAll(); g.onsuccess = () => { const b = new Uint8Array(g.result.at(-1)); done([b.length, b[0], b[1] >> 4]) } } }))
  expect(file[1] === 0xff && file[2] === 0xf && file[0] > 24000 * 1.5 && file[0] < 24000 * 6, `not an MP3: ${file}`)
  await c.locator('[data-btn="rec-do|stop"]').click()
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('EVENT LIST: TC IN follows the time code at the computer\'s input', async () => {
  const c = sp.locator('[data-bay-screen="c"]')
  await c.locator('[data-btn^="close"], [data-btn^="open|c|rack"]').first().click()
  await c.locator('[data-btn="open|c|scene/list"]').first().click()
  await c.locator('[data-btn="page|scene/events"]').first().click()
  await c.locator('[data-btn^="list|ev-source"]').first().click()
  await c.getByText('TC IN', { exact: true }).last().click()
  await sp.waitForFunction(() => /01:00:0\d\.\d\d/.test(document.querySelector('[data-bay-screen="c"]').textContent), null, { timeout: 15000 })
  await sp.screenshot({ path: OUT + 'pm7-tc.png' })
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})

await step('SAVE/LOAD: a directory is made, named on the keyboard and opened', async () => {
  const c = sp.locator('[data-bay-screen="c"]')
  const go = async (id) => c.locator(`[data-btn="${id}"]`).first().click()
  const first = (id) => c.locator(`[data-btn^="${id}"]`).first().click()
  const type = async (word) => { await go('type|CLEAR'); for (const k of word) await go(`type|${k}`) }
  await first('open|c|setup'); await go('page|setup/save')
  await first('sl-mkdir'); await type('tour'); await first('sl-name-ok')
  await c.getByText('tour', { exact: true }).first().click(); await first('sl-open')
  await c.getByText('/tour', { exact: true }).waitFor()
  await sp.screenshot({ path: OUT + 'pm7-dir.png' })
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})
await step('SYSTEM CONFIG: a rack set offline gets its cards', async () => {
  const c = sp.locator('[data-bay-screen="c"]')
  const go = async (id) => c.locator(`[data-btn="${id}"]`).first().click()
  await c.locator('[data-btn^="open|c|setup"]').first().click(); await c.locator('[data-btn^="open|c|setup"]').first().click(); await go('page|setup/config')
  await go('tw-sel|5'); await go('tw-pick|1'); await go('tw-ok|'); await go('page|setup/io/M5')
  await go('cs-sel|V5:RY2'); await go('cs-pick|RY16-AE'); await go('cs-ok|')
  await go('io|twin|V5:RY2'); await go('io|apply')
  expect(/16\/256/.test(await c.textContent()), 'no TWINLANe channels')
  await sp.screenshot({ path: OUT + 'pm7-cards.png' })
  expect(errors.length === 0, `console errors: ${errors[0]}`)
})

console.log(errors.length ? `console errors:\n${errors.slice(0, 5).join('\n')}` : 'no console errors')
console.log(`${pass} ok, ${fails.length} fail`)
await browser.close()
server?.kill()
process.exit(fails.length ? 1 : 0)
