// The organic EL display of the Rio3224-D2, drawn from the screen illustrations of the Owner's Manual
// (OM p.12-21). Logical size 680 × 58 (the manual's screens), fitted into the display window.

import type { JSX } from 'react'
import { cursorVisible, HA_MENUS, INFO_ITEMS, METER_PORTS, meterPieces, SETUP_ITEMS, setupValue, STATUS, type Menu, type PanelState } from '../model/panel'
import { deviceLabel, fmtFreq, fmtFreqHz, fmtGain, INPUTS, MAC, portNo, type Rio3224D2State } from '../model/state'

export const SCREEN = { w: 680, h: 58 }
// the grid of the GAIN screen on Yamaha's photo, in this size
const MAIN_X = 29.5
const MAIN_W = 628
const STATUS_X = 657.5

interface Props {
  dev: Rio3224D2State
  ui: PanelState
  now: number
  /** Meter level of a port (0…31 inputs, 32…55 outputs), dBFS. */
  level: (port: number) => number | undefined
}

export function Display({ dev, ui, now, level }: Props) {
  const cursor = cursorVisible(ui, now)
  const blinkOn = Math.floor(now / 350) % 2 === 0
  let body: JSX.Element
  if (ui.detail === 'STATUS') body = <StatusDetail dev={dev} />
  else if (ui.menu === 'INFORMATION' && ui.detail) body = <InfoDetail dev={dev} ui={ui} />
  else if (ui.menu === 'METER') body = <Meter dev={dev} ui={ui} cursor={cursor} level={level} />
  else if (HA_MENUS.includes(ui.menu)) body = <HaScreen dev={dev} ui={ui} cursor={cursor} blinkOn={blinkOn} />
  else if (ui.menu === 'SETUP') body = <Setup dev={dev} ui={ui} cursor={cursor} blinkOn={blinkOn} />
  else body = <Information ui={ui} cursor={cursor} />
  const full = ui.detail !== null
  return (
    <g className="d2-oled">
      {!full && <MenuIcon menu={ui.menu} />}
      {body}
      {!full && <StatusBar dev={dev} ui={ui} />}
      {ui.brightnessUntil > now && (
        // TODO(verify): how the unit shows BRIGHTNESS while it is adjusted with DEC+INC held.
        <g>
          <rect x={250} y={14} width={180} height={30} className="d2-fill-black d2-stroke" />
          <text x={340} y={34} className="d2-t10 d2-mid">BRIGHTNESS {dev.setup.brightness}%</text>
        </g>
      )}
    </g>
  )
}

// ---------- menu column ----------

const MENUS: Menu[] = ['METER', 'GAIN', '48V', 'HPF_ON', 'HPF_F', 'GC', 'SETUP', 'INFORMATION']

/** The menu's mark on white; the dots over and under it are the other menus (photo: GAIN has 1 above, 6 below). */
function MenuIcon({ menu }: { menu: Menu }) {
  const names: Partial<Record<Menu, string>> = { GAIN: 'GAIN', '48V': '48V', GC: 'GC' }
  const at = MENUS.indexOf(menu)
  const top = 2.4 + 4.8 * at
  return (
    <g data-menu={menu}>
      {MENUS.map((m, i) => i !== at && <rect key={m} x={14.4} y={i < at ? top - 3.6 - 4.8 * (at - 1 - i) : top + 22.2 + 4.8 * (i - at - 1)} width={1.6} height={1.6} className="d2-dot" />)}
      <rect x={1.2} y={top} width={28.4} height={21} className="d2-fill-white" />
      <g transform={`translate(0 ${top})`}>
        {menu === 'METER' ? <MeterIcon x={8} y={4.5} />
          : menu === 'HPF_ON' || menu === 'HPF_F' ? <g><path d="M3.4 17L8.4 5H16" className="d2-line-ink" /><text x={13} y={17} className="d2-t9 d2-b d2-ink">{menu === 'HPF_ON' ? 'ON' : 'F'}</text></g>
            : menu === 'SETUP' ? <Wrench x={8} y={6} /> : menu === 'INFORMATION' ? <InfoIcon x={11.5} y={3} />
              : <text x={15.4} y={15} textLength={menu === 'GAIN' ? 27 : undefined} lengthAdjust="spacingAndGlyphs" className="d2-t13 d2-b d2-mid d2-ink">{names[menu]}</text>}
      </g>
    </g>
  )
}

