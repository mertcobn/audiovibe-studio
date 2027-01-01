// The SETUP screen and its windows (OM p.108-145, p.354-367), in the places of the manual's pictures. The windows of the system itself
// (SYSTEM CONFIG, WORD CLOCK…) are in System.tsx.

import type { ReactNode } from 'react'
import { linkGroup, type SelLink } from '../model/selLink'
import { getPath } from '../model/menuPath'
import { bankIds, busName, openUdk, spLit, spState, spStrips } from '../model/setup'
import { CHANNELS, DCAS, MIXES, type Pm7State } from '../model/state'
import { kindOf, stripOf } from '../model/strips'
import { colorOf } from './colors'
import { blockList, MenuScreen, opt, put, range, subTabs, tog } from './menuParts'
import { longName, nameOf } from './Screens'
import { SystemWindow } from './System'
import { Frame, kit, onOff, type Tools } from './windowParts'

const GREY = '#5d6067'
/** Drawings of the buttons, 24 × 12 around their middle. */
const ART: Record<string, ReactNode> = {
  clock: <path d="M-15 -2V-7H-11V-2H-7V-7H-3V-2H1V-7H5V-2H8M-15 7V2H-10V7H-5V2H0V7H5V2H10V7H14M6 -4L9 -2L6 0M12 4.5L16 7L12 9.5" />,
  bus: <path d="M-14 -5H-1M-14 -1.5H3M-14 2H7M-14 5.5H11M0 -9V-6M0 -4V-1M0 1V4M0 6V9M4 -9V-2.5M4 0V4M4 6V9M8 -9V1M8 3.5V9M12 -9V9" />,
  midi: <><circle r={7.4} /><circle cx={0} cy={4.4} r={0.8} fill={GREY} /><circle cx={-4.2} cy={-0.4} r={0.8} fill={GREY} /><circle cx={4.2} cy={-0.4} r={0.8} fill={GREY} /><circle cx={-3} cy={2.8} r={0.8} fill={GREY} /><circle cx={3} cy={2.8} r={0.8} fill={GREY} /></>,
  fader: <path d="M-4 -7.5H4V7.5H-4ZM-4 -2.5L0 -1L4 -2.5M-4 2.5L0 1L4 2.5" />,
  knob: <><circle r={7.6} strokeWidth={2.4} strokeDasharray="2 1.1" /><circle r={4.6} fill={GREY} /></>,
  keys: <><path d="M-16.5 -4.5H-1V5H-16.5Z" /><path d="M-10.8 -1.6H-6.6V2.2H-10.8Z" fill={GREY} /><path d="M4 -6.6H17V6.4H4Z" /><circle cx={10.5} cy={0} r={4.6} fill={GREY} /></>,
  save: <><path d="M-3 -6H2L4 -4H12V7H-3Z" fill={GREY} /><path d="M-13 -2.6H-4M-6.5 -5L-3.4 -2.6L-6.5 -0.2M-1 3H-9M-7 0.8L-10 3L-7 5.2" /></>,
  maint: <><path d="M-12 -8H13V8H-12Z" fill={GREY} /><path d="M-1.5 0H3.5M1 -2.5V2.5" stroke="#1a1b1d" /><circle cx={-12} cy={-6} r={1.6} /></>,
  lock: <><path d="M-6.5 -1H6.5V8H-6.5Z" fill={GREY} /><path d="M-4 -1V-4A4 4 0 0 1 4 -4V-1" strokeWidth={2} /></>,
}
const Art = ({ t, x, y, k = 1, art }: { t: Tools; x: number; y: number; k?: number; art: string }) => <g transform={`translate(${t.x(x, y)} ${t.y(y)}) scale(${k})`} fill="none" stroke={GREY} strokeWidth={1.3} pointerEvents="none">{ART[art]}</g>
/** A flat button of the SETUP screen that opens a window. */
export const opens = (t: Tools, x0: number, y0: number, x1: number, y1: number, label: string | string[], id?: string, art = '', size = 14) => {
  const lines = typeof label === 'string' ? [label] : label
  const y = art ? y1 - (lines.length > 1 ? 16 : 15) : (y0 + y1) / 2
  return (
    <g key={`${lines}${x0}`} data-btn={id} role={id && 'button'} className={id && 'pm7-btn'}>
      {t.rect(x0, y0, x1, y1, 'url(#pm7-w-btn)', 1.6, '#111214', 1.2)}
      {lines.map((l, i) => t.text((x0 + x1) / 2, y + (i - (lines.length - 1) / 2) * 12.6, size, l, 'is-grey is-btn'))}
      {art && <Art t={t} x={(x0 + x1) / 2} y={art === 'midi' ? y0 + 22 : art === 'maint' ? y0 + 26 : art === 'lock' ? y0 + 25 : y0 + 24} art={art} />}
      {id && t.popupMark(x1 - 11, y0 + 7)}
    </g>
  )
}

