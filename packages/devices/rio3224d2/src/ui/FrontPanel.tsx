// Rio3224-D2 front panel at its natural size (CANVAS). Coordinates are drawing pixels of the Owner's
// Manual front view (p.9), mapped with fx / fy / fs (layout.ts).

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type WheelEvent } from 'react'
import { AES_CELLS, CANVAS, DISPLAY, FRONT_JACKS, INPUT_CELLS, OUTPUT_CELLS, PEAK_DBFS, SIG_DBFS, XLR_R, fs, fx, fy, jackName, type JackPlace } from '../layout'
import { Buttons } from '../model/buttons'
import { apply, createPanelState, displayDark, holdPeaks, type Action, type PanelState } from '../model/panel'
import { createRio3224D2State, INPUTS, type Rio3224D2State } from '../model/state'
import type { Rio3224D2ViewProps } from '../device'
import { Display, SCREEN } from './Display'
import { Defs, Ids, Led, Plug, Screw, XlrFemale, XlrMale, useUrl } from './parts'

const rect = (x1: number, y1: number, x2: number, y2: number) => ({ x: fx(x1), y: fy(y1), width: fx(x2) - fx(x1), height: fy(y2) - fy(y1) })
const portLevelKey = (p: number) => (p < INPUTS ? `IN${p + 1}` : `OUT${p - INPUTS + 1}`)

