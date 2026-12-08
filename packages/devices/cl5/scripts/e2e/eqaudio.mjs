// The HPF and EQ change the sound (audio/eqDsp.ts, model/nodeGraph.ts, mixWorklet.ts; RM p57-60,
// OM p63). A 1 kHz / 100 Hz sine from the oscillator on CH1 (in place of its input) is measured at the
// speakers: the EQ gain turned on the panel's GAIN knob, EQ OFF, ATT, the HPF (-12 and -6 dB/oct),
// TYPE II, the STEREO channel's own EQ, a MIX bus EQ on its way to STEREO, a VARI [PRE EQ] send that
// does not hear the EQ, the input meters after the EQ and the EQ window's IN/OUT meters. Then the
// whole band with every channel's EQ moving while the speaker output is recorded: no broken samples,
// no clipping, no dropouts. Needs the Opus copies (see README).
import { start } from './lib.mjs'
const t = await start({ audio: true, init: () => {
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__l) {
      const c = this.context
      const sp = c.createChannelSplitter(2)
      const mk = () => { const a = c.createAnalyser(); a.fftSize = 8192; return a }
      window.__l = mk(); window.__r = mk()
      orig.call(this, sp); orig.call(sp, window.__l, 0); orig.call(sp, window.__r, 1)
      const rec = c.createScriptProcessor(4096, 2, 2)
      rec.onaudioprocess = (e) => { if (window.__rec) window.__rec.push([e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice()]) }
      const mute = c.createGain(); mute.gain.value = 0
      orig.call(this, rec); orig.call(rec, mute); orig.call(mute, dest)
    }
    return orig.call(this, dest, ...rest)
  }
} })
const { pg, ts, st, run, check } = t
const engUrl = () => performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: `(${engUrl})()` })
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const editMon = (code) => run(`m.useStore.getState().editMonitor((c) => { ${code} })`)
/** Peak dBFS of the left speaker over `ms`. */
const level = async (ms = 1200) => {
  await pg.waitForTimeout(400) // the gains and filters glide in
  return pg.evaluate(async (ms) => {
    let pk = 0
    for (let k = 0; k < ms / 40; k++) {
      const b = new Float32Array(window.__l.fftSize)
      window.__l.getFloatTimeDomainData(b)
      for (const v of b) pk = Math.max(pk, Math.abs(v))
      await new Promise((r) => setTimeout(r, 40))
    }
    return pk > 0 ? 20 * Math.log10(pk) : -Infinity
  }, ms)
}
const near = (a, b, tol = 1) => Math.abs(a - b) <= tol
const UNITY = await st('s.console.channels.CH1.fader') // line check: 0 dB
const nodeDb = (id, post) => pg.evaluate(async ({ id, post, u }) => {
  const e = await import(new Function('return ' + u)())
  const cs = await import('/src/model/consoleSources.ts')
  let max = -Infinity
  for (let k = 0; k < 20; k++) { max = Math.max(max, e.nodeMeters.getState().levels[2 * cs.nodeIndex(id) + (post ? 1 : 0)] ?? -Infinity); await new Promise((r) => setTimeout(r, 40)) }
  return max
}, { id, post, u: `(${engUrl})()` })
const busDb = (b, point) => pg.evaluate(async ({ b, point, u }) => {
  const e = await import(new Function('return ' + u)())
  const sp = await import('/src/model/signalPath.ts')
  let max = -Infinity
  for (let k = 0; k < 20; k++) { max = Math.max(max, e.busMeters.getState().levels[sp.BUS_IDS.indexOf(b)]?.[point] ?? -Infinity); await new Promise((r) => setTimeout(r, 40)) }
  return max
}, { b, point, u: `(${engUrl})()` })

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
await pg.waitForTimeout(800)

// The band out of STEREO; the oscillator's 1 kHz sine on CH1 (LEVEL -30 dB), CH1 selected
await edit(`for (let n = 2; n <= 26; n++) c.channels['CH' + n].fader = 0`)
await editMon(`Object.assign(c.monitor.oscillator, { mode: 'SINE WAVE', freq: 1000, level: -30, assign: ['CH1'], output: true })`)
await run(`m.useStore.getState().editSurface((s) => void (s.selected = 'CH1'))`)
const flat = await level()
check('flat EQ: the sine is heard', flat > -60, flat)

