// Build step 7: talkback with the computer's microphone on the TALKBACK jack (Mert, decision 45; RM
// p114-116). Chromium's fake microphone plays a 600 Hz sine file (E2E_TB_WAV, made with
//   ffmpeg -f lavfi -i "sine=frequency=600:duration=30" -ar 48000 -ac 1 tb600.wav
// at -18 dBFS peak). Needs the Opus copies (see README).
import { start } from './lib.mjs'
const WAV = process.env.E2E_TB_WAV ?? '/tmp/e2e/tb600.wav'
const spy = () => {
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
const t = await start({ audio: true, init: spy, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${WAV}`] })
const { pg, ts, st, run, check, fa } = t
const mod = (name) => `performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('${name}')).pop() ?? '${name}'`
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
const sg = (expr) => pg.evaluate(async ({ e, u }) => new Function('g', 'return ' + e)((await import(new Function('return ' + u)())).useFrontPanel.getState()), { e: expr, u: mod('/src/ui/frontPanelStore.ts') })
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const editMon = (code) => run(`m.useStore.getState().editMonitor((c) => { ${code} })`)
const measure = (expr = '-Infinity', ms = 2000) => pg.evaluate(async ({ expr, ms, u }) => {
  const m = await import(new Function('return ' + u)())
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
}, { expr, ms, u: mod('/src/audio/engine.ts') })
const near = (a, b, tol = 1) => Math.abs(a - b) <= tol
const TRIM_DB = 20 * Math.log10(0.2) // engine.ts SPEAKER_TRIM
const TB_IN = 'm.rioMeters.getState().ports["TB IN"] ?? -Infinity'
const win = () => ts.locator('.tbw')
const bar = (loc) => loc.locator('.proc-meter-fill').first().evaluate((e) => parseFloat(e.style.height) || 0)
const barMax = async (loc) => { let h = 0; for (let k = 0; k < 15; k++) { h = Math.max(h, await bar(loc)); await pg.waitForTimeout(80) } return h }

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
await pg.waitForTimeout(800)

check('the site does not ask for the mic on opening', (await eng('m.talkbackMic.getState().status')) === 'none')
check('front edge: TALKBACK LEVEL knob at 6.0 (0 dB)', (await sg('g.panel.talkbackLevel')) === 6)
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].fader = 0`)
await pg.waitForTimeout(600)
check('band faders down: speakers silent', (await measure('-Infinity', 800)).l === -Infinity)

// TALKBACK window: ASSIGN ST L, TALKBACK ON
await fa('MONITOR').click()
await ts.locator('.mon-sec.mon-tb .mon-display').click()
await win().locator('.tbw-assign .mon-assign', { hasText: 'ST L' }).first().click()
check('ST L assigned', await st('s.console.monitor.talkback.assign.join() === "STL"'))
await win().locator('.tbw-on').click()
for (let i = 0; i < 20 && (await eng('m.talkbackMic.getState().status')) !== 'on'; i++) await pg.waitForTimeout(250)
check('TALKBACK ON asks for the mic: plugged in', (await eng('m.talkbackMic.getState().status')) === 'on')
await pg.waitForTimeout(800)
const s1 = await measure(TB_IN)
check('TALKBACK IN meter shows the mic (-18 dBFS sine at 0 dB)', near(s1.e, -18, 1.5), JSON.stringify(s1))
check('TALKBACK IN bar in the window moves', (await barMax(win().locator('.tbw-in'))) > 0)
check('the mic on the left speaker only (ST L), 600 Hz, at mic level - 3 dB BAL', near(s1.l, -18 - 3 + TRIM_DB, 1.5) && near(s1.hzL, 600, 20) && s1.r === -Infinity, JSON.stringify(s1))

// TALKBACK LEVEL knob: 10 detents down = 2 steps = -10 dB
const knob = pg.locator('.fe-knob .encoder').nth(1) // front edge: PHONES LEVEL, TALKBACK LEVEL (OM p16)
for (let k = 0; k < 10; k++) await knob.dispatchEvent('wheel', { deltaY: 50 })
check('TALKBACK LEVEL turned to 4.0', (await sg('g.panel.talkbackLevel')) === 4)
await pg.waitForTimeout(3000) // the meter falls 30 dB/s
const s2 = await measure(TB_IN)
check('TALKBACK LEVEL 4 → mic 10 dB lower on the meter and the speaker', near(s2.e, s1.e - 10, 1) && near(s2.l, s1.l - 10, 1), JSON.stringify({ s1, s2 }))
// AD: fully up (+20 dB) → the -18 dBFS sine clips at 0 dBFS
for (let k = 0; k < 40; k++) await knob.dispatchEvent('wheel', { deltaY: -50 })
await pg.waitForTimeout(500)
const s3 = await measure(TB_IN)
check('TALKBACK LEVEL 10: the AD clips at 0 dBFS (OVER)', (await sg('g.panel.talkbackLevel')) === 10 && s3.e === 0, JSON.stringify(s3))
for (let k = 0; k < 20; k++) await knob.dispatchEvent('wheel', { deltaY: 50 })
check('TALKBACK LEVEL back to 6.0', (await sg('g.panel.talkbackLevel')) === 6)

// STEREO [ON] off cuts it (talkback rides the bus)
await edit(`c.channels.STL.on = false`)
await pg.waitForTimeout(400)
check('STEREO [ON] off: talkback on ST L silent', (await measure('-Infinity', 800)).l === -Infinity)
await edit(`c.channels.STL.on = true`)

// TALKBACK ON off: silent, but the jack meter still shows the mic (it stays plugged in)
await win().locator('.tbw-on').click()
await pg.waitForTimeout(500)
const s4 = await measure(TB_IN)
check('TALKBACK ON off: speakers silent, TALKBACK IN still reads the mic', s4.l === -Infinity && near(s4.e, -18, 1.5), JSON.stringify(s4))

// INPUT TO TALKBACK: DANTE 5 (the snare) added to the mic
await editMon(`c.monitor.talkback.inputPort = 'DANTE5'`)
check('INPUT TO TALKBACK button shows DANTE 5', /5/.test(await win().locator('.tbw-input .mon-patch').textContent()))
check('INPUT TO TALKBACK meter moves (Rio input 5)', (await barMax(win().locator('.tbw-input'))) > 0)
await win().locator('.tbw-on').click()
await pg.waitForTimeout(500)
const s5 = await measure()
check('TALKBACK ON with DANTE 5: louder than the mic alone (snare added)', s5.l > s1.l + 1, JSON.stringify({ s1: s1.l, s5: s5.l }))

// TALKBACK DIMMER: MONITOR OUT L on Rio OUT 1 drops 20 dB while talkback is on (not PHONES)
await editMon(`c.monitor.talkback.on = false; c.monitor.talkback.inputPort = null`)
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].fader = c.channels.STL.fader; c.patch.output.DANTE36 = 'MONIL'; c.dante.outputPatch[1][0] = 36`)
await pg.waitForTimeout(1500)
const jack = 'Array.from({length:24},(_,k)=>m.rioOutMeters.getState().jacks["Y1.OUT"+(k+1)] ?? -Infinity)[0] ?? -Infinity'
const d0 = (await measure(jack, 2500)).e
await editMon(`c.monitor.talkback.on = true`)
await pg.waitForTimeout(3000)
const d1 = (await measure(jack, 2500)).e
check('TALKBACK DIMMER: MONITOR OUT about 20 dB down while talkback is on', d1 < d0 - 12, `${d0.toFixed(1)} → ${d1.toFixed(1)}`)
await editMon(`c.monitor.talkback.on = false`)
await t.finish()

// Without a microphone: talkback turns on, nothing breaks, no signal
const t2 = await start({ audio: false })
await t2.pg.mouse.click(5, 5)
await t2.pg.waitForTimeout(1500)
await t2.run(`m.useStore.getState().editMonitor((c) => { c.monitor.talkback.on = true })`)
const eng2 = (expr) => t2.pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
let status = ''
for (let i = 0; i < 20 && !['on', 'denied'].includes((status = await eng2('m.talkbackMic.getState().status'))); i++) await t2.pg.waitForTimeout(250)
t2.check('no microphone allowed: talkback mic "denied", no error', status === 'denied', status)
await t2.finish()
