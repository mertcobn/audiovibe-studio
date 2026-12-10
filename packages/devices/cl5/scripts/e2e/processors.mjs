// The channel and rack processors process the sound in the real browser mixer (audio/dynDsp.ts and
// the next processors, Mert 10 Dec 2026). Only CH1 (kick) goes to STEREO; PHONES play STEREO. Each
// processor is switched on with a setting that must be heard, then off again: the level comes back.
// The speaker output is recorded and checked for broken numbers, clipping and dropouts.
// Needs the Opus copies (see README).
import { start } from './lib.mjs'
const t = await start({ audio: true, init: () => {
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__l) {
      const c = this.context
      const sp = c.createChannelSplitter(2)
      window.__l = c.createAnalyser(); window.__l.fftSize = 4096
      orig.call(this, sp); orig.call(sp, window.__l, 0)
      const rec = c.createScriptProcessor(4096, 2, 2)
      rec.onaudioprocess = (e) => { if (window.__rec) window.__rec.push(e.inputBuffer.getChannelData(0).slice()) }
      const mute = c.createGain(); mute.gain.value = 0
      orig.call(this, rec); orig.call(rec, mute); orig.call(mute, dest)
    }
    return orig.call(this, dest, ...rest)
  }
} })
const { pg, ts, run, check, st } = t
const mod = (name) => `performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('${name}')).pop() ?? '${name}'`
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
/**
 * Peak dBFS of the left speaker over `ms`, and the lowest value of an engine expression. The source
 * jumps to the same place first, so every measurement hears the same music.
 */
const measure = async (expr = '0', ms = 2500) => {
  await eng('m.seekTo(30)')
  await pg.waitForTimeout(500)
  return measureNow(expr, ms)
}
const measureNow = (expr = '0', ms = 2500) => pg.evaluate(async ({ x, ms, u }) => {
  const m = await import(new Function('return ' + u)())
  const f = new Function('m', 'return ' + x)
  let pk = 0, lo = Infinity, e = 0, n = 0
  for (let k = 0; k < ms / 40; k++) {
    const b = new Float32Array(4096); window.__l.getFloatTimeDomainData(b); for (const v of b) (pk = Math.max(pk, Math.abs(v))), (e += v * v), n++
    lo = Math.min(lo, f(m))
    await new Promise((r) => setTimeout(r, 40))
  }
  return { db: pk > 0 ? 20 * Math.log10(pk) : -Infinity, lo, rms: e > 0 ? 10 * Math.log10(e / n) : -Infinity }
}, { x: expr, ms, u: mod('/src/audio/engine.ts') })
const record = async (ms) => {
  await pg.evaluate(() => (window.__rec = []))
  await pg.waitForTimeout(ms)
  return pg.evaluate(() => {
    const blocks = window.__rec; window.__rec = null
    let bad = 0, peak = 0, run = 0, longest = 0, n = 0
    for (const L of blocks) for (const v of L) {
      n++
      if (!Number.isFinite(v)) bad++
      peak = Math.max(peak, Math.abs(v))
      if (v === 0) { run++; longest = Math.max(longest, run) } else run = 0
    }
    return { bad, peak, longest, n }
  })
}
const clean = (r) => r.n > 44100 && r.bad === 0 && r.peak < 1 && r.longest < 64

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)

await edit(`for (let n = 2; n <= 26; n++) c.channels['CH' + n].toStereo = false`)
await pg.waitForTimeout(1500)
const ref = await measure()
check('CH1 alone in STEREO is heard on PHONES', ref.db > -40, JSON.stringify(ref))

