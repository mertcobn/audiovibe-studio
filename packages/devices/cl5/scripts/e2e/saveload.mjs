// Test checklist 6ac: SAVE/LOAD round trip (settings, scenes, libraries, USER SETUP, patch, rack, CH LINK),
// a foreign file, PREVIEW, and Guest LOAD restriction.
import { start } from './lib.mjs'
import { writeFileSync, readFileSync } from 'node:fs'
const t = await start()
const { pg, ts, st, run, check, press, blockA, mf, fa, type } = t
const dir = process.argv[2] ?? '/tmp'
const openSl = async () => { if ((await st('s.surface.screen')) !== 'SETUP') await fa('SETUP').click(); await ts.locator('.setup-btn', { hasText: 'SAVE/LOAD' }).first().click() }
const ok = () => ts.locator('.dialog-btn', { hasText: 'OK' }).click()

// state to save: a scene, a library entry, a patch, a fader, a rack, a user key assignment, a link, stereo bus
await pg.locator('.fa-scene').click(); await mf(3, 1)
await ts.locator('.scl-big', { hasText: 'STORE' }).click(); await ts.locator('.kb-key', { hasText: /^CLEAR$/ }).click(); await type('saved')
await ts.locator('.scs-btn', { hasText: 'STORE' }).click(); await ok()
await run(`const st = m.useStore.getState()
st.editConsole((c) => { c.channels.CH5.fader = 700; c.channels.CH5.name = 'Snr X'; c.patch.input.CH30 = 'DANTE3'; c.buses.mix[0].stereo = true; c.racks.fx[0].effect = 'CHORUS' })
st.editLibraries((l) => void (l.inputEq[150] = { title: 'mine', readOnly: false, data: st.console.channels.CH1.eq }))
st.editUsers((u) => void (u.admin.preference.listOrder = 'REVERSE'))`)
await pg.locator('.fa-btn', { hasText: 'CH JOB' }).click(); await ts.locator('.cj-btn', { hasText: 'CH LINK' }).click()
await ts.locator('.chl-map').first().click(); await ts.locator('.chl-ch').nth(9).click(); await ts.locator('.chl-ch').nth(10).click()
await ts.locator('.chl-act', { hasText: /^LINK$/ }).click(); await ts.locator('.chl-act', { hasText: 'CLOSE' }).click(); await ts.locator('.ga-close').click()
const before = await st('JSON.stringify({ ch5: s.console.channels.CH5, p: s.console.patch.input.CH30, sc: s.console.scenes.scenes[1].title, lib: s.console.libraries.inputEq[150]?.title, lo: s.console.users.admin.preference.listOrder, fx: s.console.racks.fx[0].effect, links: s.console.links, bus: s.console.buses.mix[0].stereo })')
await openSl()
check('6ac SAVE/LOAD window', (await st('s.surface.popup?.kind')) === 'SAVE_LOAD')
const [dl] = await Promise.all([pg.waitForEvent('download'), ts.locator('.svl-btn', { hasText: 'SAVE' }).click()])
const name = dl.suggestedFilename()
check('6ac file name CL5_<date>_<time>.json', /^CL5_\d{8}_\d{4,6}\.json$/.test(name), name)
const path = `${dir}/${name}`
await dl.saveAs(path)
check('6ac "Saved …" message', (await ts.locator('.svl-msg').textContent()).includes('Saved'))
const json = JSON.parse(readFileSync(path, 'utf8'))
check('6ac file has app + version', !!json.app && json.version >= 1, JSON.stringify(Object.keys(json)))

