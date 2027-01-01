// The parts of the windows on the touch screens (Windows.tsx, MeterScreen.tsx). Positions are the pixels of the
// console's own 1027 × 768 screen, as in the manual's pictures: `kit(oy)` draws with its y counted from `oy` on bay C.
// Boxes follow the panel's perspective; letters and knobs keep their shape.

import type { ReactNode } from 'react'
import { kindOf, numOf, stripOf } from '../model/strips'
import { param } from '../model/params'
import { LISTS, rings } from '../model/screen'
import type { Pm7State } from '../model/state'
import { meterSteps, type Pm7Meters } from '../meters'
import { colorOf } from './colors'
import { valueText } from './format'
import { at, outline, SCREEN } from './geo'
import { useMeter } from './parts'
import { BTN, Icon, onColor, longName, nameOf, S } from './Screens'

export type Tools = ReturnType<typeof kit>
export type Kind = keyof typeof BTN
export type Lines = string | string[]
const INK: Partial<Record<Kind, string>> = { tab: 'is-dark is-btn', light: 'is-dark is-btn', white: 'is-dark is-btn', yellow: 'is-dark is-btn', orange: 'is-btn', dark: 'is-grey is-btn', off: 'is-off is-btn' }
export const onOff = (on: boolean): Kind => (on ? 'light' : 'off')