// --- dynamics (dynDsp.ts) ---
const CH1 = 'm.dynMeters.getState().gr[0] ?? 0'
await edit(`Object.assign(c.channels.CH1.dynamics[1], { on: true, type: 'COMPRESSOR', threshold: -40, ratio: 15, knee: 0, attack: 0, release: 100, outGain: 0 })`)
await pg.waitForTimeout(1500)
const comp = await measure('m.dynMeters.getState().gr[1] ?? 0')
check('COMPRESSOR -40 dB ∞:1 on CH1: at least 10 dB quieter', comp.db < ref.db - 10, `${ref.db.toFixed(1)} → ${comp.db.toFixed(1)}`)
check('…its GR meter shows the reduction', comp.lo < -10, String(comp.lo))
// the DYNAMICS fields move with it (RM p13): OVERVIEW and SELECTED CHANNEL VIEW, level green, GR orange
const bars = async (sel) => {
  let best = { lvl: 0, gr: 0 }
  for (let k = 0; k < 20; k++) {
    const v = await ts.locator(sel).first().evaluate((el) => ({ lvl: el.querySelector('.dyn-lvl')?.getBoundingClientRect().width ?? 0, gr: el.querySelector('.dyn-gr')?.getBoundingClientRect().width ?? 0 }))
    best = { lvl: Math.max(best.lvl, v.lvl), gr: Math.max(best.gr, v.gr) }
    await pg.waitForTimeout(50)
  }
  return best
}
// SELECTED CHANNEL VIEW (the power-on screen, CH1 selected), then OVERVIEW
const scvBars = await bars('.dyn-meter >> nth=1')
check('SELECTED CHANNEL VIEW DYNAMICS 2: level and gain reduction move', scvBars.lvl > 0 && scvBars.gr > 0, JSON.stringify(scvBars))
await run("s.editSurface((x) => void ((x.screen = 'OVERVIEW'), (x.centralogic.overviewBank = { mode: 'input', key: 0 })))")
await pg.waitForTimeout(500)
const ov = await bars('.ov-dyn-meter >> nth=1')
check('OVERVIEW CH1 DYNAMICS 2: level and gain reduction move', ov.lvl > 0 && ov.gr > 0, JSON.stringify(ov))
await run("s.editSurface((x) => void (x.screen = 'SELECTED_CHANNEL_VIEW'))")
const rec = await record(3000)
check('…3 s compressed: no broken samples, no clipping, no dropouts', clean(rec), JSON.stringify(rec))
await edit(`c.channels.CH1.dynamics[1].on = false`)
await pg.waitForTimeout(1500)
const back = await measure()
check('COMPRESSOR off: the level is back (±2 dB)', Math.abs(back.db - ref.db) < 2, `${ref.db.toFixed(1)} / ${back.db.toFixed(1)}`)

await edit(`Object.assign(c.channels.CH1.dynamics[0], { on: true, type: 'GATE', threshold: 0, range: -Infinity, attack: 0, hold: 2, decay: 10 })`)
await pg.waitForTimeout(1500)
const gate = await measure(CH1)
check('GATE with THRESHOLD 0 dB, RANGE -∞ on CH1: silent', gate.db < -90, String(gate.db))
await edit(`c.channels.CH1.dynamics[0].threshold = -72`)
await pg.waitForTimeout(1500)
check('GATE THRESHOLD -72 dB: the kick passes', (await measure()).db > ref.db - 2)
await edit(`c.channels.CH1.dynamics[0].on = false`)

// ducking CH1 under CH2 (KEY IN CH2; CH2 itself is not in STEREO)
await edit(`Object.assign(c.channels.CH1.dynamics[0], { on: true, type: 'DUCKING', threshold: -60, range: -30, attack: 0, hold: 50, decay: 300, keyIn: 'CH2' })`)
await pg.waitForTimeout(1500)
const duck = await measure()
check('DUCKING KEY IN CH2: CH1 at least 20 dB quieter', duck.db < ref.db - 20, `${ref.db.toFixed(1)} → ${duck.db.toFixed(1)}`)
await edit(`c.channels.CH1.dynamics[0].on = false`)

