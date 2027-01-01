// The two touch screens as on the front photo, drawn live from the state: OVERVIEW (OM p.105) on bay L and
// SELECTED CHANNEL VIEW (OM p.99) on bay C. Positions are photo pixels; `du` moves a view to the other bay.
// What a touch does: model/screen.ts; what opens over them: Popups.tsx, Windows.tsx, MeterScreen.tsx.

import { PlugIcon } from './PlugIcons'
import { insertTitles } from './rackParts'
import type { Tools } from './windowParts'
import { PanelDefs } from './panelKit'
import { DynDefs } from './panels/Dyn'
import { EqDefs } from './panels/Eq'
import { ModDefs } from './panels/Mod'
import { IconDefs } from './PlugIcons'
import { memo, useEffect, useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { pm7Usb } from '../recorder'
import { eventText } from '../model/events'
import { useTimeCode } from './timeCode'
import { clockText, wallNow } from '../model/system'
import { sceneEdited, sceneNo, sceneTitle } from '../model/scenes'
import { eqCurve } from '../model/eq'
import { cued, cueIndex, cueLamp } from '../model/cue'
import { MENUS } from '../model/menus'
import { rings } from '../model/screen'
import { mateOf } from '../model/links'
import { DYN_SHORT, dynKnobs, param } from '../model/params'
import { CHANNELS, createPm7State, DCAS, MATRICES, MIXES, OFF_DB, type Channel, type Pm7State, type Strip } from '../model/state'
import { dcaMembers, hasSends, isChannel, kindOf, numOf, stripOf } from '../model/strips'
import { colorOf } from './colors'
import { ICONS } from './icons'
import { fmtDb, fmtFreq, valueText } from './format'
import { at, BAYS, CX, dialPos, HALF, levelPos, outline, SCREEN, U, X } from './geo'
import { SIGNATURE } from './logos'
import { squeeze, textWidth } from './fit'
import { useMeter } from './parts'
import { levelAt, type MeterPointName } from '../meters'
import { recallText } from '../model/filters'

/** `lanes`: the strips on the bay's faders ('' none). */
export interface ScreenProps { state: Pm7State; bay: 0 | 1; lanes: string[] }

/** x of a photo point, moved by `du` to the other bay. */
export type Px = (x: number, y: number) => number
const shift = (du: number): Px => (x, y) => (du ? X(U(x, y) + du, y) : x)
const BAY_C = BAYS[1][0] - BAYS[0][0]
/** The same move for a whole drawing: over the screens the scale of x is a straight line of y. */
export const moved = (du: number) => {
  const slope = (X(CX + 1, 700) - X(CX + 1, 300)) / 400
  return `matrix(1 0 ${du * slope} 1 ${du * (X(CX + 1, 300) - CX - 300 * slope)} 0)`
}

const TAGS: Record<string, string> = { ch: 'CH', mix: 'MX', mtx: 'MT', st: 'ST', dca: 'DCA', cue: 'CUE', mon: 'MON' }
/** 'CH 1', 'MX 12', 'ST A'. */
export const longName = (id: string) => (id ? `${TAGS[kindOf(id)]} ${id.split(' ')[1].toUpperCase()}` : '')
export const nameOf = (s: Pm7State, id: string) => (kindOf(id) === 'dca' ? s.dcas[numOf(id)] : stripOf(s, id))
let blank: Channel | undefined
/** Any strip with a channel's fields, for the views drawn for inputs; what an output lacks is hidden there. */
function asChannel(x: Strip): Channel {
  if (isChannel(x)) return x
  blank ??= createPm7State().channels[0]
  const col = <T,>(k: 'level' | 'on' | 'pre', none: T) => [...Array<T>(MIXES).fill(none), ...((hasSends(x) ? x.sends[k] : Array(24).fill(none)) as T[])]
  return { ...blank, ...x, dyn: [x.dyn[0], x.dyn[0]], toStereo: 'toStereo' in x ? (x.toStereo as boolean[]) : [false, false], sends: { level: col('level', OFF_DB), on: col('on', false), pre: col('pre', false), pan: [], follow: [], prePoint: [], postPoint: [] } }
}

/** `max`: a wider text (a string) is squeezed to it. */
export function S({ x, y, s = 7, a, c = '', p, rot, max, children }: { max?: number; x: number; y: number; s?: number; a?: 'start' | 'end'; c?: string; p?: Px; rot?: number; children: ReactNode }) {
  return <text transform={at(p ? p(x, y) : x, y) + (rot ? ` rotate(${rot})` : '')} y={s * 0.36} fontSize={s} textAnchor={a} className={`pm7-s ${c}`} {...(typeof children === 'string' ? squeeze(textWidth('screen', children, s), max) : {})}>{children}</text>
}
/** A box between two x at its top edge; its sides lean with the panel. */
export const quad = (p: Px, x0: number, x1: number, y0: number, y1: number, r = 0) => {
  const [a, b] = [U(p(x0, y0), y0), U(p(x1, y0), y0)]
  return outline([[X(a, y0), y0], [X(b, y0), y0], [X(b, y1), y1], [X(a, y1), y1]], r)
}
export const BTN = { dark: 'url(#pm7-s-dark)', light: 'url(#pm7-s-light)', red: 'url(#pm7-s-red)', green: 'url(#pm7-s-green)', blue: 'url(#pm7-s-blue)', yellow: 'url(#pm7-s-yellow)', orange: 'url(#pm7-s-orange)', teal: '#2f8d64', off: 'url(#pm7-s-off)', white: 'url(#pm7-s-white)', tab: 'url(#pm7-s-tab)', black: '#040507' }
/** A touch button; its lettering in one or two lines. */
export function B({ p, x0, x1, y0, y1, kind, s = 8.6, btn, children }: { p: Px; x0: number; x1: number; y0: number; y1: number; kind: keyof typeof BTN; s?: number; btn?: string; children?: string | [string, string] }) {
  const lines = typeof children === 'string' ? [children] : children ?? []
  const ym = (y0 + y1) / 2
  const ink = kind === 'light' || kind === 'yellow' ? 'is-dark is-btn' : kind === 'dark' ? 'is-grey is-btn' : 'is-btn'
  return (
    <g data-btn={btn} role={btn && 'button'} className={btn && 'pm7-btn'}>
      <path d={quad(p, x0, x1, y0, y1, 1.6)} fill={BTN[kind]} className="pm7-s-btn" />
      {lines.map((t, i) => <S key={i} p={p} x={(x0 + x1) / 2 - (ym - y0) * 0.02} y={ym + (lines.length === 2 ? (i ? s * 0.6 : -s * 0.55) : 0)} s={s} c={ink}>{t}</S>)}
    </g>
  )
}
const onOff = (on: boolean) => (on ? 'light' : 'dark') as 'light' | 'dark'
/** Header bar with the line down its right side. */
function Head({ p, x0, x1, y, end, text }: { p: Px; x0: number; x1: number; y: number; end: number; text: string }) {
  const u = U(p(x1, y), y)
  return (
    <g>
      <path d={`M${p(x0, y)} ${y}H${p(x1, y) - 4}Q${p(x1, y)} ${y} ${p(x1, y)} ${y + 4}V${y + 8.8}H${p(x0, y)}Z`} className="pm7-s-head" />
      <path d={`M${p(x1, y) - 0.8} ${y + 4}L${X(u, end) - 0.8} ${end}`} className="pm7-s-line is-strip" />
      <S p={p} x={x0 + 4} y={y + 4.8} s={8.6} a="start" c="is-dark is-plain">{text}</S>
    </g>
  )
}
/** A knob on the screen: notched grey rim, coloured middle, white pointer. `pos` 0…1. */
export function K({ p, x, y, r, mid, flat, pos, arc, ink = '#f3f5f9' }: { p: Px; x: number; y: number; r: number; mid?: string; flat?: string; pos: number; arc?: string; ink?: string }) {
  const t = ((-150 + Math.min(1, Math.max(0, pos)) * 300) * Math.PI) / 180
  const d = (k: number) => `${(Math.sin(t) * k).toFixed(2)} ${(-Math.cos(t) * k).toFixed(2)}`
  return (
    <g transform={at(p(x, y), y)}>
      {arc && <path d={`M${-r * 0.81} ${r * 0.965}A${r * 1.26} ${r * 1.26} 0 1 1 ${r * 0.81} ${r * 0.965}`} fill="none" stroke={arc} strokeWidth={r * 0.2} />}
      <circle r={r} fill={flat ?? '#a3acbc'} />
      {mid && <circle r={r * 0.86} fill="none" stroke="#7a8394" strokeWidth={r * 0.22} strokeDasharray={`${r * 0.26} ${r * 0.28}`} />}
      {mid && <circle r={r * 0.6} fill={mid} />}
      <path d={`M${d(mid ? r * 0.2 : r * 0.1)}L${d(r)}`} stroke={ink} strokeWidth={r * 0.17} />
    </g>
  )
}
/** A place on the screens that a touch presses, over what is drawn there. */
const Hit = ({ p, x0, x1, y0, y1, btn }: { p: Px; x0: number; x1: number; y0: number; y1: number; btn: string }) => <path d={quad(p, x0, x1, y0, y1)} fill="#000" fillOpacity={0} data-btn={btn} role="button" className="pm7-btn" />
/** A knob that a touch gives to its encoder; `id`: 'bay|strip|parameter'. */
export const Turn = ({ id, p, x, y, r, children }: { id: string; p: Px; x: number; y: number; r: number; children: ReactNode }) => (
  <g data-turn={id} className="pm7-btn">{children}<circle cx={p(x, y)} cy={y} r={r * 1.3} fill="#000" fillOpacity={0} /></g>
)
/** Status of a gate: closed red, closing yellow, open green (OM p.205); `n` -1: off. */
export const GateDots = ({ x, ys, id, n, r = 1.6 }: { x: number; ys: number[]; id: string; n: number; r?: number }) => {
  const at_ = useMeter((m) => { const g = n < 0 ? 0 : (n ? m.dyn2 : m.dyn1)[id] ?? 0; return g > -0.5 ? 2 : g > -10 ? 1 : 0 })
  return <>{ys.map((y, i) => <circle key={y} cx={x} cy={y} r={r} fill={i === at_ ? ['#e2351f', '#e5c93a', '#43bd72'][i] : '#2b2f36'} />)}</>
}
const isGate = (type: string) => type === 'GATE' || type === 'DUCKING'

/** A channel's icon (ui/icons.ts) in 20 × 16 units, from the bottom left corner; grey unless its channel is selected. */
export const Icon = ({ name = 'Blank', x, y, k, off }: { name?: string; x: number; y: number; k: number; off?: boolean }) =>
  ICONS[name] ? <path transform={`${at(x, y - 15.8 * k)} scale(${(k * 20) / 192})`} d={ICONS[name]} className={off ? 'pm7-s-icon2 is-off' : 'pm7-s-icon2'} /> : null
/** Lettering on a tile filled with a channel colour. */
export const onColor = (color: string) => (/^(YELLOW|CYAN|LTGREEN|WHITE)$/.test(color) ? 'is-dark' : '')

const dots = (cells: [number, number][], r = 1.15) => cells.map(([x, y]) => `M${(x - r).toFixed(1)} ${(y - r).toFixed(1)}h${2 * r}v${2 * r}h${-2 * r}Z`).join('')
/** Thirteen steps of the bridge's meters: two red, six amber, five green. */
const BRIDGE = [0, -3, -6, -9, -12, -15, -18, -21, -24, -30, -40, -50, -60]
const ROW_COLOR = (r: number) => (r < 2 ? 'r' : r < 8 ? 'y' : 'g')

const cellsPath = (p: Px, id: string, x: number, lit: number, cells: Record<string, [number, number][]>, y0: number, pitch: number) => {
  for (let r = 0; r < BRIDGE.length; r++) {
    const y = y0 + r * pitch
    ;(cells[id && r >= BRIDGE.length - lit ? ROW_COLOR(r) : 'off'] ??= []).push([p(x + (y - 213) * 0.05, y), y])
  }
}
/** The columns of one block of the bridge; drawn again when a lit step changes. */
const Columns = memo(function Columns({ du, columns, y0 = 213.3, pitch = 3.78, members }: { du: number; columns: [number, string][]; y0?: number; pitch?: number; members?: string }) {
  const parts = members?.split('|').map((m) => m.split(','))
  const lit = useMeter((m) => columns.map(([, id], i) => { const v = parts ? Math.max(-Infinity, ...parts[i].map((k) => m.strips[k] ?? -Infinity)) : m.strips[id]; return BRIDGE.filter((s) => v >= s).length }).join()).split(',').map(Number)
  const cells: Record<string, [number, number][]> = {}
  columns.forEach(([x, id], i) => cellsPath(shift(du), id, x, lit[i], cells, y0, pitch))
  return <>{Object.entries(cells).map(([k, v]) => <path key={k} d={dots(v, pitch < 3 ? 0.8 : 1.15)} className={`pm7-s-m-${k}`} />)}</>
})
const STEREO: [number, string][] = [[807.5, 'st a'], [812.3, 'st a'], [822.5, 'st b'], [827.3, 'st b']]
/** The blocks of twelve the meter area shows (OM p.190): kind of strip, number of the block, its column of 52.25, name. */
type MeterBlock = [kind: string, n: number, col: number, label: string]
const run12 = (kind: string, count: number, col: number, tag: string): MeterBlock[] => Array.from({ length: count / 12 }, (_, b) => [kind, b, col + b, `${tag}${b * 12 + 1}-${b * 12 + 12}`])
const IN_BLOCKS = run12('ch', CHANNELS, 0, 'CH')
/** Of the PM10's twelve places the PM7's ten hold MIX 1-60, MATRIX 1-24 and the DCAs with a gap each. */
const OUT_BLOCKS = [...run12('mix', MIXES, 0, 'MIX'), ...run12('mtx', MATRICES, 5.45, 'MTRX'), ...run12('dca', DCAS, 7.9, 'DCA')]
function CueMeter({ x, y, bus, side, p }: { x: number; y: number; bus: 0 | 1; side: 0 | 1; p: Px }) {
  const n = useMeter((m) => Math.round(20 * Math.min(1, Math.max(0, (((bus ? m.cueB?.[side] : m.cue[side]) ?? -Infinity) + 60) / 60))))
  return (
    <g transform={at(p(x, y), y)}>
      <rect x={-1.1} y={-10.5} width={2.2} height={22} className="pm7-s-m-off" />
      <rect x={-1.1} y={11.5 - n * 1.1} width={2.2} height={n * 1.1} fill="url(#pm7-s-cue)" />
    </g>
  )
}
/** A strip's level 0 … 1 over 60 dB, in the steps a bar on the screens can show. */
const useLevel = (id: string, point?: MeterPointName) => useMeter((m) => Math.round(60 * Math.min(1, Math.max(0, ((point ? levelAt(m, id, point) : m.strips[id] ?? -60) + 60) / 60))) / 60)
/** Gain reduction of a dynamics processor, hanging from the top of its slot; 30 dB fill it. */
function Reduction({ id, n, x, y, h }: { id: string; n: 0 | 1; x: number; y: number; h: number }) {
  const k = useMeter((m) => Math.round(Math.min(30, Math.max(0, -((n ? m.dyn2 : m.dyn1)[id] ?? 0))) * 2) / 60)
  return <rect data-gr={n + 1} x={x - 1.4} y={y} width={2.8} height={h * k} fill="#f08a24" />
}
/** Something is cued: the CUE meters run. */
const useCued = () => useMeter((m) => Number.isFinite(m.cue[0]))
/** A level bar from the bottom of its slot. */
function LevelBar({ id, x, y, w, h, point }: { id: string; x: number; y: number; w: number; h: number; point?: MeterPointName }) {
  const m = useLevel(id, point)
  return <rect x={x} y={y + h * (1 - m)} width={w} height={h * m} fill="url(#pm7-s-dyn)" />
}

/** The meter area along the top edge: a block of 12 per fader layer, STEREO, CUE. A touch brings the layer to the bay. */
const Bridge = memo(function Bridge({ du, mark, show, members }: { du: number; mark: string; show: string; members: string }) {
  const p = shift(du)
  const side = du ? 'c' : 'l'
  const two = show === 'IN/OUT'
  const blocks = (list: MeterBlock[], y0: number, y1: number) => list.map(([kind, n, col, label]) => {
    const x0 = 170.8 + col * 52.25
    const m = kind === 'dca' ? members.split('/').slice(n * 12, n * 12 + 12).join('|') : undefined
    return (
      <g key={label} data-btn={`bridge|${side}|${kind}|${n}`} role="button" className="pm7-btn">
        <path d={quad(p, x0, x0 + 50.8, y0, y1)} className="pm7-s-black" />
        <S p={p} x={x0 + 28.2 - (y0 - 209) * 0.05} y={y1 - (two ? 3.6 : 5)} s={two ? 6 : label.length > 9 ? 6.6 : 7.4}>{label}</S>
        <Columns du={du} columns={Array.from({ length: 12 }, (_, i) => [x0 + 3.8 + (i % 4) * 3.3 + Math.floor(i / 4) * 15.6, `${kind} ${n * 12 + i + 1}`])} members={m} y0={y0 + (two ? 2 : 3.8)} pitch={two ? 1.9 : 3.78} />
        {mark === `${kind} ${n}` && <path d={quad(p, x0 + 0.6, x0 + 50.6, y0 + 0.5, y1 - 1)} className="pm7-s-frame" />}
      </g>
    )
  })
  return (
    <g>
      <path d={quad(p, 170, 868, 209, 279)} className="pm7-s-bg2" />
      {two ? <>{blocks(IN_BLOCKS, 209.5, 242.6)}{blocks(OUT_BLOCKS, 243.8, 277)}</> : blocks(show === 'OUTPUT' ? OUT_BLOCKS : IN_BLOCKS, 209.5, 277)}
      <g data-btn={`bridge|${side}|st|0`} role="button" className="pm7-btn">
        <path d={quad(p, 801, 834.5, 209.5, 277)} className="pm7-s-black" />
        <S p={p} x={811} y={263.6} s={6.4}>A</S><S p={p} x={826} y={263.6} s={6.4}>B</S><S p={p} x={818.6} y={272.4} s={6.8}>ST</S>
        <Columns du={du} columns={STEREO} />
      </g>
      {([0, 1] as const).map((b) => {
        const y = b * 35.5
        return (
          <g key={b} data-btn={`bridge|${side}|cue|${b}`} role="button" className="pm7-btn">
            <path d={quad(p, 837, 866, 209.5 + y, 241.5 + y)} className="pm7-s-black" />
            <S p={p} x={852 - b * 0.6} y={237.4 + y} s={6.6}>{`CUE ${'AB'[b]}`}</S>
            <CueMeter p={p} x={847.5} y={222 + y} bus={b} side={0} /><CueMeter p={p} x={853.7} y={222 + y} bus={b} side={1} />
          </g>
        )
      })}
    </g>
  )
})

/** The menu buttons' symbols in the console's pixels from the button's corner (OM p.156, and the photo). */
const PATCH_ICON = `M21 5.7H42.2V27H21Z${Array.from({ length: 16 }, (_, k) => (k % 5 ? `M${22.1 + (k % 4) * 5} ${6.8 + Math.floor(k / 4) * 5}h4v4h-4Z` : '')).join('')}`
const SLOTS = [19, 25, 31, 37].map((x, i) => `M${x} ${i === 1 ? 12 : 14}h4v${i === 1 ? 5.6 : 6}h-4ZM${x + 1.2} 9h1.7v${i === 1 ? 1.8 : 3.6}h-1.7Z`).join('')
const MENU: [ReactNode, string[]][] = [
  [<path key="i" fillRule="evenodd" d={`M16 7.6Q16 6 17.6 6H42.4Q44 6 44 7.6V20.8H16Z${SLOTS}`} />, ['SENDS ON', 'FADER']],
  [<g key="i"><path className="is-line" d="M22 20.5C20.6 10 24.8 4.9 30 4.9S39.6 10 39.2 20.5" strokeWidth={2} /><circle cx={24.1} cy={22.6} r={3.4} /><circle cx={35.6} cy={25.1} r={4.8} /></g>, ['MONITOR']],
  [<g key="i"><path fillRule="evenodd" d="M6.8 10H24.6L27.6 12.4H4.2ZM3 13H29V18.6H3ZM3 19.2H29V25H3ZM7 14.2V16.8H18V14.2ZM7 20.2V23H18V20.2ZM32.1 9H33V25H32.1Z" /><circle className="is-line" cx={39.8} cy={18} r={4.1} strokeWidth={1.9} /><circle className="is-line" cx={53.8} cy={18} r={4.1} strokeWidth={1.9} /><path className="is-line" d="M39.8 22.1H53.8" strokeWidth={1.9} /></g>, ['RACK&REC']],
  [<g key="i"><path d="M28 6Q34.2 3.4 38.8 8.2L41 11.8L43.2 10.2L45 13L42 16.6L39.4 15.4L38 13.4Q36.4 13 35 15L33.6 17.2L31.4 15.6Q34 12 31.6 8.6Q30.2 6.8 28 6ZM26 21L28.2 22.8L23 28.6L20 26.2Z" /><path d="M17 9.4A5 5 0 0 0 24.2 14.8L36.4 27.6A2 2 0 0 0 39.8 24.6L26.2 11.9A5 5 0 0 0 20.8 5.4L23.4 8.6L22 11.4L19.2 11.5Z" /></g>, ['SETUP']],
  [<path key="i" fillRule="evenodd" d={PATCH_ICON} />, ['PATCH']],
  [<g key="i"><path fillRule="evenodd" d="M18 10H25V7Q25 5.8 26.2 5.8H35.8Q37 5.8 37 7V10H44V15L33.4 18.6V16.4H28.6V18.6L18 15ZM26.8 10H35.2V7.6H26.8ZM18 16.6L28.6 20.2V22.4H33.4V20.2L44 16.6V26H18Z" /><path d="M51.5 4.2H59L55.2 8.6Z" /></g>, ['CH JOB']],
]
const METER_ICON = [13, 11, 11, 8, 9, 10, 8, 11].map((n, i) => Array.from({ length: n }, (_, k) => `M${i * 4.1} ${-0.8 - k * 1.27}h2.9v.8h-2.9Z`).join('')).join('')
const OPENS = ['', 'monitor', 'rack', 'setup', 'patch', 'job']
/** The first word of the windows each menu button opens. */
const MENU_OF: Record<string, string> = { monitor: 'monitor', rack: 'rack', ins: 'rack', rec: 'rack', setup: 'setup', patch: 'patch', job: 'job' }
/** The time of the internal clock (OM p.88). */
function Clock({ p, state }: { p: Px; state: Pm7State }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [])
  return <S p={p} x={1455.5} y={302} s={8.4}>{clockText({ ...state.setup.date, h12: false }, wallNow())[1].replaceAll(' ', '')}</S>
}
/** The SCENE field while an event list is on: the next event and the time code (OM p.335). */
function EventField({ p, state }: { p: Px; state: Pm7State }) {
  const time = useTimeCode(state)
  const at = state.ui.ev.last + 1
  const next = state.events.list[at]
  return <><S p={p} x={1293.4} y={287.8} s={9.4} a="start">{next ? `${String(at).padStart(4, '0')} ${eventText(state, next)}`.slice(0, 32) : '----'}</S>{state.events.source !== 'OFF' && <S p={p} x={1293.4} y={300} s={8.4} a="start" c="is-grey">{time}</S>}</>
}
/** Selected channel, scene, status and the menu buttons (positions of bay C). */
/** What the status area shows under the network lamps: right column first, as in the manual (OM p.88, pictures p.215 and 227). */
function useStatus(state: Pm7State): [string, string, string?][] {
  const usb = useStore(pm7Usb, (u) => u.mode)
  const all: [boolean, string, string, string?][] = [
    [state.osc.on, 'OSC', '#dbe04c'], [state.monitor.talkback, 'TB', '#dbe04c'], [usb === 'rec', 'REC', '#e2351f', ''], [usb === 'play', 'PLAY', '#12a06a', ''],
    [state.overlay.on, 'OVLY', '#dbe04c'], [state.ui.temp !== '', 'LINK', '#dbe04c'], [state.ui.alt, 'ALT', '#dbe04c'], [state.cue.solo, 'SOLO', '#e2351f', ''],
  ]
  return all.filter(([on]) => on).slice(0, 4).map(([, label, fill, dark]) => [label, fill, dark])
}
const SPOTS = [[1508.4, 1525.2, 288.8], [1485.6, 1502.4, 288.8], [1508.4, 1525.2, 295.4], [1485.6, 1502.4, 295.4]]

