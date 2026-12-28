// The LCD of the Rio3224-D3, drawn from the screen illustrations of the Reference Manual (RM p.13-24).
// Logical size 128 × 92. What the manual prints black is the LCD's dark ink, white is the lit (blue)
// background: the photos show dark blue characters on a light blue screen.

import type { JSX, ReactNode } from 'react'
import { useUrl } from '@audiovibe/device-kit/ui'
import {
  AES_BASE, CONTROL_ITEMS, controlPort, DANTE_PAGES, getOnOff, ICON_TEXT, MENU_TOP, METER_PAGES, METER_SCALE, meterFill,
  OUT_BASE, outIndex, paramsOf, setupChoices, SETUP_PAGES, statusIcons, SYSTEM_PAGES, type PanelState, type Screen, type StatusIcon,
} from '../model/panel'
import { deviceLabel, fmtFreq, fmtGain, homeLabel, NETWORK_MODES, SEC_PORTS, unitIdText, type Rio3224D3State } from '../model/state'

export const LCD_W = 128
export const LCD_H = 92
const BAR_Y = 75 // bottom title bar

interface Props {
  dev: Rio3224D3State
  ui: PanelState
  now: number
  level: (port: number) => number | undefined
}

// ---------- text ----------

interface TProps {
  x: number
  y: number
  size?: number
  anchor?: 'start' | 'middle' | 'end'
  /** Squeeze the text into this width when it is longer. */
  fit?: number
  /** Lit characters (on an ink area). */
  lit?: boolean
  children: ReactNode
}

function T({ x, y, size = 14, anchor = 'start', fit, lit, children }: TProps) {
  const s = String(children)
  // the LCD's font is 8 dots wide for 16 high; VT323 with capitals as tall as before (0.716 × size)
  const px = Math.round(size * 1.28 * 10) / 10
  const natural = s.length * px * 0.4
  return (
    <text
      x={x}
      y={y}
      fontSize={px}
      strokeWidth={size > 30 ? 2.2 : 0.7}
      textAnchor={anchor}
      className={lit ? 'd3-lcd-lit' : 'd3-lcd-ink'}
      {...(fit && natural > fit ? { textLength: fit, lengthAdjust: 'spacingAndGlyphs' } : {})}
    >
      {s}
    </text>
  )
}

/** An ink bar with lit text, e.g. the title bar "METER IN1-8". */
function Bar({ y = BAR_Y, h = LCD_H - BAR_Y, x = 0, w = LCD_W, text, size = 15 }: { y?: number; h?: number; x?: number; w?: number; text: string; size?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="d3-lcd-inkfill" />
      <T x={x + w / 2} y={y + h - 3} size={size} anchor="middle" fit={w - 4} lit>
        {text}
      </T>
    </g>
  )
}

/** Text that is inverted (ink box, lit characters) when `on`. */
function Inv({ on, x, y, w, size = 14, anchor = 'start', children }: { on: boolean; x: number; y: number; w: number; size?: number; anchor?: 'start' | 'middle' | 'end'; children: ReactNode }) {
  const bx = anchor === 'start' ? x - 1 : anchor === 'middle' ? x - w / 2 : x - w + 1
  return (
    <g>
      {on && <rect x={bx} y={y - size + 1} width={w} height={size + 2} className="d3-lcd-inkfill" />}
      <T x={x} y={y} size={size} anchor={anchor} fit={w - 2} lit={on}>
        {children}
      </T>
    </g>
  )
}

export function Lcd({ dev, ui, now, level }: Props): JSX.Element {
  const blink = Math.floor(now / 400) % 2 === 0
  const sc = ui.screen
  let body: JSX.Element
  switch (sc.kind) {
    case 'HOME':
      body = <Home dev={dev} ui={ui} />
      break
    case 'PHONES':
      body = <Phones dev={dev} ui={ui} level={level} />
      break
    case 'METER':
      body = <Meter ui={ui} page={sc.page} level={level} />
      break
    case 'EDIT':
      body = <Edit dev={dev} ui={ui} sc={sc} level={level} blink={blink} />
      break
    case 'MENU':
      body = <MenuTop sel={ui.menuSel} />
      break
    case 'PAGE':
      body = <Page dev={dev} ui={ui} sc={sc} blink={blink} />
      break
    case 'FLIST':
      body = <FunctionList dev={dev} sel={ui.flistSel} />
      break
  }
  return (
    <g className="d3-lcd">
      <rect width={LCD_W} height={LCD_H} className="d3-lcd-bg" />
      {ui.popup ? <PopupView dev={dev} ui={ui} /> : sc.kind === 'HOME' && ui.muted && now < ui.syncUntil ? <Syncing /> : body}
    </g>
  )
}