// an output channel's compressor: STEREO L/R
await edit(`for (const id of ['STL', 'STR']) Object.assign(c.channels[id].dynamics[0], { on: true, type: 'COMPRESSOR', threshold: -40, ratio: 15, knee: 0, attack: 0, release: 100, outGain: 0 })`)
await pg.waitForTimeout(1500)
check('STEREO COMPRESSOR: at least 10 dB quieter', (await measure()).db < ref.db - 10)
await edit(`for (const id of ['STL', 'STR']) c.channels[id].dynamics[0].on = false`)
await pg.waitForTimeout(1500)
check('all dynamics off: the level is back (±2 dB)', Math.abs((await measure()).db - ref.db) < 2)

// --- GEQ and PEQ racks (rackDsp.ts): inserted on CH1, then patched GEQ 2 → CH1 ---
await edit(`c.channels.CH1.insertOn = true; c.channels.CH1.insertPoint = 'PRE FADER'
  c.patch.output.GEQIN1L = 'INS1:CH1'; c.channels.CH1.insertIn[0] = 'GEQ1L'`)
await pg.waitForTimeout(1500)
check('GEQ 1 inserted on CH1, flat: the level stays (±1 dB)', Math.abs((await measure()).db - ref.db) < 1)
await edit(`c.racks.geq[0].bands[0] = c.racks.geq[0].bands[0].map(() => -15)`)
await pg.waitForTimeout(1500)
const geq = await measure()
check('GEQ 1 all bands -15 dB: CH1 at least 10 dB quieter', geq.db < ref.db - 10, `${ref.db.toFixed(1)} → ${geq.db.toFixed(1)}`)
await edit(`c.racks.geq[0].on[0] = false`)
await pg.waitForTimeout(1500)
check('GEQ 1 OFF: the level is back (±1 dB)', Math.abs((await measure()).db - ref.db) < 1)
await edit(`c.racks.geq[0].on[0] = true; c.racks.geq[0].bands[0] = c.racks.geq[0].bands[0].map(() => 0)
  c.channels.CH1.insertOn = false; c.patch.output.GEQIN1L = null; c.channels.CH1.insertIn[0] = null`)

// an 8BandPEQ in GEQ rack 2 between Rio input 1 and CH1: patched, not inserted
await edit(`const r = c.racks.geq[1]; r.module = '8BandPEQ'; r.on = [true, true]
  r.peq[0].hpf = { on: true, freq: 8000, slope: -24 }
  c.patch.output.GEQIN2L = 'INS1:CH30'; c.patch.input.CH30 = c.patch.input.CH1
  c.channels.CH30.insertOn = true; c.channels.CH30.toStereo = false
  c.patch.input.CH1 = 'GEQ2L'; c.channels.CH30.insertIn[0] = null`)
await pg.waitForTimeout(2000)
const peq = await measure()
check('8BandPEQ HPF 8 kHz -24 dB/oct between the kick and CH1: at least 15 dB quieter', peq.db < ref.db - 15, `${ref.db.toFixed(1)} → ${peq.db.toFixed(1)}`)
await edit(`c.racks.geq[1].peq[0].hpf.on = false`)
await pg.waitForTimeout(1500)
check('…PEQ flat again: the kick is back through the rack (±1.5 dB)', Math.abs((await measure()).db - ref.db) < 1.5)
const rec2 = await record(2000)
check('…no broken samples, no clipping, no dropouts', clean(rec2), JSON.stringify(rec2))

// --- PREMIUM RACK (premiumDsp.ts) and the Automixer (rackDsp.ts), inserted on CH1 ---
const rackFn = (code) => pg.evaluate(async (code) => {
  const m = await import(window.storeUrl())
  const r = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/model/rack.ts')).pop() ?? '/src/model/rack.ts')
  m.useStore.getState().editConsole((c) => void new Function('c', 'r', code)(c, r))
}, code)
await edit(`c.patch.input.CH1 = 'DANTE1'; c.racks.geq[1].module = '31BandGEQ'; c.channels.CH30.insertOn = false; c.patch.output.GEQIN2L = null`)
await rackFn(`r.mountPremium(c, 1, 'Portico5043', 'DUAL'); Object.assign(c.racks.premium[0].units[0], { FB: 'OFF', THRESHOLD: -50, RATIO: 'LIMIT', ATTACK: 20, RELEASE: 100, GAIN: 0 })
  c.patch.output.PRIN1L = 'INS1:CH1'; c.channels.CH1.insertIn[0] = 'PR1L'; c.channels.CH1.insertOn = true`)
