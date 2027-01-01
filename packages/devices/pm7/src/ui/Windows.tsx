// The CH PARAMETER window (OM p.193-237): ten tabs and what opens on top of them, laid out in the pixels of the
// manual's pictures. What a touch does is in model/screen.ts.

import { chSide } from '../model/links'
import { portText } from '../model/ports'
import { blockBypassed } from '../model/rack'
import { insertCell as insertBlock, insertTitles } from './rackParts'
import { memo, type ReactNode } from 'react'
import { levelAt, type MeterPointName, type Pm7Meters } from '../meters'
import { dynLine } from '../model/dyn'
import { eqCurve } from '../model/eq'
import { DYN_SHORT, dynKnobs, pairOf } from '../model/params'
import {
  busOf, COPY_NAMES, chosen, delayShown, directOutPort, directPorts, fromBuses, inGroup, LISTS, popupPage, shownPoint,
} from '../model/screen'
import {
  CHANNELS, DCAS, DELAY_POINTS, DELAY_SCALES, DIRECT_POINTS, FOLLOW, FRAME_RATES, INSERT_POINTS, MATRICES, MIXES, MUTE_GROUPS,
  type Channel, type Dynamics, type MixBus, type Pm7State, type Strip,
} from '../model/state'
import { hasSends, isChannel, numOf, sendIndex, stripOf } from '../model/strips'
import { fmtDb, valueText } from './format'
import { at } from './geo'
import { Signed } from './panelKit'
import { NameWindow } from './Patch'
import { useMeter } from './parts'
import { GateDots } from './Screens'
import { Dialog, Frame, kit, onOff, scale, screenName, Seg, type Tools } from './windowParts'

const TABS: [string, string | string[]][] = [
  ['gain', 'GAIN / SILK'], ['eq', 'EQ'], ['dyn', 'DYNAMICS'], ['ins', ['INSERT', '/ D.OUT']], ['delay', 'DELAY'], ['to', ['SENDS', 'TO']], ['from', ['SENDS', 'FROM']],
  ['st', 'TO STEREO'], ['dca', ['DCA / MUTE', 'ASSIGN']], ['flow', ['SIGNAL', 'FLOW']],
]
const MULTI: [string, string][] = [['in1', 'CH 1-72'], ['in2', `CH 73-${CHANNELS}`], ['mix', 'MIX'], ['mtx', 'MTRX / ST']]
const PAGES: Record<string, [string, string | string[]][]> = {
  eq: [['1ch', '1CH'], ...MULTI], dyn: [['1ch', '1CH'], ...MULTI], delay: [['12ch', '12CH'], ...MULTI, ['point', ['DELAY', 'POINT']]],
  ins: [['1ch', '1CH'], ['i1', ['12CH', 'INSERT 1']], ['i2', ['12CH', 'INSERT 2']], ['do', ['12CH', 'D.OUT']]],
  dca: [['1ch', '1CH'], ['dca', 'ALL DCA'], ['mute', 'ALL MUTE']],
}
const CH_POINTS = { ins: INSERT_POINTS, delay: DELAY_POINTS, dout: DIRECT_POINTS }
const split = (v: string) => { const i = v.indexOf(' '); return i < 0 ? v : [v.slice(0, i), v.slice(i + 1)] }
const portName = (v: string) => (v ? (v.startsWith('DANTE') ? v.replace(' ', '') : v.startsWith('RPIO') ? portText(v) : `CS1:${v.replace(' ', '')}`) : '----')
const directName = (s: Pm7State, id: string) => { const p = directPorts(s, id); return p.length ? directOutPort(p[0]) + (p.length > 1 ? ' +' : '') : '----' }

const ICONS: Record<string, string> = {
  LIBRARY: 'M-8 -5h5l1.4 2h9v2H-8ZM-9 0H9l-2 7H-7Z', DEFAULT: 'M-5 -7H2l3 3V7H-5ZM2 -7v3h3', COPY: 'M-6 -7H3V4H-6ZM-3 -4H6V7H-3ZM-4 -4h5M-4 -1h5', PASTE: 'M-6 -5H6V7H-6ZM-3 -7H3V-4H-3Z',
  COMPARE: 'M0 -7V6M-5 6H5M-8 -4H8M-8 -4L-11 2H-5ZM8 -4L5 2H11Z', 'ALL PRE': 'M0 -7V1M-3 -2L0 1.4L3 -2M-9 1V6H9V1', 'ALL POST': 'M0 2V-6M-3 -3L0 -6.4L3 -3M-9 1V6H9V1',
}
/** A button with a small picture over its word. */
const iconBtn = (t: Tools, x: number, y: number, word: string, id?: string, dim = false, w = 74, h = 35) => (
  <g key={`${word}${x}`} opacity={dim ? 0.4 : 1}>
    {t.btn(x, y, x + w, y + h, '', 'dark', id)}
    <g pointerEvents="none">
      <path d={ICONS[word]} transform={`${at(t.x(x + w / 2, y + h * 0.36), t.y(y + h * 0.36))} scale(0.56)`} fill={/LIB/.test(word) ? '#eef1f6' : 'none'} stroke="#eef1f6" strokeWidth={1.5} />
      {t.text(x + w / 2, y + h * 0.78, 11, word, 'is-btn')}
    </g>
  </g>
)
/** LIBRARY, DEFAULT, COPY, PASTE, COMPARE of the EQ (k 0) or a dynamics (1, 2) from x. */
const editBtns = (t: Tools, x: number, k: number) => {
  const { s } = t
  const held = k ? s.ui.buffers.dyn : s.ui.buffers.eq
  return <>{iconBtn(t, x, 5, 'LIBRARY', k ? `lib|dyn|${k - 1}` : 'lib|eq|0')}{['DEFAULT', 'COPY', 'PASTE', 'COMPARE'].map((w, i) => iconBtn(t, x + 78 * (i + 1), 5, w, i > 1 && !held ? undefined : `edit|${w.toLowerCase()}|${s.selected}|${k}`, i > 1 && !held))}</>
}

export function ChannelWindow({ s, bay, lanes }: { s: Pm7State; bay: 0 | 1; lanes: string[] }) {
  const t = kit(166, s, bay)
  const [, tab, page = ''] = popupPage(s)
  const twelve = tab === 'gain' || tab === 'to' || tab === 'st' || page === '12ch' || /^(i1|i2|do)$/.test(page)
  const x = stripOf(s, s.selected)!
  return (
    <g>
      <Frame t={t} title={page === 'dca' ? 'DCA GROUP ASSIGN' : tab === 'dca' && page === 'mute' ? 'MUTE GROUP ASSIGN' : 'CH PARAMETER'} tools={bar(t, tab, page)}>
        {t.rect(4, 44, 1023, 84, '#0d0e10')}
        {TABS.map(([id, label], i) => t.btn(9 + i * 94, 48, 93 + i * 94, 82, label, tab === id ? 'tab' : 'dark', `tab|ch/${id}`, 13.4))}
        {(PAGES[tab] ?? []).map(([id, label], i) => t.btn(9 + i * 106, 92, 101 + i * 106, 123, label, page === id ? 'white' : 'dark', `tab|ch/${tab}/${id}`, 13))}
        {t.line([[4, 128], [1023, 128]], '#08090b', 1)}
        {twelve ? <Lanes t={t} lanes={lanes} tab={tab} page={page} /> : single(t, x, tab, page)}
      </Frame>
      <Over t={t} />
    </g>
  )
}
function bar(t: Tools, tab: string, page: string): ReactNode {
  const { s } = t
  if (tab === 'eq') return page === '1ch' ? editBtns(t, 520, 0) : iconBtn(t, 596, 5, 'DEFAULT', `edit|default|${s.selected}|0`)
  if (tab === 'dyn') {
    const two = isChannel(stripOf(s, s.selected))
    if (page === '1ch') return <>{editBtns(t, 123, 1)}{t.rect(512.5, 6, 515, 40, '#8d95a4')}{two && editBtns(t, 521, 2)}</>
    return <>{iconBtn(t, 241, 5, 'DEFAULT', `edit|default|${s.selected}|1`)}{two && iconBtn(t, 646, 5, 'DEFAULT', `edit|default|${s.selected}|2`)}</>
  }
  if (tab === 'delay' && page !== 'point') return <>{iconBtn(t, 686, 5, 'COPY', 'delay-copy|')}{iconBtn(t, 765, 5, 'PASTE', s.ui.buffers.delay ? 'delay-paste|' : undefined, !s.ui.buffers.delay)}</>
  if (tab === 'dca' && page !== '1ch') return iconBtn(t, 530, 5, 'LIBRARY', `lib|${page}`)
}

// ---- windows with the twelve strips of the bay

function Lanes({ t, lanes, tab, page }: { t: Tools; lanes: string[]; tab: string; page: string }) {
  const { s } = t
  const top = tab === 'to' ? 209 : tab === 'delay' ? 215 : 132
  const cell = tab === 'gain' ? gainCell : tab === 'to' ? sendToCell : tab === 'st' ? stereoCell : page === 'do' ? directCell : page === '12ch' ? delayCell : insertCell(page === 'i2' ? 1 : 0)
  return (
    <g>
      {lanes.map((id, i) => {
        const x = stripOf(s, id)
        const x0 = 5 + i * 85
        return (
          <g key={i}>
            {t.rect(x0 - 1, top - 2, x0 + 82, 569, i % 2 ? '#2d2e30' : '#242527')}
            {i > 0 && t.line([[x0 - 1.6, top - 2], [x0 - 1.6, 569]], '#a5abb6', 1)}
            {x && t.name(x0, top, id)}
            {x && cell(t, id, x, x0)}
          </g>
        )
      })}
      {tab === 'to' && <SendTo t={t} />}
      {tab === 'delay' && <>
        {t.btn(15, 152, 142, 190, 'DELAY SCALE', 'dark', 'ask|scale')}{t.popupMark(132, 158)}
        {t.line([[142, 171], [153, 171]])}{t.field(153, 152, 276, 190, s.ui.delayScale)}
      </>}
    </g>
  )
}
type Cell = (t: Tools, id: string, x: Strip, x0: number) => ReactNode