// ---------- home (RM p.15) ----------

/** Place of each status icon in the bottom row (photo: PANEL LOCK third, DAISY CHAIN fifth; TODO(verify) the others). */
const ICON_SLOT: Record<StatusIcon, number> = { ERROR: 0, INFORMATION: 0, 'REMOTE ONLY': 1, 'PANEL LOCK': 2, MUTE: 3, 'DAISY CHAIN': 4 }

function Home({ dev, ui }: { dev: Rio3224D3State; ui: PanelState }) {
  const icons = statusIcons(dev, ui)
  return (
    <g>
      <T x={62} y={31} size={36} anchor="middle">
        {unitIdText(dev.setup.unitId)}
      </T>
      <T x={2} y={57.4} size={24} fit={124}>
        {/* the row holds ten characters (photo: "Yamaha-Rio") */}
        {homeLabel(dev.setup).slice(0, 10)}
      </T>
      {icons.map((icon, i) => (
        <g key={icon} transform={`translate(${1 + ICON_SLOT[icon] * 24.8} 65)`}>
          {ui.homeIcon === i && <rect x={-1} y={-1} width={25} height={26} className="d3-lcd-inkfill" />}
          <Icon icon={icon} lit={ui.homeIcon === i} />
        </g>
      ))}
    </g>
  )
}

/** Status bar icons, 23 × 24 (RM p.15). */
export function Icon({ icon, lit }: { icon: StatusIcon; lit?: boolean }) {
  const c = lit ? 'd3-lcd-litfill' : 'd3-lcd-inkfill'
  const st = lit ? 'd3-lcd-litline' : 'd3-lcd-inkline'
  switch (icon) {
    case 'PANEL LOCK':
      return (
        <g>
          <path d="M6 11 V7 a5.5 5.5 0 0 1 11 0 V11" className={st} strokeWidth={3} fill="none" />
          <rect x={3} y={11} width={17} height={12} className={c} />
          <rect x={10.5} y={14} width={2} height={6} className={lit ? 'd3-lcd-inkfill' : 'd3-lcd-litfill'} />
        </g>
      )
    case 'MUTE':
      return (
        <g>
          <path d="M1 8 H6 L12 2 V22 L6 16 H1 Z" className={c} />
          <path d="M14 8 L21 16 M21 8 L14 16" className={st} strokeWidth={3} />
        </g>
      )
    case 'DAISY CHAIN':
      return (
        <g>
          <path d="M0 1.6H4.4M18.6 1.6H23M8 1.6H15M4.4 1.6V11M8 1.6V11M15 1.6V11M18.6 1.6V11" className={st} strokeWidth={1.8} fill="none" />
          <rect x={1.6} y={11} width={8.6} height={10.6} className={st} strokeWidth={1.8} fill="none" /><rect x={12.8} y={11} width={8.6} height={10.6} className={st} strokeWidth={1.8} fill="none" />
          <rect x={4.4} y={14} width={3} height={4.6} className={c} /><rect x={15.6} y={14} width={3} height={4.6} className={c} />
        </g>
      )
    case 'ERROR':
      return (
        <g>
          <path d="M11.5 1 L22 22 H1 Z" className={st} strokeWidth={2.5} fill="none" />
          <rect x={10.3} y={8} width={2.4} height={8} className={c} />
          <rect x={10.3} y={17.5} width={2.4} height={2.4} className={c} />
        </g>
      )
    case 'INFORMATION':
      return (
        <g>
          <rect x={2} y={1} width={19} height={22} className={st} strokeWidth={2.2} fill="none" />
          <rect x={10} y={4} width={3} height={3} className={c} />
          <rect x={10} y={9} width={3} height={11} className={c} />
        </g>
      )
    case 'REMOTE ONLY':
      return (
        <text x={11.5} y={21} fontSize={20} textAnchor="middle" className={lit ? 'd3-lcd-lit' : 'd3-lcd-ink'} fontWeight={700}>
          RO
        </text>
      )
  }
}

// ---------- meters (RM p.16-17) ----------

