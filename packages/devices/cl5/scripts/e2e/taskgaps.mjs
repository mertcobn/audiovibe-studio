// The gaps found when every task of Mert's CL5 book was tried here (25 Dec 2026), played with a real
// mouse: AG-DG LINK, GAIN/PATCH tabs, CUE trims, FADER CUE RELEASE, [SEL] held (link, one channel of a
// link, stopping a fade), read-only scenes, the OSC message, the word clock and the other CL5's network.
import { start } from './lib.mjs'
const t = await start({ audio: true })
const { pg, ts, st, run, check, press, blockA } = t
const close = () => run('for (let i = 0; i < 5 && m.useStore.getState().surface.popup; i++) m.useStore.getState().closePopup()')
const step = async (name, f) => {
  try {
    const [ok, extra] = [await f()].flat()
    check(name, !!ok, extra === undefined ? '' : JSON.stringify(extra))
  } catch (e) {
    check(name, false, String(e.message).split('\n').slice(0, 2).join(' '))
  }
}
const mid = async (loc) => {
  const b = await loc.boundingBox()
  return [b.x + b.width / 2, b.y + b.height / 2]
}
const selKey = (i) => blockA.nth(i - 1).locator('.key-sel')
const ch = async (id) => JSON.parse(await st(`JSON.stringify(s.console.channels['${id}'])`))
pg.setDefaultTimeout(4000)

await step('AG-DG LINK: the digital gain follows the analog one, dB for dB', async () => {
  await run("m.useStore.getState().editConsole((c) => { c.channels.CH3.gc = true; c.channels.CH3.gcGain = c.dante.ha[1][2].gain; c.channels.CH3.agDgLink = true })")
  await press(selKey(3))
  const enc = pg.locator('.sel-ch .sel-box').filter({ hasText: 'GAIN' }).first().locator('.encoder').first()
  for (let i = 0; i < 4; i++) await enc.dispatchEvent('wheel', { deltaY: -50 })
  const d = (await ch('CH3')).digitalGain
  return [d === 4, d]
})

await step('GAIN/PATCH, CH 1-48: ANALOG GAIN, DIGITAL GAIN and PATCH can be pressed', async () => {
  await run("m.useStore.getState().openPopup({ kind: 'GAIN_PATCH', tab: '1-48', param: 'analog' })").catch(() => {})
  if (!(await ts.locator('.gp-param').count())) {
    await close()
    await ts.locator('.ov-gain .sk').first().click()
    await ts.locator('.win-tab', { hasText: 'CH 1-48' }).click()
  }
  const got = []
  for (const i of [1, 2, 0]) {
    await pg.mouse.click(...(await mid(ts.locator('.gp-param').nth(i))))
    got.push(await st('s.surface.popup.param'))
  }
  await close()
  return [got.join() === 'digital,patch,analog', got]
})

await step('[SEL] held, another [SEL]: the two channels are linked', async () => {
  const [a, b] = [await mid(selKey(8)), await mid(selKey(9))]
  await pg.mouse.move(...a)
  await pg.mouse.down()
  await pg.waitForTimeout(400)
  await pg.mouse.move(...b, { steps: 6 })
  await pg.mouse.up()
  const links = await st('JSON.stringify(s.console.links)')
  return [/CH8/.test(links) && /CH9/.test(links), links.slice(0, 200)]
})

await step('[SEL] held on a linked channel: its fader moves alone', async () => {
  const f0 = [(await ch('CH8')).fader, (await ch('CH9')).fader]
  const cap = await mid(blockA.nth(8).locator('.fader-cap'))
  await pg.mouse.move(...(await mid(selKey(9))))
  await pg.mouse.down()
  await pg.waitForTimeout(400)
  await pg.mouse.move(...cap, { steps: 6 })
  await pg.mouse.move(cap[0], cap[1] - 20, { steps: 5 })
  await pg.mouse.up()
  const f1 = [(await ch('CH8')).fader, (await ch('CH9')).fader]
  return [f1[0] === f0[0] && f1[1] > f0[1], [f0, f1]]
})

await step('a [SEL] pressed the usual way selects and links nothing', async () => {
  const before = await st('JSON.stringify(s.console.links)')
  await press(selKey(1))
  await press(selKey(2))
  return [(await st('s.surface.selected')) === 'CH2' && (await st('JSON.stringify(s.console.links)')) === before]
})

