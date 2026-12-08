// Break session (7 Oct 2026), with sound: the source player while the audio loads, GAIN all the
// way up, cables plugged and pulled fast, PHONES/STAGE switched fast, the Rio OUTPUT PATCH shuffled.
// Needs the Opus copies (README).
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
const { pg, run, check } = t
const mod = (name) => `performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('${name}')).pop() ?? '${name}'`
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
const sg = (expr) => pg.evaluate(async ({ e, u }) => new Function('g', 'return ' + e)((await import(new Function('return ' + u)())).useStage.getState()), { e: expr, u: mod('/src/ui/stageStore.ts') })
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const measure = (ms = 1500) => pg.evaluate(async (ms) => {
  const pk = { l: 0, r: 0 }; let nan = false
  for (let k = 0; k < ms / 40; k++) {
    for (const s of ['l', 'r']) { const b = new Float32Array(4096); window['__' + s].getFloatTimeDomainData(b); for (const v of b) { if (Number.isNaN(v)) nan = true; pk[s] = Math.max(pk[s], Math.abs(v)) } }
    await new Promise((r) => setTimeout(r, 40))
  }
  const db = (a) => (a > 0 ? 20 * Math.log10(a) : -Infinity)
  return { l: db(pk.l), r: db(pk.r), nan }
}, ms)
const silent = async () => { await pg.waitForTimeout(400); const o = await measure(1000); return o.l === -Infinity && o.r === -Infinity }
const play = pg.locator('.sp-play'), loop = pg.locator('.sp-loop')

// ---------- source player while the audio loads ----------
await pg.mouse.click(5, 5)
const disabled = await pg.locator('.sp-buttons button[disabled]').count()
check('F audio still loading when the test starts', (await eng('m.transport.getState().status')) !== 'ready', await eng('m.transport.getState().status'))
check('F during loading: only PLAY/PAUSE and LOOP work (4 buttons greyed)', disabled === 4, String(disabled))
for (let i = 0; i < 9; i++) { await play.click({ delay: 0 }); await loop.click({ delay: 0 }) }
for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(500)
const tr = await eng('JSON.stringify((({ status, playing, loop, position }) => ({ status, playing, loop, position }))(m.transport.getState()))')
{ const x = JSON.parse(tr); check('F after loading: paused, LOOP off (9 presses each), near the start', x.status === 'ready' && !x.playing && !x.loop && x.position < 2, tr) }
check('F paused → speakers silent', await silent())
const p0 = await eng('m.transport.getState().position')
await pg.waitForTimeout(1000)
check('F paused → position does not move', (await eng('m.transport.getState().position')) === p0)
await play.click(); await loop.click()
await pg.waitForTimeout(1500)
check('F PLAY → position moves and sound', (await eng('m.transport.getState().position')) > 0.8 && (await measure()).l > -70)
// buttons hammered while playing
const btns = pg.locator('.sp-buttons button')
for (let i = 0; i < 60; i++) await btns.nth(i % 6).click({ delay: 0 })
await play.evaluate((e) => e.getAttribute('aria-label') === 'Play' && e.click())
await pg.waitForTimeout(1500)
const p1 = await eng('m.transport.getState().position'); await pg.waitForTimeout(1000); const p2 = await eng('m.transport.getState().position')
check('F 60 fast presses on every button, then PLAY: plays on (position moves ~1 s per s)', p2 - p1 > 0.7 && p2 - p1 < 1.3, `${p1} → ${p2}`)
const bar = await pg.locator('.sp-bar').boundingBox()
for (let i = 0; i < 30; i++) await pg.mouse.click(bar.x + bar.width * ((i * 37) % 100) / 100, bar.y + bar.height / 2)
await pg.mouse.click(bar.x + bar.width * 0.999, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)
const tr2 = await eng('JSON.stringify((({ playing, loop, position, duration }) => ({ playing, loop, position, duration }))(m.transport.getState()))')
check('F 30 seeks, then the very end with LOOP on: wraps and plays on', JSON.parse(tr2).playing && JSON.parse(tr2).position < 5, tr2)

// ---------- GAIN all the way up ----------
await edit(`c.dante.ha[1].forEach((h) => (h.gain = 66))`)
await pg.waitForTimeout(800)
const hot = await measure()
check('F all 26 Rio GAINs at +66 dB: no NaN, sound', !hot.nan && hot.l > -20.01, JSON.stringify(hot))
const over = await eng('JSON.stringify(m.rioMeters.getState().levels.slice(0, 26).map((l) => Math.round(l)))')
check('F the Rio input meters show OVER (AD clips at 0 dBFS) and never more', JSON.parse(over).filter((l) => l === 0).length >= 5 && JSON.parse(over).every((l) => l === null || l <= 0), over)
await edit(`c.dante.ha[1].forEach((h) => (h.gain = -6))`)
await pg.waitForTimeout(800)
check('F back to −6 dB: the chain recovers (no stuck clip, no NaN)', !(await measure()).nan && (await measure()).l < hot.l - 20)