export function FrontPanel(props: Rio3224D2ViewProps) {
  const { label, jacks, selected = null, onJack, levels = {} } = props
  const prefix = 'riod2' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [hover, setHover] = useState<JackPlace | null>(null)

  // device state: controlled (props.state) or kept here
  const [inner, setInner] = useState<Rio3224D2State>(() => props.state ?? createRio3224D2State())
  const dev = props.state ?? inner
  const [ui, setUi] = useState<PanelState>(() => createPanelState(Date.now()))
  const [now, setNow] = useState(() => Date.now())
  const ref = useRef({ dev, ui, levels, props })
  ref.current = { dev, ui, levels, props }
  const buttons = useRef(new Buttons())

  const dispatch = useCallback((actions: Action[]) => {
    if (!actions.length) return
    const t = Date.now()
    let s = { dev: ref.current.dev, ui: ref.current.ui }
    for (const a of actions) s = apply(s, a, t)
    if (s.ui !== ref.current.ui) setUi(s.ui)
    if (s.dev !== ref.current.dev) {
      if (!ref.current.props.state) setInner(s.dev)
      ref.current.props.onStateChange?.(s.dev)
    }
    ref.current = { ...ref.current, dev: s.dev, ui: s.ui }
    setNow(t)
  }, [])

  // clock: blinking, cursor timeout, dimmer, held buttons, peak hold
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      dispatch(buttons.current.tick(t))
      const { ui: u, levels: lv, dev: d } = ref.current
      if (!d.power) return
      const next = holdPeaks(u, (p) => lv[portLevelKey(p)])
      if (next !== u) {
        ref.current.ui = next
        setUi(next)
      }
    }, 100)
    return () => clearInterval(id)
  }, [dispatch])

  // a supported mixer controls this unit over Dante: HA READ ONLY (OM)
  const synced = props.synced ?? false
  useEffect(() => {
    if (synced && dev.power && !ui.haReadOnly) dispatch([{ type: 'synced' }])
  }, [synced, dev.power, ui.haReadOnly, dispatch])

  const press = (k: 'dec' | 'inc' | 'enc') => dispatch(buttons.current.press(k, Date.now()))
  const release = (k: 'dec' | 'inc' | 'enc') => dispatch(buttons.current.release(k, Date.now()))
  const turn = (d: number) => dispatch(buttons.current.turn(d, Date.now()))

  // keyboard: ← DEC, → INC, Enter / Space encoder switch, ↑ ↓ encoder turn (several keys can be held)
  const keyOf = (e: KeyboardEvent): 'dec' | 'inc' | 'enc' | null =>
    e.key === 'ArrowLeft' ? 'dec' : e.key === 'ArrowRight' ? 'inc' : e.key === 'Enter' || e.key === ' ' ? 'enc' : null
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    const k = keyOf(e)
    if (k) {
      e.preventDefault()
      if (!e.repeat) press(k)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      turn(e.key === 'ArrowUp' ? 1 : -1)
    }
  }
  const onKeyUp = (e: KeyboardEvent<SVGSVGElement>) => {
    const k = keyOf(e)
    if (k) {
      e.preventDefault()
      release(k)
    }
  }

  const on = dev.power
  const blink = Math.floor(now / 400) % 2 === 0
  const flash = on && ui.flash && ui.flash.until > now ? ui.flash.port : -1
  const sig = (id: string) => on && levels[id] !== undefined && levels[id] >= SIG_DBFS
  const peak = (id: string) => on && levels[id] !== undefined && levels[id] >= PEAK_DBFS
  const dark = displayDark(dev, ui, now)

  return (
    <Ids.Provider value={prefix}>
      <svg
        className="rio-root riod2-root riod2-front"
        width={CANVAS.width}
        height={CANVAS.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        role="img"
        aria-label={`${label} · Rio3224-D2`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
      >
        <Defs prefix={prefix} />
        <Chassis />
        <InputSection levels={levels} dev={dev} flash={flash} blink={blink} sig={sig} peak={peak} />
        <OutputSection sig={sig} flash={flash} />

        {/* black control panel: display, ◄ ► (MENU), encoder, power indicators A / B */}
        <rect {...rect(820, 100, 1440, 258)} rx={fs(4)} className="d2-ctrl-panel" />
        <rect {...rect(DISPLAY.x1, DISPLAY.y1, DISPLAY.x2, DISPLAY.y2)} rx={3} className="d2-display-window" />
        <svg
          x={fx(DISPLAY.x1 + 6)}
          y={fy(DISPLAY.y1 + 3)}
          width={fx(DISPLAY.x2 - 6) - fx(DISPLAY.x1 + 6)}
          height={fy(DISPLAY.y2 - 3) - fy(DISPLAY.y1 + 3)}
          viewBox={`0 0 ${SCREEN.w} ${SCREEN.h}`}
          preserveAspectRatio="none"
          className="d2-screen"
          data-display=""
          style={{ opacity: dark ? 0 : 0.35 + (0.65 * dev.setup.brightness) / 100 }}
        >
          {!dark && <Display dev={dev} ui={ui} now={now} level={(p) => (on ? levels[portLevelKey(p)] : undefined)} />}
        </svg>
        <DanteMark x={fx(848)} y={fy(236)} size={fs(15)} />

        <text x={fx(1137)} y={fy(194)} className="rio-label d2-sm">◄</text>
        <text x={fx(1204)} y={fy(194)} className="rio-label d2-sm">►</text>
        <PanelButton id="dec" x={1137} y={212} onDown={() => press('dec')} onUp={() => release('dec')} />
        <PanelButton id="inc" x={1204} y={212} onDown={() => press('inc')} onUp={() => release('inc')} />
        {/* MENU: printed under both buttons; clicking it presses both together (a mouse has one pointer) */}
        <g
          className="d2-menu-label"
          data-control="menu"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId)
            press('dec')
            press('inc')
          }}
          onPointerUp={() => {
            release('dec')
            release('inc')
          }}
        >
          <rect {...rect(1120, 226, 1222, 244)} className="d2-hit" />
          <path d={`M${fx(1123)} ${fy(229)}V${fy(235)}H${fx(1150)}M${fx(1191)} ${fy(235)}H${fx(1218)}V${fy(229)}`} className="rio-line" />
          <text x={fx(1170)} y={fy(238)} className="rio-label d2-xs">MENU</text>
        </g>
        <Encoder onDown={() => press('enc')} onUp={() => release('enc')} onTurn={turn} />
        <PowerIndicators on={on} />

        <PowerSwitch on={on} onClick={() => dispatch([{ type: 'power', held: { dec: buttons.current.isDown('dec'), inc: buttons.current.isDown('inc') } }])} />
        <Master48 on={dev.master48v} onClick={() => dispatch([{ type: 'master48v' }])} />

        <text x={fx(1305)} y={fy(338)} className="rio-label d2-iorack d2-end">I/O RACK</text>
        <text x={fx(1308)} y={fy(341)} className="d2-model" textLength={fx(1522) - fx(1308)} lengthAdjust="spacingAndGlyphs">Rio3224-D2</text>

        {FRONT_JACKS.filter((j) => j.kind !== 'aes' && jacks[j.ids[0]]?.plugged)
          .reverse()
          .map((j) => (
            <Plug key={j.ids[0]} x={j.x} y={j.y} r={j.r} />
          ))}

        {FRONT_JACKS.map((j) => {
          const sel = j.ids.includes(selected ?? '')
          return (
            <g key={j.ids[0]}>
              {sel && <circle cx={j.x} cy={j.y} r={j.r + 9} className="rio-selected" />}
              <circle
                cx={j.x}
                cy={j.y}
                r={j.r}
                className={`rio-hit${j.kind === 'aes' ? ' is-disabled' : ''}`}
                data-jack={j.ids[0]}
                data-jacks={j.ids.join(' ')}
                data-selected={sel ? 'true' : 'false'}
                aria-label={jackName(j.ids[0])}
                onMouseEnter={() => setHover(j)}
                onMouseLeave={() => setHover((h) => (h === j ? null : h))}
                onClick={() => j.kind !== 'aes' && onJack?.(j.ids[0])}
              />
            </g>
          )
        })}
        {hover && <HoverName j={hover} />}
      </svg>
    </Ids.Provider>
  )
}

