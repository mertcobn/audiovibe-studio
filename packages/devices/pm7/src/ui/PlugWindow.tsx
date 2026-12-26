// The window of a unit of the racks and of a block of an INSERT (OM p.265-297): the frame all of them have, and the knobs of the plug-ins
// without a panel of their own. Panels: PlugPanels.tsx, GEQ and PEQ: GeqWindow.tsx, the Automixer: AutoWindow.tsx.

import type { ReactNode } from 'react'
import { plugType, plugParams, typeLine } from '../model/plugins'
import { blockId, boardOut, geqPair, hasTempo, plugText, sourceText, unitName, geqName, type Block } from '../model/rack'
import { insertOf, knobName, openBlock, shownSide, unitPages } from '../model/rackMenu'
import { geqSize, type PlugUnit } from '../model/rackState'
import { outPortText, portText } from '../model/ports'
import { AutoWindow } from './AutoWindow'
import { GeqWindow } from './GeqWindow'
import { range } from './menuParts'
import { F, Flat } from './flat'
import { Xlrs } from './PlugIcons'
import { Panel, PANELS } from './PlugPanels'
import { copyMark, endField, InsertHead, ioOf, pasteMark } from './Rack'
import { BAR, BG, insertPlace, rackBtn } from './rackParts'
import { Seg, type Tools } from './windowParts'

/** LIBRARY, DEFAULT, COPY, PASTE and COMPARE in the title. */
function Edit({ t, lib, clip }: { t: Tools; lib: string; clip: boolean }) {
  const mark = (x: number, dim: boolean, i: number) => [
    () => t.line([[x - 8, 12], [x - 3, 12], [x - 1, 14], [x + 8, 14], [x + 8, 24], [x - 8, 24]], 'none', 0, '#eef1f6'),
    () => t.line([[x - 5, 11], [x + 2, 11], [x + 5, 14], [x + 5, 24], [x - 5, 24], [x - 5, 11]], '#eef1f6', 0.9),
    () => copyMark(t, x, 17), () => pasteMark(t, x, 17, dim),
    () => <g>{t.line([[x - 8, 13], [x + 8, 13]], dim ? '#656567' : '#eef1f6', 0.9)}{t.line([[x, 11], [x, 24]], dim ? '#656567' : '#eef1f6', 0.9)}{[-7, 7].map((a) => <g key={a}>{t.line([[x + a, 13], [x + a - 4, 20], [x + a + 4, 20], [x + a, 13]], dim ? '#656567' : '#eef1f6', 0.8)}</g>)}</g>,
  ][i]()
  return (
    <g>
      {['LIBRARY', 'DEFAULT', 'COPY', 'PASTE', 'COMPARE'].map((l, i) => {
        const x = 532 + i * 78.2
        const dim = i > 2 && !clip
        return <g key={l}>{rackBtn(t, x, 6, x + 72, 40, '', dim ? 'off' : 'dark', dim ? undefined : i ? `rk-edit|${l.toLowerCase()}` : lib)}<g pointerEvents="none">{mark(x + 36, dim, i)}{t.text(x + 36, 32, 10.5, l, dim ? 'is-dim' : '')}</g></g>
      })}
    </g>
  )
}
/** − and + go through the units of the rack (OM p.265). */
const Unit = ({ t, name }: { t: Tools; name: string }) => <g>{t.rect(0, 2, 1027, 43, BAR)}{rackBtn(t, 7, 6, 45, 39, '−', 'dark', 'rk-go|-1', 24)}{t.rect(50, 6, 177, 39, '#19191b', 1.4)}{t.text(113, 23, 14, name)}{rackBtn(t, 182, 6, 220, 39, '+', 'dark', 'rk-go|1', 24)}{t.btn(959, 5, 1020, 41, '×', 'dark', 'close', 24)}</g>

export const STRIPES = 'url(#pm7-r-stripes)'
/** OVER to −60 with their dB between two pairs of meters. */
const LEVELS: [string, number][] = [['OVER', 314], ['-6dB', 349], ['-12dB', 385], ['-18dB', 421], ['-30dB', 457], ['-60dB', 511]]
const STEPS = [0, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -13, -14, -15, -16, -17, -18, -20, -22, -24, -26, -28, -30, -34, -38, -42, -46, -50, -55, -60]