const gainCell: Cell = (t, id, strip, x0) => {
  if (!isChannel(strip)) return null
  const { s } = t
  const c = x0 + 40
  const n = numOf(id)
  const input = s.patch.useB[n] ? s.patch.inputsB[n] : s.patch.inputs[n]
  const flip = (what: string) => `flip|${id}|${what}`
  return (
    <g>
      {t.field(x0 + 4, 172, x0 + 79, 193, portName(input), { id: `port-in|${id}`, size: 11.5 })}
      {t.btn(x0 + 4, 201, x0 + 43, 232, '+48V', strip.phantom ? 'red' : 'off', flip('phantom'), 12.5)}
      {t.knob(c, 272, id, 'gain', { label: 'A.GAIN' })}
      {strip.gc && t.line(needle(c, 272, strip.gcGain), '#3c8be0', 1.6)}
      <Seg t={t} x={x0 + 72} y={255} h={36} w={7} read={(m) => levelAt(m, id, 'gain')} steps={SMALL} />
      {t.rect(x0 + 2, 306, x0 + 79, 412, '#b9c6e8', 1.4)}
      {t.text(c, 312, 10.5, 'SILK', 'is-blue')}
      {t.btn(x0 + 5, 319, x0 + 38, 350, 'ON', onOff(strip.silk.on), flip('silk'))}
      {t.btn(x0 + 43, 319, x0 + 76, 350, '', strip.silk.color === 'RED' ? 'red' : 'blue', flip('silkcolor'))}
      {t.knob(c, 377, id, 'texture', { r: 17, value: 28, boxed: true })}
      <Signed x={t.x(x0 + 12, 397)} y={t.y(397)} k={0.5} fill="#2f5a9c" />
      {t.btn(x0 + 4, 421, x0 + 43, 452, 'GC', strip.gc ? 'blue' : 'off', flip('gc'))}
      {t.rect(x0 + 47, 439, x0 + 79, 454, strip.hpf.on ? '#dfe1e6' : '#202226', 1)}{t.text(x0 + 63, 447, 10.5, 'HPF', strip.hpf.on ? 'is-dark is-plain' : 'is-dim')}
      {t.line([[x0 + 2, 459], [x0 + 79, 459]], '#5a5e66')}
      {t.knob(c, 497, id, 'dgain', { label: 'D.GAIN' })}
      <Seg t={t} x={x0 + 9} y={479} h={36} w={7} read={(m) => levelAt(m, id, 'gain')} steps={SMALL} />
      <Seg t={t} x={x0 + 72} y={479} h={36} w={7} read={(m) => levelAt(m, id, 'dgain')} steps={SMALL} />
      {t.btn(x0 + 5, 533, x0 + 37, 564, 'Φ', strip.invert ? 'orange' : 'off', flip('phase'), 15)}
      {/* GANG: a stereo pair only, on its L channel (OM p.195) */}
      {chSide(s, n) === 'L' && t.btn(x0 + 43, 533, x0 + 79, 564, 'GANG', s.buses.chGang[n] ? 'blue' : 'off', `pair-gang|${n}`, 11)}
    </g>
  )
}
const SMALL = [0, -3, -6, -12, -18, -24, -30, -40, -50, -60]
/** A mark outside the ring of a gain knob: the gain GC keeps for the network. */
function needle(x: number, y: number, v: number): [number, number][] {
  const a = ((-150 + ((v + 6) / 72) * 300) * Math.PI) / 180
  return [[x + Math.sin(a) * 21, y - Math.cos(a) * 21], [x + Math.sin(a) * 29, y - Math.cos(a) * 29]]
}

const follow = (t: Tools, id: string, x0: number, y: number, v: number, key: (bit: string) => string) => (
  <>
    {t.text(x0 + 38, y, 11, 'FOLLOW', 'is-grey')}
    {t.btn(x0 + 4, y + 10, x0 + 37, y + 43, 'FAD', onOff(!!(v & FOLLOW.fad)), `flip|${id}|${key('fad')}`, 12.5)}
    {t.btn(x0 + 46, y + 10, x0 + 79, y + 43, 'ON', onOff(!!(v & FOLLOW.on)), `flip|${id}|${key('on')}`, 12.5)}
    {t.btn(x0 + 4, y + 52, x0 + 37, y + 85, 'DCA', onOff(!!(v & FOLLOW.dca)), `flip|${id}|${key('dca')}`, 12.5)}
  </>
)
const directCell: Cell = (t, id, x, x0) => isChannel(x) && (
  <g>
    {t.btn(x0 + 3, 168, x0 + 78, 200, 'ON', onOff(x.direct.on), `flip|${id}|dout`)}
    {t.text(x0 + 40, 219, 11, 'D.OUT PATCH', 'is-grey')}
    {t.field(x0 + 2, 226, x0 + 79, 265, directName(t.s, id), { id: `port-out|dout ${numOf(id) + 1}`, size: 11 })}
    {t.text(x0 + 40, 283, 11, 'D.OUT POINT', 'is-grey')}
    {t.field(x0 + 2, 290, x0 + 79, 325, split(x.direct.point), { list: `dout-point|${id}` })}
    {follow(t, id, x0, 358, x.direct.follow, (b) => `dout-${b}`)}
    {t.knob(x0 + 40, 495, id, 'dout', { label: 'LEVEL' })}
  </g>
)
const insertCell = (n: 0 | 1): Cell => (t, id, x, x0) => (
  <g>
    {t.btn(x0 + 3, 171, x0 + 78, 203, 'ON', onOff(x.insert[n]), `flip|${id}|ins-${n + 1}`)}
    {t.text(x0 + 41, 228, 10.5, 'INS POINT', 'is-grey')}
    {t.field(x0 + 2, 235, x0 + 79, 270, split(shownPoint(x, x.insertPoint[n])), { list: `ins${n + 1}-point|${id}` })}
    {['A', 'B', 'C', 'D'].map((k, i) => <g key={k}>{t.text(x0 + 41, 279 + i * 72, 10.5, k, 'is-grey')}{insertBlock(t, id, n, i, x0 + 2, 285 + i * 72, x0 + 79, 340 + i * 72, 12)}</g>)}
  </g>
)
const delayCell: Cell = (t, id, x, x0) => (
  <g>
    {t.btn(x0 + 3, 323, x0 + 78, 355, 'ON', onOff(x.delay.on), `flip|${id}|delay`)}
    {isChannel(x) && t.text(x0 + 40, 371, 10.5, 'DELAY POINT', 'is-grey')}
    {isChannel(x) && t.field(x0 + 2, 379, x0 + 79, 421, split(x.delay.point), { list: `delay-point|${id}` })}
    {t.text(x0 + 45, 492, 11, `${x.delay.ms.toFixed(2)}ms`)}
    {t.knob(x0 + 40, 523, id, 'delay', { value: 0 })}
    <g data-btn={`ask|time|${id}`} role="button" className="pm7-btn">
      {t.rect(x0 + 12, 541, x0 + 68, 568, 'transparent')}
      {t.text(x0 + 40, 547, 11, delayShown(t.s, x.delay.ms))}{t.text(x0 + 40, 559, 10, t.s.ui.delayScale, 'is-grey')}
    </g>
  </g>
)
const stereoCell: Cell = (t, id, x, x0) => {
  if (!('toStereo' in x)) return null
  const y = x as MixBus | Channel
  const on = y.lcr.on
  return (
    <g>
      {!isChannel(x) && <>{t.text(x0 + 40, 180, 10.5, 'SEND POINT', 'is-grey')}{t.field(x0 + 2, 187, x0 + 79, 225, split((x as MixBus).stPoint), { list: `st-point|${id}` })}</>}
      <g data-btn={`flip|${id}|lcr`} role="button" className="pm7-btn">
        {t.rect(x0 + 4, 258, x0 + 78, 296, '#303236', 1.4, '#0c0d0f')}
        {t.text(x0 + 41, 270, 13, 'ST', on ? 'is-dim' : '')}{t.line([[x0 + 15, 278], [x0 + 68, 278]], '#8d95a4', 0.6)}{t.text(x0 + 41, 286, 11.5, 'LCR', on ? '' : 'is-dim')}
      </g>
      {on
        ? t.btn(x0 + 4, 324, x0 + 78, 356, 'TO LCR', onOff(y.lcr.send), `flip|${id}|lcr-send`, 13)
        : ['A', 'B'].map((k, i) => t.btn(x0 + 4, 324 + i * 52, x0 + 78, 356 + i * 52, `TO ST ${k}`, onOff(y.toStereo[i]), `flip|${id}|st-${k.toLowerCase()}`, 13))}
      {on && t.knob(x0 + 40, 410, id, 'csr', { label: 'CSR' })}
      <Clip t={t} x={x0 + 64} y={471} id={id} />
      {t.knob(x0 + 40, 498, id, 'pan', { label: 'PAN' })}
    </g>
  )
}
function Clip({ t, x, y, id }: { t: Tools; x: number; y: number; id: string }) {
  const on = useMeter((m) => !!m.points?.[id]?.some((v) => v >= 0))
  return <g><circle cx={t.x(x, y)} cy={t.y(y)} r={2.3} fill={on ? '#e2351f' : '#1a1c1f'} />{t.text(x + 9, y + 1, 11, 'Σ', 'is-grey')}</g>
}