/** The 0 … –40 dB scale: six dashes between y0 and y1. */
function Scale({ x, y0, y1, lit }: { x: number; y0: number; y1: number; lit?: boolean }) {
  return (
    <g>
      {METER_SCALE.map((db, i) => {
        const y = y0 + (1 - meterFill(db)) * (y1 - y0)
        return <rect key={i} x={x - 3} y={y - 1 + (i === 0 ? 1 : 0)} width={6} height={2} className={lit ? 'd3-lcd-litfill' : 'd3-lcd-inkfill'} />
      })}
    </g>
  )
}

/** One level meter: an outlined column filled from the bottom with a dotted bar, peak hold as a line. */
function MeterBar({ x, w, y0, y1, db, peak, onInk }: { x: number; w: number; y0: number; y1: number; db: number | undefined; peak: number; onInk?: boolean }) {
  const url = useUrl()
  const h = y1 - y0
  const f = meterFill(db)
  const p = meterFill(peak > -Infinity ? peak : undefined)
  return (
    <g>
      <rect x={x + 0.5} y={y0 + 0.5} width={w - 1} height={h - 1} className={onInk ? 'd3-lcd-litline' : 'd3-lcd-inkline'} fill="none" />
      {f > 0 && <rect x={x + 2} y={y1 - 2 - f * (h - 4)} width={w - 4} height={f * (h - 4)} fill={url(onInk ? 'lcddots-lit' : 'lcddots')} />}
      {p > 0 && <rect x={x + 2} y={y1 - 2 - p * (h - 4)} width={w - 4} height={2} className={onInk ? 'd3-lcd-litfill' : 'd3-lcd-inkfill'} />}
    </g>
  )
}

function Meter({ ui, page, level }: { ui: PanelState; page: number; level: Props['level'] }) {
  const base = page * 8
  const bx = (i: number) => (i < 4 ? 1 + i * 14.5 : 70 + (i - 4) * 14.5)
  return (
    <g>
      {Array.from({ length: 8 }, (_, i) => (
        <MeterBar key={i} x={bx(i)} w={14} y0={1} y1={58} db={level(base + i)} peak={ui.peaks[base + i]} />
      ))}
      <Scale x={64} y0={3} y1={56} />
      <rect x={0.5} y={59.5} width={127} height={15} className="d3-lcd-inkline" fill="none" />
      {Array.from({ length: 8 }, (_, i) => {
        const sel = ui.meterSel === base + i
        if (!sel && i % 2 === 1) return null
        return (
          <Inv key={i} on={sel} x={bx(i) + 7} y={72} w={14} anchor="middle">
            {i + 1}
          </Inv>
        )
      })}
      <Bar text={`METER ${METER_PAGES[page]}`} />
    </g>
  )
}

function Phones({ dev, ui, level }: { dev: Rio3224D3State; ui: PanelState; level: Props['level'] }) {
  const num = (src: string) => (/\d+$/.exec(src)?.[0] ?? '').padStart(2, '0').slice(-2)
  const side = (s: 'L' | 'R') => {
    const src = s === 'L' ? dev.phones.l : dev.phones.r
    const x = s === 'L' ? 1 : 77
    const on = ui.phonesSide === s
    return (
      <g>
        <rect x={x + 0.5} y={0.5} width={49} height={18} className={on ? 'd3-lcd-inkfill' : 'd3-lcd-inkline'} fill={on ? undefined : 'none'} />
        <T x={x + 25} y={16} size={17} anchor="middle" fit={46} lit={on}>
          {src}
        </T>
        <T x={s === 'L' ? 2 : 78} y={36} size={14}>
          {src === '-' || src === 'MONO' ? '' : num(src)}
        </T>
      </g>
    )
  }
  const port = (src: string) => {
    const m = /^(IN|OUT|AES)(\d+)$/.exec(src)
    if (!m) return undefined
    const n = +m[2] - 1
    return m[1] === 'IN' ? n : m[1] === 'OUT' ? OUT_BASE + n : AES_BASE + n
  }
  const lv = (src: string) => {
    const p = port(src)
    return p === undefined ? undefined : level(p)
  }
  const pk = (src: string) => {
    const p = port(src)
    return p === undefined ? -Infinity : ui.peaks[p]
  }
  const rSrc = dev.phones.r === 'MONO' ? dev.phones.l : dev.phones.r
  return (
    <g>
      {side('L')}
      {side('R')}
      <Scale x={64} y0={6} y1={62} />
      <MeterBar x={52} w={9} y0={30} y1={64} db={lv(dev.phones.l)} peak={pk(dev.phones.l)} />
      <MeterBar x={67} w={9} y0={30} y1={64} db={lv(rSrc)} peak={pk(rSrc)} />
      <T x={56.5} y={74} size={10} anchor="middle">L</T>
      <T x={71.5} y={74} size={10} anchor="middle">R</T>
      <Bar text="PHONES" />
    </g>
  )
}

