// Build step 7.1: the oscillator's signal (RM p114-118, OM p63). Sine, 2CH, pink and burst noise from
// the OSCILLATOR window; to a bus (added) and to an input channel (in place of its input); the OSC
// meters, the input channel meter and the MONITOR screen meters. Needs the Opus copies (see README).
import { start } from './lib.mjs'
const t = await start({ audio: true, init: () => {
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
} })
const { pg, ts, st, run, check, fa, mf } = t
const eng = (expr) => pg.evaluate(async (e) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
  return new Function('m', 'return ' + e)(await import(url))
}, expr)
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const editMon = (code) => run(`m.useStore.getState().editMonitor((c) => { ${code} })`)
/** Peak dBFS of each speaker side, the frequency (upward zero crossings) of each, and an engine expression's maximum. */
const measure = (expr = '-Infinity', ms = 2000) => pg.evaluate(async ({ expr, ms }) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop()
  const m = await import(url)
  const f = new Function('m', 'return ' + expr)
  const pk = { l: 0, r: 0 }
  const hz = { l: 0, r: 0 }
  let e = -Infinity
  for (let k = 0; k < ms / 40; k++) {
    for (const s of ['l', 'r']) {
      const a = window['__' + s]
      const b = new Float32Array(a.fftSize)
      a.getFloatTimeDomainData(b)
      let z = 0
      for (let i = 0; i < b.length; i++) { pk[s] = Math.max(pk[s], Math.abs(b[i])); if (i && b[i - 1] < 0 && b[i] >= 0) z++ }
      hz[s] = (z / b.length) * a.context.sampleRate
    }
    e = Math.max(e, f(m))
    await new Promise((r) => setTimeout(r, 40))
  }
  const db = (a) => (a > 0 ? 20 * Math.log10(a) : -Infinity)
  return { l: db(pk.l), r: db(pk.r), hzL: Math.round(hz.l), hzR: Math.round(hz.r), e }
}, { expr, ms })
const TRIM_DB = 20 * Math.log10(0.2) // engine.ts SPEAKER_TRIM
const near = (a, b, tol = 1) => Math.abs(a - b) <= tol
const UNITY = await st('s.console.channels.CH1.fader') // line check: 0 dB
const oscL = 'm.rioMeters.getState().ports["OSC L"] ?? -Infinity'
const oscR = 'm.rioMeters.getState().ports["OSC R"] ?? -Infinity'
const win = () => ts.locator('.oscw')
const bar = (loc) => loc.locator('.proc-meter-fill').first().evaluate((e) => parseFloat(e.style.height) || 0)
const barMax = async (loc) => { let h = 0; for (let k = 0; k < 15; k++) { h = Math.max(h, await bar(loc)); await pg.waitForTimeout(80) } return h }

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
await pg.waitForTimeout(1000)

// MONITOR screen meters (L/R/C) follow the MONITOR signal
await fa('MONITOR').click()
check('MONITOR screen L meter moves with the band (MONITOR source STEREO)', (await barMax(ts.locator('.mon-meterfield .mon-meter').first())) > 0)

