// Reverb in the EFFECT racks (model/reverb.ts, audio/reverbDsp.ts, mixWorklet.ts): the factory send
// and return MIX 17 → FX 1 (REV-X HALL, MIX BAL 100 %) → ST IN 1 L/R (RM p137, p141). The return is
// the reverb sound, stereo; its tail rings on after the source stops and then falls to silence;
// REV TIME sets how long; BYPASS and MIX BAL 0 % pass the input; the other types (MONO DELAY,
// CHORUS, …) make their own sound; a type change while playing; a return sent back into its own reverb; the return through
// OMNI OUT 7/8 to the PA on the stage. The speaker output is recorded and checked for broken
// numbers, clipping and dropouts.
// Needs the Opus copies (see README).
import { start } from './lib.mjs'
const t = await start({ audio: true, init: () => {
  const orig = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode && !window.__l) {
      const c = this.context
      window.__ctx = c
      const sp = c.createChannelSplitter(2)
      const mk = () => { const a = c.createAnalyser(); a.fftSize = 4096; return a }
      window.__l = mk(); window.__r = mk()
      orig.call(this, sp); orig.call(sp, window.__l, 0); orig.call(sp, window.__r, 1)
      // a recorder of everything the speakers play (while __rec is an array)
      const rec = c.createScriptProcessor(4096, 2, 2)
      rec.onaudioprocess = (e) => { if (window.__rec) window.__rec.push([e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice()]) }
      const mute = c.createGain(); mute.gain.value = 0
      orig.call(this, rec); orig.call(rec, mute); orig.call(mute, dest)
    }
    return orig.call(this, dest, ...rest)
  }
} })
const { pg, ts, st, run, check, fa } = t
const mod = (name) => `performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('${name}')).pop() ?? '${name}'`
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
/** What the computer plays: PHONES, or the stage listeners (engine listen.ts; the stage is the panel's). */
const listen = (hear, listeners = []) => pg.evaluate(async ({ h, l, u }) => (await import(new Function('return ' + u)())).setListening(h, l), { h: hear, l: listeners, u: mod('/engine/src/listen.ts') })
/** Peak dBFS of the left/right speaker and of engine expressions over the same window. */
const measure = (exprs = [], ms = 2000) => pg.evaluate(async ({ exprs, ms, u }) => {
  const m = await import(new Function('return ' + u)())
  const fs = exprs.map((x) => new Function('m', 'return ' + x))
  const pk = { l: 0, r: 0 }
  const e = exprs.map(() => -Infinity)
  for (let k = 0; k < ms / 40; k++) {
    for (const s of ['l', 'r']) { const b = new Float32Array(4096); window['__' + s].getFloatTimeDomainData(b); for (const v of b) pk[s] = Math.max(pk[s], Math.abs(v)) }
    fs.forEach((f, i) => (e[i] = Math.max(e[i], f(m))))
    await new Promise((r) => setTimeout(r, 40))
  }
  const db = (a) => (a > 0 ? 20 * Math.log10(a) : -Infinity)
  return { l: db(pk.l), r: db(pk.r), e }
}, { exprs, ms, u: mod('/src/audio/engine.ts') })
const silentFor = async (ms = 800) => { await pg.waitForTimeout(300); const o = await measure([], ms); return o.l === -Infinity && o.r === -Infinity }
/** How different L and R are right now: mean |L − R| / mean |L|. */
const stereoDiff = () => pg.evaluate(() => {
  const l = new Float32Array(4096), r = new Float32Array(4096)
  window.__l.getFloatTimeDomainData(l); window.__r.getFloatTimeDomainData(r)
  let d = 0, a = 0
  for (let i = 0; i < l.length; i++) { d += Math.abs(l[i] - r[i]); a += Math.abs(l[i]) }
  return a > 0 ? d / a : 0
})
/** Records `ms` of the speaker output; returns broken samples, peak, and the longest run of exact zeros. */
const record = async (ms, during = async () => {}) => {
  await pg.evaluate(() => (window.__rec = []))
  await during()
  await pg.waitForTimeout(ms)
  return pg.evaluate(() => {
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
}
const clean = (r) => r.n > 44100 && r.bad === 0 && r.peak < 1 && r.longest < 64
const UNITY = await st('s.console.channels.CH1.fader') // line check: 0 dB
const FXIN = 'm.rioMeters.getState().ports.FXIN1L ?? -Infinity'
const FXL = 'm.rioMeters.getState().ports.FX1L ?? -Infinity'
const FXR = 'm.rioMeters.getState().ports.FX1R ?? -Infinity'

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)

// factory
check('factory: FX 1 REV-X HALL, MIX BAL 100 %, not bypassed', (await st('s.console.racks.fx[0].effect')) === 'REV-X HALL' && (await st('s.console.racks.fx[0].fx.mixBal')) === 100 && !(await st('s.console.racks.fx[0].bypass')))
const f0 = await measure([FXIN, FXL], 1500)
check('factory: nothing sent, FX 1 in and out silent', f0.e[0] === -Infinity && f0.e[1] === -Infinity, JSON.stringify(f0))

// only the reverb return in STEREO: the band out of STEREO, CH5 → MIX 17, ST IN 1 at 0 dB
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].toStereo = false
  c.channels.CH5.sends[16].level = ${UNITY}; c.channels.MIX17.fader = ${UNITY}
  c.channels.STIN1L.fader = ${UNITY}; c.channels.STIN1R.fader = ${UNITY}`)
await pg.waitForTimeout(1000)
const r1 = await measure([FXIN, FXL, FXR], 3000)
check('the reverb is heard on both speakers', r1.l > -60 && r1.r > -60, JSON.stringify(r1))
check('FX 1 OUT L and R meters show the reverb, near the input level (±10 dB)', r1.e[1] > -60 && r1.e[2] > -60 && Math.abs(r1.e[1] - r1.e[0]) < 10, JSON.stringify(r1.e))
let diff = 0
for (let k = 0; k < 5; k++) { diff = Math.max(diff, await stereoDiff()); await pg.waitForTimeout(200) }
check('the reverb is stereo: L and R differ', diff > 0.1, diff.toFixed(3))
const rec1 = await record(5000)
check('5 s of reverb: no broken samples, no clipping, no dropouts', clean(rec1), JSON.stringify(rec1))

// the tail: pause the source, the reverb rings on, then falls to silence
await eng('m.pause()')
await pg.waitForTimeout(150)
const tail = await measure([FXL], 400)
check('source paused: the reverb tail still rings', tail.l > -80 && tail.e[0] > -90, JSON.stringify(tail))
await pg.waitForTimeout(6000)
check('…and has died away to silence after REV TIME (2.8 s) and more', await silentFor())
const rest = await measure([FXL], 800)
check('…FX 1 OUT meter at rest', rest.e[0] === -Infinity, JSON.stringify(rest))
await eng('m.play()')
await pg.waitForTimeout(1500)
check('source plays again: the reverb is back', (await measure([], 1500)).l > -60)

// a short REV TIME: the tail ends sooner
await edit(`c.racks.fx[0].fx.params['REV TIME'] = 500`)
await pg.waitForTimeout(1500)
await eng('m.pause()')
await pg.waitForTimeout(2500)
check('REV TIME 0.5 s: silent 2.5 s after the source stops', await silentFor(600))
await eng('m.play()')
await edit(`c.racks.fx[0].fx.params['REV TIME'] = 2797`)
await pg.waitForTimeout(1500)

// BYPASS: the input passes, no tail
await edit(`c.racks.fx[0].bypass = true`)
await pg.waitForTimeout(800)
const by = await measure([FXIN, FXL, FXR], 2500)
check('BYPASS: FX 1 OUT = its input (±1.5 dB)', Math.abs(by.e[1] - by.e[0]) < 1.5 && Math.abs(by.e[2] - by.e[0]) < 1.5, JSON.stringify(by.e))
let byDiff = 1
for (let k = 0; k < 5; k++) { byDiff = Math.min(byDiff, await stereoDiff()); await pg.waitForTimeout(100) }
check('BYPASS: L and R identical (the dry input on both)', byDiff < 0.001, byDiff.toFixed(4))
await eng('m.pause()')
await pg.waitForTimeout(400)
check('BYPASS: no tail, silent right after the source stops', await silentFor(600))
await eng('m.play()')
await edit(`c.racks.fx[0].bypass = false`)
await pg.waitForTimeout(1000)

// MIX BAL 0 %: the input only; 50 %: both
await edit(`c.racks.fx[0].fx.mixBal = 0`)
await pg.waitForTimeout(800)
const mb = await measure([FXIN, FXL], 2000)
check('MIX BAL 0 %: FX 1 OUT = its input (±1.5 dB)', Math.abs(mb.e[1] - mb.e[0]) < 1.5, JSON.stringify(mb.e))
await edit(`c.racks.fx[0].fx.mixBal = 50`)
await pg.waitForTimeout(800)
const half = await measure([FXIN, FXL], 2000)
check('MIX BAL 50 %: FX 1 OUT heard, below the input', half.e[1] > -60 && half.e[1] < half.e[0] + 1, JSON.stringify(half.e))
await edit(`c.racks.fx[0].fx.mixBal = 100`)

// a type change while playing, recorded
const rec2 = await record(4000, async () => {
  await pg.waitForTimeout(800)
  await edit(`c.racks.fx[0].effect = 'REV-X PLATE'`)
  await pg.waitForTimeout(1200)
  await edit(`c.racks.fx[0].effect = 'REVERB ROOM'`)
  await pg.waitForTimeout(800)
  await edit(`c.racks.fx[0].fx.params['REV TIME'] = 9000; c.racks.fx[0].fx.params['INI. DLY'] = 120`)
})
check('type and REV TIME changes while playing: clean (no NaN, clipping or dropout)', clean(rec2), JSON.stringify(rec2))
check('…the new reverb is heard', (await measure([], 1500)).l > -60)

// the other knobs (reverbDsp.ts): REVERB ROOM at REV TIME 9 s rings long; its gate and E/R BAL. cut it
await eng('m.pause()')
await pg.waitForTimeout(600)
check('REV TIME 9 s: still ringing 0.6 s after the source stops', (await measure([], 400)).l > -80)
await eng('m.play()')
await edit(`Object.assign(c.racks.fx[0].fx.params, { 'GATE LVL': -30, ATTACK: 0, HOLD: 20, DECAY: 50 })`)
await pg.waitForTimeout(1500)
await eng('m.pause()')
await pg.waitForTimeout(600)
check('GATE LVL -30 dB: the 9 s tail is cut soon after the source stops', await silentFor(600))
await eng('m.play()')
await edit(`c.racks.fx[0].fx.params['GATE LVL'] = 'OFF'; c.racks.fx[0].fx.params['E/R BAL.'] = 100`)
await pg.waitForTimeout(1500)
const er = await measure([FXIN, FXL], 1500)
check('E/R BAL. 100 %: the early reflections are heard, near the input level (±10 dB)', er.e[1] > -70 && Math.abs(er.e[1] - er.e[0]) < 10, JSON.stringify(er.e))
await eng('m.pause()')
await pg.waitForTimeout(600)
check('…and no late tail after the source stops', await silentFor(600))
await eng('m.play()')
await pg.waitForTimeout(1500)
const rec5 = await record(4000, async () => {
  await edit(`Object.assign(c.racks.fx[0].fx.params, { 'E/R BAL.': 30, 'E/R DLY': 40, 'HI. RATIO': 0.2, 'LO. RATIO': 2, 'DIFF.': 3, DENSITY: 20, HPF: 200, LPF: 4000 })`)
  await pg.waitForTimeout(1000)
  await edit(`c.racks.fx[0].effect = 'REV-X HALL'; c.racks.fx[0].fx.params['ROOM SIZE'] = 5`)
  await pg.waitForTimeout(1000)
  await edit(`c.racks.fx[0].fx.params['ROOM SIZE'] = 28`)
})
check('every reverb knob turned while playing: clean', clean(rec5), JSON.stringify(rec5))
check('…the reverb is heard', (await measure([], 1500)).l > -60)

// the other types make their own sound (audio/fxTypes.ts), picked as the EFFECT TYPE window does
const setType = (ty) => pg.evaluate(async (ty) => {
  const m = await import(window.storeUrl())
  const r = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/model/rack.ts')).pop() ?? '/src/model/rack.ts')
  m.useStore.getState().editConsole((c) => void r.setEffectType(c, 1, ty))
}, ty)
await setType('MONO DELAY')
await pg.waitForTimeout(1200)
const md = await measure([FXIN, FXL], 2000)
check('MONO DELAY: FX 1 OUT heard, near its input (±10 dB)', md.e[1] > -60 && Math.abs(md.e[1] - md.e[0]) < 10, JSON.stringify(md.e))
await eng('m.pause()')
await pg.waitForTimeout(450)
check('MONO DELAY: the repeats go on after the source stops', (await measure([], 300)).l > -80)
await pg.waitForTimeout(4000)
check('…then fall silent', await silentFor(600))
await eng('m.play()')
await pg.waitForTimeout(1500)
const others = ['STEREO DELAY', 'CHORUS', 'FLANGE', 'PHASER', 'HQ.PITCH', 'DISTORTION', 'AMP SIMULATE', 'M.BAND COMP', 'DELAY+REV', 'REV->FLANGE', 'ROTARY', 'DYNA.FILTER']
const heardTypes = []
const rec6 = await record(others.length * 900, async () => {
  for (const ty of others) {
    await setType(ty)
    await pg.waitForTimeout(500)
    const o = await measure([FXL], 300)
    if (o.e[0] > -60) heardTypes.push(ty)
  }
})
check('12 other types switched while playing: clean (no NaN, clipping or dropout)', clean(rec6), JSON.stringify(rec6))
check('…each one heard on FX 1 OUT', heardTypes.length === others.length, JSON.stringify(others.filter((x) => !heardTypes.includes(x))))
await setType('REV-X HALL')
await edit(`c.racks.fx[0].fx.params['REV TIME'] = 2797; c.racks.fx[0].fx.params['INI. DLY'] = 0`)

// a return sent back into its own reverb (RM p138 NOTE): loud, but finite, and it recovers
const rec3 = await record(4000, () => edit(`c.channels.STIN1L.sends[16].level = ${UNITY}; c.channels.STIN1R.sends[16].level = ${UNITY}`))
check('return fed back into its own reverb: no broken samples', rec3.bad === 0, JSON.stringify(rec3))
await edit(`c.channels.STIN1L.sends[16].level = 0; c.channels.STIN1R.sends[16].level = 0`)
await pg.waitForTimeout(6000)
const after = await measure([FXIN, FXL], 2000)
check('…loop taken away: back to normal (FX 1 OUT near its input again)', after.e[1] > -60 && Math.abs(after.e[1] - after.e[0]) < 10, JSON.stringify(after))

// the reverb on the stage: PA L/R on OMNI OUT 7/8 (ST L/R), listening to the stage
await listen('stage', [{ place: 'L', sub: false, inputs: ['OMNIOUT7'] }, { place: 'R', sub: false, inputs: ['OMNIOUT8'] }])
await pg.waitForTimeout(1000)
const pa = await measure(['m.omniOutMeters.getState().levels[6] ?? -Infinity'], 2000)
check('stage: the reverb on OMNI OUT 7 and on the PA', pa.e[0] > -60 && pa.l > -60 && pa.r > -60, JSON.stringify(pa))
await listen('stage', [{ place: 'L', sub: false, inputs: [null] }, { place: 'R', sub: false, inputs: [null] }])
check('stage: PA unplugged → silent', await silentFor())
await listen('phones')
// let the switch back to PHONES arrive: the stage was silent, so a recording started at once begins with silence
await pg.waitForTimeout(500)

// the whole band in STEREO plus the reverb, recorded: still clean
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].toStereo = true
  for (let n = 1; n <= 26; n++) c.channels['CH' + n].sends[16].level = ${UNITY}`)
const rec4 = await record(6000)
check('band + reverb on all 26 channels: clean', clean(rec4), JSON.stringify(rec4))

// the EFFECT EDIT screen: BYPASS from the touch screen
await fa('RACK').click()
await ts.locator('.mt-tab', { hasText: 'EFFECT' }).first().click()
await ts.locator('.vr-slot').first().click()
await ts.locator('.fxe-body button', { hasText: 'BYPASS' }).first().click()
check('EFFECT EDIT BYPASS button bypasses the reverb', await st('s.console.racks.fx[0].bypass'))
await ts.locator('.win-close').first().click()

await t.finish()