// ---------- parameter edit (RM p.17, p.26-28) ----------

function Edit({ dev, ui, sc, level, blink }: { dev: Rio3224D3State; ui: PanelState; sc: Extract<Screen, { kind: 'EDIT' }>; level: Props['level']; blink: boolean }) {
  const p = sc.port
  const isIn = p < OUT_BASE
  const ch = isIn ? p + 1 : p < AES_BASE ? outIndex(p) + 1 : p - AES_BASE + 1
  // which side of the meter screen the channel was on decides the layout (RM p.17)
  const right = (sc.from === 'METER' ? p % 8 : 0) >= 4
  const params = paramsOf(p, sc.from)
  const cur = params[sc.param]
  const onOff = (name: string) => {
    const v = sc.pending !== null && cur === name ? sc.pending : getOnOff(dev, p, name)
    return v ? 'ON' : 'OFF'
  }
  const hiOn = (name: string) => cur === name && !(sc.pending !== null && !blink)
  const px = right ? 2 : 50 // parameter panel
  const mx = right ? 110 : 2 // meter
  const rows: { label: string; value: string; name: string; unit?: string }[] = []
  if (isIn) {
    const h = dev.ha[p]
    rows.push({ label: fmtGain(h.gain), value: 'dB', name: 'GAIN' })
    rows.push({ label: '48V', value: onOff('48V'), name: '48V' })
    rows.push({ label: 'HPF', value: onOff('HPF'), name: 'HPF' })
    if (params.includes('HPF F' as never)) rows.push({ label: String(fmtFreq(h.hpfFreq)), value: 'Hz', name: 'HPF F' })
    if (params.includes('GC' as never)) rows.push({ label: 'GC', value: onOff('GC'), name: 'GC' })
  } else {
    const o = dev.out[outIndex(p)]
    rows.push({ label: fmtGain(o.gain), value: 'dB', name: 'GAIN' })
    rows.push({ label: 'PHS', value: onOff('PHS'), name: 'PHS' })
    rows.push({ label: 'DLY', value: onOff('DLY'), name: 'DLY' })
    rows.push({ label: String(o.delayMs), value: 'ms', name: 'DELAY' })
  }
  const kind = isIn ? 'IN' : p < AES_BASE ? 'OUT' : 'AES'
  return (
    <g>
      <rect width={LCD_W} height={LCD_H} className="d3-lcd-inkfill" />
      <T x={right ? 30 : 90} y={15} size={17} anchor="middle" lit>
        {`CH ${ch}`}
      </T>
      <rect x={px} y={18} width={76} height={right ? 74 : 72} className="d3-lcd-litfill" />
      {rows.map((r, i) => {
        const y = 33 + i * 14
        return (
          <g key={r.name}>
            <T x={px + 30} y={y} size={14} anchor="end">
              {r.label}
            </T>
            <Inv on={hiOn(r.name)} x={px + 74} y={y} w={34} anchor="end">
              {r.value}
            </Inv>
          </g>
        )
      })}
      <MeterBar x={mx} w={14} y0={1} y1={58} db={level(p)} peak={ui.peaks[p]} onInk />
      <T x={mx + 7} y={68} size={12} anchor="middle" lit>
        {ch}
      </T>
      <T x={right ? 126 : 2} y={89} size={17} anchor={right ? 'end' : 'start'} lit>
        {kind}
      </T>
    </g>
  )
}

// ---------- MENU TOP and the menu pages (RM p.19-22) ----------

function MenuTop({ sel }: { sel: number }) {
  const info = MENU_TOP[sel] === 'SYSTEM' || MENU_TOP[sel] === 'DANTE'
  return (
    <g>
      <rect width={LCD_W} height={LCD_H} className="d3-lcd-inkfill" />
      {info ? (
        <g className="d3-lcd-litfill">
          <rect x={10} y={36} width={6} height={6} />
          <rect x={7} y={46} width={9} height={4} />
          <rect x={10} y={46} width={6} height={18} />
          <rect x={7} y={62} width={12} height={4} />
        </g>
      ) : (
        // wrench
        <g transform="translate(4 30) rotate(45 12 12)">
          <path d="M9 4 a7 7 0 1 0 6 0 V10 H9 Z" className="d3-lcd-litfill" />
          <rect x={10} y={14} width={4} height={18} rx={1} className="d3-lcd-litfill" />
        </g>
      )}
      {MENU_TOP.map((m, i) => {
        const y = 17 + i * 18
        return (
          <g key={m}>
            {i !== sel && <rect x={46} y={y - 15} width={80} height={18} className="d3-lcd-litfill" />}
            <T x={52} y={y} size={17} fit={70} lit={i === sel}>
              {m}
            </T>
          </g>
        )
      })}
      <T x={64} y={90} size={16} anchor="middle" lit>
        MENU TOP
      </T>
    </g>
  )
}