function MeterIcon({ x, y }: { x: number; y: number }) {
  return (
    <g className="d2-fill-ink">
      <rect x={x} y={y + 5} width={2} height={7} />
      <rect x={x + 4} y={y + 2} width={2} height={10} />
      <rect x={x + 8} y={y} width={2} height={12} />
      <rect x={x + 12} y={y + 4} width={2} height={8} />
    </g>
  )
}

function Wrench({ x, y }: { x: number; y: number }) {
  return <path d={`M${x} ${y + 10} L${x + 9} ${y + 1} M${x + 7} ${y - 2} a4 4 0 1 0 6 6`} className="d2-line-ink d2-thick" />
}

function InfoIcon({ x, y }: { x: number; y: number }) {
  return (
    <g className="d2-fill-ink">
      <rect x={x + 2} y={y} width={3} height={3} />
      <rect x={x} y={y + 5} width={5} height={2} />
      <rect x={x + 2} y={y + 5} width={3} height={9} />
      <rect x={x} y={y + 13} width={7} height={2} />
    </g>
  )
}

// ---------- status bar (OM p.20) ----------

function StatusBar({ dev, ui }: { dev: Rio3224D2State; ui: PanelState }) {
  return (
    <g className="d2-status">
      <path d={`M${STATUS_X} 1.6V57.2`} className="d2-line" />
      {/* upper line: ERROR / INFORMATION: none occurs in the simulated unit */}
      {/* middle line: MUTE while muted (REFRESH start-up until a mixer syncs, OM p.18), else DAISY CHAIN while
          SECONDARY PORT is DAISY CHAIN (MUTE wins, OM p.20). The MUTE icon is a speaker and a cross (OM p.20 icon list). */}
      {ui.muted && (
        <g data-icon="mute">
          <path d="M661.6 27.8H664.6L668.4 24.6V35.8L664.6 32.6H661.6Z" className="d2-fill-white" />
          <path d="M670.4 27.4L675.4 33M675.4 27.4L670.4 33" className="d2-line d2-mark" />
        </g>
      )}
      {!ui.muted && dev.setup.secondaryPort === 0 && (
        <path data-icon="daisy-chain" d="M661.2 25.4H664.5V29.7H662.8V35H667.8V29.7H666.6V25.4H671V29.7H669.9V35H674.8V29.7H673.2V25.4H676" className="d2-line d2-mark" />
      )}
      {/* lower line: PANEL LOCK, else HA READ ONLY, the letters RO (OM p.20 icon list; PANEL LOCK wins when both are on) */}
      {!dev.panelLock && ui.haReadOnly && (
        <g data-icon="ha-read-only" className="d2-fill-white">
          <text x={669} y={53} className="d2-t11 d2-b d2-mid">RO</text>
        </g>
      )}
      {dev.panelLock && (
        <g data-icon="panel-lock">
          <path d="M665.4 47V43.6Q665.4 40.8 668.4 40.8Q671.4 40.8 671.4 43.6V47" className="d2-line d2-mark" />
          <rect x={662.6} y={46.4} width={11.4} height={8.8} className="d2-fill-white" /><path d="M668.3 48.6V53M666.6 50H670" className="d2-line-ink" />
        </g>
      )}
    </g>
  )
}

// ---------- METER (OM p.14) ----------