function HoverName({ j }: { j: JackPlace }) {
  const text = jackName(j.ids[0])
  const w = 26 + text.length * 14
  const y = j.y - j.r - 74
  return (
    <g className="rio-hover" pointerEvents="none">
      <rect x={j.x - w / 2} y={y} width={w} height={40} rx={6} />
      <text x={j.x} y={y + 28}>{text}</text>
    </g>
  )
}

/** Face plate, rack ears (separate black brackets), small hex screws, YAMAHA. */
function Chassis() {
  const holes = [175, 218, 425, 632, 675]
  return (
    <g>
      <rect {...rect(103, 50, 1567, 800)} className="d2-face" />
      <path d={`M${fx(108)} ${fy(52)}V${fy(798)}M${fx(1562)} ${fy(52)}V${fy(798)}`} className="d2-face-edge" />
      {(['l', 'r'] as const).map((s) => (
        <g key={s} className="d2-ear">
          <rect {...(s === 'l' ? rect(15, 50, 103, 800) : rect(1567, 50, 1655, 800))} rx={fs(4)} className="d2-ear-plate" />
          {holes.map((y) => (
            <rect key={y} x={fx(s === 'l' ? 45 : 1625) - fs(19)} y={fy(y) - fs(12)} width={fs(38)} height={fs(24)} rx={fs(12)} className="rio-ear-hole" />
          ))}
        </g>
      ))}
      {[
        [800, 88], [153, 263], [800, 355], [153, 422], [800, 515], [153, 581], [800, 672], [153, 740],
        [845, 282], [1541, 88], [1541, 250], [1541, 440], [1520, 672],
      ].map(([x, y]) => (
        <HexScrew key={`${x}-${y}`} x={fx(x)} y={fy(y)} />
      ))}
      <g className="rio-yamaha">
        <circle cx={fx(143)} cy={fy(80)} r={fs(10)} />
        <path d={tuningForks(fx(143), fy(80), fs(10))} />
        <text x={fx(158)} y={fy(90)} className="d2-yamaha">YAMAHA</text>
      </g>
    </g>
  )
}

function HexScrew({ x, y }: { x: number; y: number }) {
  const r = fs(6)
  const pts = Array.from({ length: 6 }, (_, k) => `${x + r * Math.cos((k * Math.PI) / 3)},${y + r * Math.sin((k * Math.PI) / 3)}`).join(' ')
  return (
    <g className="d2-hexscrew">
      <circle cx={x} cy={y} r={r * 1.3} />
      <polygon points={pts} />
    </g>
  )
}

