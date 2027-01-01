// Rio3224-D3 front panel at its natural size (CANVAS). Connectors, printing and lamps are the Rio family's
// (@audiovibe/device-kit/rio); the control panel is this unit's own. Places and colours: Yamaha's front photo.

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type WheelEvent } from 'react'
import { DANTE_NEW, RIO3224D3, YAMAHA } from '@audiovibe/device-kit/rio-logos'
import { KnobCap, L, Lamp, P, PowerMark, PushMark, RedSlide, RioDefs, RioFrontPlate, RioJacks, RioLamps, Rocker, Slot, Use, useUrl, wheelSteps } from '@audiovibe/device-kit/rio'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { CANVAS, COLOR_BAR, FRONT_JACKS, LCD, LCD_FRAME, PEAK_DBFS, PLACES, SIG_DBFS } from '../layout'
import { Keys } from '../model/keys'
import { apply, brightnessNow, createPanelState, holdPeaks, lcdOn, OUT_BASE, SYNC_MS, type Action, type Key, type PanelState } from '../model/panel'
import { createRio3224D3State, INPUTS, type Rio3224D3State } from '../model/state'
import type { Rio3224D3ViewProps } from '../device'
import { Lcd, LCD_H, LCD_W } from './Lcd'
import { LOOK } from './look'

/** Meter port (0…31 inputs, 32…55 outputs incl. AES) → key of the `levels` prop. */
const portLevelKey = (p: number) => (p < INPUTS ? `IN${p + 1}` : `OUT${p - OUT_BASE + 1}`)

/** Keyboard: P PHONES/METER, F FUNCTION, M / Home MENU/HOME, Backspace / Esc Back, Enter / Space encoder switch. */
const KEYMAP: Record<string, Key> = {
  p: 'pm', P: 'pm', f: 'fn', F: 'fn', m: 'mh', M: 'mh', Home: 'mh', Backspace: 'bk', Escape: 'bk', Enter: 'enc', ' ': 'enc',
}

export function FrontPanel(props: Rio3224D3ViewProps) {
  const { label, jacks, selected = null, onJack, levels = {} } = props
  const prefix = 'riod3' + useId().replace(/[^a-zA-Z0-9]/g, '')

  // device state: controlled (props.state) or kept here
  const [inner, setInner] = useState<Rio3224D3State>(() => props.state ?? createRio3224D3State())
  const dev = props.state ?? inner
  // a unit that is on in REFRESH with MUTE waits muted for the console (RM p.29), also when the page opens
  const [ui, setUi] = useState<PanelState>(() => ({ ...createPanelState(Date.now()), muted: dev.power && dev.setup.startUp === 0, syncUntil: Date.now() + SYNC_MS }))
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

  // REMOTE ONLY as the mixer has it; without one it stays as it was (RM p.34)
  const { remoteOnly } = props
  useEffect(() => {
    if (remoteOnly !== undefined && dev.power && remoteOnly !== ui.remoteOnly) dispatch([{ type: 'remoteOnly', on: remoteOnly }])
  }, [remoteOnly, dev.power, ui.remoteOnly, dispatch])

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
  const portOf = (id: string) => (id.startsWith('IN') ? Number(id.slice(2)) - 1 : OUT_BASE + Number(id.slice(3)) - 1)
  const lamp = (id: string, which: 'SIG' | 'PEAK' | '48V') => {
    if (ident === portOf(id)) return true
    // +48V: lit with phantom power ON; flashes while the [+48V ACTIVE] switch is OFF (RM p.10)
    if (which === '48V') return on && dev.ha[portOf(id)].phantom && (dev.active48v || blink)
    return on && levels[id] !== undefined && levels[id] >= (which === 'SIG' ? SIG_DBFS : PEAK_DBFS)
  }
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
        <RioDefs look={LOOK} />
        <RioFrontPlate at={PLACES} look={LOOK}>
          <ControlPrint />
        </RioFrontPlate>
        <RioLamps at={PLACES} on={lamp} />

        <PhonesKnob level={dev.phonesLevel} onChange={setPhones} />
        <PanelKey id="phones-meter" x={1594.8} y={101.8} {...keyProps('pm')} />
        <PanelKey id="function" x={1594.8} y={188.8} {...keyProps('fn')} />
        <PanelKey id="menu-home" x={1814.6} y={101.8} {...keyProps('mh')} />
        <PanelKey id="back" x={1814.6} y={188.8} {...keyProps('bk')} />

        {/* LCD: its backlight shows as a brighter frame around the dots */}
        <rect {...{ x: LCD_FRAME.x - 1.6, y: LCD_FRAME.y - 1.6, width: LCD_FRAME.w + 3.2, height: LCD_FRAME.h + 3.2 }} rx={5} fill="#101415" />
        <rect {...{ x: LCD_FRAME.x, y: LCD_FRAME.y, width: LCD_FRAME.w, height: LCD_FRAME.h }} rx={4} className="d3-lcd-off" />
        <g className="d3-screen" style={{ opacity: showLcd ? 0.55 + (0.45 * bright) / 20 : 0, ['--d3-ink-opacity' as string]: String(0.6 + (0.4 * dev.setup.contrast) / 20) }}>
          <rect {...{ x: LCD_FRAME.x, y: LCD_FRAME.y, width: LCD_FRAME.w, height: LCD_FRAME.h }} rx={4} className="d3-lcd-frame" />
          <svg {...{ x: LCD.x, y: LCD.y, width: LCD.w, height: LCD.h }} viewBox={`0 0 ${LCD_W} ${LCD_H}`} preserveAspectRatio="none" data-display="">
            {showLcd && <Lcd dev={dev} ui={ui} now={now} level={(p) => (on ? levels[portLevelKey(p)] : undefined)} />}
          </svg>
        </g>
        <ColorBar dev={dev} on={showLcd} bright={bright} blink={blink} />
        <Encoder onDown={() => press('enc')} onUp={() => release('enc')} onTurn={turn} />

        <StatusLeds on={on} syncing={on && ui.muted} />
        {/* [+48V ACTIVE] slide switch (RM p.10) */}
        <g className="rio-control" data-control="active48v" data-on={dev.active48v ? 'true' : 'false'} onClick={() => dispatch([{ type: 'active48v' }])}>
          <rect x={1976} y={276} width={102} height={50} className="rio-area" />
          <RedSlide x={2012.6} y={296.6} on={dev.active48v} />
        </g>
        <Rocker x={2107.2} y={60} on={on} gloss onClick={() => {
          const k = keys.current
          dispatch([{ type: 'power', held: { fn: k.isDown('fn'), mh: k.isDown('mh'), bk: k.isDown('bk') } }])
        }} />

        <RioJacks places={FRONT_JACKS} jacks={jacks} selected={selected} onJack={onJack} />
      </svg>
    </Ids.Provider>
  )
}

