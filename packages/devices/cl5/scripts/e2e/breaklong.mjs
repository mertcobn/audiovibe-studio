// Break session (7 Oct 2026): the site left open with sound for a long time, with someone using it.
// Memory (JS heap after GC, DOM nodes, event listeners) must level off; the source must keep
// playing in time (no stalls). Minutes: E2E_MINUTES (default 10). Needs the Opus copies (README).
import { start } from './lib.mjs'
const MIN = Number(process.env.E2E_MINUTES ?? 10)
const t = await start({ audio: true })
const { pg, run, check, fa, blockA } = t
const mod = (name) => `performance.getEntriesByType('resource').map((x) => x.name).filter((n) => n.includes('${name}')).pop() ?? '${name}'`
const eng = (expr) => pg.evaluate(async ({ e, u }) => new Function('m', 'return ' + e)(await import(new Function('return ' + u)())), { e: expr, u: mod('/src/audio/engine.ts') })
const cdp = await pg.context().newCDPSession(pg)
await cdp.send('Performance.enable')
const metrics = async () => {
  await cdp.send('HeapProfiler.collectGarbage')
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]))
  return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners }
}
await pg.mouse.click(5, 5)
for (let i = 0; i < 120 && (await eng('m.transport.getState().status')) !== 'ready'; i++) await pg.waitForTimeout(1000)
// someone using the console: windows, screens, faders, scenes, stage view
await run(`m.useStore.getState().storeScene([1], 'A', '')`)
let k = 0
const operate = async () => {
  k++
  for (const n of ['I/O', 'CH JOB', 'RACK', 'MONITOR', 'SETUP']) await fa(n).click()
  await pg.locator('.fa-scene').click()
  await t.dragFader(blockA, k % 8, k % 2 ? 30 : -30)
  await run(`m.useStore.getState().recallScene(${k % 2})`)
  await pg.locator('.bar-view button', { hasText: k % 2 ? 'STAGE' : 'CONSOLE' }).click()
  await pg.locator('.bar-view button', { hasText: 'CONSOLE' }).click()
}
const samples = []
let stalls = 0, ticks = 0, prev = await eng('m.transport.getState().position'), prevT = Date.now()
const end = Date.now() + MIN * 60000
let nextUse = Date.now(), nextSample = Date.now() + 60000
await operate(); await pg.waitForTimeout(2000)
samples.push(await metrics())
while (Date.now() < end) {
  await pg.waitForTimeout(1000)
  const pos = await eng('m.transport.getState().position'), dur = await eng('m.transport.getState().duration')
  const now = Date.now()
  let d = pos - prev; if (d < -dur / 2) d += dur
  const wall = (now - prevT) / 1000
  ticks++
  if (d < wall * 0.5) stalls++
  prev = pos; prevT = now
  if (now >= nextUse) { await operate(); nextUse = now + 15000; prev = await eng('m.transport.getState().position'); prevT = Date.now() }
  if (now >= nextSample) { samples.push(await metrics()); nextSample = now + 60000; console.log('   ', JSON.stringify(samples.at(-1))); prev = await eng('m.transport.getState().position'); prevT = Date.now() }
}
samples.push(await metrics())
const first = samples[1] ?? samples[0], last = samples.at(-1)
console.log('   samples', samples.length, 'uses', k, 'ticks', ticks)
check(`G ${MIN} min: JS heap levels off (${first.heapMB} → ${last.heapMB} MB after GC)`, last.heapMB <= first.heapMB * 1.25 + 4)
check(`G ${MIN} min: DOM nodes level off (${first.nodes} → ${last.nodes})`, last.nodes <= first.nodes * 1.1 + 200)
check(`G ${MIN} min: event listeners level off (${first.listeners} → ${last.listeners})`, last.listeners <= first.listeners * 1.1 + 50)
check(`G ${MIN} min: the source plays on in time (${stalls} stalls in ${ticks} s)`, stalls <= 2 && (await eng('m.transport.getState().playing')))
check(`G AudioContext still running`, await eng('m.ctxState ? m.ctxState() : true'))
await t.finish()