/** [E]: the mix is no longer as the current scene has it. Looked at once the hands rest: the whole mix is compared. */
function useEdited(state: Pm7State): boolean {
  const [edited, set] = useState(false)
  useEffect(() => { const t = setTimeout(() => set(sceneEdited(state)), 400); return () => clearTimeout(t) }, [state])
  return edited
}
export function Toolbar({ du, state, bay }: { du: number; state: Pm7State; bay: 0 | 1 }) {
  const busy = useCued()
  const buses = ([1, 2] as const).filter((b) => cued(state, b).length > 0).map((b) => 'AB'[b - 1]).join('+') || (busy ? 'A' : '')
  const status = useStatus(state)
  const edited = useEdited(state)
  const [opened] = (state.ui.popupBay === bay ? state.ui.popup : '').split('/')
  const p = shift(du)
  const { scene } = state
  const more = scene.sel === scene.cur ? state.scenes.filter((x) => x.num > scene.cur).slice(0, 2) : []
  const pill = (x0: number, x1: number, y0: number, y1: number, fill: string) => <path d={quad(p, x0, x1, y0, y1, 2)} fill={fill} />
  return (
    <g>
      <path d={quad(p, 1144, 1789, 280.6, 312.4)} fill="url(#pm7-s-bar)" />
      <path d={quad(p, 1154.8, 1232.5, 283.3, 305.8)} className="pm7-s-sel" />
      <S p={p} x={1157.5} y={288.4} s={7} a="start">{longName(state.selected)}</S>
      <S p={p} x={1157.5} y={300.4} s={9} a="start">{stripOf(state, state.selected)?.name ?? ''}</S>
      <Icon name={state.ui.hideIcons ? undefined : stripOf(state, state.selected)?.icon} x={p(1203, 303.6)} y={303.6} k={1.28} />
      <S p={p} x={1149.5} y={295} s={9} c="is-grey">−</S><S p={p} x={1237.6} y={294.6} s={9} c="is-grey">+</S>
      <Hit p={p} x0={1143} x1={1154.6} y0={283} y1={306} btn="step|-1" /><Hit p={p} x0={1232.8} x1={1242.4} y0={283} y1={306} btn="step|1" />
      <path d={`M${p(1242.6, 281)} 281V312M${p(1276.6, 281)} 281V312`} className="pm7-s-line is-soft" />
      {pill(1246.8, 1273.4, 285.4, 291.4, '#1f63e0')}<S p={p} x={1260} y={288.6} s={6}>CS 1</S>
      {pill(1247, 1273.6, 297.4, 303.6, '#0d9a5a')}<S p={p} x={1260.3} y={300.6} s={6}>2</S>
      {state.events.mode !== 'DISABLE' ? <EventField p={p} state={state} /> : <g className={scene.live ? 'pm7-s-preview' : undefined}>
        <g className={scene.sel === scene.cur ? undefined : 'pm7-blink'}><S p={p} x={1293.4} y={287.8} s={10.6} a="start">{`${sceneNo(scene.sel)}\u00a0 ${scene.sel === scene.cur ? scene.title : sceneTitle(state, scene.sel)}`}</S></g>
        {more.map((x, i) => <S key={x.num} p={p} x={1293.4} y={296.8 + i * 7} s={6.8} a="start" c="is-grey">{`${sceneNo(x.num)} ${x.title}`}</S>)}
      </g>}
      <Clock p={p} state={state} />
      {edited && <g data-status="E">{pill(1470.6, 1479, 283.6, 290.6, '#dbe04c')}<S p={p} x={1474.8} y={287.2} s={6.6} c="is-dark">E</S></g>}
      <Hit p={p} x0={1277.4} x1={1483} y0={281} y1={312} btn={`open|${'lc'[bay]}|scene/list`} />
      <path d={`M${p(1278, 308.4)} 308.4H${p(1483, 308.4)}`} stroke={opened === 'scene' ? '#ffe9c0' : '#6d7583'} strokeWidth={1.4} />
      <path d={quad(p, 1484, 1526, 280.6, 312.4)} className="pm7-s-black" />
      {/* the TWINLANe ring is open (one engine, no RPio), the console network and the engine run, no I/O rack */}
      {([['M', 1485.6, '#dbe04c'], ['C', 1501.6, '#12a06a'], ['D', 1509.8, '#12a06a'], ['R', 1518, '#7b8494']] as [string, number, string][]).map(([c, x, fill]) => <g key={c}>{pill(x, x + 7, 282.4, 288, fill)}<S p={p} x={x + 3.5} y={285.4} s={5.6} c={c === 'M' || c === 'R' ? 'is-dark' : ''}>{c}</S></g>)}
      {status.map(([label, fill, dark = 'is-dark'], i) => { const [a, b, y] = SPOTS[i]; return <g key={label} data-status={label}>{pill(a, b, y, y + 5.8, fill)}<S p={p} x={(a + b) / 2} y={y + 3} s={5.6} c={dark}>{label}</S></g> })}
      {buses && <g data-status="CUE">{pill(1485.6, 1525.6, 302, 308.4, '#dbe04c')}<S p={p} x={1505.4} y={305.4} s={6.4} c="is-dark">{`CUE ${buses}`}</S></g>}
      {MENU.map(([icon, label], i) => {
        const x = 1527.8 + i * 43.45
        const two = label.length > 1
        const on = i ? MENU_OF[opened] === OPENS[i] : state.ui.bays[bay].sof
        return (
          <g key={label[0]}>
            <path d={quad(p, x - 0.8, x + 43.4, 280.6, 312.4)} fill="#0a0d12" /><path d={quad(p, x, x + 42.2, 280.8, 309)} fill="url(#pm7-s-menu)" />
            <path d={`M${p(x, 281.2)} 281.2H${p(x + 42, 281.2)}`} stroke="#59606e" strokeWidth={0.5} />
            <path d={`M${p(x, 308.4)} 308.4H${p(x + 42, 308.4)}`} stroke={on ? '#ffe9c0' : '#6d7583'} strokeWidth={1.4} />
            <g transform={`${at(p(x, 290), 279.1)} scale(.679 .67)`} className={on ? 'pm7-s-icon is-on' : 'pm7-s-icon'}>{icon}</g>
            {label.map((t, k) => <S key={t} p={p} x={x + 21} y={two ? 296.8 + k * 6.1 : 302.8} s={7.2} c={on ? 'is-menu is-on' : 'is-grey is-menu'}>{t}</S>)}
            {(i === 0 || OPENS[i] in MENUS) && <Hit p={p} x0={x} x1={x + 42.2} y0={280.8} y1={311.6} btn={i ? `open|${'lc'[bay]}|${OPENS[i]}` : `key|sof-${'lc'[bay]}`} />}
          </g>
        )
      })}
      <path d={quad(p, 1789.6, 1839.4, 279, 313)} className="pm7-s-bg2" />
      <g transform={at(p(1799, 299.6), 299.6)}><path d={METER_ICON} fill="#8f98a8" /><path d="M33.5 -15.8H38.5L36 -13.2Z" fill="#d6dbe4" /></g>
      <S p={p} x={1814.5} y={304.6} s={7.8} c="is-grey">{state.ui.meters}</S>
      <Hit p={p} x0={1789.6} x1={1839.4} y0={279} y1={313} btn={`list|meters|${'lc'[bay]}|905|166|118|${'lc'[bay]}`} />
    </g>
  )
}

