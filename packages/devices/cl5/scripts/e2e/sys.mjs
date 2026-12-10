import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const pg = await b.newPage({ viewport: { width: 1800, height: 1100 } })
const errs = []; pg.on('pageerror', (e) => errs.push(e.message))
let pass = 0, fail = 0
const check = (name, ok, extra = '') => { if (ok) pass++; else fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + ' ' + extra) }
await pg.goto('http://localhost:5199/'); await pg.waitForTimeout(1200)
const ts = pg.locator('.touch-screen')
const mf = (i) => pg.locator('.centralogic .encoder').nth(i)
const wheel = async (i, n) => { for (let k = 0; k < Math.abs(n); k++) await mf(i).dispatchEvent('wheel', { deltaY: n > 0 ? -100 : 100 }) }
const type = async (s) => { for (const ch of s) await ts.locator('.kb-key', { hasText: new RegExp('^' + ch + '$') }).first().click() }
await pg.locator('button', { hasText: /^SETUP$/ }).first().click()
// DATE/TIME
await ts.locator('.setup-btn', { hasText: 'DATE' }).click()
check('date/time window', (await ts.locator('.dt-win').count()) === 1)
const vals = async () => ts.locator('.dt-win .sk-value').allTextContents()
const v0 = await vals()
await ts.locator('.dt-win .sk-wrap').nth(3).click() // hour knob
await wheel(3, 2)
const v1 = await vals()
check('hour +2 with multifunction 4', (+v1[3] - +v0[3] + 24) % 24 === 2 || +v1[3] === 23, `${v0[3]}->${v1[3]}`)
await ts.locator('.dt-win .dt-mode').nth(1).click() // 12-hour
await ts.locator('.dt-win button', { hasText: /^OK$/ }).click()
const clk = await pg.locator('.fa-clock, .fa-time').first().textContent().catch(() => '')
const anyClock = await pg.evaluate(() => [...document.querySelectorAll('.touch-screen *')].map((e) => e.childNodes.length === 1 && e.textContent).find((t) => t && /^\d{1,2}:\d\d:\d\d(am|pm)$/.test(t)))
check('clock shows 12-hour format', !!anyClock, String(anyClock || clk))
// NETWORK
await ts.locator('.setup-btn', { hasText: 'NETWORK' }).click()
const nv = async () => ts.locator('.net-win .sk-value').allTextContents()
check('network defaults', (await nv()).slice(0, 4).join('.') === '192.168.0.128', (await nv()).join(','))
await ts.locator('.net-win .sk-wrap').nth(3).click()
await wheel(3, 1)
check('ip last byte 129', (await nv())[3] === '129', (await nv()).join(','))
await ts.locator('.net-win button', { hasText: /^OK$/ }).click()
await ts.locator('.setup-btn', { hasText: 'NETWORK' }).click()
check('network kept', (await nv())[3] === '129')
await ts.locator('.net-win button', { hasText: 'CANCEL' }).click()
// brightness bank and knob
const bk = ts.locator('.setup-bright .sk-wrap').nth(3) // SCREEN
const ang = async () => bk.locator('.sk-pointer').evaluate((e) => e.style.transform)
const a0 = await ang(); await bk.click(); await wheel(3, -2)
check('screen brightness turns', (await ang()) !== a0)
await ts.locator('button', { hasText: 'BANK B' }).click()
check('bank B other value', (await ang()) === a0)
await ts.locator('button', { hasText: 'BANK A' }).click()
// CONSOLE LOCK without password
await ts.locator('.setup-lock').click()
check('lock screen', (await ts.locator('.lock-screen').count()) === 1)
// fader blocked while locked
const caps = pg.locator('.fader-track')
const top0 = await caps.nth(1).locator('.fader-cap').evaluate((e) => e.style.top)
const capUp = async () => {
  const r = await caps.nth(1).boundingBox(); const c = await caps.nth(1).locator('.fader-cap').boundingBox()
  await pg.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await pg.mouse.down()
  await pg.mouse.move(r.x + r.width / 2, r.y + 5, { steps: 5 }); await pg.mouse.up()
}
await capUp()
check('fader blocked while locked', (await caps.nth(1).locator('.fader-cap').evaluate((e) => e.style.top)) === top0)
await ts.locator('.lock-screen').click()
check('unlocked', (await ts.locator('.lock-screen').count()) === 0)
await capUp()
check('fader works again', (await caps.nth(1).locator('.fader-cap').evaluate((e) => e.style.top)) !== top0)
// lock with password
await ts.locator('.setup-btn', { hasText: 'PASSWORD' }).click()
await type('ab'); await ts.locator('.kbw-field').nth(2).click(); await type('ab'); await ts.locator('.kbw-top button', { hasText: 'OK' }).click()
await ts.locator('.setup-lock').click()
check('authorization asked', (await ts.locator('.kbw').count()) === 1)
await type('ab'); await ts.locator('.kbw-top button', { hasText: 'OK' }).click()
check('locked with password', (await ts.locator('.lock-screen').count()) === 1)
await ts.locator('.lock-screen').click(); await type('zz'); await ts.locator('.kbw-top button', { hasText: 'OK' }).click()
check('wrong password keeps lock', (await ts.locator('.lock-screen').count()) === 1)
await ts.locator('.lock-screen').click(); await type('ab'); await ts.locator('.kbw-top button', { hasText: 'OK' }).click()
check('unlocked with password', (await ts.locator('.lock-screen').count()) === 0)
check('no page errors', errs.length === 0, errs.join(' | '))
console.log(`${pass} pass, ${fail} fail`)
await pg.screenshot({ path: (process.argv[2] ?? '.') + '/sys.png' })
await b.close()
