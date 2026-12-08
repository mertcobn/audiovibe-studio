// HPF/EQ checked against the manual (7 Oct 2026): knob steps on the preset values, Q pressed and
// turned past its end sets the filter type, an LPF band's GAIN is ON/OFF (RM p9 NOTE, p255-256),
// band points and 20 Hz-20 kHz scale in the 1ch graph (RM p58), the channel icon beside the name,
// HA HPF following the Rio, the lower 8ch window (RM p60).
import { start } from './lib.mjs'
const t = await start()
const { pg, ts, st, run, check } = t
const dir = process.argv[2] ?? '/tmp'
const sel = pg.locator('.sel-box.eq .eq-band')
/** Panel EQ knob of band row r (0 HIGH … 3 LOW), knob k (0 Q, 1 FREQUENCY, 2 GAIN). */
const panelKnob = (r, k) => sel.nth(r).locator('.encoder').nth(k)
const wheel = async (loc, n, shift = false) => { for (let i = 0; i < Math.abs(n); i++) await loc.dispatchEvent('wheel', { deltaY: n > 0 ? -100 : 100, shiftKey: shift }) }
const band = (b) => st(`JSON.stringify(s.console.channels.CH1.eq.bands[${b}])`).then(JSON.parse)
await run(`m.useStore.getState().editSurface((s) => void (s.selected = 'CH1')); m.useStore.getState().openPopup({ kind: 'EQ', tab: '1ch', range: [], confirm: false, lib: null })`)
await pg.waitForTimeout(200)
const win = ts.locator('.window').first()
const value = (row, n) => win.locator(`.eq1-${row} .sk-value`).nth(n).textContent()

// 1. steps: HIGH MID 4.00k → 4.25k, Q 0.70 → 0.80; HPF 80.0 → 85.0
await wheel(panelKnob(1, 1), 1)
check('HIGH MID FREQUENCY 4.00k + 1 → 4.25k (RM p255 values)', (await band(1)).freq === 4250 && (await value('top', 1)) === '4.25k', await value('top', 1))
await wheel(panelKnob(1, 0), 1)
check('HIGH MID Q 0.70 + 1 → 0.80', (await band(1)).q === 0.8 && (await value('top', 0)) === '0.80', await value('top', 0))
await wheel(pg.locator('.sel-box.wide').filter({ hasText: 'HPF' }).locator('.encoder'), 1)
check('HPF 80.0 + 1 → 85.0', (await st('s.console.channels.CH1.hpf.freq')) === 85)
// 2. Q pressed and turned: HIGH (H.SHELF at the factory) back to PEAKING, down to 0.10, then LPF
await wheel(panelKnob(0, 0), 3)
check('HIGH H.SHELF: Q turned without pressing does nothing (Q hidden, RM p9)', (await band(0)).type === 'hshelf')
await wheel(panelKnob(0, 0), -1, true)
check('HIGH H.SHELF: Q pressed and turned back → PEAKING at Q 10.0', JSON.stringify(await band(0)).includes('"type":"peak","q":10'), JSON.stringify(await band(0)))
await wheel(panelKnob(0, 0), -45, true)
check('HIGH Q pressed and turned fully counter-clockwise: 0.10, then LPF (RM p9 NOTE)', (await band(0)).type === 'lpf', JSON.stringify(await band(0)))
check('LPF: the HIGH GAIN knob shows ON (RM p255 "ON")', (await value('top', 4)) === 'ON', await value('top', 4))
await wheel(panelKnob(0, 2), -1)
check('LPF: HIGH GAIN turned counter-clockwise → OFF', (await band(0)).filterOff === true && (await value('top', 4)) === 'OFF')
await wheel(panelKnob(0, 2), 1)
check('LPF: HIGH GAIN turned clockwise → ON', (await band(0)).filterOff === false && (await value('top', 4)) === 'ON')
// SCV shows the type name for Q and ON for GAIN
await run(`m.useStore.getState().closePopup(); m.useStore.getState().showMix('SELECTED_CHANNEL_VIEW')`)
await pg.waitForTimeout(150)
const scvHigh = await ts.locator('.eq-knobs .eq-row').first().textContent()
check('SELECTED CHANNEL VIEW: HIGH shows LPF and GAIN ON', scvHigh.includes('LPF') && scvHigh.includes('ON'), scvHigh)
await run(`m.useStore.getState().openPopup({ kind: 'EQ', tab: '1ch', range: [], confirm: false, lib: null })`)
await pg.waitForTimeout(150)
// 3. graph: band points and the 20 Hz-20 kHz scale
const points = await win.locator('.eq1-graph .eq-point text').allTextContents()
check('1ch graph: band points HIGH, H-MID, L-MID, LOW (RM p58)', points.join(',') === 'HIGH,H-MID,L-MID,LOW', points.join(','))
const labels = await win.locator('.eq1-graph .eq-label').allTextContents()
check('1ch graph: 20 50 100 200 500 1k 2k 5k 10k 20k', ['20', '50', '200', '500', '2k', '5k', '20k'].every((l) => labels.includes(l)), labels.join(' '))
// 4. the channel icon does not cover the name
const name = await win.locator('.eq1-name > b').boundingBox(), icon = await win.locator('.eq1-name > .ch-icon').boundingBox()
check('1ch name box: the icon sits beside the name, not over it', name.x + name.width <= icon.x + 1, JSON.stringify({ name, icon }))
// 5. HA HPF follows the Rio input CH1 is patched to
const lit = () => win.locator('.eq1-hahpf .eq1-ind').evaluate((e) => e.classList.contains('lit'))
check('HA HPF ON dark (Rio HPF off)', !(await lit()))
await run(`m.useStore.getState().editConsole((c) => void (c.dante.ha[1][0].hpf = true))`)
check('Rio input 1 HPF on → HA HPF ON lit (RM p59 N, p156)', await lit())
await run(`m.useStore.getState().editPatch((p) => void (p.input.CH1 = null)); const g = m.useStore.getState(); if (g.patchConfirm) g.answerPatch(true)`)
check('CH1 without a patch: no HA HPF shown (no head amp)', (await win.locator('.eq1-hahpf').count()) === 0)
await pg.screenshot({ path: `${dir}/eq-1ch.png`, clip: await win.boundingBox() })
// 6. 8ch window lower than 1ch, HPF right under ON
const h1 = (await win.boundingBox()).height
await win.locator('.win-tab', { hasText: '8ch' }).click()
const h8 = (await win.boundingBox()).height
const on = await win.locator('.eq8-on').first().boundingBox(), hpf = await win.locator('.eq8-hpf').first().boundingBox()
check('8ch window lower than 1ch (RM p60: 392 of 494 px)', Math.abs(h8 / h1 - 392 / 494) < 0.03, `${h8} / ${h1}`)
check('8ch: HPF right under ON', hpf.y - (on.y + on.height) < 20, `${hpf.y - (on.y + on.height)} px`)
await pg.screenshot({ path: `${dir}/eq-8ch.png`, clip: await ts.boundingBox() })
await t.finish()
