// Build step 4 (bus, matrix): sends to MIX and MATRIX, MIX/MATRIX masters and meters, output port.
// Done criterion (plan §9): five drum channels → MIX 1 → MATRIX 1 → an output port, visible on the
// meters; a MIX pair used as a main L/R output. Send levels are set through the store (the send
// knobs themselves were tested in step 1, screens.mjs); levels are measured by the audio engine and
// read from the panel's Meter section. Needs the Opus copies (see README).
import { start } from './lib.mjs'
const t = await start({ audio: true })
const { pg, ts, run, st, check, fa } = t
const eng = (expr) => pg.evaluate(async (e) => {
  const url = performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('/src/audio/engine.ts')).pop() ?? '/src/audio/engine.ts'
  return new Function('m', 'return ' + e)(await import(url))
}, expr)
const edit = (code) => run(`m.useStore.getState().editConsole((c) => { ${code} })`)
const maxOf = async (expr, ms = 2500) => { let m = -Infinity; for (let k = 0; k < ms / 100; k++) { m = Math.max(m, await eng(expr)); await pg.waitForTimeout(100) } return m }
const maxPair = async (a, b, ms = 2500) => {
  const m = [-Infinity, -Infinity]
  for (let k = 0; k < ms / 100; k++) { const v = await eng(`[${a}, ${b}]`); m[0] = Math.max(m[0], v[0]); m[1] = Math.max(m[1], v[1]); await pg.waitForTimeout(100) }
  return m
}
// engine bus order (signalPath.ts BUS_IDS): STL, STR, MONO, MIX1-24, MTRX1-8; points PRE EQ, PRE FADER, POST ON
const BUS = { MIX1: 3, MIX2: 4, MTRX1: 27 }
const busExpr = (b, p = 2) => `m.busMeters.getState().levels[${BUS[b]}]?.[${p}] ?? -Infinity`
const bus = (b, p) => maxOf(busExpr(b, p))
const stops = async (expr) => {
  for (let k = 0; k < 80 && (await eng(expr)) !== -Infinity; k++) await pg.waitForTimeout(100)
  return (await maxOf(expr, 1500)) === -Infinity
}
const COL = { MIX1: 0, MIX2: 1, MTRX1: 24 } // Meter section columns: MIX 1-24, MATRIX 1-8, ST L/R, MONO
const leds = (col) => pg.locator('.meter-section .mb-col').nth(col).locator('.mb-green, .mb-red').count()
const maxLeds = async (col, ms = 2500) => { let m = 0; for (let k = 0; k < ms / 100; k++) { m = Math.max(m, await leds(COL[col])); await pg.waitForTimeout(100) } return m }
const jack1 = 'Array.from({length:24},(_,k)=>m.rioOutMeters.getState().jacks["Y1.OUT"+(k+1)] ?? -Infinity)[0] ?? -Infinity'
const UNITY = await st('s.console.channels.CH1.fader') // line check: CH1 at 0 dB

for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
await pg.mouse.click(5, 5)
const bar = await pg.locator('.sp-bar').boundingBox()
await pg.mouse.click(bar.x + bar.width * 0.4, bar.y + bar.height / 2)
await pg.waitForTimeout(1500)

check('4 engine has 35 buses (ST L/R, MONO, MIX 1-24, MATRIX 1-8)', (await eng('m.busMeters.getState().levels.length')) === 35)
check('4 factory: sends at -∞ → MIX 1 silent, its Meter section column dark', (await bus('MIX1', 1)) === -Infinity && (await maxLeds('MIX1', 1000)) === 0)
check('4 factory: MIX TO ST off (RM p51)', (await st('s.console.channels.MIX1.toStereo')) === false)

