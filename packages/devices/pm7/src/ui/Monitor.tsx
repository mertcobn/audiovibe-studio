// The MONITOR screen and its windows (OM p.162-188): MONITOR, CUE, PHONES, RTA, OSCILLATOR and TALKBACK, in the places of the
// manual's pictures. SURROUND MONITOR and the Dual Console are not part of this console (design: first version).

import { insertCell } from './rackParts'
import { cued } from '../model/cue'
import { busIds, directOn, stereoIds } from '../model/chooser'
import { eqCurve } from '../model/eq'
import { outPortText, portText } from '../model/ports'
import { delayShown } from '../model/screen'
import { CHANNELS, DCAS, OSC_MODES, type Eq, type Pm7State, type Strip } from '../model/state'
import { kindOf, numOf, SELECTABLE, stripOf } from '../model/strips'
import { meterSteps, type Pm7Meters } from '../meters'
import { colorOf } from './colors'
import { blockList, MenuScreen, opt, put, range, ruled, subTabs, tog } from './menuParts'
import { useMeter } from './parts'
import { longName, onColor } from './Screens'
import { Frame, kit, onOff, scale, Seg, type Tools } from './windowParts'

const PLATE = '#47494f'
const SEL = '#3150b4'
const AB = [0, 1] as const
const monAt = (b: number, c: number) => (m: Pm7Meters) => (c === 2 ? m.monC?.[b] : m.mon?.[b * 2 + c]) ?? -Infinity
const cueAt = (b: number, c: number) => (m: Pm7Meters) => (b ? m.cueB : m.cue)?.[c] ?? -Infinity
const extra = (i: number) => (m: Pm7Meters) => m.extra?.[i] ?? -Infinity
const MARK = 'M-9 -3H2V5H-9ZM-6 -7H8V3H4V-5H-6Z'
const bigMark = (t: Tools, x: number, y: number) => <path d={MARK} transform={`translate(${t.x(x, y)} ${t.y(y)}) scale(0.5)`} fill="#eef1f6" pointerEvents="none" />
const lamp = (t: Tools, x: number, y: number, on: boolean, r = 3.4) => <circle key={`${x},${y}`} cx={t.x(x, y)} cy={t.y(y)} r={r * 0.55} fill={on ? '#3ecb86' : '#26282c'} stroke={on ? '#0c5c38' : '#8d95a4'} strokeWidth={0.6} />
/** ASSIGNED under a tab's word. */
const assigned = (t: Tools, x0: number, y0: number, x1: number, y1: number, label: string, on: boolean, lit: boolean, id: string) => (
  <g key={id}>
    {t.btn(x0, y0, x1, y1, '', lit ? 'white' : 'dark', id)}
    <g pointerEvents="none">{t.text((x0 + x1) / 2, y0 + 10, 13.5, label, lit ? 'is-dark is-btn' : 'is-btn')}{t.rect((x0 + x1) / 2 - 31, y1 - 12, (x0 + x1) / 2 + 31, y1 - 3, on ? '#3aa862' : '#26282c', 1)}{t.text((x0 + x1) / 2, y1 - 7.4, 9.6, 'ASSIGNED', on ? '' : 'is-off')}</g>
  </g>
)

// ---- MONITOR (OM p.162)

const OSC_TABS: [string, string[]][] = [
  ['CH1-72', range(72).map((i) => `ch ${i + 1}`)], [`CH73-${CHANNELS}`, range(CHANNELS - 72).map((i) => `ch ${i + 73}`)], ['MIX', busIds('mix')], ['ST/MTRX', [...stereoIds(true), ...busIds('mtx')]],
  ['MON', AB.flatMap((b) => ['l', 'r', 'c'].map((c) => `mon ${'ab'[b]} ${c}`))],
]
const oscGoes = (s: Pm7State, k: number) => OSC_TABS[k][1].some((id) => s.osc.to[id])