function Main({ t }: { t: Tools }) {
  const { s } = t
  return (
    <MenuScreen t={t}>
      {t.rect(19, 20, 1004, 165, '#343538', 2)}{t.text(511, 32, 14, 'SYSTEM SETUP', 'is-grey')}
      {t.rect(711, 22, 992, 70, '#46484f', 2)}{t.text(719, 46, 14, '+48V MASTER', 'is-grey', 'start')}{put(t, 827, 26, 906, 64, 'OFF', 'setup.phantom', false)}{put(t, 907, 26, 986, 64, 'ON', 'setup.phantom', true)}
      {opens(t, 31, 84, 173, 155, 'SYSTEM CONFIG', 'page|setup/config')}{opens(t, 195, 84, 337, 155, 'DEVICE SYNC', 'page|setup/sync')}{opens(t, 359, 84, 501, 155, 'WORD CLOCK', 'page|setup/clock', 'clock')}
      {opens(t, 523, 84, 665, 155, ['DELAY', 'COMPENSATION'], 'page|setup/comp')}{opens(t, 687, 84, 829, 155, 'BUS SETUP', 'page|setup/bus', 'bus')}{opens(t, 851, 84, 992, 155, 'MIDI / GPI', 'page|setup/gpi', 'midi')}
      {t.rect(20, 182, 676, 382, '#343538', 2)}{t.text(348, 194, 14, 'USER SETUP', 'is-grey')}{t.text(30, 227, 10.5, 'PRESET:', 'is-grey', 'start')}{t.field(31, 239, 253, 283, '', { id: 'lib|setup' })}
      {opens(t, 31, 301, 173, 372, 'PREFERENCES', 'page|setup/pref1')}{opens(t, 195, 301, 337, 372, 'CUSTOM FADER', 'page|setup/custom', 'fader')}{opens(t, 359, 301, 501, 372, ['USER DEFINED', 'KNOBS'], 'page|setup/knobs', 'knob')}{opens(t, 523, 301, 665, 372, ['USER DEFINED', 'KEYS'], 'page|setup/keys', 'keys')}
      {t.rect(692, 182, 1004, 384, '#343538', 2)}{t.text(848, 194, 14, 'FILE', 'is-grey')}{opens(t, 704, 315, 828, 372, ['CSV', 'EXPORT / IMPORT'], 'page|setup/csv', '', 13)}{opens(t, 851, 301, 993, 372, 'SAVE / LOAD', 'page|setup/save', 'save')}
      {t.rect(20, 398, 322, 584, '#343538', 2)}{t.text(93, 437, 14, 'CONSOLE MODE', 'is-grey')}{t.field(31, 448, 157, 489, ['CSD-R7 MODE', 'ID : 1'], { size: 13.5 })}
      {opens(t, 31, 516, 157, 574, 'DATE / TIME', 'page|setup/date')}{opens(t, 180, 516, 306, 574, 'NETWORK', 'page|setup/net')}
      {t.rect(338, 398, 858, 584, '#343538', 2)}{t.text(597, 410, 14, 'PANEL SETTINGS', 'is-grey')}
      {range(4).map((i) => t.btn(350 + i * 124, 433, 473 + i * 124, 471, `BANK ${'ABCD'[i]}`, onOff(s.setup.bank === i), `panel-bank|${i}`))}
      {t.text(382, 498, 14, 'CONTRAST', 'is-grey')}{t.text(642, 498, 14, 'BRIGHTNESS', 'is-grey')}{t.line([[427, 492], [427, 578]], '#7b808a', 0.7)}
      {([['contrast', 'NAME', 384], ['name', 'NAME', 469], ['color', 'CH COLOR', 554], ['panel', 'PANEL', 639], ['screen', 'SCREEN', 724], ['lamp', 'LAMP', 809]] as const).map(([k, l, x]) => <g key={k}>{t.text(x, 526, 10.5, l, 'is-grey')}{t.knob(x, 555, '', `bright-${k}`, { r: 19, value: 0 })}</g>)}
      {t.rect(874, 398, 1004, 584, '#343538', 2)}{opens(t, 886, 411, 992, 481, 'MAINTENANCE', 'page|setup/maint', 'maint')}{opens(t, 889, 498, 990, 570, ['CONSOLE', 'LOCK'], 'lock|', 'lock')}
    </MenuScreen>
  )
}

// ---- PREFERENCES (OM p.354-357)