/** The names along the bottom edge, each over its fader. */
const Names = memo(function Names({ state, bay, lanes, mark }: { state: Pm7State; bay: number; lanes: string[]; mark: boolean }) {
  return (
    <g>
      {BAYS[bay].map((u, i) => {
        const id = lanes[i]
        const c = nameOf(state, id)
        const sel = mark && id !== '' && state.selected === id
        const x = (d: number, y: number) => X(u - HALF, y) + d
        return (
          <g key={i}>
            <path d={quad((v) => v, x(1.6, 654.6), x(57.2, 654.6), 654.6, 672)} className={sel ? 'pm7-s-sel' : 'pm7-s-black'} />
            <path d={`M${x(1.6, 671)} 671H${x(57, 671)}`} stroke={colorOf(c?.color ?? 'OFF').screen} strokeWidth={2} />
            <S x={x(4, 658.6)} y={658.6} s={7.2} a="start">{id && longName(id) + (id.startsWith('ch') ? (state.patch.useB[numOf(id)] ? 'B' : 'A') : '')}</S>
            <S x={x(4, 666)} y={666.4} s={9.4} a="start" max={51}>{c?.name ?? ''}</S>
            {id && !state.ui.hideIcons && <Icon name={(c as Strip | undefined)?.icon} x={x(37, 669.6)} y={669.6} k={0.96} off={!sel} />}
            {id && state.ui.temp.split('|').includes(id) && <path d={quad((v) => v, x(1.6, 654.6), x(57.2, 654.6), 631.4, 672)} fill="none" stroke="#f2e23a" strokeWidth={1.6} pointerEvents="none" />}
            {stripOf(state, id) && <Hit p={(v) => v} x0={x(1.6, 654.6)} x1={x(57.2, 654.6)} y0={654.6} y1={672} btn={`sel|${id}`} />}
            <path d={`M${x(0, 654)} 654L${x(0, 672)} 672`} className="pm7-s-line is-strip" />
          </g>
        )
      })}
    </g>
  )
})