function Meter({ dev, ui, cursor, level }: { dev: Rio3224D2State; ui: PanelState; cursor: boolean; level: (p: number) => number | undefined }) {
  const isIn = ui.port < INPUTS
  const n = isIn ? ui.port + 1 : ui.port - INPUTS + 1
  const h = isIn ? dev.ha[ui.port] : null
  // 32 input and 24 output columns with a gap between them fit the main area (MAIN_X…MAIN_X + MAIN_W);
  // wider columns ran into the status bar line and its icons (Mert, 9 Aralık 2026: "üst üste binmiş").
  const gap = 10
  const inX = MAIN_X + 4
  const colW = (616 - 8 - gap) / METER_PORTS
  const outX = inX + INPUTS * colW + gap
  const colX = (p: number) => (p < INPUTS ? inX + p * colW : outX + (p - INPUTS) * colW)
  const tag = (x: number, w: number, label: string, on: boolean) => (
    <g>
      <rect x={x} y={2} width={w} height={10} rx={2} className={on ? 'd2-fill-white' : 'd2-stroke'} />
      <text x={x + w / 2} y={10} className={`d2-t8 d2-mid ${on ? 'd2-ink' : ''}`}>{label}</text>
    </g>
  )
  return (
    <g>
      <text x={MAIN_X + 2} y={10} className="d2-t8">◄ {isIn ? 'INPUT' : 'OUTPUT'} {n} ►</text>
      {h && (
        <>
          <text x={MAIN_X + 106} y={10} className="d2-t8">[</text>
          <rect x={MAIN_X + 112} y={2} width={40} height={10} className="d2-fill-white" />
          <text x={MAIN_X + 132} y={10} className="d2-t8 d2-mid d2-ink">{fmtGain(h.gain)}</text>
          <text x={MAIN_X + 156} y={10} className="d2-t8">]</text>
          {tag(MAIN_X + 170, 30, '+48V', h.phantom)}
          {tag(MAIN_X + 204, 26, 'HPF', h.hpf)}
          {tag(MAIN_X + 234, 22, 'GC', h.gc)}
        </>
      )}
      <text x={MAIN_X + 270} y={10} className="d2-t8">NAME: {n}</text>
      {/* the port name can be set from Dante Controller (OM p.13); the default is the channel number */}
      {Array.from({ length: METER_PORTS }, (_, p) => {
        const x = colX(p)
        const [lo, mid, top] = meterPieces(level(p))
        const peak = meterPieces(Number.isFinite(ui.peaks[p]) ? ui.peaks[p] : undefined)
        return (
          <g key={p} data-meter={p}>
            <rect x={x + 1} y={17} width={colW - 3} height={3} className={top || peak[2] ? 'd2-fill-white' : 'd2-dim'} />
            <rect x={x + 1} y={22} width={colW - 3} height={8} className={mid ? 'd2-check' : peak[1] ? 'd2-peakline' : 'd2-dim'} />
            <rect x={x + 1} y={32} width={colW - 3} height={11} className={lo ? 'd2-fill-white' : peak[0] ? 'd2-peakline' : 'd2-dim'} />
          </g>
        )
      })}
      {[0, INPUTS].map((base) => {
        const count = base ? 24 : 32
        return Array.from({ length: count }, (_, i) => {
          const x = colX(base + i) + colW / 2 - 1
          const label = i % 4 === 0 ? String(i + 1) : '•'
          return (
            <text key={base + i} x={x} y={54} className={`${label === '•' ? 'd2-t5' : 'd2-t7'} d2-mid`}>
              {label}
            </text>
          )
        })
      })}
      {cursor && (
        <g>
          <rect x={colX(ui.port)} y={14} width={colW - 1} height={43} className="d2-stroke" />
          <rect x={colX(ui.port) + 0.5} y={47} width={colW - 2} height={9} className="d2-fill-white" />
          <text x={colX(ui.port) + colW / 2 - 1} y={54} className="d2-t7 d2-mid d2-ink">{n}</text>
        </g>
      )}
    </g>
  )
}

// ---------- GAIN / +48V / HPF ON / HPF F / GC ON (OM p.15-17) ----------

const cellW = MAIN_W / 16
const cellPos = (port: number) => {
  // inputs 1-8 top left, 9-16 bottom left, 17-24 top right, 25-32 bottom right
  const half = port >= 16 ? 1 : 0
  const q = port % 16
  return { col: half * 8 + (q % 8), row: q >= 8 ? 1 : 0 }
}

