// Build step 6 done criterion (plan §9): a channel sends to FX 1, FX 1's output is patched to an
// ST IN channel, and the chain shows on the meters (and is heard). Factory: MIX 17 → FX 1 L(A),
// FX 1 → ST IN 1 L/R (RM p16, p137). The routing alone: FX 1 on BYPASS, so the rack passes its input
// unprocessed (rackPath.ts); the reverb itself is tested in reverb.mjs.
// Needs the Opus copies (see README).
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
const { pg, ts, st, run, check, fa, blocks } = t
const mod = (name) => `performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('${name}')).pop() ?? '${name}'`
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
/** Peak dBFS of the left/right speaker and of an engine expression over the same window. */
const measure = (expr = '-Infinity', ms = 2500) => pg.evaluate(async ({ expr, ms, u }) => {
  const m = await import(new Function('return ' + u)())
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
}, { expr, ms, u: mod('/src/audio/engine.ts') })
const silent = async () => { await pg.waitForTimeout(500); const o = await measure('-Infinity', 1000); return o.l === -Infinity && o.r === -Infinity }
/** Peaks of several engine expressions over the same window (levels compared with each other). */
const peaksOf = (exprs, ms = 2500) => pg.evaluate(async ({ exprs, ms, u }) => {
  const m = await import(new Function('return ' + u)())
  const fs = exprs.map((x) => new Function('m', 'return ' + x))
  const e = exprs.map(() => -Infinity)
  for (let k = 0; k < ms / 40; k++) {
    fs.forEach((f, i) => (e[i] = Math.max(e[i], f(m))))
    await new Promise((r) => setTimeout(r, 40))
  }
  return e
}, { exprs, ms, u: mod('/src/audio/engine.ts') })
/** Highest height (%) a rack meter column reaches over ~2 s. */
const colMax = async (ports, root = ts) => {
  let h = 0
  for (let k = 0; k < 20; k++) {
    h = Math.max(h, await root.locator(`.vr-col[data-port="${ports}"] i`).first().evaluate((e) => parseFloat(e.style.height) || 0))
    await pg.waitForTimeout(100)
  }
  return h
}
const UNITY = await st('s.console.channels.CH1.fader') // line check: 0 dB

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)

// factory: the effect rack is patched but nothing is sent to MIX 17
await fa('RACK').click()
await ts.locator('.mt-tab', { hasText: 'EFFECT' }).first().click()
check('6 factory: FX 1 in = MIX 17, out = ST IN 1 L/R (RM p16)', (await st('s.console.patch.output.FXIN1L')) === 'MIX17' && (await st('s.console.patch.input.STIN1L')) === 'FX1L' && (await st('s.console.patch.input.STIN1R')) === 'FX1R')
check('6 factory: FX 1 IN and OUT meters at rest (no send)', (await colMax('FXIN1L FXIN1R')) === 0 && (await colMax('FX1L FX1R')) === 0)

