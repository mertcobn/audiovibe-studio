// Rio3224-D3 front panel at its natural size (CANVAS). Coordinates are drawing pixels of the Reference
// Manual front view (p.9), mapped with fx / fy / fs (layout.ts); colours from Yamaha's product photos.

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type WheelEvent } from 'react'
import { AES_CELLS, CANVAS, COLOR_BAR, FRONT_JACKS, INPUT_CELLS, LCD, OUTPUT_CELLS, PEAK_DBFS, SIG_DBFS, XLR_R, fs, fx, fy, jackName, type JackPlace } from '../layout'
import { Keys } from '../model/keys'
import { apply, brightnessNow, createPanelState, holdPeaks, lcdOn, OUT_BASE, type Action, type Key, type PanelState } from '../model/panel'
import { createRio3224D3State, INPUTS, type Rio3224D3State } from '../model/state'
import type { Rio3224D3ViewProps } from '../device'
import { Lcd, LCD_H, LCD_W } from './Lcd'
import { Defs, Ids, Led, Plug, Screw, XlrFemale, XlrMale, useUrl } from './parts'

const rect = (x1: number, y1: number, x2: number, y2: number) => ({ x: fx(x1), y: fy(y1), width: fx(x2) - fx(x1), height: fy(y2) - fy(y1) })
/** Meter port (0…31 inputs, 32…55 outputs incl. AES) → key of the `levels` prop. */
const portLevelKey = (p: number) => (p < INPUTS ? `IN${p + 1}` : `OUT${p - OUT_BASE + 1}`)

/** Keyboard: P PHONES/METER, F FUNCTION, M / Home MENU/HOME, Backspace / Esc Back, Enter / Space encoder switch. */
const KEYMAP: Record<string, Key> = {
  p: 'pm', P: 'pm', f: 'fn', F: 'fn', m: 'mh', M: 'mh', Home: 'mh', Backspace: 'bk', Escape: 'bk', Enter: 'enc', ' ': 'enc',
}