const EQ_FREQS = Array.from({ length: 41 }, (_, i) => 20 * 1000 ** (i / 40))
/** The curve as it is heard (model/eq.ts). */
const eqLine = ({ ch, x0, x1, y, h }: { ch: Strip; x0: number; x1: number; y: number; h: number }) =>
  eqCurve(ch, EQ_FREQS).map((db, i) => [x0 + ((x1 - x0) * i) / 40, y - Math.max(-20, Math.min(20, db)) * (h / 20)] as [number, number])

/** One channel of the OVERVIEW: fields top to bottom as on the photo. */
const OverviewStrip = memo(function OverviewStrip({ strip, id: strId, u, selected, mixNames, first, touch, pairs, hide, digital, blocks, dims, cue, lit }: { cue: string; lit: boolean; blocks: string; dims: string; hide: boolean; digital: boolean; strip: Strip; id: string; u: number; selected: boolean; mixNames: string; first: number; touch: string; pairs: string }) {
  const ch = asChannel(strip)
  const input = isChannel(strip)
  const x = (d: number, y: number) => X(u - HALF, y) + d
  const id: Px = (v) => v
  const t = (d: number, y: number, s: number, text: string, c = '', a?: 'start' | 'end', max?: number) => <S key={`${text}${d}${y}`} max={max} x={x(d, y)} y={y} s={s} c={c} a={a}>{text}</S>
  const q = (d0: number, d1: number, y0: number, y1: number, r = 0) => quad(id, x(d0, y0), x(d1, y0), y0, y1, r)
  const names = mixNames.split('\n')
  const arc = (name: string) => (touch !== name ? undefined : selected ? '#b414c0' : '#f0f2f6')
  const turn = (name: string, d: number, y: number, knob: ReactNode) => <Turn id={`l|${strId}|${name}`} p={id} x={x(d, y)} y={y} r={6} key={name}>{knob}</Turn>
  const hit = (d0: number, d1: number, y0: number, y1: number, btn: string) => <Hit p={id} x0={x(d0, y0)} x1={x(d1, y0)} y0={y0} y1={y1} btn={btn} />
  const win = (page: string) => `win|l|ch/${page}|${strId}`
  const eq = eqLine({ ch, x0: x(5, 437.4), x1: x(57, 437.4), y: 437.4, h: 9 })
  const dyn = (d: number, k: 0 | 1, badge: string) => (
    <g key={k}>
      {isGate(ch.dyn[k].type) ? <GateDots x={x(d, 460)} ys={[466, 460, 454]} id={strId} n={ch.dyn[k].on ? k : -1} r={1.4} /> : <>
        <rect x={x(d, 460) - 1} y={452} width={2} height={16} fill="#222833" />
        <LevelBar id={strId} x={x(d, 460) - 1} y={452} w={2} h={16} />
        <path d={`M${x(d, 460) - 3} ${452 + Math.min(16, -ch.dyn[k].threshold * 0.26)}h6`} stroke="#eef1f6" strokeWidth={1} />
      </>}
      {t(d + 13, 455, 7.4, String(Math.round(ch.dyn[k].threshold)))}
      <path d={q(d + 7, d + 18, 460, 466.8, 2)} fill={ch.dyn[k].on ? '#e6eaf1' : '#8d95a4'} />
      {t(d + 12.6, 463.6, 6.6, badge, 'is-dark')}
    </g>
  )
  return (
    <g data-overview={strId}>
      <path d={q(1.6, 57.2, 311, 329.6)} className={selected ? 'pm7-s-sel' : 'pm7-s-name'} />
      <path d={`M${x(1.6, 328.8)} 328.8H${x(57, 328.8)}`} stroke={colorOf(ch.color).screen} strokeWidth={2} />
      {t(4, 316.2, 9.4, ch.name, '', 'start', 51)}
      {lit && <path data-cue={strId} d={q(3, 8 + textWidth('screen', cue, 9), 320, 328.2)} fill="#e8ecf2" />}
      {t(4, 324.2, 9, cue, lit ? 'is-dark' : '', 'start')}
      <Icon name={hide ? undefined : ch.icon} x={x(36.6, 327.6)} y={327.6} k={0.96} off={!selected} />
      {strip.isolate && <path data-iso={strId} d={q(2.4, 56.4, 311.8, 328.8)} fill="none" stroke="#e5638a" strokeWidth={1.6} />}
      <path d={q(1.6, 57.2, 330, 378)} className="pm7-s-bg2" />
      {input && <>
      {ch.gc && <><path d={q(8, 18, 331.6, 337.6, 1)} fill="#2a5fd0" />{t(13, 334.8, 5.4, 'GC')}</>}
      {t(13, 357.4, 6.2, digital ? ch.dgain.toFixed(1) : String(Math.round(ch.gain)))}
      <path d={q(4.6, 23, 360.4, 367.4, 1)} fill={ch.phantom ? '#d8231c' : '#1c222c'} />
      {t(13.8, 364, 6.6, '+48V', ch.phantom ? '' : 'is-dim')}
      {ch.invert && <path d={q(4.6, 23, 368, 375, 1)} fill="#ec5f16" />}{t(14, 371.4, 6, 'Ø', ch.invert ? '' : 'is-dim')}
      {hit(1.6, 28, 358.6, 378, win('gain'))}
      {turn(digital ? 'dgain' : 'gain', 13, 348, <K p={id} x={x(13, 348)} y={348} r={7.4} pos={digital ? (ch.dgain + 96) / 120 : (ch.gain + 6) / 72} arc={arc(digital ? 'dgain' : 'gain')} />)}
      {touch === 'texture' && <path d={q(3.4, 30, 378.2, 399, 1.5)} fill={arc('texture')} />}
      </>}
      <path d={q(1.6, 57.2, 378, 471)} className="pm7-s-black" />
      {input && <>
      <path d={q(4, 29.4, 378.6, 398.6, 1.5)} fill="#a9bfe4" />
      <path d={`M${x(9, 384)} 382.6L${x(11, 394)} 395.4M${x(8.4, 384)} 382.4Q${x(18, 384)} 381 ${x(15.4, 384)} 386Q${x(14, 384)} 388.8 ${x(11, 384)} 390.4L${x(17, 394)} 395`} fill="none" stroke="#3a62b4" strokeWidth={0.9} />
      <path d={q(22.6, 27.4, 380.8, 396.4)} fill="#0a1020" /><path d={q(22.6, 27.4, 396.4 - 15.6 * (ch.silk.on ? Math.max(0.1, ch.silk.texture / 10) : 0.72), 396.4)} fill={ch.silk.color === 'RED' ? '#c33' : '#1d55d8'} />
      </>}
      {input && <g data-turn={`l|${strId}|texture`} className="pm7-btn"><path d={q(4, 29.4, 378.6, 398.6)} fill="#000" fillOpacity={0} /></g>}
      {ch.delay.on && <path d={q(32, 54.6, 381.4, 388.6, 1)} fill="#dfe4ec" />}{t(42.6, 385, 7, 'DELAY', ch.delay.on ? 'is-dark' : 'is-dim')}
      {t(54, 393.4, 7.4, ch.delay.ms.toFixed(2), '', 'end')}
      {hit(30, 57, 379, 399, win('delay'))}
      {input && ch.direct.on && <path d={q(6.6, 29, 400.8, 407.4, 1)} fill="#dfe4ec" />}{input && t(17.6, 404.2, 7, 'D.OUT', ch.direct.on ? 'is-dark' : 'is-dim')}
      {['A', 'B', 'C', 'D'].map((k, i) => t(34.4 + i * 6.2, 404.2, 6.8, k, 'is-grey'))}
      {[0, 1].map((k) => (
        <g key={k}>
          <path d={q(6.6, 29, 409.2 + k * 8, 416 + k * 8, 1)} fill={ch.insert[k] ? '#dfe4ec' : '#1c222c'} />
          {t(17.8, 412.8 + k * 8, 7, `INS ${k + 1}`, ch.insert[k] ? 'is-dark' : 'is-dim')}
          {[0, 1, 2, 3].map((i) => blocks[k * 4 + i] === 'x' && <path key={i} d={q(32 + i * 6.2, 36.8 + i * 6.2, 409.6 + k * 8, 415.4 + k * 8)} fill="#a9bfe4" />)}
          <path d={`M${x(33, 416)} 416.2h22`} className="pm7-s-grid" strokeDasharray=".8 5.4" />
        </g>
      ))}
      <path d={[5, 17.8, 34, 48, 57].map((d) => `M${x(d, 428.6)} 428.6V447`).join('') + [428.6, 447].map((y) => `M${x(5, y)} ${y}H${x(57, y)}`).join('')} className="pm7-s-grid" />
      <polyline points={eq.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')} className={ch.eq.on ? 'pm7-s-curve' : 'pm7-s-curve is-off'} />
      {hit(1.6, 57.2, 400, 426, win('ins'))}{hit(1.6, 57.2, 427, 448.6, win('eq'))}
      {dyn(10.6, 0, DYN_SHORT[ch.dyn[0].type])}
      {input && dyn(36, 1, DYN_SHORT[ch.dyn[1].type])}
      {hit(1.6, 57.2, 449.4, 470.6, win('dyn'))}
      <path d={q(1.6, 57.2, 471, 604.6)} className="pm7-s-bg2" />
      {Array.from({ length: 12 }, (_, i) => {
        const [cx, y] = [i % 2 ? 27.6 : 0, 471.4 + Math.floor(i / 2) * 22.25]
        const bus = first + i
        const on = ch.sends.on[bus]
        if (!hasSends(strip) || (!input && bus < MIXES)) return null
        const own = bus - (input ? 0 : MIXES)
        const [stereo, fixed] = [pairs[i >> 1] === 's', pairs[i >> 1] === 'f']
        const pan = stereo && i % 2 === 0
        const name = `send-${own}`
        const pos = pan ? ((strip.sends.pan[own >> 1] ?? 0) + 63) / 126 : dialPos(ch.sends.level[bus])
        return (
          <g key={i}>
            {t(cx + 4.4, y + 3.4, 5.4, String((bus < MIXES ? bus : bus - MIXES) + 1), 'is-grey')}
            {fixed
              ? <g data-btn={`flip|${strId}|send-on-${own}`} role="button" className="pm7-btn"><path d={q(cx + 8.6, cx + 26, y + 3, y + 14, 1.4)} fill={BTN[on ? 'light' : 'dark']} />{t(cx + 17.3, y + 8.8, 6.6, 'ON', on ? 'is-dark' : 'is-dim')}</g>
              : turn(name, cx + 16.8, y + 8.2, <K p={id} x={x(cx + 16.8, y + 8.2)} y={y + 8.2} r={6.6} flat={pan ? '#a1436d' : on ? '#a3acbc' : '#565e6c'} ink={ch.sends.pre[bus] || pan ? '#f3f5f9' : '#0c0e12'} pos={pos} arc={arc(name)} />)}
            <rect x={x(cx + 3, y + 18)} y={y + 15.6} width={3} height={4.6} fill={on && ch.sends.level[bus] > OFF_DB ? '#e8891e' : '#343c49'} />
            {t(cx + 17.4, y + 18.2, 6.8, names[i], '', undefined, 21)}
          </g>
        )
      })}
      <path d={Array.from({ length: 7 }, (_, i) => `M${x(2, 471.4 + i * 22.25)} ${471.4 + i * 22.25}H${x(57, 471.4 + i * 22.25)}`).join('') + `M${x(28.6, 471.4)} 471.4L${x(28.6, 604.6)} 604.6`} className="pm7-s-line is-soft" />
      <path d={q(1.6, 57.2, 605.4, 631)} className="pm7-s-bg2" />
      {hit(29, 57.2, 605.4, 631, win('st'))}
      {turn('pan', 14, 616.4, <K p={id} x={x(14, 616.4)} y={616.4} r={7.4} flat="#a1436d" pos={(ch.pan + 63) / 126} arc={arc('pan')} />)}
      {t(14, 626, 5.8, ch.pan === 0 ? 'C' : `${ch.pan < 0 ? 'L' : 'R'}${Math.abs(ch.pan)}`)}
      {[0, 1].map((k) => (
        <g key={k}>
          <path d={q(33, 53.4, 610.4 + k * 10, 617.4 + k * 10, 1)} fill={ch.toStereo[k] ? '#dfe4ec' : '#1d232d'} />
          {t(43, 614.2 + k * 10, 6, 'AB'[k], ch.toStereo[k] ? 'is-dark' : 'is-dim')}
        </g>
      ))}
      <path d={q(1.6, 57.2, 631.4, 654)} className="pm7-s-black" />
      {[true, false].map((on) => <path key={String(on)} d={dots(ch.dca.flatMap((v, i) => { const k = i % 12; const y = i < 12 ? 635.8 : 640.8; return v === on ? [[x(5.4 + k * 4.15 + Math.floor(k / 4) * 1.4, y), y] as [number, number]] : [] }), 1.6)} fill={on ? '#e4e84a' : '#262c37'} />)}
      {/* orange with the dimmer above −∞ (online manual p.590) */}
      {(['#e2401f', '#f08a24', '#262c37'] as const).map((c, n) => <path key={c} d={dots(ch.muteGroups.flatMap((v, k) => ((v ? Number(dims[k]) : 2) === n ? [[x(5.4 + k * 4.15 + Math.floor(k / 4) * 1.4, 648.6), 648.6] as [number, number]] : [])), 1.6)} fill={c} />)}
      <path d={`M${x(3, 644.6)} 644.6H${x(56, 644.6)}`} className="pm7-s-line is-soft" />
      {hit(1.6, 57.2, 631.4, 654, win('dca'))}{hit(1.6, 57.2, 311, 329.6, `sel|${strId}`)}
      <path d={`M${X(u - HALF, 311)} 311L${X(u - HALF, 654)} 654`} className="pm7-s-line is-strip" />
    </g>
  )
})

const busNames = (s: Pm7State, kind: string, bank: number) => (kind === 'mtx' ? s.matrices : s.mixes).slice(bank * 12, bank * 12 + 12).map((m, i) => {
  const n = bank * 12 + i + 1
  const tag = kind === 'mtx' ? 'MT' : 'MX'
  return m.name === `${tag}${n}` ? `${tag}${String(n).padStart(2)}` : m.name
}).join('\n')
/** Which block of the meter area a bay's faders are, 'ch 3'; '' for the layers it does not show. */
const blockOf = (lanes: string[]) => (['ch', 'mix', 'mtx', 'dca'].includes(kindOf(lanes[0])) && numOf(lanes[0]) % 12 === 0 && lanes[11] === `${kindOf(lanes[0])} ${numOf(lanes[0]) + 12}` ? `${kindOf(lanes[0])} ${numOf(lanes[0]) / 12}` : '')
/** Members of every DCA, 'ch 1,ch 2/…', for its meters. */
const allMembers = (s: Pm7State) => Array.from({ length: DCAS }, (_, i) => dcaMembers(s, i).join()).join('/')

/** The cue buses a strip goes to: 'A', 'B', or both with `and` between. */
const cueBus = (s: Pm7State, id: string, and: string) => ['A', 'B'].filter((_, b) => s.cue.dest[cueIndex(id)] & (1 << b)).join(and)

export function OverviewScreen({ state, bay, lanes }: ScreenProps) {
  const { sendKind, sendBank } = state.ui.bays[bay]
  const names = busNames(state, sendKind, sendBank)
  const pair0 = ((sendKind === 'mtx' ? MIXES : 0) + sendBank * 12) / 2
  const pairs = Array.from({ length: 6 }, (_, i) => (state.buses.stereo[pair0 + i] ? 's' : state.buses.fixed[pair0 + i] ? 'f' : '-')).join('')
  return (
    <g className="pm7-screen" transform={bay ? moved(BAY_C) : undefined}>
      <path d={quad(shift(0), 170, 868, 209.5, 673)} className="pm7-s-bg" />
      <Bridge du={0} mark={blockOf(lanes)} show={state.ui.meters} members={allMembers(state)} />
      <Toolbar du={-BAY_C} state={state} bay={bay} />
      {BAYS[0].map((u, i) => {
        const id = lanes[i]
        const strip = stripOf(state, id)
        return strip && <OverviewStrip key={i} cue={`CUE ${cueBus(state, id, ' ')}`} lit={cueLamp(state, id) !== ''} dims={state.muteDimmer.map((v) => (v > OFF_DB ? 1 : 0)).join('')} blocks={[0, 1].flatMap((n) => insertTitles(state, id, n).map(({ b }) => (b ? 'x' : '-'))).join('')} digital={state.prefs[bay ? 'gainC' : 'gainL'] === 'DIGITAL GAIN'} hide={state.ui.hideIcons} u={u} id={id} strip={strip} selected={state.selected === id} mixNames={names} first={(sendKind === 'mtx' ? MIXES : 0) + sendBank * 12} touch={state.ui.touch} pairs={pairs} />
      })}
      <Names state={state} bay={0} lanes={lanes} mark />
      <path d={`M${X(BAYS[0][11] + HALF, 311)} 311L${X(BAYS[0][11] + HALF, 672)} 672`} className="pm7-s-line is-strip" />
    </g>
  )
}

const TEAL = '#129484'
/** The tools of an icon that stands on the canvas itself. */
const FLAT = { x: (a: number, b: number) => X(a, b), y: (b: number) => b } as Tools
/** SELECTED CHANNEL VIEW (OM p.99-104). */
export function SelectedScreen({ state, bay, lanes }: ScreenProps) {
  const p = shift(0)
  const strip = stripOf(state, state.selected) ?? state.channels[0]
  const inputs = isChannel(strip)
  const ch = asChannel(strip)
  const n = inputs ? numOf(state.selected) + 1 : 1
  const eqFirst = !inputs && state.ui.eqHigh ? 4 : 0
  const t = (x: number, y: number, s: number, text: string, c = '', a?: 'start' | 'end') => <S key={`${text}${x}${y}`} p={p} x={x} y={y} s={s} c={c} a={a}>{text}</S>
  const id = strip === state.channels[0] ? 'ch 1' : state.selected
  const side = 'lc'[bay]
  const ring = rings(state, bay)
  /** A knob of the selected strip by its parameter's name. */
  const k = (x: number, y: number, r: number, mid: string, name: string, flat?: string) => {
    const v = param(state, id, name)
    return v && <Turn key={name} id={`${side}|${id}|${name}`} p={p} x={x} y={y} r={r}><K p={p} x={x} y={y} r={r} mid={mid || undefined} flat={flat} pos={v.dial ?? v.pos} arc={ring(id, name)} /></Turn>
  }
  const flip = (what: string) => `flip|${id}|${what}`
  const hit = (x0: number, x1: number, y0: number, y1: number, btn: string) => <Hit p={p} x0={x0} x1={x1} y0={y0} y1={y1} btn={btn} />
  const win = (page: string) => `win|${side}|ch/${page}|${id}`
  /** A window that opens over this view itself. */
  const over = (what: string) => `over|${side}|${what}`
  /** What a field drops down, under it. */
  const list = (name: string, x: number, y: number, w: number) => `list|${name}|${id}|${SCREEN.back(x, y).join('|')}|${w}|${side}`
  const black = (x0: number, x1: number, y0: number, y1: number) => <path d={quad(p, x0, x1, y0, y1)} className="pm7-s-black" />
  const cued = cueLamp(state, id) !== ''
  const mate = inputs ? mateOf(state, state.selected) : ''
  const input = state.patch.inputs[n - 1]
  const safe = recallText(state, id)
  const port = (v: string) => (v ? `CS1:${v.replace(' ', '')}` : '----')
  const popup = (x: number, y: number) => <path d={`M${x} ${y}h4.4v-1.6h-4.4ZM${x - 1.4} ${y + 1.6}h3.4v-1h-3.4Z`} fill="#eef1f6" stroke="#eef1f6" strokeWidth={0.8} />
  const vMeter = (x: number, y0: number, y1: number, point: MeterPointName) => {
    return (
      <g key={`${x}${y0}`} data-level={point} transform={at(x, y0)}>
        <rect x={-1.6} width={3.2} height={y1 - y0} fill="#232a35" />
        <LevelBar id={id} point={point} x={-1.6} y={0} w={3.2} h={y1 - y0} />
        <path d={Array.from({ length: Math.floor((y1 - y0) / 2.6) }, (_, i) => `M-1.6 ${i * 2.6}h3.2`).join('')} stroke="#0b0e13" strokeWidth={0.6} />
      </g>
    )
  }
  const eq = eqLine({ ch, x0: 1392, x1: 1539.6, y: 381.6, h: 23.2 })
  const curve = eq.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')
  const eqRow = (i: number) => {
    const b = ch.eq.bands[eqFirst + 3 - i]
    const y = 437.3 + i * 53.2
    const x = (v: number) => X(U(v, 440), y + 20)
    const shelf = i === 0 ? ch.eq.highShelf : ch.eq.lowShelf
    return (
      <g key={i}>
        <path d={quad(p, x(1380.8), x(1545), y, y + 10)} className="pm7-s-bg2" fillOpacity={0.6} />
        <path d={`M${x(1380.6)} ${y}H${x(1545)}`} className="pm7-s-line" />
        {t(x(1386.6), y + 6.6, 7.6, String(eqFirst + 4 - i), 'is-grey is-plain')}
        {t(x(1407), y + 11.8, 6.2, 'Q', 'is-grey')}
        {k(x(1407.6), y + 30.2, 12, TEAL, `eq-q-${eqFirst + 4 - i}`)}
        {t(x(1406.6), y + 45.2, 6.8, b.q.toFixed(1))}
        {(i === 0 || i === 3) && (
          <g>
            <B p={p} x0={x(1424.6)} x1={x(1450.6)} y0={y + 4.2} y1={y + 21} kind={shelf ? 'light' : 'dark'} btn={flip(i === 0 ? 'high' : 'low')} />
            <path d={i === 0 ? `M${x(1431)} ${y + 13}h6q2.4 -3.6 7.6 -3.6M${x(1437)} ${y + 13}q2.4 3.4 7.6 3.4` : `M${x(1444)} ${y + 12.6}h-6q-2.4 -3.4 -7 -3.4M${x(1438)} ${y + 12.6}q-2.4 3.4 -7 3.4`} fill="none" stroke={shelf ? '#1b202a' : '#a9b1c0'} strokeWidth={1.4} pointerEvents="none" />
          </g>
        )}
        {t(x(1465), y + 16, 6.8, 'FREQ', 'is-grey')}
        {k(x(1465.2), y + 34, 12, TEAL, `eq-f-${eqFirst + 4 - i}`)}
        {t(x(1465), y + 49.6, 6.8, fmtFreq(b.freq))}
        <B p={p} x0={x(1481)} x1={x(1504.8)} y0={y + 4.2} y1={y + 20.8} kind={b.bypass ? 'orange' : 'dark'} s={7.4} btn={flip(`byp-${eqFirst + 4 - i}`)}>BYP</B>
        {t(x(1521.8), y + 12, 6.8, 'GAIN', 'is-grey')}
        {k(x(1522.4), y + 30.2, 12, TEAL, `eq-g-${eqFirst + 4 - i}`)}
        {t(x(1522), y + 45.2, 6.8, b.gain.toFixed(1))}
      </g>
    )
  }
  const filter = (i: 0 | 1) => {
    const f = i ? ch.hpf : ch.lpf
    const y = 315.3 + i * 53.2
    return (
      <g key={`f${i}`}>
        {t(1554, y + 3, 7.6, i ? 'HPF' : 'LPF', 'is-grey is-plain', 'start')}
        {t(1574.8, y + 10.6, 6.8, 'FREQ', 'is-grey')}
        {k(1575, y + 29, 11.8, TEAL, i ? 'hpf' : 'lpf')}
        {t(1574.8, y + 44.4, 6.6, fmtFreq(f.freq))}
        <B p={p} x0={1597.5} x1={1636.5} y0={y} y1={y + 19} kind={onOff(f.on)} btn={flip(i ? 'hpf' : 'lpf')}>ON</B>
        {black(1597.3, 1637, y + 23.6, y + 44.6)}
        {t(1617, y + 29.4, 8.8, `-${f.slope}dB`)}
        {t(1619.6, y + 39.6, 8.8, '/oct')}
        <path d={`M${1631} ${y + 26.4}h4l-2 2.4Z`} fill="#fff" />{hit(1597.3, 1637, y + 23.6, y + 44.6, list(i ? 'hpf' : 'lpf', 1597.3, y + 44.6, 100))}
      </g>
    )
  }
  const insert = (i: 0 | 1) => {
    const y = 427.5 + i * 33.2
    return (
      <g key={`i${i}`}>
        {insertTitles(state, id, i).map(({ b, icon }, k) => { const x = [1562.4, 1605.8, 1648.8, 1691.8][k]; return <g key={k}>{black(x, x + 39.7, y, y + 27.4)}{b ? <PlugIcon t={FLAT} type={icon} x={x + 1.4} y={y + 2.4} w={36.8} h={22.6} /> : t(x + 19.7, y + 13.6, 8.6, 'BLANK')}</g> })}
        <B p={p} x0={1739.8} x1={1777} y0={y} y1={y + 19} kind={onOff(ch.insert[i])} btn={flip(`ins-${i + 1}`)}>ON</B>
        {hit(1562.4, 1731.6, y, y + 27.4, win('ins'))}
      </g>
    )
  }
  const dyn = (i: 0 | 1) => {
    const d = ch.dyn[i]
    const y = 493 + i * 81.2
    const gate = isGate(d.type)
    const name = `dyn${i + 1}`
    const spots: [number, number][] = [[1631.8, 0], [1673.5, 0], [1631.8, 1], [1673.5, 1], [1715.8, 1]]
    const cells = dynKnobs(d.type).slice(1).map(([key, label], j) => ({ key, label, x: spots[j][0], row: spots[j][1] }))
    return (
      <g key={`d${i}`}>
        <Head p={p} x0={1553.5} x1={1734.5} y={y} end={y + 77} text={inputs ? `DYNAMICS${i + 1}` : 'DYNAMICS'} />
        {black(1555.3, 1606.5, y + 12, y + 36)}
        {gate ? <GateDots x={1562.6} ys={[y + 31, y + 24, y + 17]} id={id} n={d.on ? i : -1} r={2} /> : <>
          <path d={`M${1562.6} ${y + 14}V${y + 34}`} stroke="#2f3744" strokeWidth={1.4} />
          <Reduction id={id} n={i} x={1562.6} y={y + 14} h={20} />
          <path d={`M${1559} ${y + 14.6 - Math.max(-72, d.threshold) * 0.24}h7`} stroke="#eef1f6" strokeWidth={1.3} />
        </>}
        {vMeter(1571.4, y + 14.4, y + 34.4, i ? 'dyn1' : 'eq')}
        {vMeter(1582.8, y + 14.4, y + 34.4, i ? 'dyn2' : 'dyn1')}
        <path d={Array.from({ length: 6 }, (_, j) => `M1577.6 ${y + 15 + j * 3.8}h3`).join('')} stroke="#c9cfda" strokeWidth={0.8} />
        {t(1597.4, y + 16.4, 6.8, String(Math.round(d.threshold)))}
        <path d={quad(p, 1592.6, 1604, y + 27.4, y + 35, 2)} fill="#e6eaf1" />
        {t(1598.4, y + 31.6, 6, DYN_SHORT[d.type], 'is-dark')}
        {hit(1555.3, 1606.5, y + 12, y + 36, win('dyn'))}
        {t(1583, y + 43, 7, 'THRESHOLD', 'is-grey')}
        {k(1583.6, y + 61, 12, '#454e5e', `${name}-threshold`)}
        {t(1583, y + 76, 6.8, d.threshold.toFixed(1))}
        {cells.map(({ key, label, x, row }) => (
          <g key={key}>
            {t(x, y + 12.4 + row * 36.2, label.length > 8 ? 6 : 7, label, 'is-grey')}
            {k(x, y + 27.4 + row * 36.2, 10, '#454e5e', `${name}-${key}`)}
            {t(x, y + 39.6 + row * 36.2, 6.6, valueText(state, id, `${name}-${key}`))}
          </g>
        ))}
        <path d={`M1613 ${y + 43.6}H1728`} className="pm7-s-line" />
        <B p={p} x0={1693.8} x1={1732.8} y0={y + 1.8} y1={y + 20.8} kind={onOff(d.on)} btn={flip(name)}>ON</B>
      </g>
    )
  }
  // the send columns: a bar per bus, four to a group
  const sendBars = (x0: number, y0: number, from: number, count: number, label: number, color: string, bx: number, full: number) => {
    const bars = Array.from({ length: count }, (_, i) => {
      const lv = ch.sends.level[from + i]
      const y = y0 + 2.8 + (i % 4) * 3.1 + Math.floor(i / 4) * 15.3
      return { y, w: ch.sends.on[from + i] && lv > OFF_DB ? levelPos(lv) * full : 0 }
    })
    return (
      <g key={`${x0}${y0}`}>
        {black(x0, x0 + 44, y0, y0 + 46)}
        <path d={bars.map(({ y }) => `M${bx} ${y}h${full}`).join('')} stroke="#2c3440" strokeWidth={1.8} />
        <path d={bars.filter((b) => b.w).map(({ y, w }) => `M${bx} ${y}h${w.toFixed(1)}`).join('')} stroke={color} strokeWidth={2.1} />
        {[0, 4, 8].map((i) => t(x0 + 5.4, y0 + 3.4 + (i / 4) * 15.3, 6.6, String(label + i)))}
        {popup(x0 + 36.6, y0 + 3)}
        {inputs || hasSends(strip) ? hit(x0, x0 + 44, y0, y0 + 46, `sends|${side}|${from < MIXES ? 'mix' : 'mtx'}|${(from < MIXES ? from : from - MIXES) / 12}`) : null}
      </g>
    )
  }
  return (
    <g className="pm7-screen" transform={bay ? undefined : moved(-BAY_C)}>
      <path d={quad(p, 1141, 1839, 209.5, 673)} className="pm7-s-bg" />
      <Bridge du={BAY_C} mark={blockOf(lanes)} show={state.ui.meters} members={allMembers(state)} />
      <Toolbar du={0} state={state} bay={bay} />
      <path d={quad(p, 1144.5, 1838, 313, 654)} className="pm7-s-bg" />

      <path d={quad(p, 1149.4, 1194.8, 312.6, 338.6, 2)} fill="#8f99ab" />
      <B p={p} x0={1151.6} x1={1192.6} y0={315.4} y1={335.6} kind={ch.isolate ? 'red' : 'dark'} btn={flip('iso')}>ISO</B>
      <B p={p} x0={1209.8} x1={1249.6} y0={315.4} y1={335.2} kind={ch.recallSafe ? 'green' : 'dark'} btn={flip('rcl')}>{['RCL', 'SAFE']}</B>
      {black(1195.8, 1250.5, 340, 360.4)}{t(safe === 'PARTIAL' ? 1219.4 : 1222.2, 350.4, safe === 'PARTIAL' ? 8 : 9, safe)}{popup(1243, 343.4)}{hit(1195.8, 1250.5, 340, 360.4, `open|${side}|scene/safe`)}
      <B p={p} x0={1154} x1={1193.8} y0={367} y1={386.6} kind={ch.soloSafe ? 'green' : 'dark'} btn={flip('solosafe')}>{['SOLO', 'SAFE']}</B>
      <B p={p} x0={1210.8} x1={1250.4} y0={367} y1={386.6} kind={ch.muteSafe ? 'green' : 'dark'} btn={flip('mutesafe')}>{['MUTE', 'SAFE']}</B>
      <path d="M1151 391.6H1254.4M1153.4 488.6H1256" className="pm7-s-line" />
      {'toStereo' in strip && <>
      <B p={p} x0={1154.6} x1={1181.8} y0={403} y1={435.2} kind={onOff(ch.toStereo[0])} btn={flip('st-a')}>{['TO', 'ST A']}</B>
      <B p={p} x0={1156} x1={1183.2} y0={445.4} y1={478} kind={onOff(ch.toStereo[1])} btn={flip('st-b')}>{['TO', 'ST B']}</B>
      </>}
      {t(1221.2, 401.6, 6.6, 'PAN', 'is-grey')}
      {k(1221.4, 419, 11.4, '#7a2436', 'pan')}
      {t(1221.6, 435, 6.6, ch.pan === 0 ? 'C' : `${ch.pan < 0 ? 'L' : 'R'}${Math.abs(ch.pan)}`)}
      {vMeter(1162.4, 495.5, 541.4, 'on')}
      {([['Σ', 496], ['OVER', 500.4], ['-6', 508.2], ['-12', 515.6], ['-18', 522.8], ['-30', 530], ['-60', 541]] as [string, number][]).map(([m, y]) => t(1177.6, y, 6.4, m, 'is-grey'))}
      <path d="M1203.8 493L1206 571.6" className="pm7-s-line" />
      <B p={p} x0={1213.4} x1={1252.4} y0={494} y1={513.2} kind={onOff(ch.on)} btn={flip('on')}>ON</B>
      {t(1232.8, 527, 6.6, 'FADER', 'is-grey')}
      {k(1233.4, 545, 11.4, '#454e5e', 'fader')}
      {black(1214.2, 1253.4, 560.2, 571.6)}{t(1234, 566, 8.8, fmtDb(ch.fader))}
      <B p={p} x0={1157.8} x1={1196.8} y0={551.4} y1={570.4} kind={cued ? 'yellow' : 'dark'} btn={flip('cue')}>{['CUE', cueBus(state, id, '+')]}</B>
      <path d={quad(p, 1153.8, 1258.4, 576.8, 654, 3)} fill="#949eb0" />
      <B p={p} x0={1157.2} x1={1204.4} y0={585} y1={607} kind="dark" btn={over(`lib|ch-${inputs ? 'in' : 'out'}`)} />
      <g pointerEvents="none"><path d="M1175.6 589.6h3.6l1 1.2h6v1.4h-10ZM1174.6 593h12l-1.4 4.4h-10Z" fill="#dde2ea" />{t(1181, 601.4, 7.6, 'LIBRARY')}{popup(1197.6, 588.4)}</g>
      {black(1158.2, 1256, 611, 633.4)}{t(1160.4, 622.8, 8.8, ch.name, '', 'start')}{popup(1249, 614.4)}{hit(1158.2, 1256, 611, 633.4, over(`name|${id}`))}
      {black(1158.6, 1193.4, 635.2, 647.6)}{t(1175.6, 640.6, 8.8, longName(state.selected))}
      <path d={quad(p, 1158.8, 1193.6, 648.2, 652)} fill={colorOf(ch.color).screen} />
      {black(1222.4, 1257.2, 635.2, 647.6)}{t(1239.4, 640.6, 7, mate ? longName(mate) : '---')}
      <path d={quad(p, 1222.6, 1257.4, 648.2, 652)} fill={mate ? colorOf((stripOf(state, mate) ?? ch).color).screen : '#2a303c'} />
      {/* the pair button (OM p.97): CHANNEL PAIRING, or the pairing defeated */}
      <B p={p} x0={1194.2} x1={1222.4} y0={635} y1={653} kind="dark" btn={inputs ? `pair-open|${side}` : undefined} />
      <path d="M1208.4 648.6l-5 -4.8a2.8 2.8 0 0 1 5 -3a2.8 2.8 0 0 1 5 3Z" fill={mate ? '#e8eaee' : '#5a6374'} pointerEvents="none" />
      <path d={`M${1257.8} 315L${1264.2} 650${inputs ? 'M1431.6 316L1432 340' : ''}M1546.8 316L1547.2 338`} className="pm7-s-line is-strip" />

      {inputs && <>
      {black(1263, 1342, 316.4, 338.6)}{t(1300, 322.4, Math.min(8.6, 78 / (port(input).length || 1)), port(input))}{popup(1334.6, 318.8)}{hit(1263, 1342, 316.4, 338.6, over(`port-in|cha ${n}`))}
      {black(1348.6, 1427.4, 316.4, 338.6)}{t(state.patch.inputsB[n - 1] ? 1381 : 1367.6, 323, Math.min(7.6, 68 / (port(state.patch.inputsB[n - 1]).length || 1)), port(state.patch.inputsB[n - 1]))}{popup(1420, 318.8)}{hit(1348.6, 1427.4, 316.4, 338.6, over(`port-in|chb ${n}`))}
      <path d="M1311 338.6V343M1356.4 338.6V343" className="pm7-s-line" />
      {t(1437, 318.8, 7.6, 'D.OUT', 'is-grey is-plain', 'start')}
      {black(1437, 1468.6, 330.2, 338.4)}{t(1452, 334.4, 6.4, fmtDb(ch.direct.level))}
      <B p={p} x0={1472.2} x1={1497} y0={317.4} y1={337.4} kind="dark" btn={win('ins')} /><path d="M1481 323h8v7h-8ZM1479 325v7.4h8" className="pm7-s-line" />
      <B p={p} x0={1502.4} x1={1541.6} y0={317.4} y1={337} kind={onOff(ch.direct.on)} btn={flip('dout')}>ON</B>
      {t(1275, 346, 6.4, 'INPUT :', 'is-grey is-plain')}
      <B p={p} x0={1290.6} x1={1329.4} y0={343} y1={362} kind={onOff(!state.patch.useB[n - 1])} btn={flip('a')}>A</B>
      <B p={p} x0={1330} x1={1369.8} y0={343} y1={362} kind={onOff(state.patch.useB[n - 1])} btn={flip('b')}>B</B>

      <Head p={p} x0={1264} x1={1375.2} y={366.2} end={432.4} text="ANALOG GAIN" />
      {hit(1264, 1375, 366, 432, win('gain'))}{k(1291.8, 397.8, 12.4, '#8b94a5', 'gain')}
      {t(1291.6, 413, 6.6, String(Math.round(ch.gain)))}
      <path d={quad(p, 1280, 1301.4, 416.4, 423.4, 1)} fill={ch.phantom ? '#d8231c' : '#242b36'} />{t(1290.6, 420, 6.4, '+48V', ch.phantom ? '' : 'is-dim')}
      {t(1290.8, 427.8, 6.4, 'HPF', ch.hpf.on ? 'is-grey' : 'is-dim')}
      {vMeter(1311, 387, 408.4, 'gain')}
      <path d="M1313.6 387.6h3M1313.6 391.6h3M1313.6 395.6h3M1313.6 399.6h3M1313.6 403.6h3M1313.6 407.6h3" stroke="#8d95a4" strokeWidth={0.9} />
      <Head p={p} x0={1265.8} x1={1376} y={437.2} end={501.4} text="SILK" />
      <path d={quad(p, 1266.4, 1373.6, 446.6, 501.4)} fill="#aebde2" stroke="#e8ecf5" strokeWidth={1} />
      {t(1291.8, 451.8, 6.8, 'TEXTURE', 'is-blue')}
      <path d={Array.from({ length: 11 }, (_, i) => { const a = ((-140 + i * 28) * Math.PI) / 180; return `M${1292.6 + Math.sin(a) * 11.4} ${469.6 - Math.cos(a) * 11.4}L${1292.6 + Math.sin(a) * 13.8} ${469.6 - Math.cos(a) * 13.8}` }).join('')} stroke="#1b202a" strokeWidth={1} />
      <Turn id={`${side}|${id}|texture`} p={p} x={1292.6} y={469.6} r={11.2}>
        {ring(id, 'texture') && <circle cx={1292.6} cy={469.6} r={13.6} fill="none" stroke={ring(id, 'texture')} strokeWidth={2.2} strokeDasharray="66 20" transform="rotate(130 1292.6 469.6)" />}
        <circle cx={1292.6} cy={469.6} r={11.2} fill="#a32636" />
        <path d="M-1.6 -11.4H1.6V-4.4H-1.6Z" transform={`translate(1292.6 469.6) rotate(${-150 + ch.silk.texture * 30})`} fill="#f3f5f9" />
      </Turn>
      {black(1276.8, 1308.4, 482.2, 488.6)}{t(1292.6, 485.6, 6.4, ch.silk.texture.toFixed(1))}
      {t(1292.4, 494, 5.6, 'approved by', 'is-blue is-plain')}
      <path d={SIGNATURE} transform="translate(-220.4 199.7) scale(0.66)" fill="#2f5a9c" />
      <B p={p} x0={1332.6} x1={1370.6} y0={450.2} y1={469.4} kind={onOff(ch.silk.on)} btn={flip('silk')}>ON</B>
      {t(1350.8, 475, 6, 'BLUE / RED', 'is-blue')}
      <B p={p} x0={1333.4} x1={1371.2} y0={479} y1={498.8} kind={ch.silk.color === 'RED' ? 'red' : 'blue'} btn={flip('silkcolor')} />
      <Head p={p} x0={1266.8} x1={1377.2} y={506.6} end={576.4} text="DIGITAL GAIN" />
      <B p={p} x0={1271.6} x1={1295} y0={517.8} y1={534.6} kind={ch.invert ? 'orange' : 'dark'} s={9} btn={flip('phase')}>Φ</B>
      {k(1294.6, 558.8, 12, '#8b94a5', 'dgain')}
      {t(1294.2, 574.2, 6.8, ch.dgain.toFixed(1))}
      {vMeter(1313.8, 549.6, 570, 'dgain')}
      </>}
      <Head p={p} x0={1268} x1={1378} y={581} end={650} text="DELAY" />
      <B p={p} x0={1337.4} x1={1376.6} y0={582.8} y1={602} kind={onOff(ch.delay.on)} btn={flip('delay')}>ON</B>
      {k(1291, 624.8, 12, '#1478c8', 'delay')}
      {t(1290.6, 638.4, 6.8, ch.delay.ms.toFixed(2))}
      {t(1291, 644.8, 6, 'ms', 'is-grey')}
      {hit(1276, 1306, 637, 648, over(`ask|time|${id}`))}

      <Head p={p} x0={1379} x1={1548} y={343} end={650} text="EQ" />
      {black(1379.4, 1544, 357, 411)}
      <path d={`M1392 358H1539.8V404.8H1392ZM1392 369.7H1539.8M1392 393.2H1539.8M1426 358V404.8M1475 358V404.8M1524.8 358V404.8`} className="pm7-s-grid" />
      <path d={`M1392 381.6L${curve}L1539.6 381.6Z`} className="pm7-s-area" />
      <path d={`M${curve}`} className="pm7-s-curve is-white" />
      {([['+20', 358], ['+10', 369.4], ['0', 380.4], ['-10', 391], ['-20', 402]] as [string, number][]).map(([m, y]) => t(1389.6, y, 5, m, 'is-grey', 'end'))}
      {t(1394, 407.6, 4.8, '20', 'is-grey')}{t(1426, 407.6, 4.8, '100', 'is-grey')}{t(1475, 407.6, 4.8, '1K', 'is-grey')}{t(1524.8, 407.6, 4.8, '10K', 'is-grey')}
      {hit(1379.4, 1544, 343, 411, win('eq'))}
      {vMeter(1486, 414.8, 434.8, 'eq')}
      <B p={p} x0={1503.6} x1={1542.6} y0={414} y1={433.4} kind={onOff(ch.eq.on)} btn={flip('eq')}>ON</B>
      {[0, 1, 2, 3].map(eqRow)}
      <path d={`M${1381} 437.3L${X(U(1381, 437), 650)} 650H${X(U(1545, 437), 650)}L1545 437.3`} className="pm7-s-line is-soft" />

      {filter(0)}
      {filter(1)}
      <path d="M1552 363.6H1638M1553 457.8H1779" className="pm7-s-line" />
      <path d={`M1642.4 315L${1644} 412.6`} className="pm7-s-line is-strip" />
      <Head p={p} x0={1647} x1={1781.6} y={315.4} end={383.4} text="DCA/MUTE ASSIGN" />
      {black(1648.4, 1776, 328.4, 383.6)}
      {Array.from({ length: 12 }, (_, i) => {
        const x = 1661.8 + i * 8.83
        const dot = (y: number, on: boolean, c: string) => <circle key={y} cx={x} cy={y} r={2.5} fill={on ? c : '#2a313d'} />
        return <g key={i}>{t(x, 335.2, 7, String(i + 1))}{dot(341, ch.dca[i], '#e2e64a')}{t(x, 349.2, 7, String(i + 13))}{dot(355, ch.dca[i + 12], '#e2e64a')}{t(x, 369.4, 7, String(i + 1))}{dot(375, ch.muteGroups[i], state.muteDimmer[i] > OFF_DB ? '#f08a24' : '#dd3d1c')}</g>
      })}
      <S p={p} x={1653.6} y={344.6} s={5.8} rot={-90} c="is-grey">DCA</S><S p={p} x={1653.8} y={372} s={5.8} rot={-90} c="is-grey">MUTE</S>
      <path d="M1651 360.8H1771.6M1647 387.6H1781.6" className="pm7-s-line" />
      {popup(1768, 331.6)}{hit(1647, 1781, 315.4, 384, win('dca'))}
      <B p={p} x0={1647.8} x1={1732.4} y0={392.6} y1={412} kind="dark" />{t(1690.4, 402.4, 9, 'SIGNAL FLOW')}{popup(1725.6, 396)}{hit(1647.8, 1732.4, 392.6, 412, win('flow'))}
      <path d="M1780.8 392L1781 412.4" className="pm7-s-line is-strip" />
      {hasSends(strip) && <Head p={p} x0={1786.4} x1={1835} y={315.4} end={488} text="MATRIX" />}
      {hasSends(strip) && sendBars(1787.4, 329.6, 60, 12, 1, '#1fb58f', 1796.4, 24)}
      {hasSends(strip) && sendBars(1787.4, 386, 72, 12, 13, '#1fb58f', 1796.4, 24)}
      <Head p={p} x0={1552.4} x1={1781.6} y={417} end={488} text="INSERT" />
      {insert(0)}
      {insert(1)}
      {dyn(0)}
      {inputs && dyn(1)}
      {inputs && <Head p={p} x0={1739} x1={1834.6} y={493} end={650} text="MIX" />}
      {inputs && [[1740, 505, 0], [1740, 556, 12], [1740, 606.4, 24]].map(([x, y, f]) => sendBars(x, y, f, 12, f + 1, '#1fb58f', 1749.4, 24))}
      {inputs && [[1786.6, 505, 36], [1786.6, 556, 48]].map(([x, y, f]) => sendBars(x, y, f, 12, f + 1, '#e0761a', 1796.4, 24))}
      <Names state={state} bay={1} lanes={lanes} mark={bay === 0 || state.ui.popup !== ''} />
      <path d={`M${X(BAYS[1][11] + HALF, 654)} 654L${X(BAYS[1][11] + HALF, 672)} 672`} className="pm7-s-line is-strip" />
    </g>
  )
}

export const ScreenDefs = memo(function ScreenDefs() {
  const g = (id: string, a: string, b: string, c: string, d: string) => (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="0.5" stopColor={b} /><stop offset="0.5" stopColor={c} /><stop offset="1" stopColor={d} /></linearGradient>
  )
  return (
    <defs>
      <IconDefs />
      {g('pm7-r-bar', '#545456', '#4d4d4f', '#4b4b4d', '#474749')}
      {g('pm7-r-btn', '#464648', '#3d3d3f', '#363638', '#313133')}
      {g('pm7-r-green', '#5db97b', '#3f9e5f', '#37904c', '#3da052')}
      {g('pm7-r-cap', '#dbdbdd', '#737375', '#656567', '#b3b3b5')}
      {g('pm7-a-steel', '#9d9ea1', '#77787b', '#5d5e61', '#47484b')}
      {g('pm7-a-dark', '#55565a', '#464649', '#2c2d2f', '#363739')}
      <PanelDefs /><ModDefs /><EqDefs /><DynDefs />
      <pattern id="pm7-r-stripes" width="8" height="2.42" patternUnits="userSpaceOnUse"><rect width="8" height="2.42" fill="#3d3d3f" /><rect y="1.5" width="8" height="0.8" fill="#28282a" /></pattern>
      <linearGradient id="pm7-r-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#aaaaac" /><stop offset="1" stopColor="#7a7a7c" /></linearGradient>
      {g('pm7-s-dark', '#39414e', '#2f3642', '#262d38', '#222832')}
      {g('pm7-s-light', '#f4f2ec', '#e6e3dc', '#dedbd3', '#cfccc4')}
      {g('pm7-s-red', '#ec7f78', '#e25a52', '#d6281a', '#c9200f')}
      {g('pm7-s-green', '#7fc6a4', '#4fb488', '#189a60', '#0f8f54')}
      {g('pm7-s-blue', '#6b74e8', '#5058de', '#0c10d0', '#0a0cc0')}
      {g('pm7-s-orange', '#f79a5e', '#f27a35', '#ec5f16', '#e25510')}
      {g('pm7-s-off', '#4a4c51', '#3a3c40', '#2a2b2e', '#232427')}
      {g('pm7-s-white', '#f7f7f5', '#ededeb', '#e6e6e3', '#dddcd8')}
      {g('pm7-s-tab', '#e9e9ea', '#c9cacc', '#a8aaad', '#c0c1c4')}
      {g('pm7-w-light', '#ede0c6', '#ebdec3', '#e8dcbe', '#e7dcbf')}
      <radialGradient id="pm7-w-rim"><stop offset="0.6" stopColor="#7d8290" /><stop offset="0.85" stopColor="#6b6f7a" /><stop offset="1" stopColor="#8b8f9b" /></radialGradient>
      <linearGradient id="pm7-w-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1efe6" /><stop offset="0.35" stopColor="#b9b5a8" /><stop offset="0.55" stopColor="#d9d6cb" /><stop offset="0.8" stopColor="#a19d90" /><stop offset="1" stopColor="#cfccc0" /></linearGradient>
      {g('pm7-w-btn', '#3e3f42', '#343538', '#2c2d2f', '#28292b')}
      {g('pm7-w-title', '#54555a', '#4b4c51', '#46474c', '#404146')}
      {g('pm7-w-bg', '#1c1d1f', '#202123', '#202123', '#1a1b1d')}
      {g('pm7-w-dark', '#2a2b2e', '#26272a', '#26272a', '#222326')}
      {g('pm7-w-blue', '#3a536d', '#34495f', '#34495f', '#2c3f53')}
      <linearGradient id="pm7-w-steel" x1="0" y1="0" x2="1" y2="0.25"><stop offset="0" stopColor="#a2a2a5" /><stop offset=".14" stopColor="#b6b6b9" /><stop offset=".3" stopColor="#939396" /><stop offset=".5" stopColor="#858588" /><stop offset=".68" stopColor="#9e9ea1" /><stop offset=".86" stopColor="#b3b3b6" /><stop offset="1" stopColor="#8e8e91" /></linearGradient>
      <linearGradient id="pm7-w-silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c6c8cb" /><stop offset=".35" stopColor="#a5a8ad" /><stop offset=".6" stopColor="#b8bbbf" /><stop offset="1" stopColor="#8f9298" /></linearGradient>
      {g('pm7-s-yellow', '#eef07a', '#e6e95a', '#dcdf30', '#cfd222')}
      {g('pm7-s-bar', '#323946', '#1d232d', '#12161e', '#1a1f29')}
      {g('pm7-s-menu', '#2f3643', '#1e242f', '#12161e', '#0b0e14')}
      <linearGradient id="pm7-s-dyn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e79a2e" /><stop offset="0.55" stopColor="#e8a83a" /><stop offset="0.55" stopColor="#22b877" /><stop offset="1" stopColor="#22b877" /></linearGradient>
      <linearGradient id="pm7-s-cue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c8321a" /><stop offset="0.2" stopColor="#d08a2a" /><stop offset="0.6" stopColor="#b7982f" /><stop offset="0.7" stopColor="#1fa86c" /><stop offset="1" stopColor="#1fa86c" /></linearGradient>
    </defs>
  )
})