function tuningForks(cx: number, cy: number, r: number): string {
  let d = ''
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 - Math.PI / 2
    const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux
    const t = r * 0.78, s = r * 0.18, m = t * 0.45
    d += `M${cx} ${cy}L${cx + ux * m} ${cy + uy * m}`
    d += `M${cx + ux * m + px * s} ${cy + uy * m + py * s}L${cx + ux * m - px * s} ${cy + uy * m - py * s}`
    d += `M${cx + ux * m + px * s} ${cy + uy * m + py * s}L${cx + ux * t + px * s} ${cy + uy * t + py * s}`
    d += `M${cx + ux * m - px * s} ${cy + uy * m - py * s}L${cx + ux * t - px * s} ${cy + uy * t - py * s}`
  }
  return d
}

interface InputProps {
  levels: Record<string, number>
  dev: Rio3224D2State
  flash: number
  blink: boolean
  sig: (id: string) => boolean
  peak: (id: string) => boolean
}

function InputSection({ dev, flash, blink, sig, peak }: InputProps) {
  return (
    <g>
      <path d={`M${fx(137)} ${fy(100)}H${fx(280)}V${fy(75)}H${fx(812)}V${fy(765)}H${fx(137)}Z`} className="d2-input-area" />
      <path d={`M${fx(148)} ${fy(770)}H${fx(812)}`} className="d2-frame-line" />
      <rect {...rect(427, 86, 532, 100)} className="d2-tab-outline" />
      <text x={fx(479.5)} y={fy(97)} className="rio-label d2-tab-text">INPUT</text>
      {INPUT_CELLS.map(({ n, cx, dy }) => {
        const id = `IN${n}`
        const i = n - 1
        const fl = flash === i
        // +48V LED: on with phantom; flashes when the [+48V MASTER] switch is OFF (OM p.9)
        const ph = dev.power && dev.ha[i].phantom && (dev.master48v || blink)
        return (
          <g key={n}>
            {n <= 8 && <rect {...rect(cx - 30, 106, cx + 30, 112)} rx={fs(3)} className="rio-slot" />}
            <path d={`M${fx(cx - 37)} ${fy(139 + dy)}V${fy(122 + dy)}H${fx(cx + 37)}V${fy(186 + dy)}`} className="d2-frame-line" />
            <path d={`M${fx(cx - 37)} ${fy(139 + dy)}H${fx(cx + 37)}`} className="d2-frame-line" />
            <text x={fx(cx)} y={fy(135 + dy)} className="rio-label d2-num">{n}</text>
            <rect {...rect(cx - 36, 144 + dy, cx - 13, 154 + dy)} className="rio-white-box" />
            <text x={fx(cx - 24.5)} y={fy(152.5 + dy)} className="rio-label d2-xs rio-dark">+48V</text>
            <text x={fx(cx + 1)} y={fy(152.5 + dy)} className="rio-label d2-xs">SIG</text>
            <text x={fx(cx + 20)} y={fy(152.5 + dy)} className="rio-label d2-xs">PEAK</text>
            <Led id={`${id}-48V`} x={fx(cx - 22)} y={fy(160 + dy)} color="red" on={ph || fl} />
            <Led id={`${id}-SIG`} x={fx(cx + 1)} y={fy(160 + dy)} color="green" on={sig(id) || fl} />
            <Led id={`${id}-PEAK`} x={fx(cx + 19)} y={fy(160 + dy)} color="red" on={peak(id) || fl} />
            <rect {...rect(cx - 26, 170 + dy, cx + 26, 174 + dy)} rx={2} className="rio-slot" />
            <Screw x={fx(cx - 39)} y={fy(197 + dy)} />
            <Screw x={fx(cx + 34)} y={fy(264 + dy)} />
            <XlrFemale x={fx(cx)} y={fy(230 + dy)} r={XLR_R} />
          </g>
        )
      })}
    </g>
  )
}

