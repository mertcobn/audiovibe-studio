// The DM7's three touch screens, drawn live from the console's state over the photo's screens (RM
// p.34-36): OVERVIEW of the left bay on the left 12.1" screen, SELECTED CHANNEL VIEW on the centre one,
// USER DEFINED KEYS on the 7" utility screen. Every position was measured on the front photo; local
// coordinates are canvas pixels from each screen's top-left corner (12.1": 516 × 324, 7": 178.5 × 299).
// What a touch does lives in screen/touch.ts; the centre screen's menus in screen/Pages.tsx.

import { closeRoll, rolledOn } from '../model/rollOut'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useBlink } from './blink'
import { channelOnState } from '../model/pref'
import type { Draft } from 'immer'
import { dm7Meters, resetLoudness, type Dm7Meters } from '../meters'
import { RTA_FREQS } from '../audio/rta'
import { frac, Meter } from './screen/Meter'
import { GAIN_MAX, GAIN_MIN, OFF_DB, parseDm7State, type Channel, type Dm7State } from '../model/state'
import { eqCurve, eqTypeOf, nextEqType } from '../model/eq'
import { toggleCueChannel } from '../model/cue'
import { BusView } from './screen/PanelPages'
import { ChannelWindow, inputLabel, type ChWin } from './screen/ChannelPages'
import { flatEq, HPF_SLOPES, LPF_SLOPES, swapEqBank } from '../model/eq'
import { gateLike, stepDynType } from '../model/dynamics'
import { insertsOf } from '../model/rack'
import { openUtil, stepScene, UTIL_PAGES } from '../model/panel'
import { decodeDm7File, dm7fName, encodeDm7f, encodeDm7Json } from '../model/dm7f'
import { applyComp, applyFader, applyHa, assignAssist, compProposal, faderProposals, haProposal } from '../model/assist'
import { monitorLevel, monitorOut, monitorSel, monitorSource, selectDefine, selectMonitor, stepMonitorLevel, toggleMonitorOut } from '../model/monitor'
import { Dialog } from './screen/parts'
import { answer, askText, request } from '../model/confirm'
import { deleteScene, sceneAt, sceneOrder, selectCurrent, toggleProtect, undoDelete, undoRecall, undoUpdate, type SortKey } from '../model/scenes'
import { passOf, userName } from '../model/users'
import { toggleToSt } from '../model/lcr'
import { MenuBar, ScreenWindow, type Edit } from './screen/Pages'
import { openScreen, screenOf, toggleMenu, type ScreenId } from './screen/specs'
import {
  kbdMasked,
  bayStrips, channelColor, fmtDb, fmtFreq, fmtPan, kbdOpen, kbdTitle, kbdType, MIX_COLOR, setTt, udkLit, udkPress, UDK_BANKS, type BayStrip,
} from './screen/touch'

export const SCREEN_W = 516
export const SCREEN_H = 324
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const BAND_COLORS = ['#d9603c', '#dc901a', '#bfbf1c', '#0fae5a']

// ---- live parts ----

/** The screens' clock (hh:mm:ss). */
function Clock({ x, y, className }: { x: number; y: number; className: string }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const p = (n: number) => String(n).padStart(2, '0')
  return <text x={x} y={y} className={className}>{`${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`}</text>
}

/** A tappable area. */
function Touch({ id, onTap, children }: { id: string; onTap?: () => void; children: ReactNode }) {
  return (
    <g data-touch={id} role={onTap ? 'button' : undefined} className="dm7-s-hit" onClick={onTap}>
      {children}
    </g>
  )
}

/** A value field: title over value and the bar of where the value stands; pink frame when it has TOUCH AND TURN. */
function Field({ id, x, y, w, h, title, value, tt, onTap, cls = 'dm7-s-field', vcls = 'dm7-s-t6', bar, color = '#0a63b0', from = 0 }: {
  id: string; x: number; y: number; w: number; h: number; title: string; value: string; tt?: boolean; onTap?: () => void; cls?: string; vcls?: string
  /** Where the value stands (0…1) and where its bar starts; left out: no bar. */
  bar?: number; from?: number; color?: string
}) {
  const [a, b] = bar === undefined ? [0, 0] : [Math.min(bar, from), Math.max(bar, from)].map((v) => Math.max(0, Math.min(1, v)) * (w - 5))
  return (
    <Touch id={id} onTap={onTap}>
      <rect x={x} y={y} width={w} height={h} rx={1.6} className={tt ? `${cls} is-tt` : cls} />
      <text x={x + w / 2} y={y + h * 0.33} className="dm7-s-t4 is-bold">{title}</text>
      <text x={x + w / 2} y={y + h * (bar === undefined ? 0.8 : 0.73)} className={`${vcls} is-bold`}>{value}</text>
      {bar !== undefined && (<>
        <rect x={x + 2} y={y + h - 3.4} width={w - 4} height={2.2} className="dm7-s-valbar" />
        {b - a > 0.4 ? <rect x={x + 2.5 + a} y={y + h - 2.9} width={b - a} height={1.2} fill={color} /> : from > 0 && <rect x={x + w / 2 - 0.3} y={y + h - 3.4} width={0.6} height={2.2} fill="#777b80" />}
      </>)}
      {tt && <path d={`M${x + w - 5.6} ${y + 2.4}h3.4v2.6h-1v-1.2h-2.4z`} className="dm7-s-white" />}
    </Touch>
  )
}

function Btn({ id, x, y, w, h, text, cls = 'dm7-s-btn', tcls = 'dm7-s-t4', onTap }: { id: string; x: number; y: number; w: number; h: number; text: string; cls?: string; tcls?: string; onTap?: () => void }) {
  return (
    <Touch id={id} onTap={onTap}>
      <rect x={x} y={y} width={w} height={h} rx={1} className={cls} />
      <text x={x + w / 2} y={y + h / 2} dominantBaseline="central" className={tcls}>{text}</text>
    </Touch>
  )
}

/** The EQ + HPF curve of a channel as a path over [x0, x1] (20 Hz…20 kHz), 0 dB at y0, `px` per dB. */
const eqFreqs = (n: number) => range(n + 1).map((k) => 20 * Math.pow(1000, k / n))
const FREQS = new Map<number, number[]>()

/** The EQ curve as an SVG path: one filter design for all its points (model/eq.ts). */
function eqPath(c: Channel, x0: number, x1: number, y0: number, px: number, n = 60): string {
  let freqs = FREQS.get(n)
  if (!freqs) FREQS.set(n, (freqs = eqFreqs(n)))
  return eqCurve(c, freqs).map((v, k) => {
    const db = Math.max(-24, Math.min(24, v))
    return `${k ? 'L' : 'M'}${(x0 + ((x1 - x0) * k) / n).toFixed(1)} ${(y0 - db * px).toFixed(1)}`
  }).join(' ')
}

/** Gate (orange, opening above the threshold) or compressor (blue, knee at the threshold) transfer area. */
function dynArea(kind: 'gate' | 'comp', thr: number, ratio: number, x: number, y: number, w: number, h: number): string {
  const t = (thr + 60) / 60 // threshold across the graph (−60…0 dB)
  if (kind === 'gate') return `M${x + w * t} ${y + h} L${x + w * t} ${y + h * (1 - t)} L${x + w} ${y} V${y + h} Z`
  const out = t + (1 - t) / Math.max(1, ratio)
  return `M${x} ${y + h} L${x + w * t} ${y + h * (1 - t)} L${x + w} ${y + h * (1 - out)} V${y + h} Z`
}

/** The bright line over the area of `dynArea`. */
function dynLine(kind: 'gate' | 'comp', thr: number, ratio: number, x: number, y: number, w: number, h: number): string {
  const d = dynArea(kind, thr, ratio, x, y, w, h)
  return d.slice(0, d.lastIndexOf('V'))
}

/** The faint grid of the small graphs. */
const ThumbGrid = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
  <path d={[0.2, 0.4, 0.6, 0.8].map((f) => `M${(x + w * f).toFixed(1)} ${y}v${h}M${x} ${(y + h * f).toFixed(1)}h${w}`).join('')} className="dm7-h-thumbgrid" />
)

/** Toolbar (RM p.52): version, clock, the 10 meter tabs, Patch, Rack and the menu button. */
/** The toolbar (RM Toolbar): the scene box (current scene number, title and the clock) opens the SCENE screen; the
 * arrow on the right of the meter bridge opens the METER screen (training video #4 at 12:13). */
function TopBar({ s, tab, tabId, onTab, onTool }: { s: Dm7State; tab: number; tabId: (k: number) => string; onTab: (k: number) => void; onTool: (id: ScreenId | 'menu') => void }) {
  const cur = sceneAt(s, s.ui.sceneCur)
  const tabs = ['CH 1-12', 'CH13-24', 'CH25-36', 'CH37-48', 'CH49-60', 'CH61-72', 'CH73-84', 'CH85-96', 'CH97-108', 'CH109-120']
  return (
    <g>
      <rect width={SCREEN_W} height={26} className="dm7-h-bar" />
      <Touch id={tabId(-1)} onTap={() => onTool('scene')}>
        <rect x={1} y={0.6} width={112} height={23.8} rx={1} className="dm7-s-scene" />
        <text x={12.6} y={9.4} className="dm7-s-t6 is-left is-bold" data-scene-box>{cur ? `${cur.no}.00  ${cur.title}` : ''}</text>
        <Clock x={110} y={21.5} className="dm7-s-t6 is-bold is-end" />
      </Touch>
      {tabs.map((t, k) => (
        <Touch key={t} id={tabId(k)} onTap={() => onTab(k)}>
          <rect x={115.2 + k * 29.8} y={1} width={28.4} height={23} className="dm7-s-black" />
          <path d={`M${116.6 + k * 29.8} 2.8h26`} className="dm7-h-ovr" />
          {range(12).map((c) => (
            <Meter key={c} x={116.6 + k * 29.8 + c * 2.17 + (c >= 6 ? 0.2 : 0)} y={4.2} w={1.9} h={12.4} pick={(m) => m.stripIn[k * 12 + c]} />
          ))}
          <text x={129.5 + k * 29.8} y={21.9} className="dm7-s-t3 is-bold">{t}</text>
          {k === tab && <rect x={115 + k * 29.8} y={0.8} width={28.8} height={23.4} className="dm7-h-tabframe" />}
        </Touch>
      ))}
      <Touch id={`${tabId(-2)}-meter`} onTap={() => onTool('meter')}>
        <rect x={413.6} y={0.8} width={23} height={23.4} rx={1} className="dm7-s-scene" />
        <path d="M422.6 11.4L425 13.8L427.4 11.4" className="dm7-s-line" />
      </Touch>
      {[['patch', 'Patch', 438.4], ['rack', 'Rack', 464.8]].map(([id, t, x]) => (
        <Touch key={id} id={`${tabId(-2)}-${id}`} onTap={() => onTool(id as ScreenId)}>
          <rect x={x as number} y={0.8} width={25} height={23.4} rx={1} className="dm7-s-tool" />
          <g transform={`translate(${x} 0)`}>
            {id === 'patch' ? (<>
              <path d="M7 4h11.4M7 6.9h11.4M7 9.8h11.4M7 12.7h11.4M7.3 3.7v11.4M10.2 3.7v11.4M13.1 3.7v11.4M16 3.7v11.4M18.4 3.7v11.4M7 15h11.4" className="dm7-h-gridicon" />
              <path d="M7.3 4h2.9v2.9H7.3ZM10.2 6.9h2.9v2.9h-2.9ZM13.1 9.8H16v2.9h-2.9ZM16 12.7h2.4V15H16Z" className="dm7-s-white" />
            </>) : [5.4, 9.4].map((y) => (
              <g key={y}><rect x={1.6} y={y} width={21.8} height={3.4} className="dm7-s-white" /><path d={`M5.4 ${y + 1.7}h4M3.2 ${y}v3.4M21.8 ${y}v3.4`} className="dm7-h-rackicon" /></g>
            ))}
          </g>
          <text x={(x as number) + 12.5} y={21.8} className="dm7-s-t4 is-bold">{t}</text>
        </Touch>
      ))}
      <Touch id={`${tabId(-2)}-menu`} onTap={() => onTool('menu')}>
        <rect x={491} y={0.8} width={24} height={23.4} rx={1} className="dm7-s-tool" />
        {[8.6, 11.9, 15.2].map((y) => <rect key={y} x={497} y={y - 1} width={12.4} height={1.9} rx={0.9} className="dm7-s-white" />)}
      </Touch>
    </g>
  )
}

const toolEdit = (edit: Edit) => (id: ScreenId | 'menu') => edit((d) => (id === 'menu' ? toggleMenu(d) : openScreen(d, id)))

// ---- left: OVERVIEW ----