function Main({ t }: { t: Tools }) {
  const { s } = t
  const head = (y: number, label: string, x0: number, x1: number) => <g key={label}>{t.rect(x0, y, x1, y + 14, '#8f8f9b', 1.6)}{t.text(x0 + 5, y + 7.4, 13.5, label, 'is-ink is-btn', 'start')}</g>
  const open = (y0: number, y1: number, id: string) => <>{t.btn(10, y0, 48, y1, '', 'dark', id)}{bigMark(t, 28, (y0 + y1) / 2)}</>
  const { monitor, cue, osc, talk } = s
  const field = (x0: number, y0: number, x1: number, y1: number, id: string, mark = true) => <g data-btn={id} role="button" className="pm7-btn">{t.rect(x0, y0, x1, y1, '#0b0c0d', 1.4, '#3a404b', 0.6)}{mark && t.popupMark(x1 - 10, y0 + 7)}</g>
  const two = osc.mode === 'SINE WAVE 2CH'
  const rows = osc.to
  const tab = OSC_TABS[s.ui.oscTab]
  return (
    <MenuScreen t={t}>
      {t.btn(9, 15, 153, 43, 'MONITOR', 'white', 'page|monitor/main', 14)}
      {head(49, 'MONITOR', 8, 1018)}{t.rect(8, 68, 1018, 200, '#2b2c2e', 2)}
      {open(73, 197, 'page|monitor/settings')}
      {t.rect(58, 71, 137, 199, PLATE, 2)}{t.text(97, 81, 13.5, 'DIMMER', 'is-grey')}{t.knob(97, 126, '', '@monitor.dimLevel', { r: 19, value: 27 })}{tog(t, 62, 161, 131, 195, 'ON', 'monitor.dimmer')}
      {t.line([[141, 71], [141, 199]], '#b9bcc2', 0.9)}{t.line([[577, 71], [577, 199]], '#b9bcc2', 0.9)}
      {AB.map((b) => {
        const x = b * 436
        return (
          <g key={b}>
            {t.text(187 + x, 81, 13.5, `MONITOR ${'AB'[b]}`, 'is-grey')}
            {t.field(149 + x, 95, 225 + x, 131, ['CS ID:1', 'KNOB'], { size: 13.5 })}
            {tog(t, 150 + x, 140, 226 + x, 195, ['PHONES', 'LEVEL', 'LINK'], `monitor.link.${b}`, 13.5)}
            {t.rect(237 + x, 74, 425 + x, 195, PLATE, 2)}{t.lines(331 + x, 90, 13.5, ['MONITOR SOURCE', 'SELECT'], 'is-grey')}
            {range(8).map((i) => put(t, 241 + x + (i % 4) * 46.4, 109 + Math.floor(i / 4) * 44, 280 + x + (i % 4) * 46.4, 146 + Math.floor(i / 4) * 44, String(i + 1), `monitor.source.${b}`, i))}
            {t.lines(462 + x, 90, 13.5, ['MONITOR', 'FADER'], 'is-grey')}{t.knob(462 + x, 141, '', `@monitor.fader.${b}`, { r: 19, value: 27 })}
            {tog(t, 507 + x, 73, 573 + x, 118, 'OUTPUT', `monitor.on.${b}`)}
            {field(506 + x, 129, 572 + x, 195, 'page|monitor/settings')}
            {['L', 'R', 'C'].map((c, i) => <g key={c}>{t.text(527 + x + i * 11, 143, 10, c, 'is-plain')}<Seg t={t} x={527 + x + i * 11} y={150} h={36} w={6} steps={meterSteps.coarse} read={monAt(b, i)} /></g>)}
          </g>
        )
      })}
      {head(206, 'CUE', 8, 819)}{t.rect(8, 224, 819, 386, '#2b2c2e', 2)}{open(228, 385, 'page|monitor/cue')}
      {AB.map((b) => {
        const y = b * 85
        const cell = (x: number, title: string, point: string, trim: number) => <g key={title}>{t.text(x, 241 + y, 13.5, title)}{t.text(x, 255 + y, 11, point)}{t.text(x + 33, 268 + y, 10.5, trim.toFixed(2), 'is-plain', 'end')}</g>
        return (
          <g key={b}>
            {t.rect(58, 227 + y, 811, 299 + y, '#333437', 2)}{t.text(61, 235 + y, 13.5, `CUE ${'AB'[b]}`, 'is-grey', 'start')}{t.text(141, 249 + y, 10.5, 'CUE MODE', 'is-grey')}
            {t.btn(62, 258 + y, 141, 296 + y, 'MIX CUE', onOff(cue.mix[b]), `cue-mode|${b}|mix`)}{t.btn(143, 258 + y, 221, 296 + y, 'LAST CUE', onOff(!cue.mix[b]), `cue-mode|${b}|last`)}
            {field(242, 230 + y, 513, 298 + y, 'page|monitor/cue')}
            <g pointerEvents="none">
              {cell(284, 'INPUT', cue.inPoint[b], cue.inTrim[b])}{cell(377, 'DCA', cue.dcaPoint[b], cue.dcaTrim[b])}{cell(469, 'OUTPUT', cue.outPoint[b], cue.outTrim[b])}
              {[331, 421].map((x) => t.line([[x, 238 + y], [x, 292 + y]], '#eef1f6', 1.1))}
              {cue.unity[b] && <>{t.rect(350, 282 + y, 407, 293 + y, '#b9b9bc', 1)}{t.text(378, 287.6 + y, 10, 'UNITY', 'is-dark is-plain')}</>}
            </g>
            {field(532, 230 + y, 586, 298 + y, 'cue-clear|' + b)}
            {['L', 'R'].map((c, i) => <g key={c}>{t.text(554 + i * 11, 249 + y, 10, c, 'is-plain')}<Seg t={t} x={554 + i * 11} y={255 + y} h={36} w={6} steps={meterSteps.coarse} read={cueAt(b, i)} /></g>)}
            {t.text(626, 236 + y, 13.5, 'LEVEL', 'is-grey')}{t.knob(626, 270 + y, '', `@cue.level.${b}`, { r: 16.5, value: 26 })}
            {t.btn(667, 232 + y, 731, 270 + y, ['CLEAR', 'CUE'], 'dark', `cue-clear|${b}`)}{tog(t, 745, 229 + y, 809, 275 + y, 'OUTPUT', `cue.out.${b}`)}
          </g>
        )
      })}
      {head(206, 'PHONES', 828, 915)}{head(206, 'RTA', 924, 1018)}
      {t.rect(828, 224, 915, 386, '#2b2c2e', 2)}{t.rect(924, 224, 1018, 386, '#2b2c2e', 2)}
      {field(831, 230, 904, 382, 'page|monitor/phones')}
      <g pointerEvents="none">{AB.map((b) => <g key={b}>{t.text(867, 239 + b * 76, 13.5, 'AB'[b])}{t.rect(835, 247 + b * 76, 900, 301 + b * 77, '#232425', 1)}{[['MONITOR', 'is-grey'], [s.phones[b].mon, ''], ['CUE', 'is-grey'], [s.phones[b].cue, '']].map(([l, c], i) => t.text(867, 254.5 + i * 13.6 + b * 76, 10.8, l, c))}</g>)}</g>
      {field(927, 230, 1007, 383, 'page|monitor/rta')}
      <g pointerEvents="none">{AB.map((b) => <g key={b}>{t.text(967, 239 + b * 76, 13, `PATCH ${'AB'[b]}`)}{t.rect(931, 248 + b * 76, 1004, 282 + b * 76, '#1d1e20', 1.4)}{t.text(967, 266 + b * 76, 10.8, rtaText(s, b))}</g>)}</g>

      {head(393, 'OSCILLATOR', 8, 1018)}{t.rect(8, 411, 1018, 505, '#2b2c2e', 2)}{open(415, 502, 'page|monitor/osc')}
      {AB.map((b) => (
        <g key={b} opacity={b && !two ? 0.35 : 1}>
          {t.rect(62 + b * 101, 418, 156 + b * 101, 500, PLATE, 2)}
          {two && t.text(75 + b * 101, 431, 9.6, String(b + 1), 'is-grey is-plain')}{t.rect(80 + b * 101, 423, 151 + b * 101, 440, '#0b0c0d', 1)}
          {osc.mode.startsWith('SINE') && (!b || two) && t.text(146 + b * 101, 432, 12, hz(osc.freq[b]), '', 'end')}
          {(!b || two) && t.knob(112 + b * 101, 470, '', `@osc.level.${b}`, { r: 17, value: 25 })}
          <Seg t={t} x={145 + b * 101} y={451} h={37} w={6} steps={meterSteps.coarse} read={b && !two ? () => -Infinity : extra(2 + b)} />
        </g>
      ))}
      {OSC_MODES.map((m, i) => <g key={m}>{lamp(t, 271, 430 + i * 18, osc.mode === m)}{t.text(278, 431 + i * 18, 10.8, m, 'is-grey is-plain', 'start')}{t.line([[[338, 356, 338, 349][i], 431 + i * 18], [366, 431 + i * 18]], '#8d95a4', 0.6)}</g>)}
      {t.line([[366, 431], [366, 485]], '#8d95a4', 0.6)}{t.line([[366, 458], [374, 458]], '#8d95a4', 0.6)}
      {t.btn(374, 440, 411, 477, '', 'dark', 'osc-mode|')}<path d={`M${t.x(388, 456)} ${t.y(455)}h5l-2.5 -4ZM${t.x(388, 461)} ${t.y(461)}h5l-2.5 4Z`} fill="#eef1f6" pointerEvents="none" />
      {t.rect(417, 418, 936, 501, PLATE, 2)}
      {[0, 1, 4, 2, 3].map((k, i) => assigned(t, 421 + (i % 3) * 100.4, 422 + Math.floor(i / 3) * 40, 516 + (i % 3) * 100.4, 457 + Math.floor(i / 3) * 40, OSC_TABS[k][0], oscGoes(s, k), s.ui.oscTab === k, `osc-tab|${k}`))}
      {field(724, 421, 929, 497, 'page|monitor/osc')}{t.text(826, 429, 11, 'ASSIGN', 'is-plain')}
      <g pointerEvents="none">
        {t.text(726, 442, 11, s.ui.oscTab < 2 ? 'CH' : s.ui.oscTab === 2 ? 'MIX' : s.ui.oscTab === 4 ? 'MON' : 'ST', '', 'start')}
        {(s.ui.oscTab === 3 ? [stereoIds(true), busIds('mtx').slice(0, 12), busIds('mtx').slice(12)] : s.ui.oscTab === 4 ? [tab[1].slice(0, 3), tab[1].slice(3)] : range(Math.ceil(tab[1].length / 12)).map((r) => tab[1].slice(r * 12, r * 12 + 12))).map((ids, r) => (
          <g key={ids[0]}>
            {t.text(790, 442 + r * 10, 11, s.ui.oscTab === 4 ? 'AB'[r] : s.ui.oscTab === 3 && !r ? 'A, B' : `${numOf(ids[0]) + 1}- ${numOf(ids.at(-1)!) + 1}`, '', 'end')}
            {ids.map((id, i) => lamp(t, 801 + i * 10 + Math.floor(i / 4) * 3, 442 + r * 10, !!rows[id], 3.8))}
          </g>
        ))}
      </g>
      {tog(t, 943, 414, 1008, 463, 'OUTPUT', 'osc.on')}

      {head(511, 'TALKBACK', 8, 1018)}{t.rect(8, 529, 1018, 613, '#2b2c2e', 2)}{open(533, 611, 'page|monitor/talk')}
      {t.text(114, 541, 13, 'TALKBACK IN', 'is-grey')}{t.text(128, 551, 10.8, 'A.GAIN', 'is-grey')}
      {flags(t, 85, monitor.talkback48, talk.invert)}{t.knob(128, 580, '', '@talk.gain', { r: 17, value: 26 })}<Seg t={t} x={162} y={562} h={37} w={6} steps={meterSteps.coarse} read={extra(0)} />
      {t.text(328, 541, 13, 'INPUT TO TALKBACK', 'is-grey')}{field(233, 557, 311, 602, 'port-in|tb')}{t.text(272, 580, 13, portText(talk.input.port))}{t.line([[317, 555], [317, 606]], '#b9bcc2', 0.9)}
      {talk.input.port && <>{t.text(384, 551, 10.8, 'A.GAIN', 'is-grey')}{flags(t, 341, talk.input.phantom, talk.input.invert)}{t.knob(384, 580, '', '@talk.input.gain', { r: 17, value: 26 })}<Seg t={t} x={418} y={562} h={37} w={6} steps={meterSteps.coarse} read={extra(1)} /></>}
      {t.rect(551, 536, 922, 609, PLATE, 2)}{t.text(738, 547, 13.5, 'TALK GROUPS', 'is-grey')}
      {range(8).map((i) => put(t, 555 + i * 46.2, 568, 594 + i * 46.2, 605, String(i + 1), 'talk.group', i))}
      {tog(t, 932, 532, 1009, 588, ['TALKBACK', 'ON'], 'monitor.talkback')}
    </MenuScreen>
  )
}
const flags = (t: Tools, x: number, phantom: boolean, invert: boolean) => <>{t.rect(x - 16, 559, x + 15, 571, phantom ? '#e2402f' : '#26282c', 1)}{t.text(x, 565.4, 9.6, '+48V', phantom ? 'is-plain' : 'is-off is-plain')}{t.rect(x - 16, 574, x + 15, 586, invert ? '#e2562f' : '#26282c', 1)}{t.text(x, 580.4, 10.5, 'Ø', invert ? '' : 'is-off')}</>
const hz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 1 : 2)}kHz` : `${Math.round(f)}Hz`)
const idText = (id: string) => (kindOf(id) === 'st' && /[lr]$/.test(id) ? `STEREO ${id.slice(3).replace(' ', '').toUpperCase()}` : /^(ch|mix|mtx) /.test(id) ? longName(id) : portText(id))
const rtaText = (s: Pm7State, b: number) => (s.rta.cue !== 'OFF' ? `${s.rta.cue}${'LR'[b]}` : idText(s.rta.src[b]))

// ---- MONITOR SETTINGS, MONITOR SOURCE (OM p.163-165)

const MON_TABS: [string, string[]][] = [['monitor/settings', ['MONITOR', 'SETTINGS']], ['monitor/source', ['MONITOR', 'SOURCE']]]
/** A small graph of an EQ, opening its window. */
const eqField = (t: Tools, x: number, y: number, path: string) => {
  const eq = getEq(t.s, path)
  return (
    <g data-btn={`page|monitor/eq/${path}`} role="button" className="pm7-btn">
      {t.rect(x, y, x + 80, y + 39, '#0b0c0d', 1.4, '#3a404b', 0.6)}{[0.233, 0.566, 0.9].map((a) => <g key={a}>{t.line([[x + 2 + a * 76, y + 3], [x + 2 + a * 76, y + 36]], '#2f3236', 0.6)}</g>)}
      {t.line(curve(eq, 33).map(([a, v]) => [x + 2 + a * 76, y + 20 - v * 16]), '#63dfb2', 1)}
      {t.rect(x + 2, y + 2, x + 13, y + 13, '#2b2d31', 1, '#8d8f94', 0.6)}{t.text(x + 7.5, y + 8, 9.5, 'P')}
    </g>
  )
}
const getEq = (s: Pm7State, path: string): Eq => (path.startsWith('cue') ? s.cue : s.monitor).eq[Number(path.at(-1))]
/** 0…1 along the graph and −1…1 up it. */
const curve = (eq: Eq, n: number, most = 20): [number, number][] => {
  const off = { on: false, freq: 20, slope: 12 }
  const freqs = range(n).map((i) => 20 * 1000 ** (i / (n - 1)))
  return eqCurve({ eq, hpf: off, lpf: off } as Strip, freqs).map((v, i) => [i / (n - 1), Math.max(-1, Math.min(1, v / most))])
}
const meters = (t: Tools, x: number, y: number, read: (c: number) => (m: Pm7Meters) => number, marks = false) => <g>{[0, 1, 2].map((c) => <g key={c}>{t.text(x + c * 34, y, 10, 'LRC'[c], 'is-grey is-plain')}<Seg t={t} x={x + c * 34} y={y + 8} h={73} w={10} steps={meterSteps.coarse} read={read(c)} /></g>)}{marks && [17, 85].map((d) => <g key={d}>{[0, -6, -12, -18, -30, -60].map((v) => t.text(x + d, y + 11 + (meterSteps.coarse.indexOf(v) + 0.2) * 6.1, 9.4, v ? String(v) : 'OVER', 'is-grey is-plain'))}</g>)}</g>
const outField = (t: Tools, x0: number, y0: number, x1: number, y1: number, src: string) => t.field(x0, y0, x1, y1, outPortText(t.s, src), { id: `port-out|${src}`, size: 13.5 })

function Settings({ t }: { t: Tools }) {
  const { s } = t
  const { monitor } = s
  const plate = (x0: number, y0: number, x1: number, y1: number, c = '#3f4147') => t.rect(x0, y0, x1, y1, c, 2)
  return (
    <Frame t={t} title="MONITOR" y1={602}>
      {t.rect(3, 45, 1024, 83, '#17181a')}{subTabs(t, MON_TABS, 'monitor/settings', 50, 93, 110)}{t.rect(8, 90, 1018, 599, '#303134', 2)}
      {t.text(507, 104, 16, 'MONITOR A', 'is-grey')}{t.text(507, 586, 16, 'MONITOR B', 'is-grey')}{t.line([[8, 345], [1018, 345]], '#b9bcc2', 1.2)}
      {AB.map((b) => {
        const y = b * 241
        const eqY = b ? 510 : 117
        const patchY = b ? 427 : 187
        return (
          <g key={b}>
            {plate(14, 118 + y, 158, 327 + y)}{t.text(86, 126 + y, 13.5, 'SOURCE SELECT', 'is-grey')}
            {range(8).map((i) => put(t, 19 + Math.floor(i / 4) * 72, 145 + y + (i % 4) * 48, 82 + Math.floor(i / 4) * 72, 183 + y + (i % 4) * 48, ['DEFINE', String(i + 1)], `monitor.source.${b}`, i, 13))}
            {plate(166, 118 + y, 249, 327 + y)}{t.lines(208, 133 + y, 13.5, ['MONITOR', 'DELAY'], 'is-grey')}{s.ui.delayScale !== 'msec' && t.text(208, 173 + y, 11, `${monitor.delay[b].ms.toFixed(2)}ms`)}
            {t.knob(208, 223 + y, '', `@monitor.delay.${b}.ms`, { r: 19, value: 0 })}{t.text(208, 247 + y, 11, delayShown(s, monitor.delay[b].ms), 'is-plain')}{t.text(208, 258 + y, 10.5, s.ui.delayScale === 'msec' ? 'ms' : s.ui.delayScale, 'is-grey is-plain')}{tog(t, 170, 288 + y, 244, 326 + y, 'ON', `monitor.delay.${b}.on`)}
            {plate(257, b ? 422 : 119, 374, b ? 572 : 263)}{tog(t, 262, 122 + b * 313, 369, 161 + b * 313, ['CUE', 'INTERRUPT'], `monitor.interrupt.${b}`)}{meters(t, 274, 173 + b * 313, (c) => monAt(b, c), true)}
            {plate(382, 118 + y, 470, 327 + y)}{t.lines(426, 133 + y, 13.5, ['MONITOR', 'OUT MODE'], 'is-grey')}{opt(t, 387, 189 + y, 466, 230 + y, `monitor.outMode.${b}`, monitor.outMode[b].startsWith('LR+C') ? ['LR+C', 'DOWNMIX'] : monitor.outMode[b], 13.5)}{t.text(426, 283 + y, 10.8, 'CENTER CH', 'is-grey')}{tog(t, 388, 290 + y, 463, 328 + y, 'ON', `monitor.center.${b}`)}
            {plate(479, 118 + y, 652, 331 + y)}{t.text(510, 126 + y, 13.5, 'INSERT', 'is-grey')}{tog(t, 572, 132 + y, 646, 171 + y, 'ON', `monitor.insert.${b}`)}{t.text(487, 175 + y, 10.5, 'LR', 'is-grey', 'start')}{insertCell(t, `mon ${'ab'[b]}`, 0, 0, 483, 180 + y, 647, 271 + y)}{t.text(487, 280 + y, 10.5, 'C', 'is-grey', 'start')}{insertCell(t, `mon ${'ab'[b]} c`, 0, 0, 483, 286 + y, 647, 328 + y)}
            {plate(660, eqY, 838, eqY + 63)}{t.text(749, eqY + 9, 13.5, 'EQ', 'is-grey')}{eqField(t, 665, eqY + 18, `monitor.eq.${b}`)}{tog(t, 759, eqY + 18, 833, eqY + 57, 'ON', `monitor.eq.${b}.on`)}
            {plate(660, patchY, 1007, patchY + 74)}{t.text(833, patchY + 9, 13.5, 'OUTPUT PATCH', 'is-grey')}{['l', 'r', 'c'].map((c, i) => <g key={c}>{t.text(719 + i * 115, patchY + 24, 10.5, c.toUpperCase(), 'is-grey')}{outField(t, 664 + i * 115, patchY + 32, 774 + i * 115, patchY + 71, `mon ${'ab'[b]} ${c}`)}</g>)}
            {plate(868, b ? 358 : 270, 1007, b ? 420 : 332)}{t.lines(873 + 31, b ? 388 : 299, 13.5, ['MONITOR', 'FADER'], 'is-grey')}{t.knob(973, b ? 383 : 296, '', `@monitor.fader.${b}`, { r: 19, value: 26 })}
            {tog(t, 933, b ? 552 : 92, 1014, b ? 597 : 139, 'OUTPUT', `monitor.on.${b}`)}
          </g>
        )
      })}
      {t.rect(259, 270, 377, 420, '#1f2022', 2)}{t.lines(317, 292, 13.5, ['DIMMER', 'ON CUE'], 'is-grey')}{t.knob(317, 344, '', '@monitor.dimCue', { r: 19, value: 27 })}
      {AB.map((b) => { const on = cued(s, (b + 1) as 1 | 2).length > 0; return <g key={b}>{t.text(272 + b * 51, 404, 10.5, 'AB'[b], 'is-grey')}{t.rect(280 + b * 51, 398, 312 + b * 51, 410, on ? '#ecdfb9' : '#0f1011', 1)}{t.text(296 + b * 51, 404.4, 10, 'ON', on ? 'is-dark is-plain' : 'is-plain')}</g> })}
      {t.rect(660, 270, 862, 420, '#1f2022', 2)}{t.line([[761, 274], [761, 416]], '#3f4147', 1)}{t.text(712, 285, 13.5, 'DIMMER', 'is-grey')}{t.knob(712, 322, '', '@monitor.dimLevel', { r: 19, value: 27 })}{tog(t, 675, 369, 749, 408, 'ON', 'monitor.dimmer')}
      {t.lines(808, 292, 13.5, ['DIMMER', 'ON TALKBACK'], 'is-grey')}{t.knob(808, 344, '', '@monitor.dimTalk', { r: 19, value: 27 })}{t.rect(792, 398, 824, 410, monitor.talkback ? '#ecdfb9' : '#0f1011', 1)}{t.text(808, 404.4, 10, 'ON', monitor.talkback ? 'is-dark is-plain' : 'is-plain')}
    </Frame>
  )
}
/** Two columns of four DEFINE fields: monitor sources, talk groups. */
function Defines({ t, title, tabs, now, lists, press, more }: { t: Tools; title: string; tabs: [string, string[]][]; now: string; lists: string[][]; press: (i: number) => string; more?: boolean }) {
  const { s } = t
  return (
    <Frame t={t} title={title} y1={602}>
      {t.rect(3, 45, 1024, 83, '#17181a')}{subTabs(t, tabs, now, 50, 93, 110)}{t.line([[515, 92], [515, 594]], '#b9bcc2', 1.2)}
      {range(8).map((i) => {
        const x = i < 4 ? 0 : 511
        const y = 104 + (i % 4) * 127
        const all = lists[i]
        return (
          <g key={i}>
            {i % 4 > 0 && t.line([[12 + x, y - 15], [508 + x, y - 15]], '#b9bcc2', 0.9)}
            {t.lines(53 + x, y + 48, 13, ['DEFINE', String(i + 1)], 'is-grey')}
            <g data-btn={press(i)} role="button" className="pm7-btn">
              {t.rect(102 + x, y, 501 + x, y + 99, '#303134', 2, '#5b5f66', 0.8)}{t.popupMark(494 + x, y + 7)}
              {range(8).map((k) => {
                const id = more && k === 7 && all.length > 8 ? '' : all[k] ?? ''
                const [x0, y0] = [108 + x + (k % 4) * 96, y + 4 + Math.floor(k / 4) * 46]
                if (more && k === 7 && all.length > 8) return t.text(x0 + 43, y0 + 32, 13, '.........')
                return <g key={k}>{t.rect(x0, y0, x0 + 90, y0 + 42, '#0e0f10', 1.4)}{id && t.lines(x0 + 45, y0 + 21, 13.5, sourceText(s, id), '', 84)}</g>
              })}
            </g>
          </g>
        )
      })}
    </Frame>
  )
}
const sourceText = (s: Pm7State, id: string): string[] => (id === 'tb' ? ['TB', ''] : id.startsWith('din') ? [`D.IN ${numOf(id) + 1}`, ''] : kindOf(id) === 'st' ? [`ST${id.slice(3).toUpperCase()}`, stripOf(s, id.replace(/ [lr]$/, ''))?.name ?? ''] : [longName(id), stripOf(s, id)?.name ?? ''])

// ---- the windows that choose strips (chooser.ts)

const nameBox = (t: Tools, id: string, x: number, y: number, on: boolean, press: string, { w = 79, h = 33, icons = true }: { w?: number; h?: number; icons?: boolean } = {}) => {
  const c = stripOf(t.s, id.replace(/ [lr]$/, ''))
  const tint = colorOf(c?.color ?? 'OFF').screen
  const side = /^st . [lr]$/.test(id)
  const ink = on ? onColor(c?.color ?? '') : ''
  return side || id.startsWith('mon')
    ? <g key={id} data-btn={press} role="button" className="pm7-btn">{t.rect(x, y, x + w, y + h, on ? (side ? tint : SEL) : '#16181c', 0, '#3a404b', 0.5)}{t.rect(x, y + h - 3, x + w, y + h, side ? tint : '#eaeae1')}{t.text(x + 3, y + 8, 12.5, side ? `ST${id.slice(3).toUpperCase()}` : `MON ${id.slice(4).toUpperCase()}`, ink, 'start')}{side && t.text(x + 3, y + 21, 12.5, c?.name ?? '', ink, 'start', w - 6)}</g>
    : t.name(x, y, id, { w, h, id: press, on, tint: icons ? undefined : tint })
}
/** Channels or buses in rows of twelve, as every one of these windows shows them. */
export function StripGrid({ t, page, has, press, sides, talkback, y = 0 }: { t: Tools; page: string; has: (id: string) => boolean; press: (id: string) => string; sides?: boolean; talkback?: boolean; y?: number }) {
  const box = (id: string, i: number, y0: number, pitch: number) => nameBox(t, id, 6 + (i % 12) * 84, y0 + Math.floor(i / 12) * pitch, has(id), press(id))
  if (page === 'in') return <g>{ruled(t, 100 + y, `CH 1-${CHANNELS}`)}{range(CHANNELS).map((i) => box(`ch ${i + 1}`, i, 110 + y, 41))}</g>
  if (page === 'dca') return <g>{ruled(t, 100 + y, 'DCA')}{range(DCAS).map((i) => box(`dca ${i + 1}`, i, 110 + y, 41))}{ruled(t, 223 + y, 'MONITOR', 6, 168)}{['mon a', 'mon b'].map((id, i) => box(id, i, 234 + y, 41))}{ruled(t, 223 + y, 'CUE', 258, 420)}{['cue a', 'cue b'].map((id, i) => box(id, i + 3, 234 + y, 41))}</g>
  return (
    <g>
      {ruled(t, 100 + y, 'MIX')}{busIds('mix').map((id, i) => box(id, i, 110 + y, 41))}
      {ruled(t, 387 + y, 'STEREO', 6, sides ? 337 : 168)}{stereoIds(sides).map((id, i) => box(id, i, 398 + y, 41))}
      {talkback && <>{ruled(t, 387 + y, 'TALKBACK', 475, 636)}<g data-btn={press('tb')} role="button" className="pm7-btn">{t.rect(516, 398, 595, 431, has('tb') ? SEL : '#16181c', 0, '#3a404b', 0.5)}{t.rect(516, 428, 595, 431, '#eaeae1')}{t.text(519, 407, 12.5, 'TALKBACK', '', 'start')}</g></>}
      {ruled(t, 469 + y, 'MATRIX')}{busIds('mtx').map((id, i) => box(id, i, 480 + y, 41))}
    </g>
  )
}
const LRC = ['L', 'R', 'C']
export function DirectIn({ t, n }: { t: Tools; n: number }) {
  const { s } = t
  return (
    <g>
      {t.text(515, 101, 13.5, 'DIRECT MONITOR IN', 'is-grey')}{t.line([[515, 128], [515, 594]], '#b9bcc2', 1.2)}
      {range(16).map((i) => {
        const x = i < 8 ? 0 : 510
        const y = 130 + (i % 8) * 60
        const d = s.monitor.directIn[i]
        return (
          <g key={i}>
            {t.btn(17 + x, y, 98 + x, y + 40, ['DIRECT IN', String(i + 1)], onOff(directOn(s, n, i)), `chosen|din ${i + 1}`, 13)}
            {t.line([[107 + x, y + 20], [118 + x, y + 20]], '#9b9ea6', 2)}{t.line([[116 + x, y + 14], [124 + x, y + 20], [116 + x, y + 26]], 'none', 0, '#9b9ea6')}
            {t.field(133 + x, y, 272 + x, y + 41, portText(d.port), { id: `port-in|din ${i + 1}`, size: 13.5 })}
            {LRC.map((c, k) => put(t, 287 + x + k * 73, y, 357 + x + k * 73, y + 41, c, `monitor.directIn.${i}.side`, c))}
          </g>
        )
      })}
    </g>
  )
}

// ---- CUE, CUE SETTINGS (OM p.172-174)

function Cue({ t }: { t: Tools }) {
  const { s } = t
  const { cue } = s
  const kinds = (b: 1 | 2) => { const list = cued(s, b); const n = SELECTABLE.length; return [list.some((i) => i < CHANNELS), list.some((i) => i >= n), list.some((i) => i >= CHANNELS && i < n)] }
  const safeIn = s.channels.some((c) => c.soloSafe)
  const safeOut = [...s.mixes, ...s.matrices, ...s.stereos].some((c) => c.soloSafe)
  return (
    <Frame t={t} title="CUE" y1={602}>
      {t.btn(27, 73, 105, 112, ['CUE', 'SETTINGS'], 'dark', 'page|monitor/cueset')}{t.popupMark(97, 80)}
      {t.rect(9, 242, 62, 290, '#303134', 2)}{t.text(35, 254, 13.5, 'SOLO', 'is-grey')}{t.btn(68, 242, 132, 279, 'ON', onOff(cue.solo), 'solo|')}
      {t.rect(13, 295, 129, 380, '#3a3c41', 2)}{t.btn(33, 302, 109, 339, ['SOLO', 'SAFE'], 'dark', 'choose-in|safe|0|in')}{t.popupMark(101, 309)}{lamp(t, 35, 354, safeIn)}{t.text(41, 354, 10.8, 'INPUT', 'is-grey is-plain', 'start')}{lamp(t, 35, 370, safeOut)}{t.text(41, 370, 10.8, 'OUTPUT', 'is-grey is-plain', 'start')}
      {t.rect(140, 48, 1018, 597, '#303134', 2)}{t.text(544, 61, 16, 'CUE A', 'is-grey')}{t.text(544, 582, 16, 'CUE B', 'is-grey')}{t.line([[140, 320], [1018, 320]], '#b9bcc2', 1.2)}
      {AB.map((b) => {
        const y = b * 258
        const on = kinds((b + 1) as 1 | 2)
        const modeY = b ? 500 : 75
        const patchY = b ? 412 : 149
        const col = (x: number, title: string, path: string, label: string[], trim: string, name: string) => <g key={title}>{t.text(x, 84 + y, 13.5, title, 'is-grey')}{t.text(x, 103 + y, 10.8, 'POINT', 'is-grey')}{opt(t, x - 38, 109 + y, x + 38, 147 + y, `${path}.${b}`, label, 13.5)}{t.text(x, 202 + y, 10.8, name, 'is-grey')}{t.knob(x, 231 + y, '', `@cue.${trim}.${b}`, { r: 19, value: 26 })}</g>
        const words = (v: string) => { const i = v.indexOf(' '); return i < 0 ? [v] : [v.slice(0, i), v.slice(i + 1)] }
        return (
          <g key={b}>
            {t.text(198, 82 + y, 13.5, 'CUE MODE', 'is-grey')}{t.btn(151, 93 + y, 245, 131 + y, 'MIX CUE', onOff(cue.mix[b]), `cue-mode|${b}|mix`)}{t.btn(151, 133 + y, 245, 171 + y, 'LAST CUE', onOff(!cue.mix[b]), `cue-mode|${b}|last`)}
            {t.rect(255, 74 + y, 511, 309 + y, '#46484e', 2)}
            {col(298, 'INPUT', 'cue.inPoint', words(cue.inPoint[b]), 'inTrim', 'PFL TRIM')}{col(384, 'DCA', 'cue.dcaPoint', words(cue.dcaPoint[b]), 'dcaTrim', 'DCA TRIM')}{col(469, 'OUTPUT', 'cue.outPoint', [cue.outPoint[b]], 'outTrim', 'PFL TRIM')}
            {[341, 426].map((x) => t.line([[x, 80 + y], [x, 304 + y]], '#b9bcc2', 0.8))}
            {tog(t, 261, 155 + y, 337, 190 + y, ['FOLLOW', 'PAN'], `cue.followPan.${b}`)}{tog(t, 346, 268 + y, 422, 304 + y, 'UNITY', `cue.unity.${b}`)}
            {[0, 1].map((c) => <g key={c}>{t.text(530 + c * 35, 183 + y, 12.5, 'LR'[c], 'is-grey')}<Seg t={t} x={530 + c * 35} y={191 + y} h={105} w={10} read={cueAt(b, c)} /></g>)}{scale(t, 547, 191 + y, 105, meterSteps.fine, 10, 7)}
            {t.rect(579, 74 + y, 760, 238 + y, '#3f4147', 2)}{t.text(669, 84 + y, 13.5, 'INSERT', 'is-grey')}{tog(t, 678, 98 + y, 751, 133 + y, 'ON', `cue.insert.${b}`)}{insertCell(t, `cue ${'ab'[b]}`, 0, 0, 588, 142 + y, 752, 231 + y)}
            {t.rect(579, 244 + y, 760, 309 + y, '#3f4147', 2)}{t.text(669, 254 + y, 13.5, 'EQ', 'is-grey')}{eqField(t, 586, 266 + y, `cue.eq.${b}`)}{tog(t, 678, 267 + y, 751, 304 + y, 'ON', `cue.eq.${b}.on`)}
            {t.rect(764, modeY, 917, modeY + 67, '#3f4147', 2)}{t.text(840, modeY + 9, 13.5, 'CUE OUT MODE', 'is-grey')}{opt(t, 805, modeY + 22, 877, modeY + 61, `cue.outMode.${b}`, cue.outMode[b], 13.5)}
            {t.rect(767, patchY, 1009, patchY + 80, '#3f4147', 2)}{t.text(883, patchY + 10, 13.5, 'OUTPUT PATCH', 'is-grey')}{['l', 'r'].map((c, i) => <g key={c}>{t.text(828 + i * 116, patchY + 27, 10.5, c.toUpperCase(), 'is-grey')}{outField(t, 776 + i * 116, patchY + 34, 886 + i * 116, patchY + 74, `cue ${'ab'[b]} ${c}`)}</g>)}
            {t.text(797, (b ? 343 : 246), 11, 'LEVEL', 'is-grey')}{t.knob(797, b ? 372 : 275, '', `@cue.level.${b}`, { r: 19, value: 26 })}
            {t.rect(836, 236 + (b ? 97 : 0), 1009, 309 + (b ? 97 : 0), '#3f4147', 2)}{t.text(923, 246 + (b ? 97 : 0), 13.5, 'ACTIVE CUE', 'is-grey')}{['INPUT', 'DCA', 'OUTPUT'].map((k, i) => <g key={k}>{lamp(t, 847, (b ? 366 : 269) + i * 14, on[i])}{t.text(854, (b ? 366 : 269) + i * 14, 10.8, k, 'is-grey is-plain', 'start')}</g>)}{t.btn(924, 264 + (b ? 97 : 0), 1002, 303 + (b ? 97 : 0), ['CLEAR', 'CUE'], 'dark', `cue-clear|${b}`)}
            {tog(t, 931, b ? 555 : 51, 1013, b ? 591 : 87, 'OUTPUT', `cue.out.${b}`)}
          </g>
        )
      })}
    </Frame>
  )
}
const CUE_IN = range(CHANNELS / 12).map((i) => `CH ${i * 12 + 1}-${i * 12 + 12}`)
const CUE_OUT = [...range(5).map((i) => `MIX ${i * 12 + 1}-${i * 12 + 12}`), 'MTRX 1-12', 'MTRX 13-24', 'STEREO', 'DCA 1-12', `DCA 13-${DCAS}`]
const outBlock = (i: number) => (i < 5 ? range(12).map((k) => `mix ${i * 12 + k + 1}`) : i < 7 ? range(12).map((k) => `mtx ${(i - 5) * 12 + k + 1}`) : i === 7 ? ['st a', 'st b'] : range(12).map((k) => `dca ${(i - 8) * 12 + k + 1}`))
function CueSettings({ t }: { t: Tools }) {
  const { s } = t
  const { dest } = s.cue
  const index = (id: string) => (kindOf(id) === 'dca' ? SELECTABLE.length + numOf(id) : SELECTABLE.indexOf(id))
  return (
    <Frame t={t} title="CUE SETTINGS" y1={602}>
      {(['in', 'out'] as const).map((side, k) => {
        const x = k * 518
        const at = s.ui.cueTop[k]
        const ids = k ? outBlock(at) : range(12).map((i) => `ch ${at * 12 + i + 1}`)
        const part = k ? dest.slice(CHANNELS) : dest.slice(0, CHANNELS)
        return (
          <g key={side}>
            {t.rect(9 + x, 57, 497 + x, 593, '#303134', 2)}{t.text(14 + x, 81, 13.5, `${k ? 'OUTPUT' : 'INPUT'} CUE`, 'is-grey', 'start')}
            {blockList(t, 19 + x, 149 + x, 134, k ? 38.4 : 38.4, k ? CUE_OUT : CUE_IN, at, (i) => `cue-page|${side}|${i}`)}{t.knob(48 + x, 565, '', `cuetop-${k}`, { r: 19, value: 0 })}
            {AB.map((b) => {
              const all = part.every((v) => v & (1 << b))
              const some = part.some((v) => v & (1 << b))
              return <g key={b}>{t.rect(349 + x + b * 72, 70, 419 + x + b * 72, 89, '#46484e')}{t.text(384 + x + b * 72, 79, 12.5, 'AB'[b], 'is-grey')}{t.rect(349 + x + b * 72, 91, 419 + x + b * 72, 128, '#46484e')}{t.btn(352 + x + b * 72, 95, 415 + x + b * 72, 124, all || !some ? 'ALL' : '•••', all ? 'light' : some ? 'teal' : 'off', `cue-all|${side}|${b}`)}</g>
            })}
            {ids.map((id, i) => {
              const y = 131 + i * 38
              const n = index(id)
              return (
                <g key={id}>
                  {kindOf(id) === 'dca' ? <g>{t.rect(162 + x, y, 342 + x, y + 33, '#16181c', 0, '#3a404b', 0.5)}{t.rect(162 + x, y + 30, 342 + x, y + 33, colorOf(s.dcas[numOf(id)].color).screen)}{t.text(165 + x, y + 8, 11, longName(id), '', 'start')}{t.text(165 + x, y + 21, 12.5, s.dcas[numOf(id)].name, '', 'start')}</g> : t.name(162 + x, y, id, { w: 180, h: 33 })}
                  {AB.map((b) => <g key={b}>{t.rect(349 + x + b * 72, y, 419 + x + b * 72, y + 35, '#46484e')}{t.btn(352 + x + b * 72, y + 3, 415 + x + b * 72, y + 32, '', onOff((dest[n] & (1 << b)) > 0), `cue-dest|${n}|${b}`)}</g>)}
                </g>
              )
            })}
          </g>
        )
      })}
    </Frame>
  )
}

// ---- OSCILLATOR (OM p.178-179)

function Oscillator({ t }: { t: Tools }) {
  const { s } = t
  const { osc } = s
  const sine = osc.mode.startsWith('SINE')
  const row = (b: number, y: number, label: string) => (
    <g key={b}>
      {label && t.text(161, y + 57, 13.5, label, 'is-grey', 'start')}
      {t.text(298, y + 31, 11, 'LEVEL', 'is-grey')}{t.knob(298, y + 60, '', `@osc.level.${b}`, { r: 19, value: 26 })}
      {t.text(383, y + 31, 11, 'FREQUENCY', 'is-grey')}{t.knob(383, y + 60, '', `@osc.freq.${b}`, { r: 19, value: 26 })}
      {t.line([[407, y + 60], [451, y + 60]], '#9b9ea6', 0.8)}{t.rect(451, y + 30, 679, y + 83, '#4a4c52', 2)}
      {[100, 1000, 10000].map((f, i) => put(t, 458 + i * 72, y + 36, 529 + i * 72, y + 76, ['100Hz', '1kHz', '10kHz'][i], `osc.freq.${b}`, f, 13.5))}
      <Seg t={t} x={714} y={y + 17} h={77} w={10} read={extra(2 + b)} />{[0, -6, -12, -18, -30, -60].map((d) => t.text(732, y + 20 + (meterSteps.fine.indexOf(d) + 0.2) * 3.35, 10, d ? String(d) : 'OVER', 'is-grey is-plain'))}
    </g>
  )
  const tab = OSC_TABS[s.ui.oscTab]
  return (
    <Frame t={t} title="OSCILLATOR" y1={602}>
      {t.rect(8, 50, 1018, 240, '#303134', 2)}{t.text(77, 64, 13.5, 'MODE', 'is-grey')}
      {OSC_MODES.map((m, i) => put(t, 15, 75 + i * 40, 139, 114 + i * 40, m, 'osc.mode', m, 13.5))}
      {sine ? (osc.mode === 'SINE WAVE' ? row(0, 42, '') : <>{row(0, 42, '1 (ODD)')}{t.line([[154, 146], [753, 146]], '#b9bcc2', 1)}{row(1, 139, '2 (EVEN)')}</>) : (
        <g>
          {t.text(298, 73, 11, 'LEVEL', 'is-grey')}{t.knob(298, 102, '', '@osc.level.0', { r: 19, value: 26 })}
          {(['hpf', 'lpf'] as const).map((k, i) => <g key={k}>{t.text(383 + i * 85, 73, 11, k.toUpperCase(), 'is-grey')}{t.knob(383 + i * 85, 102, '', `@osc.${k}.freq`, { r: 19, value: 26 })}{tog(t, 349 + i * 85, 143, 418 + i * 85, 180, 'ON', `osc.${k}.on`, 13.5)}</g>)}
          {osc.mode === 'BURST NOISE' && (['width', 'interval'] as const).map((k, i) => <g key={k}>{t.text(553 + i * 85, 73, 11, k.toUpperCase(), 'is-grey')}{t.knob(553 + i * 85, 102, '', `@osc.${k}`, { r: 19, value: 26 })}</g>)}
          <Seg t={t} x={714} y={59} h={77} w={10} read={extra(2)} />{[0, -6, -12, -18, -30, -60].map((d) => t.text(732, 62 + (meterSteps.fine.indexOf(d) + 0.2) * 3.35, 10, d ? String(d) : 'OVER', 'is-grey is-plain'))}
        </g>
      )}
      {tog(t, 931, 52, 1014, 90, 'OUTPUT', 'osc.on')}
      {t.rect(8, 246, 1018, 293, '#303134', 2)}{t.text(513, 257, 13.5, 'ASSIGN', 'is-grey')}{t.btn(807, 253, 907, 289, 'SET BY SEL', onOff(s.ui.assign.bySel), 'by-sel|')}{t.btn(917, 253, 1010, 289, 'CLEAR ALL', 'dark', 'chosen-clear|')}
      {OSC_TABS.map(([l], i) => assigned(t, 15 + i * 102, 296, 112 + i * 102, 328, l, oscGoes(s, i), i === s.ui.oscTab, `osc-tab|${i}`))}
      {s.ui.oscTab === 3 ? <>
        {ruled(t, 343, 'STEREO', 9, 343)}{stereoIds(true).map((id, i) => nameBox(t, id, 13 + i * 83, 353, !!osc.to[id], `osc-to|${id}`, { w: 78, h: 32 }))}{ruled(t, 399, 'MATRIX')}{busIds('mtx').map((id, i) => nameBox(t, id, 13 + (i % 12) * 83, 409 + Math.floor(i / 12) * 40, !!osc.to[id], `osc-to|${id}`, { w: 78, h: 32 }))}
      </> : <>{ruled(t, 343, s.ui.oscTab === 4 ? 'MONITOR' : tab[0])}{tab[1].map((id, i) => nameBox(t, id, 13 + (i % 12) * 83, 353 + Math.floor(i / 12) * 40, !!osc.to[id], `osc-to|${id}`, { w: 78, h: 32 }))}</>}
    </Frame>
  )
}

// ---- TALKBACK (OM p.182-183)

const TALK_TABS: [string, string[]][] = [['monitor/talk', ['TALKBACK', 'SETTINGS']], ['monitor/groups', ['TALK', 'GROUPS']]]
function Talkback({ t }: { t: Tools }) {
  const { s } = t
  const { talk } = s
  const wire = (pts: [number, number][]) => t.line(pts, '#9b9ea6', 2.2)
  const arrow = (x: number, y: number) => t.line([[x - 10, y - 5], [x, y], [x - 10, y + 5]], 'none', 0, '#9b9ea6')
  const hpf = (y: number, path: string, i: number) => (
    <g>
      {t.line([[441, y], [488, y]], '#8d95a4', 0.7)}{t.line([[522, y], [570, y]], '#8d95a4', 0.7)}{t.text(505, y + 1, 12.5, 'HPF', 'is-grey')}{t.text(472, y + 12, 11, 'FREQUENCY', 'is-grey')}{t.knob(472, y + 41, '', `@${path}.freq`, { r: 19, value: 27 })}{tog(t, 511, y + 23, 569, y + 58, 'ON', `${path}.on`, 13.5)}
      <Seg t={t} x={589} y={y + 7} h={76} w={10} read={extra(i)} />{[0, -6, -12, -18, -30, -60].map((d) => t.text(607, y + 9 + (meterSteps.fine.indexOf(d) + 0.2) * 3.3, 10, d ? String(d) : 'OVER', 'is-grey is-plain'))}
    </g>
  )
  return (
    <Frame t={t} title="TALKBACK" y1={602}>
      {t.rect(3, 45, 1024, 83, '#17181a')}{subTabs(t, TALK_TABS, 'monitor/talk', 49, 93, 110)}
      {t.rect(33, 212, 642, 332, '#303134', 2)}{t.text(336, 224, 13.5, 'TALKBACK IN', 'is-grey')}
      {tog(t, 289, 243, 347, 276, '+48V', 'monitor.talkback48', 13.5)}{tog(t, 289, 289, 347, 322, 'Φ', 'talk.invert', 13.5)}{t.text(387, 254, 11, 'A.GAIN', 'is-grey')}{t.knob(387, 283, '', '@talk.gain', { r: 19, value: 27 })}{hpf(242, 'talk.hpf', 0)}
      {t.rect(33, 348, 557, 515, '#303134', 2)}{t.rect(550, 394, 642, 515, '#303134', 2)}{t.text(365, 359, 13.5, 'INPUT TO TALKBACK', 'is-grey')}{t.field(43, 361, 153, 407, portText(talk.input.port), { id: 'port-in|tb', size: 13.5 })}{tog(t, 566, 349, 640, 385, 'ON', 'talk.input.on')}
      {t.line([[429, 413], [429, 505]], '#6b6e76', 2)}
      {talk.input.port && <>
        {tog(t, 43, 422, 101, 456, '+48V', 'talk.input.phantom', 13.5)}{tog(t, 43, 469, 101, 502, 'Φ', 'talk.input.invert', 13.5)}{t.text(132, 432, 11, 'A.GAIN', 'is-grey')}{t.knob(132, 462, '', '@talk.input.gain', { r: 19, value: 26 })}
        {t.rect(179, 418, 337, 506, '#b9c9ee', 1, '#eef1f6', 0.8)}{t.text(217, 427, 11, 'TEXTURE', 'is-silk')}{t.knob(217, 455, '', '@talk.input.silk.texture', { r: 18, value: 25, boxed: true, size: 10.5 })}{tog(t, 276, 421, 334, 455, 'ON', 'talk.input.silk.on', 13.5)}{t.text(303, 463, 10.5, 'BLUE / RED', 'is-silk')}
        {t.btn(276, 469, 334, 503, '', talk.input.silk.color === 'RED' ? 'red' : 'blue', `put|talk.input.silk.color|${talk.input.silk.color === 'RED' ? 'BLUE' : 'RED'}`)}
        {tog(t, 354, 442, 411, 478, 'GC', 'talk.input.gc', 13.5)}{hpf(414, 'talk.input.hpf', 1)}
      </>}
      {tog(t, 662, 178, 774, 232, ['TALKBACK', 'ON'], 'monitor.talkback')}
      {wire([[649, 275], [708, 275], [708, 235]])}{wire([[649, 426], [680, 426], [680, 298]])}{t.line([[674, 300], [680, 290], [686, 300]], 'none', 0, '#9b9ea6')}<circle cx={t.x(680, 275)} cy={t.y(275)} r={4.8} fill="#232425" stroke="#9b9ea6" strokeWidth={1.3} /><path d={`M${t.x(680, 275) - 3} ${t.y(275)}h6M${t.x(680, 275)} ${t.y(275) - 3}v6`} stroke="#eef1f6" strokeWidth={0.9} />
      {wire([[729, 235], [729, 508], [782, 508]])}{wire([[729, 275], [782, 275]])}{arrow(790, 275)}{arrow(790, 508)}<circle cx={t.x(729, 275)} cy={t.y(275)} r={2.6} fill="#9b9ea6" />{wire([[902, 334], [902, 350]])}
      {t.rect(792, 205, 1010, 334, PLATE, 2, '#5b5f66', 0.6)}{t.text(900, 216, 13.5, 'TALK GROUPS', 'is-grey')}{range(8).map((i) => put(t, 806 + (i % 4) * 50, 233 + Math.floor(i / 4) * 55, 845 + (i % 4) * 50, 270 + Math.floor(i / 4) * 55, String(i + 1), 'talk.group', i, 13.5))}
      {t.rect(792, 350, 1010, 422, '#303134', 2)}{t.lines(872, 386, 13.5, ['DIM LEVEL', 'FOR BUSES'], 'is-grey')}{t.knob(972, 384, '', '@talk.dimBus', { r: 19, value: 26 })}
      {t.rect(792, 461, 1010, 566, '#303134', 2)}{t.text(900, 472, 13.5, 'TALKBACK OUT', 'is-grey')}{outField(t, 801, 497, 911, 542, 'tb')}{tog(t, 926, 500, 1000, 537, 'ON', 'talk.out')}
    </Frame>
  )
}

// ---- PHONES (OM p.186), RTA (OM p.187)

function Phones({ t }: { t: Tools }) {
  return (
    <Frame t={t} title="PHONES" y1={602}>
      {AB.map((b) => {
        const y = b * 279
        return (
          <g key={b}>
            {t.rect(8, 47 + y, 1018, 316 + y, '#303134', 2)}{t.text(512, 57 + y, 13.5, `PHONES ${'AB'[b]}`, 'is-grey')}
            {t.rect(198, 103 + y, 359, 264 + y, '#46484e', 2)}{t.text(279, 112 + y, 13.5, 'PHONES POINT', 'is-grey')}{t.text(279, 132 + y, 11, 'MONITOR', 'is-grey')}{opt(t, 209, 140 + y, 349, 180 + y, `phones.${b}.mon`, undefined, 14)}{t.text(279, 203 + y, 11, 'CUE', 'is-grey')}{opt(t, 209, 210 + y, 349, 250 + y, `phones.${b}.cue`, undefined, 14)}
            {t.text(433, 109 + y, 11, 'CENTER CH', 'is-grey')}{tog(t, 396, 118 + y, 470, 155 + y, 'ON', `phones.${b}.center`)}
            {t.rect(506, 103 + y, 690, 286 + y, '#46484e', 2)}{t.text(597, 112 + y, 13.5, 'INSERT', 'is-grey')}{insertCell(t, `ph ${'ab'[b]}`, 0, 0, 515, 167 + y, 680, 210 + y)}{tog(t, 607, 240 + y, 682, 278 + y, 'ON', `phones.${b}.insert`)}
            {tog(t, 725, 106 + y, 824, 145 + y, ['PHONES', 'LEVEL LINK'], `monitor.link.${b}`)}
          </g>
        )
      })}
    </Frame>
  )
}
const RTA_LABELS: [string, number][] = ['20', '25', '31.5', '40', '50', '63', '80', '100', '125', '160', '200', '250', '315', '400', '500', '630', '800', '1k', '1.25k', '1.6k', '2k', '2.5k', '3.15k', '4k', '5k', '6.3k', '8k', '10k', '12.5k', '16k', '20k'].map((l) => [l, parseFloat(l) * (l.endsWith('k') ? 1000 : 1)])
/** dB to the picture's own scale: 0, −6, −12, −18, −30, −40, −50, −60. */
const RTA_DB: [number, number][] = [[0, 119], [-6, 188], [-12, 256], [-18, 290], [-30, 327], [-40, 339], [-50, 353], [-60, 368]]
const rtaY = (v: number) => { for (let i = 1; i < RTA_DB.length; i++) { const [[a, ya], [b, yb]] = [RTA_DB[i - 1], RTA_DB[i]]; if (v >= b) return v >= a ? ya : ya + ((a - v) / (a - b)) * (yb - ya) } return 368 }
function RtaBars({ t }: { t: Tools }) {
  const read = (list?: readonly number[]) => (list ?? []).map((v) => Math.round(rtaY(v))).join()
  const bars = useMeter((m) => read(m.rta))
  const held = useMeter((m) => read(m.rtaHeld))
  const at = (i: number) => 153 + (i / 120) * 727
  const draw = (list: string, tall: boolean, over = false) => (list ? list.split(',').map((v, i) => { const y = Number(v); if (y >= 368 || over !== (!tall && y <= 119)) return ''; return tall ? `M${t.x(at(i), 368).toFixed(1)} ${t.y(368).toFixed(1)}V${t.y(y).toFixed(1)}h2.8V${t.y(368).toFixed(1)}Z` : `M${t.x(at(i), y).toFixed(1)} ${t.y(y).toFixed(1)}h2.8v1h-2.8Z` }).join('') : '')
  return <g><path d={draw(bars, true)} fill="#4d678c" /><path d={draw(held, false)} fill="#7f9cc6" /><path d={draw(held || bars, false, true)} fill="#e2301f" /></g>
}
function RtaWindow({ t }: { t: Tools }) {
  const { s } = t
  const { graph } = s.ui
  const box = (x0: number, y0: number, x1: number, y1: number) => <path d={t.path(x0, y0, x1, y1, 1.6)} fill="none" stroke="#eef1f6" strokeWidth={0.8} />
  return (
    <Frame t={t} title="RTA" y1={602}>
      {t.rect(115, 105, 914, 387, '#1a1b1c', 2)}{t.rect(151, 116, 882, 371, '#1c1d1e', 0, '#7b808a', 0.6)}
      {[100, 1000, 10000].map((f) => { const x = 151 + (Math.log10(f / 20) / 3) * 731; return t.line([[x, 117], [x, 370]], '#3f4247', 0.7) })}
      {RTA_DB.map(([v, y]) => <g key={v}>{v < 0 && v > -60 && t.line([[151, y], [882, y]], '#33363b', 0.5)}{t.text(148, y, 10, v ? String(v) : 'OVER', 'is-grey is-plain', 'end')}</g>)}
      {RTA_LABELS.map(([l, f]) => t.text(156 + (Math.log10(f / 20) / 3) * 722, 378, 9.6, l, 'is-grey is-plain'))}
      <RtaBars t={t} />
      {box(241, 401, 428, 542)}{t.text(334, 409, 11, 'SOURCE', 'is-grey')}
      {['A', 'B', 'A+B MIX'].map((v, i) => put(t, 247, 418 + i * 40, 311, 457 + i * 40, v, 'rta.show', v, 13.5))}
      {AB.map((b) => t.field(320, 420 + b * 40, 420, 455 + b * 40, idText(s.rta.src[b]), { id: `port-in|rta ${b + 1}`, size: 13 }))}
      {box(468, 401, 578, 542)}{t.text(522, 409, 11, 'CUE OVERRIDE', 'is-grey')}{['OFF', 'CUE A', 'CUE B'].map((v, i) => put(t, 474, 418 + i * 40, 572, 457 + i * 40, v, 'rta.cue', v, 13.5))}
      {box(616, 401, 789, 494)}{t.btn(622, 407, 721, 441, 'PEAK HOLD', onOff(graph.peak), 'graph|peak', 13.5)}{t.btn(727, 407, 782, 441, 'HOLD', onOff(graph.hold), 'graph|hold', 13.5)}
      {t.line([[622, 451], [668, 451]], '#8d95a4', 0.6)}{t.line([[736, 451], [782, 451]], '#8d95a4', 0.6)}{t.text(702, 451, 11, 'BALLISTICS', 'is-grey')}{t.field(622, 459, 721, 491, graph.slow ? 'SLOW' : 'FAST', { list: 'ballistics|', size: 13.5 })}{t.btn(727, 459, 782, 491, 'ON', onOff(graph.ballistics), 'graph|ballistics', 13.5)}
    </Frame>
  )
}

// ---- the EQ of MONITOR and CUE (eight bands, drawn like the EQ window of an output channel, OM p.199). TODO(verify): the OM shows no picture of it.

const BAND_TINT = ['#e2453a', '#ee9a35', '#e5df4a', '#5fcf62', '#4cc3c0', '#5a8df0', '#a56cf0', '#ef7fc0']
function MonitorEq({ t, path }: { t: Tools; path: string }) {
  const eq = getEq(t.s, path)
  const bus = `${path.startsWith('cue') ? 'CUE' : 'MONITOR'} ${'AB'[Number(path.at(-1))]}`
  const px = (f: number) => 218 + (Math.log10(f / 20) / 3) * 700
  const py = (v: number) => 190 - v * 4.4
  return (
    <Frame t={t} title={`${bus} EQ`} y1={602}>
      {t.rect(181, 58, 926, 326, '#191a1c', 3)}{t.rect(188, 66, 920, 318, '#0b0c0d', 1.4)}
      {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map((f, i) => <g key={f}>{t.line([[px(f), 74], [px(f), 300]], '#34373c', 0.5)}{t.text(px(f), 309, 10, ['20', '50', '100', '200', '500', '1k', '2k', '5k', '10k', '20k'][i], 'is-grey is-plain')}</g>)}
      {[20, 10, 0, -10, -20].map((d) => <g key={d}>{t.line([[218, py(d)], [918, py(d)]], '#34373c', 0.5)}{t.text(213, py(d), 10, d > 0 ? `+${d}` : String(d), 'is-grey is-plain', 'end')}</g>)}
      {t.line(curve(eq, 97).map(([a, v]): [number, number] => [218 + a * 700, py(v * 20)]), eq.on ? '#63dfb2' : '#9aa0aa', 1)}
      {eq.bands.map((b, i) => <g key={i}><circle cx={t.x(px(b.freq), py(b.gain))} cy={t.y(py(b.gain))} r={1.8} fill={BAND_TINT[i]} />{t.text(px(b.freq), py(b.gain) + 10, 11, String(i + 1))}</g>)}
      {tog(t, 936, 58, 1017, 98, 'ON', `${path}.on`)}{t.btn(936, 108, 1017, 146, 'FLAT', 'dark', `eq-flat|${path}`)}
      {eq.bands.map((_, i) => {
        const x = 69 + i * 127
        return <g key={i}>{t.rect(x - 60, 336, x + 60, 594, '#303134', 2)}{t.text(x, 348, 13, String(i + 1), 'is-grey')}{(['q', 'freq', 'gain'] as const).map((k, r) => <g key={k}>{t.text(x, 366 + r * 78, 11, ['Q', 'FREQUENCY', 'GAIN'][r], 'is-grey')}{t.knob(x, 396 + r * 78, '', `@${path}.bands.${i}.${k}`, { r: 17, value: 25 })}</g>)}</g>
      })}
    </Frame>
  )
}

export function MonitorScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const [, page, path = ''] = s.ui.popup.split('/')
  const t = kit(166, s, bay, page === 'main' ? 602 / 616 : 1)
  switch (page) {
    case 'settings': return <Settings t={t} />
    case 'source': return <Defines t={t} title="MONITOR" tabs={MON_TABS} now="monitor/source" lists={s.monitor.defines.map((l) => l.filter(Boolean))} press={(i) => `choose-in|define|${i}|in`} />
    case 'cue': return <Cue t={t} />
    case 'cueset': return <CueSettings t={t} />
    case 'osc': return <Oscillator t={t} />
    case 'talk': return <Talkback t={t} />
    case 'groups': return <Defines t={t} title="TALKBACK" tabs={TALK_TABS} now="monitor/groups" lists={s.talk.groups.map((g) => [...busIds('mix'), ...busIds('mtx'), ...stereoIds(true)].filter((id) => g[id]))} press={(i) => `choose-in|talk|${i}|out`} more />
    case 'phones': return <Phones t={t} />
    case 'rta': return <RtaWindow t={t} />
    case 'eq': return <MonitorEq t={t} path={path} />
  }
  return <Main t={t} />
}
