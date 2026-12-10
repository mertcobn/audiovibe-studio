// Step 8 (a): a browser that cannot load the oscillator worklet still plays the console
// (engine.ts startOscillator); one that cannot load the mixer says so in the source player.
// Needs the Opus copies (see README).
import { start } from './lib.mjs'

const tap = () => {
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__l) {
      const sp = this.context.createChannelSplitter(2)
      const mk = () => { const a = this.context.createAnalyser(); a.fftSize = 8192; return a }
      window.__l = mk(); window.__r = mk()
      orig.call(this, sp); orig.call(sp, window.__l, 0); orig.call(sp, window.__r, 1)
    }
    return orig.call(this, dest, ...rest)
  }
}
/** A browser that cannot load worklet `name`: its addModule rejects (Playwright's routing does not reach worklet fetches). */
const failWorklet = (name) => `{
  const orig = AudioWorklet.prototype.addModule
  AudioWorklet.prototype.addModule = function (url, ...rest) {
    return String(url).includes('${name}') ? Promise.reject(new DOMException('blocked by test', 'AbortError')) : orig.call(this, url, ...rest)
  }
}`
const engOf = (pg) => (expr) => pg.evaluate(async (e) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
  return new Function('m', 'return ' + e)(await import(url))
}, expr)
/** Loudest speaker peak, dBFS, over `ms`. */
const peak = (pg, ms = 2000) => pg.evaluate(async (ms) => {
  let pk = 0
  for (let k = 0; k < ms / 40; k++) {
    for (const a of [window.__l, window.__r]) {
      if (!a) continue
      const b = new Float32Array(a.fftSize)
      a.getFloatTimeDomainData(b)
      for (const v of b) pk = Math.max(pk, Math.abs(v))
    }
    await new Promise((r) => setTimeout(r, 40))
  }
  return pk > 0 ? 20 * Math.log10(pk) : -Infinity
}, ms)
const waitStatus = async (eng, pg) => {
  for (let i = 0; i < 120 && !['ready', 'error'].includes(await eng('m.transport.getState().status')); i++) await pg.waitForTimeout(1000)
  return eng('m.transport.getState().status')
}

// 1. The oscillator worklet does not load
{
  const t = await start({ audio: true, init: tap, allowErrors: /Oscillator failed to load/ })
  const { pg, check, run } = t
  let oscErr = false
  pg.on('console', (m) => { if (/Oscillator failed to load/.test(m.text())) oscErr = true })
  await pg.addInitScript(failWorklet('oscWorklet'))
  await pg.reload({ waitUntil: 'domcontentloaded' })
  await pg.waitForSelector('.touch-screen')
  const eng = engOf(pg)
  const status = await waitStatus(eng, pg)
  await pg.mouse.click(5, 5)
  await pg.waitForTimeout(1000)
  check('no oscillator: the source loads (status ready)', status === 'ready', status)
  check('no oscillator: the failure is logged', oscErr)
  check('no oscillator: no AUDIO FAILED TO LOAD', (await pg.locator('.sp-status').textContent()) === '')
  const p0 = await eng('m.transport.getState().position')
  await pg.waitForTimeout(1500)
  const p1 = await eng('m.transport.getState().position')
  check('no oscillator: the player runs', p1 > p0, `${p0} → ${p1}`)
  const lvl = await peak(pg)
  check('no oscillator: the band is heard (PHONES)', lvl > -40, String(lvl))
  check('no oscillator: Rio input meters move', (await eng('Math.max(...Array.from({length:32},(_,k)=>m.rioMeters.getState().inputs["Y1."+(k+1)] ?? -Infinity))')) > -60)
  // Turning the oscillator on does nothing, and breaks nothing
  await run(`m.useStore.getState().editMonitor((c) => { c.monitor.oscillator.output = true; c.monitor.oscillator.assign = ['STL'] })`)
  await pg.waitForTimeout(500)
  check('no oscillator: OSC on, the band still plays', (await peak(pg, 1000)) > -40)
  await t.finish()
}

// 2. The mixer worklet does not load. Since Plan 3b the source belongs to the shared engine
// (packages/engine) and plays on; the console logs its failure and keeps working.
{
  const t = await start({ audio: true, init: tap, allowErrors: /Console mixer failed to start/ })
  const { pg, check } = t
  let mixErr = false
  pg.on('console', (m) => { if (/Console mixer failed to start/.test(m.text())) mixErr = true })
  await pg.addInitScript(failWorklet('mixWorklet'))
  await pg.reload({ waitUntil: 'domcontentloaded' })
  await pg.waitForSelector('.touch-screen')
  const eng = engOf(pg)
  await waitStatus(eng, pg)
  await pg.waitForTimeout(1000)
  check('no mixer: the failure is logged', mixErr)
  check('no mixer: the console still works (CH1 ON toggles)', await (async () => {
    const before = await t.st('s.console.channels.CH1.on')
    await t.press(t.blockA.nth(0).locator('.key-on'))
    return (await t.st('s.console.channels.CH1.on')) !== before
  })())
  await t.finish()
}