/** A knob as the windows draw it: a silver knurled rim, its middle dark or in the colour of what it turns. */
function Dial({ x, y, r, mid, flat, pos, arc, gold }: { gold?: boolean;  x: number; y: number; r: number; mid?: string; flat?: string; pos: number; arc?: string }) {
  const a = ((-150 + Math.min(1, Math.max(0, pos || 0)) * 300) * Math.PI) / 180
  const end = `${(Math.sin(a) * r * 0.88).toFixed(2)} ${(-Math.cos(a) * r * 0.88).toFixed(2)}`
  const ring = `M${-r * 0.79} ${r * 0.94}A${r * 1.23} ${r * 1.23} 0 1 1 ${r * 0.79} ${r * 0.94}`
  return (
    <g transform={at(x, y)}>
      {arc && <><path d={ring} fill="none" stroke="#0d0e10" strokeWidth={r * 0.36} /><path d={ring} fill="none" stroke={arc} strokeWidth={r * 0.24} /></>}
      {gold && <>
        <circle r={r * 1.16} fill="#1b1c1e" stroke="#08090b" strokeWidth={0.6} />
        <circle r={r * 1.04} fill="none" stroke="#4d4e50" strokeWidth={r * 0.16} strokeDasharray={`${r * 0.1} ${r * 0.1}`} />
        <circle r={r * 0.92} fill="url(#pm7-w-gold)" stroke="#77736a" strokeWidth={0.4} />
        <path d={`M${(Math.sin(a) * r * 0.2).toFixed(2)} ${(-Math.cos(a) * r * 0.2).toFixed(2)}L${end}`} stroke="#0b0c0d" strokeWidth={r * 0.26} />
      </>}
      {!gold && <><circle r={r * 1.02} fill={flat ?? 'url(#pm7-w-rim)'} stroke="#0d0e10" strokeWidth={0.5} />
      {!flat && <circle r={r * 0.71} fill="none" stroke="#c9ccd8" strokeWidth={r * 0.2} strokeDasharray={`${r * 0.3} ${r * 0.1462}`} />}
      {!flat && <circle r={r * 0.57} fill={mid ?? '#47484c'} stroke="#c9ccd8" strokeWidth={r * 0.13} />}
      <path d={`M0 0L${end}`} stroke="#15161a" strokeWidth={r * 0.26} /><path d={`M0 0L${end}`} stroke="#fff" strokeWidth={r * 0.13} /></>}
    </g>
  )
}
/** Middle of a knob by what it turns: grey for the gains, as on the pictures. */
const MID = (name: string) => (/^io:/.test(name) ? { odelay: '#2c86cf', freq: '#129484', rfreq: '#129484' }[name.split(':')[1]] ?? '' : /^&\d/.test(name) ? '#2ba56b' : /^%/.test(name) ? '#4d666f' : /texture$/.test(name) ? '' : /^@.*hpf|^@.*lpf|^@.*bands/.test(name) ? '#129484' : /delay.*ms$/.test(name) ? '#2c86cf' : /^(pan|csr)$/.test(name) ? '#7a2436' : name === 'delay' ? '#2c86cf' : /^(eq|hpf|lpf)/.test(name) ? '#129484' : name.startsWith('dyn') ? '#59616f' : '')
/** `ky`: a picture whose height was not kept is drawn at that scale. */
export function kit(oy: number, s: Pm7State, bay: number, ky = 1) {
  const { sx, sy, k } = SCREEN
  const ring = rings(s, bay)
  const x = (a: number, b: number) => sx(a, b * ky + oy)
  const y = (b: number) => sy(b * ky + oy)
  const path = (x0: number, y0: number, x1: number, y1: number, r = 0) => outline([[x(x0, y0), y(y0)], [x(x1, y0), y(y0)], [x(x1, y1), y(y1)], [x(x0, y1), y(y1)]], r)
  const rect = (x0: number, y0: number, x1: number, y1: number, fill: string, r = 0, stroke?: string, w = 1) => <path key={`r${x0},${y0},${x1},${y1}`} d={path(x0, y0, x1, y1, r)} fill={fill} stroke={stroke} strokeWidth={stroke && w} />
  const line = (points: [number, number][], stroke = '#8d95a4', w = 0.9, fill = 'none') => <path key={`l${points[0]},${points.at(-1)},${points.length}${fill}`} d={`M${points.map(([a, b]) => `${x(a, b).toFixed(1)} ${y(b).toFixed(1)}`).join('L')}`} stroke={stroke} strokeWidth={w} fill={fill} />
  /** `size` in screen pixels, `b` its middle. */
  const text = (a: number, b: number, size: number, str: string, c = '', anchor?: 'start' | 'end', max?: number) => <S max={max && max * k} key={`${str}${a},${b}`} x={x(a, b)} y={y(b)} s={size * k} c={c} a={anchor}>{str}</S>
  const lines = (a: number, b: number, size: number, list: Lines, c = '', max?: number) => (typeof list === 'string' ? [list] : list).map((t, i, all) => <S key={i} x={x(a, b)} y={y(b + (i - (all.length - 1) / 2) * size * 1.12)} s={size * k} c={c} max={max && max * k}>{t}</S>)
  const btn = (x0: number, y0: number, x1: number, y1: number, label: Lines, kind: Kind, id?: string, size = 14) => (
    <g key={`${id ?? label}${x0},${y0}`} data-btn={id} role={id && 'button'} className={id && 'pm7-btn'}>
      <path d={path(x0, y0, x1, y1, 1.6)} fill={kind === 'dark' ? 'url(#pm7-w-btn)' : kind === 'light' ? 'url(#pm7-w-light)' : BTN[kind]} className="pm7-s-btn" />
      {lines((x0 + x1) / 2, (y0 + y1) / 2, size, label, INK[kind] ?? 'is-btn', x1 - x0 - 4)}
    </g>
  )
  const popupMark = (a: number, b: number) => <g transform={at(x(a, b), y(b))}><path d="M0 -2h3.7v2.2H0Z" fill="#eef1f6" /><path d="M-1.1 -1.5V1.3H2.9" fill="none" stroke="#eef1f6" strokeWidth={0.8} /></g>
  /** A black field. `list`: 'name|strip' of the list it drops down; `id`: what it opens. */
  const field = (x0: number, y0: number, x1: number, y1: number, label: Lines, { list, id, size = 13 }: { list?: string; id?: string; size?: number } = {}) => {
    const press = list ? `list|${list}|${x0}|${Math.round(y1 * ky + oy)}|${Math.max(x1 - x0, 96)}|${'lc'[bay]}` : id
    return (
      <g key={`${list ?? id}${x0},${y0}`} data-btn={press} role={press && 'button'} className={press && 'pm7-btn'}>
        <path d={path(x0, y0, x1, y1, 1.4)} fill="#08090b" stroke="#3a404b" strokeWidth={0.6} />
        {lines((x0 + x1) / 2, (y0 + y1) / 2, size, label, '', x1 - x0 - 4)}
        {list && <path d={`M${x(x1 - 12, y0)} ${y(y0 + 4)}h5l-2.5 3Z`} fill="#eef1f6" />}
        {!list && id && popupMark(x1 - 9, y0 + 7)}
      </g>
    )
  }
  /** A channel's name box; `id`: what a touch does (selects it unless given). */
  const name = (x0: number, y0: number, strip: string, { w = 80, h = 32, id = `sel|${strip}`, on = s.selected === strip, tint, size = 12.5, icons = true }: { w?: number; h?: number; id?: string; on?: boolean; tint?: string; size?: number; icons?: boolean } = {}) => {
    const c = nameOf(s, strip)
    const color = tint ?? colorOf(c?.color ?? 'OFF').screen
    const lit = on ? tint ?? (c?.color === 'OFF' ? '#3150b4' : color) : '#16181c'
    const ink = on && !tint ? onColor(c?.color ?? '') : ''
    return (
      <g key={`n${strip}${x0},${y0}`} data-btn={id || undefined} role={id && 'button'} className={id && 'pm7-btn'}>
        <path d={path(x0, y0, x0 + w, y0 + h)} fill={lit} stroke="#3a404b" strokeWidth={0.5} />
        <path d={path(x0, y0 + h - 3, x0 + w, y0 + h)} fill={color} />
        {icons && !s.ui.hideIcons && <Icon name={c?.icon} x={x(x0 + w - 31, y0 + h - 5)} y={y(y0 + h - 5)} k={0.9} off={!on} />}
        {text(x0 + 3, y0 + h * 0.23, size, screenName(s, strip), ink, 'start')}
        {text(x0 + 3, y0 + h * 0.65, size, c?.name ?? '', ink, 'start', w - 6)}
      </g>
    )
  }
  /** A knob with its value under it; none where the strip lacks the parameter. */
  const knob = (a: number, b: number, id: string, param_: string, { r = 17.4, value = 26, label, up = 29, boxed, size = 11.5, dark, gold, mid }: { mid?: string; gold?: boolean;  r?: number; value?: number; label?: string; up?: number; boxed?: boolean; size?: number; dark?: boolean } = {}) => {
    const v = param(s, id, param_)
    if (!v) return null
    const cy = y(b)
    const cx = x(a, b)
    const R = r * k
    return (
      <g key={`k${id}${param_}`}>
        {label && text(a, b - up, 11, label, dark ? 'is-dark' : 'is-grey')}
        <g data-turn={`${'lc'[bay]}|${id}|${param_}`} role="slider" aria-label={`${id} ${param_}`} aria-valuenow={v.value} className="pm7-btn">
          <circle cx={cx} cy={cy} r={R * 1.3} fill="#000" fillOpacity={0} />
          <Dial x={cx} y={cy} r={R * 0.95} pos={v.dial ?? v.pos} gold={gold} mid={mid ?? ((v.ring === 'bar' && param_.startsWith('send-') ? MID('pan') : MID(param_)) || undefined)} flat={/texture$|^io:texture/.test(param_) ? '#a32636' : undefined} arc={ring(id, param_)} />
        </g>
        {value > 0 && boxed && rect(a - 20, b + value - 6, a + 20, b + value + 6, '#07080a', 1)}
        {value > 0 && text(a, b + value, size, valueText(s, id, param_))}
      </g>
    )
  }
  return { s, bay, oy, x, y, path, rect, line, text, lines, btn, field, name, knob, popupMark }
}

