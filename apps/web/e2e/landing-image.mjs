// Tanıtım sayfasındaki CL5 görüntüsünü üretir: sitenin kendi CL5'i, sitenin sesleri çalarken, zeminsiz.
// CL5'in görünümü değişince yeniden çalıştır: E2E_OPUS=<Opus kopyaları> node e2e/landing-image.mjs  (dev sunucusu 5200'de açık olmalı, ffmpeg gerekir)
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }
const OPUS = process.env.E2E_OPUS
if (!OPUS) { console.log('E2E_OPUS yok'); process.exit(1) }

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'tr-TR', colorScheme: 'dark' })
await page.route(/\/audio\/ch\d+\.m4a$/, (r) => r.fulfill({ status: 200, contentType: 'audio/ogg', body: readFileSync(`${OPUS}/${r.request().url().match(/(ch\d+)\.m4a$/)[1]}.opus`) }))
await page.goto('http://localhost:5200/login')
await page.getByRole('button', { name: /Önizlemeyi aç/ }).click()
await page.getByRole('button', { name: 'Yamaha CL5', exact: true }).click()
await page.getByRole('button', { name: 'Yamaha Rio3224-D3 ekle' }).click()
await page.getByRole('button', { name: 'Sitenin sesleri' }).click()
await page.getByRole('tab', { name: 'CL5 1', exact: true }).click()
const console_ = page.locator('.cl5-root')
await console_.waitFor()
const play = page.getByRole('button', { name: 'Oynat', exact: true })
await play.click({ timeout: 5000 }).catch(() => {})
await page.waitForTimeout(12_000)
// Zeminler kalkar, yalnız konsol kalır.
await page.addStyleTag({ content: 'html, body, #root, #root :has(.cl5-root), .cl5-root { background: transparent !important } [role=tabpanel] .absolute.bottom-3 { display: none !important }' })
const dir = mkdtempSync(join(tmpdir(), 'landing-'))
await page.locator('.cl5-root').screenshot({ path: join(dir, 'cl5.png'), omitBackground: true })
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(dir, 'cl5.png'), '-c:v', 'libwebp', '-quality', '82', new URL('../public/landing-cl5.webp', import.meta.url).pathname])
rmSync(dir, { recursive: true })
await browser.close()
