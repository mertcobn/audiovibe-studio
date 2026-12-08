// Build step 5.2: the virtual stage. CONSOLE / STAGE view, cables from speaker inputs to Rio OUTPUT
// and OMNI OUT jacks, listen switches, PHONES / STAGE on the computer's speakers, PHONES LEVEL,
// SIGNAL lamps; the chain wedge ← Rio jack ← Rio OUTPUT PATCH ← DANTE port ← MIX ← channel send
// and every missing link; scene recall leaves the stage alone; SAVE/LOAD keeps it.
// Needs the Opus copies (see README).
import { start } from './lib.mjs'
import { readFileSync } from 'node:fs'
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
const { pg, ts, st, run, check, fa } = t
const dir = process.argv[2] ?? '/tmp'
const mod = (name) => `performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('${name}')).pop() ?? '${name}'`
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
/** Evaluates an expression on the stage store state `g`. */
const sg = (expr) => pg.evaluate(async ({ e, u }) => new Function('g', 'return ' + e)((await import(new Function('return ' + u)())).useStage.getState()), { e: expr, u: mod('/src/ui/stageStore.ts') })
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
const silent = async () => { await pg.waitForTimeout(400); const o = await measure('-Infinity', 1000); return o.l === -Infinity && o.r === -Infinity }
const TRIM_DB = 20 * Math.log10(0.2) // engine.ts SPEAKER_TRIM
const UNITY = await st('s.console.channels.CH1.fader') // line check: 0 dB
const input = (id) => pg.locator(`[data-input="${id}"]`)
const jack = (id) => pg.locator(`[data-jack="${id}"]`)
const plugUi = async (inp, j) => { await input(inp).click(); await jack(j).click() }
const listenBtn = (sp) => pg.locator(`[data-speaker="${sp}"] .spk-listen`)
const lamp = (sp) => pg.locator(`[data-speaker="${sp}"] .spk-led`)
const lampLit = async (sp) => { for (let k = 0; k < 20; k++) { if (await lamp(sp).evaluate((e) => e.classList.contains('lit'))) return true; await pg.waitForTimeout(100) } return false }
const barBtn = (group, text) => pg.locator(`.${group} button`, { hasText: text })

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)

// opening state; the site bar under the source player, with its info box
const spBox = await pg.locator('.source-player').boundingBox()
const barBox = await pg.locator('.site-bar').boundingBox()
check('5.2 site bar under the source player', barBox.y > spBox.y + spBox.height && Math.abs(barBox.x - spBox.x) < 2, JSON.stringify([spBox, barBox]))
await pg.locator('.bar-info-btn').click()
check('5.2 info box: not part of the CL5', (await pg.locator('.bar-info').textContent()).includes('not part of the CL5'))
await pg.locator('.bar-info-close').click()
check('5.2 info box closes', (await pg.locator('.bar-info').count()) === 0)
check('5.2 opens on CONSOLE, speakers play PHONES', (await barBtn('bar-view', 'CONSOLE').getAttribute('class')) === 'on' && (await barBtn('bar-hear', 'PHONES').getAttribute('class')) === 'on')
check('5.2 stage hidden on CONSOLE', (await pg.locator('.stage-view').count()) === 0 && (await pg.locator('.console').isVisible()))
const p0 = await measure()
check('5.2 PHONES: the band on both speakers', p0.l > -40 && p0.r > -40, JSON.stringify(p0))

// STAGE view
await barBtn('bar-view', 'STAGE').click()
check('5.2 STAGE view: stage shown, console hidden', (await pg.locator('.stage-view').isVisible()) && !(await pg.locator('.console').isVisible()))
check('5.2 13 speakers (PA, subs, side fills, wedges, IEMs, TONMEISTER IEM), 16 inputs, 16 Rio + 8 OMNI OUT jacks', (await pg.locator('.spk').count()) === 13 && (await pg.locator('.spk-in').count()) === 16 && (await pg.locator('.jack').count()) === 24)
check('5.2 the source player and the site bar are on the stage view too', (await pg.locator('.stage-view .source-player').isVisible()) && (await pg.locator('.stage-view .site-bar').isVisible()))
check('5.2 nothing plugged at the start', (await pg.locator('.cable').count()) === 0)
check('5.2 sound keeps playing on the STAGE view (PHONES)', (await measure()).l > -40)
check('5.2 PA and sub listen switches on, the rest off', (await sg('Object.entries(g.stage.listen).filter(([, v]) => v).map(([k]) => k).join()')) === 'PAL,PAR,SUBL,SUBR')

