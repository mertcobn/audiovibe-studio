// PM7 screen text check: every window, tab, list and dialog; reports text outside its box or the screen, and text on text.
// Run: pnpm exec vite --port 5310 (this package), then node e2e/screen-text.mjs <out dir> [shots] [only names like this]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire(new URL('../../../../apps/web/package.json', import.meta.url))
let chromium; try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('playwright-core')) }
const OUT = process.argv[2] || '/tmp/pm7-text'; const SHOTS = process.argv[3] === 'shots'; const ONLY = process.argv[4] ?? ''
mkdirSync(OUT, { recursive: true })
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 3700, height: 900 }, deviceScaleFactor: Number(process.env.DPR ?? 1.5) })
const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
await p.goto('http://localhost:5310/'); await p.waitForSelector('.pm7-screen')
const PAGES = { gain: [''], eq: ['1ch', 'in1', 'in2', 'mix', 'mtx'], dyn: ['1ch', 'in1', 'in2', 'mix', 'mtx'], ins: ['1ch', 'i1', 'i2', 'do'], delay: ['12ch', 'in1', 'in2', 'mix', 'mtx', 'point'], to: [''], from: [''], st: [''], dca: ['1ch', 'dca', 'mute'], flow: [''] }
const states = [['selected', {}], ['selected-mix', { selected: 'mix 3' }], ['selected-st', { selected: 'st a' }], ['overview', { view: 'overview' }], ['overview-mix', { view: 'overview', bank: 'mix' }],
  ['meters-out', { ui: { meters: 'OUTPUT' } }], ['meters-inout', { ui: { meters: 'IN/OUT' } }], ['list-meters', { ui: { sub: 'list|meters|c|905|166|118|c' } }], ['list-hpf', { ui: { sub: 'list|hpf|ch 1|670|280|100|c' } }]]
