// Basic top-panel controls: backlit keys, encoders, motor faders, LED meters.

import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { FADER_SCALE, FADER_TOP_STEP } from '../../model/fader'
import { anyKeyHeld, keyHold, selKeyHeld } from './holdState'
import { DRAG_PX_PER_DETENT, takeDetents, wheelPixels, WHEEL_PX_PER_DETENT } from './turn'

// ---------- Key ----------

export type LedColor = 'sel' | 'cue' | 'on' | 'bank' | 'plain'

/** Key auto-repeat: delay before repeating and the interval (ms). TODO(verify) the console's timing */
const KEY_REPEAT_DELAY = 500
const KEY_REPEAT_RATE = 80

export function Key(props: {
  label?: ReactNode
  lit?: boolean
  blink?: boolean
  led?: LedColor
  width?: number
  height?: number
  onPress?: () => void
  /** Called instead of onPress when the key is held for 2 s (OM p28). */
  onLongPress?: () => void
  /** Acts on press and repeats while held (SCENE MEMORY [INC]/[DEC], RM p87 NOTE). */
  repeat?: boolean
  /** Key pressed down / released (keys whose function lasts while held, RM p197-203). */
  onDown?: () => void
  onUp?: () => void
  title?: string
  className?: string
}) {
  const timer = useRef<number | undefined>(undefined)
  const longFired = useRef(false)
  const held = useRef(false)
  /** This key set keyHold (only the first held key does). */
  const owns = useRef(false)
  // The mouse button went down on this key (cleared wherever it goes up)
  const pressed = useRef(false)
  const style: CSSProperties = { width: props.width, height: props.height }

  // A key that acts while held is released wherever the mouse button goes up: pressing it and
  // releasing the button over another key (a [SEL] key) presses that key while this one is held,
  // then lets go of both, as two fingers would.
  const release = () => {
    if (!held.current) return
    held.current = false
    if (owns.current) keyHold.by = null
    owns.current = false
    props.onUp?.()
  }
  const down = (e: { pointerId?: number }) => {
    pressed.current = true
    // the same finger: another one lifted meanwhile leaves this key down
    const id = e.pointerId
    const untilUp = (fn: () => void) => {
      const lifted = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return
        window.removeEventListener('pointerup', lifted)
        window.removeEventListener('pointercancel', lifted)
        fn()
      }
      window.addEventListener('pointerup', lifted)
      window.addEventListener('pointercancel', lifted)
    }
    untilUp(() => (pressed.current = false))
    props.onDown?.()
    if (props.onUp) {
      held.current = true
      if (keyHold.by === null) {
        owns.current = true
        keyHold.by = props.led === 'sel' ? 'sel' : 'any'
        keyHold.since = Date.now()
      }
      untilUp(release)
    }
    longFired.current = false
    if (props.repeat) {
      props.onPress?.()
      timer.current = window.setTimeout(function again() {
        props.onPress?.()
        timer.current = window.setTimeout(again, KEY_REPEAT_RATE)
      }, KEY_REPEAT_DELAY)
      return
    }
    if (props.onLongPress) {
      timer.current = window.setTimeout(() => {
        longFired.current = true
        props.onLongPress?.()
      }, 2000)
    }
  }
  const up = () => {
    // Released over a key the button did not go down on: a finger sliding off a key presses
    // nothing, unless a held key waits for this one (holdState.ts). Break session, 7 Oct 2026.
    const here = pressed.current || anyKeyHeld() || (props.led === 'sel' && selKeyHeld())
    release()
    window.clearTimeout(timer.current)
    if (here && !longFired.current && !props.repeat) props.onPress?.()
  }
  const cancel = () => window.clearTimeout(timer.current)

  return (
    <button
      type="button"
      className={`key key-${props.led ?? 'plain'} ${props.lit ? 'lit' : ''} ${props.blink ? 'blink' : ''} ${props.className ?? ''}`}
      style={style}
      title={props.title}
      onPointerDown={down}
      onPointerUp={up}
      onPointerLeave={cancel}
    >
      {props.label}
    </button>
  )
}

// ---------- Encoder ----------