/** PRE, ON, FOLLOW, PAN and LEVEL of a send, from y. */
function sendCell(t: Tools, id: string, bus: string, x0: number, y: number): ReactNode {
  const { s } = t
  const x = stripOf(s, id)
  const i = sendIndex(s, id, bus)
  if (i < 0 || !hasSends(x)) return null
  const pair = pairOf(s, id, i)
  const stereo = s.buses.stereo[pair]
  const fixed = s.buses.fixed[pair]
  const flip = (what: string) => `flip|${id}|${what}-${i}`
  return (
    <g>
      {!fixed && t.btn(x0 + 8, y, x0 + 73, y + 33, x.sends.pre[i] ? 'PRE' : 'POST', onOff(x.sends.pre[i]), flip('send-pre'), 13.4)}
      {t.btn(x0 + 3, y + 44, x0 + 78, y + 77, 'ON', onOff(x.sends.on[i]), flip('send-on'), 13.4)}
      {follow(t, id, x0, y + 89, x.sends.follow[i], (b) => `follow-${b}-${i}`)}
      {stereo && t.knob(x0 + 40, y + 213, id, `send-${i & ~1}`, { label: 'PAN' })}
      {!fixed && t.knob(x0 + 40, y + 285, id, `send-${stereo ? i | 1 : i}`, { label: 'LEVEL' })}
    </g>
  )
}
const sendToCell: Cell = (t, id, _, x0) => sendCell(t, id, t.s.ui.sendTo, x0, 248)
const ORANGE = '#d2601f'
/** ‹‹ − a bus or a channel + ›› */
const stepper = (t: Tools, y: number, verb: string, id: string, tint?: string) => (
  <>
    {t.rect(324, y - 11, 703, y + 50, '#47494f', 2)}
    {([[345, '«', -12], [399, '−', -1], [579, '+', 1], [633, '»', 12]] as [number, string, number][]).map(([x, k, n]) => t.btn(x, y, x + 50, y + 40, k, 'dark', `${verb}|${n}`, 22))}
    {t.name(456, y + 1, id, { w: 116, h: 37, id: '', on: true, tint })}
  </>
)
const SendTo = ({ t }: { t: Tools }) => (
  <>
    {stepper(t, 149, 'send-to', t.s.ui.sendTo, ORANGE)}
    {t.text(276, 186, 14, 'SEND TO', 'is-grey')}
    {t.line([[45, 202], [45, 186], [242, 186]])}{t.line([[705, 186], [982, 186], [982, 202]])}{t.line([[309, 185], [317, 185]], '#aeb5c0', 2.4)}{t.line([[315, 179], [322, 185], [315, 191]], 'none', 0, '#aeb5c0')}
    {iconBtn(t, 847, 138, 'ALL PRE', 'all-pre|', false, 79, 39)}{iconBtn(t, 937, 138, 'ALL POST', 'all-post|', false, 79, 39)}
  </>
)

// ---- windows of one channel, and lists of all

function single(t: Tools, x: Strip, tab: string, page: string): ReactNode {
  const id = t.s.selected
  switch (tab) {
    case 'eq': return page === '1ch' ? <EqPage t={t} x={x} id={id} /> : <Grid t={t} page={page} height={33} cell={(sid, y, x0, y0) => <EqCell t={t} x={y} x0={x0} y0={y0} key={sid} />} win="eq" />
    case 'dyn': return page === '1ch' ? <>{[0, 1].map((n) => x.dyn[n] && <DynPage key={n} t={t} id={id} d={x.dyn[n]} n={n as 0 | 1} b={x.banks.b[n + 1]} buses={!isChannel(x)} />)}</> : <Grid t={t} page={page} height={33} cell={(sid, y, x0, y0) => y.dyn.map((d, n) => <DynCell key={n} t={t} id={sid} d={d} n={n} x0={x0 + n * 40} y0={y0} />)} win="dyn" />
    case 'ins': return <InsertPage t={t} x={x} id={id} />
    case 'delay': return page === 'point' ? <DelayPoints t={t} /> : <Grid t={t} page={page} height={33} cell={(sid, y, x0, y0) => (
      <g key={sid}>
        <g data-btn={`ask|time|${sid}`} role="button" className="pm7-btn">
          {t.rect(x0, y0, x0 + 80, y0 + 33, '#0c0d0f')}
          {t.text(x0 + 51, y0 + 9, 10.5, `${y.delay.ms.toFixed(2)} ms`, '', 'end')}{t.text(x0 + 70, y0 + 23, 10.5, `${delayShown(t.s, y.delay.ms)} ${t.s.ui.delayScale}`, '', 'end')}
        </g>
        <g data-btn={`flip|${sid}|delay`} role="button" className="pm7-btn">{t.rect(x0 + 57, y0 + 3, x0 + 77, y0 + 14, y.delay.on ? '#e4e6ea' : '#1f2125', 1)}{t.text(x0 + 67, y0 + 9, 9, 'ON', y.delay.on ? 'is-dark' : 'is-dim')}</g>
      </g>
    )} win="" />
    case 'from': return <SendsFrom t={t} id={id} />
    case 'dca': return page === '1ch' ? <DcaOne t={t} x={x} id={id} /> : <GroupAll t={t} dca={page === 'dca'} />
    case 'flow': return <Flow t={t} x={x} id={id} />
  }
}
/** Seventy-two strips at a time; a touch selects one, a second opens its window. */
const pageIds = (page: string) => {
  const list = (kind: string, from: number, n: number) => Array.from({ length: n }, (_, i) => `${kind} ${from + i + 1}`)
  return page === 'in1' ? list('ch', 0, 72) : page === 'in2' ? list('ch', 72, CHANNELS - 72) : page === 'mix' ? list('mix', 0, MIXES) : [...list('mtx', 0, MATRICES), 'st a', 'st b']
}
function Grid({ t, page, height, cell, win }: { t: Tools; page: string; height: number; win: string; cell: (id: string, x: Strip, x0: number, y0: number) => ReactNode }) {
  const { s } = t
  return (
    <g>
      {pageIds(page).map((id, i) => {
        const [x0, y0] = [6 + (i % 12) * 85, 136 + Math.floor(i / 12) * 73]
        const x = stripOf(s, id)!
        return (
          <g key={id}>
            {i % 12 === 0 && i > 0 && t.line([[4, y0 - 5], [1023, y0 - 5]], '#e8ebf1', 0.8)}
            {t.name(x0, y0, id, { w: 82, h: 28, size: 11.8 })}
            {win
              ? <g data-btn={s.selected === id ? `win|${'lc'[t.bay]}|ch/${win}|${id}` : `sel|${id}`} role="button" className="pm7-btn">{t.rect(x0, y0 + 30, x0 + 82, y0 + 30 + height, '#0c0d0f')}{cell(id, x, x0, y0 + 30)}</g>
              : cell(id, x, x0, y0 + 32)}
          </g>
        )
      })}
    </g>
  )
}

const spread = (n: number, lo: number, hi: number) => Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / (n - 1))
const FREQS = Array.from({ length: 129 }, (_, i) => 20 * 1000 ** (i / 128))
const FEW = Array.from({ length: 33 }, (_, i) => 20 * 1000 ** (i / 32))
export const freqPos = (f: number) => Math.log(f / 20) / Math.log(1000)
const EqCell = memo(function EqCell({ t, x, x0, y0 }: { t: Tools; x: Strip; x0: number; y0: number }) {
  const pts = eqCurve(x, FEW).map((db, i): [number, number] => [x0 + 2 + (i / 32) * 78, y0 + 16 - Math.max(-15, Math.min(15, (db * 15) / 18))])
  return <g>{t.line([...pts, [x0 + 80, y0 + 16], [x0 + 2, y0 + 16]], 'none', 0, '#1f7a5e')}{t.line([[x0 + 2, y0 + 16], [x0 + 80, y0 + 16]], '#e8ebf1', 0.6)}{t.line(pts, x.eq.on ? '#5fe0b4' : '#7d8390', 0.8)}</g>
}, (a, b) => a.x === b.x && a.t.bay === b.t.bay)