// the panel's LOW MID GAIN knob (SELECTED CHANNEL section, OM p13): 24 detents = +12 dB at 1.00 kHz
const knob = (r, k) => pg.locator('.sel-box.eq .eq-band').nth(r).locator('.encoder').nth(k)
for (let i = 0; i < 24; i++) await knob(2, 2).dispatchEvent('wheel', { deltaY: -100 })
check('LOW MID GAIN turned to +12.0 dB on the panel', (await st('s.console.channels.CH1.eq.bands[2].gain')) === 12)
const boosted = await level()
check('LOW MID +12 dB at 1 kHz: the sine is 12 dB louder (±1)', near(boosted - flat, 12), (boosted - flat).toFixed(2))
check('CH1 meter after the EQ (node POST EQ) 12 dB above PRE EQ', near((await nodeDb('CH1', true)) - (await nodeDb('CH1', false)), 12), `${await nodeDb('CH1', true)} ${await nodeDb('CH1', false)}`)
const meterAt = (point) => pg.evaluate(async ({ point, u }) => {
  const e = await import(new Function('return ' + u)())
  const meter = await import('/src/model/meter.ts')
  const s = (await import(storeUrl())).useStore.getState().console
  const r = e.rioMeters.getState()
  return meter.inputChannelLevel(s, 'CH1', { 1: r.levels }, point, r.ports, e.nodeMeters.getState().levels)
}, { point, u: `(${engUrl})()` })
const pd = await meterAt('POST D.GAIN')
const pf = await meterAt('PRE FADER')
check('input meter: PRE FADER (after the EQ) 12 dB above POST D.GAIN', near(pf - pd, 12, 1.5), `${pd} ${pf}`)

// the HPF/EQ 1ch window's IN/OUT meters (RM p59 I)
await run(`m.useStore.getState().openPopup({ kind: 'EQ', tab: '1ch', range: [], confirm: false, lib: null })`)
await pg.waitForTimeout(600)
const bars = async () => {
  let a = 0, b = 0
  for (let k = 0; k < 10; k++) {
    const h = await ts.locator('.window .proc-meter-fill').evaluateAll((els) => els.map((e) => parseFloat(e.style.height) || 0))
    a = Math.max(a, h[0]); b = Math.max(b, h[1])
    await pg.waitForTimeout(60)
  }
  return [a, b]
}
const [inH, outH] = await bars()
// 60 dB scale: 12 dB = 20 % of the height
check('EQ window: OUT meter about 12 dB above IN', near(outH - inH, 20, 4), `${inH} ${outH}`)

// EQ ON button in the window (RM p59 H): off → flat again; on → boosted
await ts.locator('.window .eq1-on').click()
check('EQ ON button pressed: EQ off', (await st('s.console.channels.CH1.eq.on')) === false)
check('EQ OFF: back to the flat level', near((await level()) - flat, 0), 'off')
await ts.locator('.window .eq1-on').click()
check('EQ ON: boosted again', near((await level()) - flat, 12))
await run(`m.useStore.getState().closePopup()`)

// ATT -20 dB before the bands
await edit(`c.channels.CH1.eq.att = -20`)
check('ATT -20 dB: 20 dB lower than boosted (±1)', near((await level()) - boosted, -20))
await edit(`c.channels.CH1.eq.att = 0; c.channels.CH1.eq.bands[2].gain = 0`)

// TYPE II with two overlapping bands: the curve reaches the set gain, TYPE I goes beyond
await edit(`Object.assign(c.channels.CH1.eq.bands[1], { gain: 9, freq: 2000, q: 0.7 }); Object.assign(c.channels.CH1.eq.bands[2], { gain: 9, freq: 1000, q: 0.7 })`)
const t1 = await level()
await edit(`c.channels.CH1.eq.type = 'II'`)
const t2 = await level()
check('TYPE I: two +9 dB bands add up above +9 dB at 1 kHz', t1 - flat > 11, (t1 - flat).toFixed(2))
check('TYPE II: +9 dB at 1 kHz (±1)', near(t2 - flat, 9), (t2 - flat).toFixed(2))
await edit(`c.channels.CH1.eq.type = 'I'; c.channels.CH1.eq.bands[1].gain = 0; c.channels.CH1.eq.bands[2].gain = 0`)

// HPF at 100 Hz on a 100 Hz sine: -3 dB; at 600 Hz -12 dB/oct: much lower; -6 dB/oct: less
await editMon(`c.monitor.oscillator.freq = 100`)
const low = await level()
await edit(`Object.assign(c.channels.CH1.hpf, { on: true, freq: 100, slope: -12 })`)
check('HPF 100 Hz on a 100 Hz sine: -3 dB (±1)', near((await level()) - low, -3), 'hpf100')
await edit(`c.channels.CH1.hpf.freq = 600`)
const h12 = (await level()) - low
await edit(`c.channels.CH1.hpf.slope = -6`)
const h6 = (await level()) - low
check('HPF 600 Hz -12 dB/oct: a 100 Hz sine about 31 dB lower', near(h12, -31, 2), h12.toFixed(1))
check('HPF 600 Hz -6 dB/oct: about 16 dB lower', near(h6, -16, 2), h6.toFixed(1))
check('HPF works with EQ OFF', (await edit(`c.channels.CH1.eq.on = false`), near((await level()) - low, h6, 1)))
await edit(`c.channels.CH1.eq.on = true; c.channels.CH1.hpf.on = false`)
await editMon(`c.monitor.oscillator.freq = 1000`)

