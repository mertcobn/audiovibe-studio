// Build step 3 (patch system), output side: OUTPUT PORT → Dante output → Rio3224-D OUTPUT PATCH → Rio jack.
// The console shows no meter for the Rio outputs (RM p156-157); the jack levels are read from the audio
// engine's measurement (engine.ts rioOutMeters), where the speakers connect in build step 5.
// Needs the Opus copies (see README).
import { start } from './lib.mjs'
const t = await start({ audio: true })
const { pg, ts, run, check, pickCat, fa } = t
const eng = (expr) => pg.evaluate(async (e) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
  return new Function('m', 'return ' + e)(await import(url))
}, expr)
const maxOf = async (expr, ms = 2500) => { let m = -Infinity; for (let k = 0; k < ms / 100; k++) { m = Math.max(m, await eng(expr)); await pg.waitForTimeout(100) } return m }
/** Highest values of two engine expressions over the same time window. */
const maxPair = async (a, b, ms = 2500) => {
  const m = [-Infinity, -Infinity]
  for (let k = 0; k < ms / 100; k++) { const v = await eng(`[${a}, ${b}]`); m[0] = Math.max(m[0], v[0]); m[1] = Math.max(m[1], v[1]); await pg.waitForTimeout(100) }
  return m
}
const jackExpr = (j) => `Array.from({length:24},(_,k)=>m.rioOutMeters.getState().jacks["Y1.OUT"+(k+1)] ?? -Infinity)[${j - 1}] ?? -Infinity`
const jack = (j) => maxOf(jackExpr(j))
/** Waits until a jack meter falls to -∞ (30 dB/s, off below -120 dB), then checks it stays there. */
const stops = async (j) => {
  for (let k = 0; k < 80 && (await eng(jackExpr(j))) !== -Infinity; k++) await pg.waitForTimeout(100)
  return (await maxOf(jackExpr(j), 1500)) === -Infinity
}
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const okDialog = async () => { if (await ts.locator('.dialog-btn', { hasText: 'OK' }).count()) await ts.locator('.dialog-btn', { hasText: 'OK' }).click() }

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)

check('3 STEREO plays (meters move)', (await maxOf('m.busMeters.getState().levels[0]?.[2] ?? -Infinity')) > -40)
check('3 factory: no Rio jack patched → every jack silent', (await eng('Array.from({length:24},(_,k)=>m.rioOutMeters.getState().jacks["Y1.OUT"+(k+1)] ?? -Infinity).length')) === 24 && (await maxOf('Math.max(...Array.from({length:24},(_,k)=>m.rioOutMeters.getState().jacks["Y1.OUT"+(k+1)] ?? -Infinity))', 1500)) === -Infinity)

// Rio OUT 1 ← DANTE 33 (= ST L on OUTPUT PORT, RM p16) through the I/O DEVICE screen
await fa('I/O').click()
await ts.locator('.io-dev').first().click()
check('3 I/O DEVICE #1 [OUTPUT PATCH] open', (await ts.locator('.win-title').textContent()).includes('OUTPUT PATCH'))
for (const [k, n] of [[0, 33], [1, 34]]) {
  await ts.locator('.op-patch-grid button').nth(k).click()
  await pickCat('DANTE 33-64')
  await ts.locator('.port-btn', { hasText: new RegExp(`DANTE ?${n}(?!\\d)`) }).first().click()
  await okDialog()
  await ts.locator('.chs-close').click()
}
check('3 OUTPUT1/2 = DANTE33/34', (await run('return JSON.stringify(s.console.dante.outputPatch[1].slice(0, 2))')) === '[33,34]')
const [j1, stl] = await maxPair(jackExpr(1), 'm.busMeters.getState().levels[0]?.[2] ?? -Infinity')
check('3 Rio OUT 1 carries ST L at its level', j1 > -40 && Math.abs(j1 - stl) < 1.5, `jack ${j1.toFixed(1)} ST L ${stl.toFixed(1)}`)
check('3 Rio OUT 2 carries ST R', (await jack(2)) > -40)
check('3 Rio OUT 3 (unpatched) silent', (await jack(3)) === -Infinity)

// a missing link silences the jack
await edit(`c.patch.output.DANTE33 = null`)
check('3 DANTE 33 NO ASSIGN on OUTPUT PORT → OUT 1 silent', await stops(1))
check('3 OUT 2 still plays', (await jack(2)) > -40)
await edit(`c.patch.output.DANTE33 = 'STL'`)
check('3 DANTE 33 ← ST L again → OUT 1 back', (await jack(1)) > -40)
await edit(`c.dante.outputPatch[1][0] = null`)
check('3 Rio OUTPUT PATCH OUT 1 cleared → silent', await stops(1))
await edit(`c.dante.outputPatch[1][0] = 33`)
await edit(`c.channels.STL.on = false`)
check('3 STEREO [ON] off → OUT 1 silent (port carries POST ON)', await stops(1))
await edit(`c.channels.STL.on = true`)

// OUTPUT PORT GAIN
const before = await jack(1)
await edit(`c.patch.outPort.DANTE33.gain = -20`)
await pg.waitForTimeout(4000) // let the meter fall to the new level
const after = await jack(1)
check('3 OUTPUT PORT GAIN −20 dB → OUT 1 about −20 dB', Math.abs(after - before + 20) < 3, `${before.toFixed(1)} → ${after.toFixed(1)}`)
await edit(`c.patch.outPort.DANTE33.gain = 0`)

// direct out: CH5 DIRECT OUT → DANTE 41 → Rio OUT 3
await edit(`c.patch.output.DANTE41 = 'DO:CH5'; c.channels.CH5.directOutOn = true; c.channels.CH5.directOutPoint = 'PRE FADER'; c.dante.outputPatch[1][2] = 41`)
await pg.waitForTimeout(300)
const [rio5, j3] = await maxPair('Array.from({length:32},(_,k)=>m.rioMeters.getState().inputs["Y1."+(k+1)] ?? -Infinity)[4] ?? -Infinity', jackExpr(3))
check('3 CH5 direct out (PRE FADER, LEVEL 0 dB) on OUT 3 at the CH5 input level', Math.abs(j3 - rio5) < 1.5, `rio5 ${rio5.toFixed(1)} jack ${j3.toFixed(1)}`)
await edit(`c.channels.CH5.on = false`)
check('3 CH5 [ON] off: PRE FADER direct out still sends', (await jack(3)) > -50)
await edit(`c.channels.CH5.directOutPoint = 'POST ON'`)
check('3 direct out POST ON + [ON] off → OUT 3 silent', await stops(3))
await edit(`c.channels.CH5.on = true`)
check('3 [ON] on → POST ON direct out sends', (await jack(3)) > -50)
await edit(`c.channels.CH5.directOutOn = false`)
check('3 DIRECT ON off → OUT 3 silent', await stops(3))
await t.finish()
