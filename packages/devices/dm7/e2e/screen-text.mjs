// DM7 screen text check: every screen, tab and utility page; reports text outside its box or screen and text on text.
// Run: pnpm exec vite --port 5300 (this package), then node e2e/screen-text.mjs <out dir> [shots]
import { createRequire } from 'node:module'
const require = createRequire(new URL('../../../../apps/web/package.json', import.meta.url))
let chromium; try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }
const OUT = process.argv[2] || '/tmp/dm7-text'; const SHOTS = process.argv[3] === 'shots'
import { mkdirSync, writeFileSync } from 'node:fs'; mkdirSync(OUT, { recursive: true })
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1700, height: 1200 }, deviceScaleFactor: 2 })
p.setDefaultTimeout(5000); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.goto('http://localhost:5300/'); await p.waitForSelector('.dm7-screen')
const SCREENS = { scene: 9, meter: 3, patch: 5, rack: 3, setup: 9, iodevice: 4, recorder: 1, liverec: 2, monitor: 4, chjob: 6 }
const base = { screen: 'home', tab: 0, menu: false, viewL: 'overview', viewC: 'selected', util: 'udk', sofScreen: -1, encScreen: -1, kbdOn: false, grid: false, pick: -1, steal: '', chWin: '' }
const states = [['base', {}], ['swapviews', { viewL: 'selected', viewC: 'overview' }], ['menu', { menu: true }], ['bankOut', { bank: 1, bankC: 1 }], ['bankDca', { bank: 2, bankC: 2 }],
  ['sof', { sof: 0, sofScreen: 0 }], ['enc', { encScreen: 1 }], ['kbd', { kbdOn: true }], ['pick', { screen: 'patch', tab: 0, pick: 0 }], ['grid', { screen: 'patch', tab: 0, grid: true }], ['steal', { screen: 'patch', tab: 0, grid: true, steal: '0|OMNI 2' }]]
for (const [sc, n] of Object.entries(SCREENS)) for (let t = 0; t < n; t++) states.push([`${sc}-${t}`, { screen: sc, tab: t }])
for (const w of ['input', 'delay', 'dout', 'insert', 'sends', 'dyn1', 'dyn2', 'safe', 'assign', 'pair', 'library']) states.push([`ch-${w}`, { chWin: w }])
states.push(['pick-out', { screen: 'patch', tab: 2, pick: 0, pickCat: 'BUS' }], ['pick-chout', { screen: 'patch', tab: 2, pick: 0, pickCat: 'CH' }], ['pick-rec', { screen: 'patch', tab: 3, pick: 0, pickB: true }], ['pick-sub', { screen: 'patch', tab: 4, pick: 0, pickCat: 'OMNI' }])
for (const u of ['home', 'monitor', 'scenes', 'assist', 'saveload', 'loudness', 'system', 'manual']) states.push([`util-${u}`, { util: u }])
// windows opened with a touch: the FX types list, each type's window, a Premium's Tempo and Key In
states.push(['fx-types', { screen: 'rack', tab: 1 }, ['fx-mount']])
for (const f of await p.evaluate(async () => (await import('/src/model/rack.ts')).FX_TYPE_NAMES)) states.push([`fx-${f}`, { screen: 'rack', tab: 1 }, [...(states.at(-1)[0] === 'fx-types' ? [] : ['fx-mount']), `fx-type-${f}`]])
states.push(['pr-tempo', { screen: 'rack', tab: 0 }, ['pr-type-Analog Delay']], ['pr-eq4', { screen: 'rack', tab: 0 }, ['pr-type-Dynamic EQ4']], ['pr-key', { screen: 'rack', tab: 0 }, ['pr-key']])
// BUS SETUP › Send Point, PATCH Set All, MIX sends, MONITOR and its windows, PHONES, PREFERENCE, a rolled-out DCA (its members need an assign: the strips stay empty)
states.push(['bus-sp-in', { screen: 'setup', tab: 2 }, ['bus-page-1']], ['bus-sp-list', { screen: 'setup', tab: 2 }, ['sp-list']], ['bus-sp-out', { screen: 'setup', tab: 2 }, ['bus-page-2']], ['patch-setall', { screen: 'patch', tab: 0 }, ['dpt-all']], ['ch-mixsends', { chWin: 'mixsends', selOut: 'mix 2' }],
  ['pref', { screen: 'setup', tab: 1 }, ['user-pref']], ['phones', { screen: 'monitor', tab: 0 }, ['mon-ov-phones']], ['mon-rows', { screen: 'monitor', tab: 0 }, ['phones-close', 'mon-side-1']], ['mon-define', { screen: 'monitor', tab: 0 }, ['mon-define']],
  ['roll', { bank: 2, roll: { dca: 0, bay: 1, first: 0 }, viewC: 'overview' }])
