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
// two siblings with one key: React may leave the old one on the screen
let at = ''; p.on('console', async (m) => { if (/same key/.test(m.text())) { const screen = at; const key = await m.args()[1]?.jsonValue().catch(() => ''); errs.push(`${screen}: SAME KEY ${key}`) } })
await p.goto('http://localhost:5310/'); await p.waitForSelector('.pm7-screen')
// only the centre screen is drawn: many times faster
await p.evaluate(() => { for (let e = document.querySelector('[data-bay-screen="c"]'); e?.tagName !== 'svg'; e = e.parentElement) for (const x of e.parentElement.children) if (x !== e && !/^(defs|style)$/i.test(x.tagName) && !x.querySelector?.('defs')) x.style.display = 'none' })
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
for (const x of ['main', 'config', 'hy', 'hynet', 'net', 'sync', 'clock', 'comp', 'gpi', 'gpi2', 'pc', 'cc', 'fstart', 'date', 'maint', 'fcal', 'tcal', 'init', 'pref1', 'pref2', 'pref3', 'pref4', 'bus', 'spin', 'spout', 'keys', 'knobs', 'custom']) states.push([`setup-${x}`, { ui: { popup: `setup/${x}` } }])
for (const [n, x] of [['cs', 'io/CS1'], ['m1', 'io/M1'], ['cs-in', 'card/CS1:OMNI/in/0'], ['cs-out', 'card/CS1:OMNIOUT/out/0'], ['cs-aes', 'card/CS1:AES/in/0'], ['ml', 'card/M1:RY1/in/1'], ['da', 'card/M1:RY5/out/0'], ['ae-in', 'card/M1:RY6/in/0'], ['ae-out', 'card/M1:RY6/out/0']]) states.push([`io-${n}`, { ui: { popup: `setup/${x}` } }])
over('io-mode', 'setup/io/M1', 'iomode|M1|1'); over('io-fs', 'setup/io/M1', 'list|iofs|M1:MY1:in|648|307|96|c'); over('io-rate', 'setup/card/M1:RY6/out/0', 'list|iorate|172|251|555|96|c'); states.push(['io-touched', { ui: { popup: 'setup/io/M1', ioDraft: 'M1:RY1,M1:RY2' } }], ['io-leave', { ui: { popup: 'setup/io/M1', over: 'TWINLANe CONFIGURATION|Changes you made have not been applied yet. Do you want to change this screen?|io~leave' } }])
over('cc-set', 'setup/cc', 'udk|cc|0|5'); over('pc-set', 'setup/pc', 'pcset'); over('fs-in', 'setup/fstart', 'grid|start|0|in'); over('udk-key', 'setup/keys', 'udk|key|0|0'); over('udk-enc', 'setup/knobs', 'udk|enc|0|1'); over('pass', 'setup/main', 'pass|set'); over('fader-in', 'setup/custom', 'grid|custom|0|in'); over('fader-dca', 'setup/custom', 'grid|custom|0|dca'); over('owner', 'setup/bus', 'grid|owner|2|in')
// HY SLOT2 with two Rios on the network and a rack that is not there; SAVE/LOAD and CSV; the rest of MAINTENANCE
for (const [n, sub, dt] of [['io', 'dt-io|0'], ['ha', 'dt-ha|0|0'], ['none', 'dt-sel|0', { tab: 'NO ASSIGN' }], ['list', 'dt-sel|5', { tab: 'DEVICE LIST' }], ['types', 'dt-sel|5', { tab: 'SUPPORTED DEVICE', pick: 4 }], ['dvs', 'dt-sel|5', { tab: 'DVS', label: 'DAW' }], ['manual', 'dt-sel|5', { tab: 'MANUAL', label: 'DAW' }], ['setup', 'dt-setup'], ['pin', 'dt-patch|in'], ['pout', 'dt-patch|out']]) states.push([`dante-${n}`, { ui: { popup: 'setup/hy', sub }, dt }])
states.push(['dante-hy', { dt: {}, ui: { popup: 'setup/hy' } }], ['twin-off', { off: [2, 3], ui: { popup: 'setup/config' } }], ['twin-sel', { dt: { pick: 1 }, ui: { popup: 'setup/config', sub: 'tw-sel|4' } }])
for (const [n, popup, sub] of [['list', 'setup/save', ''], ['select', 'setup/save', 'sl-select'], ['name', 'setup/save', 'sl-name'], ['pick', 'setup/save', 'sl-pick'], ['csv', 'setup/csv', ''], ['trim', 'setup/trim', ''], ['log', 'setup/log', ''], ['lic', 'setup/lic', '']]) states.push([`file-${n}`, { files: true, ui: { popup, sub }, fs: n === 'pick' ? { tab: 'PLUG-IN/GEQ', data: 'P5033', load: { name: 'A', type: 'ALL', has: { P5033: [{ no: 1, title: 'song1' }, { no: 2, title: 'song2' }], 'P Q810': [{ no: 1, title: 'x' }], 'P REVX': [{ no: 1, title: 'x' }], GEQ: [{ no: 1, title: 'x' }] } } } : {} }])
for (const [n, popup, sub] of [['mkdir', 'setup/save', 'sl-mkdir'], ['paste', 'setup/save', 'sl-paste'], ['rename', 'setup/save', 'sl-rename'], ['comment', 'setup/save', 'sl-comment'], ['dirs', 'setup/save', ''], ['dirs-csv', 'setup/csv', '']]) states.push([`file-${n}`, { files: true, ui: { popup, sub }, fs: { dir: 'SHOWS/SUMMER TOUR', row: 1, text: 'SHOW1', clip: { name: 'SHOW1.PM7ALL', comment: '', type: 'ALL' } } }])
// a rack set offline and its cards
const CARDS = { 'V2:RY1': 'RY16-ML-SILK', 'V2:RY2': 'RY16-DA', 'V2:RY3': 'RY16-AE', 'V2:MY1': 'MY8-ADDA96', 'V2:HY2': 'HY144-D', 'V3:RY1': 'RY16-AE', 'CS1:MY1': 'MY8-SDI-ED' }
for (const [n, x, sub, ioDraft] of [['m2', 'io/M2', ''], ['m2-touched', 'io/M2', '', 'V2:RY1,V2:RY3'], ['m3', 'io/M3', ''], ['cs', 'io/CS1', ''], ['ry', 'io/M2', 'cs-sel|V2:RY2|RY16-DA|0'], ['my', 'io/M2', 'cs-sel|V2:MY1|BLANK|0'], ['my2', 'io/M2', 'cs-sel|V2:MY1|BLANK|1'], ['hy', 'io/M2', 'cs-sel|V2:HY2|HY144-D|0']]) states.push([`off-${n}`, { off: [2, 3], cards: CARDS, ui: { popup: `setup/${x}`, sub, ioDraft } }])
for (const x of ['menu', 'link', 'linkch', 'copy', 'move', 'default']) states.push([`job-${x}`, { ui: { popup: `job/${x}` } }])
for (const x of ['list', 'safe', 'overlay', 'events', 'focus', 'fade', 'gpi', 'paste', 'focus/bus', 'focus/rack', 'safe/bus', 'safe/rack']) states.push([`scene-${x.replace('/', '-')}`, { ui: { popup: `scene/${x}` } }])
for (const x of ['focus', 'fade', 'gpi', 'play']) states.push([`scenes-${x}`, { sc: { tab: x }, ui: { popup: 'scene/list' } }])
states.push(['scene-store', { ui: { popup: 'store', popupNum: 300 } }], ['scene-open', { sc: { open: 'ch|ha|mix0' }, ui: { popup: 'scene/focus' } }], ['scene-shut', { sc: { open: '!ch|!omix' }, ui: { popup: 'scene/overlay' } }])
over('scene-to', 'scene/paste', 'scenes'); over('event', 'scene/events', 'event'); over('trig', 'scene/events', 'trig|event')
states.push(['over-move', { ui: { popup: 'job/move', over: 'CH MOVE|Applying these changes may cause\\na short audio interruption.\\nContinue?|x' } }], ['store-over', { sc: { overlay: true, title: 'SCENE1' }, ui: { popup: 'store?', popupNum: 2700 } }])
states.push(['over-overlay', { ui: { popup: 'store', over: 'OVERLAY OPTION|You are about to enable "WITH OVERLAY APPLIED" option.\\n\\nIMPORTANT NOTICE:\\nWhen this option is enabled, scene data will be stored with\\nall OVERLAY offset levels that are currently applied.|x' } }])
// the racks: `mount` [type, version, unit], `geq` [type, half], `auto` its size
const PLUGS = [['REV-X', '', 0], ['RupertEQ810', 'DUAL', 6], ['Reverb', '', 9], ['Chorus', '', 16], ['Portico5043', 'DUAL', 20], ['OpenDeck', '', 22]]
const racked = (name, popup, set = {}) => states.push([`rack-${name}`, { mount: PLUGS, ...set, ui: { popup, ...set.ui } }])
for (const x of ['send', 'insert', 'alloc', 'geq', 'rec']) racked(x, `rack/${x}`, { geq: [['31BandGEQ', 0], ['Flex15GEQ', 2], ['8BandPEQ', 5]] })
racked('geq-auto', 'rack/geq', { auto: 32 }); racked('auto', 'rack/auto', { auto: 32 })
for (const tab of ['REVERB', 'DELAY / MOD', 'EQ', 'DYNAMICS', 'SATURATION', 'GEQ / PEQ', 'OUTBOARD']) racked(`mount-${tab.replace(/\W+/g, '')}`, 'ins/0/0', { ui: { sub: 'mount' }, rk: { tab, to: 'ins 0 0 ch 1' } })
racked('mount', 'rack/send', { ui: { sub: 'mount' }, rk: { tab: 'REVERB', to: 'rack' } })
racked('assign', 'rack/send', { ui: { sub: 'assign' }, rk: { pick: 'Reverb', place: 24, to: 'rack' } }); racked('assign-geq', 'rack/geq', { ui: { sub: 'assign' }, rk: { pick: '31BandGEQ', place: 0, to: 'geq 0' } })
racked('ins', 'ins/0/0'); for (const [type, half] of [['31BandGEQ', 0], ['Flex15GEQ', 0], ['8BandPEQ', 0]]) racked(`g-${type}`, 'rack/gunit', { geq: [[type, half], [type, type[0] === '3' ? 2 : 1]], rk: { faders: 0 } })
racked('board', 'ins/0/2', { board: 'ch 1' }); racked('board-st', 'ins/0/2', { board: 'st a', selected: 'st a' }); racked('board-in', 'ins/0/2', { board: 'ch 1', ui: { sub: 'port|in|board 0 0' } }); racked('board-out', 'ins/0/2', { board: 'ch 1', ui: { sub: 'port|out|iout 0 2 ch 1' } })
racked('glink', 'rack/gunit', { geq: [['Flex15GEQ', 0], ['Flex15GEQ', 1]], ui: { sub: 'glink|0' } })
for (const [name, ver] of await p.evaluate(() => window.__pm7Rack.pluginNames())) racked(`p-${name.replace(/ /g, '')}${ver[0] ?? ''}`, 'rack/unit', { mount: [[name, ver, 0]] })
// the blocks of the INSERTs as the other screens show them
const BLOCKS = [['REV-X', 0, 'ins 0 0 ch 1'], ['RupertEQ773', 8, 'ins 0 1 ch 1'], ['U76', 16, 'ins 1 2 ch 1'], ['Stereo Delay', 24, 'ins 0 0 mon a l'], ['MBC4', 32, 'ins 0 0 cue a l'], ['Opt-2A', 40, 'ins 0 0 ph a l']]
for (const x of ['', 'ch/ins/i1', 'ch/ins/1ch', 'monitor/settings', 'monitor/cueset', 'monitor/phones', 'ins/0/0/mon a']) states.push([`filled-${x.split('/')[1] ?? ''}${x.split('/')[2] ?? ''}`, { filled: BLOCKS, ui: { popup: x } }])
// the USB recorder with the songs of the manual's picture
const SONGS = [['44.1kHz.wav', 11, 44.1], ['48kHz.wav', 10, 48], ['88.2kHz.wav', 10, 88.2], ['96kHz.wav', 10, 96]].map(([file, secs, k], i) => ({ id: i + 1, dir: false, path: '/YPE/SONGS/', file, title: file.slice(0, -4), artist: '', secs, format: `WAV 16bit ${k}kHz`, bytes: 1.95e9 / 4, check: true }))
const USB = { items: SONGS, cur: 1, now: 1, pos: 4.2, mode: 'play' }
const LONG = { items: [{ id: 9, dir: true, path: '/YPE/SONGS/', file: 'REHEARSAL', title: 'REHEARSAL', artist: '', secs: 0, format: '', bytes: 0, check: false }, ...SONGS.map((x) => ({ ...x, title: 'A very long title of a song that does not fit into its cell', artist: 'An artist with a rather long name' }))], cur: 2, now: -1, pos: 75, mode: 'rec' }
const LINKED = { items: SONGS.slice(0, 3).map((x, i) => ({ ...x, title: `Song0${i + 1}`, artist: `Artist0${i + 1}` })), cur: 1, now: -1, pos: 0, mode: 'stop' }
states.push(['usb-link', { usb: LINKED, ui: { popup: 'scene/play' } }], ['usb-links', { usb: LINKED, sc: { tab: 'play' }, ui: { popup: 'scene/list' } }])
for (const [name, usb, sub, edit, set] of [['play', USB, '', '', { titles: false, repeat: true, gain: [0, -6], rate: '96kHz' }], ['rec', LONG], ['format', USB, 'recfmt|WAV 16bit|96kHz'], ['in', USB, 'port|rec|0'], ['out', USB, 'port|usb|0'], ['edit', USB, '', 'rec|title'], ['mkdir', USB, '', 'rec|mkdir']])
  states.push([`usb-${name}`, { usb, rec: set, ui: { popup: 'rack/rec', sub: sub ?? '', edit: edit ?? '' } }])