function HaScreen({ dev, ui, cursor, blinkOn }: { dev: Rio3224D2State; ui: PanelState; cursor: boolean; blinkOn: boolean }) {
  if (ui.port === STATUS) return <OutputsAndStatus dev={dev} selected={cursor} />
  return (
    <g>
      {Array.from({ length: INPUTS }, (_, p) => {
        const { col, row } = cellPos(p)
        const x = MAIN_X + col * cellW
        const y = 1.6 + row * 28.4
        const sel = cursor && ui.port === p
        const h = dev.ha[p]
        const pend = ui.pending && ui.port === p ? ui.pending : null
        const [mid, big] = haTexts(ui.menu, h, sel, pend?.value)
        const hideBig = pend && !blinkOn
        return (
          <g key={p} data-cell={p}>
            {sel && <rect x={x + 1} y={y + 1} width={cellW - 2} height={27} className="d2-fill-white" />}
            <path d={`M${x} ${y}V${y + 27.6}`} className={col === 8 ? 'd2-line d2-thick' : 'd2-line'} />
            <text x={x + 2.2} y={y + 8} textLength={12} className={`d2-t10 ${sel ? 'd2-ink' : ''}`}>{portNo(p + 1)}</text>
            {mid && <text x={x + 3} y={y + 15.4} className={`d2-t7 ${sel ? 'd2-ink' : ''}`}>{mid}</text>}
            {big && !hideBig && (
              <text x={x + cellW - 1.2} y={y + 24.8} className={`d2-t12 d2-b d2-end ${sel ? 'd2-ink' : ''}`}>{big}</text>
            )}
          </g>
        )
      })}
      <path d={`M${MAIN_X} 29.2H${MAIN_X + MAIN_W}`} className="d2-line d2-mark" />
    </g>
  )
}

function haTexts(menu: Menu, h: Rio3224D2State['ha'][number], sel: boolean, pend?: number | boolean): [string, string] {
  const onOff = (v: boolean) => (v ? 'ON' : sel ? 'OFF' : '')
  switch (menu) {
    case 'GAIN':
      return [h.gc ? `GC ${fmtGain(h.gcGain)}` : '', fmtGain(h.gain)]
    case '48V':
      return ['', onOff(pend !== undefined ? (pend as boolean) : h.phantom)]
    case 'HPF_ON': {
      const v = pend !== undefined ? (pend as boolean) : h.hpf
      return [v || sel ? fmtFreqHz(h.hpfFreq) : '', onOff(v)]
    }
    case 'HPF_F':
      return [h.hpf ? '⌐' : '', fmtFreq(h.hpfFreq)]
    case 'GC': {
      const v = pend !== undefined ? (pend as boolean) : h.gc
      return [v || sel ? `${fmtGain(v ? (h.gc ? h.gcGain : h.gain) : h.gain)}dB` : '', onOff(v)]
    }
  }
  return ['', '']
}

function OutputsAndStatus({ dev, selected }: { dev: Rio3224D2State; selected: boolean }) {
  // outputs 1-8 / 9-16 on the left half, the status (device label) top right, 17-24 bottom right (OM p.15)
  return (
    <g>
      {Array.from({ length: 24 }, (_, i) => {
        const col = i < 16 ? i % 8 : 8 + (i - 16)
        const row = i < 16 ? (i >= 8 ? 1 : 0) : 1
        const x = MAIN_X + col * cellW
        const y = 1.6 + row * 28.4
        return (
          <g key={i}>
            <path d={`M${x} ${y}V${y + 27.6}`} className={col === 8 ? 'd2-line d2-thick' : 'd2-line'} />
            <text x={x + 2.2} y={y + 8} textLength={12} className="d2-t10">{portNo(i + 1)}</text>
          </g>
        )
      })}
      <path d={`M${MAIN_X} 29.2H${MAIN_X + MAIN_W}`} className="d2-line d2-mark" />
      <rect x={MAIN_X + 8 * cellW + 1} y={0} width={8 * cellW - 2} height={27} className="d2-fill-black" />
      {selected && <rect x={MAIN_X + 8 * cellW + 1} y={1} width={8 * cellW - 4} height={26} rx={3} className="d2-stroke" />}
      <text x={MAIN_X + 8 * cellW + 6} y={13} className="d2-t10 d2-b">{deviceLabel(dev.setup)}</text>
    </g>
  )
}