const PREF_TABS: [string, string | string[]][] = [['setup/pref1', ['SURFACE', 'SETTINGS1']], ['setup/pref2', ['SURFACE', 'SETTINGS2']], ['setup/pref3', ['SCREEN', 'SETTINGS']], ['setup/pref4', 'MISC']]
const Prefs = ({ t, now, children }: { t: Tools; now: string; children: ReactNode }) => <Frame t={t} title="PREFERENCES" y1={602}>{t.rect(3, 45, 1024, 83, '#17181a')}{subTabs(t, PREF_TABS, now, 49, 97, 111)}{children}</Frame>
const GREEN = '#33905a'
function Pref1({ t }: { t: Tools }) {
  const arrow = (x: number, y: number, to: 'u' | 'd' | 'l' | 'r') => <path key={`${x}${y}`} d={{ u: 'M0 -7L6 0H2V7H-2V0H-6Z', d: 'M0 7L6 0H2V-7H-2V0H-6Z', l: 'M-6 0L1 -6V-2.4H6V2.4H1V6Z', r: 'M6 0L-1 -6V-2.4H-6V2.4H-1V6Z' }[to]} transform={`translate(${t.x(x, y)} ${t.y(y)}) scale(0.7)`} fill={GREY} />
  const key = (x: number, y: number, tag: string, label: string, fill = GREEN) => <g key={`${tag}${x}`}>{t.rect(x, y, x + 113, y + 34, fill, 1.4)}{t.rect(x + 4, y + 4, x + 41, y + 30, fill, 1.6, '#fff', 1.2)}{t.rect(x + 9, y + 9, x + 36, y + 22, '#fff', 1)}{t.text(x + 22, y + 16, 10.5, tag, 'is-green')}{t.text(x + (tag === 'SEL' ? 80 : 64), y + 18, 13, label, 'is-btn')}</g>
  const box = (x0: number, y0: number, x1: number, y1: number, c = GREY, w = 1.2) => <path key={`${x0},${y0}`} d={t.path(x0, y0, x1, y1, 2)} fill="none" stroke={c} strokeWidth={w} />
  const linked = (x0: number, y0: number, x1: number, y1: number, link: SelLink) => t.btn(x0, y0, x1, y1, 'LINK', onOff(t.s.prefs[link]), `sel-link|${link}`, 13)
  // linked parts in one colour, a [SEL] row linked with nothing grey; a screen on its own keeps the colour it has in the manual's picture
  const tint = (part: Parameters<typeof linkGroup>[1], own = GREY) => ({ section: GREEN, l: '#3055a3', c: '#bd6b1f', '': own })[linkGroup(t.s, part)]
  return (
    <Prefs t={t} now="setup/pref1">
      {t.rect(14, 95, 1017, 482, '#343538', 2)}{t.text(20, 292, 13.5, 'SEL LINK', 'is-grey', 'start')}
      {t.rect(121, 105, 817, 456, '#212224', 4)}
      {[147, 365].map((x, i) => (
        <g key={x}>
          {box(x, 110, x + 207, 451)}{t.text(x + 103, 118, 13, `BAY ${'LC'[i]}`, 'is-dim')}
          {t.rect(x + 23, 126, x + 136, 201, tint(i ? 'screenC' : 'screenL'), 2)}{t.lines(x + 80, 164, 13, ['SCREEN', `SEL ( ${'LC'[i]} )`], 'is-btn')}
          {arrow(x + 81, 215, 'u')}{linked(x + 37, 227, x + 120, 262, i ? 'selScrC' : 'selScrL')}{arrow(x + 81, 276, 'd')}
          {key(x + 24, 289, 'SEL', 'CH SEL', tint(i ? 'keysC' : 'keysL'))}{arrow(x + 147, 307, 'l')}{linked(x + 159, 288, x + 218, 323, i ? 'selCR' : 'selLC')}{arrow(x + 230, 307, 'r')}
          {arrow(x + 81, 337, 'u')}{tog(t, x + 38, 349, x + 121, 384, 'LINK', `prefs.cueSel${'LC'[i]}`, 13)}{t.line([[x + 81, 388], [x + 81, 406]], GREY, 3)}{key(x + 24, 408, 'CUE', 'CUE')}
          {/* what the screens and strips of the bay look like */}
          {[132, 150, 164, 178, 192].map((y) => box(x + 170, y, x + 181, y + 9, '#303237', 0.8))}{[234, 334, 358, 382, 406].map((y) => <g key={y}>{box(x + 151, y, x + 168, y + 17, '#303237', 0.8)}{box(x + 174, y, x + 190, y + 17, '#303237', 0.8)}</g>)}
        </g>
      ))}
      {box(603, 120, 770, 220)}{t.rect(609, 126, 764, 215, GREEN, 2)}{t.lines(687, 171, 13, ['SELECTED', 'CH SECTION'], 'is-btn')}
      {box(583, 232, 790, 451)}{t.text(686, 241, 13, 'BAY R', 'is-dim')}{t.line([[650, 216], [650, 291]], GREEN, 10)}
      {key(607, 290, 'SEL', 'CH SEL')}{arrow(664, 337, 'u')}{tog(t, 621, 349, 704, 384, 'LINK', 'prefs.cueSelR', 13)}{t.line([[664, 388], [664, 406]], GREY, 3)}{key(607, 408, 'CUE', 'CUE')}
      {arrow(784, 170, 'l')}{linked(794, 150, 852, 186, 'selExt')}{arrow(866, 170, 'r')}{t.rect(877, 119, 1003, 206, '#17181a', 1.4)}{t.rect(883, 126, 997, 201, t.s.prefs.selExt ? GREEN : '#a3446b', 1.4)}{t.lines(940, 164, 13, ['SCREEN', 'SEL'], 'is-btn')}{t.line([[906, 219], [974, 219]], '#17181a', 3)}{t.line([[940, 206], [940, 217]], '#17181a', 8)}
      {t.line([[272, 368], [403, 368]], '#9b9ea6', 1)}{t.line([[490, 368], [621, 368]], '#9b9ea6', 1)}{t.line([[708, 368], [881, 368]], '#9b9ea6', 1)}
      {t.lines(929, 334, 13, ['[CUE]-[SEL] LINK', 'APPLIED TO:'], 'is-grey')}{opt(t, 881, 351, 979, 387, 'prefs.cueSelTo', t.s.prefs.cueSelTo.includes('/') ? ['INPUT /', 'OUTPUT'] : t.s.prefs.cueSelTo, 13)}
      {t.line([[250, 452], [250, 469], [881, 469]], GREY, 2)}{[469, 687].map((x) => t.line([[x, 452], [x, 469]], GREY, 2))}{t.text(929, 434, 13, 'BAY LINK', 'is-grey')}{opt(t, 881, 443, 979, 479, 'prefs.bayLink')}
      {t.rect(14, 490, 1017, 594, '#343538', 2)}{t.lines(20 + 38, 545, 13, ['CUE', 'OPERATION', 'MODE'], 'is-grey')}
      {put(t, 160, 505, 234, 543, 'BAY', 'prefs.cueMode', 'BAY')}{put(t, 160, 546, 234, 584, 'CH', 'prefs.cueMode', 'CH')}{t.line([[236, 525], [650, 525]], '#7b808a', 0.8)}{t.line([[236, 566], [245, 566]], '#7b808a', 0.8)}
      {([['L', 245], ['C', 422], ['R', 642]] as const).map(([b, x]) => <g key={b}>{t.text(x + 45, 499, 13, `BAY ${b}`, 'is-grey')}{opt(t, x, 507, x + 91, 543, `prefs.cue${b}`)}</g>)}
      {t.btn(245, 552, 337, 589, ['CUE', 'SETTINGS'], 'dark', 'page|monitor/cueset', 13)}{t.popupMark(328, 558)}
    </Prefs>
  )
}
/** A block of settings: heads and rows, one under the other as in the pictures. */
type Row = string | [string, string] | [string, string, 'list'] | [string, string, 'two', string[]]
function Block({ t, x, w, y, rows, own = true }: { t: Tools; x: number; w: number; y: number; rows: Row[]; own?: boolean }) {
  return (
    <g>
      {own && t.rect(x, y, x + w, y + rows.length * 45 + 9, '#46484d', 2)}
      {rows.map((r, i) => {
        const y0 = y + i * 45
        if (typeof r === 'string') return <g key={i}>{t.text(x + w / 2, y0 + 19, 13.5, r, 'is-grey')}</g>
        const [label, path, kind, words] = r
        return (
          <g key={path}>
            {t.rect(x + 4, y0 - 8 + 0.8, x + w - 4, y0 + 36, '#343538')}{t.text(x + 8, y0 + 14, 13.2, label, 'is-grey', 'start')}
            {kind === 'list' ? opt(t, x + w - 108, y0 - 4, x + w - 8, y0 + 31, path, String(getPath(t.s, path)).length > 9 ? String(getPath(t.s, path)).split(' ') : undefined)
              : kind === 'two' ? words!.map((v, k) => put(t, x + w - 8 - (words!.length - k) * 77, y0 - 4, x + w - 9 - (words!.length - k - 1) * 77, y0 + 31, v.split(' '), path, v, 13))
                : tog(t, x + w - 84, y0 - 4, x + w - 8, y0 + 31, 'ON', path, 13.5)}
          </g>
        )
      })}
    </g>
  )
}
const Pref2 = ({ t }: { t: Tools }) => (
  <Prefs t={t} now="setup/pref2">
    <Block t={t} x={29} w={300} y={101} rows={['AUTO CHANNEL SELECT', ['INPUT', 'prefs.autoIn'], ['OUTPUT', 'prefs.autoOut'], ['USE FADER TOUCH', 'prefs.useTouch'], 'FADER TOUCH SENSITIVITY', ['', 'prefs.touchSense', 'list'], '[FADER BANK] > [SEL] LINK', ['INPUT', 'prefs.bankSelIn'], ['OUTPUT', 'prefs.bankSelOut'], ['CUSTOM', 'prefs.bankSelCustom']]} />
    <Block t={t} x={363} w={300} y={101} rows={['DCA ROLL-OUT', ['No. OF BAYS TO USE', 'prefs.rollBays', 'list'], 'Fn KEYS ASSIGNMENT', ['', 'prefs.fn', 'list'], 'LED ASSISTANCE', ['PANEL ASSISTANCE', 'prefs.panelAssist'], ['HIGHLIGHT NOMINAL POINTS', 'prefs.nominal'], '[ON] KEYS BEHAVIOR DURING MUTE', ['', 'prefs.onMute', 'list']]} />
  </Prefs>
)
const GAINS = ['ANALOG GAIN', 'DIGITAL GAIN']
const Pref3 = ({ t }: { t: Tools }) => (
  <Prefs t={t} now="setup/pref3">
    {([['SCREEN OPTIONS', 18, 414], ['CONFIRMATION MESSAGES', 352, 459], ['ERROR MESSAGES', 686, 324]] as const).map(([l, x, y1]) => <g key={l}>{t.rect(x, 100, x + 320, y1, '#343538', 2)}{t.text(x + 160, 112, 13.5, l, 'is-grey')}</g>)}
    <Block t={t} x={29} w={300} y={144} rows={['GAINS SHOWN ON OVERVIEW SCREEN', ['BAY L', 'prefs.gainL', 'two', GAINS], ['BAY C', 'prefs.gainC', 'two', GAINS], ['BAY R', 'prefs.gainR', 'two', GAINS]]} />
    {t.rect(29, 318, 329, 409, '#46484d', 2)}{t.lines(179, 343, 13.2, ['PARAMETERS SHOWN ON', 'SENDS ON FADER SCREEN'], 'is-grey')}<Block t={t} x={29} w={300} y={368} own={false} rows={[['', 'prefs.sofShows', 'two', ['FADER LEVEL', 'SEND PAN', 'SEND LEVEL']]]} />
    <Block t={t} x={363} w={300} y={144} rows={['STORE / RECALL', ['STORE', 'prefs.store'], ['UPDATE', 'prefs.update'], ['RECALL', 'prefs.recall'], 'PATCH', ['CHANGE', 'prefs.patchChange'], ['STEAL', 'prefs.patchSteal']]} />
    <Block t={t} x={697} w={300} y={144} rows={['', ['DIGITAL I/O', 'prefs.errDigital'], ['MIDI I/O', 'prefs.errMidi'], ['DANTE ALERT', 'prefs.errDante']]} />
  </Prefs>
)
const Pref4 = ({ t }: { t: Tools }) => <Prefs t={t} now="setup/pref4"><Block t={t} x={29} w={467} y={99} rows={['USB MOUSE / KEYBOARD', ['MOUSE SPEED', 'prefs.mouse', 'list'], ['KEYBOARD TYPE', 'prefs.keyboard', 'list']]} /></Prefs>

