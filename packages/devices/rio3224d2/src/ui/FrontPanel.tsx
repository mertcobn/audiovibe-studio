// Rio3224-D2 front panel at its natural size (CANVAS). Connectors, printing and lamps are the Rio family's
// (@audiovibe/device-kit/rio); the control panel is this unit's own. Places: measured on Yamaha's photo.

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type WheelEvent } from 'react'
import { DANTE, RIO3224D2, YAMAHA } from '@audiovibe/device-kit/rio-logos'
import { KnobCap, L, P, PowerMark, PushMark, RedSlide, RioDefs, RioFrontPlate, RioJacks, RioLamps, Rocker, useUrl, wheelSteps } from '@audiovibe/device-kit/rio'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { CANVAS, DISPLAY, FRONT_JACKS, PEAK_DBFS, PLACES, SIG_DBFS } from '../layout'
import { Buttons } from '../model/buttons'
import { apply, createPanelState, displayDark, holdPeaks, startsMuted, type Action, type PanelState } from '../model/panel'
import { createRio3224D2State, INPUTS, type Rio3224D2State } from '../model/state'
import type { Rio3224D2ViewProps } from '../device'
import { Display, SCREEN } from './Display'
import { LOOK } from './look'

const portLevelKey = (p: number) => (p < INPUTS ? `IN${p + 1}` : `OUT${p - INPUTS + 1}`)
/** Port number of a jack: inputs 0…31, outputs 32…55. */
const portOf = (id: string) => (id.startsWith('IN') ? Number(id.slice(2)) - 1 : INPUTS + Number(id.slice(3)) - 1)

export function FrontPanel(props: Rio3224D2ViewProps) {
  const { label, jacks, selected = null, onJack, levels = {} } = props
  const prefix = 'riod2' + useId().replace(/[^a-zA-Z0-9]/g, '')

  // device state: controlled (props.state) or kept here
  const [inner, setInner] = useState<Rio3224D2State>(() => props.state ?? createRio3224D2State())
  const dev = props.state ?? inner
  const [ui, setUi] = useState<PanelState>(() => createPanelState(Date.now(), startsMuted(props.state ?? createRio3224D2State())))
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
  const readOnly = props.remoteOnly ?? true
  useEffect(() => {
    if (synced && dev.power && (ui.haReadOnly !== readOnly || ui.muted)) dispatch([{ type: 'synced', readOnly }])
  }, [synced, readOnly, dev.power, ui.haReadOnly, ui.muted, dispatch])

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
  const lamp = (id: string, which: 'SIG' | 'PEAK' | '48V') => {
    if (flash === portOf(id)) return true
    // +48V LED: on with phantom; flashes when the [+48V MASTER] switch is OFF (OM p.9)
    if (which === '48V') return on && dev.ha[portOf(id)].phantom && (dev.master48v || blink)
    return on && levels[id] !== undefined && levels[id] >= (which === 'SIG' ? SIG_DBFS : PEAK_DBFS)
  }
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
        <RioDefs look={LOOK} />
        <RioFrontPlate at={PLACES} look={LOOK}>
          <ControlPrint />
        </RioFrontPlate>
        <RioLamps at={PLACES} on={lamp} />

        <svg
          {...{ x: DISPLAY.x, y: DISPLAY.y, width: DISPLAY.w, height: DISPLAY.h }}
          viewBox={`0 0 ${SCREEN.w} ${SCREEN.h}`}
          preserveAspectRatio="none"
          className="d2-screen"
          data-display=""
          style={{ opacity: dark ? 0 : 0.6 + (0.4 * dev.setup.brightness) / 100 }}
        >
          {!dark && <Display dev={dev} ui={ui} now={now} level={(p) => (on ? levels[portLevelKey(p)] : undefined)} />}
        </svg>

        <PanelButton id="dec" x={1620} y={217} onDown={() => press('dec')} onUp={() => release('dec')} />
        <PanelButton id="inc" x={1720} y={217} onDown={() => press('inc')} onUp={() => release('inc')} />
        {/* MENU: printed under both buttons; clicking it presses both together (a mouse has one pointer) */}
        <g
          className="rio-control"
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
          <rect x={1636} y={259} width={109} height={18} className="rio-area" />
          <L d="M1640.6 260.6V266.6H1665M1715.4 266.6H1740.4V260.6" />
          <P x={1690.4} y={266.6} h={9.6} w={40} b={0.6}>MENU</P>
        </g>
        <Encoder onDown={() => press('enc')} onUp={() => release('enc')} onTurn={turn} />
        <PowerIndicators on={on} />

        <Rocker x={2104.2} y={72} on={on} onClick={() => dispatch([{ type: 'power', held: { dec: buttons.current.isDown('dec'), inc: buttons.current.isDown('inc') } }])} />
        <g className="rio-control" data-control="master48v" data-on={dev.master48v ? 'true' : 'false'} onClick={() => dispatch([{ type: 'master48v' }])}>
          <rect x={2098} y={258} width={112} height={48} className="rio-area" />
          <RedSlide x={2135.6} y={275.8} on={dev.master48v} />
        </g>

        <RioJacks places={FRONT_JACKS} jacks={jacks} selected={selected} onJack={onJack} />
      </svg>
    </Ids.Provider>
  )
}