// ---------- cables plugged and pulled fast, PHONES/STAGE switched fast ----------
await run(`m.useStore.getState().recallScene(0)`)
await edit(`for (let i = 1; i <= 26; i++) c.channels['CH' + i].fader = 823; c.channels.STL.fader = 823; c.channels.STR.fader = 823; c.dante.ha[1].forEach((h) => (h.gain = 30))`)
await pg.locator('.bar-view button', { hasText: 'STAGE' }).click()
const input = (id) => pg.locator(`[data-input="${id}"]`), jack = (id) => pg.locator(`[data-jack="${id}"]`)
for (let i = 0; i < 25; i++) { await input('PAL').click({ delay: 0 }); await jack('OMNIOUT7').click({ delay: 0 }); await jack('OMNIOUT7').click({ delay: 0 }) }
check('F PA L plugged and pulled ×25: unplugged at the end, no cable drawn', (await sg('g.stage.cables.PAL')) === null && (await pg.locator('.cable').count()) === 0)
for (let i = 0; i < 25; i++) { await input('PAL').click({ delay: 0 }); await jack(i % 2 ? 'OMNIOUT7' : 'OMNIOUT8').click({ delay: 0 }) }
check('F PA L moved between OMNI OUT 7/8 ×25: one cable, on OMNI OUT 8 at the end', (await sg('g.stage.cables.PAL')) === 'OMNIOUT8' && (await pg.locator('.cable').count()) === 1)
await input('PAL').click(); await jack('OMNIOUT7').click()
check('F PA L listen switch on (factory)', await sg('g.stage.listen.PAL'))
const hear = (x) => pg.locator('.bar-hear button', { hasText: x })
for (let i = 0; i < 40; i++) await hear(i % 2 ? 'PHONES' : 'STAGE').click({ delay: 0 })
await hear('STAGE').click()
await pg.waitForTimeout(600)
const stg = await measure()
check('F PHONES/STAGE ×40 then STAGE: PA L plays on the left only', stg.l > -60 && stg.r === -Infinity, JSON.stringify(stg))
await hear('PHONES').click()
await pg.waitForTimeout(600)
const ph = await measure()
check('F then PHONES: both sides (MONITOR = STEREO)', ph.l > -60 && ph.r > -60, JSON.stringify(ph))

// ---------- Rio OUTPUT PATCH shuffled (wedge chain CH5 → MIX 1 → DANTE 1 → Rio OUT 1 → WEDGE 1) ----------
await hear('STAGE').click()
await pg.locator('[data-speaker="PAL"] .spk-listen').click()
await input('W1').click(); await jack('RIO1').click()
if (!(await sg('g.stage.listen.W1'))) await pg.locator('[data-speaker="W1"] .spk-listen').click()
await edit(`c.dante.outputPatch[1][0] = 1; c.channels.CH5.sends[0].level = 823; c.channels.CH5.sends[0].on = true; c.channels.MIX1.fader = 823; c.channels.MIX1.on = true`)
await pg.waitForTimeout(600)
const w0 = await measure()
check('F wedge chain complete: WEDGE 1 plays (centre)', w0.l > -60 && Math.abs(w0.l - w0.r) < 1, JSON.stringify(w0))
await edit(`c.dante.outputPatch[1][0] = 2`)
check('F Rio OUT 1 ← DANTE 2 (MIX 2, no sends): wedge silent', await silent())
for (let i = 0; i < 50; i++) await edit(`c.dante.outputPatch[1] = c.dante.outputPatch[1].map(() => (Math.random() < 0.3 ? null : 1 + Math.floor(Math.random() * 64)))`)
await edit(`c.dante.outputPatch[1] = c.dante.outputPatch[1].map(() => 1)`)
await pg.waitForTimeout(600)
const w1 = await measure()
check('F 50 random Rio OUTPUT PATCHes, then all 24 ← DANTE 1: WEDGE 1 plays as before', Math.abs(w1.l - w0.l) < 3, JSON.stringify([w0, w1]))
await edit(`c.dante.outputPatch[1] = c.dante.outputPatch[1].map(() => null)`)
check('F Rio OUTPUT PATCH all empty: wedge silent', await silent())
await edit(`c.dante.outputPatch[1][0] = 1; c.patch.output.DANTE1 = null`)
check('F DANTE 1 port empty (OUTPUT PORT): wedge silent', await silent())
await edit(`c.patch.output.DANTE1 = 'MIX1'`)
await pg.waitForTimeout(600)
check('F DANTE 1 ← MIX 1 again: wedge back', (await measure()).l > -60)
await t.finish()