// five drums → MIX 1 (PRE sends at 0 dB), MIX 1 fader 0 dB
await edit(`for (let n = 1; n <= 5; n++) c.channels['CH' + n].sends[0].level = ${UNITY}; c.channels.MIX1.fader = ${UNITY}`)
check('4 CH1-5 → MIX 1: MIX 1 moves (engine, POST ON)', (await bus('MIX1')) > -50)
check('4 Meter section MIX 1 LEDs lit, MIX 2 dark', (await maxLeds('MIX1')) > 0 && (await maxLeds('MIX2', 1000)) === 0)
await edit(`for (let n = 1; n <= 26; n++) c.channels['CH' + n].fader = 0`)
check('4 PRE sends: all channel faders down, MIX 1 still moves', (await bus('MIX1')) > -50)
await edit(`for (let n = 1; n <= 5; n++) c.channels['CH' + n].on = false`)
check('4 drum [ON] keys off → MIX 1 stops (ON ganged with the sends, OM p63)', await stops(busExpr('MIX1')))
await edit(`for (let n = 1; n <= 26; n++) { c.channels['CH' + n].on = true; c.channels['CH' + n].fader = ${UNITY} }`)

// MIX 1 → MATRIX 1 → DANTE 25 (factory) → Rio OUT 1
await edit(`c.channels.MIX1.sends[0].level = ${UNITY}; c.channels.MTRX1.fader = ${UNITY}; c.dante.outputPatch[1][0] = 25`)
check('4 MIX 1 → MATRIX 1: MATRIX 1 moves, its Meter section LEDs lit', (await bus('MTRX1')) > -50 && (await maxLeds('MTRX1')) > 0)
check('4 OUTPUT PORT: DANTE 25 = MATRIX 1 (RM p16)', (await st('s.console.patch.output.DANTE25')) === 'MTRX1')
const [j, m1] = await maxPair(jack1, busExpr('MTRX1'))
check('4 Rio OUT 1 ← DANTE 25 carries MATRIX 1 at its level', j > -50 && Math.abs(j - m1) < 1.5, `jack ${j.toFixed(1)} MATRIX1 ${m1.toFixed(1)}`)
const [mx, mt] = await maxPair(busExpr('MIX1'), busExpr('MTRX1'))
check('4 MATRIX 1 = MIX 1 (send and faders at 0 dB)', Math.abs(mx - mt) < 1.5, `${mx.toFixed(1)} / ${mt.toFixed(1)}`)
await edit(`c.channels.MIX1.on = false`)
check('4 MIX 1 [ON] off → POST send stops: MATRIX 1 and Rio OUT 1 silent', (await stops(busExpr('MTRX1'))) && (await stops(jack1)))
check('4 MIX 1 [ON] off: its PRE FADER meter still moves', (await bus('MIX1', 1)) > -50)
await edit(`c.channels.MIX1.on = true`)

// METER screen OUTPUT: MIX 1 bar
await fa('METER').click().catch(() => pg.locator('.fa-meter').click())
if ((await st('s.surface.screen')) !== 'METER') await pg.locator('.fa-meter').click()
await ts.locator('.mt-tab', { hasText: 'OUTPUT' }).click()
// first group = MIX 1-8 (the 'MIX' title sits on the MIX 9-16 group)
const mixBar = () => ts.locator('.mt-group').first().locator('.mt-fill').first().evaluate((e) => parseFloat(e.style.height) || 0)
let h = 0; for (let k = 0; k < 25; k++) { h = Math.max(h, await mixBar()); await pg.waitForTimeout(100) }
check('4 METER screen OUTPUT: MIX 1 bar moves', h > 0)

// a MIX pair as a main L/R output: MIX 1/2 STEREO, only CH5 sent, panned hard left
await edit(`c.buses.mix[0].stereo = true; c.channels.MIX2.fader = ${UNITY}
  for (let n = 1; n <= 26; n++) for (const k of [0, 1]) c.channels['CH' + n].sends[k].level = n === 5 ? ${UNITY} : 0
  c.channels.CH5.sends[0].pan = -63; c.channels.CH5.sends[1].pan = -63`)
check('4 MIX 1/2 STEREO, CH5 send pan L63 → MIX 1 (L) moves', (await bus('MIX1')) > -50)
check('4 … MIX 2 (R) silent', await stops(busExpr('MIX2')))
await edit(`c.channels.CH5.sends[0].pan = 0; c.channels.CH5.sends[1].pan = 0`)
const [l, r] = await maxPair(busExpr('MIX1'), busExpr('MIX2'))
check('4 send pan center → MIX 1 and MIX 2 equal', l > -50 && Math.abs(l - r) < 0.5, `${l.toFixed(1)} / ${r.toFixed(1)}`)
await t.finish()