/** The black control panel and everything printed around it. */
function ControlPrint() {
  const url = useUrl()
  const print = url('print')
  return (
    <g>
      <path d={YAMAHA} transform="translate(173.8 23)" fillRule="evenodd" fill="#e6eaf2" />
      <rect x={1177.6} y={72} width={914.4} height={234} rx={11} fill="#000" fillOpacity={0.4} />
      <linearGradient id={url('ctrl').slice(5, -1)} x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stopColor="#2e2e2e" /><stop offset=".5" stopColor="#262626" /><stop offset="1" stopColor="#202020" /></linearGradient>
      <rect x={1180} y={74} width={909.5} height={229} rx={9} fill={url('ctrl')} className="rio-panel" /><rect x={1180} y={74} width={909.5} height={229} rx={9} fill={url('grain')} />
      <rect x={1181} y={75} width={907.5} height={227} rx={8} fill="none" stroke="#fff" strokeOpacity={0.05} strokeWidth={1.6} />
      <rect {...{ x: DISPLAY.x - 1, y: DISPLAY.y - 1, width: DISPLAY.w + 2, height: DISPLAY.h + 2 }} rx={1.6} fill="#121213" />
      <path d={DANTE} transform="translate(1219.8 248.3)" fillRule="evenodd" fill="#bcc4d2" />
      <path d="M1631 206.2L1648 201V211.4ZM1748.6 206.2L1731.6 201V211.4Z" fill={print} />
      <P x={2012} y={226.4} h={13.6} b={0.9}>A</P><P x={2012} y={265.6} h={13.6} b={0.9}>B</P>
      <L d="M2054 226.6H2060V265.6H2054M2060 236H2078" w={2.2} />
      <PushMark x={1846} y={195.6} />
      <path d="M2233 102.4H2236V121H2233Z" fill={print} /><PowerMark x={2234.5} y={206.5} />
      <P x={2154} y={266.6} h={9.8} w={100} b={0.6}>+48V&#160; MASTER</P><P x={2117} y={291} h={9.6} w={28} b={0.6}>OFF</P><P x={2188} y={291} h={9.6} w={21} b={0.6}>ON</P>
      <P x={1841} y={418.5} h={9.8} w={64} b={0.5}>I/O RACK</P>
      <path d={RIO3224D2} transform="translate(1888.1 400.1)" fillRule="evenodd" fill="#abb3c6" />
    </g>
  )
}

/**
 * A mouse has one pointer, so Shift + click keeps a button held (a second click lets it go): power on with
 * buttons held (OM p.24), panel lock, BRIGHTNESS with DEC + INC held.
 */