// USER SETUP and I/O DEVICE windows, with two Rios on the network
await p.evaluate(async () => (await import('/src/live.ts')).setDm7Devices([{ unit: 1, model: 'Rio3224-D2' }, { unit: 2, model: 'Rio3224-D' }]))
const us = { screen: 'setup', tab: 1 }, io = (tab) => ({ screen: 'iodevice', tab })
states.push(['us', us, []], ['us-login', us, ['user-current']], ['us-pass', { ...us }, ['login-cancel', 'user-password']], ['us-level', us, ['pass-cancel', 'user-level']], ['us-create', us, ['key-close', 'user-create']], ['us-rack', us, ['lv-rack']], ['us-save', us, ['lv-rack-close', 'lv-create']],
  ['us-guest', us, ['save-cancel', 'key-close', 'user-guest']], ['io-setup', io(0), []], ['io-mount', io(0), ['dante-page-1', 'mount-refresh']], ['io-none', io(0), ['mount-3']], ['io-list', io(0), ['dsel-list', 'dsel-row-2']], ['io-sup', io(0), ['dsel-supported', 'dsel-unit-up', 'dsel-unit-up']],
  ['io-dvs', io(0), ['dsel-ok', 'mount-4', 'dsel-dvs']], ['io-dev', io(1), []], ['io-ha', io(1), ['dio-ha-1']], ['io-cons', io(2), []], ['io-oin', io(2), ['cio-in-1']], ['io-oout', io(2), ['oin-close', 'cio-out-1', 'out-assign-1', 'out-delay-1', 'out-ms-1']], ['io-view', io(2), ['out-view']],
  ['io-aesin', io(2), ['view-close', 'oout-close', 'cio-aes']], ['io-aesout', io(2), ['aes-page-1', 'out-assign-17', 'out-src-1']], ['io-dout', io(2), ['aes-close', 'cio-dante', 'out-assign-19']], ['io-pin', io(3), []], ['io-src', io(3), ['dp-in-1']], ['io-pout', io(3), ['dp-src-close', 'dp-page-1']], ['io-dst', io(3), ['dp-out-1']])
// DM7 CONTROL SETUP and its windows, MONITOR › Speaker Select, with a DM7 Control connected
await p.evaluate(async () => (await import('/src/live.ts')).setDm7Control(true))
const cs = { screen: 'setup', tab: 8 }
for (const id of ['ctl-encoder', 'ctl-decinc', 'ctl-jog', 'ctl-bay']) states.push([id, { screen: 'home' }, []], [`${id}-list`, cs, [id]])
states.push(['home-1', { screen: 'home' }, []], ['ctl-keys', cs, ['ctl-keys']], ['ctl-key-fn', cs, ['assign-3']], ['ctl-label', cs, ['fn-cancel', 'assign-label', 'assign-1']], ['home-2', { screen: 'home' }, []],
  ['ctl-knobs', cs, ['ctl-knobs']], ['ctl-knob-fn', cs, ['assign-2']], ['home-3', { screen: 'home' }, []], ['ctl-fader', cs, ['ctl-fader']], ['ctl-ch', cs, ['fader-e', 'ch-tab-3']], ['home-4', { screen: 'home' }, []],
  ['mon-ctl', { screen: 'monitor', tab: 0 }, ['mon-side-1']], ['mon-speaker', { screen: 'monitor', tab: 0 }, ['mon-speaker-setup']], ['mon-speaker-port', { screen: 'monitor', tab: 0 }, ['speaker-alt1-l']])
