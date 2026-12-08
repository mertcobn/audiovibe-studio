// Break session (7 Oct 2026): trying to break the console from the panel and the touch screen.
// A: rapid clicks, held keys, sliding off keys, windows opened/closed fast, screen change with a window open.
// B: patch (clear all and restore, one port to many channels, insert without return).
// C: MIX bus VARI/FIXED and STEREO/MONO with sends, links and scenes.
// D: groups (72 channels linked, DCA and mute group on top of each other, Recall Safe).
// E: scenes (STORE/RECALL/UNDO chains, UNDO during a FADE, SAVE → LOAD → Scene 000 → UNDO).
import { start } from './lib.mjs'
const dir = process.argv[2] ?? '/tmp'
const t = await start()
const { pg, ts, st, run, check, press, hold, lit, blockA, fa, listen } = t
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const on = (i) => blockA.nth(i).locator('.key-on')
const sel = (i) => blockA.nth(i).locator('.key-sel')
const center = async (loc) => { const r = await loc.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2] }

// ---------- A. panel and screen stress ----------
const on0 = await st('s.console.channels.CH1.on')
for (let i = 0; i < 51; i++) await press(on(0))
check('A rapid [ON] ×51 (synthetic): CH1 ON flipped once', (await st('s.console.channels.CH1.on')) === !on0 && (await lit(on(0))) === !on0)
for (let i = 0; i < 21; i++) { const [x, y] = await center(on(1)); await pg.mouse.click(x, y) }
check('A rapid [ON] ×21 (mouse): CH2 ON flipped once', (await st('s.console.channels.CH2.on')) === false && !(await lit(on(1))))
await press(on(0)); await press(on(1))
// press [ON] of CH3, slide to [ON] of CH4 and let go there: no key on a real console is pressed by a sliding finger
const ch3 = await st('s.console.channels.CH3.on'), ch4 = await st('s.console.channels.CH4.on')
{ const [x1, y1] = await center(on(2)), [x2, y2] = await center(on(3)); await pg.mouse.move(x1, y1); await pg.mouse.down(); await pg.mouse.move(x2, y2, { steps: 6 }); await pg.mouse.up() }
check('A press [ON] CH3, slide to [ON] CH4, release: CH4 not pressed', (await st('s.console.channels.CH4.on')) === ch4, `CH3 ${ch3}→${await st('s.console.channels.CH3.on')}, CH4 ${ch4}→${await st('s.console.channels.CH4.on')}`)
await edit(`c.channels.CH3.on = ${ch3}; c.channels.CH4.on = ${ch4}`)
// same with [SEL]: pressing CH5 SEL and releasing on CH6 SEL must not select CH6
await press(sel(4))
{ const [x1, y1] = await center(sel(6)), [x2, y2] = await center(sel(7)); await pg.mouse.move(x1, y1); await pg.mouse.down(); await pg.mouse.move(x2, y2, { steps: 6 }); await pg.mouse.up() }
check('A press [SEL] CH7, slide to [SEL] CH8, release: CH8 not selected', (await st('s.surface.selected')) !== 'CH8', await st('s.surface.selected'))
await hold(on(4), 2500)
check('A [ON] held 2.5 s: toggles once', (await st('s.console.channels.CH5.on')) === false)
await press(on(4))
// INC held, mouse slides off the key before letting go: the number stops changing
await pg.locator('.fa-scene').click()
const inc = pg.locator('.sm-incdec .key').nth(0)
{ const [x, y] = await center(inc); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.waitForTimeout(900); await pg.mouse.move(x + 200, y + 200, { steps: 3 }); const n1 = await st('s.surface.scene.selectNumber'); await pg.waitForTimeout(800); await pg.mouse.up(); const n2 = await st('s.surface.scene.selectNumber')
  check('A [INC] held then slid off: repeat stops', n1 === n2 && n1 > 1, `${n1} → ${n2}`) }
