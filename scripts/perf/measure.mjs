// Performans ölçümü (roadmap B7): sitenin üretim yapısını gerçek Chromium'da açar ve sayıları yazar.
// Çalıştırma (depo kökünden): node scripts/perf/measure.mjs [--no-build] [--uploads=10] [--json=out.json]
// DAW eklentisi: --daw=72 [--seconds=60]: sahte hub (apps/web/e2e/fakeHub.mjs) 72 kanal yollar; işlemci, kopma, tampon.
// Ses adımları için PERF_AAC=1 (gerçek m4a dosyaları, WebCodecs ile akış) ya da PERF_OPUS (ya da E2E_OPUS): public/cl5/audio parçalarının Opus kopyaları; Playwright'ın
// Chromium'u AAC'yi decodeAudioData ile çözemez (yapımı packages/devices/cl5/scripts/e2e/README.md).
// Yükleme adımı ffmpeg ister (yoksa atlanır). Sayılar bulut makinesinde; dizüstünde 1,5-3 kat kötü olabilir.
import { execSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { gzipSync } from 'node:zlib'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const ROOT = new URL('../../', import.meta.url).pathname
const WEB = ROOT + 'apps/web/'
const arg = (name, def) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? def
const flag = (name) => process.argv.includes(`--${name}`)
const OPUS = process.env.PERF_OPUS ?? process.env.E2E_OPUS
const UPLOADS = Number(arg('uploads', 10))
// --hub=sim: the real hub under Reaper-like load (packages/daw-plugin tests/hubsim.cpp, built with
// -DAV_DEV_ORIGINS=ON, path in --hubsim=...): it only lets http://localhost:5173 in, so the site is served there.
const SIM = arg('hub', 'fake') === 'sim'
const PORT = SIM ? 5173 : 5300
const BASE = `http://localhost:${PORT}`
const result = {}
const log = (k, v) => { result[k] = v; console.log(`${k.padEnd(34)} ${typeof v === 'number' ? Math.round(v * 10) / 10 : v}`) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- 1. paket boyutları ----
if (!flag('no-build')) execSync('pnpm --filter web build', { cwd: ROOT, stdio: 'ignore' })
const dist = WEB + 'dist/'
const html = readFileSync(dist + 'index.html', 'utf8')
const entryFiles = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
const kb = (f) => statSync(dist + f).size / 1024
const gz = (f) => gzipSync(readFileSync(dist + f)).length / 1024
log('entry JS (kB)', entryFiles.reduce((s, f) => s + kb(f), 0))
log('entry JS gzip (kB)', entryFiles.reduce((s, f) => s + gz(f), 0))
const js = readdirSync(dist + 'assets').filter((f) => f.endsWith('.js')).map((f) => `assets/${f}`)
log('all JS (kB)', js.reduce((s, f) => s + kb(f), 0))

// ---- sunucu ve tarayıcı ----
const server = spawn('pnpm', ['exec', 'vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: WEB, stdio: 'ignore' })
for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE)).ok) break } catch { /* not yet */ } await sleep(250) }
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
const bcdp = await browser.newBrowserCDPSession()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' })
const page = await ctx.newPage()
const AAC = !!process.env.PERF_AAC
const SOUND = AAC || (OPUS && existsSync(OPUS))
if (!AAC && OPUS && existsSync(OPUS)) {
  await page.route(/\/audio\/ch\d+\.m4a$/, (r) => r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${r.request().url().match(/(ch\d+)\.m4a$/)[1]}.opus`) }))
}
const cdp = await ctx.newCDPSession(page)
await cdp.send('Performance.enable')

/** Renderer işlemlerinin toplam işlemci süresi (sn) ve ana iş parçacığının meşgul süresi (sn). */
async function cpu() {
  const info = await bcdp.send('SystemInfo.getProcessInfo')
  const renderer = info.processInfo.filter((p) => p.type === 'renderer').reduce((s, p) => s + p.cpuTime, 0)
  const m = await cdp.send('Performance.getMetrics')
  const task = m.metrics.find((x) => x.name === 'TaskDuration').value
  return { renderer, task }
}
/** Renderer iş parçacıklarının işlemci süresi (sn), ada göre (Linux /proc). */
async function threads() {
  const info = await bcdp.send('SystemInfo.getProcessInfo')
  const by = {}
  for (const p of info.processInfo.filter((x) => x.type === 'renderer')) {
    let tids = []
    try { tids = readdirSync(`/proc/${p.id}/task`) } catch { continue }
    for (const t of tids) {
      try {
        const st = readFileSync(`/proc/${p.id}/task/${t}/stat`, 'utf8')
        const name = st.slice(st.indexOf('(') + 1, st.lastIndexOf(')')).replace(/\d+$/, '')
        const f = st.slice(st.lastIndexOf(')') + 2).split(' ')
        by[name] = (by[name] ?? 0) + (Number(f[11]) + Number(f[12])) / 100
      } catch { /* gone */ }
    }
  }
  return by
}
/** `ms` boyunca işlemci kullanımı, bir çekirdeğin yüzdesi. */
async function cpuOver(label, ms = 8000) {
  const a = await cpu()
  const ta = await threads()
  await sleep(ms)
  const b = await cpu()
  const tb = await threads()
  const per = Object.entries(tb).map(([n, v]) => [n, ((v - (ta[n] ?? 0)) / ms) * 1e5]).filter(([, v]) => v >= 1).sort((x, y) => y[1] - x[1])
  log(`${label} CPU by thread`, per.map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', '))
  log(`${label} CPU renderer (%)`, ((b.renderer - a.renderer) / ms) * 1e5)
  log(`${label} CPU main thread (%)`, ((b.task - a.task) / ms) * 1e5)
}
/** Renderer işlemlerinin bellek kullanımı (RSS, MB; ses worklet'inin belleği dahil). Yalnız Linux. */
async function rendererMb() {
  await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
  await sleep(500)
  const info = await bcdp.send('SystemInfo.getProcessInfo')
  let kbSum = 0
  for (const p of info.processInfo.filter((x) => x.type === 'renderer')) {
    try { kbSum += Number(readFileSync(`/proc/${p.id}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)[1]) } catch { /* gone */ }
  }
  return kbSum / 1024
}
/** Ana iş parçacığında 50 ms'den uzun görevler. */
const longTasks = () => page.evaluate(() => {
  const list = (window.__long ??= [])
  if (!window.__longObs) {
    window.__longObs = new PerformanceObserver((l) => list.push(...l.getEntries().map((e) => e.duration)))
    window.__longObs.observe({ type: 'longtask' })
  }
  const out = list.slice()
  list.length = 0
  return out
})