/** The value lines of a SYSTEM page. TODO(verify): firmware versions are the ones of the manual's time. */
function systemLines(dev: Rio3224D3State, page: number): string[] {
  switch (SYSTEM_PAGES[page]) {
    case 'NAME': {
      const l = deviceLabel(dev.setup)
      return [l.slice(0, 15), l.slice(15)]
    }
    case 'MODEL VER':
      return ['V1.00']
    case 'HAAD VER':
      return ['V1.00']
    case 'DANTE VER':
      return ['FW  V4.2.4.3', 'FPGA V1.00', 'YMH V1.0.0']
    case 'SYSTEM':
    case 'SYNC':
      return ['NORMAL']
    default:
      return []
  }
}

/** DANTE page values. TODO(verify): read from the Dante network in a real setup; these are the factory values. */
function danteLines(dev: Rio3224D3State, page: number): string[] {
  switch (DANTE_PAGES[page]) {
    case 'DANTE NAME': {
      const l = deviceLabel(dev.setup)
      return [l.slice(0, 15), l.slice(15)]
    }
    case 'S.RATE':
      return ['48kHz']
    case 'ENCODING':
      return ['24bit']
    case 'LATENCY':
      return ['1.0ms']
    case 'P.LEADER':
      return ['OFF']
    case 'SEC.PORT':
      return [SEC_PORTS[dev.setup.secPort]]
    case 'PRIMARY':
      return ['LINK UP 1Gbps', dev.dantePort.ip]
    case 'SECONDARY':
      return ['LINK DOWN']
    case 'DEV.LOCK':
      return ['OFF']
    case 'AES67 MODE':
      return ['DISABLE']
    case 'DDM STATE':
      return ['-']
    default:
      return []
  }
}

const LICENSE = [
  'This product contains',
  'open source software.',
  'See the license terms',
  'on the Yamaha website.',
] // TODO(verify): the license text the unit shows

function Page({ dev, ui, sc, blink }: { dev: Rio3224D3State; ui: PanelState; sc: Extract<Screen, { kind: 'PAGE' }>; blink: boolean }) {
  let title: string
  let lines: string[] = []
  let editLine: number | null = null
  let editText: ReactNode = null
  if (sc.menu === 'SETUP') {
    title = SETUP_PAGES[sc.page]
    const ch = setupChoices(dev, sc.page)
    if (ch) {
      const v = ui.editValue ?? ch.current
      // INITIALIZE shows the choice only while it is edited. TODO(verify)
      lines = title === 'INITIALIZE' && ui.editValue === null ? [] : [ch.values[v]]
      if (ui.editValue !== null) editLine = 0
    } else lines = [] // REBOOT: the switch asks to restart. TODO(verify): what the page shows
  } else if (sc.menu === 'CONTROL') {
    const item = sc.page % 4
    title = CONTROL_ITEMS[item]
    const port = controlPort(dev, sc.page)
    const keys = ['ip', 'subnet', 'gateway'] as const
    lines = [sc.page < 4 ? 'NW PORT' : 'DANTE PORT', item === 0 ? NETWORK_MODES[ui.editValue ?? port.mode] : port[keys[item - 1]]]
    if (item === 0 && ui.editValue !== null) editLine = 1
    if (ui.ipEdit) {
      const ip = ui.ipEdit
      editText = (
        <g>
          {ip.values.map((v, i) => (
            <Inv key={i} on={i === ip.octet && blink} x={30 + i * 31} y={56} w={30} size={15} anchor="end">
              {`${v}${i < 3 ? '.' : ''}`}
            </Inv>
          ))}
        </g>
      )
    }
  } else if (sc.menu === 'SYSTEM') {
    title = SYSTEM_PAGES[sc.page]
    lines = title === 'LICENSE' ? LICENSE.slice(ui.license.scroll % LICENSE.length).concat(LICENSE).slice(0, 3) : systemLines(dev, sc.page)
  } else {
    title = DANTE_PAGES[sc.page]
    lines = danteLines(dev, sc.page)
  }
  const licenseOn = sc.menu === 'SYSTEM' && title === 'LICENSE' && ui.license.on
  return (
    <g>
      <rect x={0} y={0} width={LCD_W} height={19} className="d3-lcd-inkfill" />
      <path d="M2 9.5 L8 4 V15 Z M126 9.5 L120 4 V15 Z" className="d3-lcd-litfill" />
      <T x={64} y={16} size={16} anchor="middle" fit={108} lit>
        {title}
      </T>
      {licenseOn && <rect x={0} y={21} width={LCD_W} height={52} className="d3-lcd-inkfill" />}
      {editText ??
        lines.map((l, i) => (
          <Inv key={i} on={editLine === i} x={64} y={36 + i * 17} w={Math.min(126, l.length * 9 + 6)} size={lines.length > 2 || licenseOn ? 13 : 16} anchor="middle">
            {l}
          </Inv>
        ))}
      {licenseOn &&
        lines.map((l, i) => (
          <T key={`l${i}`} x={64} y={36 + i * 17} size={13} anchor="middle" fit={124} lit>
            {l}
          </T>
        ))}
      <Bar text={sc.menu} />
    </g>
  )
}