const color = (name: string) => (/^(SYNC|NOTE)/.test(name) ? 'is-red' : /FB\.?G|FBG|FB\.GAIN|FB\.HI|HI\. ?RATIO|HI\.RATIO|FEEDBACK/.test(name) ? 'is-green' : /DELAY|DLY/.test(name) ? 'is-yellow' : /^(FREQ\.?|DEPTH|AM DEPTH|PM DEPTH|WAVE|PHASE|MOD|OFFSET|STAGE|SPEED|SENSE|DIR)/.test(name) ? 'is-orange' : '')
/** Its knobs, eight to a row; BPM and MIX BAL stand in the last. */
function Knobs({ t, at, side, u }: { t: Tools; at: number; side: number; u: PlugUnit }) {
  const pages = unitPages(u)
  const tail = pages.length > 1 && (pages.at(-1)![7] === 'MIX BAL' || pages.at(-1)![7] === 'BPM') ? pages.length - 1 : -1
  return (
    <g>
      {t.rect(176, 71, 853, 532, '#353537')}
      {[185, 301, 416].map((y) => <g key={y}>{t.line([[187, y], [841, y]], '#8e8e90', 1)}</g>)}
      {pages.map((names, p) => names.map((n, i) => {
        if (!n) return null
        const x = 224 + i * 83
        const y = 129 + (p === tail ? 3 : p) * 116
        return <g key={n}>{t.text(x, y - 38, 12, n, color(n))}{t.knob(x, y, '', knobName(at, side, n), { r: 19.4, value: 0 })}{t.text(x + 5, y + 37, 11.5, plugText(u, side, n), 'is-plain')}</g>
      }))}
    </g>
  )
}
/** What encoders 3-10 turn, along the bottom. */
function Cells({ t, u, side }: { t: Tools; u: PlugUnit | null; side: number }) {
  const names = u ? unitPages(u)[t.s.ui.rk.group] ?? [] : []
  return <g>{t.rect(174, 560, 853, 601, '#19191b')}{range(8).map((i) => { const x = 175 + i * 85; const n = names[i]; return <g key={i}>{i > 0 && t.line([[x, 561], [x, 600]], '#a9a9ab', 1.4)}{u && n && <>{t.rect(x + 6, 568, x + 20, 582, '#e2e2e4', 2)}{t.text(x + 13, 575.6, 10, String(i + 3), 'is-dark')}{t.text(x + 23, 575, n.length > 9 ? Math.min(9, 96 / n.length) : 11, n, color(n), 'start')}{t.text(x + 78, 589, plugText(u, side, n).length > 11 ? 8.6 : 11, plugText(u, side, n), 'is-plain', 'end')}</>}</g> })}</g>
}

