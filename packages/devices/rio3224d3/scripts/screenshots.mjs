// Screenshots of every demo state (front), the rear panel and the LCD's screens, at deviceScaleFactor 2.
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
const port = 5183
const server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'pipe', detached: true })
await new Promise((ok) => server.stdout.on('data', (d) => String(d).includes('Local') && ok()))

const states = ['empty', 'inputs', 'outputs', 'selected', 'leds', 'phantom', 'active-off', 'off']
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

  // the LCD screens, reached with the keyboard (P PHONES/METER, F FUNCTION, M MENU/HOME, Backspace Back, Enter switch, arrows turn)
  await page.goto(`http://localhost:${port}/?state=phantom`)
  await page.waitForSelector('svg.rio-root')
  await page.focus('svg.rio-root')
  const ctrl = await page.$('.rio-panel')
  const tap = async (k) => { await page.keyboard.down(k); await page.waitForTimeout(60); await page.keyboard.up(k) }
  const hold = async (k, ms) => { await page.keyboard.down(k); await page.waitForTimeout(ms) }
  const shot = async (name) => {
    await page.waitForTimeout(250)
    await ctrl.screenshot({ path: join(out, `lcd-${name}.png`) })
    console.log('saved lcd', name)
  }
  const steps = [
    ['home', []],
    ['phones', ['p']],
    ['meter-in', ['p', 'ArrowRight', 'ArrowRight']],
    ['edit-in', ['Enter']],
    ['edit-in-48v', ['Enter', 'ArrowUp']],
    ['meter-aes', ['Backspace', 'p', 'p', 'p', 'p', 'p', 'p']],
    ['edit-out', ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Enter']],
    ['menu-top', ['m', 'm']],
    ['menu-system', ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight']],
    ['setup-unitid', ['ArrowLeft', 'ArrowLeft', 'Enter']],
    ['setup-brightness', ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']],
    ['setup-startup-edit', ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'Enter', 'ArrowRight']],
    ['control-ip', ['Backspace', 'Backspace', 'ArrowRight', 'Enter', 'ArrowRight', 'Enter']],
    ['system-name', ['Backspace', 'Backspace', 'ArrowRight', 'Enter']],
    ['dante-primary', ['Backspace', 'ArrowRight', 'Enter', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']],
    ['function-assign', ['m', 'm', 'Enter', 'ArrowRight']],
  ]
  for (const [name, keys] of steps) {
    for (const k of keys) await tap(k)
    if (name === 'function-assign') { await hold('f', 1300); await page.keyboard.up('f') }
    await shot(name)
  }
  await tap('Enter')
  await shot('function-list')
  await tap('m')
  await hold('m', 1300)
  await shot('contrast-brightness')
  await page.keyboard.up('m')
  await page.keyboard.down('m'); await page.keyboard.down('Backspace'); await page.waitForTimeout(3300)
  await page.keyboard.up('m'); await page.keyboard.up('Backspace')
  await shot('panel-locked')
} finally {
  await browser.close()
  process.kill(-server.pid)
}