/** 'CH 1A', 'MX 12', 'ST A'. */
export const screenName = (s: Pm7State, id: string) => longName(id) + (kindOf(id) === 'ch' ? (s.patch.useB[numOf(id)] ? 'B' : 'A') : '')

/** The list a field has dropped down (`ui.sub`), over everything else on the screen. */
export function DropList({ s, bay }: { s: Pm7State; bay: number }) {
  const [verb, name, strip, x0, y0, w, side] = s.ui.sub.split('|')
  if (verb !== 'list' || side !== 'lc'[bay] || !LISTS[name] || (strip.includes(' ') && !stripOf(s, strip))) return null
  const t = kit(0, s, bay)
  const items = LISTS[name].options(s, strip)
  const now = LISTS[name].get(s, strip)
  const wide = Math.max(Number(w), ...items.map((v) => v.length * 9.4 + 16))
  const left = Math.min(Number(x0), 1022 - wide)
  const top = Math.min(Number(y0), 734 - items.length * 34)
  return (
    <g>
      {t.rect(left - 3, top - 3, left + wide + 3, top + items.length * 34 + 3, '#0a0b0e', 1, '#8d95a4', 0.8)}
      {items.map((v, i) => t.btn(left, top + i * 34, left + wide, top + i * 34 + 32, v, v === now ? 'white' : 'dark', `pick|${name}|${strip}|${v}`))}
    </g>
  )
}