function EqPage({ t, x, id }: { t: Tools; x: Strip; id: string }) {
  const { s } = t
  const { graph } = s.ui
  const input = isChannel(x)
  const first = !input && s.ui.eqHigh ? 4 : 0
  const px = (f: number) => 218 + freqPos(f) * 512
  const py = (db: number) => 276 - Math.max(-19.5, Math.min(19.5, db)) * 2.85
  const pts = eqCurve(x, FREQS).map((db, i): [number, number] => [218 + (i / 128) * 512, py(db)])
  const flip = (what: string) => `flip|${id}|${what}`
  const filter = (key: 'hpf' | 'lpf', x0: number) => (
    <g key={key}>
      {t.text(x0 + 31, 166, 14, key.toUpperCase(), 'is-dark')}
      {t.btn(x0, 179, x0 + 62, 209, 'ON', onOff(x[key].on), flip(key))}
      {t.knob(x0 + 31, 271, id, key, { label: 'FREQUENCY', up: 30, boxed: true, dark: true })}
      {t.field(x0, 321, x0 + 62, 356, [`-${x[key].slope}dB`, '/oct'], { list: `${key}|${id}` })}
    </g>
  )
  return (
    <g>
      {t.rect(4, 152, 1023, 543, 'url(#pm7-w-silver)')}
      {filter('hpf', 16)}{filter('lpf', 101)}
      {t.line([[91, 158], [91, 356]], '#15171a', 1.2)}{t.line([[176, 158], [176, 356]], '#15171a', 1.2)}
      {t.rect(181, 160, 926, 358, '#191a1c', 3)}
      {t.field(188, 169, 347, 205, x.eq.type, { list: `eq-type|${id}` })}
      {t.text(414, 176, 10.5, 'BANK:', 'is-grey')}
      {t.btn(434, 170, 480, 204, 'A', onOff(!x.banks.b[0]), `bank|${id}|0|a`)}{t.btn(482, 170, 528, 204, 'B', onOff(x.banks.b[0]), `bank|${id}|0|b`)}
      {!input && [0, 1].map((k) => t.btn(546 + k * 44, 170, 588 + k * 44, 204, k ? '5-8' : '1-4', (first ? 1 : 0) === k ? 'white' : 'dark', `eq-tab|${k}`, 13))}
      {t.btn(642, 170, 736, 204, 'FLAT', 'dark', `edit|flat|${id}|0`)}
      {t.rect(188, 211, 738, 349, '#0b0c0d', 1.4)}
      {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map((f, i) => <g key={f}>{t.line([[px(f), 217], [px(f), 335]], '#34373c', 0.5)}{t.text(px(f), 342, 10, ['20', '50', '100', '200', '500', '1k', '2k', '5k', '10k', '20k'][i], 'is-grey is-plain')}</g>)}
      {[20, 10, 0, -10, -20].map((d) => <g key={d}>{t.line([[218, 276 - d * 2.9], [730, 276 - d * 2.9]], '#34373c', 0.5)}{t.text(213, 276 - d * 2.8, 10, d > 0 ? `+${d}` : String(d), 'is-grey is-plain', 'end')}</g>)}
      {graph.rta && <Rta t={t} />}
      {graph.eq && <>
        {t.line([...pts, [730, 276], [218, 276]], 'none', 0, '#2f8f6e77')}
        {t.line([[218, 276], [730, 276]], '#f0f2f6', 0.8)}
        {t.line(pts, x.eq.on ? '#63dfb2' : '#9aa0aa', 1)}
        {x.eq.bands.map((b, i) => <g key={i}><circle cx={t.x(px(b.freq), py(b.gain))} cy={t.y(py(b.gain))} r={1.8} fill={HANDLES[i % 8]} />{t.text(px(b.freq), py(b.gain) + 10, 11, String(i + 1))}</g>)}
        {(['hpf', 'lpf'] as const).map((k) => x[k].on && <g key={k}><circle cx={t.x(px(x[k].freq), 273)} cy={t.y(273)} r={1.8} fill="#c9cfda" />{t.text(px(x[k].freq), 285, 10.5, k.toUpperCase())}</g>)}
      </>}
      {t.text(831, 175, 13, 'SHOW GRAPH', 'is-grey')}
      {t.btn(751, 188, 825, 218, '', onOff(graph.eq), 'graph|eq')}{t.btn(837, 188, 911, 218, '', onOff(graph.rta), 'graph|rta')}
      <g pointerEvents="none">
        {t.line([[756, 200], [764, 201], [772, 206], [780, 206], [789, 201]], graph.eq ? '#1b202a' : '#8d95a4', 1)}{t.text(807, 203, 13, 'EQ', graph.eq ? 'is-dark is-btn' : 'is-off is-btn')}
        <path d={[4, 9, 6, 12, 8, 14, 9, 11, 7, 5].map((h, i) => `M${t.x(844 + i * 3.4, 211)} ${t.y(211)}v${-h * 0.6}`).join('')} stroke={graph.rta ? '#1b202a' : '#8d95a4'} strokeWidth={1.2} />{t.text(891, 203, 13, 'RTA', graph.rta ? 'is-dark is-btn' : 'is-off is-btn')}
      </g>
      <path d={t.path(746, 235, 918, 327, 1.6)} fill="none" stroke="#c9cfda" strokeWidth={0.8} />{t.line([[874, 219], [874, 235]], '#c9cfda', 0.8)}
      {t.btn(751, 242, 849, 273, 'PEAK HOLD', onOff(graph.peak), 'graph|peak', 13)}{t.btn(857, 242, 911, 273, 'HOLD', onOff(graph.hold), 'graph|hold', 13)}
      {t.line([[751, 284], [797, 284]], '#8d95a4', 0.6)}{t.line([[866, 284], [911, 284]], '#8d95a4', 0.6)}{t.text(831, 284, 10.5, 'BALLISTICS', 'is-grey')}
      {t.field(751, 292, 849, 323, graph.slow ? 'SLOW' : 'FAST', { list: 'ballistics|' })}{t.btn(857, 292, 911, 323, 'ON', onOff(graph.ballistics), 'graph|ballistics', 13)}
      {t.btn(931, 161, 1017, 201, 'ON', onOff(x.eq.on), flip('eq'))}
      {t.rect(931, 208, 1019, 358, '#191a1c', 3)}
      <Seg t={t} x={950} y={225} h={104} read={(m) => levelAt(m, id, input ? 'dgain' : 'gain')} /><Seg t={t} x={993} y={225} h={104} read={(m) => levelAt(m, id, 'eq')} />
      {scale(t, 971, 225, 104, undefined, 9.5, 13)}
      {t.line([[6, 368], [1021, 368]], '#33363b', 1)}
      {[0, 1, 2, 3].map((i) => {
        const n = first + i + 1
        const x0 = 6 + i * 255
        const b = x.eq.bands[n - 1]
        const end = n === 1 ? 'low' : n === x.eq.bands.length ? 'high' : ''
        return (
          <g key={n}>
            {i > 0 && t.line([[x0 + 1, 376], [x0 + 1, 538]], '#33363b', 1)}
            {t.text(x0 + 126, 380, 13, String(n), 'is-dark')}
            {end && t.btn(x0 + 11, 397, x0 + 57, 426, '', onOff(end === 'low' ? x.eq.lowShelf : x.eq.highShelf), flip(end))}
            {end && <g pointerEvents="none">{(end === 'low' ? [[0, -4], [7, -4], [13, 0], [26, 0]] : [[0, 0], [13, 0], [19, -4], [26, -4]]).length && [1, -1].map((k) => <g key={k}>{t.line((end === 'low' ? [[0, -4], [7, -4], [13, 0], [22, 0]] : [[0, 0], [9, 0], [15, -4], [22, -4]]).map(([a, h]): [number, number] => [x0 + 23 + a, 411.5 + h * k]), (end === 'low' ? x.eq.lowShelf : x.eq.highShelf) ? '#1b202a' : '#8d95a4', 1)}</g>)}</g>}
            {t.btn(x0 + 182, 397, x0 + 247, 431, 'BYPASS', b.bypass ? 'orange' : 'off', flip(`byp-${n}`), 13)}
            {t.knob(x0 + 42, 480, id, `eq-q-${n}`, { label: 'Q', up: 30, boxed: true, dark: true })}
            {t.knob(x0 + 127, 504, id, `eq-f-${n}`, { label: 'FREQUENCY', up: 30, boxed: true, dark: true })}
            {t.knob(x0 + 212, 480, id, `eq-g-${n}`, { label: 'GAIN', up: 30, boxed: true, dark: true })}
          </g>
        )
      })}
    </g>
  )
}
const HANDLES = ['#e2453a', '#ee9a35', '#e5df4a', '#5fcf62', '#4cc3c0', '#5a8df0', '#a56cf0', '#ef7fc0']
/** The bars of the RTA over the graph, 0 dBFS at its top, −60 at its bottom. */
function Rta({ t }: { t: Tools }) {
  const read = (list?: readonly number[]) => (list ?? []).map((v) => Math.round(Math.min(118, Math.max(0, (v + 60) * 1.97)))).join()
  const bars = useMeter((m) => read(m.rta))
  const held = useMeter((m) => read(m.rtaHeld))
  const draw = (list: string, tall: boolean) => (list ? list.split(',').map((v, i) => { const h = Number(v); if (!h) return ''; const x0 = 218 + (i / 120) * 512; return tall ? `M${t.x(x0, 335).toFixed(1)} ${t.y(335).toFixed(1)}V${t.y(335 - h).toFixed(1)}h1.9V${t.y(335).toFixed(1)}Z` : `M${t.x(x0, 335 - h).toFixed(1)} ${t.y(335 - h).toFixed(1)}h1.9v.9h-1.9Z` }).join('') : '')
  return <g data-rta=""><path d={draw(bars, true)} fill="#5d7ea8" fillOpacity={0.85} /><path d={draw(held, false)} fill="#e2453a" /></g>
}