await run('m.useStore.getState().sceneSelect(-300)')
// function access buttons as fast as possible
const faNames = ['I/O', 'CH JOB', 'RACK', 'MONITOR', 'SETUP', 'RECORDER']
for (let r = 0; r < 5; r++) for (const n of faNames) await fa(n).click({ delay: 0 })
check('A function access ×30 fast: last screen shown, no errors', (await st('s.surface.screen')) === 'RECORDER' && t.errs.length === 0, await st('s.surface.screen'))
// SETUP windows: open, then change screen with the window open; open/close fast
await fa('SETUP').click()
const setupBtns = await ts.locator('.setup-btn:not(.disabled)').allTextContents()
let leftOpen = []
for (let i = 0; i < setupBtns.length; i++) {
  if ((await st('s.surface.screen')) !== 'SETUP') await fa('SETUP').click()
  const b = ts.locator('.setup-btn:not(.disabled)').nth(i)
  await b.click()
  const kind = await st('s.surface.popup?.kind ?? null')
  await fa('MONITOR').click()
  const after = await st('s.surface.popup?.kind ?? null')
  if (after !== null || (await ts.locator('.window').count()) > 0) leftOpen.push(`${setupBtns[i].trim()}:${kind}→${after}`)
}
check(`A ${setupBtns.length} SETUP windows: screen change with a window open closes it`, leftOpen.length === 0, leftOpen.join(', '))
check('A SETUP windows: no page errors', t.errs.length === 0, t.errs.join(' | ').slice(0, 200))
await fa('SETUP').click()
for (let i = 0; i < 30; i++) { await ts.locator('.setup-btn', { hasText: 'SAVE/LOAD' }).first().click({ delay: 0 }); await ts.locator('.win-close').first().click({ delay: 0 }) }
check('A SAVE/LOAD window opened/closed ×30: closed at the end', (await st('s.surface.popup')) === null && (await ts.locator('.window').count()) === 0)
// SEL keys all over Block A
for (let r = 0; r < 6; r++) for (let i = 0; i < 8; i++) await press(sel((i * 3 + r) % 8))
check('A [SEL] ×48 fast: the last pressed is selected', (await st('s.surface.selected')) === 'CH3', await st('s.surface.selected'))
// fader dragged far past both ends
await t.dragFader(blockA, 0, -900)
check('A fader dragged far above the top: +10 dB step (1023)', (await st('s.console.channels.CH1.fader')) === 1023)
await t.dragFader(blockA, 0, 1600)
check('A fader dragged far below the bottom: −∞ (0)', (await st('s.console.channels.CH1.fader')) === 0)
// multifunction knob spun 300 detents each way on the GAIN of the Centralogic strip
await run('m.useStore.getState().setKnobFunction("A", "gain")')
const enc = blockA.nth(0).locator('.encoder').first()
for (let i = 0; i < 150; i++) await enc.dispatchEvent('wheel', { deltaY: -100 })
const g1 = await st('s.console.dante.ha[1][0].gain')
for (let i = 0; i < 300; i++) await enc.dispatchEvent('wheel', { deltaY: 100 })
const g2 = await st('s.console.dante.ha[1][0].gain')
check('A GAIN knob spun past both ends: stays in −6 … +66 dB', g1 === 66 && g2 === -6, `${g1} / ${g2}`)

// ---------- B. patch ----------
await run('m.useStore.getState().recallScene(0)')
await edit(`for (let i = 1; i <= 26; i++) c.channels['CH' + i].fader = 823; c.channels.STL.fader = 823; c.channels.STR.fader = 823; c.dante.ha[1].forEach((h) => (h.gain = 30))`)
const l5 = await listen(5)
check('B start: CH5 (Rio 5) heard on STEREO', l5 > 0)
await run(`m.useStore.getState().storeScene([1], 'PATCHED', '')`)
await run(`m.useStore.getState().editPatch((p) => { for (const k of Object.keys(p.input)) p.input[k] = null; for (const k of Object.keys(p.output)) p.output[k] = null })`)
let all0 = true; for (let i = 1; i <= 26; i++) all0 &&= (await listen(i)) === 0
check('B every input and output patch cleared: all 26 sources silent', all0)
check('B patch cleared: input meters empty', (await st('Object.values(s.console.patch.input).every((v) => v === null)')))
await run('m.useStore.getState().recallScene(1)')
check('B recall the stored scene: patch and sound back', (await listen(5)) === l5)
await run('m.useStore.getState().recallUndo()')
check('B UNDO: patch empty again', (await listen(5)) === 0 && (await st('s.console.patch.input.CH5')) === null)
await run('m.useStore.getState().recallScene(1)')
// one Dante port on many channels (allowed: a port feeds any number of channels, RM p40)
await run(`m.useStore.getState().editPatch((p) => { for (let i = 1; i <= 72; i++) p.input['CH' + i] = 'DANTE5' }); const g = m.useStore.getState(); if (g.patchConfirm) g.answerPatch(true)`)
const many = await listen(5)
check('B DANTE 5 on all 72 channels: Rio 5 louder (26 channels at 0 dB + 46 at −∞), others silent', many > l5 && (await listen(6)) === 0, `${many} vs ${l5}`)
await run('m.useStore.getState().recallScene(1)')
// insert on, no return patched: the channel loses its signal (RM p288 troubleshooting)
await edit(`c.channels.CH5.insertOn = true; c.channels.CH5.insertIn = [null, null]`)
check('B CH5 INSERT ON with no INSERT IN: CH5 silent', (await listen(5)) === 0)
await edit(`c.channels.CH5.insertOn = false`)
check('B INSERT OFF: CH5 back', (await listen(5)) === l5)