/** The control panel and everything printed around it. */
function ControlPrint() {
  const url = useUrl()
  const print = url('print')
  return (
    <g>
      <linearGradient id={url('key').slice(5, -1)} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4f4f4" /><stop offset=".7" stopColor="#c9c9c9" /><stop offset=".78" stopColor="#d6d6d6" /><stop offset="1" stopColor="#b3b3b3" /></linearGradient>
      <path d={YAMAHA} transform="translate(174 13)" fillRule="evenodd" fill="#f1f1f1" />
      <rect x={1217.4} y={54.6} width={863.4} height={214.4} rx={10.6} fill="none" stroke="#39424b" strokeWidth={3} /><path d="M1228 268.6H2070Q2080 268 2080.6 258" fill="none" stroke="#8e98a2" strokeWidth={1.8} />
      <rect x={1220} y={57} width={858} height={209.4} rx={8} fill="#2c2c2c" className="rio-panel" /><rect x={1220} y={57} width={858} height={209.4} rx={8} fill={url('grain')} />

      {/* PHONES jack, held by the plate's own screw */}
      <path d="M1279.4 98A16 16 0 0 1 1311 98V135H1279.4Z" fill="#434e59" /><Use n="torx" x={1295.4} y={98} />
      <g data-control="phones-jack">
        <circle cx={1295.4} cy={155} r={28.6} fill="#0a0a0a" /><circle cx={1295.4} cy={155} r={26.4} fill="#2a2a2a" /><path d="M1272.6 144A25.4 25.4 0 0 1 1318 144" fill="none" stroke="#fff" strokeOpacity={0.2} strokeWidth={1.6} /><circle cx={1295.4} cy={155} r={20.4} fill="#050505" /><ellipse cx={1296} cy={175} rx={2.6} ry={1.2} fill="#e8e8e8" />
      </g>
      <P x={1358} y={86} h={11} w={61} b={0.7}>PHONES</P>
      <L d="M1337.4 155.6H1365M1517.6 155.6H1528.6Q1534 155.6 1538 152L1559 132.4Q1563.6 128.2 1569 128.2H1580M1896.6 155.6H1926" />
      {[1330, 1405, 1953, 2028].map((x) => [216.4, 236.2].map((y) => <Slot key={`${x} ${y}`} x={x} y={y} w={30} />))}
      <P x={1627} y={88} h={11} w={124} b={0.7}>PHONES/METER</P><P x={1628} y={174.6} h={11} w={76} b={0.7}>FUNCTION</P><P x={1848} y={88} h={11} w={99} b={0.7}>MENU/HOME</P>
      <L d="M1846 171.4H1854Q1859.4 171.4 1859.4 176Q1859.4 180.4 1854 180.4H1850.6" w={2.8} /><path d="M1834.6 171.4L1847.6 167.6V175.2Z" fill={print} />
      <PushMark x={1942} y={113} />

      <path d={DANTE_NEW} transform="translate(1732.4 281.8) scale(.633 .63)" fillRule="evenodd" fill="#f1f1f1" />
      <P x={1865} y={285} h={9.8} w={56} b={0.6}>SYSTEM</P><P x={1936} y={285} h={9.8} w={38} b={0.6}>SYNC</P>
      <L d="M1849 305V293.4H1884V305M1919 305V293.4H1954V305" w={2} />
      <P x={2027} y={285} h={9.8} w={92} b={0.6}>+48V ACTIVE</P><P x={1994.6} y={311.4} h={9.8} w={27.4} b={0.6}>OFF</P><P x={2064.6} y={311.4} h={9.8} w={21} b={0.6}>ON</P>
      <L d="M2150 281H2137V311H2150" w={2.2} /><P x={2173.4} y={280.6} h={10} b={0.8}>A</P><P x={2173.4} y={310.6} h={10} b={0.8}>B</P>
      <path d="M2234.6 89.4H2237.4V108.6H2234.6Z" fill={print} /><PowerMark x={2236} y={195.4} />
      <P x={1843.4} y={408} h={9.8} w={65} b={0.5}>I/O RACK</P>
      <path d={RIO3224D3} transform="translate(1890.2 388.6)" fillRule="evenodd" fill="#f1f1f1" />
    </g>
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

/** PHONES level knob 0…10: drag up/down or use the wheel. */
function PhonesKnob({ level, onChange }: { level: number; onChange: (v: number) => void }) {
  const drag = useRef<{ y: number; v: number } | null>(null)
  const url = useUrl()
  const cx = 1441, cy = 155.4
  const a = (v: number) => ((-150 + v * 30) * Math.PI) / 180 // 0 at lower left, 10 at lower right
  const at = (v: number, r: number) => `${(cx + Math.sin(a(v)) * r).toFixed(1)} ${(cy - Math.cos(a(v)) * r).toFixed(1)}`
  return (
    <g
      className="rio-turn"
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
      <circle cx={cx} cy={cy} r={64} className="rio-area" />
      <L d={Array.from({ length: 9 }, (_, i) => `M${at(i + 1, 47)}L${at(i + 1, 63)}`).join('') + `M${at(0, 47)}L1412 203.8H1406M${at(10, 47)}L1470 203.8H1474.6`} w={2.6} />
      {Array.from({ length: 10 }, (_, i) => i + 0.5).filter((v) => v > 1 && v < 9).map((v) => <circle key={v} cx={cx + Math.sin(a(v)) * 60} cy={cy - Math.cos(a(v)) * 60} r={2.1} fill={url('print')} />)}
      <P x={1399.4} y={199.6} h={12} b={0.7}>0</P><P x={1482} y={199.6} h={12} b={0.7}>10</P>
      <radialGradient id={url('skirt').slice(5, -1)}><stop offset=".64" stopColor="#3b3b3b" /><stop offset=".74" stopColor="#0d0d0d" /><stop offset=".84" stopColor="#1b1b1b" /><stop offset=".95" stopColor="#3a3a3a" /><stop offset="1" stopColor="#1d1d1d" /></radialGradient>
      <linearGradient id={url('shine').slice(5, -1)} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={0.42} /><stop offset=".3" stopColor="#fff" stopOpacity={0} /></linearGradient>
      <ellipse cx={cx + 2} cy={cy + 6} rx={51} ry={49} fill={url('drop')} />
      <circle cx={cx} cy={cy} r={46} fill={url('skirt')} /><circle cx={cx} cy={cy} r={46} fill={url('shine')} />
      <g transform={`rotate(${-150 + level * 30} ${cx} ${cy})`}>
        {Array.from({ length: 12 }, (_, k) => <path key={k} d={`M${cx} ${cy - 45}V${cy - 31}`} transform={`rotate(${k * 30} ${cx} ${cy})`} stroke="#0b0b0b" strokeWidth={3.4} strokeLinecap="round" />)}
      </g>
      <circle cx={cx} cy={cy} r={31} fill="#191919" /><circle cx={cx} cy={cy} r={29.6} fill="#2e2e2e" stroke="#4b4b4b" strokeWidth={1} />
      <path d={`M${cx - 27} ${cy - 13}A30 30 0 0 1 ${cx + 27} ${cy - 13}`} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.6} />
      <path d={`M${at(level, 47)}L${at(level, 6)}`} stroke="#d9d9d9" strokeWidth={6} strokeLinecap="round" /><path d={`M${at(level, 47)}L${at(level, 32)}`} stroke="#fff" strokeWidth={5} strokeLinecap="round" />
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

/** Silver key in a black well; x, y the well's upper left corner. */
function PanelKey({ id, x, y, down: latched, onDown, onUp }: KeyProps) {
  const [down, setDown] = useState(false)
  const pressed = useRef(false)
  const url = useUrl()
  return (
    <g
      className="rio-control"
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
      <rect x={x} y={y} width={67.4} height={50.4} rx={2.6} fill="#0a0a0a" />
      {/* the key stands out of its well: its side shows above the lit rim */}
      <g transform={down || latched ? 'translate(0 1.4)' : undefined}>
        <path d={`M${x + 4} ${y + 46}V${y + 10}Q${x + 4} ${y + 3.4} ${x + 10.6} ${y + 3.4}H${x + 56.8}Q${x + 63.4} ${y + 3.4} ${x + 63.4} ${y + 10}V${y + 46}Z`} fill={down || latched ? '#4a4a4a' : '#6e6e6e'} />
        <path d={`M${x + 8} ${y + 7.6}H${x + 59.4}L${x + 60.6} ${y + 47}H${x + 6.8}Z`} fill={url('key')} /><path d={`M${x + 8} ${y + 7.6}H${x + 59.4}`} stroke="#fff" strokeWidth={1.4} />
        <rect x={x + 10.6} y={y + 10.8} width={46.6} height={25} rx={1.2} fill="#2d2d2d" /><rect x={x + 27.6} y={y + 17.6} width={12.8} height={12.8} rx={2.6} fill="#cfcfcf" />
        {(down || latched) && <path d={`M${x + 8} ${y + 7.6}H${x + 59.4}L${x + 60.6} ${y + 47}H${x + 6.8}Z`} fill="#000" fillOpacity={0.22} />}
      </g>
    </g>
  )
}

/** Encoder with switch: drag up/down or use the wheel to turn, click to press. */
function Encoder({ onDown, onUp, onTurn }: { onDown: () => void; onUp: () => void; onTurn: (d: number) => void }) {
  const drag = useRef<{ y: number; acc: number } | null>(null)
  return (
    <g
      className="rio-turn"
      data-control="encoder"
      data-wheel=""
      onWheel={(e: WheelEvent) => wheelSteps(e, onTurn)}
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
          onTurn(step)
        }
      }}
      onPointerUp={() => {
        drag.current = null
        onUp()
      }}
    >
      <KnobCap x={1993} y={152} r={48} />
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
      <rect x={COLOR_BAR.x - 1.6} y={COLOR_BAR.y - 1.6} width={COLOR_BAR.w + 3.2} height={COLOR_BAR.h + 3.2} rx={5} fill="#0e1211" />
      <rect x={COLOR_BAR.x} y={COLOR_BAR.y} width={COLOR_BAR.w} height={COLOR_BAR.h} rx={3.6} className={lit ? `d3-colorbar is-${color}` : 'd3-colorbar'} style={lit ? { opacity: 0.45 + (0.55 * bright) / 20 } : undefined} />
    </g>
  )
}

/** [SYSTEM] and [SYNC] indicators: green lit, red / orange off while the unit works normally; A and B: the two power supplies (RM p.10). */
function StatusLeds({ on, syncing }: { on: boolean; syncing: boolean }) {
  // TODO(verify): standalone, SYNC is drawn lit (a word clock leader flashes it); A and B both lit (both AC inlets assumed connected).
  return (
    <g>
      <Lamp id="SYSTEM-GREEN" x={1849} y={310} c="green" on={on} r={5.6} /><Lamp id="SYSTEM-RED" x={1884} y={310} c="red" on={false} r={5.6} />
      <Lamp id="SYNC-GREEN" x={1919} y={310} c="green" on={on} r={5.6} />{/* orange while it waits for the console's HA settings ("SYNCHRONIZING WITH CONSOLE OR CONTROLLER", RM p.29, p.37) */}
      <Lamp id="SYNC-ORANGE" x={1954} y={310} c="orange" on={syncing} r={5.6} />
      <Lamp id="POWER-A" x={2157} y={280.4} c="green" on={on} r={5.8} /><Lamp id="POWER-B" x={2157} y={310.4} c="green" on={on} r={5.8} />
    </g>
  )
}