function OutputSection({ sig, flash }: { sig: (id: string) => boolean; flash: number }) {
  const url = useUrl()
  const lit = (id: string, port: number) => sig(id) || flash === port
  return (
    <g>
      {/* AES/EBU OUT */}
      <rect {...rect(823, 258, 1190, 425)} rx={fs(4)} className="d2-aes-area" />
      <rect {...rect(830, 266, 1183, 418)} rx={fs(3)} className="d2-frame-line" />
      <rect {...rect(952, 262, 1062, 275)} rx={2} className="d2-tab-light" />
      <text x={fx(1007)} y={fy(272.5)} className="rio-label d2-xs rio-dark">AES/EBU OUT</text>
      {AES_CELLS.map(({ n, cx, print }) => {
        const a = `OUT${16 + 2 * n - 1}`, b = `OUT${16 + 2 * n}`
        const pa = INPUTS + 16 + 2 * (n - 1)
        return (
          <g key={n}>
            <rect {...rect(cx - 41, 280, cx + 41, 345)} fill={url('ribs')} />
            <rect {...rect(cx - 41, 280, cx + 38, 297)} rx={2} className="d2-tab-light" />
            <text x={fx(cx - 2)} y={fy(294)} className="rio-label d2-num rio-dark">{print}</text>
            <text x={fx(cx - 16)} y={fy(310)} className="rio-label d2-xs">SIG</text>
            <text x={fx(cx + 16)} y={fy(310)} className="rio-label d2-xs">SIG</text>
            <Led id={`${a}-SIG`} x={fx(cx - 16)} y={fy(320)} color="green" on={lit(a, pa)} />
            <Led id={`${b}-SIG`} x={fx(cx + 16)} y={fy(320)} color="green" on={lit(b, pa + 1)} />
            <rect {...rect(cx - 27, 338, cx + 27, 343)} rx={2} className="rio-slot" />
            <Screw x={fx(cx - 39)} y={fy(352)} />
            <Screw x={fx(cx + 34)} y={fy(418)} />
            <XlrMale x={fx(cx)} y={fy(385)} r={XLR_R} />
          </g>
        )
      })}

      {/* OUTPUT +4dBu */}
      <path d={`M${fx(820)} ${fy(432)}H${fx(1272)}V${fy(408)}H${fx(1532)}V${fy(775)}H${fx(820)}Z`} className="d2-output-area" />
      <rect {...rect(828, 438, 1524, 767)} rx={fs(3)} className="d2-frame-line" />
      <rect {...rect(1300, 419, 1405, 432)} rx={2} className="d2-tab-light" />
      <text x={fx(1352.5)} y={fy(429.5)} className="rio-label d2-xs rio-dark">OUTPUT +4dBu</text>
      {OUTPUT_CELLS.map(({ n, cx, dy }) => {
        const id = `OUT${n}`
        return (
          <g key={n}>
            <rect {...rect(cx - 41, 441 + dy, cx + 41, 515 + dy)} className="d2-out-cell" />
            <rect {...rect(cx - 41, 441 + dy, cx + 38, 456 + dy)} rx={2} className="d2-tab-light" />
            <path d={`M${fx(cx + 38)} ${fy(452 + dy)}V${fy(500 + dy)}`} className="d2-frame-line" />
            <text x={fx(cx - 2)} y={fy(453 + dy)} className="rio-label d2-num rio-dark">{n}</text>
            <text x={fx(cx)} y={fy(468 + dy)} className="rio-label d2-xs">SIG</text>
            <Led id={`${id}-SIG`} x={fx(cx)} y={fy(479 + dy)} color="green" on={lit(id, INPUTS + n - 1)} />
            <rect {...rect(cx - 27, 497 + dy, cx + 27, 502 + dy)} rx={2} className="rio-slot" />
            <Screw x={fx(cx - 39)} y={fy(515 + dy)} />
            <Screw x={fx(cx + 34)} y={fy(581 + dy)} />
            <XlrMale x={fx(cx)} y={fy(548 + dy)} r={XLR_R} />
          </g>
        )
      })}
    </g>
  )
}