await pg.waitForTimeout(1500)
const pr = await measure('m.rackMeters.getState().gr[48] ?? 0')
check('…its GAIN REDUCTION meter shows it', pr.lo < -8, String(pr.lo))
// ATTACK 20 ms lets the kick's first click through: the average level shows the compression
check('Portico5043 inserted on CH1, THRESHOLD -50 dB, LIMIT: at least 8 dB quieter on average', pr.rms < ref.rms - 8, `${ref.rms.toFixed(1)} → ${pr.rms.toFixed(1)}`)
await edit(`c.racks.premium[0].bypass[0] = true`)
await pg.waitForTimeout(1000)
check('…BYPASS: the level is back (±1.5 dB)', Math.abs((await measure()).db - ref.db) < 1.5)
await edit(`c.racks.premium[0].bypass[0] = false`)
await rackFn(`r.mountPremium(c, 1, 'EQ-1A', 'DUAL'); Object.assign(c.racks.premium[0].units[0], { 'HIGH FREQUENCY': '5k', 'HIGH BOOST': 10, 'BAND WIDTH': 2 })
  c.patch.output.PRIN1L = 'INS1:CH1'; c.channels.CH1.insertIn[0] = 'PR1L'`)
await pg.waitForTimeout(1500)
const eq1 = await measure()
check('EQ-1A HIGH BOOST 10 at 5 kHz on the kick: louder', eq1.db > ref.db + 1, `${ref.db.toFixed(1)} → ${eq1.db.toFixed(1)}`)
await rackFn(`r.mountPremium(c, 1, 'BLANK', 'DUAL'); c.channels.CH1.insertOn = false; c.channels.CH1.insertIn[0] = null`)

// the 16ch Automixer: channel 1 on CH1, channel 2 on CH2 (CH2 not in STEREO: it only takes its share;
// it hears the kick too, so the two talk equally loud: -3 dB each, RM p135)
await rackFn(`r.mountRack(c, 'geq', 1, '16chAutomixer')
  c.patch.output.GEQIN1L = 'INS1:CH1'; c.channels.CH1.insertIn[0] = 'GEQ1L'; c.channels.CH1.insertOn = true; c.channels.CH1.insertPoint = 'POST ON'`)
await pg.waitForTimeout(1500)
const am1 = await measure()
check('Automixer: CH1 alone in auto keeps its level (±1.5 dB)', Math.abs(am1.db - ref.db) < 1.5, `${ref.db.toFixed(1)} / ${am1.db.toFixed(1)}`)
const ch2In = await st('s.console.patch.input.CH2')
await edit(`c.patch.input.CH2 = c.patch.input.CH1; c.channels.CH2.fader = c.channels.CH1.fader; c.channels.CH2.dynamics.forEach((d) => (d.on = false))
  c.patch.output.GEQIN1R = 'INS1:CH2'; c.channels.CH2.insertIn[0] = 'GEQ1R'; c.channels.CH2.insertOn = true; c.channels.CH2.insertPoint = 'POST ON'`)