// ---- BUS SETUP (OM p.141-145)

const BUS_TABS: [string, string | string[]][] = [['setup/bus', 'BUS SETUP'], ['setup/spin', ['SEND POINT', '(INPUT)']], ['setup/spout', ['SEND POINT', '(OUTPUT)']]]
const BusFrame = ({ t, now, children }: { t: Tools; now: string; children: ReactNode }) => <Frame t={t} title="BUS SETUP" y1={602}>{t.rect(3, 45, 1024, 83, '#17181a')}{subTabs(t, BUS_TABS, now, 49, 94, 111)}{children}</Frame>
/** MIX by 24, then the matrices. */
const BUS_PAGES = [...range(Math.ceil(MIXES / 24)).map((i) => [`MIX ${i * 24 + 1}-${Math.min(MIXES, i * 24 + 24)}`, i * 24, Math.min(MIXES, i * 24 + 24)] as const), ['MATRIX', MIXES, MIXES + 24] as const]
const dots = (t: Tools, x: number, y0: number, y1: number) => <path key={`${x}${y0}`} d={`M${t.x(x, y0)} ${t.y(y0)}L${t.x(x, y1)} ${t.y(y1)}`} stroke="#6b6e76" strokeWidth={0.8} strokeDasharray="1.2 1.2" />
function BusSetup({ t }: { t: Tools }) {
  const { buses } = t.s
  const [, from, to] = BUS_PAGES[Math.min(BUS_PAGES.length - 1, t.s.ui.setup.busTab)]
  return (
    <BusFrame t={t} now="setup/bus">
      {BUS_PAGES.map(([l], i) => t.btn(11 + i * 106, 88, 108 + i * 106, 121, l, i === t.s.ui.setup.busTab ? 'white' : 'dark', `bus-tab|${i}`, 13))}{t.line([[3, 126], [1024, 126]], '#3a3c41', 0.8)}{t.line([[517, 136], [517, 592]], '#9b9ea6', 1.2)}
      {range(2).map((k) => {
        const x = k * 510
        return (
          <g key={k}>
            {t.text(132 + x, 157, 11.5, 'SIGNAL TYPE', 'is-grey')}{t.text(293 + x, 157, 11.5, 'BUS TYPE', 'is-grey')}{t.text(420 + x, 157, 11.5, 'N-1 OWNER', 'is-grey')}{t.text(484 + x, 157, 11.5, 'PAN LINK', 'is-grey')}{t.line([[202 + x, 139], [280 + x, 139]], '#7b808a', 0.7)}{t.line([[431 + x, 139], [511 + x, 139]], '#7b808a', 0.7)}{t.text(355 + x, 139, 13, 'FOR INPUT CHANNELS', 'is-grey')}
            {range(6).map((r) => {
              const p = (from + k * 12) / 2 + r
              if (p * 2 >= to) return null
              const y = 165 + r * 72
              const type = buses.minus[p] ? 'MIX MINUS' : buses.fixed[p] ? 'FIXED' : 'VARI'
              return (
                <g key={p}>
                  {t.rect(12 + x, y, 511 + x, y + 66, r % 2 ? '#43454b' : '#2f3033', 1.4)}{t.line([[20 + x, y + 33], [64 + x, y + 33]], '#1d1e20', 1)}
                  {[0, 1].map((i) => t.text(20 + x, y + 17 + i * 34, 12.5, busName(p * 2 + i).toUpperCase().replace('MTX', 'MT'), 'is-grey', 'start'))}
                  {t.btn(68 + x, y + 5, 131 + x, y + 63, 'STEREO', onOff(buses.stereo[p]), `bus-signal|${p}|STEREO`, 13)}{t.btn(133 + x, y + 5, 196 + x, y + 63, 'MONOx2', onOff(!buses.stereo[p]), `bus-signal|${p}|MONO`, 13)}
                  {(['VARI', 'FIXED', 'MIX MINUS'] as const).map((v, i) => (v === 'FIXED' && p * 2 >= MIXES ? null : t.btn(208 + x + i * 58, y + 5, 265 + x + i * 58, y + 63, v.split(' '), onOff(type === v), `bus-type|${p}|${v}`, 13)))}
                  {type === 'MIX MINUS' && [0, 1].map((i) => (i && buses.stereo[p] ? null : t.field(390 + x, y + 5 + i * 30, 452 + x, y + 32 + i * 30, buses.owner[p * 2 + i] ? longName(buses.owner[p * 2 + i]) : ['N-1', 'OWNER'], { id: `choose-in|owner|${p * 2 + i}|in`, size: buses.owner[p * 2 + i] ? 11.5 : 9.5 })))}
                  {buses.stereo[p] && type === 'VARI' && t.btn(461 + x, y + 5, 505 + x, y + 63, ['PAN', 'LINK'], onOff(buses.panLink[p]), `bus-pan|${p}`, 13)}
                </g>
              )
            })}
            {[202, 386, 454].map((d) => dots(t, d + x, 148, 592))}
          </g>
        )
      })}
    </BusFrame>
  )
}
function SendPoint({ t, out }: { t: Tools; out: boolean }) {
  const { s } = t
  const side = out ? 'out' : 'in'
  const to = s.ui.setup.spTo[out ? 1 : 0]
  const tint = colorOf(stripOf(s, to)?.color ?? 'OFF').screen
  const frame = (x0: number, x1: number) => <path d={t.path(x0, 98, x1, 584, 2)} fill="none" stroke="#a9a9ac" strokeWidth={1} />
  // middles of the columns and names of what stands between them
  const cols = out ? [376, 452, 528, 604, 680, 756, 832] : [417, 477, 537, 597, 657, 729, 789, 858, 912, 966]
  const chain = out ? [[414, 'FILTER'], [490, 'EQ'], [566, 'DYN'], [642, 'DELAY'], [718, 'FADER'], [794, 'ON']] : [[448, 'FILTER'], [508, 'EQ'], [568, 'DYN1'], [628, 'DYN2'], [694, 'FADER'], [760, 'ON']]
  const half = out ? 25 : 24
  const list = spStrips(s, out)
  const [nx0, nx1] = out ? [150, 328] : [167, 363]
  const sendTo = (x: number, y: number, w: number) => <g data-btn={undefined}>{t.rect(x, y, x + w, y + 37, tint, 1.4)}{t.text(x + 5, y + 9, 10.5, longName(to), 'is-dark', 'start')}{t.text(x + 5, y + 25, 12.5, nameOf(s, to)?.name ?? '', 'is-dark', 'start')}</g>
  const step = (x: number, y: number, l: string, n: number) => t.btn(x, y, x + 50, y + 39, l, 'dark', `sp-to|${side}|${n}`, 22)
  return (
    <BusFrame t={t} now={out ? 'setup/spout' : 'setup/spin'}>
      {out ? <>{t.rect(878, 133, 1012, 311, '#343538', 2)}{t.text(944, 151, 13.5, 'SEND TO:', 'is-grey')}{sendTo(888, 168, 115)}{step(887, 214, '−', -1)}{step(952, 214, '+', 1)}{step(887, 262, '«', -12)}{step(952, 262, '»', 12)}</>
        : <>{t.rect(9, 92, 365, 169, '#343538', 2)}{t.text(188, 107, 13.5, 'SEND TO:', 'is-grey')}{step(15, 123, '«', -12)}{step(70, 123, '−', -1)}{sendTo(127, 124, 115)}{step(249, 123, '+', 1)}{step(303, 123, '»', 12)}</>}
      {blockList(t, out ? 27 : 20, out ? 129 : 144, 202, out ? 52 : 31.8, out ? [...range(MIXES / 12).map((i) => `MIX ${i * 12 + 1}-${i * 12 + 12}`), 'STEREO'] : range(CHANNELS / 12).map((i) => `CH ${i * 12 + 1}-${i * 12 + 12}`), s.ui.setup.spTop[out ? 1 : 0], (i) => `sp-page|${side}|${i}`)}
      {t.knob(out ? 49 : 44, 566, '', `sptop-${out ? 1 : 0}`, { r: 19, value: 0 })}
      {out ? <>{frame(342, 713)}{frame(722, 866)}{t.text(527, 110, 13, 'PRE POINT', 'is-grey')}{t.text(792, 110, 13, 'POST POINT', 'is-grey')}</> : <>{frame(385, 689)}{frame(697, 821)}{frame(829, 994)}{t.text(541, 110, 13, 'PRE POINT', 'is-grey')}{t.text(760, 110, 13, 'POST POINT', 'is-grey')}{t.text(911, 110, 13, 'FOLLOW', 'is-grey')}</>}
      {t.line([[cols[0] - 26, 133], [cols[6], 133]], '#a9a9ac', 1.1)}{cols.slice(0, 7).map((x) => <g key={x}>{t.line([[x, 133], [x, 158]], '#a9a9ac', 1.1)}{t.line([[x - 5, 153], [x, 161], [x + 5, 153]], 'none', 0, '#a9a9ac')}</g>)}
      {chain.map(([x, l]) => <g key={l}>{t.rect((x as number) - 24, 122, (x as number) + 24, 143, '#232425', 1.6, '#a9a9ac', 0.9)}{t.text(x as number, 133, 10.8, l as string, 'is-grey')}</g>)}
      {!out && ['ON', 'FADER', 'DCA'].map((l, i) => t.text(cols[7 + i], 153, 12.5, l, 'is-grey'))}
      {cols.map((x, c) => { const all = spState(s, out, c); return <g key={c}>{t.btn(x - half + 1, 165, x + half - 1, 195, all === 'some' ? '•••' : 'ALL', all === 'all' ? 'light' : all ? 'teal' : 'off', `sp-all|${side}|${c}`, 13)}</g> })}
      {list.map((id, r) => {
        const y = 201 + r * 31.8
        return (
          <g key={id}>
            {t.name(nx0, y, id, { w: nx1 - nx0, h: 29, size: 11.5 })}
            {cols.map((x, c) => <g key={c}>{t.rect(x - half, y, x + half, y + 30, '#343538')}{t.btn(x - half + 1, y + 1, x + half - 1, y + 29, '', onOff(spLit(s, id, c)), `sp|${id}|${c}`)}</g>)}
          </g>
        )
      })}
    </BusFrame>
  )
}

