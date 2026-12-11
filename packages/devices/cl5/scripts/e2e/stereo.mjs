// Build step 2 (sound engine): input channel → TO ST → STEREO/MONO buses → STEREO output.
// Done criterion (plan §9): CH5 [ON] on and fader 0 dB → STEREO meter moves; [ON] off → it stops.
// Needs the Opus copies (see README). The STEREO output is measured on the left and right
// speaker channels by AnalyserNodes spliced in front of the AudioContext destination.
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
const { pg, ts, st, run, check, press, blockA, master, fa } = t
const eng = (expr) => pg.evaluate(async (e) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
  return new Function('m', 'return ' + e)(await import(url))
}, expr)
/** Peak dBFS of the left/right speaker channel over ms. */
const out = (ms = 2000) => pg.evaluate(async (ms) => {
  const pk = { l: 0, r: 0 }
  for (let k = 0; k < ms / 40; k++) {
    for (const s of ['l', 'r']) { const b = new Float32Array(4096); window['__' + s].getFloatTimeDomainData(b); for (const v of b) pk[s] = Math.max(pk[s], Math.abs(v)) }
    await new Promise((r) => setTimeout(r, 40))
  }
  const db = (a) => (a > 0 ? 20 * Math.log10(a) : -Infinity)
  return { l: db(pk.l), r: db(pk.r) }
}, ms)
/** Highest value of an engine expression over ms (meters update 30 times a second). */
const maxOf = async (expr, ms = 2500) => { let m = -Infinity; for (let k = 0; k < ms / 100; k++) { m = Math.max(m, await eng(expr)); await pg.waitForTimeout(100) } return m }
/** Waits until a bus meter falls to -∞ (30 dB/s, below -120 dB it is off; source.ts), then checks it stays there. */
const stops = async (b, p = 2) => {
  const expr = `m.busMeters.getState().levels[${b}]?.[${p}] ?? -Infinity`
  for (let k = 0; k < 80 && (await eng(expr)) !== -Infinity; k++) await pg.waitForTimeout(100)
  return (await maxOf(expr, 1500)) === -Infinity
}
const bus = (b, p = 2) => maxOf(`m.busMeters.getState().levels[${b}]?.[${p}] ?? -Infinity`) // b: 0 STL, 1 STR, 2 MONO; p: 0 PRE EQ, 1 PRE FADER, 2 POST ON
const mbLeds = (col) => pg.locator('.meter-section .mb-col').nth(col).locator('.mb-green, .mb-red').count()
const maxCount = async (f, ms = 2500) => { let m = 0; for (let k = 0; k < ms / 100; k++) { m = Math.max(m, await f()); await pg.waitForTimeout(100) } return m }
const faBar = (i) => pg.locator('.fa-meter .fa-bar-level').nth(i).evaluate((e) => parseFloat(e.style.height) || 0)
const masterLeds = () => master.nth(0).locator('.strip-meter .led-green, .strip-meter .led-red').count()
const STL_COL = 32 // meter section columns: MIX 1-24, MATRIX 1-8, then L, R, MONO, CUE L/R (scales are not columns)

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2) // into the song, where the drums play
await pg.waitForTimeout(1000)

// --- startup: line check, STEREO at 0 dB (Mert, step 2) ---
check('2 line check: STEREO fader 0 dB, ON', (await st('s.console.channels.STL.fader === m.useStore.getState().console.channels.CH1.fader && s.console.channels.STL.on')))
const o0 = await out()
check('2 startup: the band plays on both speakers', o0.l > -40 && o0.r > -40, JSON.stringify(o0))
check('2 startup: STEREO L/R POST ON meters move', (await bus(0)) > -40 && (await bus(1)) > -40)

// --- done criterion: only CH5 on ---
await run(`m.useStore.getState().editConsole((c) => { for (const id of Object.keys(c.channels)) if (/^CH\\d+$/.test(id) && id !== 'CH5') c.channels[id].on = false })`)
await pg.waitForTimeout(600)
const ch5 = await st('s.console.channels.CH5')
check('2 CH5 alone: ON, fader 0 dB', ch5.on && ch5.fader === (await st('m.useStore.getState().console.channels.STL.fader')))
const stl = await bus(0)
check('2 DONE: CH5 on → STEREO meter moves (engine)', stl > -50, String(stl))
check('2 DONE: panel Meter section STEREO L LEDs lit', (await maxCount(() => mbLeds(STL_COL))) > 0)
check('2 DONE: METER field L bar moves', (await maxCount(() => faBar(0))) > 0)
check('2 DONE: STEREO master strip LEDs lit', (await maxCount(masterLeds)) > 0)
/** Highest Rio input 5 and bus POST ON levels over the same window: the snare's level changes along the song. */
const withRio5 = async (b) => {
  let a = -Infinity, x = -Infinity
  for (let k = 0; k < 25; k++) {
    const [r, l] = await eng(`[Array.from({length:32},(_,k)=>m.rioMeters.getState().inputs["Y1."+(k+1)] ?? -Infinity)[4] ?? -Infinity, m.busMeters.getState().levels[${b}]?.[2] ?? -Infinity]`)
    a = Math.max(a, r); x = Math.max(x, l)
    await pg.waitForTimeout(100)
  }
  return [a, x]
}
const [rio5, stlNow] = await withRio5(0)
check('2 STEREO L ≈ CH5 −6 dB (pan −3, BAL −3)', Math.abs(stlNow - (rio5 - 6)) < 2.5, `rio5 ${rio5.toFixed(1)} stl ${stlNow.toFixed(1)}`)
const o1 = await out()
check('2 CH5 heard on both speakers', o1.l > -60 && Math.abs(o1.l - o1.r) < 1.5, JSON.stringify(o1))