// output channels: the STEREO channel's own EQ (HIGH MID -12 dB at 1 kHz), PRE EQ and PRE FADER meters
await edit(`for (const id of ['STL', 'STR']) Object.assign(c.channels[id].eq.bands[1], { gain: -12, freq: 1000, q: 1 })`)
check('STEREO EQ -12 dB at 1 kHz: the speakers 12 dB lower', near((await level()) - flat, -12), 'st')
const stPre = await busDb('STL', 0)
const stFad = await busDb('STL', 1)
check('STEREO meters: PRE FADER 12 dB below PRE EQ', near(stFad - stPre, -12, 1.5), `${stPre} ${stFad}`)
await edit(`for (const id of ['STL', 'STR']) c.channels[id].eq.bands[1].gain = 0`)

// a MIX bus EQ on its way to STEREO: CH1 → MIX 1 → STEREO, CH1 out of STEREO itself
await edit(`c.channels.CH1.toStereo = false
  c.channels.CH1.sends[0] = { ...c.channels.CH1.sends[0], on: true, pre: false, level: ${UNITY} }
  c.channels.MIX1.fader = ${UNITY}; c.channels.MIX1.toStereo = true`)
const viaMix = await level()
check('CH1 heard through MIX 1', viaMix > -60, viaMix)
await edit(`Object.assign(c.channels.MIX1.eq.bands[2], { gain: 6, freq: 1000, q: 1 })`)
check('MIX 1 EQ +6 dB: STEREO hears it 6 dB louder', near((await level()) - viaMix, 6), 'mix')
await edit(`c.channels.MIX1.eq.bands[2].gain = 0`)

// a VARI [PRE EQ] pre send does not hear the channel EQ; a PRE FADER one does
await edit(`c.buses.mix[0].type = 'VARI_PRE_EQ'; c.channels.CH1.sends[0].pre = true; c.channels.CH1.eq.bands[2].gain = 12`)
check('VARI [PRE EQ] send: MIX 1 does not hear the +12 dB', near((await level()) - viaMix, 0), 'preeq')
await edit(`c.buses.mix[0].type = 'VARI_PRE_FADER'`)
check('VARI [PRE FADER] send: MIX 1 hears it', near((await level()) - viaMix, 12), 'prefader')

// the whole band, every channel's EQ moving, recorded
await editMon(`c.monitor.oscillator.output = false; c.monitor.oscillator.assign = []`)
await edit(`for (let n = 1; n <= 26; n++) { const ch = c.channels['CH' + n]; ch.fader = ${UNITY}; ch.toStereo = true; ch.sends[0].on = false; ch.hpf.on = true }`)
await pg.waitForTimeout(800)
await pg.evaluate(() => (window.__rec = []))
for (let k = 0; k < 60; k++) {
  await edit(`for (let n = 1; n <= 26; n++) { const b = c.channels['CH' + n].eq.bands; b[${k % 4}].gain = ${((k * 7) % 37) - 18}; b[${(k + 1) % 4}].freq = ${[100, 400, 1600, 6300][k % 4]} }
    c.channels.CH${(k % 26) + 1}.eq.type = '${k % 2 ? 'II' : 'I'}'; c.channels.STL.eq.bands[0].gain = c.channels.STR.eq.bands[0].gain = ${(k % 13) - 6}`)
  await pg.waitForTimeout(80)
}
await pg.waitForTimeout(500)
const rec = await pg.evaluate(() => {
  const blocks = window.__rec; window.__rec = null
  let bad = 0, peak = 0, run = 0, longest = 0, n = 0
  for (const [L, R] of blocks) for (let i = 0; i < L.length; i++) {
    n++
    const l = L[i], r = R[i]
    if (!Number.isFinite(l) || !Number.isFinite(r)) bad++
    peak = Math.max(peak, Math.abs(l), Math.abs(r))
    if (l === 0 && r === 0) { run++; longest = Math.max(longest, run) } else run = 0
  }
  return { bad, peak, longest, n }
})
check('band with every EQ moving for 5 s: no broken samples, no clipping, no dropouts', rec.n > 44100 * 4 && rec.bad === 0 && rec.peak < 1 && rec.longest < 64, JSON.stringify(rec))

// back to flat: the band sounds as before
await edit(`for (let n = 1; n <= 26; n++) { const ch = c.channels['CH' + n]; ch.hpf.on = false; ch.eq.type = 'I'; ch.eq.bands.forEach((b) => (b.gain = 0)) }
  c.channels.STL.eq.bands[0].gain = c.channels.STR.eq.bands[0].gain = 0`)
check('flat again: the band plays', (await level()) > -40)
await t.finish()