// only the effect return in STEREO: the band out of STEREO, CH5 sends to MIX 17 (VARI PRE FADER)
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].toStereo = false
  c.channels.CH5.sends[16].level = ${UNITY}; c.channels.MIX17.fader = ${UNITY}
  c.channels.STIN1L.fader = ${UNITY}; c.channels.STIN1R.fader = ${UNITY}
  c.racks.fx[0].bypass = true`)
await pg.waitForTimeout(500)
check('6 CH5 → MIX 17: FX 1 IN meter moves', (await colMax('FXIN1L FXIN1R')) > 0)
check('6 FX 1 OUT meter moves (the rack passes its input)', (await colMax('FX1L FX1R')) > 0)
// measured in the same window: the song's level changes from one part to the next (handoff §6 108)
const [fxIn, mix17, fxOutL, fxOutR] = await peaksOf([
  'm.rioMeters.getState().ports.FXIN1L ?? -Infinity',
  'm.busMeters.getState().levels[19]?.[2] ?? -Infinity', // BUS_IDS: ST L, ST R, MONO, MIX 1… → MIX 17 = 19; POST ON
  'm.rioMeters.getState().ports.FX1L ?? -Infinity',
  'm.rioMeters.getState().ports.FX1R ?? -Infinity',
])
check('6 FX 1 input = MIX 17 output level', fxIn > -60 && Math.abs(fxIn - mix17) < 1.5, `FXIN1L ${fxIn.toFixed(1)} MIX17 ${mix17.toFixed(1)}`)
check('6 one input of a 2 IN effect → both outputs at the input level (RM p138)', Math.abs(fxOutL - fxIn) < 1.5 && Math.abs(fxOutR - fxIn) < 1.5, `${fxIn.toFixed(1)} → L ${fxOutL.toFixed(1)} R ${fxOutR.toFixed(1)}`)

// the return channel's meter: Block A ST IN bank, strip 1 = ST IN 1
await blocks.nth(0).locator('.bank-key', { hasText: 'ST IN' }).locator('.key').first().dispatchEvent('pointerdown')
await blocks.nth(0).locator('.bank-key', { hasText: 'ST IN' }).locator('.key').first().dispatchEvent('pointerup')
await pg.waitForTimeout(300)
const leds = async (i) => { let n = 0; for (let k = 0; k < 20; k++) { n = Math.max(n, await blocks.nth(0).locator('.strip').nth(i).locator('.strip-meter .led-green, .strip-meter .led-red').count()); await pg.waitForTimeout(100) } return n }
check('6 ST IN 1L strip shows the effect return', (await blocks.nth(0).locator('.strip').nth(0).locator('.nd-name').textContent()).length > 0 && (await leds(0)) > 0)
check('6 ST IN 1R strip too', (await leds(1)) > 0)

// heard: PHONES = MONITOR = STEREO, which now carries only the return
const h = await measure()
check('6 the return is heard on both speakers', h.l > -60 && h.r > -60 && Math.abs(h.l - h.r) < 1, JSON.stringify(h))

// a missing link: MIX 17 [ON] off
await edit(`c.channels.MIX17.on = false`)
check('6 MIX 17 [ON] off → no return heard', await silent())
check('6 …FX 1 IN meter back at rest', (await colMax('FXIN1L FXIN1R')) === 0)
await edit(`c.channels.MIX17.on = true`)
check('6 MIX 17 back on → return heard again', (await measure()).l > -60)

// FX 1 OUTPUT L → ST IN 3L as well (a rack output can have several destinations, RM p138)
await ts.locator('.vr-side.out').first().locator('.vr-patch').first().click()
const chs = ts.locator('.vr-chs')
for (let i = 0; i < 10 && !(await chs.locator('.port-btn', { hasText: /ST IN\s*3L/ }).count()); i++) await chs.locator('.cat-arrows button').nth(1).click()
await chs.locator('.port-btn', { hasText: /ST IN\s*3L/ }).first().click()
if (await ts.locator('.dialog-btn', { hasText: 'OK' }).count()) await ts.locator('.dialog-btn', { hasText: 'OK' }).click()
await chs.locator('.chs-close').click()
check('6 FX 1 OUT L patched to ST IN 3L from the rack screen', (await st('s.console.patch.input.STIN3L')) === 'FX1L', await st('s.console.patch.input.STIN3L'))
await edit(`c.channels.STIN1L.fader = 0; c.channels.STIN1R.fader = 0; c.channels.STIN3L.fader = ${UNITY}`)
check('6 ST IN 3L strip meters the return', (await leds(4)) > 0)
await pg.waitForTimeout(400)
const h3 = await measure()
check('6 ST IN 3L heard on the left only (BALANCE, its R side unpatched)', h3.l > -60 && h3.r === -Infinity, JSON.stringify(h3))

// EFFECT EDIT shows the same meters (RM p139)
await ts.locator('.vr-slot').first().click()
check('6 EFFECT EDIT opens', (await st('s.surface.popup?.kind')) === 'EFFECT_EDIT', await st('s.surface.popup?.kind'))
check('6 EFFECT EDIT IN L and OUT L/R meters move, IN R at rest', (await colMax('FXIN1L')) > 0 && (await colMax('FX1L')) > 0 && (await colMax('FX1R')) > 0 && (await colMax('FXIN1R')) === 0)
await ts.locator('.win-close').first().click()

// an empty rack returns nothing
await ts.locator('.vr-mount').first().click()
await ts.locator('.vr-mounter button', { hasText: 'BLANK' }).first().click()
await ts.locator('.vrm-actions button', { hasText: 'OK' }).click()
check('6 FX 1 unmounted (BLANK) → no return', (await st('s.console.racks.fx[0].module')) === 'BLANK' && (await silent()))

await t.finish()
