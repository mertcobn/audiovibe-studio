// Test checklist 12 (with sound): source player, head amp GAIN, strip LEDs, OVER, patch-following meters,
// fader/ON on the STEREO output (build step 2). Needs the Opus copies (see README). Output RMS is read from an
// AnalyserNode spliced in front of the AudioContext destination.
import { start } from './lib.mjs'
const t = await start({ audio: true, init: () => {
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__an) {
      const an = this.context.createAnalyser(); an.fftSize = 8192
      orig.call(an, dest); window.__an = an
      return orig.call(this, an, ...rest)
    }
    return orig.call(this, dest, ...rest)
  }
} })
const { pg, ts, st, listen, check, press, blockA, central, clickTrack } = t
const eng = (expr) => pg.evaluate(async (e) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
  const m = await import(url)
  return new Function('m', 'return ' + e)(m)
}, expr)
const rms = () => pg.evaluate(async () => {
  const an = window.__an; if (!an) return -1
  let sum = 0
  for (let k = 0; k < 10; k++) { const b = new Float32Array(an.fftSize); an.getFloatTimeDomainData(b); for (const v of b) sum += v * v / b.length; await new Promise((r) => setTimeout(r, 30)) }
  return Math.sqrt(sum / 10)
})
/** Highest Rio input level (dBFS) seen over ms. */
const peak = async (input, ms = 2000) => { let m = -Infinity; for (let k = 0; k < ms / 100; k++) { m = Math.max(m, await eng(`Array.from({length:32},(_,k)=>m.rioMeters.getState().inputs["Y1."+(k+1)] ?? -Infinity)[${input - 1}] ?? -Infinity`)); await pg.waitForTimeout(100) } return m }
const leds = (i) => blockA.nth(i).locator('.strip-meter .led-green, .strip-meter .led-red').count()
const maxLeds = async (i, ms = 1500) => { let m = 0; for (let k = 0; k < ms / 100; k++) { m = Math.max(m, await leds(i)); await pg.waitForTimeout(100) } return m }
const time = () => pg.locator('.sp-time span').first().textContent()
const btn = (label) => pg.locator(`.source-player button[aria-label="${label}"]`)