// ---- USER DEFINED KNOBS and KEYS (OM p.360-367)

const abcd = (t: Tools) => <>{t.rect(3, 45, 1024, 83, '#17181a')}{subTabs(t, range(4).map((i): [string, string] => [String(i), 'ABCD'[i]]), String(t.s.ui.setup.udkTab), 49, 97, 111, (i) => `udk-tab|${i}`)}</>
/** An assignment in up to three lines. */
export const words = (a: string): string[] => { const w = (a || 'NO ASSIGN|---').split('|'); return w.length > 3 ? [w[0], w.slice(1, 3).join(' '), w[3]] : w }
const slot = (t: Tools, x: number, y: number, h: number, a: string, id: string) => <g key={id} data-btn={id} role="button" className="pm7-btn">{t.rect(x, y, x + 222, y + h, '#0f1011', 1.4, '#3a3c40', 0.8)}{words(a).slice(0, 3).map((w, i) => t.text(x + 110, y + 14 + i * 16, 13, w))}{t.popupMark(x + 212, y + 7)}</g>
const rail = (t: Tools, y0: number, y1: number, y2: number) => <>{t.line([[19, y0], [19, y2 - 6], [26, y2], [1010, y2]], '#8d8f94', 1.1)}{[267, 515, 763].map((x) => t.line([[x, y0], [x, y1]], '#8d8f94', 1.1))}</>
const Keys = ({ t }: { t: Tools }) => {
  const { udkTab } = t.s.ui.setup
  return (
    <Frame t={t} title="USER DEFINED KEYS" y1={602}>
      {abcd(t)}
      {[0, 1, 2].map((r) => <g key={r}>{rail(t, [106, 274, 452][r], [223, 391, 574][r], [236, 404, 587][r])}</g>)}
      {t.s.udk.keys[udkTab].map((a, i) => {
        const r = Math.floor(i / 4)
        const x = 143 + (i % 4) * 248
        const y = [109, 277, 455][r]
        return (
          <g key={i}>
            {t.text(x, y, 13, String(i + 1), 'is-grey')}
            {r < 2 ? <>{t.rect(x - 22, y + 11, x + 22, y + 41, '#26272a', 1.6, '#47494f', 1.4)}{t.rect(x - 17, y + 16, x + 17, y + 36, '#47494f')}{t.rect(x - 6, y + 20, x + 6, y + 31, '#232425')}</> : <>{t.rect(x - 18, y + 11, x + 18, y + 47, '#26272a', 1.6, '#47494f', 1.4)}{t.rect(x - 14, y + 15, x + 14, y + 43, '#47494f')}<circle cx={t.x(x, y + 29)} cy={t.y(y + 29)} r={7.6} fill="#47494f" stroke="#232425" strokeWidth={0.9} /></>}
            {slot(t, x - 111, [160, 329, 513][r], 59, a, `udk|key|${udkTab}|${i}`)}
          </g>
        )
      })}
    </Frame>
  )
}
const Knobs = ({ t }: { t: Tools }) => {
  const { udkTab } = t.s.ui.setup
  return (
    <Frame t={t} title="USER DEFINED KNOBS" y1={602}>
      {abcd(t)}{rail(t, 111, 234, 247)}{t.line([[4, 277], [1023, 277]], '#121315', 1.4)}
      {t.s.udk.knobs[udkTab].map((a, i) => <g key={i}>{t.text(145 + i * 248, 114, 13, String(i + 1), 'is-grey')}<circle cx={t.x(145 + i * 248, 143)} cy={t.y(143)} r={9.6} fill="none" stroke="#56585e" strokeWidth={3.6} strokeDasharray="3.2 1.4" /><circle cx={t.x(145 + i * 248, 143)} cy={t.y(143)} r={6.6} fill="none" stroke="#6b6e76" strokeWidth={1} />{slot(t, 34 + i * 248.6, 170, 60, a, `udk|knob|${udkTab}|${i}`)}</g>)}
      {t.text(133, 370, 13.5, 'CH STRIP ENCODERS', 'is-grey')}
      <g fill="none" stroke="#47494f" strokeWidth={1.4}><circle cx={t.x(40, 439)} cy={t.y(439)} r={7.5} strokeWidth={2.4} strokeDasharray="2.4 1.2" /><circle cx={t.x(40, 439)} cy={t.y(439)} r={13.4} strokeWidth={3} strokeDasharray="1 2.2" /><path d={t.path(107, 397, 247, 481, 3)} /><path d={t.path(117, 418, 179, 460, 2)} /><path d={t.path(125, 424, 159, 454, 1)} /></g>
      {t.line([[74, 397], [74, 482]], '#47494f', 2.4)}{t.line([[74, 439], [107, 439]], '#47494f', 2.4)}{t.line([[179, 439], [239, 439]], '#47494f', 1.4)}{[406, 451].map((y) => <g key={y}>{t.rect(199, y, 231, y + 21, '#26272a', 1, '#47494f', 1.2)}{t.rect(209, y + 6, 220, y + 15, '#47494f')}</g>)}
      {t.s.ui.encoders.map((a, i) => <g key={i}>{t.text(269, 324 + i * 58, 13, String(i + 1), 'is-grey')}<g data-btn={`udk|enc|0|${i}`} role="button" className="pm7-btn">{t.rect(283, 300 + i * 59, 504, 347 + i * 59, '#0f1011', 1.4, '#3a3c40', 0.8)}{t.text(392, 324 + i * 59, 13, a)}{t.popupMark(496, 306 + i * 59)}</g></g>)}
    </Frame>
  )
}
/** The window that gives a key, a knob or a strip encoder its function. */
export function UdkWindow({ t }: { t: Tools }) {
  const o = openUdk(t.s)
  if (!o || o.kind === 'cc') return null
  const k = 1027 / 898
  const p = (v: number) => v * k
  const title = o.kind === 'gpi' ? 'GPI SETUP' : o.kind === 'gpo' ? 'GPI OUT SETUP' : o.kind === 'enc' ? 'CH STRIP ENCODERS' : `USER DEFINED ${o.kind === 'key' ? 'KEYS' : 'KNOBS'}`
  const port = o.kind === 'gpi' || o.kind === 'gpo'
  const ask = port ? `Assign item for GPI ${o.kind === 'gpi' ? 'IN' : 'OUT'} [Port ${o.n + 1}]` : o.kind === 'enc' ? `Assign item for CH Strip Encoder [No. ${o.n + 1}]` : `Assign item for User Defined ${o.kind === 'key' ? 'Key' : 'Knob'} [Bank ${'ABCD'[o.bank]}, No. ${o.n + 1}]`
  return (
    <g data-sub={title}>
      {t.rect(0, 2, 1027, 588, '#232425', 0, '#43ab7d', 1.6)}{t.rect(0, 2, 1027, 49, '#43ab7d')}{t.text(16, 26, 14.5, title, 'is-btn', 'start')}{t.btn(952, 6, 1020, 44, '×', 'teal', 'close', 26)}
      {t.rect(28, 65, 58, 94, '#43ab7d', 1.6, '#eef1f6', 0.8)}{t.text(43, 80, 23, '?', 'is-btn')}{t.text(68, 79, 14.5, ask, '', 'start')}
      {['FUNCTION', 'PARAMETER1', 'PARAMETER2', 'PARAMETER3'].map((head, c) => {
        const list = o.columns[c] ?? []
        const x = 16 + c * 251.6
        const at = Math.max(0, list.indexOf(o.words[c]))
        return (
          <g key={head}>
            {t.rect(x, 107, x + 240, 459, '#46484d', 2, c ? undefined : '#fff', 1.4)}{t.rect(x + 6, 112, x + 235, 146, '#5b5e66')}{t.text(x + 120, 130, 14.5, head, 'is-grey')}
            {range(9).map((i) => {
              const n = at + i - 4
              const y = 147 + i * 34.2
              return <g key={i} data-btn={list[n] && i !== 4 ? `udk-pick|${c}|${n}` : undefined} role={list[n] && i !== 4 ? 'button' : undefined} className={list[n] && i !== 4 ? 'pm7-btn' : undefined}>{t.rect(x + 6, y, x + 235, y + 33, i === 4 ? '#bdbdc0' : '#343538')}{t.text(x + 12, y + 18, 14.5, list[n] ?? (i === 4 ? '---' : ''), i === 4 ? 'is-dark is-btn' : 'is-grey', 'start')}</g>
            })}
            {t.knob(x + p(134), 494, '', `udkcol-${c}`, { r: 21, value: 0 })}
          </g>
        )
      })}
      {t.btn(253, 524, 384, 568, 'CANCEL', 'dark', 'close|', 15)}{t.btn(642, 524, 773, 568, 'OK', 'dark', 'udk-ok|', 15)}
    </g>
  )
}

