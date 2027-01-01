// INSERT PORT SELECT with the DANTE ports, and DANTE SETUP: LATENCY, BIT, SECONDARY PORT (screens and no errors).
import { start } from './lib.mjs'
const dir = process.argv[2] ?? '/tmp'
const t = await start()
const { ts, st, run, check } = t
await run(`m.useStore.getState().openPopup({ kind: 'INSERT_DO', tab: '1ch' })`)
await run(`m.useStore.getState().editSurface((s) => void (s.portSelect = { target: { kind: 'insIn', ch: 'CH1', n: 1 }, category: -1 }))`)
check('category DANTE33-64', await t.pickCat('DANTE33-64'))
await ts.screenshot({ path: `${dir}/insert-dante.png` })
const over = await ts.evaluate((el) => [...el.querySelectorAll('button')].filter((b) => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom + 1).map((b) => b.textContent))
check('PORT SELECT: no button runs over', over.length === 0, over.join(', '))
await ts.getByRole('button', { name: /DANTE\s*40/ }).first().click()
check('INSERT 1 IN takes DANTE40', (await st('s.console.channels.CH1.insertIn[0]')) === 'DANTE40')
await run(`m.useStore.getState().editSurface((s) => void (s.portSelect = null))`)
await ts.screenshot({ path: `${dir}/insert-ha.png` })
await ts.screenshot({ path: `${dir}/insert-ha.png` })
await run(`m.useStore.getState().openPopup({ kind: 'DANTE_SETUP', tab: 'SETUP', pending: null, confirm: false, select: null, haSelect: null })`)
await ts.getByText('REDUNDANT', { exact: true }).click()
await ts.getByText('APPLY', { exact: true }).click()
await ts.getByText('OK', { exact: true }).click()
check('SECONDARY PORT: REDUNDANT after APPLY', (await st('s.console.system.danteSetup.secondary')) === 'REDUNDANT')
await ts.screenshot({ path: `${dir}/dante-setup.png` })

await t.finish()
