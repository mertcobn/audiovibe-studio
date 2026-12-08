// Small UI gaps closed in the 12th session: SEND LEVEL knob in SENDS ON FADER mode (OM p30 NOTE,
// RM p39 NOTE), ST IN PAN mode L/R individually (RM p33), effect type icons (RM p140), the maker logo
// and model name under the meters, the ABOUT page of the site box.
import { start } from './lib.mjs'
const t = await start()
const { pg, ts, st, run, check } = t

// SENDS ON FADER: a SEND LEVEL knob press selects that bus and shows its MIX SEND window
await pg.locator('.fa-btn', { hasText: 'SENDS' }).first().click()
check('SENDS ON FADER on', await st('s.surface.sof.active'))
await pg.locator('.sel-send-cell').nth(2).locator('.encoder').click()
check('SEND LEVEL knob 3 pressed → MIX3 is the SOF bus', (await st('s.surface.sof.dest')) === 2)
check('… and the MIX SEND [to MIX 3] window is shown', (await st('s.surface.popup?.kind')) === 'SEND' && (await st('s.surface.popup.dest')) === 2)
await ts.locator('.snd-arrow').nth(1).click()
check('▶ in the window → MIX4 becomes the SOF bus', (await st('s.surface.sof.dest')) === 3 && (await st('s.surface.popup.dest')) === 3)
check('cue not turned on by the window', !(await st('s.console.channels.MIX4.cue')))
await run('s.closePopup()')
await pg.locator('.fa-btn', { hasText: 'SENDS' }).first().click().catch(() => {})
await run('s.editSurface((x) => void (x.sof.active = false))')
await pg.locator('.sel-send-cell').nth(2).locator('.encoder').click()
check('normal mode: the knob press opens SELECTED CHANNEL VIEW, no SEND window', (await st('s.surface.screen')) === 'SELECTED_CHANNEL_VIEW' && (await st('s.surface.popup?.kind ?? null')) !== 'SEND')

// ST IN in PAN mode: the selected side pans on its own; BALANCE: both
const panKnob = pg.locator('.sel-ch .sel-box', { hasText: 'PAN' }).locator('.encoder').first()
await run("s.editConsole((c) => void ((c.channels.STIN1L.panMode = 'pan'), (c.channels.STIN1R.panMode = 'pan')))")
await run("s.editSurface((x) => void (x.selected = 'STIN1R'))")
const l0 = await st('s.console.channels.STIN1L.pan'), r0 = await st('s.console.channels.STIN1R.pan')
for (let i = 0; i < 3; i++) await panKnob.dispatchEvent('wheel', { deltaY: 100 })
check('PAN mode, ST IN 1R selected: only R pans', (await st('s.console.channels.STIN1R.pan')) !== r0 && (await st('s.console.channels.STIN1L.pan')) === l0, JSON.stringify([l0, r0, await st('s.console.channels.STIN1L.pan'), await st('s.console.channels.STIN1R.pan')]))
await run("s.editConsole((c) => void ((c.channels.STIN1L.panMode = 'balance'), (c.channels.STIN1R.panMode = 'balance')))")
const l1 = await st('s.console.channels.STIN1L.pan'), r1 = await st('s.console.channels.STIN1R.pan')
for (let i = 0; i < 3; i++) await panKnob.dispatchEvent('wheel', { deltaY: -100 })
check('BALANCE mode: the knob turns L and R together', (await st('s.console.channels.STIN1L.pan')) !== l1 && (await st('s.console.channels.STIN1R.pan')) !== r1)

// effect icons
await run("s.functionButton('RACK')")
await ts.locator('button', { hasText: /^EFFECT$/ }).first().click()
const icons = await ts.locator('svg.vr-fx-icon').evaluateAll((es) => es.map((e) => e.getAttribute('aria-label')))
check('VIRTUAL RACK EFFECT: an icon per rack, by type', icons.length === 8 && icons[0] === 'REV-X HALL', JSON.stringify(icons))
await run("s.openPopup({ kind: 'EFFECT_EDIT', n: 1, typeWin: true, lib: null, confirm: false })")
const all = await ts.locator('.fxt-cell svg').count()
const drawn = await ts.locator('.fxt-cell svg').evaluateAll((es) => es.filter((e) => e.children.length > 2).length)
check('EFFECT TYPE: 54 icons, each with a drawing', all === 54 && drawn === 54, `${all} ${drawn}`)

// maker logo and ABOUT
await run('s.closePopup()')
check('YAMAHA logo and DIGITAL MIXING CONSOLE under the meters', (await pg.locator('.top-right .maker-word').textContent()) === 'YAMAHA' && (await pg.locator('.top-right .model-name-text').textContent()) === 'DIGITAL MIXING CONSOLE')
await pg.locator('.bar-about-btn').first().click()
const about = pg.locator('.about')
check('ABOUT opens the page', (await about.count()) === 1 && (await about.locator('h1').textContent()) === 'ABOUT THIS SITE')
const heads = await about.locator('h2').allTextContents()
check('ABOUT has its sections', ['What it is for', 'Left out on purpose', 'The sound', 'Playing a console with a mouse', 'Not on a real CL5', 'Good to know'].every((h) => heads.includes(h)), JSON.stringify(heads))
await about.locator('.about-close').click()
check('✕ closes it', (await pg.locator('.about').count()) === 0)
await pg.locator('.bar-about-btn').first().click()
await pg.mouse.click(10, 10)
check('a click outside closes it', (await pg.locator('.about').count()) === 0)
await t.finish()
