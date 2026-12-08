// USER DEFINED keys that work with another control while held (RM p199-205), played with a real
// mouse: press the key, slide onto a [SEL] key or a knob and release. Also the functions wired in the
// 12th session: DANTE INPUT PATCH LIB DIRECT RECALL, SURROUND PAN keys, the EXTERNAL HA knob.
import { start } from './lib.mjs'
const t = await start()
const { pg, ts, st, run, check, press, lit, blockA, central } = t
const uk = (i) => pg.locator('.user-keys .uk .key').nth(i)
const assign = (i, fn, p1, p2 = '') => run(`s.editUsers((u) => void (u.admin.keys[0][${i}] = { fn: '${fn}', p1: '${p1}', p2: '${p2}' }))`)
const center = async (loc) => {
  const b = await loc.boundingBox()
  return [b.x + b.width / 2, b.y + b.height / 2]
}
/** Hold the key down with the mouse, slide onto `target`, release there. */
const slide = async (key, target) => {
  const [x0, y0] = await center(key)
  const [x1, y1] = await center(target)
  await pg.mouse.move(x0, y0)
  await pg.mouse.down()
  await pg.mouse.move(x1, y1, { steps: 6 })
  await pg.mouse.up()
}
const selOf = (strips, i) => strips.nth(i).locator('.key-sel')

// SET BY SEL: one channel per slide; the key does not stay held
await assign(0, 'SET BY SEL', 'Ø')
await slide(uk(0), selOf(blockA, 2))
check('SET BY SEL Ø: slide onto CH3 [SEL] → CH3 Ø on', await st('s.console.channels.CH3.phase'))
check('… the key is released afterwards (not stuck)', (await st('s.surface.userKeys.held')) === null && !(await lit(uk(0))))
await press(selOf(blockA, 4))
check('a later [SEL] press only selects (CH5 Ø stays off)', !(await st('s.console.channels.CH5.phase')) && (await st('s.surface.selected')) === 'CH5')
// [SEL] LEDs while held show the parameter (RM p202)
await uk(0).dispatchEvent('pointerdown')
check('SET BY SEL held: CH3 [SEL] lit (Ø on), CH4 dark', (await lit(selOf(blockA, 2))) && !(await lit(selOf(blockA, 3))))
await uk(0).dispatchEvent('pointerup')

// OSCILLATOR SELECTED CH ASSIGN: hold + [SEL] toggles; the setting is stored in the key
await assign(1, 'OSCILLATOR', 'SELECTED CH ASSIGN')
await slide(uk(1), selOf(blockA, 0))
check('OSCILLATOR SELECTED CH ASSIGN: CH1 assigned', JSON.stringify(await st('s.console.monitor.oscillator.assign')) === '["CH1"]')
await run("s.editMonitor((c) => void (c.monitor.oscillator.assign = []))")
await press(uk(1))
check('pressing the key again recalls the stored setting (CH1)', JSON.stringify(await st('s.console.monitor.oscillator.assign')) === '["CH1"]')
await uk(1).dispatchEvent('pointerdown')
check('held: [SEL] of CH1 lit, CH2 dark', (await lit(selOf(blockA, 0))) && !(await lit(selOf(blockA, 1))))
await uk(1).dispatchEvent('pointerup')

// MONITOR SELECTED CH ASSIGN: MIX/MATRIX only → DEFINE; TALKBACK: output channels
// MIX 1-8 on the Centralogic faders (OUTPUT mode)
await run("s.editSurface((x) => void ((x.centralogic.mode = 'output'), (x.centralogic.faderBank = { mode: 'output', key: 2 })))")
await assign(2, 'MONITOR', 'SELECTED CH ASSIGN')
await slide(uk(2), selOf(central, 2))
check('MONITOR SELECTED CH ASSIGN: MIX3 into DEFINE', (await st('s.console.monitor.monitor.define')).includes('MIX3'), JSON.stringify(await st('s.console.monitor.monitor.define')))
await slide(uk(2), selOf(blockA, 0))
check('… an input channel takes no part', !(await st('s.console.monitor.monitor.define')).includes('CH1'))
await assign(3, 'TALKBACK', 'SELECTED CH ASSIGN')
await slide(uk(3), selOf(central, 0))
check('TALKBACK SELECTED CH ASSIGN: MIX1 assigned', (await st('s.console.monitor.talkback.assign')).includes('MIX1'))