function PlugFrame({ t, b, head }: { t: Tools; b: Block; head: ReactNode }) {
  const { s } = t
  const u = s.rack.units[b.at]
  const type = plugType(u.type)!
  const side = shownSide(s, u)
  const dual = u.version === 'DUAL'
  const key = plugParams(type, u.version).some((p) => /KEY IN$/.test(p.name))
  const tags = dual ? 'AB' : 'LR'
  const field = (k: number, out: boolean) => {
    const [x, y] = [out ? 884 : 34, 189 + k * 50]
    return <g key={`${k}${out}`}>{dual ? rackBtn(t, x - 23, y + 8, x - 3, y + 32, tags[k], k === side ? 'light' : 'off', `rk-side|${k}`, 11) : t.text(x - 11, y + 21, 11, tags[k], 'is-grey')}{endField(t, { kind: 'plug', at: b.at, side: k }, out, x, y, 132, 39)}</g>
  }
  const ins = type.ins
  return (
    <g data-plug={u.type}>
      {t.rect(0, 0, 1027, 602, BG)}{head}
      <Edit t={t} lib={`lib|plug|${b.at}.${side}`} clip={!!s.ui.rk.clip} />
      {t.field(12, 50, 164, 110, '', { id: `rk-mount|${s.ui.popup.startsWith('ins/') ? sourceOfPlace(t) : `unit ${b.at}`}` })}<g pointerEvents="none">{t.text(21, 66, 13.5, u.title[side].slice(0, 16), 'is-plain', 'start')}{t.text(21, 83, 11, typeLine(type, u.version), 'is-plain', 'start')}</g>
      {rackBtn(t, 12, 125, 166, 162, 'PARAM SAFE', u.safe[side] ? 'green' : 'off', `rk-safe|plug|${b.at}|${side}`, 13.5)}
      {t.text(99, 180, 10.5, 'INPUT', 'is-grey is-plain')}{t.text(949, 180, 10.5, 'OUTPUT', 'is-grey is-plain')}
      {[0, 1].flatMap((k) => [k < Math.max(ins, dual ? 2 : 1) || ins === 2 ? field(k, false) : null, field(k, true)])}
      {key && <>{t.text(99, 306, 10.5, 'KEY IN', 'is-grey is-plain')}{t.field(34, 315, 166, 354, u.key ? sourceText(u.key) : '----', { id: `port-key|${b.at}` })}</>}
      {hasTempo(u) && <>{t.line([[10, 435], [61, 435]], '#8e8e90', 0.8)}{t.line([[117, 435], [167, 435]], '#8e8e90', 0.8)}{t.text(89, 435, 12, 'TEMPO', 'is-grey')}{t.field(13, 447, 165, 482, u.tempo, { list: 'tempo|' })}</>}
      {rackBtn(t, 944, 71, 1016, 110, 'BYPASS', u.bypass[side] ? 'orange' : 'off', `rk-byp|plug|${b.at}|${side}`, 13)}
      {t.text(898, 301, 12.5, 'IN', 'is-grey')}{t.text(978, 301, 12.5, 'OUT', 'is-grey')}
      {[false, true].map((out) => [0, 1].map((k) => <g key={`${out}${k}`}><Seg t={t} x={(out ? 969 : 889) + k * 20} y={310} h={208} w={12} steps={STEPS} read={ioOf(s, { kind: 'plug', at: b.at, side: !out && ins === 1 ? 0 : k }, out)} />{t.text((out ? 969 : 889) + k * 20, 524, 10, tags[k], 'is-grey is-plain')}</g>))}
      {LEVELS.map(([l, y]) => <g key={l}>{t.text(940, y, 10.5, l, 'is-grey is-plain')}{t.line([[919, y], [923, y]], '#8e8e90', 0.8)}{t.line([[957, y], [962, y]], '#8e8e90', 0.8)}</g>)}
      {[0, 1].map((k) => rackBtn(t, 863 + k * 81, 555, 936 + k * 81, 594, ['CUE', 'AB'[k]], s.ui.rk.cue[k] === blockId({ ...b, side }) ? 'yellow' : 'off', `rk-cue|${k}|${blockId({ ...b, side })}`, 13))}
      {t.rect(174, 47, 854, 559, '#19191b')}{t.rect(176, 49, 852, 558, STRIPES)}
      {u.type in PANELS ? <Panel t={t} at={b.at} side={side} u={u} /> : <Knobs t={t} at={b.at} side={side} u={u} />}
      <Cells t={t} u={u} side={side} />
    </g>
  )
}
/** The block of the open INSERT, as the mount takes it. */
function sourceOfPlace(t: Tools): string {
  const [, n, k] = t.s.ui.popup.split('/')
  return insertPlace(t.s, insertOf(t.s), Number(n), Number(k))
}

