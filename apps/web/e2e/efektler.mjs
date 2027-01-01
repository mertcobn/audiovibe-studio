// Efekt turu (gerçek tarayıcıda, sesle): her mikserde her efekt mikserin kendi ekranından seçilir, kanaldan
// beslenir ve yalnız efekt dönüşü dinlenir. Sessiz kalan ya da hata veren efekt listelenir.
// Çalıştırma: E2E_OPUS=<Opus kopyaları> node e2e/efektler.mjs x32|dm7|pm7|cl5
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }
const which = process.argv[2] ?? 'x32'
const BASE = 'http://localhost:5207'
const OUT = new URL('./out/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const OPUS = process.env.E2E_OPUS
if (!OPUS) { console.log('E2E_OPUS yok'); process.exit(1) }
const expect = (cond, msg) => { if (!cond) throw new Error(msg) }

async function serverUp() { try { return (await fetch(BASE)).ok } catch { return false } }
let server
if (!(await serverUp())) {
  server = spawn('pnpm', ['exec', 'vite', '--port', '5207', '--strictPort'], { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' })
  for (let i = 0; i < 80 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 250))
}
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, locale: 'tr-TR' })
const sp = await ctx.newPage()
sp.setDefaultTimeout(15000)
const errors = []
sp.on('pageerror', (e) => errors.push(String(e)))
sp.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await sp.route(/\/audio\/ch\d+\.m4a$/, (r) => r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${r.request().url().match(/(ch\d+)\.m4a$/)[1]}.opus`) }))
await sp.addInitScript(() => {
  performance.setResourceTimingBufferSize(5000) // withModule looks the pages' modules up there
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__l) {
      const s = this.context.createChannelSplitter(2)
      const mk = () => { const a = this.context.createAnalyser(); a.fftSize = 4096; return a }
      window.__l = mk(); window.__r = mk()
      orig.call(this, s); orig.call(s, window.__l, 0); orig.call(s, window.__r, 1)
    }
    return orig.call(this, dest, ...rest)
  }
})
/** Peak of both speakers and how much they differ, dBFS. */
const hear = (ms = 700) => sp.evaluate(async (ms) => {
  let [l, r, d] = [0, 0, 0]
  const [a, b] = [new Float32Array(4096), new Float32Array(4096)]
  for (let k = 0; k < ms / 50; k++) {
    window.__l?.getFloatTimeDomainData(a); window.__r?.getFloatTimeDomainData(b)
    for (let i = 0; i < 4096; i++) { l = Math.max(l, Math.abs(a[i])); r = Math.max(r, Math.abs(b[i])); d = Math.max(d, Math.abs(a[i] - b[i])) }
    await new Promise((f) => setTimeout(f, 50))
  }
  return [l, r, d].map((v) => (v ? +(20 * Math.log10(v)).toFixed(1) : -200))
}, ms)
/** Runs `code` with the module whose address ends in `path` (the page's own copy). */
const withModule = (path, code) => sp.evaluate(async ([path, code]) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.split('?')[0].endsWith(path)).pop()
  if (!url) throw new Error(`no module ${path}`)
  return new Function('m', code)(await import(url))
}, [path, code])

const bar = sp.getByRole('region', { name: 'Hazır kayıtlar' })
async function project(model, tab) {
  await sp.goto(BASE + '/login')
  await sp.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await sp.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await sp.getByLabel('Proje adı').fill('Efektler')
  await sp.getByRole('button', { name: 'Oluştur' }).click()
  for (const n of [model, ...(which === 'x32' ? [] : ['Yamaha Rio3224-D'])]) await sp.getByRole('button', { name: `${n} ekle`, exact: true }).click()
  await sp.getByRole('button', { name: 'Hazır kayıtlar' }).click()
  await sp.getByRole('link', { name: 'Projeye dön' }).click()
  await sp.getByRole('link', { name: 'Cihazları aç →' }).click()
  await sp.getByRole('tab', { name: tab }).click()
  await sp.mouse.click(5, 300)
  await sp.waitForFunction(() => !document.querySelector('[role=region][aria-label="Hazır kayıtlar"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 90000 })
  await bar.getByRole('button', { name: 'Başa al' }).click({ timeout: 90000 })
  await sp.waitForTimeout(6000)
  console.log('kaynak', await hear(2500))
}
const silent = []
const failed = []
let n = 0
async function effect(name, pick) {
  const before = errors.length
  try {
    await pick()
    await sp.waitForTimeout(350)
    let v = await hear()
    // a quiet bar of the song: listen longer before calling it silent
    if (Math.max(v[0], v[1]) < -70) v = await hear(4000)
    n++
    const one = v[0] < -70 !== v[1] < -70
    if (Math.max(v[0], v[1]) < -70) silent.push(name)
    console.log(`${Math.max(v[0], v[1]) < -70 ? 'SESSIZ' : one ? 'TEKYAN' : 'ok    '} ${name}  L ${v[0]}  R ${v[1]}  fark ${v[2]}${errors.length > before ? `  HATA ${errors.at(-1).slice(0, 160)}` : ''}`)
  } catch (e) {
    failed.push(name)
    console.log(`FAIL   ${name}: ${String(e.message ?? e).split('\n').slice(0, 2).join(' / ')}`)
    if (failed.length < 4) await sp.screenshot({ path: OUT + `efekt-${which}-fail-${failed.length}.png` }).catch(() => {})
  }
}

const TOURS = {
  async x32() {
    await project('Behringer X32', 'X32 1')
    const key = (name) => sp.getByRole('button', { name, exact: true })
    const turn = async (e, d) => { await key(`ENCODER ${e}`).focus(); await sp.keyboard.press(d > 0 ? 'ArrowUp' : 'ArrowDown') }
    // the band to MixBus 13, nothing to LR; FX 1's return alone in LR
    await withModule('/x32/src/live.ts', `m.editX32((d) => { d.strips.forEach((c, i) => { if (i < 32) { c.lr = false; c.sends[12] = { ...c.sends[12], on: true, level: -6 }; c.fader = 0 } }); d.buses[12].fader = 0; d.buses[12].mute = false; for (const k of [40, 41]) { d.strips[k].fader = 0; d.strips[k].mute = false } })`)
    await key('EFFECTS').click()
    const types = await withModule('/x32/src/model/fx.ts', 'return m.fxTypesOf(0).map((t) => [t, m.FX_DEFS[t].name])')
    for (const [i, [t, name]] of types.entries()) await effect(`${t} ${name}`, async () => {
      if (i) { await turn(5, 1); await key('ENCODER 5').focus(); await sp.keyboard.press('Enter') }
      const now = await withModule('/x32/src/live.ts', 'return m.x32Live.getState().state.fx[0].type')
      expect(now === t, `ekranda ${now}`)
    })
    // FX 5 as an insert on the way to the bus: the dry band, then the sound of the insert
    await sp.locator('.x32-screen').screenshot({ path: OUT + 'efekt-x32.png' })
  },
  async dm7() {
    await project('Yamaha DM7', 'DM7 1')
    // the band to MIX 37 (FX 1), FX 1 comes back on CH 97 and 98 (factory)
    await withModule('/dm7/src/live.ts', `m.editDm7((d) => { d.channels.forEach((c, i) => { if (i < 96) { c.toStereo = false; c.sends[36] = { ...c.sends[36], level: -6, on: true }; c.fader = 0 } else if (i < 98) { c.toStereo = true; c.mute = false; c.fader = 0; c.pan = i === 96 ? -63 : 63 } }); d.mixes[36].fader = 0; d.mixes[36].mute = false; d.rack.fx[0].on = true })`)
    await sp.locator('[data-touch$="-rack"]').first().click()
    await sp.waitForTimeout(300)
    const btn = (id) => sp.locator(`[data-screen-btn="${id}"]`).first()
    await btn('tab-1').click()
    const { fx, pr } = await withModule('/dm7/src/model/rack.ts', 'return { fx: m.FX_TYPE_NAMES, pr: m.PREMIUM_NAMES }')
    if (!process.env.E2E_PREMIUM) for (const t of fx) await effect(`FX ${t}`, async () => {
      await btn('fx-mount').click()
      await btn(`fx-type-${t}`).click()
      expect((await withModule('/dm7/src/live.ts', 'return m.dm7Live.getState().state.rack.fx[0].type')) === t, 'tür seçilmedi')
    })
    await sp.screenshot({ path: OUT + 'efekt-dm7.png' })
    // Premium: on the loudest channel of the Rio's (CH 33 on), alone in STEREO
    const alone = (k) => withModule('/dm7/src/live.ts', `m.editDm7((d) => { d.channels.forEach((c, i) => { c.toStereo = i === ${k}; c.pan = 0 }) })`)
    let best = [-1, -200]
    for (let k = 32; k < 60; k++) {
      await alone(k)
      await sp.waitForTimeout(120)
      const v = (await hear(500))[0]
      if (v > best[1]) best = [k, v]
    }
    await alone(best[0])
    console.log(`Premium kanalı CH ${best[0] + 1}`, await hear(2000))
    await btn('tab-0').click()
    await btn('pr-type-Portico5033').click()
    for (let i = 0; i < 70 && (await withModule('/dm7/src/live.ts', 'return m.dm7Live.getState().state.rack.premium[0].ch')) !== best[0]; i++) await btn('pr-ch-next').click()
    console.log('Insert alanı', await withModule('/dm7/src/live.ts', 'return JSON.stringify(m.dm7Live.getState().state.rack.premium[0])'))
    for (const t of pr) await effect(`Premium ${t}`, async () => { await btn(`pr-type-${t}`).click() })
  },
  async pm7() {
    await project('Yamaha RIVAGE PM7', 'PM7 1')
    const c = sp.locator('[data-bay-screen="c"]')
    const live = (code) => withModule('/pm7/src/live.ts', code)
    // the band to MIX 1 and 2 (left and right), CH 101 and 102 play the plug-in's two outputs
    await live(`m.editPm7((d) => { d.channels.forEach((c, i) => { c.toStereo = i === 100 || i === 101 ? [true, false] : [false, false]; if (i < 48) { c.fader = 0; for (const k of [0, 1]) { c.sends.level[k] = i % 2 === k ? -3 : -138; c.sends.on[k] = true } } }); for (const k of [0, 1]) { d.mixes[k].fader = 0; d.mixes[k].on = true; d.channels[100 + k].fader = 0; d.channels[100 + k].on = true; d.channels[100 + k].pan = k ? 63 : -63 } d.patch.inputs[100] = 'PLUG 1 L'; d.patch.inputs[101] = 'PLUG 1 R' })`)
    const names = await withModule('/pm7/src/model/rack.ts', 'return m.pluginNames()')
    const tabs = await withModule('/pm7/src/model/plugins.ts', 'return Object.fromEntries(m.PLUGINS.map((p) => [p.name, p.tab]))')
    await c.locator('[data-btn^="open|c|rack"]').first().click()
    for (const [name, ver] of names) await effect(`${name}${ver ? ` ${ver}` : ''}`, async () => {
      await live('m.editPm7((d) => { d.rack.units = {} })')
      await sp.waitForTimeout(80)
      await c.locator('[data-btn="rk-mount|rack"]').first().click()
      await c.locator(`[data-btn="rk-tab|${tabs[name]}"]`).first().click()
      await c.locator(`[data-btn="rk-pick|${name}|${ver}"]`).first().click()
      await c.locator('[data-btn^="rk-mount-ok"]').first().click()
      await c.locator('[data-btn^="rk-assign-ok"]').first().click()
      expect((await live('return m.pm7Live.getState().state.rack.units[0]?.type')) === name, 'takılmadı')
      await live(`m.editPm7((d) => { d.rack.units[0].src = ['mix 1', 'mix 2'] })`)
    })
    // the right side alone into the two stereo reverbs and, to compare, the stereo delay
    for (const name of ['REV-X', 'Stereo Reverb', 'Stereo Delay']) for (const side of [0, 1]) await effect(`${name}: yalnız ${side ? 'SAĞ' : 'SOL'} giriş`, async () => {
      await withModule('/pm7/src/model/rack.ts', 'window.__rk = m')
      await live(`m.editPm7((d) => { d.rack.units = {}; window.__rk.mountPlug(d, 0, '${name}', ''); d.rack.units[0].src = ['${side ? '' : 'mix 1'}', '${side ? 'mix 2' : ''}'] })`)
      await sp.waitForTimeout(1500)
    })
    await sp.screenshot({ path: OUT + 'efekt-pm7.png' })
  },
  async cl5() {
    await project('Yamaha CL5', 'CL5 1')
    const edit = (code) => withModule('/devices/cl5/src/ui/store.ts', `m.useStore.getState().editConsole((c) => { ${code} })`)
    const st = (expr) => withModule('/devices/cl5/src/ui/store.ts', `const s = m.useStore.getState(); return ${expr}`)
    const unity = await st('s.console.channels.CH1.fader')
    const ts = sp.locator('.touch-screen')
    // the band to MIX 17 (FX 1), FX 1 comes back on ST IN 1 (factory)
    await edit(`for (let n = 1; n <= 72; n++) { c.channels['CH' + n].toStereo = false; c.channels['CH' + n].sends[16].level = ${unity} } c.channels.MIX17.fader = ${unity}; c.channels.STIN1L.fader = ${unity}; c.channels.STIN1R.fader = ${unity}`)
    await sp.locator('.fa-btn', { hasText: 'RACK' }).first().click()
    await ts.locator('.mt-tab', { hasText: 'EFFECT' }).first().click()
    await ts.locator('.vr-slot').first().click()
    await ts.locator('.fxe-typefield').click()
    const types = await withModule('/devices/cl5/src/model/effect.ts', 'return m.EFFECT_TYPES.map((t) => t.type)')
    for (const [i, t] of types.entries()) await effect(t, async () => {
      if (!(await ts.locator('.fxt-win').count())) await ts.locator('.fxe-typefield').click()
      await ts.locator('.fxt-cell').nth(i).click()
      expect((await st('s.console.racks.fx[0].effect')) === t, 'tür seçilmedi')
      if (t === 'FREEZE') {
        if (await ts.locator('.fxt-win').count()) await ts.locator('.fxt-win .win-close').click()
        const b = (x) => ts.locator('.fxe-special button', { hasText: x }).first()
        await b('REC').click(); await sp.waitForTimeout(2500); await b('REC').click(); await b('PLAY').click()
      }
    })
    await sp.screenshot({ path: OUT + 'efekt-cl5.png' })
  },
}
try { await TOURS[which]() } catch (e) {
  console.log(`TUR DURDU: ${String(e.stack ?? e).split('\n').slice(0, 6).join('\n')}`)
  failed.push('tur')
  await sp.screenshot({ path: OUT + `efekt-${which}-durdu.png` }).catch(() => {})
}
console.log(`${which}: ${n} efekt dinlendi, sessiz: ${silent.join(', ') || 'yok'}; açılamayan: ${failed.join(', ') || 'yok'}; sayfa hatası: ${errors.length}`)
for (const e of [...new Set(errors)].slice(0, 5)) console.log('  hata', e.slice(0, 200))
await browser.close()
server?.kill()
process.exit(failed.length ? 1 : 0)