// SET DEFAULT VALUE: hold + press a SELECTED CHANNEL knob
await run("s.editSurface((x) => void (x.selected = 'CH1'))")
await run("s.editConsole((c) => void ((c.channels.CH1.pan = 20), (c.channels.CH1.hpf.freq = 300)))")
await assign(4, 'SET DEFAULT VALUE', '-')
await slide(uk(4), pg.locator('.sel-ch .sel-box', { hasText: 'PAN' }).locator('.encoder').first())
check('SET DEFAULT VALUE + PAN knob → CH1 pan back to center', (await st('s.console.channels.CH1.pan')) === 0)
await slide(uk(4), pg.locator('.sel-ch .sel-box', { hasText: 'HPF' }).locator('.encoder').first())
check('… + HPF knob → factory frequency', (await st('s.console.channels.CH1.hpf.freq')) === (await st('m.useStore.getState().console.channels.CH2.hpf.freq')))
// on the OVERVIEW screen, a multifunction knob resets its column's parameter (CH17 pan)
await run("s.editConsole((c) => void (c.channels.CH17.pan = -30))")
await run("s.editSurface((x) => void ((x.screen = 'OVERVIEW'), (x.overviewFocus = 'pan'), (x.centralogic.overviewBank = { mode: 'input', key: 2 })))")
await slide(uk(4), central.nth(0).locator('.encoder').first())
check('… + multifunction knob 1 on OVERVIEW (PAN row) → CH17 pan center', (await st('s.console.channels.CH17.pan')) === 0)

// SET NOMINAL VALUE: [SEL] → fader 0 dB; SCV SEND knob → send 0 dB
await assign(5, 'SET NOMINAL VALUE', '-')
await run("s.editConsole((c) => void (c.channels.CH6.fader = 100))")
await slide(uk(5), selOf(blockA, 5))
const zero = await st('m.useStore.getState().console.channels.CH1.fader') // line check: 0 dB
check('SET NOMINAL VALUE + CH6 [SEL] → fader 0 dB', (await st('s.console.channels.CH6.fader')) === zero)
await run("s.showMix('SELECTED_CHANNEL_VIEW')")
await run("s.editSurface((x) => void ((x.selected = 'CH1'), (x.sendBank = 0)))")
await slide(uk(5), ts.locator('.send-cell').first().locator('.screen-knob, .sk').first())
check('SET NOMINAL VALUE + SCV SEND 1 knob → MIX1 send 0 dB', (await st('s.console.channels.CH1.sends[0].level')) === zero, String(await st('s.console.channels.CH1.sends[0].level')))

// DANTE INPUT PATCH LIB DIRECT RECALL
await run("s.editLibraries((l) => void (l.danteIn[3] = { title: 'swap', readOnly: false, data: Array.from({ length: 64 }, (_, i) => (i === 0 ? { device: 1, ch: 5 } : i < 32 ? { device: 1, ch: i + 1 } : null)) }))")
await assign(6, 'DANTE INPUT PATCH LIB', 'DIRECT RECALL', 'LIBRARY #003')
await press(uk(6))
check('DANTE INPUT PATCH LIB #003 → DANTE1 takes Rio input 5', (await st('s.console.dante.inputPatch[0].ch')) === 5)
await assign(6, 'DANTE INPUT PATCH LIB', 'DIRECT RECALL', 'LIBRARY #000')
await press(uk(6))
check('#000 (Initial Data) → DANTE1 back to Rio input 1', (await st('s.console.dante.inputPatch[0].ch')) === 1)

// SURROUND PAN: only in Surround mode
await assign(7, 'SURROUND PAN', 'PANNING Rs', 'CH 2')
await press(uk(7))
check('SURROUND PAN outside Surround mode: nothing', (await st('s.console.channels.CH2.surround?.lr ?? 0')) === 0)
await pg.evaluate(async () => {
  const m = await import(storeUrl())
  const b = await import('/src/model/buses.ts')
  m.useStore.getState().editConsole((c) => void (c.buses.surround = { ...b.surroundOf(c.buses), on: true }))
})
await press(uk(7))
check('Surround mode: PANNING Rs → CH2 L/R 63, F/R rear 63', (await st('s.console.channels.CH2.surround.lr')) === 63 && (await st('s.console.channels.CH2.surround.fr')) === -63)
await assign(8, 'SURROUND PAN', 'LFE ON', 'CH 2')
check('LFE ON key lamp lit (assigned)', await lit(uk(8)))
await press(uk(8))
check('LFE ON → CH2 LFE assign off, lamp dark', !(await st('s.console.channels.CH2.surround.on.LFE')) && !(await lit(uk(8))))

// EXTERNAL HA knob
await run("s.editUsers((u) => void (u.admin.knobs[0] = { fn: 'EXTERNAL HA', p1: 'GAIN3', p2: '# 2' }))")
const g0 = await st('s.console.exHa.racks[1][2].gain')
await pg.locator('.user-knobs .encoder').nth(0).dispatchEvent('wheel', { deltaY: -100 })
check('EXTERNAL HA knob: rack #2 GAIN3 +1 dB', (await st('s.console.exHa.racks[1][2].gain')) === g0 + 1)
await t.finish()