/** OUTBOARD (OM p.207): the ports an external device is on. TODO(verify) the second pair of a stereo strip; the OM shows a channel's. */
function BoardWindow({ t, at: n }: { t: Tools; at: number }) {
  const { s } = t
  const u = s.rack.boards[n]
  const sides = u.src[1] ? [0, 1] : [0]
  const b = (side: number): Block => ({ kind: 'board', at: n, side })
  return (
    <g data-plug="OUTBOARD">
      {t.rect(0, 0, 1027, 602, BG)}<InsertHead t={t} />
      {t.field(10, 53, 165, 112, 'MOUNT', { id: `rk-mount|${sourceOfPlace(t)}`, size: 13.5 })}
      {t.rect(173, 47, 852, 561, '#19191b')}{t.rect(177, 49, 850, 559, STRIPES)}
      <Flat t={t} x={426} y={223} w={180} h={136} size={[180, 136]}><Xlrs x={36} y={58} fill="#5c5f69" /><F x={90} y={118} s={30} fill="#5c5f69">OUTBOARD</F></Flat>
      <Cells t={t} u={null} side={0} />
      {t.text(98, 142, 11, 'OUTPUT', 'is-grey is-plain')}{t.text(948, 142, 11, 'INPUT', 'is-grey is-plain')}
      {sides.map((k) => <g key={k}>{sides.length > 1 && [23, 873].map((x) => <g key={x}>{t.text(x, 170 + k * 44, 11, 'LR'[k], 'is-grey')}</g>)}{t.field(33, 151 + k * 44, 165, 190 + k * 44, outPortText(s, boardOut(s.rack, b(k))), { id: `port-out|${boardOut(s.rack, b(k))}` })}{t.field(883, 151 + k * 44, 1015, 190 + k * 44, portText(u.in[k]), { id: `port-in|${blockId(b(k))}` })}</g>)}
      {t.text(897, 262, 12.5, 'OUT', 'is-grey')}{t.text(977, 262, 12.5, 'IN', 'is-grey')}
      {[false, true].map((back) => sides.map((k) => <g key={`${back}${k}`}><Seg t={t} x={(back ? 963 : 903) + (sides.length > 1 ? k * 16 - 8 : 0)} y={271} h={206} w={12} steps={STEPS} read={ioOf(s, b(k), back)} /></g>))}
      {LEVELS.map(([l, y]) => <g key={l}>{t.text(938, y - 40, 10.5, l, 'is-grey is-plain')}{t.line([[919, y - 40], [923, y - 40]], '#8e8e90', 0.8)}{t.line([[955, y - 40], [960, y - 40]], '#8e8e90', 0.8)}</g>)}
      {t.rect(1, 1, 1026, 601, 'none', 0, '#4561b4', 2)}
    </g>
  )
}

export function UnitWindow({ t }: { t: Tools }) {
  const { s } = t
  const b = openBlock(s)
  const ins = s.ui.popup.startsWith('ins/')
  if (!b) {
    return (
      <g>
        {t.rect(0, 0, 1027, 602, BG)}{ins ? <InsertHead t={t} /> : <Unit t={t} name="" />}
        {t.field(10, 53, 165, 112, 'MOUNT', { id: `rk-mount|${ins ? sourceOfPlace(t) : 'rack'}`, size: 13.5 })}
        {t.rect(173, 47, 852, 561, '#19191b')}{t.rect(177, 49, 850, 559, STRIPES)}<Cells t={t} u={null} side={0} />
        {ins && t.rect(1, 1, 1026, 601, 'none', 0, '#4561b4', 2)}
      </g>
    )
  }
  const u = s.rack.units[b.at]
  const clip = !!s.ui.rk.geqClip
  if (b.kind === 'plug') return <PlugFrame t={t} b={b} head={ins ? <InsertHead t={t} /> : <Unit t={t} name={`${unitName(b.at)}${u.version === 'DUAL' ? ` ${'AB'[b.side]}` : ''}`} />} />
  if (b.kind === 'auto') return <AutoWindow t={t} head={ins ? <InsertHead t={t} /> : <Unit t={t} name="GEQ 1" />} />
  if (b.kind === 'board') return <BoardWindow t={t} at={b.at} />
  const g = s.rack.geq[b.at]
  return <GeqWindow t={t} half={b.at} pair={geqPair(s.rack, b.at)} mount={ins ? sourceOfPlace(t) : `geq ${b.at}`} head={<>{ins ? <InsertHead t={t} /> : <Unit t={t} name={geqSize(g.type) === 2 ? `GEQ ${(b.at >> 1) + 1}` : geqName(b.at)} />}<Edit t={t} lib={`lib|${g.peq ? 'peq' : 'geq'}|${b.at}`} clip={clip} /></>} />
}