// The band out of STEREO: only the oscillator from here on
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].fader = 0`)
await pg.waitForTimeout(600)
const quiet = await measure()
check('band faders down: speakers silent', quiet.l === -Infinity && quiet.r === -Infinity, JSON.stringify(quiet))

// OSCILLATOR window: SINE WAVE, OUTPUT on, nothing assigned
await ts.locator('.mon-sec.mon-osc .mon-display').click()
await win().locator('button', { hasText: /^SINE WAVE$/ }).click()
check('OSC meters empty while OUTPUT is off', (await measure(oscL, 600)).e === -Infinity)
await win().locator('.oscw-right button', { hasText: 'OUTPUT' }).click()
await pg.waitForTimeout(400)
const m0 = await measure(oscL, 1000)
check('OUTPUT on: OSC meter at LEVEL (-40 dB sine peak)', near(m0.e, -40, 0.5), JSON.stringify(m0))
check('OSC meter bar in the window moves', (await barMax(win().locator('.oscw-right'))) > 0)
check('not assigned: speakers still silent', (await measure()).l === -Infinity)

// LEVEL with the touch-and-turn: press the knob, turn a multifunction knob (+10 dB)
await win().locator('.sk-wrap', { hasText: 'LEVEL' }).first().click()
await mf(0, 10)
check('LEVEL knob → -30 dB', (await st('s.console.monitor.oscillator.level')) === -30)
check('OSC meter follows LEVEL', near((await measure(oscL, 800)).e, -30, 0.5))

// To the STEREO L bus: added onto the bus, out through STEREO (BAL center -3 dB) → PHONES L only
await win().locator('.oscw-assign .mon-assign', { hasText: 'ST L' }).first().click()
await pg.waitForTimeout(500)
const s1 = await measure()
check('ST L assigned: 1 kHz on the left speaker, at LEVEL - 3 dB BAL', near(s1.l, -30 - 3 + TRIM_DB, 1) && near(s1.hzL, 1000, 30), JSON.stringify(s1))
check('ST L assigned: right speaker silent', s1.r === -Infinity, JSON.stringify(s1))
await edit(`c.channels.STL.on = false`)
await pg.waitForTimeout(400)
check('STEREO [ON] off: the oscillator on the bus is cut too', (await measure('-Infinity', 800)).l === -Infinity)
await edit(`c.channels.STL.on = true`)

// FREQ
await editMon(`c.monitor.oscillator.freq = 250`)
await pg.waitForTimeout(400)
check('FREQ 250 Hz heard', near((await measure()).hzL, 250, 15))
await editMon(`c.monitor.oscillator.freq = 1000`)

// SINE WAVE 2CH to ST L and ST R: ODD(L) 1 kHz left, EVEN(R) 400 Hz right (RM p117-118)
await win().locator('button', { hasText: 'SINE WAVE 2CH' }).click()
await win().locator('.oscw-assign .mon-assign', { hasText: 'ST R' }).first().click()
await pg.waitForTimeout(500)
const s2 = await measure()
check('2CH: left 1 kHz, right 400 Hz', near(s2.hzL, 1000, 30) && near(s2.hzR, 400, 20) && s2.r > -80, JSON.stringify(s2))
const m2 = await measure(`[${oscL}, ${oscR}]`, 300)
check('2CH: two OSC meters (L and R)', (await win().locator('.oscw-right .mon-meter').count()) === 2)
check('2CH: EVEN(R) meter at its LEVEL (-40 dB)', near(await eng(`m.rioMeters.getState().ports["OSC R"]`), -40, 0.5), JSON.stringify(m2))

// PINK NOISE: many zero crossings, both sides (one signal for every destination)
await win().locator('button', { hasText: 'PINK NOISE' }).click()
await pg.waitForTimeout(500)
const s3 = await measure()
check('PINK NOISE on both speakers', s3.l > -60 && s3.r > -60 && s3.hzL > 1500, JSON.stringify(s3))
const lpOff = s3.l
await editMon(`c.monitor.oscillator.lpf = { on: true, freq: 100 }`)
await pg.waitForTimeout(500)
const s4 = await measure()
check('PINK NOISE LPF 100 Hz: fewer zero crossings', s4.hzL < s3.hzL / 3, JSON.stringify({ off: s3.hzL, on: s4.hzL, lpOff }))
await editMon(`c.monitor.oscillator.lpf = { on: false, freq: 10000 }`)

// BURST NOISE: noise for WIDTH, silence for INTERVAL
await editMon(`c.monitor.oscillator.width = 0.3; c.monitor.oscillator.interval = 1`)
await win().locator('button', { hasText: 'BURST NOISE' }).click()
const seen = new Set()
for (let k = 0; k < 30; k++) { seen.add((await measure('-Infinity', 40)).l > -80 ? 'on' : 'off'); await pg.waitForTimeout(40) }
check('BURST NOISE: on and off in turn', seen.has('on') && seen.has('off'), [...seen].join(','))

// To an input channel: in place of its input, before the digital gain and the fader
await win().locator('button', { hasText: /^SINE WAVE$/ }).click()
await win().locator('.oscw-assign .mon-assign', { hasText: 'ST L' }).first().click()
await win().locator('.oscw-assign .mon-assign', { hasText: 'ST R' }).first().click()
await win().locator('.oscw-tabs button', { hasText: 'CH1-48' }).click()
await win().locator('.oscw-assign .mon-assign', { hasText: /^CH ?5(?!\d)/ }).first().click()
check('CH5 assigned', await st('s.console.monitor.oscillator.assign.join() === "CH5"'))
await edit(`c.channels.CH5.fader = ${UNITY}; c.channels.CH5.digitalGain = 6`)
await pg.waitForTimeout(500)
const s5 = await measure()
// LEVEL -30, +6 digital gain, center pan -3 dB, BAL -3 dB
check('CH5: the sine replaces the snare, both speakers', near(s5.l, -30 + 6 - 6 + TRIM_DB, 1) && near(s5.hzL, 1000, 30) && near(s5.l, s5.r, 0.5), JSON.stringify(s5))
const lvl = () => pg.evaluate(async () => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop()
  const e = await import(url)
  const s = (await import(storeUrl())).useStore.getState().console
  const meter = await import('/src/model/meter.ts')
  const r = e.rioMeters.getState()
  return [meter.inputChannelLevel(s, 'CH5', { 1: r.levels }, 'PRE D.GAIN', r.ports), meter.inputChannelLevel(s, 'CH5', { 1: r.levels }, 'POST D.GAIN', r.ports)]
})
const [pre, post] = await lvl()
check('CH5 meter: oscillator level at PRE D.GAIN, +6 at POST D.GAIN', near(pre, -30, 0.5) && near(post, -24, 0.5), `${pre} ${post}`)
await edit(`c.patch.input.CH5 = null`)
await pg.waitForTimeout(400)
check('CH5 unpatched: the oscillator still plays', near((await measure()).l, s5.l, 1))

// OUTPUT off: back to the channel's own input (unpatched now: silent)
await win().locator('.oscw-right button', { hasText: 'OUTPUT' }).click()
await pg.waitForTimeout(500)
const s6 = await measure()
check('OUTPUT off: silent', s6.l === -Infinity && s6.r === -Infinity, JSON.stringify(s6))
await pg.waitForTimeout(2500) // the meter falls 30 dB/s (source.ts)
check('OUTPUT off: OSC meter empty', (await eng(oscL)) === -Infinity, String(await eng(oscL)))
await t.finish()