for (const [tab, pages] of Object.entries(PAGES)) for (const page of pages) states.push([`ch-${tab}${page && `-${page}`}`, { ui: { popup: `ch/${tab}${page && `/${page}`}` } }])
for (const [tab, page] of [['eq', '/1ch'], ['dyn', '/1ch'], ['ins', '/1ch'], ['ins', '/i1'], ['delay', '/12ch'], ['from', ''], ['st', ''], ['to', ''], ['flow', '']]) states.push([`mix-${tab}`, { selected: 'mix 3', bank: 'mix', ui: { popup: `ch/${tab}${page}`, sendTo: 'mtx 2' } }])
for (const tab of ['in', 'out', 'dca']) states.push([`meter-${tab}`, { ui: { popup: `meter/${tab}` } }])
const over = (name, popup, sub) => states.push([`sub-${name}`, { ui: { popup, sub } }])
over('scale', 'ch/delay/12ch', 'scale'); over('time', 'ch/delay/12ch', 'time|ch 1'); over('copy', 'ch/to', 'copy|level|ch 1|8'); over('set', 'ch/eq/1ch', 'set|eq|ch 1')
over('dca-in', 'ch/dca/dca', 'choose|dca||0|in'); over('mute-out', 'ch/dca/mute', 'choose|mute||0|out'); over('key', 'ch/dyn/1ch', 'choose|key|ch 1|0|in'); over('keyport', 'ch/dyn/1ch', 'choose|port|ch 1|0'); over('dout', 'ch/ins/1ch', 'choose|dout|ch 1|0')
over('list-type', 'ch/dyn/1ch', 'list|dyn1-type|ch 1|24|358|113|c'); over('list-point', 'ch/delay/12ch', 'list|delay-point|ch 12|942|587|96|c')
states.push(['stereo-to', { stereo: true, ui: { popup: 'ch/to' } }], ['stereo-from', { stereo: true, ui: { popup: 'ch/from' } }], ['lcr', { lcr: true, ui: { popup: 'ch/st' } }], ['mute-safe', { ui: { popup: 'ch/dca/mute', assign: { dca: 0, mute: 12, bySel: true } } }])
for (const type of ['LEGACY COMP', 'DE-ESSER', 'EXPANDER', 'DUCKING']) states.push([`dyn-${type}`, { dyn: type, ui: { popup: 'ch/dyn/1ch' } }], [`selected-${type}`, { dyn: type }])
for (const x of ['in', 'out', 'direct', 'port', 'rec', 'name']) states.push([`patch-${x}`, { ui: { popup: `patch/${x}` } }])
over('name', 'patch/name', 'name|ch 1'); over('name-kbd', 'patch/name', 'name|ch 1|kbd'); over('lib', 'ch/eq/1ch', 'lib|eq|0')
for (const x of ['main', 'settings', 'source', 'cue', 'cueset', 'osc', 'talk', 'groups', 'phones', 'rta', 'eq/monitor.eq.0']) states.push([`mon-${x.replace(/\W.*/, '')}`, { ui: { popup: `monitor/${x}` } }])
states.push(['mon-osc2', { osc: 'SINE WAVE 2CH', ui: { popup: 'monitor/osc' } }], ['mon-burst', { osc: 'BURST NOISE', ui: { popup: 'monitor/osc', oscTab: 3 } }])
over('define-in', 'monitor/source', 'grid|define|0|in'); over('define-out', 'monitor/source', 'grid|define|0|out'); over('define-direct', 'monitor/source', 'grid|define|0|direct'); over('safe', 'monitor/cue', 'grid|safe|0|in'); over('talk', 'monitor/groups', 'grid|talk|0|out')
over('port-in', 'monitor/source', 'port|in|din 1'); over('port-out', 'monitor/cue', 'port|out|cue a l'); over('port-mon', 'monitor/settings', 'port|out|mon a l')
for (const x of ['main', 'config', 'hy', 'hynet', 'net', 'sync', 'clock', 'comp', 'gpi', 'gpi2', 'date', 'maint', 'fcal', 'tcal', 'init', 'pref1', 'pref2', 'pref3', 'pref4', 'bus', 'spin', 'spout', 'keys', 'knobs', 'custom']) states.push([`setup-${x}`, { ui: { popup: `setup/${x}` } }])
over('udk-key', 'setup/keys', 'udk|key|0|0'); over('udk-enc', 'setup/knobs', 'udk|enc|0|1'); over('pass', 'setup/main', 'pass|set'); over('fader-in', 'setup/custom', 'grid|custom|0|in'); over('fader-dca', 'setup/custom', 'grid|custom|0|dca'); over('owner', 'setup/bus', 'grid|owner|2|in')
for (const x of ['menu', 'link', 'linkch', 'copy', 'move', 'default']) states.push([`job-${x}`, { ui: { popup: `job/${x}` } }])
const report = []
for (const [name, set] of states.filter(([n]) => new RegExp(ONLY).test(n))) {
  await p.evaluate((set) => window.__pm7((s) => {
    const { ui, selected, view, bank, stereo, lcr, dyn, osc } = { ui: {}, selected: 'ch 1', view: 'selected', bank: 'in1', ...set }
    s.selected = selected
    Object.assign(s.ui.bays[1], { view, bank, layer: 0, sendKind: stereo || bank === 'in1' ? 'mix' : 'mtx', sendBank: 0 })
    Object.assign(s.ui, { popup: '', sub: '', popupBay: 1, meters: 'INPUT', sendTo: 'mix 1', assign: { dca: 0, mute: 0, bySel: false }, ...ui })
    s.buses.stereo.fill(!!stereo)
    const c = s.channels[0]
    Object.assign(c, { gain: 24, phantom: true, invert: true, gc: true, gcGain: 12 }); c.silk.on = true; c.silk.texture = 5; c.eq.bands[0].bypass = true; c.eq.bands[1].gain = 5; c.eq.bands[2].gain = -8; c.hpf.on = true; c.sends.pre[0] = true; c.sends.level[0] = -10
    for (const x of s.channels) { x.lcr.on = !!lcr; x.delay.ms = 999.98 }
    c.dyn[0].type = dyn ?? 'GATE'; c.dyn[1].type = 'COMP260'; c.dyn[0].on = true
    c.dca[0] = c.muteGroups[0] = true; s.muteGroups[1] = true
    s.osc.mode = osc ?? 'SINE WAVE'; s.talk.input.port = 'OMNI 1'; s.talk.groups[0] = { 'mix 1': true, 'mtx 3': true }; s.monitor.defines[0] = ['ch 1', 'ch 2', 'mix 3', 'st a l', 'st a r', '', '', '']
    s.scene.title = 'Scene'; s.links.of[0] = s.links.of[1] = 0; s.links.of[2] = s.links.of[4] = 1; if (ui.popup?.startsWith('job')) Object.assign(s.ui.job, { picks: 'ch 4|ch 5', from: 'ch 1', step: ui.popup === 'job/copy' ? 'to' : 'from', page: 0, out: false }); s.ui.setup.pick = 'MUTE MASTER|MASTER 1|ON'; s.ui.setup.pass = ['1234', '1234']; s.udk.keys[0][0] = 'MUTE MASTER|MASTER 1|ON'; s.buses.minus[2] = true; s.buses.stereo[1] = true; for (let i = 0; i < 24; i++) s.custom[0][0][i] = i < 20 ? `ch ${i + 1}` : ['dca 1', 'mon a', 'cue b', 'st a'][i - 20]
  }), set)
  await p.waitForTimeout(60)
  const issues = await p.evaluate((n) => {
    const out = []
    const root = document.querySelector('[data-bay-screen="c"]')
    const all = [...root.querySelectorAll('text')].filter((t) => t.textContent.trim() && t.textContent !== '✛')
    // (✛ marks a point on a graph and may stand on its edge) letters without the font's own space above and below
    const info = all.map((t) => { const r = t.getBoundingClientRect(); return { t, x0: r.left, x1: r.right, y0: r.top + r.height * 0.24, y1: r.bottom - r.height * 0.24, txt: t.textContent.trim() } })
      .filter((i) => i.x1 > i.x0 && document.elementsFromPoint((i.x0 + i.x1) / 2, (i.y0 + i.y1) / 2).filter((e) => e.tagName !== 'text' && getComputedStyle(e).fillOpacity !== '0' && getComputedStyle(e).fill !== 'none' && e.tagName === 'path').slice(0, 1).every((e) => e.compareDocumentPosition(i.t) & Node.DOCUMENT_POSITION_FOLLOWING))
    const screen = root.querySelector('.pm7-screen > path').getBoundingClientRect()
    for (const i of info) {
      if (i.x0 < screen.left - 1 || i.x1 > screen.right + 1 || i.y0 < screen.top - 1 || i.y1 > screen.bottom + 1) out.push(`OUTSIDE ${i.txt}`)
      // the box drawn right before the text, in the same group
      const boxes = [...i.t.parentNode.children].filter((e) => e.tagName === 'path' && e.getAttribute('d').endsWith('Z') && getComputedStyle(e).fillOpacity !== '0').map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 6 && (i.x0 + i.x1) / 2 > r.left && (i.x0 + i.x1) / 2 < r.right && (i.y0 + i.y1) / 2 > r.top && (i.y0 + i.y1) / 2 < r.bottom).sort((a, c) => a.width * a.height - c.width * c.height)
      const r = boxes[0]
      if (r && (i.x0 < r.left - 0.4 || i.x1 > r.right + 0.4)) out.push(`OVERFLOW-X ${i.txt} ${(i.x1 - i.x0).toFixed(0)} in ${r.width.toFixed(0)}`)
      else if (r && (i.y0 < r.top - 0.6 || i.y1 > r.bottom + 0.6)) out.push(`OVERFLOW-Y ${i.txt}`)
    }
    for (let a = 0; a < info.length; a++) for (let c = a + 1; c < info.length; c++) {
      const [i, j] = [info[a], info[c]]
      if (Math.min(i.x1, j.x1) - Math.max(i.x0, j.x0) > 1 && Math.min(i.y1, j.y1) - Math.max(i.y0, j.y0) > 1) out.push(`TEXT-ON-TEXT ${i.txt} / ${j.txt}`)
    }
    const bad = all.filter((t) => /NaN|undefined|Infinity/.test(t.textContent)).map((t) => `BAD ${t.textContent}`)
    return [...new Set([...out, ...bad])].map((x) => `${n}: ${x}`)
  }, name)
  report.push(...issues)
  if (SHOTS) {
    const box = await p.evaluate(() => { const r = document.querySelector('[data-bay-screen="c"] .pm7-screen > path').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } })
    await p.screenshot({ path: `${OUT}/${name.replace(/ /g, '_')}.png`, clip: box })
  }
}
await b.close()
writeFileSync(`${OUT}/report${ONLY.replace(/\W/g, '')}.txt`, report.join('\n'))
console.log(`${states.filter(([n]) => new RegExp(ONLY).test(n)).length} screens, ${report.length} issues, ${errs.length} errors`)
if (errs.length) console.log(errs.slice(0, 3).join('\n'))