// ---------- FUNCTION LIST (RM p.18) ----------

function FunctionList({ dev, sel }: { dev: Rio3224D3State; sel: number }) {
  const first = Math.max(0, Math.min(sel - 3, dev.functions.length - 4))
  const shown = dev.functions.slice(first, first + 4)
  return (
    <g>
      <rect width={LCD_W} height={LCD_H} className="d3-lcd-inkfill" />
      <rect x={2} y={2} width={124} height={72} className="d3-lcd-litfill" />
      {shown.map((f, i) => {
        const n = first + i
        return (
          <Inv key={n} on={n === sel} x={4} y={17 + i * 18} w={122} size={16}>
            {`${n + 1}:${f}`}
          </Inv>
        )
      })}
      <T x={64} y={90} size={16} anchor="middle" fit={120} lit>
        FUNCTION LIST
      </T>
    </g>
  )
}

// ---------- popups ----------

/** REFRESH with MUTE until the console sends the HA settings (RM p.29, message list p.36). TODO(verify) the layout. */
function Syncing() {
  return (
    <g>
      <rect x={1} y={1} width={126} height={90} className="d3-lcd-inkline" strokeWidth={2} fill="none" />
      {['SYNCHRONIZING', 'WITH CONSOLE', 'OR CONTROLLER'].map((l, i) => (
        <T key={l} x={64} y={30 + i * 19} size={18} anchor="middle" fit={120}>
          {l}
        </T>
      ))}
    </g>
  )
}

function PopupView({ dev, ui }: { dev: Rio3224D3State; ui: PanelState }) {
  const p = ui.popup!
  if (p.kind === 'contbright') {
    // RM p.23
    return (
      <g>
        <T x={64} y={31} size={34} anchor="middle">
          {unitIdText(dev.setup.unitId)}
        </T>
        <T x={2} y={52} size={16} fit={82}>CONTRAST</T>
        <Inv on={p.param === 0} x={126} y={52} w={24} size={16} anchor="end">
          {dev.setup.contrast}
        </Inv>
        <T x={2} y={70} size={16} fit={92}>BRIGHTNESS</T>
        <Inv on={p.param === 1} x={126} y={70} w={24} size={16} anchor="end">
          {dev.setup.brightness}
        </Inv>
        <Bar text="CONT/BRIGHT" />
      </g>
    )
  }
  const lines = p.kind === 'icon' ? ICON_TEXT[p.icon] : p.lines
  return (
    <g>
      <rect x={1} y={1} width={126} height={90} className="d3-lcd-inkline" strokeWidth={2} fill="none" />
      {p.kind === 'icon' && (
        <g transform="translate(52 4)">
          <Icon icon={p.icon} />
        </g>
      )}
      {lines.map((l, i) => {
        const top = p.kind === 'icon' ? 46 : p.kind === 'ask' ? 22 : 30
        return (
          <T key={i} x={64} y={top + i * 19} size={18} anchor="middle" fit={120}>
            {l}
          </T>
        )
      })}
      {p.kind === 'ask' &&
        p.buttons.map((b, i) => {
          const w = 128 / p.buttons.length
          return (
            <Inv key={b} on={p.sel === i} x={w * i + w / 2} y={88} w={w - 4} size={18} anchor="middle">
              {b}
            </Inv>
          )
        })}
    </g>
  )
}

