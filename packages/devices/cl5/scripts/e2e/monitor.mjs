// Build step 5.1: CUE and MONITOR signals. The computer's speakers play the console's PHONES output
// (Mert, step 5): MONITOR source (STEREO) or, while a cue is on, the cue. Also MONITOR OUT / CUE OUT
// on output ports, CUE and MONITOR meters. Needs the Opus copies (see README).
import { start } from './lib.mjs'
const t = await start({ audio: true, init: () => {
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__l) {
      const sp = this.context.createChannelSplitter(2)
      const mk = () => { const a = this.context.createAnalyser(); a.fftSize = 4096; return a }
      window.__l = mk(); window.__r = mk()
      orig.call(this, sp); orig.call(sp, window.__l, 0); orig.call(sp, window.__r, 1)
    }
    return orig.call(this, dest, ...rest)
  }
} })
const { pg, ts, st, run, check, press, blockA, fa } = t
const eng = (expr) => pg.evaluate(async (e) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
  return new Function('m', 'return ' + e)(await import(url))
}, expr)
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const editMon = (code) => run(`m.useStore.getState().editMonitor((c) => { ${code} })`)
/** Peak dBFS of the left/right speaker and of an engine expression over the same window. */
const measure = (expr = '-Infinity', ms = 2500) => pg.evaluate(async ({ expr, ms }) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop()
  const m = await import(url)
  const f = new Function('m', 'return ' + expr)
  const pk = { l: 0, r: 0 }
  let e = -Infinity
  for (let k = 0; k < ms / 40; k++) {
    for (const s of ['l', 'r']) { const b = new Float32Array(4096); window['__' + s].getFloatTimeDomainData(b); for (const v of b) pk[s] = Math.max(pk[s], Math.abs(v)) }
    e = Math.max(e, f(m))
    await new Promise((r) => setTimeout(r, 40))
  }
  const db = (a) => (a > 0 ? 20 * Math.log10(a) : -Infinity)
  return { l: db(pk.l), r: db(pk.r), e }
}, { expr, ms })
const silent = async () => { await pg.waitForTimeout(400); const o = await measure('-Infinity', 1000); return o.l === -Infinity && o.r === -Infinity }
const maxOf = async (expr, ms = 2500) => (await measure(expr, ms)).e
const TRIM_DB = 20 * Math.log10(0.2) // engine.ts SPEAKER_TRIM
const UNITY = await st('s.console.channels.CH1.fader') // line check: 0 dB

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)

// PHONES = MONITOR (STEREO)
const o0 = await measure('Math.max(...m.monitorMeters.getState().monitor.slice(0, 2))')
check('5 PHONES: the band on both speakers (MONITOR source STEREO)', o0.l > -40 && o0.r > -40, JSON.stringify(o0))
check('5 MONITOR L/R meters move', o0.e > -40)
await editMon(`c.monitor.monitor.fader = 0`)
check('5 MONITOR FADER −∞ → PHONES silent (PHONES LEVEL LINK)', await silent())
await editMon(`c.monitor.monitor.phonesLink = false`)
check('5 PHONES LEVEL LINK off → PHONES back', (await measure()).l > -40)
await editMon(`c.monitor.monitor.phonesLink = true; c.monitor.monitor.fader = ${UNITY}`)
await editMon(`c.monitor.monitor.dimmerOn = true`)
check('5 DIMMER does not act on PHONES', (await measure()).l > -40)
await editMon(`c.monitor.monitor.dimmerOn = false`)