await pg.waitForTimeout(1500)
const am2 = await measure('m.rackMeters.getState().gr[0] ?? 0')
check('…the auto mix gain meter of channel 1 shows the share', am2.lo < -2, String(am2.lo))
check('…CH2 talking as loud: CH1 shares the gain, about -3 dB (±1.5)', Math.abs(am2.rms - (am1.rms - 3)) < 1.5, `${am1.rms.toFixed(1)} → ${am2.rms.toFixed(1)}`)
await edit(`c.racks.automix.ch[0].mode = 'man'`)
await pg.waitForTimeout(1000)
check('…CH1 in man: its level is back (±1.5 dB)', Math.abs((await measure()).db - ref.db) < 1.5)
await edit(`c.racks.automix.ch[0].mode = 'mute'`)
await pg.waitForTimeout(1000)
check('…CH1 in mute: silent', (await measure()).db < -80)
const rec4 = await record(2000)
await rackFn(`r.mountRack(c, 'geq', 1, '31BandGEQ'); c.channels.CH1.insertOn = false; c.channels.CH2.insertOn = false
  c.channels.CH1.insertIn[0] = null; c.channels.CH2.insertIn[0] = null; c.patch.output.GEQIN1L = null; c.patch.output.GEQIN1R = null
  c.channels.CH1.insertPoint = 'PRE EQ'; c.channels.CH2.insertPoint = 'PRE EQ'; c.patch.input.CH2 = ${JSON.stringify(ch2In)}`)
check('…no broken samples', rec4.bad === 0, JSON.stringify(rec4))
await pg.waitForTimeout(1500)
check('Automixer gone: the level is back (±1.5 dB)', Math.abs((await measure()).db - ref.db) < 1.5)

// --- head amp HPF and GC (gainComp.ts, the engine's Rio inputs) ---
await edit(`c.patch.input.CH1 = 'DANTE1'; c.racks.geq[1].module = '31BandGEQ'; c.channels.CH30.insertOn = false; c.patch.output.GEQIN2L = null`)
await pg.waitForTimeout(1500)
// the bass DI (Rio input 15, CH15) alone: energy below 60 Hz and above 200 Hz, dB
const bands = async () => {
  await eng('m.seekTo(30)')
  await pg.waitForTimeout(500)
  return pg.evaluate(async () => {
    const a = window.__l, b = new Float32Array(a.frequencyBinCount), hz = a.context.sampleRate / a.fftSize
    let lo = 0, hi = 0
    for (let k = 0; k < 50; k++) {
      a.getFloatFrequencyData(b)
      b.forEach((v, i) => { const e = 10 ** (v / 10); if (i * hz < 60) lo += e; else if (i * hz > 200) hi += e })
      await new Promise((r) => setTimeout(r, 40))
    }
    return { lo: 10 * Math.log10(lo), hi: 10 * Math.log10(hi) }
  })
}
await edit(`c.channels.CH1.toStereo = false; c.channels.CH15.toStereo = true`)
await pg.waitForTimeout(1500)
const bass = await bands()
await edit(`c.dante.ha[1][14].hpf = true`)
await pg.waitForTimeout(1500)
const hpf = await bands()
check('Rio input 15 head amp HPF (80 Hz): below 60 Hz at least 4 dB less', hpf.lo < bass.lo - 4, `${bass.lo.toFixed(1)} → ${hpf.lo.toFixed(1)}`)
check('…above 200 Hz stays (±1.5 dB)', Math.abs(hpf.hi - bass.hi) < 1.5, `${bass.hi.toFixed(1)} → ${hpf.hi.toFixed(1)}`)
await edit(`c.dante.ha[1][14].hpf = false; c.channels.CH1.toStereo = true; c.channels.CH15.toStereo = false`)
await pg.waitForTimeout(1500)
const dry = await measure()
const g0 = await st('s.console.dante.ha[1][0].gain')
// GC on as gainComp.ts setGc does it: the gain of this moment is kept
await edit(`c.channels.CH1.gc = true; c.channels.CH1.gcGain = c.dante.ha[1][0].gain`)
await edit(`c.dante.ha[1][0].gain = ${g0 + 12}`)
await pg.waitForTimeout(1500)
const gc = await measure()
check('GC on, analog gain +12 dB: the level stays (±1 dB)', Math.abs(gc.db - dry.db) < 1, `${dry.db.toFixed(1)} / ${gc.db.toFixed(1)}`)
await edit(`c.channels.CH1.gc = false; c.channels.CH1.gcGain = undefined`)
await pg.waitForTimeout(1500)
check('GC off: the +12 dB is heard', (await measure()).db > dry.db + 6)