// ---- DAW eklentisi (--daw=N): yalnız bu ölçülür ----
const DAW = Number(arg('daw', 0))
if (DAW) {
  const SECONDS = Number(arg('seconds', 60))
  const { startFakeHub } = await import(WEB + 'e2e/fakeHub.mjs')
  await page.goto(BASE + '/login')
  await page.getByRole('button', { name: /Önizlemeyi aç/ }).click()
  await page.getByRole('link', { name: '+ Yeni proje' }).first().click()
  await page.getByLabel('Proje adı').fill('DAW ölçümü')
  await page.getByRole('button', { name: 'Oluştur' }).click()
  const X32 = arg('mixer', 'cl5') === 'x32'
  if (X32) await page.getByRole('button', { name: 'Behringer X32 ekle', exact: true }).click()
  else {
    // 72 channels need 72 Rio inputs: CL5 + three Rio3224-D2 (96)
    await page.getByRole('button', { name: 'Yamaha CL5 ekle', exact: true }).click()
    for (let i = 0; i < Math.ceil(DAW / 32); i++) await page.getByRole('button', { name: 'Yamaha Rio3224-D2 ekle', exact: true }).click()
  }
  await page.getByRole('button', { name: 'DAW', exact: true }).click()
  await page.getByRole('link', { name: 'Projeye dön' }).click()
  await page.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
  const TAB = X32 ? 'X32 1' : 'CL5 1'
  await page.getByRole('tab', { name: TAB }).click()
  if (X32) await page.getByRole('button', { name: 'MUTE 01' }).waitFor()
  else await page.locator('.cl5-root').waitFor()
  await page.mouse.click(5, 300)
  if (X32) await page.getByRole('button', { name: 'Kulaklık', exact: true }).first().click({ timeout: 5000 }).catch(() => log('phones', 'not found'))
  const status = page.locator('[data-daw-underruns]')
  await page.getByText('Eklenti aranıyor').waitFor()
  await sleep(3000)
  await cpuOver(`DAW searching, ${TAB} tab`)
  let hub
  if (SIM) {
    // --sim-rt: the DAW side at real-time priority (as a DAW's audio threads are), so only the browser is measured
    const cmd = [arg('hubsim', '/tmp/dpsim/hubsim'), `--channels=${DAW}`, `--seconds=${SECONDS + 120}`]
    const sim = flag('sim-rt') ? spawn('chrt', ['-f', '50', ...cmd], { stdio: 'ignore' }) : spawn(cmd[0], cmd.slice(1), { stdio: 'ignore' })
    hub = { stats: { frames: 'n/a', maxLagMs: 'n/a' }, stop: async () => sim.kill() }
  } else hub = await startFakeHub({ channels: DAW })
  await page.getByText(`Bağlı · ${DAW} kanal`).waitFor({ timeout: 15000 })
  await sleep(3000)
  const u0 = Number(await status.getAttribute('data-daw-underruns'))
  const s0 = Number(await status.getAttribute('data-daw-starved'))
  // --stress=N: N busy processes beside the browser (a DAW and other programs using the CPU)
  const hogs = Array.from({ length: Number(arg('stress', 0)) }, () => spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' }))
  const fills = []
  const t0 = Date.now()
  let measured = false
  while (Date.now() - t0 < SECONDS * 1000) {
    if (!measured) { await cpuOver(`DAW ${DAW} ch, ${TAB} tab`, 10000); measured = true }
    else await sleep(Math.min(10000, SECONDS * 1000 - (Date.now() - t0)))
    fills.push(Number(await status.getAttribute('data-daw-fill')))
  }
  log('DAW seconds', SECONDS)
  log('DAW underruns', Number(await status.getAttribute('data-daw-underruns')) - u0)
  log('DAW worklet drop-outs', Number(await status.getAttribute('data-daw-starved')) - s0)
  hogs.forEach((h) => h.kill())
  log('DAW fill min (ms)', Math.min(...fills))
  log('DAW fill max (ms)', Math.max(...fills))
  log('DAW fill samples (ms)', fills.join(' '))
  if (!X32) {
    await page.getByRole('tab', { name: 'Rio3224-D2 1', exact: true }).click()
    await cpuOver(`DAW ${DAW} ch, Rio tab`, 10000)
  }
  log('DAW hub frames sent', hub.stats.frames)
  log('DAW hub longest timer gap (ms)', hub.stats.maxLagMs)
  await hub.stop()
  await browser.close()
  server.kill()
  const out = arg('json', null)
  if (out) writeFileSync(out, JSON.stringify(result, null, 2))
  process.exit(0)
}

// ---- 2. giriş sayfası ----
let loginBytes = 0
const onResp = async (r) => { if (r.url().endsWith('.js')) loginBytes += (await r.body().catch(() => Buffer.alloc(0))).length }
page.on('response', onResp)
const t0 = Date.now()
await page.goto(BASE + '/login')
await page.getByRole('button', { name: /Önizlemeyi aç/ }).waitFor()
log('login visible (ms)', Date.now() - t0)
await sleep(500)
log('login JS downloaded (kB)', loginBytes / 1024)
page.off('response', onResp)

// ---- 3. proje: CL5 + Rio + sitenin sesleri ----
await page.getByRole('button', { name: /Önizlemeyi aç/ }).click()
await page.getByRole('link', { name: '+ Yeni proje' }).first().click()
await page.getByLabel('Proje adı').fill('Ölçüm')
await page.getByRole('button', { name: 'Oluştur' }).click()
for (const n of ['Yamaha CL5', 'Yamaha Rio3224-D2']) await page.getByRole('button', { name: `${n} ekle`, exact: true }).click()
await page.getByRole('button', { name: 'Sitenin sesleri' }).click()
await page.getByRole('link', { name: 'Projeye dön' }).click()
const heap0 = await rendererMb()
const t1 = Date.now()
await page.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
await page.getByRole('tab', { name: 'CL5 1' }).click()
await page.locator('.cl5-root').waitFor()
log('CL5 tab open (ms)', Date.now() - t1)
await page.mouse.click(5, 300)
const bar = page.getByRole('region', { name: 'Sitenin sesleri' })
if (SOUND) {
  // İlk ses: konum ilerlemeye başlayınca
  await page.waitForFunction(() => Number(document.querySelector('[role=slider][aria-label="Konum"]')?.getAttribute('aria-valuenow')) >= 1, null, { timeout: 90000 }).catch(() => {})
  log('site sounds first sound (ms)', Date.now() - t1)
  await page.waitForFunction(() => !document.querySelector('[role=region][aria-label="Sitenin sesleri"]')?.textContent?.includes('Yükleniyor'), null, { timeout: 90000 })
  log('site sounds all loaded (ms)', Date.now() - t1)
  await sleep(2000)
  log('renderer RSS +site sounds (MB)', (await rendererMb()) - heap0)
  await cpuOver('CL5 tab playing')
  await page.getByRole('tab', { name: 'Rio3224-D2 1' }).click()
  await cpuOver('Rio tab playing')
  await page.getByRole('tab', { name: 'CL5 1' }).click()
  await bar.getByRole('button', { name: 'Duraklat' }).click()
  await sleep(7000) // meters fall, then the audio rests (B6)
  await cpuOver('CL5 tab paused')
} else console.log('skip sound steps (no PERF_OPUS)')

// ---- 4. yüklenen sesler ----
const FILES = '/tmp/perf-uploads/'
let ffmpeg = false
try { execSync('ffmpeg -version', { stdio: 'ignore' }); ffmpeg = true } catch { /* none */ }
if (ffmpeg && UPLOADS > 0) {
  mkdirSync(FILES, { recursive: true })
  const names = Array.from({ length: UPLOADS }, (_, i) => `${FILES}take${i + 1}.wav`)
  for (const [i, f] of names.entries()) {
    if (!existsSync(f)) execSync(`ffmpeg -loglevel error -y -f lavfi -i "anoisesrc=color=pink:amplitude=0.3:seed=${i + 1}:duration=180" -f lavfi -i "sine=frequency=${200 + i * 30}:duration=180" -filter_complex "[0][1]amerge=inputs=2" -ar 48000 -c:a pcm_s24le ${f}`)
  }
  const wsId = page.url().match(/\/w\/([^/?#]+)/)[1]
  await page.goto(`${BASE}/p/${wsId}/equipment`)
  await page.getByRole('button', { name: 'Yüklediğim sesler' }).click()
  const before = await page.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0)
  await longTasks()
  const t2 = Date.now()
  await page.locator('input[type=file][aria-label="Dosya ekle"]').setInputFiles(names)
  await page.waitForFunction((n) => document.querySelector('[role=group][aria-label="Yüklediğim sesler"]')?.textContent?.includes(`${n} kanal`), UPLOADS * 2, { timeout: 600000 })
  log(`upload ${UPLOADS}×3 min stereo (ms)`, Date.now() - t2)
  const long = await longTasks()
  log('upload longest main-thread block (ms)', long.length ? Math.max(...long) : 0)
  log('upload main-thread blocked total (ms)', long.reduce((s, d) => s + d, 0))
  await sleep(1000)
  const after = await page.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0)
  log('upload stored (MB)', (after - before) / 1048576)
  await page.goto(`${BASE}/p/${wsId}`)
  const heap1 = await rendererMb()
  const t3 = Date.now()
  await page.getByRole('link', { name: 'Çalışma alanını aç →' }).click()
  await page.getByRole('tab', { name: 'CL5 1' }).click()
  await page.mouse.click(5, 300)
  await page.waitForFunction(() => !document.querySelector('[role=region]')?.textContent?.includes('Yükleniyor'), null, { timeout: 120000 }).catch(() => {})
  log('uploads loaded for playing (ms)', Date.now() - t3)
  await sleep(2000)
  log('renderer RSS +uploads playing (MB)', (await rendererMb()) - heap1)
  await cpuOver('CL5 tab playing uploads')
}

await browser.close()
server.kill()
const out = arg('json')
if (out) writeFileSync(out, JSON.stringify(result, null, 2))