await step('FADER CUE RELEASE: raising the fader above THRESHOLD turns the cue off', async () => {
  await run("m.useStore.getState().editMonitor((c) => void (c.monitor.cue.faderRelease = { on: true, threshold: -60 })); m.useStore.getState().editConsole((c) => void (c.channels.CH5.fader = 0))")
  await press(blockA.nth(4).locator('.key-cue'))
  const on = (await ch('CH5')).cue
  await t.clickTrack(blockA, 4, 0.4)
  const off = (await ch('CH5')).cue
  await run("m.useStore.getState().editMonitor((c) => void (c.monitor.cue.faderRelease.on = false))")
  return [on && !off, [on, off]]
})

await step('SCENE LIST: the lock goes none → protect → read only → none', async () => {
  await run("for (const n of [1, 2]) m.useStore.getState().editScenes((c) => void (c.scenes.scenes[n] ??= ((x) => JSON.parse(JSON.stringify(x)))({ ...c.scenes.scenes[0], readOnly: false, protect: false, title: 'S' + n })))")
  const got = []
  await run("m.useStore.getState().functionButton('SCENE')")
  await run('m.useStore.getState().editScenes((c) => void (c.scenes.selectNumber = 1))')
  for (let i = 0; i < 4; i++) {
    await ts.locator('.scl-row', { hasText: 'S1' }).locator('.scl-prot').click()
    got.push(((await ts.locator('.scl-row', { hasText: 'S1' }).locator('.scl-prot').textContent()) ?? '').trim())
  }
  return [got[1] !== '' && got[2] === 'R' && got[3] === '', got]
})

await step('FAA: OSC while the oscillator is on', async () => {
  await run('m.useStore.getState().editMonitor((c) => void (c.monitor.oscillator.output = true))')
  const on = await pg.locator('.fa').first().innerText().catch(() => ts.innerText())
  await run('m.useStore.getState().editMonitor((c) => void (c.monitor.oscillator.output = false))')
  return [/OSC/.test(on), on.slice(0, 200)]
})

await step('the word clock: UNLOCK crackles at the STEREO phones, a locked one is clean', async () => {
  // everything off but the crackle: its peaks are in the MONITOR meter? the played taps are not metered, so read the worklet's message
  const said = await pg.evaluate(async () => {
    const seen = []
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (x, ...r) {
      if (x?.t === 'clock') seen.push(x.ok)
      return post.call(this, x, ...r)
    }
    const m = await import(window.storeUrl())
    const set = async (w) => {
      m.useStore.getState().editConsole((c) => void (c.system.wordClock = w))
      await new Promise((r) => setTimeout(r, 200))
    }
    await set('WORD CLOCK IN')
    await set('DANTE 48k')
    MessagePort.prototype.postMessage = post
    return seen
  })
  return [said.join() === 'false,true', said]
})

await step('the head amp PAD: one click message between +17 and +18 dB', async () => {
  const said = await pg.evaluate(async () => {
    let n = 0
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (x, ...r) {
      if (x?.t === 'click') n++
      return post.call(this, x, ...r)
    }
    const m = await import(window.storeUrl())
    const set = (g) => m.useStore.getState().editConsole((c) => void (c.dante.ha[1][24].gain = g))
    const got = []
    for (const g of [16, 17, 18, 19, 16]) (set(g), got.push(n))
    MessagePort.prototype.postMessage = post
    return got.map((x, i) => x - (got[i - 1] ?? x))
  })
  return [said.join() === '0,0,1,0,1', said]
})
await step('[SEL] held and a MIX knob: MIX MINUS opens with that channel and bus; CH JOB opens and closes its menu', async () => {
  await close()
  await pg.mouse.move(...(await mid(selKey(4))))
  await pg.mouse.down()
  await pg.waitForTimeout(400)
  await pg.mouse.move(...(await mid(pg.locator('.sel-ch .encoder').nth(1))), { steps: 6 })
  await pg.mouse.up()
  const pop = await st('JSON.stringify(s.surface.popup)')
  await close()
  await t.fa('CH JOB').click()
  const open = await st('s.surface.popup?.kind')
  await t.fa('CH JOB').click()
  return [/MIX_MINUS.*CH4/.test(pop) && open === 'CH_JOB' && (await st('!s.surface.popup')), [pop, open]]
})
await t.finish()