await press(blockA.nth(4).locator('.key-on'))
await pg.waitForTimeout(500)
check('2 DONE: CH5 ON off (panel key)', !(await st('s.console.channels.CH5.on')))
check('2 DONE: CH5 off → STEREO meter stops (engine)', (await stops(0)) && (await stops(1)))
check('2 DONE: CH5 off → Meter section, METER field and master LEDs dark', (await maxCount(() => mbLeds(STL_COL), 1000)) === 0 && (await maxCount(() => faBar(0), 1000)) === 0 && (await maxCount(masterLeds, 1000)) === 0)
const o2 = await out(1000)
check('2 CH5 off → silence', o2.l === -Infinity && o2.r === -Infinity, JSON.stringify(o2))
await press(blockA.nth(4).locator('.key-on'))
check('2 CH5 on again → meter moves again', (await bus(0)) > -50)

// --- pan ---
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH5.pan = -63 })`)
await pg.waitForTimeout(300)
const o3 = await out()
check('2 TO ST PAN L63 → only the left speaker', o3.l > -60 && o3.r === -Infinity, JSON.stringify(o3))
check('2 pan L63 → STEREO R meter stops', await stops(1))
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH5.pan = 0 })`)

// --- STEREO master ON / fader, metering points ---
await press(master.nth(0).locator('.key-on'))
await pg.waitForTimeout(500)
check('2 STEREO ON off → silence', (await out(1000)).l === -Infinity)
check('2 STEREO ON off → POST ON meter stops, PRE FADER still moves', (await stops(0, 2)) && (await bus(0, 1)) > -50)
await fa('METER').click().catch(() => pg.locator('.fa-meter').click())
if ((await st('s.surface.screen')) !== 'METER') await pg.locator('.fa-meter').click()
await ts.locator('.mt-tab', { hasText: 'OUTPUT' }).click()
const stGroup = ts.locator('.mt-group', { hasText: 'STEREO/MONO' })
const fill = () => stGroup.locator('.mt-fill').first().evaluate((e) => parseFloat(e.style.height) || 0)
check('2 METER OUTPUT, POST ON: STEREO bar empty while ON is off', (await maxCount(fill, 1000)) === 0)
await ts.locator('.mt-points .sb', { hasText: 'PRE' }).filter({ hasText: 'FADER' }).click()
check('2 METERING POINT PRE FADER selected', (await st('s.console.meter.outputPoint')) === 'PRE FADER')
check('2 METER OUTPUT, PRE FADER: STEREO bar moves', (await maxCount(fill)) > 0)
check('2 PRE FADER: Meter section STEREO L LEDs lit too (OM p15)', (await maxCount(() => mbLeds(STL_COL))) > 0)
await ts.locator('.mt-points .sb', { hasText: 'POST' }).click()
await press(master.nth(0).locator('.key-on'))
await run(`m.useStore.getState().editConsole((c) => { c.channels.STL.fader = 0; c.channels.STR.fader = 0 })`)
await pg.waitForTimeout(500)
check('2 STEREO fader −∞ → silence', (await out(1000)).l === -Infinity)
await run(`m.useStore.getState().editConsole((c) => { c.channels.STL.fader = c.channels.CH5.fader; c.channels.STR.fader = c.channels.CH5.fader })`)
check('2 STEREO fader back → sound', (await out()).l > -60)

// --- MONO bus ---
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH5.toStereo = false; c.channels.CH5.toMono = true; c.channels.MONO.fader = c.channels.CH5.fader })`)
const [rio5m, mono] = await withRio5(2)
check('2 CH5 TO MONO → MONO meter moves, at CH5 level (no pan)', Math.abs(mono - rio5m) < 2.5, `rio5 ${rio5m.toFixed(1)} mono ${mono.toFixed(1)}`)
check('2 CH5 ST off → STEREO meter stops', await stops(0))
check('2 MONO is not on the speakers (STEREO only until step 5)', (await out(1000)).l === -Infinity)
check('2 METER field M bar moves', (await maxCount(() => faBar(2))) > 0)

// --- patch: unpatched channel is silent; repatched channel plays its new source ---
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH5.toStereo = true; c.channels.CH5.toMono = false })`)
await run(`m.useStore.getState().editConsole((c) => { c.patch.input.CH5 = null })`)
check('2 CH5 unpatched → STEREO meter stops', await stops(0))
await run(`m.useStore.getState().editConsole((c) => { c.patch.input.CH5 = 'DANTE1' })`)
const kick = await bus(0)
check('2 CH5 ← DANTE 1 → STEREO carries the kick', kick > -50, String(kick))
await t.finish()
