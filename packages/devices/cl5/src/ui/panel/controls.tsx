// Basic top-panel controls: backlit keys, encoders, motor faders, LED meters.

import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { FADER_SCALE, FADER_TOP_STEP } from '../../model/fader'
import { keyHold } from './holdState'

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
  // The mouse button went down on this key (cleared wherever it goes up)
  const pressed = useRef(false)
  const style: CSSProperties = { width: props.width, height: props.height }

  // A key that acts while held is released wherever the mouse button goes up: pressing it and
  // releasing the button over another key (a [SEL] key) presses that key while this one is held,
  // then lets go of both, as two fingers would.
  const release = () => {
    if (!held.current) return
    held.current = false
    keyHold.active = false
    props.onUp?.()
  }
  const down = () => {
    pressed.current = true
    window.addEventListener('pointerup', () => (pressed.current = false), { once: true })
    props.onDown?.()
    if (props.onUp) {
      held.current = true
      keyHold.active = true
      window.addEventListener('pointerup', release, { once: true })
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
    const here = pressed.current || keyHold.active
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

/**
 * Endless rotary encoder. Drag up/down or use the mouse wheel to turn it;
 * `onTurn` receives detents (+ clockwise, - counterclockwise).
 * Shift while turning gives fine steps (OM p18: press and turn for finer steps).
 */
export function Encoder(props: {
  size?: number
  onTurn?: (detents: number, fine: boolean) => void
  onPress?: () => void
  label?: ReactNode
  className?: string
  /** Optional pointer angle in degrees (-135 … 135) for knobs that show a position. */
  angle?: number
}) {
  const size = props.size ?? 30
  const drag = useRef<{ y: number; acc: number; moved: boolean } | null>(null)
  // Without a value angle the cap simply turns with the hand, like the real endless encoder.
  const [spin, setSpin] = useState(0)
  const turn = (detents: number, fine: boolean) => {
    setSpin((a) => a + detents * DEGREES_PER_DETENT)
    props.onTurn?.(detents, fine)
  }

  return (
    <div className={`encoder-wrap ${props.className ?? ''}`}>
      <div
        className="encoder"
        style={{ width: size, height: size }}
        onPointerDown={(e) => {
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          drag.current = { y: e.clientY, acc: 0, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          d.acc += d.y - e.clientY
          d.y = e.clientY
          const detents = Math.trunc(d.acc / 4)
          if (detents !== 0) {
            d.acc -= detents * 4
            d.moved = true
            turn(detents, e.shiftKey)
          }
        }}
        onPointerUp={() => {
          // pressed here, or released here while a held key waits for a knob (holdState.ts)
          if (drag.current ? !drag.current.moved : keyHold.active) props.onPress?.()
          drag.current = null
        }}
        onWheel={(e) => turn(e.deltaY < 0 ? 1 : -1, e.shiftKey)}
      >
        <div className="encoder-cap" style={{ transform: `rotate(${props.angle ?? spin}deg)` }}>
          <div className="encoder-mark" />
        </div>
      </div>
      {props.label !== undefined && <div className="encoder-label">{props.label}</div>}
    </div>
  )
}

// ---------- Fader ----------

const FADER_MARKS = ['10', '5', '0', '5', '10', '20', '30', '40', '50', '60', '∞']

/** 100 mm motor fader (OM p56), 1024 steps (RM p299). */
export function Fader(props: { step: number; onChange: (step: number) => void; height: number; label?: string }) {
  const track = useRef<HTMLDivElement>(null)
  const capH = 34
  const travel = props.height - capH
  const pos = props.step / FADER_TOP_STEP
  const top = (1 - pos) * travel
  const drag = useRef<{ y: number; step: number } | null>(null)

  const stepFromY = (clientY: number) => {
    const r = track.current!.getBoundingClientRect()
    const scale = r.height / props.height
    const y = (clientY - r.top) / scale - capH / 2
    return Math.round((1 - y / travel) * FADER_TOP_STEP)
  }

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
      <div
        ref={track}
        className="fader-track"
        onPointerDown={(e) => {
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          const r = track.current!.getBoundingClientRect()
          const scale = r.height / props.height
          const capTop = r.top + top * scale
          const onCap = e.clientY >= capTop && e.clientY <= capTop + capH * scale
          if (!onCap) props.onChange(stepFromY(e.clientY))
          drag.current = { y: e.clientY, step: onCap ? props.step : stepFromY(e.clientY) }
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
      >
        <div className="fader-slot" />
        <div className="fader-cap" style={{ top, height: capH }} />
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