function OverviewColumn({ s, t, i, edit }: { s: Dm7State; t: BayStrip; i: number; edit: Edit }) {
  const x = 13.6 + i * 41
  const k = i + 1
  const ch = t.kind === 'ch' ? s.channels[t.n] : null
  const tt = (id: string) => t.selected && s.ui.tt === id
  const select = () => edit((d) => { if (t.kind === 'daw' || t.kind === 'none') return; if (t.kind === 'ch') { d.ui.selected = t.n; d.ui.selOut = '' } else d.ui.selOut = `${t.kind} ${t.n + 1}` })
  const node = t.kind === 'mix' ? 120 + t.n : -1
  const ins = ch ? insertsOf(s, t.n) : []
  const open = (w: ChWin) => () => edit((d) => { d.ui.selected = t.n; d.ui.selOut = ''; d.ui.chWin = w; d.ui.viewC = 'selected' })
  return (
    <g transform={`matrix(1 0 0 1.005 ${x} -0.1)`}>
      <rect x={-1.2} y={25.6} width={40.4} height={258} className="dm7-h-col" />
      <Touch id={`ov-name-${k}`} onTap={select}>
        <rect y={26.8} width={38} height={9.6} className={t.selected ? 'dm7-s-namesel' : 'dm7-s-name'} style={t.selected ? { fill: t.color } : undefined} />
        <text x={19} y={34.4} className="dm7-s-t6 is-bold">{t.name}</text>
      </Touch>
      <rect y={36.4} width={38} height={1.8} fill={t.color} />
      {ch ? (<>
        <rect y={39.4} width={38} height={37} className="dm7-h-box" />
        <Btn id={`ov-dout-${k}`} x={1.4} y={41.2} w={14.6} h={7.4} text="D.Out" cls={ch.direct.on ? 'dm7-s-sta' : 'dm7-s-btn'} tcls={ch.direct.on ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'} onTap={open('dout')} />
        <Btn id={`ov-delay-${k}`} x={1.4} y={53.4} w={14.6} h={7.4} text="Delay" cls={ch.delay.on ? 'dm7-s-sta' : 'dm7-s-btn'} tcls={ch.delay.on ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'} onTap={open('delay')} />
        <Touch id={`ov-pair-${k}`} onTap={open('pair')}>
          <circle cx={8.7} cy={69} r={4} className={s.chPair[t.n >> 1] ? 'dm7-h-link is-on' : 'dm7-h-link'} />
          <path d="M7.4 66.6a2.7 2.7 0 0 0 0 4.8M10 66.6a2.7 2.7 0 0 1 0 4.8M8.7 66v6" className="dm7-h-linkmark" />
        </Touch>
        <rect x={19.6} y={42.6} width={4.6} height={2.4} className="dm7-s-empty" />
        <Meter x={19.6} y={46.4} w={4.8} h={28} pick={(m) => m.stripIn[t.n]} />
        <path d={[43.6, 47.4, 49.4, 51.6, 54, 56.4, 58.7, 61, 63.8, 66.4, 68.8, 71, 73.4].map((y) => `M25.2 ${y}h1.4`).join('')} className="dm7-h-tick" />
        {['OVR', '0', '6', '12', '18', '30', '60'].map((l, j) => <text key={l} x={27.6} y={[45.2, 49, 53.6, 58.4, 63.2, 68.2, 75.2][j]} className="dm7-s-t3 is-left is-bold is-scale">{l}</text>)}
        <Btn id={`ov-send-${k}`} x={2.2} y={78.6} w={32} h={11.8} text="Send" cls="dm7-h-flat" tcls="dm7-s-t4 is-bold is-dim" onTap={open('sends')} />
        <path d="M0 91.9H38M0 129.4H38M0 262.4H38" className="dm7-h-rule" />
        <Field id={`ov-gain-${k}`} x={0.6} y={93.2} w={36.4} h={18.4} title="A.Gain" value={`${ch.gain}`} tt={tt('gain')} cls="dm7-s-gain" bar={(ch.gain - GAIN_MIN) / (GAIN_MAX - GAIN_MIN)}
          onTap={() => edit((d) => setTt(d, t.n, 'gain'))} />
        <rect x={1} y={113.6} width={35.6} height={14} rx={2} className="dm7-h-group" />
        <Btn id={`ov-48v-${k}`} x={2.6} y={116.8} w={15.6} h={7.4} text="+48V" tcls={ch.phantom ? 'dm7-s-t3 is-bold' : 'dm7-s-t3 is-bold is-dim'} cls={ch.phantom ? 'dm7-s-lit48' : 'dm7-s-btn'}
          onTap={() => edit((d) => { d.channels[t.n].phantom = !ch.phantom })} />
        <Btn id={`ov-phase-${k}`} x={19.4} y={116.8} w={15.6} h={7.4} text="Φ" tcls={ch.invert ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'} cls={ch.invert ? 'dm7-s-btnon' : 'dm7-s-btn'}
          onTap={() => edit((d) => { d.channels[t.n].invert = !ch.invert })} />
        <Touch id={`ov-dyn1-${k}`} onTap={() => edit((d) => setTt(d, t.n, 'dyn1'))}>
          <rect x={0.6} y={131.4} width={36.8} height={23} className="dm7-h-box" />
          <ThumbGrid x={7.6} y={132} w={24} h={22} />
          <path d={dynArea(gateLike(ch.dyn1) ? 'gate' : 'comp', ch.dyn1.threshold, ch.dyn1.ratio, 7.6, 132, 23.4, 22)} className={ch.dyn1.on ? 'dm7-s-gate' : 'dm7-s-gate is-off'} />
          <path d={dynLine(gateLike(ch.dyn1) ? 'gate' : 'comp', ch.dyn1.threshold, ch.dyn1.ratio, 7.6, 132, 23.4, 22)} className={ch.dyn1.on ? 'dm7-h-gateline' : 'dm7-h-gateline is-off'} />
          <text x={1.8} y={136} className="dm7-s-t3 is-left is-bold is-dim">DYN1</text>
          <text x={26} y={152.6} className="dm7-s-t3 is-bold is-dim">{ch.dyn1.type}</text>
          <Meter x={33.4} y={133} w={2.4} h={20} pick={(m) => -(m.gate[t.n] ?? 0) - 60} />
        </Touch>
        <Touch id={`ov-eq-${k}`} onTap={() => edit((d) => setTt(d, t.n, 'eq0g'))}>
          <rect x={0.6} y={156} width={36.8} height={23} className="dm7-h-box" />
          <ThumbGrid x={0.6} y={161.6} w={36} h={11.6} />
          <path d={`${eqPath(ch, 0.8, 36.6, 167.4, 0.3, 30)}V167.4H0.8Z`} className={ch.eq.on ? 'dm7-s-eqfill' : 'dm7-s-eqfill is-off'} />
          <path d={eqPath(ch, 0.8, 36.6, 167.4, 0.3, 30)} className={ch.eq.on ? 'dm7-s-eq' : 'dm7-s-eq is-off'} />
          <text x={1.8} y={160.4} className="dm7-s-t3 is-left is-bold is-dim">EQ</text>
          <text x={37} y={178} className="dm7-s-t3 is-end is-bold is-dim">{eqTypeOf(ch)}</text>
        </Touch>
        <Touch id={`ov-dyn2-${k}`} onTap={() => edit((d) => setTt(d, t.n, 'dyn2'))}>
          <rect x={0.6} y={180.6} width={36.8} height={23} className="dm7-h-box" />
          <ThumbGrid x={7.6} y={181.4} w={24} h={21.4} />
          <path d={dynArea(gateLike(ch.dyn2) ? 'gate' : 'comp', ch.dyn2.threshold, ch.dyn2.ratio, 7.6, 183, 23.4, 20)} className={ch.dyn2.on ? 'dm7-s-comp' : 'dm7-s-comp is-off'} />
          <path d={dynLine(gateLike(ch.dyn2) ? 'gate' : 'comp', ch.dyn2.threshold, ch.dyn2.ratio, 7.6, 183, 23.4, 20)} className={ch.dyn2.on ? 'dm7-h-compline' : 'dm7-h-compline is-off'} />
          <text x={1.8} y={185.4} className="dm7-s-t3 is-left is-bold is-dim">DYN2</text>
          <Meter x={33.4} y={182} w={2.6} h={20.4} pick={(m) => -(m.comp[t.n] ?? 0) - 60} />
          <text x={17.6} y={201.8} className="dm7-s-t3 is-bold is-scale">{ch.dyn2.type}</text>
        </Touch>
        <Touch id={`ov-insert-${k}`} onTap={open('insert')}>
          {range(4).map((r) => {
            const rack = ins[r] === undefined ? null : s.rack.premium[ins[r]]
            return (
              <g key={r}>
                <rect x={0.6} y={205.4 + r * 5.8} width={37} height={5.4} className="dm7-h-slot" /><rect x={34} y={207 + r * 5.8} width={2.2} height={2.2} className={rack?.on && ch.insOn ? 'dm7-h-slotled is-on' : 'dm7-h-slotled'} />
                {rack && <text x={1.8} y={209.6 + r * 5.8} className="dm7-s-t3 is-left is-bold">{rack.type}</text>}
              </g>
            )
          })}
        </Touch>
      </>) : <rect x={0.6} y={40} width={36.8} height={188} className="dm7-s-empty" />}
      {t.kind === 'mix' && <Btn id={`ov-send-${k}`} x={2.2} y={78.6} w={32} h={11.8} text="Send" cls="dm7-s-btn" tcls="dm7-s-t4 is-bold" onTap={() => edit((d) => { d.ui.selOut = `mix ${t.n + 1}`; d.ui.chWin = 'mixsends'; d.ui.viewC = 'selected' })} />}
      {(t.kind === 'ch' || t.kind === 'mix') && (
        <Field id={`ov-pan-${k}`} x={2} y={231.6} w={34} h={16.4} title="Pan" value={fmtPan(t.kind === 'ch' ? ch!.pan : s.mixes[t.n].pan)} tt={tt('pan')} cls="dm7-s-pan"
          bar={((t.kind === 'ch' ? ch!.pan : s.mixes[t.n].pan) + 63) / 126} from={0.5} color="#9aa0a6"
          onTap={() => edit((d) => { if (t.kind !== 'ch') return; if (d.ui.tt === 'pan' && d.ui.selected === t.n) { d.ui.chWin = 'tostereo'; d.ui.viewC = 'selected' } else setTt(d, t.n, 'pan') })} />
      )}
      {ch && (<>
        <rect x={1.6} y={249.8} width={35} height={11} rx={2} className="dm7-h-group" />
        <Btn id={`ov-sta-${k}`} x={2.8} y={251.4} w={15.8} h={7.8} text="ST A" tcls={ch.toStereo ? 'dm7-s-t3 is-dark is-bold' : 'dm7-s-t3 is-dim is-bold'} cls={ch.toStereo ? 'dm7-s-sta' : 'dm7-s-btn'}
          onTap={() => edit((d) => toggleToSt(d.channels[t.n], 'A'))} />
        <Btn id={`ov-stb-${k}`} x={19.6} y={251.4} w={15.8} h={7.8} text="ST B" tcls={ch.toStereoB ? 'dm7-s-t3 is-dark is-bold' : 'dm7-s-t3 is-dim is-bold'} cls={ch.toStereoB ? 'dm7-s-sta' : 'dm7-s-btn'}
          onTap={() => edit((d) => toggleToSt(d.channels[t.n], 'B'))} />
        <Touch id={`ov-assign-${k}`} onTap={open('assign')}><AssignGrid x={2.2} y={264.2} dca={ch.dca} mute={ch.muteGroups} /></Touch>
      </>)}
      <Touch id={`ov-tile-${k}`} onTap={select}><Tile t={t} i={i} pick={t.kind === 'ch' || t.kind === 'mix' ? (m) => (node >= 0 ? m.nodes[node] : m.stripIn[t.n]) : undefined} /></Touch>
    </g>
  )
}

/** Where a channel belongs: DCA 1-24 in two rows, the 12 mute groups under the line. */
function AssignGrid({ x, y, dca, mute }: { x: number; y: number; dca: boolean[]; mute: boolean[] }) {
  const cell = (r: number, j: number) => `M${(x + 1.4 + j * 2.56 + Math.floor(j / 4) * 0.7).toFixed(2)} ${[y + 2, y + 5.2, y + 10.4][r]}h2v2.5h-2Z`
  const at = (on: boolean) => range(3).map((r) => range(12).filter((j) => (r < 2 ? dca[r * 12 + j] : mute[j]) === on).map((j) => cell(r, j)).join('')).join('')
  return (
    <g>
      <rect x={x} y={y} width={34} height={15} className="dm7-h-box" />
      <path d={`M${x + 1.4} ${y + 9}h31.4`} className="dm7-h-rule" />
      <path d={at(false)} className="dm7-s-cell" />
      <path d={at(true)} className="dm7-h-cellon" />
    </g>
  )
}

/** The big tile under a strip, over its knob: gain reduction, number, name, level and meter. */
function Tile({ t, i, pick }: { t: BayStrip; i: number; pick?: (m: Dm7Meters) => number | undefined }) {
  return (
    <g>
      <rect x={-1.3} y={281} width={0.9} height={42} className="dm7-h-sep" />
      <rect x={0} y={281} width={39} height={41.4} className={i % 2 ? 'dm7-s-tile' : 'dm7-s-tile is-pale'} style={t.selected ? { fill: t.color } : undefined} />
      <rect x={1.6} y={282.6} width={30} height={3.6} className="dm7-s-meter" />
      <text x={2} y={291.6} className="dm7-s-t3 is-left is-bold">{t.id.replace('CH ', 'CH')}</text>
      <text x={17.6} y={313.6} className="dm7-s-t7 is-bold">{t.name}</text>
      <rect y={316.4} width={39} height={6} fill={t.color} />
      <text x={38} y={320.7} className={t.kind === 'dca' || t.kind === 'daw' ? 'dm7-s-t3 is-end is-bold is-dark' : 'dm7-s-t3 is-end is-bold'}>{fmtDb(t.fader)}</text>
      {pick && <><rect x={34.8} y={282.6} width={3.2} height={2.4} className="dm7-s-empty" /><Meter x={34.8} y={285.8} w={3.2} h={30} pick={pick} /></>}
      {!t.on && <rect y={281} width={39} height={35.4} className="dm7-s-muted" />}
    </g>
  )
}

export function OverviewScreen({ x, y, bay = 0, state: s, edit }: { x: number; y: number; bay?: 0 | 1; state: Dm7State; edit: Edit }) {
  const strips = bayStrips(s, bay)
  const layer = bay ? s.ui.layerC : s.ui.layerL
  const bank = bay ? s.ui.bankC : s.ui.bank
  return (
    <g transform={`translate(${x} ${y})`} className="dm7-screen dm7-home" data-screen-id="overview">
      <rect width={SCREEN_W} height={SCREEN_H} className="dm7-s-bg" />
      <TopBar s={s} tab={bank === 0 && !rolledOn(s, bay) ? layer : -1} tabId={(k) => (k === -1 ? 'ov-scene' : k === -2 ? 'ov-tool' : `ov-layer-${k + 1}`)}
        onTab={(k) => edit((d) => { closeRoll(d); if (bay) { d.ui.bankC = 0; d.ui.layerC = k } else { d.ui.bank = 0; d.ui.layerL = k } })} onTool={toolEdit(edit)} />
      <rect y={26} width={12} height={SCREEN_H - 26} className="dm7-s-black" /><rect x={504.6} y={26} width={11.4} height={SCREEN_H - 26} className="dm7-s-black" />
      {strips.map((t, i) => <OverviewColumn key={i} s={s} t={t} i={i} edit={edit} />)}
      <rect width={SCREEN_W} height={SCREEN_H} className="dm7-s-dimmer" style={{ opacity: (4 - s.setup.brightness) * 0.17 }} pointerEvents="none" />
    </g>
  )
}

// ---- centre: SELECTED CHANNEL VIEW ----

const fx = (f: number) => 57.7 + (Math.log10(f / 20) / 3) * 276.9
const gy = (db: number) => 155.3 - db * 2.37

/** The RTA bands, quantized to 1.5 dB as one string so the bars redraw only when one visibly moves. */
function useRta(): number[] {
  const key = useSyncExternalStore(dm7Meters.subscribe, () => dm7Meters.getState().rta.map((v) => (v > -72 ? Math.round(v / 1.5) : -48)).join(','))
  return key ? key.split(',').map((v) => Number(v) * 1.5) : []
}

/** RTA over the EQ graph (audio/rta.ts): 31 third-octave bars of what the selected channel plays, −72…0 dBFS. */
function Rta() {
  const bands = useRta()
  if (!bands.length) return null
  return (
    <g pointerEvents="none">
      {bands.map((db, k) => {
        const h = Math.max(0, Math.min(1, (db + 72) / 72)) * 100
        if (h <= 0) return null
        const f = RTA_FREQS[k]
        const x0 = fx(Math.max(20, f / 1.12))
        const x1 = fx(Math.min(20000, f * 1.12))
        return <rect key={k} x={x0 + 0.3} y={206 - h} width={Math.max(0.8, x1 - x0 - 0.6)} height={h} className="dm7-s-rta" />
      })}
    </g>
  )
}

function DynPanel({ s, c, k, y }: { s: Dm7State; c: Channel; k: 1 | 2; y: number }) {
  const d = k === 1 ? c.dyn1 : c.dyn2
  const kind = gateLike(d) ? 'gate' : 'comp'
  const t = (d.threshold + 60) / 60
  const sel = s.ui.selected
  const out = kind === 'gate' ? 1 : t + (1 - t) / Math.max(1, d.ratio)
  const area = [344, y + 2, 83, 82] as const
  const scale = (x: number, l: [string, number][]) => l.map(([v, at]) => <text key={v} x={x} y={y + at} className="dm7-s-t3 is-left is-bold is-scale">{v}</text>)
  return (
    <g>
      <rect x={341} y={y - 1} width={123.6} height={87.6} className="dm7-h-box" />
      <path d={range(9).map((k) => `M${344 + k * 10.4} ${y + 2}v82M344 ${(y + 2 + k * 10.25).toFixed(1)}h83`).join('')} className="dm7-s-grid" />
      <path d={dynArea(kind, d.threshold, d.ratio, ...area)} className={d.on ? `dm7-s-${kind}` : `dm7-s-${kind} is-off`} />
      <path d={dynLine(kind, d.threshold, d.ratio, ...area)} className={d.on ? `dm7-h-${kind}line` : `dm7-h-${kind}line is-off`} strokeWidth={1.2} />
      {kind === 'comp' && <><circle cx={422} cy={y + 2 + 82 * (1 - out)} r={5} className="dm7-h-knot is-blue" /><text x={422} y={y + 4.4 + 82 * (1 - out)} className="dm7-s-t4 is-bold is-dark">R</text></>}
      <circle cx={344 + 83 * t} cy={y + 2 + 82 * (1 - t)} r={5.4} className={kind === 'comp' ? 'dm7-h-knot is-blue' : 'dm7-h-knot'} />
      <text x={344 + 83 * t} y={y + 4.4 + 82 * (1 - t)} className="dm7-s-t5 is-bold is-dark">T</text>
      <text x={344 + 83 * t + 6} y={y + 82 * (1 - t) - 7.5} className="dm7-s-t4 is-bold is-end">{d.threshold.toFixed(1)}</text>
      <text x={423} y={y + 79.6} className="dm7-s-t5 is-bold is-dim is-end">{d.type}</text>
      <Meter x={430.6} y={y + 20} w={3.8} h={59} pick={(m) => -((k === 1 ? m.gate : m.comp)[sel] ?? 0) - 60} />
      {scale(438, [['0', 22.6], ['3', 32.6], ['6', 42.4], ['9', 52.4], ['12', 61], ['18', 69], ['30', 77.4]])}
      <rect x={448.4} y={y + 20} width={4} height={2.6} className="dm7-s-empty" />
      <Meter x={448.4} y={y + 24.6} w={4} h={54.4} pick={(m) => m.stripIn[sel]} />
      {scale(455, [['OVR', 23], ['0', 27.4], ['3', 32], ['6', 36.8], ['9', 41.6], ['12', 46.4], ['15', 51.2], ['18', 56], ['24', 60.6], ['30', 65.4], ['40', 70], ['50', 74.8], ['60', 79.6]])}
      <text x={432.6} y={y + 84.4} className="dm7-s-t3 is-bold is-scale">GR</text>
      <text x={450.4} y={y + 84.4} className="dm7-s-t3 is-bold is-scale">In</text>
    </g>
  )
}

/** What stands over everything on the centre screen: the console lock, the name keyboard, a question (model/confirm.ts). */
export function TopLayer({ s, edit }: { s: Dm7State; edit: Edit }) {
  return (
    <g className="dm7-screen">
      {s.ui.kbdOn && <Keyboard s={s} edit={edit} />}
      <Denied s={s} />
      {askText(s) && <g transform={`scale(${SCREEN_W / 540} ${SCREEN_H / 244})`} className="dm7-s-menuwin"><Dialog text={askText(s)} onAnswer={(ok) => edit((d) => answer(d, ok))} /></g>}
    </g>
  )
}

/** "Permission Denied" at the bottom of the screen after an operation the user's level does not have (RM p.114). */
function Denied({ s }: { s: Dm7State }) {
  const seen = useRef(s.ui.denied)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (seen.current === s.ui.denied) return
    seen.current = s.ui.denied
    setShown(true)
    const t = setTimeout(() => setShown(false), 2000)
    return () => clearTimeout(t)
  }, [s.ui.denied])
  if (!shown) return null
  return (
    <g pointerEvents="none" data-denied>
      <rect x={SCREEN_W / 2 - 70} y={SCREEN_H - 20} width={140} height={15} rx={1.5} className="dm7-s-win" />
      <text x={SCREEN_W / 2} y={SCREEN_H - 9.5} className="dm7-s-t6 is-bold">Permission Denied</text>
    </g>
  )
}

/** Console Lock (RM p.94): the three screens while the console takes nothing; a touch asks for the password, or unlocks when none is set. */
export function LockScreen({ w, h, edit }: { w: number; h: number; edit: Edit }) {
  return (
    <g data-screen-btn="unlock" role="button" className="dm7-screen dm7-s-hit" onClick={() => edit((d) => { if (passOf(d)) kbdOpen(d, 'unlock'); else d.setup.locked = false })}>
      <rect width={w} height={h} className="dm7-s-black" />
      <text x={w / 2} y={h / 2} className="dm7-s-t10 is-bold">CONSOLE LOCK</text>
    </g>
  )
}

/** The name keyboard window (centre screen). */
export function Keyboard({ s, edit }: { s: Dm7State; edit: Edit }) {
  const rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM.,/']
  const key = (k: string) => () => edit((d) => kbdType(d, k))
  return (
    <g>
      <rect x={40} y={60} width={436} height={210} rx={2} className="dm7-s-win" />
      <text x={50} y={74} className="dm7-s-t6 is-left is-bold">{kbdTitle(s)}</text>
      <rect x={50} y={80} width={416} height={20} className="dm7-s-field" />
      <text x={56} y={94} className="dm7-s-t7 is-left is-bold">{`${kbdMasked(s) ? '*'.repeat(s.ui.kbd.length) : s.ui.kbd}_`}</text>
      {rows.map((r, j) => [...r].map((ch, i) => (
        <Btn key={ch} id={`kbd-${ch}`} x={58 + j * 8 + i * 39} y={106 + j * 30} w={35} h={26} text={ch} tcls="dm7-s-t7 is-bold" onTap={key(ch)} />
      )))}
      <Btn id="kbd-SPACE" x={150} y={232} w={160} h={26} text="SPACE" tcls="dm7-s-t6" onTap={key('SPACE')} />
      <Btn id="kbd-BS" x={318} y={232} w={60} h={26} text="⌫" tcls="dm7-s-t7" onTap={key('BS')} />
      <Btn id="kbd-CANCEL" x={58} y={232} w={84} h={26} text="Cancel" tcls="dm7-s-t6" onTap={key('CANCEL')} />
      <Btn id="kbd-OK" x={386} y={232} w={80} h={26} text="OK" cls="dm7-s-on" tcls="dm7-s-t6 is-dark is-bold" onTap={key('OK')} />
    </g>
  )
}

export function SelectedScreen({ x, y, bay = 1, menus = false, state: s, units = [], edit }: { x: number; y: number; bay?: 0 | 1; menus?: boolean; state: Dm7State; units?: readonly number[]; edit: Edit }) {
  const sel = s.ui.selected
  const c = s.channels[sel]
  // the ON button flashes while a mute group or a muted DCA silences the channel (RM Temporary Unmute Function During Mute)
  const onSt = channelOnState(s, sel)
  const onPhase = useBlink(onSt === 'blink')
  const onShown = onSt === 'on' || (onSt === 'blink' && onPhase)
  const tt = (id: string) => s.ui.tt === id
  const take = (id: string) => () => edit((d) => setTt(d, sel, id))
  /** A field touched again opens its window (RM p.54-55). */
  const again = (id: string, w: ChWin) => () => edit((d) => { if (d.ui.tt === id) d.ui.chWin = w; else setTt(d, sel, id) })
  const open = (w: ChWin) => () => edit((d) => { d.ui.chWin = w })
  const at = `f:channels.${sel}`
  const set = (fn: (x: Draft<Channel>) => void) => () => edit((d) => fn(d.channels[sel]))
  const ins = insertsOf(s, sel)
  const color = channelColor(sel)
  const sends = ['MX1', 'MX5', 'MX9', 'MX13', 'MX17', 'MX21', 'MX25', 'MX29', 'MX33', 'MX37', 'MX41', 'MX45', 'MT1', 'MT5', 'MT9']
  const tiles = bayStrips(s, bay)
  const layer = bay ? s.ui.layerC : s.ui.layerL
  const bank = bay ? s.ui.bankC : s.ui.bank
  return (
    <g transform={`translate(${x} ${y})`} className="dm7-screen" data-screen-id="selected">
      <g className="dm7-home">
      <rect width={SCREEN_W} height={SCREEN_H} className="dm7-s-bg" />
      <TopBar s={s} tab={bank === 0 ? layer : -1} tabId={(k) => (k === -1 ? 'sc-scene' : k === -2 ? 'sc-tool' : `sc-meter-${k + 1}`)}
        onTab={() => edit((d) => openScreen(d, 'meter'))} onTool={toolEdit(edit)} />
      {/* channel row */}
      <rect y={26} width={SCREEN_W} height={27.4} className="dm7-h-row" />
      <path d="M43.6 25.6V83M0 53.4H516M0 80.4H338M89.4 26V53M198 26V53M318.6 26V53M361.6 26V53M397 26V53M454.6 26V53M337.6 53.4V80" className="dm7-h-cut" />
      <rect x={1.8} y={27.4} width={39.4} height={23.4} rx={1.4} className="dm7-h-chframe" />
      <rect x={2.6} y={28.2} width={37.8} height={10.4} className="dm7-s-black" />
      <Touch id="sc-prev" onTap={() => edit((d) => { d.ui.selected = Math.max(0, sel - 1); d.ui.selOut = '' })}><path d="M7 31 L5 34 L7 37" className="dm7-s-line" /><rect x={4} y={29} width={8} height={10} className="dm7-s-hitbox" /></Touch>
      <text x={23} y={36.6} className="dm7-s-t5 is-bold">{`CH${sel + 1}`}</text>
      <Touch id="sc-next" onTap={() => edit((d) => { d.ui.selected = Math.min(119, sel + 1); d.ui.selOut = '' })}><path d="M39 31 L41 34 L39 37" className="dm7-s-line" /><rect x={34} y={29} width={8} height={10} className="dm7-s-hitbox" /></Touch>
      <Touch id="sc-name" onTap={() => edit((d) => kbdOpen(d))}>
        <rect x={2.6} y={38.6} width={37.8} height={11.6} style={{ fill: color }} />
        <text x={21.6} y={47.4} className="dm7-s-t6 is-bold">{c.name}</text>
        <path d="M34.6 40.6L36.4 42.4L38.2 40.6" className="dm7-s-line" />
      </Touch>
      <Btn id="sc-osc" x={50} y={29} w={36.5} h={22.5} text={inputLabel(s, sel, units)} cls="dm7-h-light" tcls="dm7-s-t5 is-bold" onTap={open('input')} />
      <rect x={93.4} y={28} width={21} height={23.4} rx={2} className="dm7-h-group" />
      <Btn id="sc-48v" x={96} y={31} w={17} h={8} text="+48V" tcls={c.phantom ? 'dm7-s-t3 is-bold' : 'dm7-s-t3 is-bold is-dim'} cls={c.phantom ? 'dm7-s-lit48' : 'dm7-s-btn'} onTap={() => edit((d) => { d.channels[sel].phantom = !c.phantom })} />
      <Btn id="sc-phase" x={96} y={41} w={17} h={8} text="Φ" tcls={c.invert ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'} cls={c.invert ? 'dm7-s-btnon' : 'dm7-s-btn'} onTap={() => edit((d) => { d.channels[sel].invert = !c.invert })} />
      <Field id="sc-gain" x={119} y={33} w={33} h={16} title="A.Gain" value={`${c.gain}`} tt={tt('gain')} bar={(c.gain - GAIN_MIN) / (GAIN_MAX - GAIN_MIN)} onTap={again('gain', 'input')} />
      <Field id="sc-dgain" x={162} y={33} w={28} h={16} title="D.Gain" value={c.dgain.toFixed(1)} tt={tt('dgain')} bar={(c.dgain + 96) / 120} onTap={again('dgain', 'input')} />
      <Meter x={192} y={33} w={3} h={16} pick={(m) => m.stripIn[sel]} />
      <Touch id="sc-dyn1-thumb" onTap={again('dyn1', 'dyn1')}>
        <rect x={202.6} y={28.4} width={30} height={22.6} className="dm7-h-box" /><ThumbGrid x={208.6} y={29} w={21} h={21} />
        <text x={204} y={33} className="dm7-s-t3 is-left is-bold is-dim">DYN1</text>
        <path d={dynArea(gateLike(c.dyn1) ? 'gate' : 'comp', c.dyn1.threshold, c.dyn1.ratio, 214, 30, 17, 18)} className={c.dyn1.on ? 'dm7-s-gate' : 'dm7-s-gate is-off'} />
        <text x={231.5} y={48.5} className="dm7-s-t2 is-end">{c.dyn1.type}</text>
      </Touch>
      <Touch id="sc-eq-thumb" onTap={take('eq0g')}>
        <rect x={240} y={28.4} width={37} height={22.6} className="dm7-h-box" /><ThumbGrid x={240} y={29} w={37} h={21} />
        <text x={241.5} y={33} className="dm7-s-t3 is-left is-bold is-dim">EQ</text>
        <path d={eqPath(c, 240, 277, 41, 0.45, 30)} className={c.eq.on ? 'dm7-s-eq' : 'dm7-s-eq is-off'} />
        <text x={276} y={48.5} className="dm7-s-t2 is-end">{eqTypeOf(c)}</text>
      </Touch>
      <Touch id="sc-dyn2-thumb" onTap={again('dyn2', 'dyn2')}>
        <rect x={279} y={28.4} width={36} height={22.6} className="dm7-h-box" /><ThumbGrid x={285} y={29} w={27} h={21} />
        <text x={280.5} y={33} className="dm7-s-t3 is-left is-bold is-dim">DYN2</text>
        <path d={dynArea(gateLike(c.dyn2) ? 'gate' : 'comp', c.dyn2.threshold, c.dyn2.ratio, 281, 33, 30, 16)} className={c.dyn2.on ? 'dm7-s-comp' : 'dm7-s-comp is-off'} />
        <text x={314} y={48.5} className="dm7-s-t2 is-end">{c.dyn2.type}</text>
      </Touch>
      <Touch id="sc-insert" onTap={open('insert')}>
        <rect x={321} y={28.4} width={37.6} height={22.6} className="dm7-s-col" />
        {ins.slice(0, 4).map((r, k) => <text key={r} x={322.2} y={33 + k * 5.6} className="dm7-s-t3 is-left is-bold">{s.rack.premium[r].type}</text>)}
      </Touch>
      <Field id="sc-delay" x={365} y={31} w={29} h={17} title="Delay" value={c.delay.ms.toFixed(1)} tt={tt(`${at}.delay.ms`)} bar={c.delay.ms / 1000} onTap={again(`${at}.delay.ms`, 'delay')} />
      <Field id="sc-pan" x={400} y={31} w={29} h={17} title="Pan" value={fmtPan(c.pan)} tt={tt('pan')} cls="dm7-s-pan" bar={(c.pan + 63) / 126} from={0.5} color="#9aa0a6" onTap={again('pan', 'tostereo')} />
      <rect x={431.8} y={28.4} width={20.6} height={22.4} rx={2} className="dm7-h-group" />
      <Btn id="sc-sta" x={434.6} y={31} w={15.4} h={8} text="ST A" tcls={c.toStereo ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'} cls={c.toStereo ? 'dm7-s-sta' : 'dm7-s-btn'} onTap={() => edit((d) => toggleToSt(d.channels[sel], 'A'))} />
      <Btn id="sc-stb" x={434.6} y={41} w={15.4} h={7.5} text="ST B" tcls={c.toStereoB ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'} cls={c.toStereoB ? 'dm7-s-sta' : 'dm7-s-btn'} onTap={() => edit((d) => toggleToSt(d.channels[sel], 'B'))} />
      <Field id="sc-fader" x={457.6} y={31} w={30.4} h={17} title="Fader" value={fmtDb(c.fader)} tt={tt('fader')} bar={(Math.max(-60, c.fader) + 60) / 70} color={color} onTap={take('fader')} />
      <rect x={490} y={28.4} width={22} height={22.4} rx={2} className="dm7-h-group" />
      <Btn id="sc-cue" x={492} y={31} w={18} h={6.5} text="CUE A" tcls={s.ui.cue === sel ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'} cls={s.ui.cue === sel ? 'dm7-s-orange' : 'dm7-s-btn'} onTap={() => edit((d) => toggleCueChannel(d, sel))} />
      <Btn id="sc-on" x={492} y={39} w={18} h={9} text="ON" tcls={onShown ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'} cls={onShown ? 'dm7-s-sta' : 'dm7-s-btn'} onTap={() => edit((d) => { d.channels[sel].mute = !c.mute })} />
      {/* rack row */}
      <Btn id="sc-library" x={4} y={58} w={33} h={16.4} text="Library" cls="dm7-h-flat" tcls="dm7-s-t4 is-bold" onTap={open('library')} />
      <rect x={45} y={54} width={292} height={26} className="dm7-h-strip" />
      {['A', 'B', 'C', 'D'].map((l, k) => (
        <g key={l}>
          <text x={68 + k * 48} y={70} className="dm7-s-t5 is-gray">{l}</text>
          <path d={`M${107 + k * 48} 68h12`} className="dm7-h-rule" />
          <Btn id={`sc-ins-${l.toLowerCase()}`} x={73 + k * 48} y={60.6} w={34} h={15} text={ins[k] === undefined ? '' : s.rack.premium[ins[k]].type} cls="dm7-s-rack" tcls="dm7-s-t3 is-bold" onTap={open('insert')} />
        </g>
      ))}
      <Btn id="sc-ins-on" x={261.5} y={61} w={23} h={15} text="ON" cls={c.insOn ? 'dm7-s-sta' : 'dm7-s-btn'} tcls={c.insOn ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'} onTap={set((x) => { x.insOn = !x.insOn })} />
      <Touch id="sc-pair" onTap={open('pair')}>
        <circle cx={319} cy={68} r={6.6} className={s.chPair[sel >> 1] ? 'dm7-h-link is-on' : 'dm7-h-link'} />
        <path d="M316.6 64a4.6 4.6 0 0 0 0 8M321.4 64a4.6 4.6 0 0 1 0 8M319 63v10" className="dm7-h-linkmark" />
      </Touch>
      {/* input meter */}
      <rect x={4} y={85} width={38} height={125} className="dm7-s-col" />
      <Meter x={18} y={90} w={6} h={108} pick={(m) => m.stripIn[sel]} />
      {/* the photo's scale: OVR, then 0 … 60 dB in 13 even steps, left-aligned beside the bar */}
      <text x={27.5} y={92.4} className="dm7-s-t3 is-left is-bold is-scale">OVR</text>
      {['0', '3', '6', '9', '12', '15', '18', '24', '30', '40', '50', '60'].map((t, k) => <text key={t} x={27.5} y={96.6 + k * 9.3} className="dm7-s-t3 is-left is-bold is-scale">{t}</text>)}
      <text x={23} y={205} className="dm7-s-t3 is-bold is-scale">Pre HPF</text>
      <rect x={4} y={214} width={38} height={19} className="dm7-s-col" />
      <text x={6} y={226} className="dm7-s-t4 is-left is-bold">{`CH${sel + 1}`}</text>
      <rect x={6} y={229} width={34} height={2} style={{ fill: color }} />
      {/* EQ */}
      <rect x={45} y={83} width={293.4} height={152} className={c.eq.on ? 'dm7-s-eqbox' : 'dm7-s-eqbox is-off'} />
      <rect x={47} y={85} width={289.4} height={127} className="dm7-h-box" pointerEvents="none" />
      {['A', 'B'].map((k, j) => <Btn key={k} id={`sc-bank${k.toLowerCase()}`} x={79 + j * 27.5} y={87} w={j ? 24.5 : 27} h={15} text={`Bank ${k}`} cls={c.eq.bank === k ? 'dm7-h-bank' : 'dm7-s-btn'} tcls={c.eq.bank === k ? 'dm7-s-t4 is-bold' : 'dm7-s-t4 is-bold is-dim'} onTap={set((x) => { if (x.eq.bank !== k) swapEqBank(x) })} />)}
      <Touch id="sc-eqtype" onTap={() => edit((d) => { d.channels[sel].eq.type = nextEqType(eqTypeOf(c)) })}>
        <rect x={136.5} y={87} width={71} height={15} rx={1} className="dm7-h-light" />
        <path d="M201.6 88.8L203.4 90.6L205.2 88.8" className="dm7-s-line" />
        <text x={172} y={93} className="dm7-s-t3">Type</text>
        <text x={172} y={100} className="dm7-s-t4 is-bold">{eqTypeOf(c)}</text>
      </Touch>
      <Btn id="sc-flat" x={213.4} y={87} w={27} h={15} text="Flat" cls="dm7-h-light" tcls="dm7-s-t4 is-bold" onTap={set(flatEq)} />
      <Touch id="sc-rta" onTap={() => edit((d) => { d.ui.rta = !s.ui.rta })}>
        <rect x={248} y={87} width={25} height={15} className={s.ui.rta ? 'dm7-s-sta' : 'dm7-s-btn'} />
        <text x={260.5} y={96.6} className={s.ui.rta ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'}>RTA</text>
      </Touch>
      <Btn id="sc-eq" x={304} y={87} w={29} h={15} text="EQ" cls={c.eq.on ? 'dm7-s-onbtn' : 'dm7-s-btn'} tcls={c.eq.on ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'} onTap={() => edit((d) => { d.channels[sel].eq.on = !c.eq.on })} />
      {[20, 10, 0, -10, -20].map((db) => (
        <g key={db}>
          <line x1={54} x2={334.6} y1={gy(db)} y2={gy(db)} className={db ? 'dm7-s-grid' : 'dm7-s-grid0'} />
          <text x={52} y={gy(db) + 1.5} className="dm7-s-t3 is-end">{db}</text>
        </g>
      ))}
      {[[20, '20'], [50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k'], [20000, '20k']].map(([f, l]) => (
        <g key={l}>
          <line x1={fx(f as number)} x2={fx(f as number)} y1={106} y2={206} className="dm7-s-grid" />
          <text x={fx(f as number)} y={211} className="dm7-s-t3">{l}</text>
        </g>
      ))}
      {s.ui.rta && <Rta />}
      <text x={194} y={124} className="dm7-s-wm">{c.name}</text>
      <path d={`${eqPath(c, fx(20), fx(20000), gy(0), 2.37, 120)} L${fx(20000)} ${gy(0)} L${fx(20)} ${gy(0)} Z`} className="dm7-s-eqfill" />
      <path d={eqPath(c, fx(20), fx(20000), gy(0), 2.37, 120)} className={c.eq.on ? 'dm7-s-eqcurve' : 'dm7-s-eqcurve is-off'} />
      {c.eq.bands.map((b, k) => {
        const bx = fx(b.freq)
        const by = gy(b.gain)
        return (
          <Touch key={k} id={`sc-dot-${k + 1}`} onTap={take(`eq${k}g`)}>
            <text x={bx} y={by - 12} className="dm7-s-t4 is-bold">{fmtFreq(b.freq)}</text>
            <text x={bx} y={by - 7} className="dm7-s-t4 is-bold">{b.gain.toFixed(1)}</text>
            <circle cx={bx} cy={by} r={4.5} fill={BAND_COLORS[k]} className="dm7-s-dot" />
            <text x={bx} y={by + 1.7} className="dm7-s-t4 is-dark is-bold">{k + 1}</text>
          </Touch>
        )
      })}
      <g opacity={c.hpf.on ? 1 : 0.45}>
        <text x={fx(c.hpf.freq)} y={190} className="dm7-s-t4 is-bold">{fmtFreq(c.hpf.freq)}</text>
        <rect x={fx(c.hpf.freq) - 6} y={193} width={12} height={8} className="dm7-s-hpfbox" />
        <text x={fx(c.hpf.freq)} y={198.8} className="dm7-s-t3 is-dark">HPF</text>
      </g>
      {c.lpf.on && (
        <g>
          <text x={fx(c.lpf.freq)} y={190} className="dm7-s-t4 is-bold">{fmtFreq(c.lpf.freq)}</text>
          <rect x={fx(c.lpf.freq) - 6} y={193} width={12} height={8} className="dm7-s-hpfbox" />
          <text x={fx(c.lpf.freq)} y={198.8} className="dm7-s-t3 is-dark">LPF</text>
        </g>
      )}
      <Field id="sc-slope" x={59.6} y={214} w={34.4} h={17} title="Slope" value={`${c.hpf.slope} dB/oct`} cls="dm7-h-light" vcls="dm7-s-t4" onTap={set((x) => { x.hpf.slope = HPF_SLOPES[(HPF_SLOPES.indexOf(x.hpf.slope) + 1) % HPF_SLOPES.length] })} />
      <Field id="sc-hpff" x={102} y={214} w={31} h={17} title="Freq" value={fmtFreq(c.hpf.freq)} tt={tt('hpf')} bar={Math.log10(c.hpf.freq / 20) / 3} color="#0fae5a" onTap={take('hpf')} />
      <Btn id="sc-hpf" x={142} y={214} w={25} h={17} text="HPF" cls={c.hpf.on ? 'dm7-s-sta' : 'dm7-s-btn'} tcls={c.hpf.on ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'}
        onTap={() => edit((d) => { d.channels[sel].hpf.on = !c.hpf.on })} />
      <Field id="sc-slope2" x={183} y={214} w={34} h={17} title="Slope" value={`${c.lpf.slope} dB/oct`} cls="dm7-h-light" vcls="dm7-s-t4" onTap={set((x) => { x.lpf.slope = LPF_SLOPES[(LPF_SLOPES.indexOf(x.lpf.slope) + 1) % LPF_SLOPES.length] })} />
      <Field id="sc-lpff" x={225} y={214} w={31} h={17} title="Freq" value={fmtFreq(c.lpf.freq)} tt={tt(`${at}.lpf.freq`)} bar={Math.log10(c.lpf.freq / 20) / 3} color="#0fae5a" onTap={take(`${at}.lpf.freq`)} />
      <Btn id="sc-lpf" x={265} y={214} w={25} h={17} text="LPF" cls={c.lpf.on ? 'dm7-s-sta' : 'dm7-s-btn'} tcls={c.lpf.on ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'} onTap={set((x) => { x.lpf.on = !x.lpf.on })} />
      <Field id="sc-att" x={300} y={214} w={33} h={17} title="EQ ATT" value={c.eq.att.toFixed(1)} tt={tt(`${at}.eq.att`)} bar={(c.eq.att + 96) / 96} color="#bfbf1c" onTap={take(`${at}.eq.att`)} />
      {/* dynamics */}
      <DynPanel s={s} c={c} k={1} y={56} />
      <Btn id="sc-dyn1" x={432.6} y={58} w={29} h={15.4} text="DYN 1" cls={c.dyn1.on ? 'dm7-s-dyn1' : 'dm7-s-btn'} tcls={c.dyn1.on ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'}
        onTap={() => edit((d) => { d.channels[sel].dyn1.on = !c.dyn1.on })} />
      <Touch id="sc-dyn1-thr" onTap={again('dyn1', 'dyn1')}><rect x={342} y={56} width={87} height={86} className="dm7-s-hitbox" /></Touch>
      <Touch id="sc-dyn1-type" onTap={() => edit((d) => stepDynType(d, sel, 'dyn1'))}><rect x={376} y={128} width={49} height={10} className="dm7-s-hitbox" /></Touch>
      <DynPanel s={s} c={c} k={2} y={148} />
      <Btn id="sc-dyn2" x={432.6} y={149} w={29} h={16.7} text="DYN 2" cls={c.dyn2.on ? 'dm7-s-dyn2' : 'dm7-s-btn'} tcls={c.dyn2.on ? 'dm7-s-t4 is-bold' : 'dm7-s-t4 is-bold is-dim'}
        onTap={() => edit((d) => { d.channels[sel].dyn2.on = !c.dyn2.on })} />
      <Touch id="sc-dyn2-thr" onTap={again('dyn2', 'dyn2')}><rect x={342} y={148} width={87} height={86} className="dm7-s-hitbox" /></Touch>
      <Touch id="sc-dyn2-type" onTap={() => edit((d) => stepDynType(d, sel, 'dyn2'))}><rect x={376} y={220} width={49} height={10} className="dm7-s-hitbox" /></Touch>
      {/* sends */}
      <rect x={467} y={55} width={45} height={134} className="dm7-s-col" />
      {sends.map((t, k) => {
        // a row is four sends, one line each
        const mtx = k >= 12
        const first = (mtx ? k - 12 : k) * 4
        const id = mtx ? `${at}.mtx.${first}.level` : `send${first}`
        const yy = 57 + k * 8.7
        return (
          <Touch key={t} id={`sc-send-${k + 1}`} onTap={again(id, 'sends')}>
            <text x={483.6} y={yy + 5} className="dm7-s-t3 is-end is-bold is-dim">{t}</text>
            <path d={`M487 ${yy}h20M487 ${yy + 2.2}h20M487 ${yy + 4.4}h20M487 ${yy + 6.6}h20`} className="dm7-h-sendrow" />
            <rect x={470} y={yy - 1} width={39} height={8.6} className="dm7-s-hitbox" />
            {range(4).map((j) => {
              const { level, on } = (mtx ? c.mtx : c.sends)[first + j]
              return level > OFF_DB && <rect key={j} x={487} y={yy - 0.8 + j * 2.2} width={20 * frac(level - 10)} height={1.7} className={j === 0 && tt(id) ? 'dm7-s-sendtt' : 'dm7-s-send'} opacity={on ? 1 : 0.4} />
            })}
          </Touch>
        )
      })}
      <rect x={467} y={192.4} width={45} height={19.4} rx={2} className="dm7-h-group" />
      <Touch id="sc-safe" onTap={open('safe')}>
        <rect x={467} y={192.4} width={45} height={19.4} className="dm7-s-hitbox" />
        <text x={489} y={200} className="dm7-s-t4 is-bold is-dim">Safe</text>
        {([['R', s.safe.chOn[sel]], ['S', s.monitor.soloSafe[sel]], ['M', c.muteSafe]] as const).map(([l, on], k) => (
          <g key={l} data-safe={on ? l : undefined}><rect x={471 + k * 12.4} y={203} width={11} height={6.6} rx={0.6} className={on ? 'dm7-s-sta' : 'dm7-s-btn'} /><text x={476.5 + k * 12.4} y={208} className={on ? 'dm7-s-t3 is-bold is-dark' : 'dm7-s-t3 is-bold is-dim'}>{l}</text></g>
        ))}
      </Touch>
      <rect x={467} y={214} width={45} height={19.4} className="dm7-h-box" />
      <text x={471} y={222} className="dm7-s-t3 is-bold is-dim">D</text><text x={471} y={230.6} className="dm7-s-t3 is-bold is-dim">M</text>
      <Touch id="sc-assign" onTap={open('assign')}><AssignGrid x={475} y={216.4} dca={c.dca} mute={c.muteGroups} /></Touch>
      {/* EQ bands */}
      <rect x={1} y={236.8} width={514} height={44.2} className="dm7-s-bands" />
      {range(4).map((b) => {
        const x0 = 13.4 + b * 122.3
        const band = c.eq.bands[b]
        return (
          <g key={b}>
            {(b === 0 || b === 3) && (<>
              <Touch id={b ? 'sc-hishelf' : 'sc-loshelf'} onTap={set((x) => { if (b) x.eq.hiShelf = !x.eq.hiShelf; else x.eq.loShelf = !x.eq.loShelf })}><rect x={x0 + 5.6} y={240.7} width={27} height={15.3} rx={1} className={(b ? c.eq.hiShelf : c.eq.loShelf) ? 'dm7-s-sta' : 'dm7-h-flat'} /></Touch>
              <path d={b === 0 ? `M${x0 + 14} 245.4H${x0 + 17}L${x0 + 21} 248.6H${x0 + 24.4}M${x0 + 14} 251.8H${x0 + 17}L${x0 + 21} 248.6` : `M${x0 + 24.4} 245.4H${x0 + 21}L${x0 + 17} 248.6H${x0 + 14}M${x0 + 24.4} 251.8H${x0 + 21}L${x0 + 17} 248.6`} className={(b ? c.eq.hiShelf : c.eq.loShelf) ? 'dm7-s-darkline' : 'dm7-s-line'} pointerEvents="none" />
            </>)}
            <text x={x0 + 59.6} y={249.8} className="dm7-s-t8 is-bold is-pale">{b + 1}</text>
            <rect x={x0 + 52} y={254} width={15} height={1.8} fill={BAND_COLORS[b]} />
            <Btn id={`sc-b${b + 1}-bypass`} x={x0 + 88.6} y={240.7} w={27} h={15.3} text="Bypass" cls={band.bypass ? 'dm7-s-orange' : 'dm7-h-flat'} tcls={band.bypass ? 'dm7-s-t4 is-bold is-dark' : 'dm7-s-t4 is-bold is-dim'} onTap={set((x) => { x.eq.bands[b].bypass = !x.eq.bands[b].bypass })} />
            {([['q', 'Q', band.q.toFixed(1), 0.5 + Math.max(0.06, 0.12 * Math.log2(1 + band.q))], ['f', 'Freq', fmtFreq(band.freq), Math.log10(band.freq / 20) / 3], ['g', 'Gain', band.gain.toFixed(1), (band.gain + 18) / 36]] as const).map(([p, t, v, f], j) => (
              <Field key={p} id={`sc-b${b + 1}-${p}`} x={x0 + j * 41.6} y={260.7} w={36.6} h={17.7} title={t} value={v} tt={tt(`eq${b}${p}`)} bar={f} from={p === 'q' ? 1 - f : p === 'g' ? 0.5 : 0} color={BAND_COLORS[b]} onTap={take(`eq${b}${p}`)} />
            ))}
          </g>
        )
      })}
      {/* channel tiles of the centre bay */}
      <rect y={282} width={SCREEN_W} height={42} className="dm7-s-black" />
      {tiles.map((t, i) => {
        return (
          <Touch key={i} id={`sc-tile-${i + 1}`} onTap={() => edit((d) => { if (t.kind === 'daw' || t.kind === 'none') return; if (t.kind === 'ch') { d.ui.selected = t.n; d.ui.selOut = '' } else d.ui.selOut = `${t.kind} ${t.n + 1}` })}>
            <g transform={`translate(${12 + i * 41} 0)`}><Tile t={t} i={i} pick={t.kind !== 'dca' ? (m) => (t.kind === 'mix' ? m.nodes[120 + t.n] : m.stripIn[t.n]) : undefined} /></g>
          </Touch>
        )
      })}
      </g>
      {s.ui.selOut && <BusView s={s} edit={edit} />}
      {/* the menus (screen/Pages.tsx) were laid out on a 540 × 244 screen; that stretches them 1.39× taller than wide, so
          dm7.css squeezes each text back (.dm7-s-menuwin text) and the letters keep their real shape */}
      <g transform={`scale(${SCREEN_W / 540} ${SCREEN_H / 244})`} className="dm7-s-menuwin">
        {menus && s.ui.chWin && <ChannelWindow s={s} units={units} edit={edit} />}
        {menus && screenOf(s) && <ScreenWindow s={s} units={units} edit={edit} />}
        {menus && s.ui.menu && <MenuBar edit={edit} />}
        <rect data-screen-btn="tool-menu" x={517} y={0} width={20} height={19} className="dm7-s-hitbox" onClick={toolEdit(edit).bind(null, 'menu')} />
        <rect data-screen-btn="tool-patch" x={462} y={0} width={22} height={19} className="dm7-s-hitbox" onClick={toolEdit(edit).bind(null, 'patch')} />
      </g>
      <rect width={SCREEN_W} height={SCREEN_H} className="dm7-s-dimmer" style={{ opacity: (4 - s.setup.brightness) * 0.17 }} pointerEvents="none" />
    </g>
  )
}

// ---- right: 7" utility screen ----

/** UTILITY Home (RM UTILITY Screen, Yamaha DM7 training video #2 at 10:19): status display (indicators,
 * clock, ADMIN), the menu buttons and the CUE A and STEREO A meters. */
const UTIL_MENU: [string, string, UtilPage | null][] = [
  ['udk', 'User Defined|Keys', 'udk'], ['monitor', 'Monitor', 'monitor'], ['scenes', 'Scene List', 'scenes'], ['assist', 'Assist|(Beta)', 'assist'],
  ['saveload', 'Save/Load', 'saveload'], ['loudness', 'Loudness|Meter', 'loudness'], ['', '', null], ['system', 'System', 'system'],
  ['', '', null], ['', '', null], ['', '', null], ['manual', 'Manual', 'manual'],
]
type UtilPage = (typeof UTIL_PAGES)[number]

function UtilStatus({ s }: { s: Dm7State }) {
  const flags: [string, boolean, string][] = [
    ['OSC', s.monitor.osc.on, 'dm7-s-yellow'], ['TB', s.ui.talkback, 'dm7-s-yellow'], ['SOLO', s.monitor.solo, 'dm7-s-yellow'], // status display (RM p.285)
  ]
  return (
    <g>
      <rect x={1} y={25.75} width={175} height={23} className="dm7-s-black" />
      {flags.map(([t, on, cls], k) => on && (
        <g key={t} data-util-flag={t}>
          <rect x={4 + k * 13} y={29} width={12} height={6} className={cls} />
          <text x={10 + k * 13} y={33.6} className="dm7-s-t2 is-dark">{t}</text>
        </g>
      ))}
      <Clock x={88.75} y={43.5} className="dm7-s-clock" />
      <rect x={152.5} y={42.8} width={22.5} height={5} className="dm7-s-knobs" />
      <text x={163.7} y={46.2} className="dm7-s-t2">{s.users.at === 'admin' ? 'ADMIN' : userName(s).slice(0, 8)}</text>
    </g>
  )
}

/** The meter column on the right of the UTILITY screen: CUE A over STEREO A (RM UTILITY Screen). */
function UtilMeter() {
  return (
    <g>
      <rect x={148.75} y={51} width={26.25} height={58} className="dm7-s-black" />
      <text x={162} y={58} className="dm7-s-t3 is-bold">CUE A</text>
      <Meter x={152.5} y={62} w={3.75} h={43} pick={(m) => m.cue[0]} />
      <Meter x={166.75} y={62} w={3.75} h={43} pick={(m) => m.cue[1]} />
      <rect x={148.75} y={111} width={26.25} height={95} className="dm7-s-black" />
      <text x={162} y={118} className="dm7-s-t3 is-bold">ST A</text>
      <Meter x={152.5} y={130} w={3.75} h={67.5} pick={(m) => m.stereo[0]} />
      <Meter x={166.75} y={130} w={3.75} h={67.5} pick={(m) => m.stereo[1]} />
      <text x={161.8} y={127} className="dm7-s-t2 is-bold">OVR</text>
      {['0', '3', '6', '9', '12', '15', '18', '24', '30', '40', '50', '60'].map((t, k) => <text key={t} x={161.8} y={131.4 + k * 6.1} className="dm7-s-t2 is-bold">{`- ${t} -`}</text>)}
      <text x={154.4} y={204} className="dm7-s-t2 is-bold">L</text><text x={168.6} y={204} className="dm7-s-t2 is-bold">R</text>
    </g>
  )
}

function UtilTitle({ text }: { text: string }) {
  return <text x={74} y={38} className="dm7-s-t6 is-bold">{text}</text>
}

function UtilHome({ s, edit }: { s: Dm7State; edit: Edit }) {
  return (
    <g data-util-page="home">
      <UtilStatus s={s} />
      {UTIL_MENU.map(([id, label, page], k) => {
        const bx = 4 + (k % 4) * 36
        const by = 107 + Math.floor(k / 4) * 39
        const lines = label.split('|')
        return (
          <Touch key={k} id={id ? `ut-menu-${id}` : `ut-menu-empty-${k}`} onTap={page ? () => edit((d) => openUtil(d, page)) : undefined}>
            <rect x={bx} y={by} width={34} height={36} rx={2} className={id ? 'dm7-s-udk' : 'dm7-s-tile'} />
            {lines.map((l, j) => <text key={j} x={bx + 17} y={by + 30 - (lines.length - 1 - j) * 6} className="dm7-s-t3 is-bold">{l}</text>)}
          </Touch>
        )
      })}
      <UtilMeter />
    </g>
  )
}

/** UTILITY › MONITOR (RM MONITOR screen): MONITOR A / B, Source Select (DEFINE 1-8), Output on/off and the
 * MONITOR fader level of the selected monitor. */
function UtilMonitor({ s, edit }: { s: Dm7State; edit: Edit }) {
  const sel = monitorSel(s)
  const src = monitorSource(s)
  return (
    <g data-util-page="monitor">
      <UtilTitle text="MONITOR" />
      {(['A', 'B'] as const).map((m, k) => (
        <Btn key={m} id={`ut-mon-${m.toLowerCase()}`} x={38 + k * 36} y={44} w={34} h={16} text={m} cls={sel === m ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t5 is-bold"
          onTap={() => edit((d) => selectMonitor(d, m))} />
      ))}
      <text x={74} y={70} className="dm7-s-t3 is-gray">Source Select</text>
      {range(8).map((n) => (
        <Btn key={n} id={`ut-mon-src-${n + 1}`} x={4 + (n % 4) * 36} y={73 + Math.floor(n / 4) * 19} w={34} h={17} text={`DEFINE ${n + 1}`}
          cls={src === n ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t3 is-bold" onTap={() => edit((d) => selectDefine(d, n))} />
      ))}
      <Btn id="ut-mon-out" x={4} y={124} w={40} h={18} text="Output" cls={monitorOut(s) ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t5 is-bold"
        onTap={() => edit((d) => toggleMonitorOut(d))} />
      <Btn id="ut-mon-down" x={52} y={124} w={20} h={18} text="−" tcls="dm7-s-t6 is-bold" onTap={() => edit((d) => stepMonitorLevel(d, -1))} />
      <rect x={74} y={124} width={44} height={18} className="dm7-s-field" />
      <text x={96} y={136} className="dm7-s-t5 is-bold" data-util-mon-level>{fmtDb(monitorLevel(s))}</text>
      <Btn id="ut-mon-up" x={120} y={124} w={20} h={18} text="+" tcls="dm7-s-t6 is-bold" onTap={() => edit((d) => stepMonitorLevel(d, 1))} />
      <text x={96} y={152} className="dm7-s-t3 is-gray">{`MONITOR ${sel} Fader`}</text>
      <text x={4} y={168} className="dm7-s-t3 is-left is-gray">MONITOR</text>
      <Meter x={4} y={172} w={66} h={4} pick={(m) => m.mon[0]} />
      <Meter x={4} y={179} w={66} h={4} pick={(m) => m.mon[1]} />
      <UtilMeter />
    </g>
  )
}

/** UTILITY › SCENE LIST (RM SCENE LIST Screen): the list (current scene green with ›, selected blue), Update, Store,
 * Dec, Inc and Recall; with [SHIFT] held they read Undo Update, Undo Delete, Delete and Undo Recall. */
function UtilScenes({ s, edit, shift }: { s: Dm7State; edit: Edit; shift: boolean }) {
  const sel = s.ui.scene
  const [sort, setSort] = useState<{ by: SortKey; up: boolean }>({ by: 'no', up: true })
  const order = sceneOrder(s, sort.by, sort.up)
  const at = Math.max(0, order.indexOf(sel))
  const first = Math.max(0, Math.min(order.length - 6, at - 2))
  const sortBy = (by: SortKey) => setSort({ by, up: sort.by === by ? !sort.up : true })
  const keys: [string, string, () => void][] = shift
    ? [['undo-update', 'Undo|Update', () => edit((d) => undoUpdate(d))], ['store', 'Store', () => edit((d) => kbdOpen(d, 'scene'))],
      ['undo-delete', 'Undo|Delete', () => edit((d) => undoDelete(d))], ['delete', 'Delete', () => edit((d) => deleteScene(d, d.ui.scene))],
      ['undo-recall', 'Undo|Recall', () => edit((d) => undoRecall(d))]]
    : [['update', 'Update', () => edit((d) => request(d, 'update'))], ['store', 'Store', () => edit((d) => kbdOpen(d, 'scene'))],
      ['dec', 'Dec', () => edit((d) => stepScene(d, -1))], ['inc', 'Inc', () => edit((d) => stepScene(d, 1))],
      ['recall', 'Recall', () => edit((d) => request(d, 'recall'))]]
  return (
    <g data-util-page="scenes">
      <rect x={3} y={27} width={172} height={10} className="dm7-s-black" />
      {/* Press No. or Title at the top to sort (RM p.289) */}
      <Touch id="ut-scene-sort-no" onTap={() => sortBy('no')}><text x={18} y={34} className="dm7-s-t3 is-bold">No.</text></Touch>
      <Touch id="ut-scene-sort-title" onTap={() => sortBy('title')}><text x={80} y={34} className="dm7-s-t3 is-bold">Title</text></Touch>
      {/* Current scene select button (RM p.289) */}
      <Btn id="ut-scene-current" x={140} y={28} w={33} h={8} text="Current" cls="dm7-s-udk" tcls="dm7-s-t2 is-bold" onTap={() => edit(selectCurrent)} />
      {range(6).map((k) => {
        const no = order[first + k]
        if (no === undefined) return null
        const e = sceneAt(s, no)
        const cur = no === s.ui.sceneCur && !!e
        return (
          <g key={no}>
          <Touch id={`ut-scene-${no}`} onTap={() => edit((d) => { d.ui.scene = no })}>
            <rect x={3} y={38 + k * 21} width={172} height={20} className={no === sel ? 'dm7-s-tilesel' : 'dm7-s-tile'} />
            <text x={18} y={51 + k * 21} className={cur ? 'dm7-s-t4 is-bold is-green' : 'dm7-s-t4 is-bold'}>{`${cur ? '› ' : ''}${no}.00`}</text>
            <text x={36} y={51 + k * 21} className={cur ? 'dm7-s-t4 is-left is-bold is-green' : 'dm7-s-t4 is-left is-bold'}>{e?.title ?? ''}</text>
            {e && <path d={`M${163} ${46 + k * 21} v-1.6 a2.2 2.2 0 0 1 4.4 0 v1.6`} className={e.protect ? 'dm7-s-lock is-on' : 'dm7-s-lock'} />}
            {e && <rect x={161.8} y={46 + k * 21} width={6.8} height={5} rx={0.5} className={e.protect ? 'dm7-s-yellow' : 'dm7-s-empty'} />}
          </Touch>
          {e && <Touch id={`ut-scene-lock-${no}`} onTap={() => edit((d) => toggleProtect(d, no))}><rect x={157} y={40 + k * 21} width={16} height={16} className="dm7-s-hitbox" /></Touch>}
          </g>
        )
      })}
      {keys.map(([id, t, fn], k) => {
        const lines = t.split('|')
        const bx = 3 + k * 34.6
        return (
          <Touch key={id} id={`ut-scene-${id}`} onTap={fn}>
            <rect x={bx} y={168} width={33} height={26} rx={1} className={id === 'recall' ? 'dm7-s-udkbank' : 'dm7-s-udk'} />
            {lines.map((l, j) => <text key={j} x={bx + 16.5} y={184 + (j - (lines.length - 1) / 2) * 7} className="dm7-s-t4 is-bold">{l}</text>)}
          </Touch>
        )
      })}
    </g>
  )
}

/** The input meters, quantized so the ASSIST page redraws only when a proposal can change. */
function useInputLevels(): number[] {
  const key = useSyncExternalStore(dm7Meters.subscribe, () => dm7Meters.getState().stripIn.map((v) => (Number.isFinite(v) ? Math.round(v) : -999)).join(','))
  return key ? key.split(',').map((v) => (v === '-999' ? -Infinity : Number(v))) : []
}

/** UTILITY › ASSIST (RM ASSIST screen, training video #8): the HA tab. Channels are assigned with the channel
 * buttons or, with Set by SEL on, their [SEL] keys; User Setup sets the Target Level and the Max Gain; with HA Assist
 * enabled each assigned channel shows its proposed analog gain, and Apply All sets it. Fader Assist and the About
 * tab are not simulated. */
function UtilAssist({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [block, setBlock] = useState(0)
  const a = s.assist
  const levels = useInputLevels()
  const type = a.tab === 'Comp' || a.tab === 'Fader' ? a.tab : 'HA'
  const enabled = type === 'HA' ? a.on : type === 'Comp' ? a.compOn : a.fOn
  const fader = type === 'Fader' && a.fOn ? faderProposals(s, levels) : []
  // Fader Assist in Auto mode applies its proposal as the levels move
  useEffect(() => {
    if (type === 'Fader' && a.fOn && a.fAuto && fader.some((p, ch) => p !== null && Math.abs(s.channels[ch].fader - p) >= 1)) edit((d) => { applyFader(d, levels) })
  })
  const shown = (ch: number): string => {
    const c = s.channels[ch]
    if (type === 'Comp') {
      const p = a.comp[ch] && a.compOn ? compProposal(levels[ch] ?? -Infinity) : null
      return p ? `TH ${p.threshold}` : c.dyn2.on ? `TH ${c.dyn2.threshold}` : '----'
    }
    if (type === 'Fader') {
      const p = fader[ch]
      const g = a.fader[ch] ? `G${a.fader[ch]} ` : ''
      return p === null || p === undefined ? `${g}${fmtDb(c.fader)}` : `${g}${Math.round(c.fader)} › ${p}`
    }
    const p = a.ha[ch] && a.on ? haProposal(c.gain, levels[ch] ?? -Infinity, a.target, a.maxGain) : null
    return p === null ? `${c.gain}` : `${c.gain} › ${p}`
  }
  const assigned = (ch: number) => (type === 'Comp' ? a.comp[ch] : type === 'Fader' ? a.fader[ch] > 0 : a.ha[ch])
  return (
    <g data-util-page="assist">
      {(['HA', 'Comp', 'Fader', 'About'] as const).map((t, k) => (
        <Btn key={t} id={`ut-assist-tab-${t.toLowerCase()}`} x={4 + k * 36} y={27} w={34} h={14} text={t} cls={t === type ? 'dm7-s-udkbank' : 'dm7-s-tile'} tcls={t === 'About' ? 'dm7-s-t4 is-bold is-gray' : 'dm7-s-t4 is-bold'}
          onTap={t === 'About' ? undefined : () => edit((d) => { d.assist.tab = t })} />
      ))}
      <Btn id="ut-assist-enable" x={4} y={44} w={70} h={16} text={type === 'Fader' ? 'Enable Fader Assist' : type === 'Comp' ? 'Enable Comp Assist' : 'Enable HA Assist'} cls={enabled ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t3 is-bold"
        onTap={() => edit((d) => { if (type === 'Comp') d.assist.compOn = !d.assist.compOn; else if (type === 'Fader') d.assist.fOn = !d.assist.fOn; else d.assist.on = !d.assist.on })} />
      <Btn id="ut-assist-bysel" x={76} y={44} w={68} h={16} text="Set by SEL" cls={a.bySel ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t3 is-bold"
        onTap={() => edit((d) => { d.assist.bySel = !d.assist.bySel })} />
      <Btn id="ut-assist-prev" x={4} y={64} w={16} h={14} text="‹" tcls="dm7-s-t6 is-bold" onTap={() => setBlock(Math.max(0, block - 1))} />
      <text x={74} y={74} className="dm7-s-t4 is-bold" data-assist-block>{`CH${block * 12 + 1}-${block * 12 + 12}`}</text>
      <Btn id="ut-assist-next" x={128} y={64} w={16} h={14} text="›" tcls="dm7-s-t6 is-bold" onTap={() => setBlock(Math.min(9, block + 1))} />
      {range(12).map((k) => {
        const ch = block * 12 + k
        const bx = 4 + (k % 4) * 35.5
        const by = 81 + Math.floor(k / 4) * 24
        return (
          <Touch key={k} id={`ut-assist-ch-${ch + 1}`} onTap={() => edit((d) => assignAssist(d, ch))}>
            <rect x={bx} y={by} width={34} height={22} rx={1} className={assigned(ch) ? 'dm7-s-udkbank' : 'dm7-s-udk'} />
            <text x={bx + 17} y={by + 9} className="dm7-s-t4 is-bold">{`CH${ch + 1}`}</text>
            <text x={bx + 17} y={by + 18} className="dm7-s-t3 is-bold" data-assist-gain={ch + 1}>{shown(ch)}</text>
          </Touch>
        )
      })}
      {type === 'HA' && <text x={4} y={161} className="dm7-s-t3 is-left is-gray">User Setup</text>}
      {type === 'HA' && ([['target', 'Target Level', a.target, -1, 1], ['maxgain', 'Max Gain', a.maxGain, -1, 1]] as const).map(([id, t, v], k) => (
        <g key={id}>
          <text x={4} y={174 + k * 17} className="dm7-s-t3 is-left is-bold">{t}</text>
          <Btn id={`ut-assist-${id}-down`} x={56} y={165 + k * 17} w={16} h={14} text="−" tcls="dm7-s-t5 is-bold"
            onTap={() => edit((d) => { if (id === 'target') d.assist.target = Math.max(-40, d.assist.target - 1); else d.assist.maxGain = Math.max(GAIN_MIN, d.assist.maxGain - 1) })} />
          <rect x={74} y={165 + k * 17} width={34} height={14} className="dm7-s-field" />
          <text x={91} y={175 + k * 17} className="dm7-s-t4 is-bold" data-assist-value={id}>{v.toFixed(2)}</text>
          <Btn id={`ut-assist-${id}-up`} x={110} y={165 + k * 17} w={16} h={14} text="+" tcls="dm7-s-t5 is-bold"
            onTap={() => edit((d) => { if (id === 'target') d.assist.target = Math.min(0, d.assist.target + 1); else d.assist.maxGain = Math.min(GAIN_MAX, d.assist.maxGain + 1) })} />
        </g>
      ))}
      {type === 'Fader' && ([[false, 'Manual'], [true, 'Auto']] as const).map(([auto, t], k) => (
        <Btn key={t} id={auto ? 'ut-assist-auto' : 'ut-assist-manual'} x={4 + k * 50} y={165} w={48} h={14} text={t} cls={a.fAuto === auto ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t3 is-bold"
          onTap={() => edit((d) => { d.assist.fAuto = auto })} />
      ))}
      <Btn id="ut-assist-apply" x={128} y={165} w={18} h={31} text="Apply" tcls="dm7-s-t3 is-bold" cls={enabled ? 'dm7-s-udkbank' : 'dm7-s-tile'}
        onTap={() => edit((d) => {
          const lv = dm7Meters.getState().stripIn
          if (type === 'HA' && d.assist.on) applyHa(d, lv)
          else if (type === 'Comp' && d.assist.compOn) applyComp(d, lv)
          else if (type === 'Fader' && d.assist.fOn) applyFader(d, lv)
        })} />
      <UtilMeterSlim />
    </g>
  )
}

/** The meter column without its labels, for pages that need the width. */
function UtilMeterSlim() {
  return (
    <g>
      <rect x={148.75} y={27} width={26.25} height={194} className="dm7-s-black" />
      <text x={162} y={34} className="dm7-s-t2 is-bold">CUE A</text>
      <Meter x={152.5} y={37} w={3.75} h={60} pick={(m) => m.cue[0]} />
      <Meter x={166.75} y={37} w={3.75} h={60} pick={(m) => m.cue[1]} />
      <text x={162} y={108} className="dm7-s-t2 is-bold">ST A</text>
      <Meter x={152.5} y={112} w={3.75} h={104} pick={(m) => m.stereo[0]} />
      <Meter x={166.75} y={112} w={3.75} h={104} pick={(m) => m.stereo[1]} />
    </g>
  )
}

/** A console file: everything but the stored files themselves, the user keys (and the screens' state). */
export function fileData(s: Dm7State): string {
  const { files: _files, ui: _ui, users: _users, ...rest } = s
  return JSON.stringify(rest)
}

/** UTILITY › SAVE/LOAD (RM SAVE/LOAD screen): INTERNAL / USB1 / USB2, the file list (name, date, comment), Save and
 * Load, and Delete for the checked file. USB1 is the computer: Save downloads a .dm7f and a JSON file, Load opens either (model/dm7f.ts: this site's
 * own layout, the real one is not published). USB2 has no drive. */
function UtilSaveLoad({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [vol, setVol] = useState(0)
  const [pick, setPick] = useState(-1)
  const files = vol === 0 ? s.files : []
  const save = () => edit((d) => {
    let n = d.files.length + 1
    while (d.files.some((f) => f.name === `DM7_${String(n).padStart(3, '0')}`)) n++
    d.files.push({ name: `DM7_${String(n).padStart(3, '0')}`, comment: '', stamp: new Date().toISOString().slice(0, 16).replace('T', ' '), data: fileData(d as Dm7State) })
  })
  const [err, setErr] = useState(false)
  const loadState = (st: Dm7State) => edit((d) => {
    for (const k of Object.keys(st) as (keyof Dm7State)[]) if (k !== 'files' && k !== 'ui' && k !== 'users') (d as Record<string, unknown>)[k] = st[k]
    d.ui.tempLink.fill(false)
  })
  // USB1 is the computer's drive: Save downloads a .dm7f and audiovibe's JSON file beside it, Load opens either (model/dm7f.ts)
  const download = (text: string, name: string, type: string) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type }))
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const saveUsb = () => {
    const name = dm7fName(`DM7_${new Date().toISOString().slice(0, 10)}`)
    download(encodeDm7f(s), name, 'application/octet-stream')
    download(encodeDm7Json(s), name.replace(/\.dm7f$/, '.json'), 'application/json')
  }
  const loadUsb = () => {
    const inp = document.createElement('input')
    inp.type = 'file'
    inp.accept = '.dm7f,.json,application/json'
    inp.onchange = () => {
      const file = inp.files?.[0]
      if (!file) return
      void file.text().then((text) => {
        const st = decodeDm7File(text)
        setErr(!st)
        if (st) loadState(st)
      })
    }
    inp.click()
  }
  const load = () => {
    if (vol === 1) return loadUsb()
    const f = s.files[pick]
    if (!f) return
    const st = parseDm7State({ ...JSON.parse(f.data), files: [] })
    edit((d) => {
      for (const k of Object.keys(st) as (keyof Dm7State)[]) if (k !== 'files' && k !== 'ui' && k !== 'users') (d as Record<string, unknown>)[k] = st[k]
    })
  }
  return (
    <g data-util-page="saveload">
      {['INTERNAL', 'USB1', 'USB2'].map((t, k) => (
        <Btn key={t} id={`ut-file-vol-${t.toLowerCase()}`} x={4 + k * 48} y={27} w={46} h={14} text={t} cls={vol === k ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t3 is-bold"
          onTap={() => { setVol(k); setPick(-1) }} />
      ))}
      <rect x={4} y={44} width={142} height={10} className="dm7-s-black" />
      <text x={6} y={51} className="dm7-s-t3 is-left is-bold">Name</text>
      <text x={74} y={51} className="dm7-s-t3 is-left is-bold">Date</text>
      {vol === 2 && <text x={75} y={90} className="dm7-s-t4 is-bold is-gray" data-file-nodrive>No USB storage device</text>}
      {vol === 1 && err && <text x={75} y={90} className="dm7-s-t4 is-bold" data-file-error>Unsupported File</text>}
      {files.slice(0, 7).map((f, k) => (
        <Touch key={f.name} id={`ut-file-${k + 1}`} onTap={() => setPick(pick === k ? -1 : k)}>
          <rect x={4} y={56 + k * 16} width={142} height={15} className={pick === k ? 'dm7-s-tilesel' : 'dm7-s-tile'} />
          <text x={6} y={66 + k * 16} className="dm7-s-t4 is-left is-bold">{f.name}</text>
          <text x={74} y={66 + k * 16} className="dm7-s-t3 is-left">{f.stamp}</text>
        </Touch>
      ))}
      <Btn id="ut-file-delete" x={4} y={172} w={40} h={22} text="Delete" cls={pick >= 0 ? 'dm7-s-udk' : 'dm7-s-tile'} tcls="dm7-s-t4 is-bold"
        onTap={() => { if (pick >= 0) { edit((d) => { d.files.splice(pick, 1) }); setPick(-1) } }} />
      <Btn id="ut-file-save" x={60} y={172} w={40} h={22} text="Save" cls={vol < 2 ? 'dm7-s-udk' : 'dm7-s-tile'} tcls="dm7-s-t5 is-bold" onTap={vol === 0 ? save : vol === 1 ? saveUsb : undefined} />
      <Btn id="ut-file-load" x={104} y={172} w={42} h={22} text="Load" cls={pick >= 0 || vol === 1 ? 'dm7-s-udkbank' : 'dm7-s-tile'} tcls="dm7-s-t5 is-bold" onTap={load} />
      <UtilMeterSlim />
    </g>
  )
}

/** LU readings are relative to the EBU R128 target. */

/** UTILITY › LOUDNESS METER (RM LOUDNESS METER screen): STEREO A's Momentary meter with the Short-Term triangle, the
 * Short-Term, Short-Term Max and Momentary Max readings in LUFS or LU, and Reset (BS.1770 measurement, audio/loudness.ts). */
function UtilLoudness({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [lu, setLu] = useState(false)
  const [setup, setSetup] = useState(false)
  const q = useSyncExternalStore(dm7Meters.subscribe, () => {
    const { loud, loudMax } = dm7Meters.getState()
    return [...loud, ...loudMax].map((v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : -99)).join(',')
  })
  const [mom, st, momMax, stMax] = q.split(',').map(Number)
  const { unit, target, tol } = s.loudness
  // Tolerance (RM p.299): how far over the Target Level the Short-Term may go; the figure (p.297) has it green
  const over = (v: number) => v > target + tol
  const fmt = (v: number) => (Number.isFinite(v) && v > -70 ? (lu ? v - target : v).toFixed(1) : '−∞')
  const y = (v: number) => 44 + 150 * (1 - Math.max(0, Math.min(1, (v + 60) / 60)))
  if (setup) return <UtilLoudnessSetup s={s} edit={edit} onClose={() => setSetup(false)} />
  return (
    <g data-util-page="loudness">
      <UtilTitle text="LOUDNESS METER" />
      {/* Settings icon: LOUDNESS METER SETUP (RM p.297) */}
      <Touch id="ut-loud-setup" onTap={() => setSetup(true)}>
        <circle cx={166} cy={35} r={4.2} className="dm7-s-lock" />
        <circle cx={166} cy={35} r={1.6} className="dm7-s-white" />
      </Touch>
      <rect x={14} y={44} width={14} height={150} className="dm7-s-meter" />
      {mom > -60 && <rect x={14} y={y(mom)} width={14} height={194 - y(mom)} className="dm7-s-meterlit" data-loud-momentary />}
      {/* TODO(verify) the line at Target + Tolerance and the red over it: the manual prints neither */}
      <path d={`M12 ${y(target + tol)}H30`} className="dm7-s-loudline" data-loud-limit />
      {st > -60 && <path d={`M30 ${y(st)} l6 -3.5 v7 Z`} className={over(st) ? 'dm7-s-loudover' : 'dm7-s-loudok'} data-loud-shortterm />}
      {[0, -10, -20, -30, -40, -50, -60].map((v) => <text key={v} x={8} y={y(v) + 2} className="dm7-s-t2 is-end">{lu ? v - target : v}</text>)}
      {([['Short-Term', st], ['Short-Term Max', stMax], ['Momentary Max', momMax]] as const).map(([t, v], k) => (
        <g key={t}>
          <text x={46} y={56 + k * 34} className="dm7-s-t3 is-left is-gray">{t}</text>
          <text x={140} y={74 + k * 34} className="dm7-s-t7 is-end is-bold" style={k < 2 ? { fill: `var(--dm7-loud-${over(v) ? 'over' : 'ok'})` } : undefined} data-loud-value={t} data-over={over(v) ? 'yes' : 'no'}>{fmt(v)}</text>
          <text x={142} y={74 + k * 34} className="dm7-s-t3 is-left">{lu ? 'LU' : unit}</text>
        </g>
      ))}
      <Btn id="ut-loud-unit" x={46} y={170} w={40} h={20} text={lu ? 'LU' : unit} cls="dm7-s-udk" tcls="dm7-s-t5 is-bold" onTap={() => setLu(!lu)} />
      <Btn id="ut-loud-reset" x={92} y={170} w={44} h={20} text="Reset" cls="dm7-s-udk" tcls="dm7-s-t5 is-bold" onTap={resetLoudness} />
    </g>
  )
}

/** LOUDNESS METER SETUP (RM p.299): Units LUFS / LKFS, Target Level and Tolerance (Short-Term). Scale, Format and the input
 * window are not drawn: the RM does not list their choices. */
function UtilLoudnessSetup({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const { unit, target, tol } = s.loudness
  const turn = (id: string) => () => edit((d) => { d.ui.tt = id })
  return (
    <g data-util-page="loudness-setup">
      <UtilTitle text="LOUDNESS METER SETUP" />
      <Btn id="ut-loud-setup-close" x={160} y={29} w={14} h={10} text="×" cls="dm7-s-udk" tcls="dm7-s-t5 is-bold" onTap={onClose} />
      <text x={10} y={56} className="dm7-s-t3 is-left is-gray">Units</text>
      {['LUFS', 'LKFS'].map((u, k) => <Btn key={u} id={`ut-loud-u-${u.toLowerCase()}`} x={10 + k * 46} y={60} w={42} h={18} text={u} cls={unit === u ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t5 is-bold" onTap={() => edit((d) => { d.loudness.unit = u })} />)}
      {([['Target Level', 'f:loudness.target', `${target} ${unit}`], ['Tolerance', 'f:loudness.tol', `+${tol.toFixed(1)} LU`]] as const).map(([t, id, v], k) => (
        <Touch key={id} id={`ut-loud-${k ? 'tol' : 'target'}`} onTap={turn(id)}>
          <text x={10} y={98 + k * 40} className="dm7-s-t3 is-left is-gray">{t}</text>
          <rect x={10} y={102 + k * 40} width={88} height={20} rx={1} className={s.ui.tt === id ? 'dm7-s-field is-tt' : 'dm7-s-black'} />
          <text x={54} y={116 + k * 40} className="dm7-s-t5 is-bold">{v}</text>
        </Touch>
      ))}
    </g>
  )
}

/** UNIT MODE's Split table (RM p.302). */
const UNIT_ROWS: [string, string][] = [
  ['Input Ch', 'A: 36 / B: 36'], ['Mix', ''], ['DCA', 'A: 12 / B: 12'], ['Mute', 'A: 6 / B: 6'], ['Auto Mixer', 'A: 32 / B: 32'],
  ['Premium Rack', 'A: 2 / B: 2'], ['Fx', 'A: 8 / B: 8'], ['EQ', 'A: 16 / B: 16'], ['Custom Fader Bank', 'A: 2 / B: 2'],
]

/** UTILITY › SYSTEM (RM p.300-302): License Activation (licence list, QR Code), Unit Mode (Default/Split, MIX bus split,
 * Revert/Apply; Split is kept as a setting, the console still mixes as one) and Log (this session's events). */
function UtilSystem({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [sub, setSub] = useState('')
  const [qr, setQr] = useState(false)
  const [mode, setMode] = useState({ unitMode: s.setup.unitMode, splitA: s.setup.splitA })
  const back = <Btn id="ut-system-back" x={4} y={27} w={24} h={14} text="‹" tcls="dm7-s-t6 is-bold" onTap={() => setSub('')} />
  if (sub === 'license') {
    return (
      <g data-util-page="system-license">
        <UtilTitle text="LICENSE ACTIVATION" />
        {back}
        {/* RM p.301: License Name / Status list (no DEK licence on a new console), QR Code button under it */}
        <rect x={4} y={46} width={142} height={150} className="dm7-s-black" />
        <rect x={5} y={47} width={140} height={11} className="dm7-s-field" />
        <text x={8} y={55} className="dm7-s-t3 is-left is-bold">License Name</text>
        <text x={104} y={55} className="dm7-s-t3 is-left is-bold">Status</text>
        {qr && <rect x={45} y={80} width={60} height={60} className="dm7-s-white" data-qr />}
        <Btn id="ut-system-qr" x={50} y={200} w={50} h={16} text="QR Code" cls={qr ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t3 is-bold" onTap={() => setQr(!qr)} />
        <UtilMeterSlim />
      </g>
    )
  }
  if (sub === 'unit') {
    return (
      <g data-util-page="system-unit">
        <UtilTitle text="UNIT MODE" />
        {back}
        {(['Default', 'Split'] as const).map((m, k) => (
          <Btn key={m} id={`ut-unit-${m.toLowerCase()}`} x={4 + k * 50} y={48} w={48} h={16} text={m} cls={mode.unitMode === m ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls="dm7-s-t4 is-bold"
            onTap={() => setMode({ ...mode, unitMode: m })} />
        ))}
        {/* RM p.302: what each side gets in Split; only Mix is chosen (A:12/B:36, A:24/B:24, A:36/B:12) */}
        {UNIT_ROWS.map(([t, v], k) => {
          const y = 76 + k * 13
          const split = mode.unitMode === 'Split'
          return (
            <g key={t}>
              <text x={70} y={y} className={split ? 'dm7-s-t3 is-end is-bold' : 'dm7-s-t3 is-end is-bold is-gray'}>{`${t} :`}</text>
              {t === 'Mix'
                ? <Btn id="ut-unit-mix" x={74} y={y - 8} w={46} h={11} text={`A: ${mode.splitA} / B: ${48 - mode.splitA}`} cls={split ? 'dm7-s-udkbank' : 'dm7-s-tile'} tcls="dm7-s-t3 is-bold"
                  onTap={() => { if (split) setMode({ ...mode, splitA: mode.splitA === 36 ? 12 : mode.splitA + 12 }) }} />
                : <text x={76} y={y} className={split ? 'dm7-s-t3 is-left is-bold' : 'dm7-s-t3 is-left is-bold is-gray'}>{v}</text>}
            </g>
          )
        })}
        <Btn id="ut-unit-revert" x={26} y={200} w={48} h={16} text="Revert" cls="dm7-s-udk" tcls="dm7-s-t4 is-bold" onTap={() => setMode({ unitMode: s.setup.unitMode, splitA: s.setup.splitA })} />
        <Btn id="ut-unit-apply" x={76} y={200} w={48} h={16} text="Apply" cls="dm7-s-udk" tcls="dm7-s-t4 is-bold" onTap={() => edit((d) => { Object.assign(d.setup, mode) })} />
        <UtilMeterSlim />
      </g>
    )
  }
  if (sub === 'log') {
    const log = [`${s.setup.unitMode === 'Split' ? 'Unit Mode Split' : 'Unit Mode Default'}`, ...(s.ui.sceneCur ? [`Scene #${s.ui.sceneCur}`] : []), 'Power On']
    return (
      <g data-util-page="system-log">
        <UtilTitle text="LOG" />
        {back}
        <rect x={4} y={46} width={142} height={170} className="dm7-s-field" />
        {log.map((l, k) => <text key={k} x={8} y={56 + k * 10} className="dm7-s-t3 is-left" data-log>{l}</text>)}
        <UtilMeterSlim />
      </g>
    )
  }
  return (
    <g data-util-page="system">
      <UtilTitle text="SYSTEM" />
      {([['license', 'License|Activation'], ['unit', 'Unit Mode'], ['log', 'Log']] as const).map(([id, t], k) => {
        const lines = t.split('|')
        return (
          <Touch key={t} id={`ut-system-${k + 1}`} onTap={() => { setSub(id); setMode({ unitMode: s.setup.unitMode, splitA: s.setup.splitA }) }}>
            <rect x={4 + k * 48} y={48} width={46} height={36} rx={2} className="dm7-s-tile" />
            {lines.map((l, j) => <text key={j} x={27 + k * 48} y={70 + (j - (lines.length - 1) / 2) * 7} className="dm7-s-t3 is-bold">{l}</text>)}
          </Touch>
        )
      })}
      <UtilMeterSlim />
    </g>
  )
}

/** UTILITY › Manual: where the console's manuals are. */
function UtilManual() {
  return (
    <g data-util-page="manual">
      <UtilTitle text="MANUAL" />
      <text x={74} y={70} className="dm7-s-t4 is-bold">DM7 Series Reference Manual</text>
      <text x={74} y={84} className="dm7-s-t3 is-gray">manual.yamaha.com/pa/mixers/dm7</text>
    </g>
  )
}

export const UTIL_W = 178.5
export const UTIL_H = 299

export function UtilityScreen({ x, y, state: s, edit, shift = false }: { x: number; y: number; state: Dm7State; edit: Edit; shift?: boolean }) {
  const bank = s.ui.udkBank
  const page = s.ui.util
  const c = s.channels[s.ui.selected]
  const take = (id: string) => () => edit((d) => setTt(d, d.ui.selected, id))
  const knobs: [string, string, string, number][] = [
    ['gain', 'SEL C AG', `${c.gain}`, (c.gain + 6) / 72],
    ['dgain', 'SEL C DG', c.dgain.toFixed(1), (c.dgain + 96) / 120],
    ['hpf', 'SEL C HPF', fmtFreq(c.hpf.freq), Math.log10(c.hpf.freq / 20) / 3],
    ['pan', 'SEL C Pan', fmtPan(c.pan), (c.pan + 63) / 126],
  ]
  const tiles: [string, string, string, number, (m: Dm7Meters) => number | undefined][] = [
    ['MX 1', 'MX 1', MIX_COLOR, s.mixes[0].fader, (m) => m.nodes[120]],
    ['MONI A', 'MON A', '#d8d8d8', s.monitor.level, (m) => Math.max(m.mon[0], m.mon[1])],
    ['STAL', 'ST A', MIX_COLOR, s.stereo.fader, (m) => m.stereo[0]],
    ['STBL', 'ST B', MIX_COLOR, s.mono.fader, (m) => m.stereo[1]],
  ]
  return (
    <g transform={`translate(${x} ${y})`} className="dm7-screen dm7-home is-util" data-screen-id="utility">
      <rect width={UTIL_W} height={UTIL_H} className="dm7-s-ubg" />
      <rect width={UTIL_W} height={23.75} className="dm7-s-black" />
      <circle cx={13.6} cy={5} r={2} className="dm7-s-white" /><path d="M11.8 8.4h3.6v5.4q0 1.4 -1.8 1.4t-1.8 -1.4Z" className="dm7-s-white" />
      <circle cx={8.6} cy={7} r={1.3} className="dm7-h-outline" /><rect x={7.2} y={9.6} width={2.8} height={5.2} rx={1.4} className="dm7-h-outline" />
      <circle cx={18.6} cy={7} r={1.3} className="dm7-h-outline" /><rect x={17.4} y={9.8} width={2.4} height={3.4} rx={1.2} className="dm7-s-white" />
      <text x={13.5} y={20.5} className="dm7-s-t4 is-bold">Assist</text>
      <Touch id="ut-home" onTap={() => edit((d) => openUtil(d, 'home'))}>
        <rect x={146} y={1} width={32} height={22} className="dm7-s-black" />
        <path d="M156.8 9.2L162 4.6L167.2 9.2V10.4H165.6V14.4H163.4V10.6H160.6V14.4H158.4V10.4H156.8Z" className="dm7-s-white" />
        <text x={162} y={20.5} className="dm7-s-t4 is-bold">Home</text>
      </Touch>
      {page === 'udk' ? <>
      <rect x={1} y={25.75} width={175} height={23} className="dm7-s-black" />
      <Clock x={88.75} y={43.5} className="dm7-s-clock" />
      <rect x={152.5} y={42.8} width={22.5} height={5} className="dm7-s-knobs" />
      <text x={163.7} y={46.2} className="dm7-s-t2">{s.users.at === 'admin' ? 'ADMIN' : userName(s).slice(0, 8)}</text>
      <text x={73.75} y={61} className="dm7-s-t5 is-bold is-gray">USER DEFINED KEYS</text>
      {range(4).map((k) => (
        <Btn key={k} id={`ut-bank-${k + 1}`} x={5 + k * 34.5} y={66.75} w={33} h={16.5} text={`${k + 1}`} cls={bank === k ? 'dm7-s-udkbank' : 'dm7-s-udk'} tcls={bank === k ? 'dm7-s-t4 is-bold' : 'dm7-s-t4 is-bold is-dim'}
          onTap={() => edit((d) => { d.ui.udkBank = k })} />
      ))}
      {range(12).map((k) => {
        const kx = 3.75 + (k % 4) * 35
        const ky = [91.25, 135.75, 180][Math.floor(k / 4)]
        const lines = UDK_BANKS[bank][k]
        const lit = udkLit(s, bank, k)
        return (
          <Touch key={k} id={`ut-key-${k + 1}`} onTap={() => edit((d) => udkPress(d, bank, k))}>
            <rect x={kx} y={ky} width={33.5} height={39} rx={1} className={lit ? 'dm7-s-udk is-lit' : 'dm7-s-udk'} />
            <rect x={kx + 2} y={ky + 2} width={29.5} height={6.75} className="dm7-s-black" />
            <text x={kx + 16.75} y={ky + 7.4} className="dm7-s-t45 is-bold">{lines[0]}</text>
            {lines.slice(1).map((l, j) => <text key={j} x={kx + 16.75} y={ky + 13.5 + j * 7} className={lit ? 'dm7-s-t45 is-bold' : 'dm7-s-t45 is-bold is-gray'}>{l}</text>)}
            <rect x={kx + 2} y={ky + 30.75} width={29.5} height={1.4} className={lit ? 'dm7-s-yellow' : 'dm7-s-orange'} />
            <text x={kx + 16.75} y={ky + 37.5} className="dm7-s-t4 is-bold is-gray">{k + 1}</text>
          </Touch>
        )
      })}
      <UtilMeter />
      <rect x={148.75} y={209} width={23.75} height={13} rx={1} className="dm7-s-udk" />
      <path d="M168.6 211L170 212.4L171.4 211" className="dm7-s-line" />
      <text x={159} y={213.8} className="dm7-s-t3 is-bold is-gray">Knob</text>
      <text x={160.6} y={220} className="dm7-s-t45 is-bold is-gray">Bank 2</text>
      </> : page === 'home' ? <UtilHome s={s} edit={edit} />
        : page === 'monitor' ? <UtilMonitor s={s} edit={edit} />
        : page === 'assist' ? <UtilAssist s={s} edit={edit} />
        : page === 'saveload' ? <UtilSaveLoad s={s} edit={edit} />
        : page === 'loudness' ? <UtilLoudness s={s} edit={edit} />
        : page === 'system' ? <UtilSystem s={s} edit={edit} />
        : page === 'manual' ? <UtilManual />
        : <UtilScenes s={s} edit={edit} shift={shift} />}
      <rect x={1} y={223.75} width={176} height={23.75} className="dm7-s-knobs" />
      {knobs.map(([id, t, v, f], k) => {
        const kx = [6.25, 48, 89.5, 131][k]
        return (
          <Touch key={id} id={`ut-sel-${id}`} onTap={take(id)}>
            <rect x={kx} y={228.75} width={33.75} height={17.5} rx={1} className={s.ui.tt === id ? 'dm7-s-field is-tt' : 'dm7-s-field'} />
            <text x={kx + 16.9} y={233.6} className="dm7-s-t4 is-bold">{t}</text>
            <text x={kx + 16.9} y={241.5} className="dm7-s-t6 is-bold">{v}</text>
            <rect x={kx + 0.8} y={243} width={32.2} height={2.4} className="dm7-s-valbar" />
            {k === 3 ? <path d={`M${kx + 16.9} 243v2.4M${kx + 16.9} 244.2h${((f - 0.5) * 31).toFixed(1)}`} className="dm7-h-panbar" />
              : <rect x={kx + 1.4} y={243.6} width={31 * Math.max(0, Math.min(1, f))} height={1.2} className={k === 2 ? 'dm7-h-hpfbar' : 'dm7-h-gainbar'} />}
          </Touch>
        )
      })}
      <rect y={250} width={UTIL_W} height={49} className="dm7-s-black" />
      {[2.6, 44, 85.4, 126.6, 167.6].map((x) => <rect key={x} x={x} y={255.4} width={1.2} height={42} className="dm7-h-sep" />)}
      {tiles.map(([id, name, color, db, pick], k) => {
        const tx = [4.2, 45.6, 87, 128.2][k]
        return (
          <g key={id}>
            <rect x={tx} y={255.4} width={39} height={42} className={k % 2 ? 'dm7-s-tile' : 'dm7-s-tile is-pale'} />
            <rect x={tx + 2} y={256.8} width={27.6} height={2.2} className="dm7-s-black" />
            <text x={tx + 2} y={265.4} className="dm7-s-t4 is-left is-bold">{id}</text>
            <text x={tx + 18} y={287.8} className="dm7-s-t7 is-bold">{name}</text>
            <rect x={tx} y={291} width={39} height={6} fill={color} />
            <text x={tx + 37.5} y={295.8} className="dm7-s-t4 is-end is-bold is-dark">{fmtDb(db)}</text>
            <rect x={tx + 34.6} y={256.8} width={3.4} height={2} className="dm7-s-black" />
            <Meter x={tx + 34.6} y={259.8} w={3.4} h={30.4} pick={pick} />
          </g>
        )
      })}
      <rect width={UTIL_W} height={UTIL_H} className="dm7-s-dimmer" style={{ opacity: (4 - s.setup.brightness) * 0.17 }} pointerEvents="none" />
    </g>
  )
}