function useLatch(onDown: () => void, onUp: () => void) {
  const [latched, setLatched] = useState(false)
  const skip = useRef(false)
  const down = (shift: boolean): boolean => {
    if (latched) {
      setLatched(false)
      skip.current = true
      onUp()
      return true
    }
    if (shift) {
      setLatched(true)
      skip.current = true
      onDown()
      return true
    }
    skip.current = false
    return false
  }
  /** True when this pointer-up belongs to a latch click (nothing to release). */
  const up = (): boolean => {
    const s = skip.current
    skip.current = false
    return s
  }
  return { latched, down, up }
}

function PanelButton({ id, x, y, onDown, onUp }: { id: string; x: number; y: number; onDown: () => void; onUp: () => void }) {
  const [pressed, setDown] = useState(false)
  const latch = useLatch(onDown, onUp)
  const down = pressed || latch.latched
  return (
    <g
      className="rio-control"
      data-control={id}
      data-latched={latch.latched || undefined}
      onPointerDown={(e) => {
        if (latch.down(e.shiftKey)) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        setDown(true)
        onDown()
      }}
      onPointerUp={() => {
        if (latch.up() || !pressed) return
        setDown(false)
        onUp()
      }}
      onPointerCancel={() => {
        if (!pressed) return
        setDown(false)
        onUp()
      }}
    >
      <rect x={x} y={y} width={41} height={41} rx={4.4} fill="#0b0b0b" />
      <path d={`M${x + 3} ${y + 40.6}H${x + 38}`} stroke="#fff" strokeOpacity={0.1} strokeWidth={1.2} />
      <rect x={x + 5} y={y + (down ? 6.4 : 5)} width={31} height={31} rx={1.6} fill={down ? '#272727' : '#313131'} />
      <path d={`M${x + 6.6} ${y + (down ? 7.4 : 6)}H${x + 34.4}`} stroke="#fff" strokeOpacity={down ? 0.08 : 0.2} strokeWidth={1.6} />
      {!down && <path d={`M${x + 6.4} ${y + 6.4}H${x + 22}Q${x + 16} ${y + 17} ${x + 6.4} ${y + 21}Z`} fill="#fff" fillOpacity={0.07} />}
      <path d={`M${x + 6.6} ${y + (down ? 36.6 : 35.2)}H${x + 34.4}`} stroke="#000" strokeOpacity={0.4} strokeWidth={1.6} />
    </g>
  )
}

/** Encoder with switch: drag up/down or use the wheel to turn, click to press. */
function Encoder({ onDown, onUp, onTurn }: { onDown: () => void; onUp: () => void; onTurn: (d: number) => void }) {
  const drag = useRef<{ y: number; acc: number } | null>(null)
  const latch = useLatch(onDown, onUp)
  return (
    <g
      className="rio-turn"
      data-control="encoder"
      data-wheel=""
      data-latched={latch.latched || undefined}
      onWheel={(e: WheelEvent) => wheelSteps(e, onTurn)}
      onPointerDown={(e: RPointerEvent) => {
        if (latch.down(e.shiftKey)) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        drag.current = { y: e.clientY, acc: 0 }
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
          onTurn(step)
        }
      }}
      onPointerUp={() => {
        if (latch.up()) return
        drag.current = null
        onUp()
      }}
    >
      <KnobCap x={1900} y={238} r={47.6} />
    </g>
  )
}

/** Power indicators of the two internal supplies, A and B (OM p.7, p.9). */
function PowerIndicators({ on }: { on: boolean }) {
  // TODO(verify): each indicator is drawn lit while the unit is on (both AC inlets assumed connected).
  return (
    <g>
      {[['A', 224], ['B', 263.2]].map(([n, y]) => (
        <g key={n} data-led={`POWER-${n}`} data-on={on ? 'true' : 'false'}>
          <rect x={2026} y={Number(y) - 1} width={24} height={7} rx={1} fill="#0c0c0c" />
          <rect x={2027} y={y} width={22} height={5} rx={0.6} fill={on ? '#7fdc95' : '#5a5b58'} />
          {on && <path d={`M2029 ${Number(y) + 1.6}H2047`} stroke="#d8ffe0" strokeOpacity={0.8} strokeWidth={1.2} />}
        </g>
      ))}
    </g>
  )
}