const LEVELS = spread(105, -78, 18)
const DYN_BG: Record<string, string> = { COMP260: 'url(#pm7-w-blue)', 'LEGACY COMP': 'url(#pm7-w-blue)' }
const inPoint = (n: number): MeterPointName => (n ? 'dyn1' : 'eq')
const outPoint = (n: number): MeterPointName => (n ? 'dyn2' : 'dyn1')
function DynPage({ t, id, d, n, b, buses }: { t: Tools; id: string; d: Dynamics; n: 0 | 1; b: boolean; buses: boolean }) {
  const { s } = t
  const o = n * 510
  const gx = (v: number) => o + 183 + ((v + 72) / 90) * 172
  const gy = (v: number) => 333 - ((Math.max(-72, Math.min(18, v)) + 72) / 90) * 168
  const pts = dynLine(d, LEVELS).map((v, i): [number, number, number] => [gx(LEVELS[i]), gy(v), LEVELS[i]]).filter((p, i, all) => p[2] >= -72 && (p[1] < 333 || (all[i + 1]?.[1] ?? 333) < 333)).map(([a, c]): [number, number] => [a, c]) // no line along the graph's bottom (OM p.202)
  const k = `dyn${n + 1}`
  const flip = (what: string) => `flip|${id}|${what}`
  const cue = s.cue.key === `${id}|${n}`
  const src = LISTS[`${k}-src`].get(s, id)
  const srcText = src === 'OTHER PRE EQ' ? screenName(s, d.keySrc) : src === 'DIRECT INPUT' ? d.keySrc : split(src)
  return (
    <g>
      {t.rect(o + 5, 128, o + 512, 566, DYN_BG[d.type] ?? 'url(#pm7-w-dark)', 2, '#0a0b0d', 1)}
      {[[15, 139], [502, 139], [15, 554], [502, 554]].map(([a, c]) => <g key={`${a}${c}`}><circle cx={t.x(o + a, c)} cy={t.y(c)} r={3.6} fill="#777d88" /><path d={`M${t.x(o + a, c) - 2} ${t.y(c) - 2}l4 4m0 -4l-4 4`} stroke="#1b1d21" strokeWidth={0.9} /></g>)}
      {t.text(o + 259, 140, 13.5, buses ? 'DYNAMICS' : `DYNAMICS ${n + 1}`, 'is-grey')}
      {t.field(o + 24, 159, o + 137, 192, d.type, { list: `${k}-type|${id}` })}
      {t.text(o + 79, 235, 10.5, 'BANK', 'is-grey')}
      {t.btn(o + 23, 243, o + 80, 277, 'A', onOff(!b), `bank|${id}|${n + 1}|a`)}{t.btn(o + 82, 243, o + 139, 277, 'B', onOff(b), `bank|${id}|${n + 1}|b`)}
      {t.rect(o + 158, 158, o + 359, 347, '#0f1011', 1.4)}
      {[0, -20, -40, -60].map((v) => <g key={v}>{t.line([[o + 183, gy(v)], [o + 355, gy(v)]], '#34373c', 0.5)}{t.line([[gx(v), 165], [gx(v), 333]], '#34373c', 0.5)}{t.text(o + 180, gy(v), 9.5, String(v), 'is-grey is-plain', 'end')}{t.text(gx(v), 341, 9.5, String(v), 'is-grey is-plain')}</g>)}
      {t.text(o + 180, 166, 9.5, '+18', 'is-grey is-plain', 'end')}{t.text(o + 346, 341, 9.5, '+18', 'is-grey is-plain')}
      {/* the first processor's curve is green, the second's yellow (OM p.203) */}
      {t.line(pts, d.on ? (n ? '#c3cb3f' : '#3fae72') : '#7d828c', 0.7)}
      {t.btn(o + 416, 154, o + 501, 198, 'ON', onOff(d.on), flip(k))}
      {([['GR', 394], ['IN', 436], ['OUT', 488]] as [string, number][]).map(([w, a]) => t.text(o + a, 217, 10.5, w, 'is-grey'))}
      <Reduction t={t} x={o + 390} y={230} h={102} read={(m) => (n ? m.dyn2 : m.dyn1)[id] ?? 0} />
      {[0, -6, -12, -18, -30].map((v, i) => t.text(o + 402, 232 + i * 22, 9.5, String(v), 'is-grey is-plain', 'start'))}
      <Seg t={t} x={o + 441} y={229} h={104} read={(m) => levelAt(m, id, inPoint(n))} /><Seg t={t} x={o + 482} y={229} h={104} read={(m) => levelAt(m, id, outPoint(n))} />
      {scale(t, o + 461, 229, 104, undefined, 9.5, 12)}
      {d.type !== 'DE-ESSER' && <>
        <path d={t.path(o + 10, 359, o + 508, 486, 1)} fill="none" stroke="#aeb5c0" strokeWidth={0.9} />
        {DYN_BG[d.type] && t.rect(o + 10, 359, o + 508, 372, '#b4bac4')}
        {t.text(o + 258, 366, 12, 'KEY IN', DYN_BG[d.type] ? 'is-dark' : 'is-grey')}
        {t.text(o + 90, 401, 10.5, 'SOURCE', 'is-grey')}
        {t.field(o + 47, 408, o + 134, 447, srcText, { list: `${k}-src|${id}` })}
        {t.rect(o + 175, 374, o + 344, 483, '#ffffff14', 2)}
        {['HPF', 'BPF', 'LPF'].map((f, i) => t.btn(o + 179 + i * 56, 380, o + 227 + i * 56, 411, f, onOff(d.keyFilter === f), flip(`keyfilter-${n + 1}-${f}`), 13))}
        {t.knob(o + 215, 448, id, `${k}-keyQ`, { label: 'Q', up: 30, boxed: true })}{t.knob(o + 300, 448, id, `${k}-keyFreq`, { label: 'FREQUENCY', up: 30, boxed: true })}
        {t.btn(o + 383, 408, o + 470, 448, ['KEY IN', 'CUE A'], cue ? 'yellow' : 'off', flip(`keycue-${n + 1}`), 13)}
      </>}
      {dynKnobs(d.type).map(([key, label], i) => t.knob(o + 45 + i * 85, 528, id, `${k}-${key}`, { label, boxed: true, up: 30, gold: d.type === 'COMP260' }))}
    </g>
  )
}
/** Gain reduction, 0 to −36 dB down from the top. */
function Reduction({ t, x, y, h, read }: { t: Tools; x: number; y: number; h: number; read: (m: Pm7Meters) => number }) {
  const gr = useMeter((m) => Math.round(Math.min(1, Math.max(0, -read(m) / 33)) * 40) / 40)
  return <g>{t.rect(x, y, x + 9, y + h, '#1c1d20', 0, '#0a0b0d', 0.7)}{gr > 0 && t.rect(x, y, x + 9, y + h * gr, '#e2453a')}</g>
}
function DynCell({ t, id, d, n, x0, y0 }: { t: Tools; id: string; d: Dynamics; n: number; x0: number; y0: number }) {
  const gate = d.type === 'GATE' || d.type === 'DUCKING'
  return (
    <g>
      {gate
        ? <GateDots x={t.x(x0 + 11, y0 + 16)} ys={[t.y(y0 + 25), t.y(y0 + 16), t.y(y0 + 7)]} id={id} n={d.on ? n : -1} />
        : <><Seg t={t} x={x0 + 14} y={y0 + 5} h={24} w={3} read={(m) => levelAt(m, id, inPoint(n))} />{t.line([[x0 + 8, y0 + 5 - d.threshold * 0.33], [x0 + 18, y0 + 5 - d.threshold * 0.33]], '#eef1f6', 0.9)}</>}
      {t.text(x0 + 40, y0 + 9, 9.5, String(Math.round(d.threshold)), '', 'end')}
      {t.rect(x0 + 23, y0 + 16, x0 + 40, y0 + 28, d.on ? '#e4e6ea' : '#6b7078', 1.6)}{t.text(x0 + 31.5, y0 + 22.5, 9.5, DYN_SHORT[d.type], 'is-dark is-plain')}
    </g>
  )
}

function InsertPage({ t, x, id }: { t: Tools; x: Strip; id: string }) {
  const head = (y: number, text: string) => <>{t.rect(9, y, 1018, y + 14, '#8c8f95', 2)}{t.text(14, y + 8, 12.5, text, 'is-dark is-plain', 'start')}</>
  return (
    <g>
      {[0, 1].map((n) => {
        const y = 137 + n * 172
        return (
          <g key={n}>
            {head(y, `INSERT ${n + 1}`)}
            {t.line([[1018, y + 12], [1018, y + 166]], '#8c8f95', 1.2)}
            {t.text(13, y + 28, 9.5, 'INSERT POINT', 'is-plain', 'start')}
            {t.field(11, y + 33, 109, y + 69, shownPoint(x, x.insertPoint[n]), { list: `ins${n + 1}-point|${id}`, size: 12.5 })}
            {['A', 'B', 'C', 'D'].map((k, i) => {
              const x0 = 134 + i * 199
              return (
                <g key={k}>
                  {t.line([[x0 - 19, y + 95], [x0 - 8, y + 95]], '#aeb5c0', 2)}{t.line([[x0 - 10, y + 91], [x0 - 5, y + 95], [x0 - 10, y + 99]], 'none', 0, '#aeb5c0')}
                  {t.rect(x0, y + 20, x0 + 176, y + 166, '#38393c', 2)}
                  {t.text(x0 + 87, y + 32, 13, k, 'is-grey')}{(() => { const b = insertTitles(t.s, id, n)[i].b; const on = !!b && blockBypassed(t.s.rack, b); return t.btn(x0 + 107, y + 26, x0 + 171, y + 59, 'BYPASS', on ? 'orange' : 'off', b && `rk-byp|${b.kind}|${b.at}|${b.side}`, 13) })()}
                  {insertBlock(t, id, n, i, x0 + 5, y + 66, x0 + 170, y + 122, 14)}
                </g>
              )
            })}
            {t.line([[911, y + 95], [922, y + 95]], '#aeb5c0', 2)}{t.line([[920, y + 91], [925, y + 95], [920, y + 99]], 'none', 0, '#aeb5c0')}
            {t.btn(925, y + 21, 1010, y + 59, 'ON', onOff(x.insert[n]), `flip|${id}|ins-${n + 1}`)}
          </g>
        )
      })}
      {isChannel(x) && <>
        {head(480, 'DIRECT OUT')}{t.line([[1018, 492], [1018, 562]], '#8c8f95', 1.2)}
        {t.text(13, 511, 9.5, 'DIRECT OUT POINT', 'is-plain', 'start')}{t.field(11, 516, 109, 552, x.direct.point, { list: `dout-point|${id}`, size: 12.5 })}
        {t.knob(217, 532, id, 'dout', { label: 'LEVEL' })}
        {t.text(375, 511, 9.5, 'DIRECT OUT PATCH', 'is-plain')}{t.field(323, 516, 422, 552, directName(t.s, id), { id: `port-out|dout ${numOf(id) + 1}`, size: 12.5 })}
        {t.btn(925, 501, 1010, 539, 'ON', onOff(x.direct.on), `flip|${id}|dout`)}
      </>}
    </g>
  )
}
/** DELAY POINT of all input channels; a touch drops the list down. */
function DelayPoints({ t }: { t: Tools }) {
  return (
    <g>
      {Array.from({ length: CHANNELS }, (_, i) => {
        const [x0, y0] = [6 + (i % 12) * 85, 136 + Math.floor(i / 12) * 43]
        const id = `ch ${i + 1}`
        const x = t.s.channels[i]
        return <g key={id}>{t.text(x0 + 3, y0 + 6, 10, `${screenName(t.s, id)} ${x.name}`, '', 'start', 79)}{t.field(x0, y0 + 13, x0 + 82, y0 + 37, x.delay.point, { list: `delay-point|${id}`, size: 9.6 })}</g>
      })}
    </g>
  )
}
function SendsFrom({ t, id }: { t: Tools; id: string }) {
  const { s } = t
  return (
    <g>
      {fromBuses(s).map((bus, i) => {
        const x0 = 5 + i * 85
        const k = sendIndex(s, id, bus)
        const second = numOf(bus) % 2 === 1 && k >= 0 && s.buses.stereo[pairOf(s, id, k)]
        return (
          <g key={bus}>
            {t.rect(x0 - 1, 130, x0 + 82, 487, i % 2 ? '#2d2e30' : '#242527')}{i > 0 && t.line([[x0 - 1.6, 130], [x0 - 1.6, 487]], '#a5abb6', 1)}
            {stripOf(s, bus) && !second && <>{t.name(x0, 130, bus, { id: `sel|${bus}`, on: false, tint: ORANGE })}{sendCell(t, id, bus, x0, 168)}</>}
          </g>
        )
      })}
      {stepper(t, 507, 'step', id)}
      {t.text(279, 528, 14, 'SEND FROM', 'is-grey')}
      {t.line([[45, 493], [45, 527], [222, 527]])}{t.line([[704, 527], [981, 527], [981, 493]])}
    </g>
  )
}