const DEGREES_PER_DETENT = 12

/** Cap colours of the SELECTED CHANNEL knobs (the MIX send groups and the EQ). */
export type KnobCap = 'pink' | 'blue' | 'cyan' | 'purple' | 'green'

/** A limited pot turns 300° between its stops. */
const POT_SWEEP = 300

/**
 * A knob. Without `pot` it is an endless rotary encoder: no stops, no scale, the cap simply
 * turns with the hand and its line shows nothing (the value is on the screen, OM p12).
 * With `pot` (0-1) it is a pot with end stops and a printed 0-10 scale, its line at the value
 * (MONITOR LEVEL OM p14, PHONES LEVEL and TALKBACK LEVEL OM p16).
 * Drag up/down or use the mouse wheel to turn it; `onTurn` receives detents (+ clockwise).
 * Shift while turning gives fine steps (OM p18: press and turn for finer steps).
 */
export function Encoder(props: {
  size?: number
  onTurn?: (detents: number, fine: boolean) => void
  onPress?: () => void
  label?: ReactNode
  className?: string
  cap?: KnobCap
  pot?: number
  /** A held [SEL] key released over it presses it (MIX MINUS, RM p84). */
  takesSel?: boolean
}) {
  const size = props.size ?? 30
  const drag = useRef<{ y: number; acc: number; moved: boolean } | null>(null)
  const wheel = useRef(0)
  const [spin, setSpin] = useState(0)
  const turn = (detents: number, fine: boolean) => {
    setSpin((a) => a + detents * DEGREES_PER_DETENT)
    props.onTurn?.(detents, fine)
  }
  const pot = props.pot === undefined ? undefined : Math.min(1, Math.max(0, props.pot))
  const angle = pot === undefined ? spin : -POT_SWEEP / 2 + pot * POT_SWEEP

  return (
    <div className={`encoder-wrap ${pot !== undefined ? 'is-pot' : ''} ${props.className ?? ''}`}>
      <div
        className={`encoder ${props.cap ? `cap-${props.cap}` : ''}`}
        style={{ width: size, height: size }}
        data-wheel
        onPointerDown={(e) => {
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          drag.current = { y: e.clientY, acc: 0, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          d.acc += d.y - e.clientY
          d.y = e.clientY
          const { detents, rest } = takeDetents(d.acc, DRAG_PX_PER_DETENT)
          if (detents !== 0) {
            d.acc = rest
            d.moved = true
            turn(detents, e.shiftKey)
          }
        }}
        onPointerUp={() => {
          // pressed here, or released here while a held key waits for a knob (holdState.ts)
          if (drag.current ? !drag.current.moved : anyKeyHeld() || (props.takesSel && selKeyHeld())) props.onPress?.()
          drag.current = null
        }}
        onWheel={(e) => {
          wheel.current += -wheelPixels(e.deltaY, e.deltaMode)
          const { detents, rest } = takeDetents(wheel.current, WHEEL_PX_PER_DETENT)
          wheel.current = rest
          if (detents !== 0) turn(detents, e.shiftKey)
        }}
      >
        {pot !== undefined && <PotScale size={size} />}
        <div className="encoder-skirt" />
        <div className="encoder-cap" style={{ transform: `rotate(${angle}deg)` }}>
          <div className="encoder-mark" />
        </div>
      </div>
      {props.label !== undefined && <div className="encoder-label">{props.label}</div>}
    </div>
  )
}

/** The printed scale around a pot: 11 ticks from 0 to 10 over its 300° sweep. */
function PotScale({ size }: { size: number }) {
  const r = size / 2
  const R = r + 7
  const box = R * 2 + 16
  const c = box / 2
  return (
    <svg className="pot-scale" width={box} height={box} style={{ left: r - c, top: r - c }} aria-hidden>
      {Array.from({ length: 11 }, (_, i) => {
        const a = ((-POT_SWEEP / 2 + (i * POT_SWEEP) / 10 - 90) * Math.PI) / 180
        const r1 = R - (i % 5 === 0 ? 3 : 1.5)
        return <line key={i} x1={c + Math.cos(a) * r1} y1={c + Math.sin(a) * r1} x2={c + Math.cos(a) * (R + 2)} y2={c + Math.sin(a) * (R + 2)} />
      })}
      {[0, 10].map((n) => {
        const a = ((-POT_SWEEP / 2 + (n / 10) * POT_SWEEP - 90) * Math.PI) / 180
        return (
          <text key={n} x={c + Math.cos(a) * (R + 8)} y={c + Math.sin(a) * (R + 8) + 3}>
            {n}
          </text>
        )
      })}
    </svg>
  )
}

// ---------- Fader ----------

/** Fader steps per wheel pixel: a two-finger swipe of ~700 px runs the whole travel. */
const FADER_WHEEL_STEPS_PER_PX = 1.5

const FADER_MARKS = ['10', '5', '0', '5', '10', '20', '30', '40', '50', '60', '∞']

/** 100 mm motor fader (OM p56), 1024 steps (RM p299). */
export function Fader(props: {
  step: number
  onChange: (step: number) => void
  height: number
  label?: string
  /** The cap is touched: pressed, wheeled, or reached with a held [SEL] (RM p96: stops a fade). */
  onTouch?: () => void
}) {
  const track = useRef<HTMLDivElement>(null)
  const capH = 34
  const travel = props.height - capH
  const pos = props.step / FADER_TOP_STEP
  const top = (1 - pos) * travel
  const drag = useRef<{ y: number; step: number } | null>(null)

  return (
    <div className="fader" style={{ height: props.height }}>
      <div className="fader-scale">
        {FADER_SCALE.slice(0, -1)
          .concat([{ db: -Infinity, pos: 0 }])
          .map((m, i) => (
            <div key={i} className="fader-mark" style={{ top: (1 - m.pos) * travel + capH / 2 }}>
              <span>{FADER_MARKS[i]}</span>
            </div>
          ))}
      </div>
      {/* Only the cap is held (Mert, 10 Dec 2026): the rail takes no press, click or wheel, so a
          zoomed view scrolls and pans over it. */}
      <div ref={track} className="fader-track">
        <div className="fader-slot" />
        <div
          className="fader-cap"
          style={{ top, height: capH, touchAction: 'none' }}
          data-wheel
          onWheel={(e) => {
            // two fingers on a touchpad or the mouse wheel move the fader (Mert, Plan 4)
            const px = -wheelPixels(e.deltaY, e.deltaMode)
            props.onTouch?.()
            props.onChange(props.step + px * FADER_WHEEL_STEPS_PER_PX * (e.shiftKey ? 0.2 : 1))
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            props.onTouch?.()
            drag.current = { y: e.clientY, step: props.step }
          }}
          // One mouse button: held on [SEL], it slides onto the cap and moves the fader (holdState.ts)
          onPointerEnter={(e) => {
            if (drag.current || !(e.buttons & 1) || !selKeyHeld()) return
            e.currentTarget.setPointerCapture(e.pointerId)
            props.onTouch?.()
            drag.current = { y: e.clientY, step: props.step }
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d) return
            const r = track.current!.getBoundingClientRect()
            const scale = r.height / props.height
            const dy = (e.clientY - d.y) / scale
            const fine = e.shiftKey ? 0.2 : 1
            props.onChange(d.step - (dy / travel) * FADER_TOP_STEP * fine)
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
      </div>
    </div>
  )
}

// ---------- LED meter ----------

/** Channel strip meter LEDs: OVER, -6, -12, -18, -30, -60 (OM p10, p11). */
const STRIP_METER_POINTS = ['OVER', '-6', '-12', '-18', '-30', '-60']

export function StripMeter(props: { levelDb?: number }) {
  const thresholds = [0, -6, -12, -18, -30, -60]
  const lvl = props.levelDb ?? -Infinity
  return (
    <div className="strip-meter">
      {STRIP_METER_POINTS.map((p, i) => (
        <div key={p} className="strip-meter-row">
          <div className={`led ${lvl >= thresholds[i] ? (i === 0 ? 'led-red' : 'led-green') : ''}`} />
          <span>{p}</span>
        </div>
      ))}
    </div>
  )
}
