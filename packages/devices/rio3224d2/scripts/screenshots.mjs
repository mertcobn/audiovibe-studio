// Screenshots of every demo state (front) and the rear panel, at deviceScaleFactor 2.
// Starts the Vite dev server itself. Output: scripts/out/ (not committed).
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

// Playwright is not a dependency: the pre-installed global one is used (as in apps/web/e2e).
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'scripts/out')
mkdirSync(out, { recursive: true })
const port = 5182
const server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'pipe', detached: true })
await new Promise((ok) => server.stdout.on('data', (d) => String(d).includes('Local') && ok()))

const states = ['empty', 'inputs', 'outputs', 'selected', 'leds', 'phantom', 'master-off', 'off']
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 2448, height: 1300 }, deviceScaleFactor: 2 })
try {
  for (const s of [...states.map((k) => [k, 'front']), ['empty', 'rear']]) {
    const [state, side] = s
    await page.goto(`http://localhost:${port}/?state=${state}&side=${side}`)
    await page.waitForSelector('svg.rio-root')
    if (state === 'selected') await page.hover('[data-jack="IN12"]')
    const svg = await page.$('svg.rio-root')
    const name = side === 'rear' ? 'rear' : state
    await svg.screenshot({ path: join(out, `${name}.png`) })
    console.log('saved', name)
  }
  // the display in each menu: DEC+INC together go to the next menu (OM p.12)
  await page.goto(`http://localhost:${port}/?state=phantom`)
  await page.waitForSelector('svg.rio-root')
  await page.focus('svg.rio-root')
  const panel = await page.$('.d2-ctrl-panel')
  for (const menu of ['meter', 'gain', '48v', 'hpf', 'hpf-f', 'gc', 'setup', 'information']) {
    await page.waitForTimeout(1200)
    await panel.screenshot({ path: join(out, `display-${menu}.png`) })
    console.log('saved display', menu)
    await page.keyboard.down('ArrowLeft')
    await page.keyboard.down('ArrowRight')
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.up('ArrowRight')
  }
} finally {
  await browser.close()
  process.kill(-server.pid)
}