const LIME = '#cfd927'
const RED = '#dc2626'
const group = (t: Tools, x0: number, y0: number, w: number, dca: boolean, n: number, on: boolean, id: string, h = 38) => {
  const tint = dca ? LIME : RED
  const names = dca ? [`DCA ${n + 1}`, t.s.dcas[n].name] : [`MUTE ${n + 1}`, t.s.muteNames[n]]
  const c = on && dca ? 'is-dark' : ''
  return <g key={id} data-btn={id} role="button" className="pm7-btn">{t.rect(x0, y0, x0 + w, y0 + h, on ? tint : '#141518', 0, '#3a404b', 0.5)}{t.rect(x0, y0 + h - 3, x0 + w, y0 + h, tint)}{t.text(x0 + 3, y0 + h * 0.26, 11.8, names[0], c, 'start')}{t.text(x0 + 3, y0 + h * 0.6, 12.5, names[1], c, 'start', w - 6)}</g>
}
function DcaOne({ t, x, id }: { t: Tools; x: Strip; id: string }) {
  const title = (y: number, w: number, text: string) => <>{t.line([[14, y], [514 - w, y]], '#7b808a', 0.7)}{t.text(514, y, 13, text, 'is-grey')}{t.line([[514 + w, y], [1013, y]], '#7b808a', 0.7)}</>
  return (
    <g>
      {t.btn(403, 161, 451, 199, '−', 'dark', 'step|-1', 24)}{t.name(459, 161, id, { w: 116, h: 38, id: '', on: true })}{t.btn(583, 161, 631, 199, '+', 'dark', 'step|1', 24)}
      {t.rect(9, 227, 1017, 465, '#35373a', 3)}
      {title(242, 47, 'DCA ASSIGN')}
      {Array.from({ length: DCAS }, (_, i) => group(t, 15 + (i % 12) * 84, 255 + Math.floor(i / 12) * 60, 73, true, i, x.dca[i], `flip|${id}|dca-${i + 1}`))}
      {title(402, 52, 'MUTE ASSIGN')}
      {Array.from({ length: MUTE_GROUPS }, (_, i) => group(t, 15 + i * 84, 416, 73, false, i, x.muteGroups[i], `flip|${id}|mute-${i + 1}`))}
    </g>
  )
}
/** Twelve small faders of the assign field: in the group lit. */
const miniFaders = (t: Tools, x: number, y: number, ids: string[], dca: boolean, tint: string) => (
  <g key={ids[0]}>
    {[true, false].map((on) => {
      const d = ids.map((id, i) => (inGroup(t.s, id, dca) === on ? `M${t.x(x + i * 8.1, y).toFixed(1)} ${t.y(y).toFixed(1)}V${t.y(y + 36).toFixed(1)}m-1.8 -13h3.6m-3.6 2.2h3.6` : '')).join('')
      return d && <path key={String(on)} d={d} fill="none" stroke={on ? tint : '#3b3e44'} strokeWidth={on ? 1.5 : 1} />
    })}
  </g>
)
const range = (kind: string, from: number, n: number) => Array.from({ length: n }, (_, i) => `${kind} ${from + i + 1}`)
/** ALL DCA (OM p.230) and ALL MUTE (OM p.235). */
function GroupAll({ t, dca }: { t: Tools; dca: boolean }) {
  const { s } = t
  const now = s.ui.assign[dca ? 'dca' : 'mute']
  const safe = !dca && now === MUTE_GROUPS
  const tint = dca ? LIME : safe ? '#2fae6e' : s.muteDimmer[now] > -138 ? '#ee8a2c' : RED
  const what = dca ? 'dca' : 'mute'
  const label = dca ? s.dcas[now].name : safe ? 'MUTE SAFE' : s.muteNames[now]
  const field = (x0: number, y0: number, x1: number, y1: number, page: string, body: ReactNode) => <g data-btn={`choose|${what}||0|${page}`} role="button" className="pm7-btn" key={x0}>{t.rect(x0, y0, x1, y1, '#17181a', 1.4)}{body}</g>
  return (
    <g>
      {!safe && t.rect((dca ? 47 : 44) + (now % 12) * (dca ? 83.3 : 77.2), dca ? 180 : 170, (dca ? 57 : 54) + (now % 12) * (dca ? 83.3 : 77.2), dca ? 246 : 178, '#b9bcc2')}
      {dca
        ? Array.from({ length: DCAS }, (_, i) => <g key={i}>{now === i && t.rect(11 + (i % 12) * 83.3, 140 + Math.floor(i / 12) * 50, 91 + (i % 12) * 83.3, 191 + Math.floor(i / 12) * 50, '#b9bcc2', 1.6)}{group(t, 15 + (i % 12) * 83.3, 146 + Math.floor(i / 12) * 50, 71, true, i, now === i, `group|dca|${i}`)}</g>)
        : <>{Array.from({ length: MUTE_GROUPS }, (_, i) => <g key={i}>{now === i && t.rect(14 + i * 77.2, 129, 91 + i * 77.2, 176, '#b9bcc2', 1.6)}{group(t, 18 + i * 77.2, 133, 67, false, i, now === i, `group|mute|${i}`, 38)}</g>)}
          {t.btn(944, 133, 1010, 170, ['MUTE', 'SAFE'], safe ? 'green' : 'off', `group|mute|${MUTE_GROUPS}`, 12.5)}</>}
      {t.rect(13, 244 + (dca ? 0 : -68), 1004 + (dca ? 0 : 9), 536 + (dca ? 0 : -98), '#303236', 2.4, '#b9bcc2', 1)}
      <g transform={dca ? undefined : `translate(1.4 ${(t.y(0) - t.y(83)).toFixed(1)})`}>
        {!safe && <g data-btn={`name|${what} ${now + 1}`} role="button" className="pm7-btn">{t.rect(29, 263, 182, 302, '#141518', 0, '#3a404b', 0.5)}{t.rect(29, 299, 182, 302, tint)}{t.text(32, 270, 11.8, `${dca ? 'DCA' : 'MUTE'} ${now + 1}`, '', 'start')}{t.text(32, 283, 13, label, '', 'start', 144)}{t.popupMark(176, 267)}</g>}
      </g>
      <g transform={dca ? undefined : `translate(1.4 ${(t.y(0) - t.y(89)).toFixed(1)})`}>
        {t.rect(29, 313, 892, 522, '#232427', 2)}
        {field(37, 319, 477, 516, 'in', <>{Array.from({ length: CHANNELS / 12 }, (_, i) => { const [x0, y0] = [45 + (i % 4) * 111, 335 + Math.floor(i / 4) * 70]; return <g key={i}>{t.text(x0 + 46, y0 - 7, 11, `CH${i * 12 + 1}-${i * 12 + 12}`)}{miniFaders(t, x0 + 2, y0, range('ch', i * 12, 12), dca, tint)}</g> })}</>)}
        {field(485, 319, 703, 516, 'out', <>{Array.from({ length: MIXES / 12 }, (_, i) => { const [x0, y0] = [492 + (i % 2) * 111, 335 + Math.floor(i / 2) * 70]; return <g key={i}>{t.text(x0 + 46, y0 - 7, 11, `MIX${i * 12 + 1}-${i * 12 + 12}`)}{miniFaders(t, x0 + 2, y0, range('mix', i * 12, 12), dca, tint)}</g> })}</>)}
        {field(710, 319, 815, 516, 'out', <>{[0, 1].map((i) => <g key={i}>{t.text(763, 328 + i * 70, 11, `MATRIX${i * 12 + 1}-${i * 12 + 12}`)}{miniFaders(t, 718, 335 + i * 70, range('mtx', i * 12, 12), dca, tint)}</g>)}</>)}
        {field(824, 319, 878, 377, 'out', <>{t.text(851, 328, 11, 'ST')}{miniFaders(t, 847, 335, ['st a', 'st b'], dca, tint)}</>)}
        {[382, 452].map((v) => <g key={v}>{t.line([[43, v], [474, v]], '#7b808a', 0.6)}{t.line([[490, v], [699, v]], '#7b808a', 0.6)}{v < 400 && t.line([[715, v], [811, v]], '#7b808a', 0.6)}</g>)}
        {t.popupMark(883, 318)}
        {t.btn(904, 313, 994, 348, 'CLEAR ALL', 'dark', `clear-group|${what}`, 13)}
        {t.btn(904, 463, 994, 521, 'SET BY SEL', onOff(s.ui.assign.bySel), 'by-sel|', 13)}
      </g>
      {!dca && <>
        {t.line([[15, 450], [430, 450]], '#7b808a', 0.7)}{t.text(514, 450, 13, 'MUTE GROUP MASTER', 'is-grey')}{t.line([[598, 450], [1013, 450]], '#7b808a', 0.7)}
        {s.muteGroups.map((on, i) => {
          const x0 = 16 + i * 84
          return <g key={i}>{i > 0 && t.line([[x0 - 8, 460], [x0 - 8, 556]], '#a5abb6', 1)}{t.btn(x0, 464, x0 + 69, 496, [String(i + 1), s.muteNames[i]], on ? (s.muteDimmer[i] > -138 ? 'orange' : 'red') : 'off', `master|${i}`, 12)}{t.knob(x0 + 34, 531, '', `dimmer-${i}`)}</g>
        })}
      </>}
    </g>
  )
}