// reload → factory, then LOAD
await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForSelector('.touch-screen'); await pg.waitForTimeout(600)
check('6ac reload → factory', (await st('s.console.channels.CH5.name')) === 'Snare' || (await st('s.console.channels.CH5.name')) !== 'Snr X')
await openSl()
const fc = pg.waitForEvent('filechooser')
await ts.locator('.svl-btn', { hasText: 'LOAD' }).click()
await (await fc).setFiles(path)
await pg.waitForTimeout(500)
check('6ac "Loaded …"', (await ts.locator('.svl-msg').textContent()).includes('Loaded'), await ts.locator('.svl-msg').textContent())
const after = await st('JSON.stringify({ ch5: s.console.channels.CH5, p: s.console.patch.input.CH30, sc: s.console.scenes.scenes[1].title, lib: s.console.libraries.inputEq[150]?.title, lo: s.console.users.admin.preference.listOrder, fx: s.console.racks.fx[0].effect, links: s.console.links, bus: s.console.buses.mix[0].stereo })')
check('6ac settings, scenes, library, USER SETUP, patch, rack, link, bus restored', after === before, after.slice(0, 200))
check('6ac panel shows loaded name', (await blockA.nth(4).locator('.nd-name').textContent()) === 'Snr X')
// CH LINK still works after LOAD
const f10 = await st('s.console.channels.CH11.fader')
await t.dragFader(blockA, 9, 40)
check('6ac link after LOAD: CH10 moves CH11', (await st('s.console.channels.CH11.fader')) !== f10)
// .CLF (CL settings file, RM p211): SAVE also downloads one; LOAD reads it back into the console
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH7.name = 'Kick'; c.channels.CH7.pan = -20; c.channels.CH7.on = false })`)
if ((await st('s.surface.popup?.kind')) !== 'SAVE_LOAD') await openSl()
const clfDl = pg.waitForEvent('download', { predicate: (d) => d.suggestedFilename().endsWith('.CLF') })
await ts.locator('.svl-btn', { hasText: 'SAVE' }).click()
const clf = await clfDl
const clfPath = `${dir}/${clf.suggestedFilename()}`
await clf.saveAs(clfPath)
const clfBytes = readFileSync(clfPath)
check('CLF saved: CL file head, same size as CL Editor file', clfBytes[9] === 0x70 && clfBytes.length === 117508, `${clf.suggestedFilename()} ${clfBytes.length}`)
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH7.name = 'x'; c.channels.CH7.pan = 0; c.channels.CH7.on = true })`)
const fcClf = pg.waitForEvent('filechooser')
await ts.locator('.svl-btn', { hasText: 'LOAD' }).click()
await (await fcClf).setFiles(clfPath)
await pg.waitForTimeout(500)
check('CLF loaded back: CH7 name, pan, ON', (await st('JSON.stringify([s.console.channels.CH7.name, s.console.channels.CH7.pan, s.console.channels.CH7.on])')) === '["Kick",-20,false]', await st('JSON.stringify([s.console.channels.CH7.name, s.console.channels.CH7.pan, s.console.channels.CH7.on])'))
// foreign file
const bad = `${dir}/not-cl5.json`; writeFileSync(bad, JSON.stringify({ hello: 1 }))
const fc2 = pg.waitForEvent('filechooser')
await ts.locator('.svl-btn', { hasText: 'LOAD' }).click()
await (await fc2).setFiles(bad); await pg.waitForTimeout(300)
check('6ac foreign file → "Not a CL5 file."', (await ts.locator('.svl-msg').textContent()).includes('Not a CL5 file.'))
check('6ac foreign file changes nothing', (await st('s.console.channels.CH5.name')) === 'Snr X')
await ts.locator('.win-close').first().click()
// PREVIEW: SAVE/LOAD grayed
await press(pg.locator('.sm-right .key'))
await openSl()
check('6ac PREVIEW: SAVE and LOAD disabled', (await ts.locator('.svl-btn', { hasText: 'SAVE' }).isDisabled()) && (await ts.locator('.svl-btn', { hasText: 'LOAD' }).isDisabled()))
await ts.locator('.win-close').first().click()
await press(pg.locator('.sm-right .key'))
// Guest: LOAD restricted (USER LEVEL FILE LOAD off)
await run(`m.useStore.getState().editUsers((u) => { for (const k of Object.keys(u.guest.level.fileLoad)) u.guest.level.fileLoad[k] = false })`)
await ts.locator('.setup-username').click()
await ts.locator('.lg-user', { hasText: 'GUEST' }).click(); await ts.locator('.lg-win button', { hasText: /^LOGIN$/ }).click()
await openSl()
const fc3 = pg.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null)
await ts.locator('.svl-btn', { hasText: 'LOAD' }).click()
const ch3 = await fc3
if (ch3) { await ch3.setFiles(path); await pg.waitForTimeout(300) }
const msg = ((await ts.locator('.svl-msg').count()) ? await ts.locator('.svl-msg').textContent() : '') + (await t.notice())
check('6ac Guest without FILE LOAD: LOAD refused', /not allowed/i.test(msg), msg)
await t.finish()