function PanelButton({ id, x, y, onDown, onUp }: { id: string; x: number; y: number; onDown: () => void; onUp: () => void }) {
  const [down, setDown] = useState(false)
  const s = fs(14)
  return (
    <g
      className={`d2-button${down ? ' is-down' : ''}`}
      data-control={id}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        setDown(true)
        onDown()
      }}
      onPointerUp={() => {
        if (!down) return
        setDown(false)
        onUp()
      }}
      onPointerCancel={() => {
        setDown(false)
        onUp()
      }}
    >
      <rect x={fx(x) - s * 1.2} y={fy(y) - s * 1.2} width={s * 2.4} height={s * 2.4} rx={4} className="d2-button-bezel" />
      <rect x={fx(x) - s} y={fy(y) - s} width={s * 2} height={s * 2} rx={4} className="d2-button-key" />
    </g>
  )
}

/** Encoder with switch: drag up/down or use the wheel to turn, click to press. */
function Encoder({ onDown, onUp, onTurn }: { onDown: () => void; onUp: () => void; onTurn: (d: number) => void }) {
  const drag = useRef<{ y: number; acc: number; moved: boolean } | null>(null)
  const [angle, setAngle] = useState(0)
  const cx = fx(1312), cy = fy(212), r = fs(33)
  const turn = (d: number) => {
    setAngle((a) => a + d * 15)
    onTurn(d)
  }
  return (
    <g
      className="d2-encoder"
      data-control="encoder"
      data-wheel=""
      onWheel={(e: WheelEvent) => wheelSteps(e, (n) => turn(n))}
      onPointerDown={(e: RPointerEvent) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        drag.current = { y: e.clientY, acc: 0, moved: false }
        onDown()
      }}
      onPointerMove={(e: RPointerEvent) => {
        const d = drag.current
        if (!d) return
        const dy = d.y - e.clientY
        d.y = e.clientY
        d.acc += dy
        while (Math.abs(d.acc) >= 10) {
          const step = Math.sign(d.acc)
          d.acc -= step * 10
          d.moved = true
          turn(step)
        }
      }}
      onPointerUp={() => {
        drag.current = null
        onUp()
      }}
    >
      {/* push mark above the knob */}
      <path d={`M${fx(1278)} ${fy(178)}V${fy(186)}M${fx(1274)} ${fy(183)}L${fx(1278)} ${fy(187)}L${fx(1282)} ${fy(183)}M${fx(1273)} ${fy(190)}H${fx(1283)}`} className="rio-line" />
      <circle cx={cx} cy={cy + 3} r={r} className="d2-knob-shadow" />
      <circle cx={cx} cy={cy} r={r} className="d2-knob" />
      <circle cx={cx} cy={cy} r={r * 0.86} className="d2-knob-top" />
      <g transform={`rotate(${angle} ${cx} ${cy})`}>
        {Array.from({ length: 24 }, (_, k) => {
          const a = (k / 24) * 2 * Math.PI
          return <path key={k} d={`M${cx + Math.cos(a) * r * 0.9} ${cy + Math.sin(a) * r * 0.9}L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r}`} className="d2-knob-knurl" />
        })}
      </g>
    </g>
  )
}

/** Power indicators of the two internal supplies, A and B (OM p.7, p.9). */
function PowerIndicators({ on }: { on: boolean }) {
  // TODO(verify): each indicator is drawn lit while the unit is on (both AC inlets assumed connected).
  return (
    <g>
      <rect {...rect(1380, 193, 1440, 243)} className="d2-ab-box" />
      <text x={fx(1392)} y={fy(210)} className="rio-label d2-sm">A</text>
      <text x={fx(1392)} y={fy(237)} className="rio-label d2-sm">B</text>
      <rect {...rect(1402, 205, 1416, 208)} className={on ? 'd2-bar-on' : 'd2-bar'} data-led="POWER-A" data-on={on ? 'true' : 'false'} />
      <rect {...rect(1402, 232, 1416, 235)} className={on ? 'd2-bar-on' : 'd2-bar'} data-led="POWER-B" data-on={on ? 'true' : 'false'} />
      <path d={`M${fx(1420)} ${fy(206)}H${fx(1428)}V${fy(233)}H${fx(1420)}M${fx(1428)} ${fy(219)}H${fx(1436)}`} className="rio-line" />
    </g>
  )
}