// NAMES=SnareUp2: every channel, bus, DCA and mute group has this name (names hold 8 characters)
const NAMES = process.env.NAMES ?? ''
// SHARD=0/3 … 2/3: run three at once, each its part
const [PART, PARTS] = (process.env.SHARD ?? '0/1').split('/').map(Number)
const todo = states.filter(([n]) => new RegExp(ONLY).test(n)).filter((_, i) => i % PARTS === PART)
const report = []
for (const [name, set] of todo) {
  at = name
  await p.evaluate((usb) => window.__pm7Usb.setState(usb ?? { items: [], cur: -1, now: -1, pos: 0, mode: 'stop' }), set.usb)
  await p.evaluate((set) => window.__pm7((s) => {
    const { ui, sc, selected, view, bank, stereo, lcr, dyn, osc, mount, geq, auto, rk, filled, usb, rec, board, off, cards } = { ui: {}, selected: 'ch 1', view: 'selected', bank: 'in1', ...set }
    s.selected = selected
    Object.assign(s.ui.bays[1], { view, bank, layer: 0, sendKind: stereo || bank === 'in1' ? 'mix' : 'mtx', sendBank: 0 })
    Object.assign(s.ui, { popup: '', sub: '', popupBay: 1, meters: 'INPUT', sendTo: 'mix 1', assign: { dca: 0, mute: 0, bySel: false }, ...ui })
    Object.assign(s.recorder, { titles: true, repeat: false, gain: [0, 0], rate: '48kHz', format: 'WAV 16bit', ...rec }); s.patch.rec = usb ? ['dout 1', 'dout 2'] : ['', '']; s.patch.inputs[72] = usb ? 'USB 1' : ''; s.patch.inputs[73] = usb ? 'USB 2' : ''; s.ui.edit = ui.edit ?? ''; s.ui.rk.typed = 'Song'
    s.racks = off || /^setup\/(io|card)/.test(ui.popup ?? '') ? [1, 2].map((unit) => ({ unit, psuA: true, psuB: true, v48: true })).slice(0, off ? 1 : 2) : []; s.offRacks = off ?? []; s.off222 = off?.slice(1) ?? []; s.offCards = cards ?? {}; s.ui.ioDraft = ui.ioDraft ?? ''
    s.setup.pc = { '1|3': 300 }; s.setup.cc[1] = 'CH1|INSERT2|ON'; s.setup.fstart.on[0] = { 'ch 1': true, 'ch 2': true, 'ch 3': true, 'ch 4': true, 'ch 5': true }; Object.assign(s.ui.midi, { row: 0, no: 0, cc: 0, scene: true, pick: 7, port: 0, bySel: true }); if (ui.popup === 'setup/cc') s.ui.setup.pick = 'CH1|INSERT2|ON'
    s.buses.stereo.fill(!!stereo); s.ui.over = ui.over ?? ''
    const D = window.__pm7Dante
    s.online = !set.dt && !/^dt-/.test(ui.sub ?? '') ? [] : [{ unit: 1, model: 'Rio3224-D3' }, { unit: 2, model: 'Rio3224-D' }]
    s.dante = D.createDante(); D.mountOnline(s, s.online); if (s.online.length) D.mountDevice(s, 2, { model: 'Rio1608-D2', unit: 3, label: '', ins: 16, outs: 8 })
    window.__ins ??= [...s.patch.inputs]; s.patch.inputs = window.__ins.map((p, i) => (s.online.length && i < 16 ? `DANTE ${i + 1}` : p)); s.patch.dante = s.patch.dante.map((p, i) => (s.online.length && i < 16 ? `mix ${i + 1}` : ''))
    s.ui.dt = { ...s.ui.dt, tab: 'DEVICE LIST', pick: 0, label: '', top: 0, left: 0, ...set.dt }
    s.usbFiles = set.files ? [['SHOW1.PM7ALL', 'opening', 'ALL'], ['SHOW2.PM7ALL', '', 'ALL'], ['SCENES.PM7PART', 'act two', 'SCENE'], ['InName.csv', '', 'CSV']].map(([name, comment, type], i) => ({ name, comment, type, stamp: `2026.12.29 23:0${i}`, lock: i === 1, dir: '' })) : []; if (set.fs?.dir) s.usbFiles = [{ name: 'DAY1', comment: '', type: '[DIR]', stamp: '2026.12.29 23:00', lock: false }, ...s.usbFiles].map((f) => ({ ...f, dir: set.fs.dir })); Object.assign(s.ui.fs, { name: 'SHOW1', comment: 'opening', field: 'name', row: 0, tab: 'ALL', data: '', load: null, sort: 'name', dir: '', text: '', clip: null, ...set.fs })
    s.log = set.files ? [{ at: 1.7e12, type: 'INFO', text: 'Control surface started' }, { at: 1.7e12 + 5000, type: 'CAUTION', text: 'I/O rack Y001 Rio3224-D3 lost on HY SLOT2' }] : []
    const time = Date.UTC(2015, 7, 7, 10, 38, 2)
    s.scenes = [[100, 'SCENE1'], [105, 'SCENE1_5'], [110, 'SCENE1_10'], [115, 'SCENE1_15'], [200, 'SCENE2'], [210, 'SCENE2_10'], [220, 'SCENE2_20'], [300, 'SCENE3'], [500, 'SCENE5']].map(([num, title], i) => ({ ...structuredClone(s.scene.set), num, title, comment: `comment ${String(i + 1).padStart(2, '0')}`, protect: i !== 4, data: '{}', time, focusOn: i < 5, gpiOn: i > 1 && i < 7, fadeOn: i > 3, fade: i, playOn: true, song: i < 2 ? '44.1kHz.wav' : '', offset: i / 2, gpi: i ? 'TTTTTTTTTTTTTTTT' : 'TTYY----TTYY----' }))
    Object.assign(s.scene, { cur: 100, sel: 200, title: 'SCENE1' }); s.scene.set.comment = 'comment 01'; s.setup.date.offset = 0
    s.events.list = [{ trig: 'M', what: '' }, { trig: 'I600', what: '' }, { trig: 'T5', what: 'SCENE|100' }]
    s.overlay.on = true; s.overlay.offsets = { 'fader|ch 1': 1, 'send|ch 2|0': -3 }; s.overlay.exclude = { 'ch 1': true }
    Object.assign(s.ui.ev, { draft: ui.sub === 'event' ? 'SCENE' : 'T,0,0,0,0', field: 3 })
    Object.assign(s.ui.sc, { tab: 'comment', sort: 'no', down: false, multi: false, at: 100, open: '', row: 0, col: 0, cell: 'mix 1|ch 2', draft: ui.popup === 'scene/play' ? '{"song":"","offset":0}' : ui.popup === 'scene/gpi' ? 'TTYY----TTYY----' : JSON.stringify({ fade: 0, to: '1'.repeat(230) }), title: 'SCENE1', comment: 'OPENING', to: '100', many: 'SINGLE', pick: 0, ...sc })
    const R = window.__pm7Rack
    s.rack.units = {}; s.rack.geq = {}; s.rack.auto = { ...s.rack.auto, size: 0, ch: [] }
    if (auto) { R.mountAuto(s, auto); s.rack.auto.ch.forEach((x, i) => { x.group = Math.floor((i % 12) / 2) % 5 }); s.rack.auto.ch[0].weight = -17; s.rack.auto.ch[0].src = 'ins 0 0 ch 1' }
    for (const [type, half] of geq ?? []) R.mountGeq(s, half, type, 'geq')
    for (const u of Object.values(s.rack.geq)) if (u.gain.length) [-5, 0, 4.5, 8.5, -6.5, -1].forEach((g, i) => { u.gain[i] = g })
    for (const [type, ver, at] of mount ?? []) R.mountPlug(s, at, type, ver, 'rack')
    for (const [type, at, to] of filled ?? []) R.mountPlug(s, at, type, 'STEREO', to)
    if (s.rack.units[0] && !filled) { s.rack.units[0].src = ['mix 1', 'mix 2']; s.rack.units[0].safe = [true, true]; s.patch.inputs[0] = 'PLUG 1 L'; s.patch.inputsB[0] = 'PLUG 1 R' }
    s.rack.boards = {}; if (board) { R.mountBoard(s, 0, 2, board); s.rack.boards[0].in[0] = 'OMNI 7'; s.patch.outputs[4] = 'iout 0 2 ch 1' }
    s.rack.units = { ...s.rack.units } // a fresh object: the rack keeps its sources by it
    Object.assign(s.ui.rk, { at: 0, gat: 0, side: 0, group: 0, faders: -1, links: 0, top: 0, insTop: 0, geqTop: 0, auSel: 0, auTop: 0, pick: '', ver: '', ...rk })
    const c = s.channels[0]
    Object.assign(c, { gain: 24, phantom: true, invert: true, gc: true, gcGain: 12 }); c.silk.on = true; c.silk.texture = 5; c.eq.bands[0].bypass = true; c.eq.bands[1].gain = 5; c.eq.bands[2].gain = -8; c.hpf.on = true; c.sends.pre[0] = true; c.sends.level[0] = -10
    for (const x of s.channels) { x.lcr.on = !!lcr; x.delay.ms = 999.98 }
    c.dyn[0].type = dyn ?? 'GATE'; c.dyn[1].type = 'COMP260'; c.dyn[0].on = true
    c.dca[0] = c.muteGroups[0] = true; s.muteGroups[1] = true
    s.osc.mode = osc ?? 'SINE WAVE'; s.talk.input.port = 'OMNI 1'; s.talk.groups[0] = { 'mix 1': true, 'mtx 3': true }; s.monitor.defines[0] = ['ch 1', 'ch 2', 'mix 3', 'st a l', 'st a r', '', '', '']
    s.scene.title = 'Scene'; s.links.of[0] = s.links.of[1] = 0; s.links.of[2] = s.links.of[4] = 1; if (ui.popup?.startsWith('job')) Object.assign(s.ui.job, { picks: 'ch 4|ch 5', from: 'ch 1', step: ui.popup === 'job/copy' ? 'to' : 'from', page: 0, out: false }); s.ui.setup.pick = 'MUTE MASTER|MASTER 1|ON'; s.ui.setup.pass = ['1234', '1234']; s.udk.keys[0][0] = 'MUTE MASTER|MASTER 1|ON'; s.buses.minus[2] = true; s.buses.stereo[1] = true; for (let i = 0; i < 24; i++) s.custom[0][0][i] = i < 20 ? `ch ${i + 1}` : ['dca 1', 'mon a', 'cue b', 'st a'][i - 20]
  }), set)
  if (NAMES) await p.evaluate((n) => window.__pm7((s) => { for (const x of [...s.channels, ...s.mixes, ...s.matrices, ...s.stereos, ...s.dcas]) x.name = n; s.muteNames.fill(n) }), NAMES)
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
writeFileSync(`${OUT}/report${ONLY.replace(/\W/g, '')}${PARTS > 1 ? `-${PART}` : ''}.txt`, report.join('\n'))
console.log(`${todo.length} screens, ${report.length} issues, ${errs.length} errors`)
if (errs.length) console.log([...new Set(errs)].slice(0, 40).join('\n'))
