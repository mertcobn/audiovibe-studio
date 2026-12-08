// Test checklist "Adım 7.3": custom fader bank settings, MASTER fader assignment and FADER BANK
// selection stored in scenes (RM p74, p210).
import { start } from './lib.mjs'
const t = await start()
const { pg, st, run, check, press, lit, blockA } = t
const bankKey = (block, label) => pg.locator('.section.block').nth(block).locator('.bank-key', { hasText: label }).locator('.key')
const label = async (i) => (await blockA.nth(i).locator('.nd-label').textContent()).replace(/\s+/g, ' ').trim()
const recall = (n) => run(`s.recallScene(${n})`)
const store = (n) => run(`s.storeScene([${n}], 'S${n}', '')`)

// reference labels of CH5 and CH9 on the 1-16 bank
await press(bankKey(0, /^1-16$/))
const ch5 = await label(4), ch9 = await label(8)
check('reference labels differ', ch5 !== ch9, ch5 + ' / ' + ch9)

// custom bank A1 fader 1 = CH5, MASTER A = MIX1; store as scene 001
await run("s.editUsers((u) => void ((u.admin.custom.A1[0] = 'CH5'), (u.admin.master = ['MIX1', 'MONO'])))")
await press(bankKey(0, 'CUSTOM A1'))
check('CUSTOM A1: fader 1 shows CH5', (await label(0)) === ch5, await label(0))
await store(1)
check('scene 001 holds the custom fader bank', (await st('s.console.scenes.scenes[1].data.custom.A1[0]')) === 'CH5')
check('scene 001 holds the MASTER assignment and the banks', (await st('s.console.scenes.scenes[1].data.master[0]')) === 'MIX1' && (await st('s.console.scenes.scenes[1].data.banks.a')) === (await st('s.surface.blockABank')))

// change the bank, recall 001 → CH5 back on the panel
await run("s.editUsers((u) => void (u.admin.custom.A1[0] = 'CH9'))")
check('custom changed: fader 1 shows CH9', (await label(0)) === ch9, await label(0))
await recall(1)
check('recall 001 → fader 1 shows CH5 again', (await label(0)) === ch5 && (await st('s.console.users.admin.custom.A1[0]')) === 'CH5')
await run('s.recallUndo()')
check('RECALL UNDO → CH9 back', (await st('s.console.users.admin.custom.A1[0]')) === 'CH9')

// Recall Safe CUSTOM BANK keeps the current settings
await run("s.editConsole((c) => void (c.recallSafe.global['CUSTOM BANK'] = true))")
await recall(1)
check('Recall Safe CUSTOM BANK → recall keeps CH9', (await st('s.console.users.admin.custom.A1[0]')) === 'CH9')
await run("s.editConsole((c) => void (c.recallSafe.global['CUSTOM BANK'] = false))")

// Scene 000: Initial Data has empty custom fader banks
await recall(0)
check('recall 000 → custom fader banks empty', (await st('Object.values(s.console.users.admin.custom).flat().every((x) => x === "")')))

// FADER BANK SELECT: lit at the factory (banks stay); off → the scene's bank comes back
await press(bankKey(0, '17-32'))
await press(bankKey(2, 'DCA 9-16').first())
await store(2)
await press(bankKey(0, /^1-16$/))
await press(bankKey(2, 'DCA 1-8').first())
await recall(2)
check('FADER BANK SELECT lit: recall keeps Block A on 1-16', await lit(bankKey(0, /^1-16$/)))
await run('s.editConsole((c) => void (c.recallSafe.faderBank = [false, false, false]))')
await recall(2)
check('FADER BANK SELECT A off: Block A goes to 17-32', await lit(bankKey(0, '17-32')))
check('FADER BANK SELECT C off: Block C goes to DCA 9-16', await lit(bankKey(2, 'DCA 9-16').first()))
check('FADER BANK SELECT C off: MASTER A from the scene', (await st('s.console.users.admin.master[0]')) === (await st('s.console.scenes.scenes[2].data.master[0]')))
await t.finish()