// ---- CUSTOM FADER BANK (OM p.357-359)

const FB_TABS = ['L1', 'L2', 'C1', 'C2', 'R1', 'R2', 'MASTER']
const FB_X = [14, 119, 234, 340, 455, 561, 676]
const tintOf = (s: Pm7State, id: string) => colorOf(nameOf(s, id)?.color ?? 'OFF').screen
function CustomFader({ t }: { t: Tools }) {
  const { s } = t
  const { fbay, flayer, ffader, fclip } = s.ui.setup
  const master = fbay === 6
  const label = (id: string) => (kindOf(id) === 'mon' || kindOf(id) === 'cue' ? longName(id).replace(' ', '') : longName(id))
  const cell = (x: number, y: number, n: number, id: string) => <g key={n}>{t.text(x, y, 10, String(n + 1), 'is-grey', 'end')}{t.rect(x + 4, y - 9, x + 107, y + 8, '#101112', 1.4, '#3a3c40', 0.6)}{id && <>{/^(cue|mon)/.test(id) ? null : t.rect(x + 8, y - 6, x + 11.5, y + 5, tintOf(s, id))}{t.text(x + 14, y, 10.5, label(id), 'is-plain', 'start')}{t.text(x + 55, y, 10.5, nameOf(s, id)?.name ?? '', 'is-plain', 'start', 49)}</>}</g>
  const ids = bankIds(s, fbay, flayer)
  const name = (l: number) => s.customNames[fbay * 6 + l]
  return (
    <Frame t={t} title="CUSTOM FADER BANK" y1={602}>
      {FB_TABS.map((l, i) => t.btn(FB_X[i], 50, FB_X[i] + 97, 82, l, i === fbay ? 'white' : 'dark', `fb-bay|${i}`, 13.5))}{[224, 445, 666].map((x) => t.line([[x, 51], [x, 82]], '#9b9ea6', 1))}
      {t.btn(886, 57, 943, 84, 'COPY', 'dark', 'fb-copy|', 13.5)}{t.btn(955, 57, 1012, 84, 'PASTE', fclip ? 'dark' : 'off', 'fb-paste|', 13.5)}
      <path d={t.path(12, 94, 1020, 422, 2)} fill="none" stroke="#9b9ea6" strokeWidth={1} />
      {master ? <>{t.text(24, 122, 13.5, 'MASTER', 'is-grey', 'start')}{ids.map((id, i) => cell(258 + i * 130, 122, i, id))}</> : range(6).map((l) => {
        const y = 94 + l * 54.8
        const row = bankIds(s, fbay, l)
        return (
          <g key={l}>
            {l > 0 && t.line([[17, y], [1003, y]], '#9b9ea6', 0.9)}{t.text(25, y + 27, 13, 'ABCDEF'[l], 'is-grey')}
            <g data-btn={`fb-layer|${l}`} role="button" className="pm7-btn">{t.rect(40, y + 7, 96, y + 47, l === flayer ? '#6f6b80' : '#2c2d30', 1.6, l === flayer ? '#cfc6ea' : '#17181a', 1.4)}{t.rect(47, y + 13, 89, y + 41, l === flayer ? '#8d879f' : '#4c4e54', 1)}{t.rect(62, y + 21, 74, y + 33, l === flayer ? '#fff' : '#2c2d30', 0.6)}</g>
            {t.field(115, y + 9, 214, y + 46, name(l), { id: `text|bank|${fbay * 6 + l}`, size: 13 })}
            {row.map((id, i) => cell(256 + (i % 6) * 130, y + 14.5 + Math.floor(i / 6) * 24, i, id))}
          </g>
        )
      })}
      {t.rect(8, 430, 1021, 602, '#343538')}{t.text(15, 441, 13.5, 'CHANNEL ASSIGN', 'is-grey', 'start')}{t.rect(16, 452, 195, 491, '#0f1011', 1.4)}{t.text(106, 472, 13.5, master ? 'MASTER' : `${FB_TABS[fbay]}-${'ABCDEF'[flayer]}`)}
      {!master && <>{t.text(200, 472, 13, '-', 'is-grey')}{t.field(205, 452, 304, 492, name(flayer), { id: `text|bank|${fbay * 6 + flayer}`, size: 13 })}</>}
      {t.btn(814, 452, 911, 491, ['CLEAR', 'SELECTED'], 'dark', 'fb-clear|', 13.5)}{t.btn(918, 452, 1015, 491, ['CLEAR', 'BANK'], 'dark', 'fb-clear-bank|', 13.5)}
      {ids.map((id, i) => {
        const x = 14 + i * 84
        return (
          <g key={i}>
            {i > 0 && t.line([[x - 3, 503], [x - 3, 588]], '#8d8f94', 1)}{t.btn(x + 1, 504, x + 78, 536, String(i + 1), onOff(i === ffader), `fb-fader|${i}`, 13)}
            <g data-btn={`fb-open|${i}`} role="button" className="pm7-btn">{t.rect(x + 1, 548, x + 79, 588, '#141517', 0, '#3a3c40', 0.5)}{id && (stripOf(s, id) ? t.name(x + 1, 548, id, { w: 78, h: 39, id: '', on: false }) : <>{t.rect(x + 1, 584, x + 79, 587, tintOf(s, id))}{t.text(x + 4, 557, 12.5, label(id), '', 'start')}{t.text(x + 4, 571, 12.5, nameOf(s, id)?.name ?? '', '', 'start', 72)}</>)}</g>
          </g>
        )
      })}
    </Frame>
  )
}
/** Page DCA/MON/CUE of the CH SELECT window. */
export const CONTROL_IDS = [...range(DCAS).map((i) => `dca ${i + 1}`), 'mon a', 'mon b', 'cue a', 'cue b']

export function SetupScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(166, s, bay)
  const [, page] = s.ui.popup.split('/')
  switch (page) {
    case 'pref1': return <Pref1 t={t} />
    case 'pref2': return <Pref2 t={t} />
    case 'pref3': return <Pref3 t={t} />
    case 'pref4': return <Pref4 t={t} />
    case 'bus': return <BusSetup t={t} />
    case 'spin': return <SendPoint t={t} out={false} />
    case 'spout': return <SendPoint t={t} out />
    case 'keys': return <Keys t={t} />
    case 'knobs': return <Knobs t={t} />
    case 'custom': return <CustomFader t={t} />
    case 'main': return <Main t={t} />
  }
  return <SystemWindow t={t} page={page} />
}