const only = process.argv[4]?.split(',')
if (only) states.splice(0, states.length, ...states.filter(([n]) => only.includes(n)))
const report = []
for (const [name, ui, touch = []] of states) {
  await p.evaluate((ui) => window.__dm7.setUi(ui), { ...base, ...ui }); await p.waitForTimeout(120)
  for (const id of touch) { await p.locator(`[data-screen-btn="${id}"]`).first().click(); await p.waitForTimeout(80) }
  const issues = await p.evaluate(() => {
    const out = []
    const scr = [...document.querySelectorAll('.dm7-screen')].filter((s) => s.querySelector('rect'))
    const sb = scr.map((s) => s.querySelector('rect').getBoundingClientRect())
    const texts = [...document.querySelectorAll('.dm7-screen text')].filter((t) => t.textContent.trim() && getComputedStyle(t).display !== 'none' && getComputedStyle(t).visibility !== 'hidden')
    const info = texts.map((t) => { const r = t.getBoundingClientRect(); return { t, r, s: scr.findIndex((s) => s.contains(t)), txt: t.textContent.trim().slice(0, 30) } }).filter((i) => i.r.width > 0).filter((i) => { const h = document.elementFromPoint((i.r.left + i.r.right) / 2, (i.r.top + i.r.bottom) / 2); return h === i.t || i.t.contains(h) })
    const k = 1 // screen px per svg unit not needed: use css px
    for (const i of info) {
      const S = sb[i.s]; if (!S) continue
      // outside its screen
      if (i.r.left < S.left - 0.5 || i.r.right > S.right + 0.5 || i.r.top < S.top - 0.5 || i.r.bottom > S.bottom + 0.5) out.push(`OUTSIDE-SCREEN ${i.txt}`)
      // overflow its containing sibling rect (text centre inside rect)
      const cx = (i.r.left + i.r.right) / 2, cy = (i.r.top + i.r.bottom) / 2
      const sibs = [...i.t.parentNode.children].filter((e) => e.tagName === 'rect').map((e) => e.getBoundingClientRect()).filter((r) => r.width > 2 && r.height > 2 && cx > r.left && cx < r.right && cy > r.top && cy < r.bottom && r.width < S.width * 0.9)
      if (sibs.length) {
        const r = sibs.sort((a, b) => a.width * a.height - b.width * b.height)[0]
        // glyph box is taller than ink: allow vertical slack of 15% of font box
        const vs = i.r.height * 0.18
        if (i.r.left < r.left - 0.3 || i.r.right > r.right + 0.3) out.push(`OVERFLOW-X ${i.txt} text[${i.r.left.toFixed(1)},${i.r.right.toFixed(1)}] box[${r.left.toFixed(1)},${r.right.toFixed(1)}]`)
        else if (i.r.top + vs < r.top - 0.3 || i.r.bottom - vs > r.bottom + 0.3) out.push(`OVERFLOW-Y ${i.txt} text[${i.r.top.toFixed(1)},${i.r.bottom.toFixed(1)}] box[${r.top.toFixed(1)},${r.bottom.toFixed(1)}]`)
        else {
          // off-centre in a button (middle-anchored text only)
          const anchor = getComputedStyle(i.t).textAnchor; const btn = i.t.parentNode.matches('[data-screen-btn],[data-touch]') && i.t.parentNode.querySelectorAll('text').length === 1
          if (btn && anchor === 'middle' && r.width < 200) { const d = cx - (r.left + r.right) / 2; if (Math.abs(d) > Math.max(1, r.width * 0.06)) out.push(`OFFCENTRE-X ${i.txt} by ${d.toFixed(1)}px (box w ${r.width.toFixed(1)})`) }
          const dy = cy - (r.top + r.bottom) / 2; if (btn && r.height < 40 && Math.abs(dy) > Math.max(1, r.height * 0.18)) out.push(`OFFCENTRE-Y ${i.txt} by ${dy.toFixed(1)}px (box h ${r.height.toFixed(1)})`)
        }
      }
    }
    // text overlapping text (ink-ish: shrink boxes vertically by 20%)
    for (let a = 0; a < info.length; a++) for (let c = a + 1; c < info.length; c++) {
      const A = info[a].r, B = info[c].r
      const sh = (r) => ({ l: r.left, r: r.right, t: r.top + r.height * 0.22, b: r.bottom - r.height * 0.22 })
      const x = sh(A), y = sh(B)
      const w = Math.min(x.r, y.r) - Math.max(x.l, y.l), h = Math.min(x.b, y.b) - Math.max(x.t, y.t)
      if (w > 0.8 && h > 0.8) out.push(`TEXT-OVERLAP "${info[a].txt}" × "${info[c].txt}" ${w.toFixed(1)}×${h.toFixed(1)}`)
    }
    return out
  })
  report.push(`## ${name} (${issues.length})`, ...[...new Set(issues)])
  if (SHOTS) { const el = await p.$('svg.dm7-root'); const bb = await el.boundingBox(); await p.screenshot({ path: `${OUT}/${name}.png`, clip: { x: bb.x + 130, y: bb.y + 120, width: 1420, height: 360 } }) }
}
writeFileSync(`${OUT}/report.txt`, report.join('\n') + '\nERRORS ' + errs.join('\n'))
await b.close()
