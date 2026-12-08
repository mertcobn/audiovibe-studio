// PAN LINK in BUS SETUP (RM p223): the send pan of a STEREO pair follows the channel's TO STEREO pan.
// Mert, 8 Oct 2026: after PAN LINK on MIX 1/2 the send pan knobs were not linked.
import { start } from './lib.mjs'
const t = await start()
const { pg, ts, st, run, check } = t
const panelSendPan = pg.locator('.sel-send-grid .sel-send-cell').nth(0).locator('.encoder') // MIX 1/2 pan knob (left of the pair)
const panelPan = pg.locator('.sel-box').filter({ hasText: 'PAN' }).first().locator('.encoder').first()
const wheel = async (loc, n) => { for (let i = 0; i < Math.abs(n); i++) await loc.dispatchEvent('wheel', { deltaY: n > 0 ? -100 : 100 }) }
await run(`m.useStore.getState().editSurface((s) => void (s.selected = 'CH5'))`)
// BUS SETUP from the UI: MIX 1/2 STEREO, PAN LINK on
await run(`m.useStore.getState().openPopup({ kind: 'BUS_SETUP', tab: 0 })`)
await pg.waitForTimeout(150)
const bsKind = await st('s.surface.popup?.kind')
await run(`m.useStore.getState().editConsole((c) => { c.buses.mix[0].stereo = true })`)
await pg.waitForTimeout(150)
const linkBtn = ts.locator('.sb', { hasText: 'PAN LINK' }).first()
check('BUS SETUP open, PAN LINK button for MIX 1/2 STEREO VARI', bsKind === 'BUS_SETUP' && (await linkBtn.count()) === 1, bsKind)
await linkBtn.click()
check('PAN LINK on', await st('s.console.buses.mix[0].panLink'))
await ts.locator('.win-close').first().click()
await run(`m.useStore.getState().showMix('SELECTED_CHANNEL_VIEW')`)
// turning the channel's PAN moves the shown send pan
const pan0 = await st('s.console.channels.CH5.pan')
await wheel(panelPan, -10)
const pan1 = await st('s.console.channels.CH5.pan')
check('channel PAN turned', pan1 !== pan0, `${pan0} → ${pan1}`)
// the MIX 1/2 send pan knob on the panel turns the channel's pan (one parameter)
await wheel(panelSendPan, 5)
const pan2 = await st('s.console.channels.CH5.pan')
check('MIX 1/2 send pan knob turns the channel PAN under PAN LINK', pan2 === pan1 + 5, `${pan1} → ${pan2}`)
const scvPan = await pg.evaluate(async () => { const m = await import(storeUrl()); const b = await import('/src/model/buses.ts'); return b.sendPan(m.useStore.getState().console, 'CH5', 0) })
check('shown send pan = channel PAN', scvPan === pan2, `${scvPan} vs ${pan2}`)
// PAN LINK off: independent again
await run(`m.useStore.getState().editConsole((c) => void (c.buses.mix[0].panLink = false))`)
const sp0 = await st('s.console.channels.CH5.sends[0].pan')
await wheel(panelSendPan, 3)
check('PAN LINK off: the send pan knob turns its own pan, channel PAN stays', (await st('s.console.channels.CH5.sends[0].pan')) === sp0 + 3 && (await st('s.console.channels.CH5.pan')) === pan2)
await t.finish()