function StatusDetail({ dev }: { dev: Rio3224D2State }) {
  // OM p.17. TODO(verify): firmware versions are the manual's example; SYSTEM / SYNC show the normal state.
  return (
    <g>
      <text x={8} y={12} className="d2-t9 d2-b">NAME:{deviceLabel(dev.setup)}</text>
      <text x={8} y={24} className="d2-t9 d2-b">MODEL:V1.00</text>
      <text x={8} y={36} className="d2-t9 d2-b"> FPGA:V1.00</text>
      <text x={8} y={48} className="d2-t9 d2-b">DANTE:3.10.2.2  4.0.3.5  1.3.4</text>
      <path d="M375 2V50" className="d2-line" />
      <text x={385} y={12} className="d2-t9 d2-b">SYSTEM:NORMAL</text>
      <text x={385} y={24} className="d2-t9 d2-b">  SYNC:NORMAL</text>
      <Close />
    </g>
  )
}

function Close() {
  return (
    <g>
      <rect x={666} y={2} width={10} height={10} className="d2-fill-white" />
      <path d="M668 4 L674 10 M674 4 L668 10" className="d2-line-ink" />
    </g>
  )
}

// ---------- SETUP (OM p.18-19) ----------

function Setup({ dev, ui, cursor, blinkOn }: { dev: Rio3224D2State; ui: PanelState; cursor: boolean; blinkOn: boolean }) {
  const page = Math.floor(ui.setupItem / 4)
  if (ui.confirm) {
    // TODO(verify): the confirmation screen layout is not shown in the manual.
    const what = ['FACTORY PRESET', 'HA PARAMETERS', 'DANTE SETTINGS'][ui.confirm.what]
    return (
      <g>
        <text x={MAIN_X + 2} y={10} className="d2-t8 d2-b">SETUP</text>
        <text x={MAIN_X + 300} y={24} className="d2-t10 d2-b d2-mid">INITIALIZE {what}?</text>
        {(['CANCEL', 'OK'] as const).map((b, i) => {
          const on = (b === 'OK') === ui.confirm!.ok
          return (
            <g key={b}>
              <rect x={MAIN_X + 220 + i * 100} y={32} width={70} height={14} rx={2} className={on ? 'd2-fill-white' : 'd2-stroke'} />
              <text x={MAIN_X + 255 + i * 100} y={43} className={`d2-t9 d2-b d2-mid ${on ? 'd2-ink' : ''}`}>{b}</text>
            </g>
          )
        })}
      </g>
    )
  }
  return (
    <g>
      <text x={MAIN_X + 2} y={10} className="d2-t8 d2-b">SETUP</text>
      <text x={MAIN_X + 4} y={33} className="d2-t10">◄</text>
      <text x={MAIN_X + MAIN_W - 12} y={33} className="d2-t10">►</text>
      {[0, 1, 2, 3].map((k) => {
        const item = page * 4 + k
        const x = MAIN_X + 28 + k * 144
        const sel = cursor && ui.setupItem === item
        const flashing = (ui.pending?.key === `setup${item}` || (!!ui.ipEdit && ui.setupItem === item)) && !blinkOn
        const v = setupValue(dev, ui, item)
        return (
          <g key={item}>
            <text x={x} y={24} className="d2-t9 d2-b">{SETUP_ITEMS[item]}</text>
            <path d={`M${x} 28V35H${x + 5}`} className="d2-line" />
            {sel && <rect x={x + 6} y={28} width={122} height={10} className="d2-fill-white" />}
            {!flashing && <text x={x + 8} y={36} className={`d2-t7 ${sel ? 'd2-ink' : ''}`}>{v}</text>}
          </g>
        )
      })}
      <circle cx={MAIN_X + 300 + page * 18} cy={50} r={2.4} className="d2-fill-white" />
    </g>
  )
}