/** SIGNAL FLOW (OM p.229): the points of the inserts, delay and direct out over and under the level at each stage. */
const INS_X = [142, 276, 410, 544, 678, 870]
const INS2_X = [194, 328, 462, 596, 737, 923]
const DELAY_X = [219, 353, 487, 621, 755, 889]
const DOUT_X = [167, 301, 435, 569, 703, 813, 923]
function Flow({ t, x, id }: { t: Tools; x: Strip; id: string }) {
  const input = isChannel(x)
  const spot = (x0: number, y0: number, on: boolean, press: string, body?: ReactNode) => <g key={`${x0}${y0}`} data-btn={press} role="button" className="pm7-btn">{t.rect(x0, y0, x0 + 89, y0 + 47, on ? (body ? '#0e0f11' : '#c9ccd1') : '#28292c', 1.6, '#4a4e56', 0.7)}{on && body}</g>
  const letters = (x0: number, y0: number) => <>{['A', 'B', 'C', 'D'].map((k, i) => <g key={k}>{t.text(x0 + 20 + i * 17, y0 + 18, 14, k)}<circle cx={t.x(x0 + 18 + i * 18, y0 + 33)} cy={t.y(y0 + 33)} r={1.7} fill="#33363b" /></g>)}</>
  const names = [['PRE FILTER', 207], ['PRE EQ', 342], [input ? 'PRE DYN 1' : 'PRE DYNA', 472], [input ? 'PRE DYN 2' : 'PRE DELAY', 605], ['PRE FADER', 743], ['POST FADER', 863], ['POST ON', 984]] as [string, number][]
  const stages: [string, number, MeterPointName][] = input
    ? [['GC / GAIN', 21, 'gain'], ['D.GAIN', 105, 'dgain'], ['EQ', 374, 'eq'], ['DYN 1', 508, 'dyn1'], ['DYN 2', 642, 'dyn2'], ['FADER', 776, 'fader'], ['ON', 885, 'on']]
    : [['INPUT', 21, 'gain'], ['EQ', 374, 'eq'], ['DYNA', 508, 'dyn1'], ['DELAY', 642, 'delay'], ['FADER', 776, 'fader'], ['ON', 885, 'on']]
  const arrow = (a: number, y0: number, y1: number) => <g key={`${a}${y0}`}>{t.line([[a, y0], [a, y1]], '#4d5058', 2.4)}{t.line([[a - 5, y0 + (y1 > y0 ? 6 : -6)], [a, y0], [a + 5, y0 + (y1 > y0 ? 6 : -6)]], 'none', 0, '#4d5058')}</g>
  const row = (y0: number, y1: number, label: string) => <g key={label}>{t.rect(12, y0, 1017, y1, '#303134', 2)}{t.text(21, (y0 + y1) / 2, 14, label, 'is-grey', 'start')}</g>
  return (
    <g>
      {row(135, 196, 'INSERT 1')}{row(203, 264, 'INSERT 2')}{input && row(427, 488, 'DELAY')}{input && row(495, 556, 'DIRECT OUT')}
      {INS_X.slice(0, 5).map((a) => arrow(a + 45, 193, 340))}{arrow(915, 193, 272)}{t.line([[915, 271], [967, 271], [967, 340]], '#4d5058', 2.4)}{[203, 337, 471, 605, 739, 983].map((a) => arrow(a, 261, 340))}
      {input && DELAY_X.map((_, i) => arrow([227, 361, 495, 629, 763, 873][i], 351, 432))}{input && DOUT_X.map((_, i) => <g key={i}>{arrow([211, 345, 479, 613, 747, 857, 991][i], 499, 351)}</g>)}
      {t.line([[13, 346], [1012, 346]], '#b9bcc2', 1.8)}{t.line([[1008, 341], [1016, 346], [1008, 351]], 'none', 0, '#b9bcc2')}
      {names.filter((_, i) => input || i !== 5).map(([n, a]) => <g key={n}>{t.rect(a - 32, 272, a + 32, 285, '#1f2022')}{t.text(a, 278, 10.5, n, 'is-grey')}</g>)}
      {[0, 1].map((n) => (n ? INS2_X : INS_X).map((a, i) => { const p = INSERT_POINTS[i]; const y0 = 142 + n * 68; return spot(a, y0, x.insertPoint[n] === p || shownPoint(x, x.insertPoint[n]) === shownPoint(x, p), `point|${id}|ins${n + 1}|${p}`, letters(a, y0)) }))}
      {input && DELAY_X.map((a, i) => spot(a, 434, x.delay.point === CH_POINTS.delay[i], `point|${id}|delay|${CH_POINTS.delay[i]}`))}
      {input && DOUT_X.map((a, i) => spot(a, 502, x.direct.point === CH_POINTS.dout[i], `point|${id}|dout|${CH_POINTS.dout[i]}`))}
      {t.rect(239, 325, 307, 365, '#202124', 2, '#b9bcc2', 1)}{t.text(273, 346, 14, 'HPF/LPF', 'is-grey is-plain')}
      {stages.map(([n, a, point]) => (
        <g key={n}>
          {t.rect(a, 288, a + 69, 416, '#202124', 2, '#b9bcc2', 1)}{t.text(a + 35, 298, 12.5, n, 'is-grey')}{t.text(a + 35, 313, 10.5, 'OUT', 'is-grey')}
          <Seg t={t} x={a + 17} y={324} h={73} w={10} steps={FLOW_STEPS} read={(m) => levelAt(m, id, point)} />
          {[0, -6, -12, -18, -30, -60].map((d) => t.text(a + 28, 324 + (FLOW_STEPS.indexOf(d) + 0.4) * (73 / FLOW_STEPS.length), 9, d ? String(d) : 'OVER', 'is-grey is-plain', 'start'))}
        </g>
      ))}
    </g>
  )
}
const FLOW_STEPS = [0, -3, -6, -9, -12, -15, -18, -24, -30, -40, -50, -60]

// ---- what opens on top