// STAGE on the computer: nothing plugged → silent
await barBtn('bar-hear', 'STAGE').click()
check('5.2 SPEAKERS PLAY STAGE with nothing plugged → silent', await silent())

// the cable in your hand follows the mouse
await input('PAL').click()
const om = await jack('OMNIOUT5').boundingBox()
await pg.mouse.move(om.x - 80, om.y - 60, { steps: 4 })
const loose = async () => (await pg.locator('.cables.loose path').count()) ? await pg.locator('.cables.loose path').getAttribute('d') : null
const d1 = await loose()
await pg.mouse.move(om.x - 300, om.y - 200, { steps: 4 })
const d2 = await loose()
check('5.2 a picked cable follows the mouse', d1 !== null && d2 !== null && d1 !== d2, `${d1} | ${d2}`)
await pg.keyboard.press('Escape')
check('5.2 Escape drops the loose cable', (await loose()) === null)

// PA on OMNI OUT 7/8 (factory: ST L/R, RM p16)
await plugUi('PAL', 'OMNIOUT7')
await plugUi('PAR', 'OMNIOUT8')
check('5.2 two cables drawn', (await pg.locator('.cable').count()) === 2 && (await sg('g.stage.cables.PAL')) === 'OMNIOUT7')
const pa = await measure('m.omniOutMeters.getState().levels[6] ?? -Infinity')
check('5.2 PA L → OMNI OUT 7 (ST L): left speaker at the jack level', Math.abs(pa.l - (pa.e + TRIM_DB)) < 2, JSON.stringify(pa))
check('5.2 PA R → right speaker', pa.r > -40)
check('5.2 PA L and PA R SIGNAL lamps lit', (await lampLit('PAL')) && (await lampLit('PAR')))
await listenBtn('PAR').click()
await pg.waitForTimeout(400)
const paL = await measure()
check('5.2 PA R listen off → right silent, left plays', paL.r === -Infinity && paL.l > -40, JSON.stringify(paL))
await listenBtn('PAL').click()
check('5.2 both listen switches off → silent', await silent())

// wedge chain: CH5 → MIX 1 → DANTE 1 (factory) → Rio OUTPUT 1 → WEDGE 1
await plugUi('W1', 'RIO1')
await listenBtn('W1').click()
check('5.2 WEDGE 1 on Rio OUT 1: Rio OUTPUT PATCH empty → silent', await silent())
check('5.2 WEDGE 1 SIGNAL lamp off', !(await lampLit('W1')))
await edit(`c.dante.outputPatch[1][0] = 1`)
check('5.2 Rio OUT 1 ← DANTE 1 but MIX 1 has no sends → silent', await silent())
await edit(`c.channels.CH5.sends[0].level = ${UNITY}; c.channels.MIX1.fader = ${UNITY}`)
await pg.waitForTimeout(400)
const w = await measure('m.rioOutMeters.getState().levels[0] ?? -Infinity')
check('5.2 chain complete → WEDGE 1 plays, centred (L = R)', w.l > -60 && Math.abs(w.l - w.r) < 0.5, JSON.stringify(w))
check('5.2 wedge level = Rio jack − 3 dB (centre)', Math.abs(w.l - (w.e + TRIM_DB - 3.01)) < 2, JSON.stringify(w))
check('5.2 WEDGE 1 SIGNAL lamp lit', await lampLit('W1'))
await edit(`c.channels.MIX1.on = false`)
check('5.2 MIX 1 [ON] off → wedge silent', await silent())
await edit(`c.channels.MIX1.on = true; c.patch.output.DANTE1 = null`)
check('5.2 DANTE 1 NO ASSIGN → wedge silent', await silent())
await edit(`c.patch.output.DANTE1 = 'MIX1'`)
check('5.2 DANTE 1 ← MIX 1 again → wedge back', (await measure()).l > -60)
await jack('RIO1').click()
check('5.2 pressing the jack pulls the cable out → silent', (await sg('g.stage.cables.W1')) === null && (await silent()))
await plugUi('W1', 'RIO1')
await listenBtn('W1').click()
check('5.2 WEDGE 1 listen off → silent', await silent())
await listenBtn('W1').click()