// input cue: CH5 [CUE] on the panel, PFL
await edit(`for (let n = 1; n <= 26; n++) if (n !== 5) c.channels['CH' + n].fader = 0`) // the rest of the band out of STEREO
await press(blockA.nth(4).locator('.key-cue'))
await pg.waitForTimeout(300)
check('5 CH5 [CUE] lit, METER field shows IN', (await st('s.console.channels.CH5.cue')) && (await pg.locator('.fa-meter-title').textContent()) === 'IN')
await edit(`c.channels.CH5.fader = 0; c.channels.CH5.on = false`)
await pg.waitForTimeout(300)
const o1 = await measure('Array.from({length:32},(_,k)=>m.rioMeters.getState().inputs["Y1."+(k+1)] ?? -Infinity)[4] ?? -Infinity')
check('5 PFL: CH5 heard with fader −∞ and [ON] off, at its input level', o1.l > -60 && Math.abs(o1.l - (o1.e + TRIM_DB)) < 2 && Math.abs(o1.l - o1.r) < 0.5, JSON.stringify(o1))
const cueBars = async () => { let h = 0; for (let k = 0; k < 25; k++) { h = Math.max(h, await pg.locator('.fa-meter .fa-bar-level').first().evaluate((e) => parseFloat(e.style.height) || 0)); await pg.waitForTimeout(100) } return h }
check('5 METER field L bar shows the cue', (await cueBars()) > 0)
const cueCol = () => pg.locator('.meter-section .mb-col').nth(35).locator('.mb-green, .mb-red').count() // MIX 24, MTRX 8, ST L/R, MONO, CUE L
let n = 0; for (let k = 0; k < 25; k++) { n = Math.max(n, await cueCol()); await pg.waitForTimeout(100) }
check('5 Meter section CUE L LEDs lit', n > 0)
await editMon(`c.monitor.cue.input = 'AFL'`)
check('5 AFL with [ON] off → silent', await silent())
await editMon(`c.monitor.cue.input = 'PFL'`)
await edit(`c.channels.CH5.on = true; c.channels.CH5.fader = ${UNITY}`)

// MONITOR OUT on a port: DANTE 36 (MONITOR OUT L) → Rio OUT 1; CUE INTERRUPTION
await edit(`c.dante.outputPatch[1][0] = 36`)
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].fader = ${UNITY}`)
check('5 Rio OUT 1 ← MONITOR OUT L carries the cue (CUE INTERRUPTION on)', (await maxOf('Array.from({length:24},(_,k)=>m.rioOutMeters.getState().jacks["Y1.OUT"+(k+1)] ?? -Infinity)[0] ?? -Infinity')) > -50)

// cancel the cue from the METER field (RM p112 NOTE)
await pg.locator('.fa-meter').click()
check('5 METER field press clears the cue', !(await st('s.console.channels.CH5.cue')))
const o2 = await measure()
check('5 cue off → PHONES back to STEREO (the band)', o2.l > -40 && o2.r > -40, JSON.stringify(o2))

// output cue: MIX 1 PFL
await edit(`c.channels.CH1.sends[0].level = ${UNITY}; for (let n = 1; n <= 26; n++) c.channels['CH' + n].on = n === 1`)
await editMon(`c.channels.MIX1.cue = true`) // the [CUE] key itself is tested in monmeter.mjs
check('5 MIX 1 PFL cue: the kick (MIX 1 fader still −∞)', (await measure()).l > -60)

// METER screen CUE / MONITOR bars
await fa('METER').click().catch(() => pg.locator('.fa-meter').click())
if ((await st('s.surface.screen')) !== 'METER') await pg.locator('.fa-meter').click()
await ts.locator('.mt-tab', { hasText: 'OUTPUT' }).click()
const grpBar = (title) => ts.locator('.mt-group', { has: pg.locator('.mt-gtitle', { hasText: new RegExp(`^${title}$`) }) }).locator('.mt-fill').first().evaluate((e) => parseFloat(e.style.height) || 0)
// only the kick is on: a 2.5 s window can fall on a bar without it, so watch up to 6 s
let cb = 0; for (let k = 0; k < 60 && cb === 0; k++) { cb = Math.max(cb, await grpBar('CUE')); await pg.waitForTimeout(100) }
check('5 METER screen CUE bar moves', cb > 0)
await t.finish()