const status0 = await pg.locator('.sp-status').textContent()
check('12 LOADING n/26 counter', /LOADING/.test(status0), status0)
for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
check('12 loaded, status text gone', (await eng('m.transport.getState().status')) === 'ready' && (await pg.locator('.sp-status').textContent()) === '')
await pg.mouse.click(5, 5)
await pg.waitForTimeout(1500)
const t1 = await time(); await pg.waitForTimeout(1200); const t2 = await time()
check('12 click → time runs', t1 !== t2, `${t1} → ${t2}`)
const base = await rms()
check('12 quiet but audible sound', base > 0.0005, String(base))
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2) // into the song, where the kick plays
check('12 strip LEDs move (CH1 kick)', (await maxLeds(0, 3000)) > 0)
// GAIN
const ha = 'Object.values(s.console.dante.ha)[0][0].gain'
const g0 = await st(ha)
const pk0 = await peak(1)
for (let i = 0; i < 12; i++) await blockA.nth(0).locator('.encoder').dispatchEvent('wheel', { deltaY: -50 })
const pk1 = await peak(1)
check('12 GAIN +12 → Rio 1 about +12 dB', (await st(ha)) === g0 + 12 && pk1 - pk0 > 7 && pk1 - pk0 < 17, `${pk0.toFixed(1)} → ${pk1.toFixed(1)}`)
for (let i = 0; i < 40; i++) await blockA.nth(0).locator('.encoder').dispatchEvent('wheel', { deltaY: -50 })
let over = false
for (let k = 0; k < 30 && !over; k++) { over = (await blockA.nth(0).locator('.strip-meter .led-red').count()) > 0; await pg.waitForTimeout(100) }
check('12 +40 more → OVER LED (AD clip)', over)
for (let i = 0; i < 52; i++) await blockA.nth(0).locator('.encoder').dispatchEvent('wheel', { deltaY: 50 })
check('12 gain back', (await st(ha)) === g0)
// meter follows patch
await press(pg.locator('.cl-bank-row').nth(0).locator('.key'))
await ts.locator('.ov-names.top > *').first().click()
await ts.locator('.port-grid .port-btn', { hasText: /^DANTE ?1(?!\d)/ }).first().click()
if (await ts.locator('.dialog-btn', { hasText: 'OK' }).count()) await ts.locator('.dialog-btn', { hasText: 'OK' }).click()
check('12 unpatched CH1 → LEDs off', (await maxLeds(0, 800)) === 0)
check('12 the other channels still play on STEREO', (await rms()) > 0.0005)
await ts.locator('.port-grid .port-btn', { hasText: /^DANTE ?25(?!\d)/ }).first().click()
if (await ts.locator('.dialog-btn', { hasText: 'OK' }).count()) await ts.locator('.dialog-btn', { hasText: 'OK' }).click()
check('12 DANTE 25 → CH1 shows Lead Vox signal', (await maxLeds(0, 3000)) > 0)
await ts.locator('.win-close').first().click()
// transport
const sec = () => eng('m.transport.getState().position')
const a = await sec(); await btn('Forward 10 seconds').click(); const b = await sec()
check('12 ▶▶ +10 s', b - a >= 9 && b - a <= 12, `${a}→${b}`)
await btn('Back 10 seconds').click()
check('12 ◀◀ −10 s', Math.abs((await sec()) - a) <= 2)
await btn('Back to start').click(); await pg.waitForTimeout(1200)
check('12 |◀ → start, keeps playing', (await sec()) <= 3 && (await eng('m.transport.getState().playing')), String(await sec()))
await btn('Pause').click(); const p1 = await time(); await pg.waitForTimeout(1200)
check('12 ❚❚ pauses, time frozen', p1 === (await time()) && !(await eng('m.transport.getState().playing')))
check('12 ❚❚ LEDs off', (await maxLeds(0, 600)) === 0 && (await maxLeds(2, 600)) === 0)
await btn('Play').click(); await pg.waitForTimeout(1200)
check('12 ▶ resumes', (await time()) !== p1)
await btn('Stop').click(); await pg.waitForTimeout(300)
check('12 ■ → 0:00', (await time()).startsWith('0:00'))
await btn('Play').click()
await pg.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2)
const dur = await eng('m.transport.getState().duration')
check('12 bar middle → middle of song', Math.abs((await sec()) - dur / 2) < dur * 0.08, `${await sec()} / ${dur}`)
await pg.mouse.click(bar.x + bar.width - 1, bar.y + bar.height / 2)
await pg.waitForTimeout(4000)
check('12 LOOP on: end → back to start, playing', (await sec()) < dur / 2 && (await eng('m.transport.getState().playing')))
await pg.locator('.sp-loop').click()
await pg.mouse.click(bar.x + bar.width - 1, bar.y + bar.height / 2)
await pg.waitForTimeout(4000)
check('12 LOOP off: stops at end, ▶ shown', !(await eng('m.transport.getState().playing')) && (await pg.locator('.sp-play').getAttribute('aria-label')) === 'Play')
await pg.locator('.sp-loop').click()
await btn('Play').click()
await pg.locator('.sp-info-btn').click()
check('12 i → info with 26 inputs', (await pg.locator('.sp-info-list li, .sp-info-list > *').count()) >= 26)
await pg.locator('.sp-info-close').click()
check('12 ✕ closes info', (await pg.locator('.sp-info').count()) === 0)
// fader / ON on the STEREO output
await press(pg.locator('.cl-bank-row').nth(2).locator('.key'))
await clickTrack(blockA, 0, 0.99)
check('12 CH1 fader down → its input silent', (await st('s.console.channels.CH1.fader')) === 0)
await press(pg.locator('.section.block').nth(0).locator('.bank-key', { hasText: /^1-16$/ }).locator('.key'))
for (let i = 0; i < 16; i++) await clickTrack(blockA, i, 0.99)
const g = await Promise.all(Array.from({ length: 26 }, (_, i) => listen(i + 1)))
check('12 Block A 16 faders down → drums/bass silent, guitars/vocals play', g.slice(0, 16).every((x) => x === 0) && g.slice(16).every((x) => x > 0), g.map((x) => x.toFixed(2)).join(','))
check('12 output still sounds (guitars, vocals)', (await rms()) > 0.0003)
for (let i = 0; i < 8; i++) await press(central.nth(i).locator('.key-on'))
await press(pg.locator('.section.block').nth(0).locator('.bank-key', { hasText: '17-32' }).locator('.key'))
for (let i = 8; i < 10; i++) await press(blockA.nth(i).locator('.key-on'))
await pg.waitForTimeout(300)
const silent = await rms()
check('12 all 26 off → silence', silent < 0.00005, String(silent))
await press(blockA.nth(8).locator('.key-on')); await pg.waitForTimeout(300)
check('12 CH25 ON → lead vocal back on STEREO', (await listen(25)) > 0 && (await listen(1)) === 0)
check('12 ON off → that instrument silent', (await listen(17)) === 0)
await t.finish()