// one cable per jack; moving a cable; Escape
await plugUi('W2', 'RIO1')
check('5.2 a second cable into RIO 1 pulls WEDGE 1 out', (await sg('g.stage.cables.W1')) === null && (await sg('g.stage.cables.W2')) === 'RIO1')
check('5.2 …so WEDGE 1 is silent (listen on, no cable)', await silent())
await plugUi('W2', 'RIO2')
check('5.2 plugging WEDGE 2 elsewhere moves its cable', (await sg('g.stage.cables.W2')) === 'RIO2' && (await pg.locator('.cable').count()) === 3)
await input('W3').click()
check('5.2 picked input is highlighted', (await input('W3').getAttribute('class')).includes('picked'))
await pg.keyboard.press('Escape')
check('5.2 Escape puts it down', (await sg('g.picked')) === null)
await input('W3').click()
await pg.locator('.stage-floor').click({ position: { x: 20, y: 20 } })
check('5.2 clicking the floor puts it down', (await sg('g.picked')) === null)
await jack('RIO5').click()
check('5.2 pressing an empty jack with nothing picked does nothing', (await pg.locator('.cable').count()) === 3)

// IEM: stereo, L input to the left only
await listenBtn('W1').click()
await plugUi('IEM1L', 'OMNIOUT7')
check('5.2 IEM 1 L into OMNI OUT 7 pulls PA L out', (await sg('g.stage.cables.PAL')) === null)
await listenBtn('IEM1').click()
const iem = await measure()
check('5.2 IEM 1 with only its L input plugged → left only', iem.l > -40 && iem.r === -Infinity, JSON.stringify(iem))
await plugUi('IEM1R', 'OMNIOUT8')
check('5.2 IEM 1 L + R → both sides', (await measure()).r > -40)

// TONMEISTER IEM at FOH (decision 46): stereo, fed whatever mix the engineer wants
await listenBtn('IEM1').click()
const foh = await pg.locator('.foh').boundingBox()
const tm = await pg.locator('[data-speaker="TM"]').boundingBox()
check('TONMEISTER IEM card inside the FOH area, named', tm.x >= foh.x && tm.x + tm.width <= foh.x + foh.width && tm.y >= foh.y && tm.y + tm.height <= foh.y + foh.height && /TONMEISTER IEM/.test(await pg.locator('[data-speaker="TM"]').textContent()), JSON.stringify({ foh, tm }))
check('TONMEISTER IEM listen switch off as the site opens', (await sg('g.stage.listen.TM')) === false)
await edit(`c.patch.output.OMNIOUT3 = 'STL'; c.patch.output.OMNIOUT4 = 'STR'`)
await plugUi('TML', 'OMNIOUT3')
await plugUi('TMR', 'OMNIOUT4')
check('TONMEISTER IEM L/R plugged into OMNI OUT 3/4', (await sg('g.stage.cables.TML')) === 'OMNIOUT3' && (await sg('g.stage.cables.TMR')) === 'OMNIOUT4')
check('TONMEISTER IEM listen off → silent', await silent())
await listenBtn('TM').click()
await pg.waitForTimeout(400)
const tmo = await measure()
check('TONMEISTER IEM listen on → ST L left, ST R right', tmo.l > -40 && tmo.r > -40, JSON.stringify(tmo))
await edit(`c.channels.STR.on = false`)
await pg.waitForTimeout(400)
const tmL = await measure()
check('TONMEISTER IEM: STEREO R off → left only (stereo, not summed)', tmL.l > -40 && tmL.r === -Infinity, JSON.stringify(tmL))
await edit(`c.channels.STR.on = true`)
await listenBtn('TM').click()
await jack('OMNIOUT3').click()
await jack('OMNIOUT4').click()
check('TONMEISTER IEM cables pulled out', (await sg('g.stage.cables.TML')) === null && (await sg('g.stage.cables.TMR')) === null)

// side fill: full range, its side only
await plugUi('SFR', 'OMNIOUT2')
await edit(`c.patch.output.OMNIOUT2 = 'STR'`)
await listenBtn('SFR').click()
await pg.waitForTimeout(400)
const sf = await measure()
check('5.2 SIDE FILL R → right only', sf.r > -40 && sf.l === -Infinity, JSON.stringify(sf))
await listenBtn('SFR').click()

// sub: lows only (a powered sub's own low-pass, engine.ts)
/** Highest level (dB) of the left speaker below 150 Hz and above 1 kHz over a few frames. */
const bands = () => pg.evaluate(async () => {
  const a = window.__l, f = new Float32Array(a.frequencyBinCount), hz = a.context.sampleRate / a.fftSize
  let lo = -Infinity, hi = -Infinity
  for (let k = 0; k < 25; k++) {
    a.getFloatFrequencyData(f)
    f.forEach((v, i) => { const x = i * hz; if (x > 30 && x < 150) lo = Math.max(lo, v); else if (x > 1000) hi = Math.max(hi, v) })
    await new Promise((r) => setTimeout(r, 40))
  }
  return { lo, hi }
})
await plugUi('SUBL', 'OMNIOUT6')
await edit(`c.patch.output.OMNIOUT6 = 'STL'`)
await pg.waitForTimeout(600)
const sub = await bands()
check('5.2 SUB L plays the lows only (highs > 40 dB under the lows)', sub.lo > -120 && sub.hi < sub.lo - 40, JSON.stringify(sub))
await listenBtn('SUBL').click()
await pg.waitForTimeout(800)
// the filter's tail decays far below hearing, not always to an exact zero
const subOff = await measure('-Infinity', 1000)
check('5.2 SUB L listen off → silent (below −100 dB)', subOff.l < -100 && subOff.r < -100, JSON.stringify(subOff))
await listenBtn('IEM1').click() // IEM 1 back on for the checks below

