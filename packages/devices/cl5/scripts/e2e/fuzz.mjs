// Break session: seeded random clicks over the whole console (touch screen + panel), page/console errors collected.
import { start } from './lib.mjs'
const SEED = Number(process.env.SEED ?? 1), N = Number(process.env.N ?? 600)
let x = SEED; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648)
const t = await start({ allowErrors: /./ })
const { pg, check } = t
const consoleErrs = []
pg.on('console', (m) => m.type() === 'error' && !/audio|Failed to load resource|net::ERR/i.test(m.text()) && consoleErrs.push(m.text().slice(0, 200)))
const log = []
for (let i = 0; i < N; i++) {
  // what can be pressed right now: buttons and keys anywhere, encoders, fader tracks
  const targets = await pg.evaluate(() => {
    const els = [...document.querySelectorAll('.touch-screen button, .touch-screen [class*="btn"], .touch-screen .sb, .touch-screen .cat-row, .touch-screen .knob, .touch-screen .sk-wrap, .key, .encoder, .fa-btn, .fa-scene, .fa-meter, .fa-sof')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && !e.disabled })
    return els.map((e, k) => { e.dataset.fz = k; return { k, cls: e.className.toString().slice(0, 30), txt: (e.textContent ?? '').trim().slice(0, 16), kind: e.classList.contains('key') ? 'key' : e.classList.contains('encoder') ? 'enc' : 'btn' } })
  })
  if (!targets.length) { log.push('no targets'); break }
  const tg = targets[Math.floor(rnd() * targets.length)]
  const loc = pg.locator(`[data-fz="${tg.k}"]`)
  const errsBefore = t.errs.length
  try {
    if (tg.kind === 'key') { await loc.dispatchEvent('pointerdown'); await loc.dispatchEvent('pointerup') }
    else if (tg.kind === 'enc') { if (rnd() < 0.5) await loc.click({ timeout: 1000 }); else for (let j = 0; j < 1 + Math.floor(rnd() * 6); j++) await loc.dispatchEvent('wheel', { deltaY: rnd() < 0.5 ? -100 : 100 }) }
    else await loc.click({ timeout: 1000, force: true })
  } catch { /* covered or gone */ }
  log.push(`${i} ${tg.kind} ${tg.cls} "${tg.txt}"`)
  if (t.errs.length > errsBefore) { console.log('PAGE ERROR after', log.slice(-4).join(' | '), '::', t.errs.at(-1).slice(0, 200)); }
  if ((await pg.locator('.touch-screen').count()) === 0) { console.log('CRASH after', log.slice(-6).join(' | ')); break }
}
check(`fuzz seed ${SEED}: ${log.length} actions, console alive`, (await pg.locator('.touch-screen').count()) === 1)
check(`fuzz seed ${SEED}: no page errors`, t.errs.length === 0, [...new Set(t.errs)].join(' | ').slice(0, 400))
check(`fuzz seed ${SEED}: no console errors`, consoleErrs.length === 0, [...new Set(consoleErrs)].slice(0, 5).join(' | '))
await t.finish()