// ---------- C. MIX bus types ----------
await edit(`c.channels.CH5.sends[0].level = 600; c.channels.CH5.sends[1].level = 300; c.channels.CH5.sends[0].on = true; c.channels.CH5.sends[1].on = true`)
await run(`m.useStore.getState().storeScene([2], 'MONO VARI', '')`)
const buses = (code) => pg.evaluate(async (c) => { const m = await import(storeUrl()); const p = await import('/src/model/buses.ts'); return new Function('s', 'm', 'p', c)(m.useStore.getState(), m, p) }, code)
for (let i = 0; i < 10; i++) await buses(`m.useStore.getState().editConsole((c) => { p.setPairStereo(c, 0, ${i % 2 === 0}); p.setPairType(c.buses, 0, '${i % 2 === 0 ? 'FIXED' : 'VARI_PRE_FADER'}') })`)
check('C MIX 1/2 STEREO/MONO and FIXED/VARI ×10: back to MONO VARI', (await st('JSON.stringify(s.console.buses.mix[0])')) === JSON.stringify({ stereo: false, type: 'VARI_PRE_FADER', panLink: false }), await st('JSON.stringify(s.console.buses.mix[0])'))
check('C sends after the churn: MIX 2 took MIX 1 when the pair went STEREO (RM p223)', (await st('s.console.channels.CH5.sends[1].level')) === 600)
await run('m.useStore.getState().recallScene(2)')
check('C recall "MONO VARI": MIX 2 send back to its own level', (await st('s.console.channels.CH5.sends[1].level')) === 300)
check('C no page errors so far', t.errs.length === 0, t.errs.join(' | ').slice(0, 200))

// ---------- D. groups ----------
await pg.locator('.fa-btn', { hasText: 'CH JOB' }).click(); await ts.locator('.cj-btn', { hasText: 'CH LINK' }).click()
await ts.locator('.chl-map').first().click()
const nCh = await ts.locator('.chl-ch').count()
const t0 = Date.now()
for (let i = 0; i < 72; i++) await ts.locator('.chl-ch').nth(i).click({ delay: 0 })
await ts.locator('.chl-act', { hasText: /^LINK$/ }).click(); await ts.locator('.chl-act', { hasText: 'CLOSE' }).click()
await pg.locator('.ga-close').click().catch(() => {})
check(`D CH LINK: all 72 input channels in one group (${nCh} buttons, ${Date.now() - t0} ms)`, (await st('s.console.links.input.length')) === 1 && (await st('s.console.links.input[0].members.length')) === 72, await st('JSON.stringify(s.console.links.input.map((g) => g.members.length))'))
const f50 = await st('s.console.channels.CH20.fader'), f60 = await st('s.console.channels.CH60.fader')
const tf = Date.now(); await t.dragFader(blockA, 0, 60); const dt = Date.now() - tf
check(`D 72 linked: moving CH1 moves CH20 (0 dB), CH60 at −∞ stays (relative dB link) (${dt} ms)`, (await st('s.console.channels.CH20.fader')) !== f50 && (await st('s.console.channels.CH60.fader')) === f60 && dt < 3000)
await edit('c.links.input = []')
// DCA and mute group on the same channel
await run('m.useStore.getState().recallScene(1)')
await edit(`c.channels.CH5.dca = c.channels.CH5.dca.map((_, i) => i === 0); c.channels.CH5.mute = c.channels.CH5.mute.map((_, i) => i === 0); c.dcas[0].fader = 823; c.dcas[0].on = true`)
const dcaOk = await listen(5)
await edit('c.muteGroups[0].on = true'); const mg = await listen(5)
await edit('c.dcas[0].on = false'); const both = await listen(5)
await edit('c.muteGroups[0].on = false'); const dcaOff = await listen(5)
await edit('c.dcas[0].on = true; c.dcas[0].fader = 0'); const dcaInf = await listen(5)
await edit('c.dcas[0].fader = 823')
check('D CH5 in DCA 1 and MUTE 1: heard, MUTE silences, DCA OFF silences, both silence, DCA −∞ silences', dcaOk > 0 && mg === 0 && both === 0 && dcaOff === 0 && dcaInf === 0, JSON.stringify([dcaOk, mg, both, dcaOff, dcaInf]))
// Recall Safe CH5 + DCA 1: a recall keeps them
await run(`m.useStore.getState().storeScene([3], 'DCA', '')`)
await edit(`c.recallSafe.channels.CH5.safe = true; c.recallSafe.channels.CH5.all = true; c.recallSafe.dcas[0].all = true`)
const safeShape = await st('JSON.stringify([s.console.recallSafe.channels.CH5, s.console.recallSafe.dcas[0]])')
await edit('c.channels.CH5.fader = 400; c.dcas[0].fader = 500; c.channels.CH6.fader = 400')
await run('m.useStore.getState().recallScene(3)')
check('D Recall Safe CH5 + DCA 1: recall keeps CH5 and DCA 1, CH6 recalled', (await st('s.console.channels.CH5.fader')) === 400 && (await st('s.console.dcas[0].fader')) === 500 && (await st('s.console.channels.CH6.fader')) === 823, safeShape)
await edit(`c.recallSafe.channels.CH5.safe = false; c.recallSafe.dcas[0].all = false`)