export function FrontPanel(props: Rio3224D3ViewProps) {
  const { label, jacks, selected = null, onJack, levels = {} } = props
  const prefix = 'riod3' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [hover, setHover] = useState<JackPlace | null>(null)

  // device state: controlled (props.state) or kept here
  const [inner, setInner] = useState<Rio3224D3State>(() => props.state ?? createRio3224D3State())
  const dev = props.state ?? inner
  const [ui, setUi] = useState<PanelState>(() => createPanelState(Date.now()))
  const [now, setNow] = useState(() => Date.now())
  const [latched, setLatched] = useState<Partial<Record<Key, boolean>>>({})
  const ref = useRef({ dev, ui, levels, props })
  ref.current = { dev, ui, levels, props }
  const keys = useRef(new Keys())

  const commit = useCallback((s: { dev: Rio3224D3State; ui: PanelState }) => {
    if (s.ui !== ref.current.ui) setUi(s.ui)
    if (s.dev !== ref.current.dev) {
      if (!ref.current.props.state) setInner(s.dev)
      ref.current.props.onStateChange?.(s.dev)
    }
    ref.current = { ...ref.current, dev: s.dev, ui: s.ui }
  }, [])

  const dispatch = useCallback(
    (actions: Action[]) => {
      if (!actions.length) return
      const t = Date.now()
      let s = { dev: ref.current.dev, ui: ref.current.ui }
      for (const a of actions) s = apply(s, a, t)
      commit(s)
      setNow(t)
    },
    [commit],
  )

  // the console finished sending the HA settings: ends the start-up mute (RM p.29)
  const synced = props.synced ?? true
  useEffect(() => {
    if (synced && ui.muted && Date.now() >= ui.bootUntil) dispatch([{ type: 'synced' }])
  }, [synced, ui.muted, ui.bootUntil, now, dispatch])

  // clock: blinking, messages, dimmer, held keys, peak hold
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      dispatch(keys.current.tick(t))
      const { ui: u, levels: lv, dev: d } = ref.current
      let next = u
      if (u.popup?.kind === 'msg' && u.popup.until <= t) next = { ...next, popup: null }
      if (u.identify && u.identify.until <= t) next = { ...next, identify: null }
      if (d.power) next = holdPeaks(next, (p) => lv[portLevelKey(p)])
      if (next !== u) commit({ dev: d, ui: next })
    }, 100)
    return () => clearInterval(id)
  }, [dispatch, commit])

  const press = (k: Key) => dispatch(keys.current.press(k, Date.now()))
  const release = (k: Key) => dispatch(keys.current.release(k, Date.now()))
  const turn = (d: number) => dispatch(keys.current.turn(d))

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    const k = KEYMAP[e.key]
    if (k) {
      e.preventDefault()
      if (!e.repeat) press(k)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault()
      turn(e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1)
    }
  }
  const onKeyUp = (e: KeyboardEvent<SVGSVGElement>) => {
    const k = KEYMAP[e.key]
    if (k) {
      e.preventDefault()
      release(k)
    }
  }

  // a mouse has one pointer: Shift + click keeps a key held until it is clicked again
  const keyProps = (k: Key) => ({
    down: !!latched[k],
    onDown: (shift: boolean) => {
      if (latched[k]) {
        setLatched((l) => ({ ...l, [k]: false }))
        release(k)
        return 'latched-release' as const
      }
      press(k)
      if (shift) {
        setLatched((l) => ({ ...l, [k]: true }))
        return 'latch' as const
      }
      return 'press' as const
    },
    onUp: () => release(k),
  })

  const setPhones = (v: number) => {
    const d = ref.current.dev
    const level = Math.max(0, Math.min(10, Math.round(v * 2) / 2))
    if (level !== d.phonesLevel) commit({ dev: { ...d, phonesLevel: level }, ui: ref.current.ui })
  }

  const on = dev.power
  const blink = Math.floor(now / 400) % 2 === 0
  const ident = on && ui.identify && ui.identify.until > now ? ui.identify.port : -1
  const sig = (id: string) => on && levels[id] !== undefined && levels[id] >= SIG_DBFS
  const peak = (id: string) => on && levels[id] !== undefined && levels[id] >= PEAK_DBFS
  const showLcd = lcdOn(dev, ui, now)
  const bright = brightnessNow(dev, ui, now)

  return (
    <Ids.Provider value={prefix}>
      <svg
        className="rio-root riod3-root riod3-front"
        width={CANVAS.width}
        height={CANVAS.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        role="img"
        aria-label={`${label} · Rio3224-D3`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
      >
        <Defs prefix={prefix} />
        <LcdDefs prefix={prefix} />
        <Chassis />
        <InputSection dev={dev} ident={ident} blink={blink} sig={sig} peak={peak} />
        <OutputSection sig={sig} ident={ident} />

        {/* black control panel */}
        <rect {...rect(983, 60, 1663, 225)} rx={fs(6)} className="d3-ctrl" />
        {[1047, 1105, 1543, 1603].map((x) =>
          [185, 200].map((y) => <rect key={`${x}-${y}`} {...rect(x, y, x + 47, y + 7)} rx={fs(3.5)} className="d3-vent" />),
        )}
        <PhonesJack />
        <PhonesKnob level={dev.phonesLevel} onChange={setPhones} />

        <text x={fx(1307.5)} y={fy(89)} className="rio-label d3-key-label">PHONES/METER</text>
        <text x={fx(1307.5)} y={fy(159)} className="rio-label d3-key-label">FUNCTION</text>
        <text x={fx(1483.5)} y={fy(89)} className="rio-label d3-key-label">MENU/HOME</text>
        <BackIcon x={fx(1483.5)} y={fy(154)} />
        <PanelKey id="phones-meter" x={1307.5} y={117.5} {...keyProps('pm')} />
        <PanelKey id="function" x={1307.5} y={187} {...keyProps('fn')} />
        <PanelKey id="menu-home" x={1483.5} y={117.5} {...keyProps('mh')} />
        <PanelKey id="back" x={1483.5} y={187} {...keyProps('bk')} />

        {/* LCD */}
        <rect {...rect(LCD.x1 - 4, LCD.y1 - 4, LCD.x2 + 4, LCD.y2 + 4)} rx={fs(3)} className="d3-lcd-bezel" />
        <rect {...rect(LCD.x1, LCD.y1, LCD.x2, LCD.y2)} className="d3-lcd-off" />
        <svg
          x={fx(LCD.x1)}
          y={fy(LCD.y1)}
          width={fx(LCD.x2) - fx(LCD.x1)}
          height={fy(LCD.y2) - fy(LCD.y1)}
          viewBox={`-3 -3 ${LCD_W + 6} ${LCD_H + 6}`}
          preserveAspectRatio="none"
          className="d3-screen"
          data-display=""
          style={{
            opacity: showLcd ? 0.3 + (0.7 * bright) / 20 : 0,
            ['--d3-ink-opacity' as string]: String(0.35 + (0.65 * dev.setup.contrast) / 20),
          }}
        >
          <rect x={-3} y={-3} width={LCD_W + 6} height={LCD_H + 6} className="d3-lcd-bg" />
          {showLcd && <Lcd dev={dev} ui={ui} now={now} level={(p) => (on ? levels[portLevelKey(p)] : undefined)} />}
        </svg>
        <ColorBar dev={dev} on={showLcd} bright={bright} blink={blink} />

        {/* encoder with switch */}
        <path d={`M${fx(1522)} ${fy(139)}H${fx(1543)}`} className="rio-line" />
        <PushMark x={fx(1558)} y={fy(107)} />
        <Encoder onDown={() => press('enc')} onUp={() => release('enc')} onTurn={turn} />

        <DanteMark x={fx(1397)} y={fy(255)} size={fs(20)} />
        <StatusLeds on={on} />
        <Active48 on={dev.active48v} onClick={() => dispatch([{ type: 'active48v' }])} />
        <PowerSwitch
          on={on}
          onClick={() => {
            const k = keys.current
            dispatch([{ type: 'power', held: { fn: k.isDown('fn'), mh: k.isDown('mh'), bk: k.isDown('bk') } }])
          }}
        />
        <PowerIndicators on={on} />

        <text x={fx(1480)} y={fy(344)} className="rio-label d3-iorack">I/O RACK</text>
        <text x={fx(1517)} y={fy(344)} className="d3-model" textLength={fx(1770) - fx(1517)} lengthAdjust="spacingAndGlyphs">
          Rio3224-D3
        </text>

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

function LcdDefs({ prefix }: { prefix: string }) {
  return (
    <defs>
      {/* the dotted fill of the LCD level meters */}
      {(['lcddots', 'lcddots-lit'] as const).map((n) => (
        <pattern key={n} id={`${prefix}-${n}`} width={2} height={2} patternUnits="userSpaceOnUse">
          <rect width={1} height={1} className={n === 'lcddots' ? 'd3-lcd-inkfill' : 'd3-lcd-litfill'} />
          <rect x={1} y={1} width={1} height={1} className={n === 'lcddots' ? 'd3-lcd-inkfill' : 'd3-lcd-litfill'} />
        </pattern>
      ))}
    </defs>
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

/** Face plate, rack ears, round screws, YAMAHA. */
function Chassis() {
  const holes = [160.5, 211.5, 452.5, 693.5, 744.5]
  return (
    <g>
      <rect {...rect(108, 12, 1823, 893)} className="d3-face" />
      {(['l', 'r'] as const).map((s) => (
        <g key={s}>
          <rect {...(s === 'l' ? rect(6, 12, 108, 893) : rect(1823, 12, 1925, 893))} className="d3-ear" />
          <path d={s === 'l' ? `M${fx(89)} ${fy(12)}V${fy(893)}` : `M${fx(1841)} ${fy(12)}V${fy(893)}`} className="d3-ear-bend" />
          {holes.map((y) => (
            <rect key={y} x={fx(s === 'l' ? 40 : 1890) - fs(21.5)} y={fy(y) - fs(14.5)} width={fs(43)} height={fs(29)} rx={fs(14.5)} className="rio-ear-hole" />
          ))}
        </g>
      ))}
      {[
        [168, 255], [168, 443], [168, 631], [168, 819],
        [926, 63], [926, 181], [926, 369], [926, 557], [926, 745],
        [985, 640], [985, 828], [1766, 555], [1766, 743],
        [1783, 64], [1784, 259], [1752, 369], [987, 261],
      ].map(([x, y]) => (
        <RoundScrew key={`${x}-${y}`} x={fx(x)} y={fy(y)} />
      ))}
      <g className="rio-yamaha d3-yamaha">
        <circle cx={fx(158)} cy={fy(40)} r={fs(12)} />
        <path d={tuningForks(fx(158), fy(40), fs(12))} />
        <text x={fx(172)} y={fy(52)} textLength={fx(290) - fx(172)} lengthAdjust="spacingAndGlyphs">YAMAHA</text>
      </g>
    </g>
  )
}

/** The face's round hex-socket screws. */
function RoundScrew({ x, y }: { x: number; y: number }) {
  const r = fs(5.5)
  const pts = Array.from({ length: 6 }, (_, k) => `${x + r * Math.cos((k * Math.PI) / 3)},${y + r * Math.sin((k * Math.PI) / 3)}`).join(' ')
  return (
    <g className="d3-hexscrew">
      <circle cx={x} cy={y} r={fs(10.5)} />
      <polygon points={pts} />
    </g>
  )
}

export function tuningForks(cx: number, cy: number, r: number): string {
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
  dev: Rio3224D3State
  ident: number
  blink: boolean
  sig: (id: string) => boolean
  peak: (id: string) => boolean
}

function InputSection({ dev, ident, blink, sig, peak }: InputProps) {
  return (
    <g>
      <path d={`M${fx(150)} ${fy(61)}H${fx(310)}V${fy(35)}H${fx(937)}V${fy(848)}H${fx(150)}Z`} className="d3-input-area" />
      <rect {...rect(490, 46, 612, 64)} className="d3-tab-outline" />
      <text x={fx(551)} y={fy(60)} className="rio-label d3-tab-text">INPUT</text>
      {INPUT_CELLS.map(({ n, cx, dy }) => {
        const id = `IN${n}`
        const i = n - 1
        const idf = ident === i
        // +48V: lit with phantom power ON; flashes while the [+48V ACTIVE] switch is OFF (RM p.10)
        const ph = dev.power && dev.ha[i].phantom && (dev.active48v || blink)
        return (
          <g key={n}>
            {n <= 8 && <rect {...rect(cx - 35, 72 + dy, cx + 36, 80 + dy)} rx={fs(3)} className="rio-slot" />}
            <rect {...rect(cx - 43, 89 + dy, cx + 43, 109 + dy)} className="d3-num-tab" />
            <path d={`M${fx(cx + 43)} ${fy(109 + dy)}V${fy(165 + dy)}`} className="d3-tab-line" />
            <text x={fx(cx)} y={fy(105 + dy)} className="rio-label d3-num">{n}</text>
            <rect {...rect(cx - 43, 114 + dy, cx + 39, 145 + dy)} className="d3-led-strip" />
            <rect {...rect(cx - 41, 115 + dy, cx - 11, 130 + dy)} className="rio-white-box" />
            <text x={fx(cx - 26)} y={fy(126.5 + dy)} className="rio-label d3-led-label rio-dark">+48V</text>
            <text x={fx(cx + 3)} y={fy(126 + dy)} className="rio-label d3-led-label">SIG</text>
            <text x={fx(cx + 22.5)} y={fy(126 + dy)} className="rio-label d3-led-label">PEAK</text>
            <Led id={`${id}-48V`} x={fx(cx - 19.5)} y={fy(136 + dy)} color="red" on={ph || idf} />
            <Led id={`${id}-SIG`} x={fx(cx + 2.5)} y={fy(136 + dy)} color="green" on={sig(id) || idf} />
            <Led id={`${id}-PEAK`} x={fx(cx + 21.5)} y={fy(136 + dy)} color="red" on={peak(id) || idf} />
            <rect {...rect(cx - 40, 153 + dy, cx + 40, 158 + dy)} rx={fs(2)} className="rio-slot" />
            <Screw x={fx(cx - 39)} y={fy(179 + dy)} r={fs(6.5)} />
            <Screw x={fx(cx + 41)} y={fy(261 + dy)} r={fs(6.5)} />
            <XlrFemale x={fx(cx)} y={fy(220.5 + dy)} r={XLR_R} />
          </g>
        )
      })}
    </g>
  )
}

function OutputSection({ sig, ident }: { sig: (id: string) => boolean; ident: number }) {
  const url = useUrl()
  const lit = (id: string, port: number) => sig(id) || ident === port
  return (
    <g>
      {/* AES/EBU OUT */}
      <rect {...rect(975, 250, 1390, 455)} rx={fs(5)} className="d3-aes-area" />
      <rect {...rect(997, 272, 1380, 452)} fill={url('ribs')} className="d3-aes-inner" />
      <rect {...rect(1136, 253, 1265, 270)} className="d3-tab-light" />
      <text x={fx(1200.5)} y={fy(266.5)} className="rio-label d3-xs rio-dark">AES/EBU OUT</text>
      {AES_CELLS.map(({ n, cx, print }) => {
        const a = `OUT${16 + 2 * n - 1}`, b = `OUT${16 + 2 * n}`
        const pa = OUT_BASE + 16 + 2 * (n - 1)
        return (
          <g key={n}>
            <rect {...rect(cx - 43, 277.5, cx + 45, 297.5)} className="d3-tab-light" />
            <text x={fx(cx + 1)} y={fy(294)} className="rio-label d3-num rio-dark">{print}</text>
            <text x={fx(cx - 20)} y={fy(312)} className="rio-label d3-xs">SIG</text>
            <text x={fx(cx + 20)} y={fy(312)} className="rio-label d3-xs">SIG</text>
            <Led id={`${a}-SIG`} x={fx(cx - 20)} y={fy(321.5)} color="green" on={lit(a, pa)} />
            <Led id={`${b}-SIG`} x={fx(cx + 20)} y={fy(321.5)} color="green" on={lit(b, pa + 1)} />
            <rect {...rect(cx - 35, 344, cx + 38, 352)} rx={fs(3)} className="rio-slot" />
            <Screw x={fx(cx - 37)} y={fy(365)} r={fs(6.5)} />
            <XlrMale x={fx(cx)} y={fy(407)} r={fs(43)} />
          </g>
        )
      })}

      {/* OUTPUT +4dBu: the dark area steps up on the right */}
      <path
        d={`M${fx(973)} ${fy(456)}H${fx(1395)}V${fy(414)}Q${fx(1395)} ${fy(402)} ${fx(1407)} ${fy(402)}H${fx(1775)}V${fy(860)}H${fx(973)}Z`}
        className="d3-output-area"
      />
      <path d={`M${fx(985)} ${fy(462)}H${fx(1467)}V${fy(425)}H${fx(1766)}V${fy(852)}H${fx(985)}Z`} className="d3-frame-line" />
      <rect {...rect(1491, 439, 1620, 455)} className="d3-tab-light" />
      <text x={fx(1555.5)} y={fy(451.5)} className="rio-label d3-xs rio-dark">OUTPUT +4dBu</text>
      {OUTPUT_CELLS.map(({ n, cx, dy }) => {
        const id = `OUT${n}`
        return (
          <g key={n}>
            <rect {...rect(cx - 43, 465 + dy, cx + 43, 485 + dy)} className="d3-tab-light" />
            <path d={`M${fx(cx + 43)} ${fy(485 + dy)}V${fy(532 + dy)}`} className="d3-tab-line" />
            <text x={fx(cx)} y={fy(481.5 + dy)} className="rio-label d3-num rio-dark">{n}</text>
            <text x={fx(cx)} y={fy(501 + dy)} className="rio-label d3-xs">SIG</text>
            <Led id={`${id}-SIG`} x={fx(cx)} y={fy(511 + dy)} color="green" on={lit(id, OUT_BASE + n - 1)} />
            <rect {...rect(cx - 37, 532 + dy, cx + 37, 539 + dy)} rx={fs(3)} className="rio-slot" />
            <Screw x={fx(cx - 38)} y={fy(555 + dy)} r={fs(6.5)} />
            <Screw x={fx(cx + 38)} y={fy(633 + dy)} r={fs(6.5)} />
            <XlrMale x={fx(cx)} y={fy(597 + dy)} r={fs(44)} />
          </g>
        )
      })}
    </g>
  )
}

function PhonesJack() {
  const x = fx(1043), y = fy(138)
  return (
    <g data-control="phones-jack">
      <text x={fx(1092)} y={fy(87)} className="rio-label d3-key-label">PHONES</text>
      {/* the jack's housing shows above its nut (photo) */}
      <rect {...rect(1031, 83, 1053, 112)} rx={fs(8)} className="d3-phones-nut" />
      <circle cx={fx(1042)} cy={fy(94)} r={fs(4)} className="d3-phones-hole" />
      <circle cx={x} cy={y} r={fs(22)} className="d3-phones-ring" />
      <circle cx={x} cy={y} r={fs(15)} className="d3-phones-hole" />
      <path d={`M${fx(1077)} ${fy(139)}H${fx(1097)}`} className="rio-line" />
    </g>
  )
}

/** PHONES level knob 0…10: drag up/down or use the wheel. */
function PhonesKnob({ level, onChange }: { level: number; onChange: (v: number) => void }) {
  const drag = useRef<{ y: number; v: number } | null>(null)
  const cx = fx(1158), cy = fy(138)
  const a = (v: number) => ((-150 + v * 30) * Math.PI) / 180 // 0 at lower left, 10 at lower right
  const tick = (v: number, r0: number, r1: number) =>
    `M${cx + Math.sin(a(v)) * fs(r0)} ${cy - Math.cos(a(v)) * fs(r0)}L${cx + Math.sin(a(v)) * fs(r1)} ${cy - Math.cos(a(v)) * fs(r1)}`
  return (
    <g
      className="d3-knob-group"
      data-control="phones-level"
      data-value={level}
      data-wheel=""
      onWheel={(e: WheelEvent) => wheelSteps(e, (n) => onChange(level + n * 0.5))}
      onPointerDown={(e: RPointerEvent) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        drag.current = { y: e.clientY, v: level }
      }}
      onPointerMove={(e: RPointerEvent) => {
        if (drag.current) onChange(drag.current.v + (drag.current.y - e.clientY) / 12)
      }}
      onPointerUp={() => (drag.current = null)}
    >
      {Array.from({ length: 11 }, (_, v) => (
        <path key={v} d={tick(v, 38, v === 0 || v === 5 || v === 10 ? 47 : 44)} className="rio-line" />
      ))}
      <text x={fx(1125)} y={fy(178)} className="rio-label d3-xs">0</text>
      <text x={fx(1194)} y={fy(178)} className="rio-label d3-xs">10</text>
      <path d={`M${fx(1205)} ${fy(139)}H${fx(1222)}L${fx(1243)} ${fy(124)}H${fx(1262)}`} className="rio-line" />
      <circle cx={cx} cy={cy + 3} r={fs(32)} className="d3-knob-shadow" />
      <circle cx={cx} cy={cy} r={fs(32)} className="d3-knob" />
      <circle cx={cx} cy={cy} r={fs(22)} className="d3-knob-top" />
      <path d={tick(level, 6, 30)} className="d3-knob-pointer" />
    </g>
  )
}

interface KeyProps {
  id: string
  x: number
  y: number
  down: boolean
  onDown: (shift: boolean) => 'press' | 'latch' | 'latched-release'
  onUp: () => void
}

/** Grey square key in a black bezel (photo). */
function PanelKey({ id, x, y, down: latched, onDown, onUp }: KeyProps) {
  const [down, setDown] = useState(false)
  const pressed = useRef(false)
  const w = fs(21.5), h = fs(15)
  return (
    <g
      className={`d3-key${down || latched ? ' is-down' : ''}`}
      data-control={id}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        const r = onDown(e.shiftKey)
        pressed.current = r === 'press'
        setDown(r === 'press')
      }}
      onPointerUp={() => {
        if (!pressed.current) return
        pressed.current = false
        setDown(false)
        onUp()
      }}
      onPointerCancel={() => {
        if (!pressed.current) return
        pressed.current = false
        setDown(false)
        onUp()
      }}
    >
      <rect x={fx(x) - fs(27.5)} y={fy(y) - fs(20.5)} width={fs(55)} height={fs(41)} rx={fs(3)} className="d3-key-bezel" />
      <rect x={fx(x) - w} y={fy(y) - h} width={w * 2} height={h * 2} rx={fs(2)} className="d3-key-cap" />
      <rect x={fx(x) - fs(8)} y={fy(y) - fs(4)} width={fs(16)} height={fs(8)} rx={fs(1)} className="d3-key-window" />
    </g>
  )
}

function BackIcon({ x, y }: { x: number; y: number }) {
  const s = fs(1)
  return (
    <g className="d3-back-icon">
      <path d={`M${x - 9 * s} ${y - 3 * s}H${x + 5 * s}A${4 * s} ${4 * s} 0 0 1 ${x + 5 * s} ${y + 5 * s}H${x - 3 * s}`} className="rio-line" />
      <path d={`M${x - 11 * s} ${y - 3 * s}L${x - 6 * s} ${y - 7 * s}V${y + 1 * s}Z`} className="d3-white-fill" />
    </g>
  )
}

function PushMark({ x, y }: { x: number; y: number }) {
  const s = fs(1)
  return (
    <g>
      <rect x={x - 3 * s} y={y - 9 * s} width={6 * s} height={7 * s} className="d3-white-fill" />
      <path d={`M${x - 6 * s} ${y - 2 * s}H${x + 6 * s}L${x} ${y + 3 * s}Z`} className="d3-white-fill" />
      <path d={`M${x - 7 * s} ${y + 6 * s}H${x + 7 * s}`} className="rio-line" />
    </g>
  )
}

/** Encoder with switch: drag up/down or use the wheel to turn, click to press. */
function Encoder({ onDown, onUp, onTurn }: { onDown: () => void; onUp: () => void; onTurn: (d: number) => void }) {
  const drag = useRef<{ y: number; acc: number } | null>(null)
  const [angle, setAngle] = useState(0)
  const cx = fx(1597), cy = fy(140), r = fs(39)
  const turn = (d: number) => {
    setAngle((a) => a + d * 15)
    onTurn(d)
  }
  return (
    <g
      className="d3-encoder"
      data-control="encoder"
      data-wheel=""
      onWheel={(e: WheelEvent) => wheelSteps(e, (n) => turn(n))}
      onPointerDown={(e: RPointerEvent) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        drag.current = { y: e.clientY, acc: 0 }
        onDown()
      }}
      onPointerMove={(e: RPointerEvent) => {
        const d = drag.current
        if (!d) return
        d.acc += d.y - e.clientY
        d.y = e.clientY
        while (Math.abs(d.acc) >= 10) {
          const step = Math.sign(d.acc)
          d.acc -= step * 10
          turn(step)
        }
      }}
      onPointerUp={() => {
        drag.current = null
        onUp()
      }}
    >
      <circle cx={cx} cy={cy + 3} r={r} className="d3-knob-shadow" />
      <circle cx={cx} cy={cy} r={r} className="d3-knob" />
      <circle cx={cx} cy={cy} r={r * 0.9} className="d3-encoder-top" />
      <g transform={`rotate(${angle} ${cx} ${cy})`}>
        <circle cx={cx} cy={cy - r * 0.78} r={r * 0.04} className="d3-encoder-dimple" />
      </g>
    </g>
  )
}

/**
 * Colour bar indicator under the LCD (RM p.10, p.25): the LED COLOR of normal status (OFF / GREEN /
 * BLUE), lit, blinking or off per LED ACTION, as bright as the display.
 */
function ColorBar({ dev, on, bright, blink }: { dev: Rio3224D3State; on: boolean; bright: number; blink: boolean }) {
  const color = ['off', 'green', 'blue'][dev.setup.ledColor]
  const action = dev.setup.ledAction
  const lit = on && color !== 'off' && (action === 2 || (action === 1 && blink))
  return (
    <g data-led="COLOR-BAR" data-on={lit ? 'true' : 'false'} data-color={color}>
      <rect {...rect(COLOR_BAR.x1 - 2, COLOR_BAR.y1 - 2, COLOR_BAR.x2 + 2, COLOR_BAR.y2 + 2)} rx={fs(6)} className="d3-colorbar-well" />
      <rect
        {...rect(COLOR_BAR.x1, COLOR_BAR.y1, COLOR_BAR.x2, COLOR_BAR.y2)}
        rx={fs(5)}
        className={lit ? `d3-colorbar is-${color}` : 'd3-colorbar'}
        style={lit ? { opacity: 0.35 + (0.65 * bright) / 20 } : undefined}
      />
    </g>
  )
}

/** [SYSTEM] and [SYNC] indicators: green lit, red / orange off while the unit works normally (RM p.10). */
function StatusLeds({ on }: { on: boolean }) {
  return (
    <g>
      <text x={fx(1497)} y={fy(247)} className="rio-label d3-xxs">SYSTEM</text>
      <path d={`M${fx(1483)} ${fy(255)}V${fy(250)}H${fx(1511)}V${fy(255)}`} className="d3-thin-line" />
      <Led id="SYSTEM-GREEN" x={fx(1483)} y={fy(263)} color="green" on={on} r={fs(4)} />
      <Led id="SYSTEM-RED" x={fx(1511)} y={fy(263)} color="red" on={false} r={fs(4)} />
      <text x={fx(1553)} y={fy(247)} className="rio-label d3-xxs">SYNC</text>
      <path d={`M${fx(1538)} ${fy(255)}V${fy(250)}H${fx(1567)}V${fy(255)}`} className="d3-thin-line" />
      {/* TODO(verify): standalone, the SYNC indicator is drawn lit (a word clock leader flashes it) */}
      <Led id="SYNC-GREEN" x={fx(1538)} y={fy(263)} color="green" on={on} r={fs(4)} />
      <Led id="SYNC-ORANGE" x={fx(1567)} y={fy(263)} color="orange" on={false} r={fs(4)} />
    </g>
  )
}

/** [+48V ACTIVE] slide switch (RM p.10). */
function Active48({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <g className="d3-active48" data-control="active48v" data-on={on ? 'true' : 'false'} onClick={onClick}>
      <rect {...rect(1581, 228, 1673, 280)} className="d3-hit" />
      <text x={fx(1627)} y={fy(247)} className="rio-label d3-xxs">+48V ACTIVE</text>
      <text x={fx(1600)} y={fy(270)} className="rio-label d3-xxs">OFF</text>
      <text x={fx(1657)} y={fy(270)} className="rio-label d3-xxs">ON</text>
      <rect {...rect(1613, 250, 1645, 277)} rx={fs(2)} className="rio-slide" />
      {/* the slide uncovers a red mark on the side it leaves (photo) */}
      <rect {...(on ? rect(1615, 252, 1628, 275) : rect(1630, 252, 1643, 275))} className="d3-slide-red" />
      <rect {...(on ? rect(1630, 252, 1643, 275) : rect(1615, 252, 1628, 275))} rx={fs(1)} className="rio-slide-knob" />
    </g>
  )
}

/** Power indicators A and B of the two internal power supplies (RM p.10). */
function PowerIndicators({ on }: { on: boolean }) {
  // TODO(verify): both drawn lit while the unit is on (both AC inlets assumed connected).
  return (
    <g>
      <path d={`M${fx(1720)} ${fy(240)}H${fx(1713)}V${fy(263)}H${fx(1720)}M${fx(1713)} ${fy(251.5)}H${fx(1706)}`} className="d3-thin-line" />
      <Led id="POWER-A" x={fx(1729)} y={fy(240)} color="green" on={on} r={fs(4)} />
      <Led id="POWER-B" x={fx(1729)} y={fy(263)} color="green" on={on} r={fs(4)} />
      <text x={fx(1743)} y={fy(244)} className="rio-label d3-xxs">A</text>
      <text x={fx(1743)} y={fy(267)} className="rio-label d3-xxs">B</text>
    </g>
  )
}

function PowerSwitch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <g className="d3-power" data-control="power" data-on={on ? 'true' : 'false'} onClick={onClick}>
      <rect {...rect(1687, 62, 1772, 199)} rx={fs(5)} className="d3-power-bezel" />
      <rect {...rect(1693, 70, 1767, 193)} rx={fs(4)} className="d3-power-well" />
      {/* rocker: the pressed half sits lower */}
      <path
        d={on
          ? `M${fx(1703)} ${fy(85)}H${fx(1755)}V${fy(130)}L${fx(1751)} ${fy(180)}H${fx(1707)}L${fx(1703)} ${fy(130)}Z`
          : `M${fx(1707)} ${fy(85)}H${fx(1751)}L${fx(1755)} ${fy(135)}V${fy(180)}H${fx(1703)}V${fy(135)}Z`}
        className="d3-rocker"
      />
      <path d={on ? `M${fx(1703)} ${fy(130)}H${fx(1755)}` : `M${fx(1703)} ${fy(135)}H${fx(1755)}`} className="d3-rocker-edge" />
      <path d={`M${fx(1793)} ${fy(84)}V${fy(102)}`} className="d3-power-mark" />
      <PowerSymbol x={fx(1793)} y={fy(170)} r={fs(6)} />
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

/** Dante logo: the burst mark and the word (drawn, no logo file). */
export function DanteMark({ x, y, size }: { x: number; y: number; size: number }) {
  const c = { x: x + size * 0.32, y: y - size * 0.36 }
  const rays = Array.from({ length: 8 }, (_, k) => {
    const a = (k * Math.PI) / 4 + Math.PI / 8
    const r0 = size * 0.1, r1 = size * (k % 2 ? 0.3 : 0.4)
    return `M${c.x + Math.cos(a) * r0} ${c.y + Math.sin(a) * r0}L${c.x + Math.cos(a) * r1} ${c.y + Math.sin(a) * r1}`
  }).join('')
  return (
    <g className="rio-dante">
      <path d={rays} className="rio-dante-arc" strokeLinecap="round" />
      <text x={x + size * 0.78} y={y} style={{ fontSize: size * 1.05 }}>Dante</text>
      <text x={x + size * 3.62} y={y - size * 0.55} style={{ fontSize: size * 0.32 }}>™</text>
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
