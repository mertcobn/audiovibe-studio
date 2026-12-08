// USER DEFINED keys PAGE CHANGE PREVIOUS PAGE / NEXT PAGE (RM p201): the tabs of the shown window,
// or of the screen when no window is open (a page is a tab, OM p19). Stops at the ends.
import { start } from './lib.mjs'
const t = await start()
const { pg, ts, st, run, check, press } = t
const screen = async (n) => { await run(`s.editSurface((x) => void (x.screen = '${n}'))`); await pg.waitForTimeout(200) }
const uk = (i) => pg.locator('.user-keys .uk .key').nth(i)
const assign = (i, fn, p1, p2 = '') => run(`s.editUsers((u) => void (u.admin.keys[0][${i}] = { fn: '${fn}', p1: '${p1}', p2: '${p2}' }))`)
const next = () => press(uk(0))
const prev = () => press(uk(1))
await assign(0, 'PAGE CHANGE', 'NEXT PAGE')
await assign(1, 'PAGE CHANGE', 'PREVIOUS PAGE')
const lit = async (sel) => ((await ts.locator(sel).count()) ? (await ts.locator(sel).first().textContent()).replace(/\s+/g, ' ').trim() : '')

// METER screen: INPUT / OUTPUT / RTA tabs
await screen('METER')
const meterTab = () => lit('.mt-tab.on')
const m0 = await meterTab()
await next()
const m1 = await meterTab()
await next()
const m2 = await meterTab()
await next()
const m3 = await meterTab()
check('METER: NEXT PAGE → next tab', m0 !== m1 && m1 !== m2, `${m0} → ${m1} → ${m2}`)
check('METER: NEXT PAGE stops at the last tab', m3 === m2, m3)
await prev()
check('METER: PREVIOUS PAGE → previous tab', (await meterTab()) === m1, await meterTab())

// VIRTUAL RACK screen: the tab is in the store
await screen('RACK')
const r0 = await st('s.surface.rackTab')
await next()
const r1 = await st('s.surface.rackTab')
check('RACK: NEXT PAGE turns the rack tab', r0 !== r1, `${r0} → ${r1}`)
await prev()
check('RACK: PREVIOUS PAGE turns it back', (await st('s.surface.rackTab')) === r0)

// A window open: its pages turn, not the screen's
await run("s.openPopup({ kind: 'EFFECT_EDIT', n: 1, typeWin: false, lib: null, confirm: false })")
await pg.waitForTimeout(200)
await next()
check('EFFECT EDIT open: NEXT PAGE → rack 2', (await st('s.surface.popup?.n')) === 2, String(await st('s.surface.popup?.n')))
check('… the screen behind keeps its tab', (await st('s.surface.rackTab')) === r0)
await prev()
await prev()
check('EFFECT EDIT: PREVIOUS PAGE stops at rack 1', (await st('s.surface.popup?.n')) === 1)
await run('s.closePopup()')

// SCENE LIST screen tabs (ScreenButton tabs)
await screen('SCENE')
const s0 = await st('s.surface.scene.tab')
await next()
check('SCENE LIST: NEXT PAGE turns the tab', (await st('s.surface.scene.tab')) !== s0, `${s0} → ${await st('s.surface.scene.tab')}`)

// OUTPUT PORT window: the DANTE pages; NEXT at the last DANTE tab does not jump to SLOT
await run("s.openPopup({ kind: 'OUTPUT_PORT', page: 0 })")
await pg.waitForTimeout(200)
await next()
check('OUTPUT PORT: NEXT PAGE → page 2', (await st('s.surface.popup?.page')) === 1)
for (let i = 0; i < 10; i++) await next()
const last = await st('s.surface.popup?.page')
check('OUTPUT PORT: stops at the last tab shown', last === (await ts.locator('.op-tab:not(.more)').count()) - 1, String(last))
await run('s.closePopup()')

// A window without pages: nothing happens
await screen('METER')
const mBefore = await meterTab()
await run("s.openPopup({ kind: 'STUB', title: 'TEST' })")
await next()
check('a window without tabs: nothing turns', (await meterTab()) === mBefore && (await st('s.surface.popup?.kind')) === 'STUB')
await run('s.closePopup()')
await t.finish()