function PowerSwitch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <g className="d2-power" data-control="power" onClick={onClick}>
      <rect {...rect(1452, 100, 1522, 213)} rx={fs(4)} className="d2-power-bezel" />
      <rect {...rect(1462, 108, 1512, 205)} rx={fs(3)} className="d2-power-well" />
      {/* rocker: the pressed half sits lower */}
      <path
        d={on
          ? `M${fx(1466)} ${fy(112)}H${fx(1508)}V${fy(150)}L${fx(1505)} ${fy(200)}H${fx(1469)}L${fx(1466)} ${fy(150)}Z`
          : `M${fx(1469)} ${fy(112)}H${fx(1505)}L${fx(1508)} ${fy(162)}V${fy(200)}H${fx(1466)}V${fy(162)}Z`}
        className="d2-rocker"
      />
      <path d={on ? `M${fx(1466)} ${fy(150)}H${fx(1508)}` : `M${fx(1466)} ${fy(162)}H${fx(1508)}`} className="d2-rocker-edge" />
      <text x={fx(1541)} y={fy(133)} className="rio-label d2-sm">I</text>
      <PowerSymbol x={fx(1541)} y={fy(190)} r={fs(6)} />
    </g>
  )
}

function PowerSymbol({ x, y, r }: { x: number; y: number; r: number }) {
  const a = Math.PI / 4
  return (
    <path
      d={`M${x - Math.sin(a) * r} ${y - Math.cos(a) * r}A${r} ${r} 0 1 0 ${x + Math.sin(a) * r} ${y - Math.cos(a) * r}M${x} ${y - r * 1.25}V${y - r * 0.1}`}
      className="rio-power-symbol"
    />
  )
}

function Master48({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <g className="d2-master" data-control="master48v" onClick={onClick}>
      <text x={fx(1487)} y={fy(234)} className="rio-label d2-xs">+48V MASTER</text>
      <text x={fx(1462)} y={fy(252)} className="rio-label d2-xs">OFF</text>
      <text x={fx(1512)} y={fy(252)} className="rio-label d2-xs">ON</text>
      <rect {...rect(1474, 240, 1501, 257)} rx={2} className="rio-slide" />
      {/* the slide uncovers a red mark on the side it leaves (photo); TODO(verify) */}
      <rect {...(on ? rect(1476, 242, 1486, 255) : rect(1489, 242, 1499, 255))} className="d2-slide-red" />
      <rect {...(on ? rect(1488, 242, 1499, 255) : rect(1476, 242, 1487, 255))} rx={1} className="rio-slide-knob" />
    </g>
  )
}

export function DanteMark({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g className="rio-dante">
      <path
        d={`M${x} ${y}A${size * 0.62} ${size * 0.62} 0 0 1 ${x + size * 0.62} ${y - size * 0.62}M${x + size * 0.22} ${y}A${size * 0.4} ${size * 0.4} 0 0 1 ${x + size * 0.62} ${y - size * 0.4}M${x + size * 0.42} ${y}V${y - size * 0.2}H${x + size * 0.62}`}
        className="rio-dante-arc"
      />
      <text x={x + size * 0.7} y={y} style={{ fontSize: size * 1.05 }}>Dante</text>
      <text x={x + size * 3.55} y={y - size * 0.55} style={{ fontSize: size * 0.32 }}>™</text>
    </g>
  )
}

/**
 * Wheel to steps: a mouse notch is one step; a touchpad's many small two-finger events add up
 * (one step per 50 px) instead of each being a step.
 */
let wheelAcc = 0
function wheelSteps(e: WheelEvent, step: (n: number) => void): void {
  const px = -(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY)
  wheelAcc += Math.abs(px) >= 50 ? Math.sign(px) * 50 : px
  const n = Math.trunc(wheelAcc / 50)
  if (n !== 0) {
    wheelAcc -= n * 50
    step(n)
  }
}