// ---------- INFORMATION (OM p.21) ----------

function Information({ ui, cursor }: { ui: PanelState; cursor: boolean }) {
  return (
    <g>
      <text x={MAIN_X + 2} y={10} className="d2-t8 d2-b">INFORMATION</text>
      <text x={MAIN_X + 4} y={36} className="d2-t10">◄</text>
      <text x={MAIN_X + MAIN_W - 12} y={36} className="d2-t10">►</text>
      {INFO_ITEMS.map((it, k) => {
        const x = MAIN_X + 28 + k * 144
        const sel = cursor && ui.infoItem === k
        return (
          <g key={it}>
            {sel && <rect x={x - 2} y={22} width={130} height={18} className="d2-fill-white" />}
            <text x={x + 26} y={35} className={`d2-t9 d2-b ${sel ? 'd2-ink' : ''}`}>{it}</text>
          </g>
        )
      })}
    </g>
  )
}

function InfoDetail({ dev, ui }: { dev: Rio3224D2State; ui: PanelState }) {
  const lines = infoLines(dev, ui)
  const shown = lines.slice(Math.min(ui.scroll, Math.max(0, lines.length - 4)), Math.min(ui.scroll, Math.max(0, lines.length - 4)) + 4)
  return (
    <g>
      {shown.map((l, i) => (
        <text key={i} x={6} y={12 + i * 12} className="d2-t9 d2-b d2-pre">{l}</text>
      ))}
      <Close />
      {lines.length > 4 && (
        <rect x={667} y={16 + (Math.min(ui.scroll, lines.length - 4) / (lines.length - 4)) * 30} width={8} height={10} className="d2-fill-white" />
      )}
    </g>
  )
}

function infoLines(dev: Rio3224D2State, ui: PanelState): string[] {
  const label = deviceLabel(dev.setup)
  const s = dev.setup
  if (ui.detail === 'SYSTEM') return [`NAME:${label}`, 'MODEL:V1.00', ' FPGA:V1.00', 'DANTE:3.10.2.2  4.0.3.5  1.3.4', 'SYSTEM:NORMAL', '  SYNC:NORMAL']
  if (ui.detail === 'DANTE') {
    // TODO(verify): with a CL5 the network runs at 48 kHz (factory default is 96 kHz, OM p.24).
    return [
      `DEVICE LABEL:${label}`,
      'SAMPLE RATE:48.0kHz',
      '   ENCODING:24bit',
      '    LATENCY:1.00ms',
      'PREFERRED LEADER:OFF',
      `SECONDARY PORT:${s.secondaryPort ? 'REDUNDANT' : 'DAISY CHAIN'}`,
      '    LINK SPEED:PRI 1G, SEC ---',
    ]
  }
  if (ui.detail === 'LOG') {
    const fmt = (ms: number) => {
      const t = Math.max(0, Math.floor(ms))
      const h = String(Math.floor(t / 3_600_000)).padStart(2, '0')
      const m = String(Math.floor(t / 60_000) % 60).padStart(2, '0')
      const sec = String(Math.floor(t / 1000) % 60).padStart(2, '0')
      return `${h}:${m}:${sec}.${String(t % 1000).padStart(3, '0')}`
    }
    const rows = [{ t: 0, kind: 'EVT', text: 'POWER ON' }, ...ui.log]
    return rows.map((r, i) => `${String(i + 1).padStart(5, '0')} ${fmt(r.t)} ${r.kind}: ${r.text}`)
  }
  return ['[DEVICE_OVERVIEW]', '  MODEL_NAME = Rio3224-D2', `  MAC_ADDRESS = ${MAC}`, '  VERSION_NUMBER(BOOT) = V1.00']
}