export function Over({ t }: { t: Tools }) {
  const [verb, a = '', b = '', c = '', page = ''] = t.s.ui.sub.split('|')
  switch (verb) {
    case 'scale': return <DelayScale t={t} />
    case 'time': return <DelayTime t={t} id={a} />
    case 'copy': return <Copy t={t} what={a} id={b} bus={Number(c)} />
    case 'set': return <SetType t={t} what={a} id={b} />
    case 'name': return <NameWindow t={t} id={a} kbd={b === 'kbd'} />
    case 'choose': return <Chooser t={t} what={a} id={b} n={c} page={page} />
  }
  return null
}
function DelayScale({ t }: { t: Tools }) {
  const { delayScale, frameRate } = t.s.ui
  const cells: [string, number, number, string[]][] = [['meter', 60, 146, ['343.59', 'm/s']], ['feet', 148, 234, ['1127.26', 'ft/s']], ['sample', 236, 322, ['Fs=', '96 kHz']], ['msec', 324, 410, []], ['frame', 412, 586, []]]
  const [x, y] = [190, 60]
  return (
    <Dialog t={t} title="DELAY SCALE" box={[x, y, x + 645, y + 390]} note="Set delay scale">
      {cells.map(([v, a, b, info]) => <g key={v}>{t.btn(x + a, y + 118, x + b, y + 160, v, onOff(delayScale === v), `pick|scale||${DELAY_SCALES.find((d) => d === v)}`, 13)}{t.lines(x + (a + b) / 2, y + 182, 11.5, info, 'is-grey')}</g>)}
      <path d={t.path(x + 415, y + 172, x + 583, y + 296, 1.4)} fill="none" stroke="#b9bcc2" strokeWidth={0.8} />{t.line([[x + 499, y + 161], [x + 499, y + 172]], '#b9bcc2', 0.8)}
      {t.text(x + 499, y + 184, 12.5, 'FRAME RATE', 'is-grey')}
      <g opacity={delayScale === 'frame' ? 1 : 0.4}>{FRAME_RATES.map((v, i) => t.btn(x + 419 + (i % 3) * 55, y + 210 + Math.floor(i / 3) * 44, x + 469 + (i % 3) * 55, y + 239 + Math.floor(i / 3) * 44, v, onOff(frameRate === v), delayScale === 'frame' ? `pick|frameRate||${v}` : undefined, 13))}</g>
      {t.btn(x + 263, y + 338, x + 380, y + 377, 'CLOSE', 'dark', 'close', 13.5)}
    </Dialog>
  )
}
function DelayTime({ t, id }: { t: Tools; id: string }) {
  const { s } = t
  const [x, y] = [205, 8]
  return (
    <Dialog t={t} title="DELAY TIME" box={[x, y, x + 616, y + 588]} note="Set delay time">
      {t.rect(x + 31, y + 112, x + 584, y + 478, '#303134', 2)}{t.rect(x + 43, y + 190, x + 572, y + 465, '#47484d', 2)}
      {t.btn(x + 193, y + 134, x + 243, y + 174, '−', 'dark', 'time|-1', 24)}{t.name(x + 249, y + 135, id, { w: 116, h: 38, id: '', on: true })}{t.btn(x + 373, y + 134, x + 423, y + 174, '+', 'dark', 'time|1', 24)}
      {t.rect(x + 58, y + 202, x + 203, y + 255, '#0c0d0f', 1.4, '#b9bcc2', 0.9)}
      {!s.ui.entry && t.rect(x + 98, y + 219, x + 162, y + 238, '#43ab7d')}
      {t.text(x + 130, y + 229, 16, s.ui.entry || delayShown(s, stripOf(s, id)?.delay.ms ?? 0))}{t.text(x + 199, y + 271, 14, s.ui.delayScale, '', 'end')}
      {['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', 'CLEAR'].map((k, i) => t.btn(x + 216 + (i % 3) * 72, y + 202 + Math.floor(i / 3) * 65, x + 277 + (i % 3) * 72, y + 256 + Math.floor(i / 3) * 65, k, 'dark', `digit|${k}`, 13.5))}
      {t.btn(x + 440, y + 397, x + 560, y + 451, 'ENTER & NEXT', 'dark', 'time|next', 13.5)}
      {t.btn(x + 125, y + 535, x + 242, y + 574, 'CANCEL', 'dark', 'close', 13.5)}{t.btn(x + 371, y + 535, x + 488, y + 574, 'OK', 'dark', 'time|ok', 13.5)}
    </Dialog>
  )
}
const BUSES = MIXES + MATRICES
const rangeKnobs = (t: Tools, x: number, y: number, key: 'ch' | 'bus', title: string) => {
  const list = t.s.ui.copy[key]
  const id = (n: number) => (key === 'ch' ? `ch ${n + 1}` : busOf('ch', n))
  return (
    <g>
      {t.rect(x, y, x + 172, y + 122, '#38393c', 2)}{t.text(x + 86, y + 10, 12.5, title, 'is-grey')}
      {(['from', 'to'] as const).map((k, i) => <g key={k}>{t.knob(x + 44 + i * 85, y + 58, '', `${k}-${key}`, { label: k.toUpperCase(), value: 0 })}{t.name(x + 4 + i * 85, y + 87, id(list[i]), { w: 80, h: 32, id: '', on: false, tint: key === 'bus' ? ORANGE : undefined })}</g>)}
    </g>
  )
}
const rangeBtns = (t: Tools, x: number, y: number, key: string) => <><path d={t.path(x, y, x + 137, y + 111, 2)} fill="none" stroke="#b9bcc2" strokeWidth={0.8} />{t.btn(x + 12, y + 12, x + 126, y + 50, 'SELECT ALL', 'dark', `range|all|${key}`, 13.5)}{t.btn(x + 12, y + 62, x + 126, y + 100, 'REVERT', 'dark', `range|revert|${key}`, 13.5)}</>
const confirm = (t: Tools, x: number, y: number) => <>{t.btn(x + 283, y + 549, x + 397, y + 587, 'CANCEL', 'dark', 'close', 13.5)}{t.btn(x + 467, y + 549, x + 581, y + 587, 'EXECUTE', 'dark', 'execute|', 13.5)}</>
/** PARAMETER COPY (OM p.224): the value of one send to a range of channels and buses. */
function Copy({ t, what, id, bus }: { t: Tools; what: string; id: string; bus: number }) {
  const { s } = t
  const [x, y] = [85, 0]
  const sends = (stripOf(s, id) as Channel).sends
  const { ch, bus: to } = s.ui.copy
  const gx = (n: number) => x + 339 + (n / CHANNELS) * 428
  const gy = (n: number) => y + 71 + (n / BUSES) * 319
  const value = what === 'level' ? fmtDb(sends.level[bus]) : what === 'pan' ? valueText(s, id, `send-${bus}`) : what === 'on' ? (sends.on[bus] ? 'ON' : 'OFF') : what === 'pre' ? (sends.pre[bus] ? 'PRE' : 'POST') : (['fad', 'on', 'dca'] as const).filter((k) => sends.follow[bus] & FOLLOW[k]).join(' ').toUpperCase() || 'OFF'
  return (
    <Dialog t={t} title="PARAMETER COPY" box={[x, y, x + 855, y + 601]} note={COPY_NAMES[what]}>
      {t.name(x + 61, y + 82, id, { w: 82, h: 32, id: '', on: false })}{t.line([[x + 149, y + 98], [x + 160, y + 98]], '#eef1f6', 2)}{t.line([[x + 157, y + 92], [x + 163, y + 98], [x + 157, y + 104]], 'none', 0, '#eef1f6')}{t.name(x + 168, y + 82, busOf(id, bus), { w: 81, h: 32, id: '', on: false, tint: ORANGE })}
      {t.text(x + 60, y + 134, 13, `COPY  ${value}  TO :`, '', 'start')}
      {what === 'level' && <>{t.text(x + 60, y + 160, 13, 'NOTE: Value will be copied', 'is-warn', 'start')}{t.text(x + 60, y + 176, 13, 'WITHOUT OVERLAY', 'is-warn', 'start')}</>}
      {t.rect(x + 339, y + 71, x + 768, y + 390, '#26272a', 0, '#6b7078', 0.7)}
      {Array.from({ length: CHANNELS / 12 }, (_, i) => t.text(gx(i * 12) + 6, y + 402, 11, i ? String(i * 12 + 1) : 'CH1', 'is-grey'))}
      {Array.from({ length: BUSES / 12 }, (_, i) => t.text(x + 332, gy(i * 12) + 2, 11, i === 0 ? 'MIX1' : i === 5 ? 'MATRIX1' : String((i % 5) * 12 + 1), 'is-grey', 'end'))}
      <path d={t.path(gx(ch[0]), gy(to[0]), Math.max(gx(ch[1] + 1), gx(ch[0]) + 4), Math.max(gy(to[1] + 1), gy(to[0]) + 4))} fill="#8f9a2a" fillOpacity={0.45} stroke="#dfe64a" strokeWidth={0.9} />
      {t.line([[gx(numOf(id)), y + 390], [gx(numOf(id)), gy(bus)], [x + 339, gy(bus)]], '#4cc3c0', 0.6)}{t.text(gx(numOf(id)), gy(bus), 13, '✛', 'is-cyan')}
      {t.text(x + 768, y + 62, 12, '✛ : COPY SOURCE', 'is-grey', 'end')}
      {rangeKnobs(t, x + 86, y + 269, 'bus', 'MIX / MATRIX')}{rangeBtns(t, x + 104, y + 401, 'bus')}
      {rangeKnobs(t, x + 512, y + 425, 'ch', 'CH')}{rangeBtns(t, x + 692, y + 426, 'ch')}
      {confirm(t, x, y)}
    </Dialog>
  )
}
/** PARAMETER SET (OM p.225): the type of an EQ or dynamics, or FOLLOW of the direct outs, for a range of channels. */
function SetType({ t, what, id }: { t: Tools; what: string; id: string }) {
  const { s } = t
  const [x, y] = [85, 0]
  const c = stripOf(s, id) as Channel
  const { ch } = s.ui.copy
  const gx = (n: number) => x + 168 + (n / (CHANNELS - 1)) * 428
  const n = Number(what.slice(3)) - 1
  const value = what === 'eq' ? c.eq.type : what === 'dout' ? (['fad', 'on', 'dca'] as const).filter((k) => c.direct.follow & FOLLOW[k]).join(' ').toUpperCase() || 'OFF' : c.dyn[n].type
  return (
    <Dialog t={t} title="PARAMETER SET" box={[x, y, x + 855, y + 601]} note={what === 'eq' ? 'EQ TYPE' : what === 'dout' ? 'DIRECT OUT FOLLOW' : `DYNAMICS ${n + 1} TYPE`}>
      {t.field(x + 61, y + 82, x + 221, y + 116, value)}
      {t.text(x + 60, y + 132, 13, 'SET  TO :', '', 'start')}
      {t.line([[gx(0), y + 291], [gx(CHANNELS - 1), y + 291]], '#6b7078', 1)}{t.line([[gx(ch[0]), y + 291], [gx(ch[1]) + 2, y + 291]], '#dfe64a', 2)}
      {Array.from({ length: CHANNELS / 12 + 1 }, (_, i) => t.text(gx(Math.min(CHANNELS - 1, i * 12)) + 4, y + 302, 11, i ? String(Math.min(CHANNELS, i * 12 + 1)) : 'CH1', 'is-grey'))}
      {[0, 1].map((k) => { const a = Math.min(gx(ch[1]), gx(ch[0])) + (k ? Math.max(42, gx(ch[1]) - gx(ch[0])) : 0); return <g key={k}>{t.rect(a - 19, y + 308, a + 19, y + 328, '#232425', 0, '#dfe64a', 0.9)}{t.text(a, y + 318, 13, String(ch[k] + 1))}</g> })}
      {rangeKnobs(t, x + 426, y + 334, 'ch', 'CH')}{rangeBtns(t, x + 608, y + 336, 'ch')}
      {confirm(t, x, y)}
    </Dialog>
  )
}
/** DCA ASSIGN and MUTE GROUP ASSIGN (OM p.231), and the channel that keys a dynamics. */
function Chooser({ t, what, id, n, page }: { t: Tools; what: string; id: string; n: string; page: string }) {
  const { s } = t
  const member = (sid: string, x0: number, y0: number, tint?: string) => t.name(x0, y0, sid, { w: 78, h: 33, id: `member|${sid}`, on: chosen(s, sid), tint: tint ?? '#3150b4', size: 12, icons: what === 'key' })
  const title = (y: number, text: string, x1 = 1013, half = 34) => <>{t.line([[9, y], [x1, y]], '#7b808a', 0.7)}{t.rect((x1 + 9) / 2 - half, y - 7, (x1 + 9) / 2 + half, y + 7, '#1f2022')}{t.text((x1 + 9) / 2, y, 13, text, 'is-grey')}</>
  return (
    <Frame t={t} title={what === 'dca' ? 'DCA ASSIGN' : what === 'mute' ? 'MUTE GROUP ASSIGN' : 'KEY IN SOURCE'} y1={602}>
      {[['in', 'INPUT'], ['out', 'OUTPUT']].map(([k, label], i) => t.btn(6 + i * 102, 53, 102 + i * 102, 84, label, page === k ? 'white' : 'dark', `choose|${what}|${id}|${n}|${k}`, 13.5))}
      {what !== 'key' && <>{t.btn(782, 53, 879, 85, 'SET BY SEL', onOff(s.ui.assign.bySel), 'by-sel|', 13.5)}{t.btn(902, 53, 976, 85, 'CLEAR ALL', 'dark', `clear-group|${what}`, 13)}</>}
      {page === 'in'
        ? <>{title(99, what === 'key' ? 'CH' : 'INPUT CHANNEL', 1013, what === 'key' ? 34 : 60)}{range('ch', 0, CHANNELS).map((sid, i) => member(sid, 10 + (i % 12) * 84, 110 + Math.floor(i / 12) * 42))}</>
        : <>{title(99, 'MIX')}{range('mix', 0, MIXES).map((sid, i) => member(sid, 10 + (i % 12) * 84, 110 + Math.floor(i / 12) * 41.5, ORANGE))}{title(389, 'STEREO', 341)}{['st a', 'st b'].map((sid, i) => member(sid, 10 + i * 84, 400, ORANGE))}{title(471, 'MATRIX')}{range('mtx', 0, MATRICES).map((sid, i) => member(sid, 10 + (i % 12) * 84, 482 + Math.floor(i / 12) * 41.5, ORANGE))}</>}
    </Frame>
  )
}
