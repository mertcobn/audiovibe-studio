// Break session (7 Oct 2026): damaged and old save files (SAVE/LOAD, RM p211-216; CLAUDE.md rule 6).
// OLD_FILES=<dir> adds files saved by earlier site versions (one per main merge) to load and recall.
import { start } from './lib.mjs'
import { writeFileSync, readdirSync } from 'node:fs'
const OLD = process.env.OLD_FILES
const dir = process.argv[2] ?? '/tmp'
const t = await start()
const { pg, ts, st, run, check, fa } = t
const openSl = async () => { if ((await st('s.surface.popup?.kind')) === 'SAVE_LOAD') return; if ((await st('s.surface.screen')) !== 'SETUP') await fa('SETUP').click(); await ts.locator('.setup-btn', { hasText: 'SAVE/LOAD' }).first().click() }
const load = async (path) => {
  await openSl()
  const fc = pg.waitForEvent('filechooser')
  await ts.locator('.svl-btn', { hasText: 'LOAD' }).click()
  await (await fc).setFiles(path)
  await pg.waitForTimeout(400)
}
const alive = async () => (await pg.locator('.touch-screen').count()) === 1
const msg = async () => ((await ts.locator('.svl-msg').count()) ? await ts.locator('.svl-msg').first().textContent() : '(no message)')

// 1. corrupt files: each must leave the console running and unchanged
const H = '{"app":"cl5-demo-learning","version":1,'
const bad = {
  empty: '',
  garbage: '\u0000\u0001PK\u0003\u0004 binary',
  truncated: H + '"console":{"channels":{"CH1":{"name":"x"',
  jsonNull: 'null',
  jsonArray: '[1,2,3]',
  newerVersion: '{"app":"cl5-demo-learning","version":99,"console":{}}',
  consoleNumber: H + '"console":5}',
  channelsNull: H + '"console":{"channels":null}}',
  ch1Null: H + '"console":{"channels":{"CH1":null}}}',
  faderString: H + '"console":{"channels":{"CH1":{"fader":"loud"}}}}',
  scenesNotArray: H + '"console":{"scenes":{"scenes":[]}}}',
  patchString: H + '"console":{"patch":"none"}}',
  dcasShort: H + '"console":{"dcas":[]}}',
  knobBroken: H + '"console":{},"frontPanel":{"monitorLevel":"loud"}}',
}
const name0 = await st('s.console.channels.CH5.name')
for (const [k, text] of Object.entries(bad)) {
  const p = `${dir}/bad-${k}.json`
  writeFileSync(p, text)
  const errsBefore = t.errs.length
  await load(p)
  const m = (await alive()) ? await msg() : "(crashed)"
  // touch the console after the load: open OVERVIEW and SCENE LIST (renders what was loaded)
  if (await alive()) { await pg.locator('.centralogic .strip .encoder').first().click().catch(() => {}); await pg.waitForTimeout(150) }
  if (await alive()) { await pg.locator('.fa-scene').click().catch(() => {}); await pg.waitForTimeout(150) }
  const ok = (await alive()) && t.errs.length === errsBefore
  check(`corrupt file "${k}": console keeps running, no page error`, ok, t.errs.slice(errsBefore).join(' | ').slice(0, 200))
  if (!ok) { await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForSelector('.touch-screen'); await pg.waitForTimeout(600); t.errs.length = errsBefore; continue }
  const n5 = await st("s.console.channels.CH5.name"); check(`corrupt file "${k}": error message, nothing loaded`, !/^Loaded/.test(m) && n5 === name0, m + " / CH5=" + n5)
}

// 2. files saved by every earlier site version on main (PR #5 … #12): load, recall the scene stored in them
if (OLD) for (const f of readdirSync(OLD).sort()) {
  await load(`${OLD}/${f}`)
  const m = await msg()
  check(`old file ${f}: Loaded`, /^Loaded/.test(m), m)
  await run('m.useStore.getState().recallScene(1)')
  check(`old file ${f}: scene 1 recalls (CH5 fader 500)`, (await st('s.console.channels.CH5.fader')) === 500 && (await st('s.console.scenes.current')) === 1)
  await pg.locator('.fa-scene').click(); await pg.waitForTimeout(100)
  await pg.locator('.centralogic .strip .encoder').first().click(); await pg.waitForTimeout(100)
  await run('m.useStore.getState().recallScene(0)')
  check(`old file ${f}: Scene 000 recall`, (await st('s.console.channels.CH5.name')) === 'ch 5')
  check(`old file ${f}: no page errors`, t.errs.length === 0, t.errs.join(' | ').slice(0, 200))
}

// 3. the same file loaded twice (the second pick must load it again)
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH1.name = 'SAVED' })`)
await openSl()
const [dl] = await Promise.all([pg.waitForEvent('download'), ts.locator('.svl-btn', { hasText: 'SAVE' }).click()])
const same = `${dir}/same.json`; await dl.saveAs(same)
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH1.name = 'CHANGED1' })`)
await load(same)
check('same file: first LOAD', (await st('s.console.channels.CH1.name')) === 'SAVED')
await run(`m.useStore.getState().editConsole((c) => { c.channels.CH1.name = 'CHANGED2' })`)
await load(same)
check('same file: LOAD it again restores it', (await st('s.console.channels.CH1.name')) === 'SAVED', await st('s.console.channels.CH1.name'))
await t.finish()