const RED = '#e2351f'
const AMBER = '#ee9a35'
const GREEN = '#43bd72'
/** Lit and dark segments of a level meter from its top; `steps`: the level of each, `held`: a held peak. */
export function Seg({ t, x, y, h, w = 8, steps = meterSteps.fine, read, held }: { t: Tools; x: number; y: number; h: number; w?: number; steps?: readonly number[]; read: (m: Pm7Meters) => number; held?: (m: Pm7Meters) => number }) {
  const count = (v: number) => steps.filter((d) => v >= d).length
  const lit = useMeter((m) => count(read(m)))
  const peak = useMeter((m) => (held ? count(held(m)) : 0))
  const n = steps.length
  const color = (d: number) => (d >= 0 ? RED : d > -18 ? AMBER : GREEN)
  const top = t.y(y)
  const pitch = (t.y(y + h) - top) / n
  const W = w * SCREEN.k
  const cells = new Map<string, string>()
  steps.forEach((d, i) => { const c = n - i <= lit || n - i === peak ? color(d) : '#2b2f36'; cells.set(c, (cells.get(c) ?? '') + `M${(-W / 2).toFixed(2)} ${(i * pitch).toFixed(2)}h${W.toFixed(2)}v${(pitch * 0.72).toFixed(2)}h${(-W).toFixed(2)}Z`) })
  return <g transform={at(t.x(x, y), top)}>{[...cells].map(([c, d]) => <path key={c} d={d} fill={c} />)}</g>
}
const PRINTED = [0, -6, -12, -18, -30, -60]
/** The scale between two meters. */
export const scale = (t: Tools, x: number, y: number, h: number, steps: readonly number[] = meterSteps.fine, size = 8.5, bar = 8) => PRINTED.map((d) => {
  const at_ = y + (steps.indexOf(d) + 0.4) * (h / steps.length)
  return <g key={d}>{t.line([[x - bar - 5, at_], [x - bar, at_]], '#8d95a4', 0.6)}{t.text(x, at_, size, d ? String(d) : 'OVER', 'is-grey is-plain')}{t.line([[x + bar, at_], [x + bar + 5, at_]], '#8d95a4', 0.6)}</g>
})

/** Shown while a window is on a screen: title bar with its × (OM p.194). `tools`: buttons in the bar. */
export function Frame({ t, title, children, tools, y1 = 570 }: { t: Tools; title: string; children?: ReactNode; tools?: ReactNode; y1?: number }) {
  return (
    <g>
      {t.rect(0, 2, 1027, y1, 'url(#pm7-w-bg)')}
      {t.rect(0, 2, 1027, 43, 'url(#pm7-w-title)')}
      {t.text(12, 22, 14, title, 'is-btn', 'start')}
      {tools}
      {t.btn(959, 5, 1021, 40, '×', 'dark', 'close', 24)}
      {children}
    </g>
  )
}
/** A question over a window, in its green frame. */
export function Dialog({ t, title, box, note, children }: { t: Tools; title: string; box: [number, number, number, number]; note: string; children: ReactNode }) {
  const [x0, y0, x1, y1] = box
  return (
    <g data-sub={title}>
      <path d={t.path(0, 2, 1027, 602)} fill="#05070a" fillOpacity={0.55} />
      {t.rect(x0, y0, x1, y1, '#232425', 0, '#43ab7d', 1.4)}
      {t.rect(x0, y0, x1, y0 + 42, '#43ab7d')}
      {t.text(x0 + 14, y0 + 22, 14, title, 'is-btn', 'start')}
      {t.btn(x1 - 65, y0 + 5, x1 - 6, y0 + 38, '×', 'teal', 'close', 24)}
      {t.rect(x0 + 24, y0 + 55, x0 + 49, y0 + 80, '#43ab7d', 1.6, '#eef1f6', 0.8)}
      {t.text(x0 + 36.5, y0 + 68, 20, '?', 'is-btn')}
      {t.text(x0 + 60, y0 + 67, 13, note, '', 'start')}
      {children}
    </g>
  )
}