// --- delays (delays.ts, delayDsp.ts): a copy with Ø reversed cancels the original until one is delayed ---
await edit(`c.dante.ha[1][0].gain = ${g0}`)
await edit(`c.patch.input.CH2 = c.patch.input.CH1; c.channels.CH2.toStereo = true; c.channels.CH2.phase = true
  c.channels.CH2.fader = c.channels.CH1.fader; c.channels.CH2.eq = JSON.parse(JSON.stringify(c.channels.CH1.eq)); c.channels.CH2.hpf = { ...c.channels.CH1.hpf }
  c.channels.CH2.dynamics = JSON.parse(JSON.stringify(c.channels.CH1.dynamics)); c.channels.CH2.pan = c.channels.CH1.pan; c.channels.CH2.on = true; c.channels.CH2.digitalGain = c.channels.CH1.digitalGain`)
await pg.waitForTimeout(1500)
const cancel = await measure()
check('CH2 = CH1 with Ø reversed: they cancel (at least 30 dB under CH1 alone)', cancel.db < dry.db - 30, `${dry.db.toFixed(1)} / ${cancel.db.toFixed(1)}`)
await edit(`c.channels.CH2.delay = { on: true, ms: 10 }`)
await pg.waitForTimeout(1500)
const late = await measure()
check('INPUT DELAY 10 ms on CH2: no longer cancels', late.db > dry.db - 6, `${late.db.toFixed(1)}`)
await edit(`c.channels.CH2.delay = { on: false, ms: 10 }`)
await pg.waitForTimeout(1500)
check('INPUT DELAY off: cancels again', (await measure()).db < dry.db - 30)
await edit(`c.channels.CH2.toStereo = false; c.channels.CH2.phase = false`)

// OUTPUT PORT DELAY: STEREO L on OMNI OUT 1 and, Ø reversed, on OMNI OUT 2; both heard on the left
const listen = mod('packages/engine/src/listen.ts')
const setListen = (hear, listeners) => pg.evaluate(async ({ u, hear, listeners }) => (await import(new Function('return ' + u)())).setListening(hear, listeners), { u: listen, hear, listeners })
await edit(`c.patch.output.OMNIOUT1 = 'STL'; c.patch.output.OMNIOUT2 = 'STL'; c.patch.outPort.OMNIOUT2.phase = true`)
await setListen('stage', [{ place: 'L', sub: false, inputs: ['OMNIOUT1', null] }])
await pg.waitForTimeout(1500)
const one = await measure()
await setListen('stage', [{ place: 'L', sub: false, inputs: ['OMNIOUT1', null] }, { place: 'L', sub: false, inputs: ['OMNIOUT2', null] }])
await pg.waitForTimeout(1500)
const both = await measure()
check('OMNI OUT 1 + OMNI OUT 2 (Ø): they cancel on the stage', both.db < one.db - 30, `${one.db.toFixed(1)} / ${both.db.toFixed(1)}`)
await edit(`c.patch.outPort.OMNIOUT2.delayOn = true; c.patch.outPort.OMNIOUT2.delayMs = 10`)
await pg.waitForTimeout(1500)
const port = await measure()
check('OUTPUT PORT DELAY 10 ms on OMNI OUT 2: no longer cancels', port.db > one.db - 6, `${port.db.toFixed(1)}`)
await edit(`c.patch.outPort.OMNIOUT2.delayOn = false`)
await pg.waitForTimeout(1500)
check('OUTPUT PORT DELAY off: cancels again', (await measure()).db < one.db - 30)
await setListen('phones', [])
await edit(`c.patch.output.OMNIOUT1 = null; c.patch.output.OMNIOUT2 = null; c.patch.outPort.OMNIOUT2.phase = false`)
await pg.waitForTimeout(1500)
const rec3 = await record(2000)
check('…no broken samples, no clipping, no dropouts', clean(rec3), JSON.stringify(rec3))

await t.finish()