// scene recall leaves the stage alone
const cablesBefore = await sg('JSON.stringify(g.stage)')
await run(`m.useStore.getState().recallScene(0)`)
await pg.waitForTimeout(300)
check('5.2 Scene 000 recall: cables and switches stay', (await sg('JSON.stringify(g.stage)')) === cablesBefore)
await run(`m.useStore.getState().loadConsole(m.useStore.getState().console)`) // scene shown unedited
await listenBtn('W4').click()
await plugUi('W4', 'RIO9')
check('5.2 stage changes do not mark the scene edited ("E")', (await st('s.surface.scene.edited')) === false)

// PHONES LEVEL knob
await barBtn('bar-hear', 'PHONES').click()
await barBtn('bar-view', 'CONSOLE').click()
await edit(`c.channels.STL.fader = ${UNITY}; c.channels.STR.fader = ${UNITY}; for (let n = 1; n <= 26; n++) c.channels['CH' + n].fader = ${UNITY}`)
await pg.waitForTimeout(400)
const ph1 = await measure()
const knob = pg.locator('.bar-phones .encoder')
for (let k = 0; k < 25; k++) await knob.dispatchEvent('wheel', { deltaY: 100 })
check('5.2 PHONES LEVEL turned to 5.0', (await sg('g.stage.phonesLevel')) === 5 && (await pg.locator('.bar-phones .encoder-label').textContent()) === '5.0')
await pg.waitForTimeout(400)
const ph2 = await measure()
check('5.2 PHONES LEVEL 5 → about −12 dB', Math.abs(ph2.l - ph1.l + 12) < 3, `${ph1.l.toFixed(1)} → ${ph2.l.toFixed(1)}`)
for (let k = 0; k < 30; k++) await knob.dispatchEvent('wheel', { deltaY: 100 })
check('5.2 PHONES LEVEL 0 → silent', (await sg('g.stage.phonesLevel')) === 0 && (await silent()))
await barBtn('bar-hear', 'STAGE').click()
await pg.waitForTimeout(400)
// after Scene 000 the Rio gains are back at −6 dB: compare with the jack, not a fixed level
const st0 = await measure('m.omniOutMeters.getState().levels[6] ?? -Infinity')
check('5.2 PHONES LEVEL does not act on STAGE (IEM 1 L at the OMNI OUT 7 level)', st0.l > -Infinity && Math.abs(st0.l - (st0.e + TRIM_DB)) < 2, JSON.stringify(st0))

// SAVE/LOAD keeps the stage
await fa('SETUP').click()
await ts.locator('.setup-btn', { hasText: 'SAVE/LOAD' }).first().click()
const [dl] = await Promise.all([pg.waitForEvent('download'), ts.locator('.svl-btn', { hasText: 'SAVE' }).click()])
const path = `${dir}/${dl.suggestedFilename()}`
await dl.saveAs(path)
const saved = JSON.parse(readFileSync(path, 'utf8'))
check('5.2 the file holds the stage', saved.stage?.cables?.IEM1L === 'OMNIOUT7' && saved.stage.hear === 'STAGE' && saved.stage.listen.IEM1 === true)
await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForSelector('.touch-screen'); await pg.waitForTimeout(600)
check('5.2 reload → empty stage', (await sg('Object.values(g.stage.cables).every((j) => j === null)')))
await fa('SETUP').click()
await ts.locator('.setup-btn', { hasText: 'SAVE/LOAD' }).first().click()
const fc = pg.waitForEvent('filechooser')
await ts.locator('.svl-btn', { hasText: 'LOAD' }).click()
await (await fc).setFiles(path)
await pg.waitForTimeout(500)
check('5.2 LOAD brings the cables, switches and PHONES/STAGE back', (await sg('JSON.stringify(g.stage)')) === JSON.stringify(saved.stage))
await barBtn('bar-view', 'STAGE').click()
check('5.2 loaded cables drawn', (await pg.locator('.cable').count()) === Object.values(saved.stage.cables).filter(Boolean).length)

await t.finish()