// ---------- E. scenes ----------
// a chain: store 10-14 (CH1 name A-E), recall around, UNDO
for (const [i, n] of ['A', 'B', 'C', 'D', 'E'].entries()) { await edit(`c.channels.CH1.name = '${n}'`); await run(`m.useStore.getState().storeScene([${10 + i}], '${n}', '')`) }
const undoKey = pg.locator('.sm-recall .key').nth(0)
await run('m.useStore.getState().recallScene(11)'); await run('m.useStore.getState().recallScene(13)')
await press(undoKey)
check('E recall B, recall D, [UNDO] → B', (await st('s.console.channels.CH1.name')) === 'B')
await press(undoKey)
check('E second [UNDO]: nothing more (one level, OM p14)', (await st('s.console.channels.CH1.name')) === 'B' && !(await lit(undoKey)))
for (let i = 0; i < 40; i++) await run(`m.useStore.getState().recallScene(${10 + (i % 5)})`)
check('E 40 recalls in a row: last (E) shown, scene 014', (await st('s.console.channels.CH1.name')) === 'E' && (await st('s.console.scenes.current')) === 14)
// UNDO while a FADE is running
await edit('c.channels.CH1.fader = 0')
await run(`m.useStore.getState().storeScene([20], 'LOW', '')`)
await edit('c.channels.CH1.fader = 1000')
await run(`m.useStore.getState().storeScene([21], 'HIGH', '')`)
await run(`m.useStore.getState().editScenes((c) => { c.scenes.scenes[20].fade = { on: true, time: 3, targets: ['CH1'] } })`)
await run('m.useStore.getState().recallScene(21)')
await run('m.useStore.getState().recallScene(20)')
await pg.waitForTimeout(800)
const mid = await st('s.console.channels.CH1.fader')
await press(undoKey)
await pg.waitForTimeout(3000)
check('E [UNDO] during a 3 s FADE: CH1 back to the mix before the recall (1000), fade stopped', (await st('s.console.channels.CH1.fader')) === 1000, `mid-fade ${mid}, after ${await st('s.console.channels.CH1.fader')}`)
// fader moved during a fade: the motor wins (stopping needs [SEL] held, RM p96 NOTE)
await run('m.useStore.getState().recallScene(21)')
await run('m.useStore.getState().recallScene(20)')
await pg.waitForTimeout(500)
await t.dragFader(blockA, 0, -80)
await pg.waitForTimeout(3000)
check('E fader dragged during a FADE: ends on the scene value (RM p96)', (await st('s.console.channels.CH1.fader')) === 0)
// SAVE → LOAD → Scene 000 → UNDO
await edit(`c.channels.CH1.name = 'SAVED'`)
if ((await st('s.surface.screen')) !== 'SETUP') await fa('SETUP').click()
await ts.locator('.setup-btn', { hasText: 'SAVE/LOAD' }).first().click()
const [dl] = await Promise.all([pg.waitForEvent('download'), ts.locator('.svl-btn', { hasText: 'SAVE' }).click()])
const path = `${dir}/break-${dl.suggestedFilename()}`; await dl.saveAs(path)
await edit(`c.channels.CH1.name = 'CHANGED'`)
const fc = pg.waitForEvent('filechooser'); await ts.locator('.svl-btn', { hasText: 'LOAD' }).click(); await (await fc).setFiles(path); await pg.waitForTimeout(500)
check('E LOAD the file saved after all of this', (await ts.locator('.svl-msg').textContent()).startsWith('Loaded') && (await st('s.console.channels.CH1.name')) === 'SAVED', await ts.locator('.svl-msg').textContent())
await run('m.useStore.getState().recallScene(0)')
check('E then Scene 000: factory name', (await st('s.console.channels.CH1.name')) === 'ch 1')
await press(undoKey)
check('E then [UNDO]: back to the loaded mix', (await st('s.console.channels.CH1.name')) === 'SAVED')
await t.finish()
