// Basic top-panel controls: backlit keys, encoders, motor faders, LED meters. Each is placed by its middle
// (x, y) and drawn after Yamaha's photos (project files cl5-aci/); colours in console.css.

import { memo, useRef, useState, type CSSProperties } from 'react'
import { FADER_TOP_STEP } from '../../model/fader'
import { FADER_CAP_H, FADER_CAP_W } from './geo'
import { anyKeyHeld, chordDone, chordDown, chordUp, keyHold, selKeyHeld } from './holdState'
import { T } from './Print'
import { DRAG_PX_PER_DETENT, LIST_DRAG_PX, LIST_WHEEL_PX, takeDetents, wheelPixels, WHEEL_PX_PER_DETENT } from './turn'

// ---------- Key ----------

export type LedColor = 'sel' | 'cue' | 'on' | 'bank' | 'plain'

/** Key auto-repeat: delay before repeating and the interval (ms). TODO(verify) the console's timing */
const KEY_REPEAT_DELAY = 500
const KEY_REPEAT_RATE = 80

const box = (x = 0, y = 0, w: number, h: number): CSSProperties => ({ left: x - w / 2, top: y - h / 2, width: w, height: h })

/** Black well, the frame that lights, the dark window with its lettering or LED, the lit front edge. */
const KeyArt = memo(function KeyArt({ w, h, label, size = 12 }: { w: number; h: number; label?: string; size?: number }) {
  const face = h * 0.2
  const mid = (4.6 + h - 3 - face) / 2
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <rect x={0.4} y={0.4} width={w - 0.8} height={h - 0.8} rx={2.6} className="k-well" />
      <rect x={3} y={2.4} width={w - 6} height={h - 5} rx={1} className="k-frame" />
      <rect x={5.4} y={4.6} width={w - 10.8} height={h - 7.6 - face} className="k-window" />
      <rect x={3} y={h - 2.8 - face} width={w - 6} height={face} rx={0.8} className="k-face" />
      {label ? <T x={w / 2} y={mid} s={size} c="k-label">{label}</T> : <rect x={w / 2 - 2.6} y={mid - 2.5} width={5.2} height={5} rx={0.5} className="k-led" />}
    </svg>
  )
})

export function Key(props: {
  x?: number
  y?: number
  label?: string
  /** Letter size of the label. */
  size?: number
  lit?: boolean
  blink?: boolean
  led?: LedColor
  width?: number
  height?: number
  onPress?: () => void
  /** A held [SEL] released over it presses it, with the [SEL] still held ([RECALL], RM p73 NOTE). */
  takesSel?: boolean
  /** Called instead of onPress when the key is held for 2 s (OM p28). */
  onLongPress?: () => void
  /** Acts on press and repeats while held (SCENE MEMORY [INC]/[DEC], RM p87 NOTE). */
  repeat?: boolean
  /** Key pressed down / released (keys whose function lasts while held, RM p197-203). */
  onDown?: () => void
  onUp?: () => void
  /** Name of a pair of keys pressed together, and what the pair does (holdState.ts). */
  chord?: string
  onChord?: () => void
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
  const me = useRef({})
  const [w, h] = [props.width ?? 34, props.height ?? 23]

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
    if (props.chord) {
      const chord = props.chord
      const both = chordDown(chord, me.current)
      untilUp(() => chordUp(chord, me.current))
      if (both) return props.onChord?.()
    }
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
        if (chordDone(props.chord)) return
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
    const here = pressed.current || anyKeyHeld() || ((props.led === 'sel' || props.takesSel) && selKeyHeld())
    release()
    window.clearTimeout(timer.current)
    if (here && !longFired.current && !props.repeat) props.onPress?.()
  }
  const cancel = () => window.clearTimeout(timer.current)

  return (
    <button
      type="button"
      className={`key key-${props.led ?? 'plain'} ${props.lit ? 'lit' : ''} ${props.blink ? 'blink' : ''} ${props.className ?? ''}`}
      style={box(props.x, props.y, w, h)}
      title={props.title}
      onPointerDown={down}
      onPointerUp={up}
      onPointerLeave={cancel}
      // one mouse button: held on the other key of the pair, slid onto this one
      onPointerEnter={(e) => {
        if (!props.chord || !(e.buttons & 1) || pressed.current) return
        const both = chordDown(props.chord, me.current)
        chordUp(props.chord, me.current)
        if (both) props.onChord?.()
      }}
    >
      <KeyArt w={w} h={h} label={props.label} size={props.size} />
    </button>
  )
}

// ---------- Encoder ----------

const DEGREES_PER_DETENT = 12

/** Cap colours: the MIX send groups, GAIN, PAN, DYNAMICS, HPF, the EQ; dark and light ones on the deck. */
export type KnobCap = 'pink' | 'blue' | 'cyan' | 'purple' | 'green' | 'white' | 'red' | 'grey' | 'ice' | 'dark' | 'light' | 'black'

/**
 * How a knob is seen. `deck`: standing on the deck. `panel`: from the front, standing out of the raised panel.
 * `dial`: the MONITOR LEVEL pot on the deck.
 */
export type KnobLook = 'deck' | 'panel' | 'dial'
/** Box of each look round its (x, y): left, top, width, height. */
const KNOB_BOX: Record<KnobLook, [number, number, number, number]> = {
  deck: [-17, -28, 34, 45],
  panel: [-17, -12, 34, 41],
  dial: [-17, -22, 34, 39],
}

/** A limited pot turns 300° between its stops. */
const POT_SWEEP = 300

/**
 * A knob. Without `pot` it is an endless rotary encoder: no stops, no scale, the cap simply
 * turns with the hand and its line shows nothing (the value is on the screen, OM p12).
 * With `pot` (0-1) it is a pot with end stops and a printed 0-10 scale, its line at the value
 * (MONITOR LEVEL OM p14).
 * Drag up/down or use the mouse wheel to turn it; `onTurn` receives detents (+ clockwise).
 * Shift while turning gives fine steps (OM p18: press and turn for finer steps).
 */
export function Encoder(props: {
  x?: number
  y?: number
  look?: KnobLook
  onTurn?: (detents: number, fine: boolean) => void
  onPress?: () => void
  className?: string
  cap?: KnobCap
  pot?: number
  /** Deck knobs lean away from the middle of the picture: px the cap stands beside the foot. */
  lean?: number
  /** A held [SEL] key released over it presses it (MIX MINUS, RM p84). */
  takesSel?: boolean
  /** It drives a list or a number now: one step per wheel notch. */
  steps?: () => boolean
  /** Name of a pair of knobs pressed together, and what the pair does (holdState.ts). */
  chord?: string
  onChord?: () => void
}) {
  const look = props.look ?? 'deck'
  const [bx, by, bw, bh] = KNOB_BOX[look]
  const drag = useRef<{ x: number; y: number; acc: number; moved: boolean; aside: boolean } | null>(null)
  const me = useRef({})
  const wheel = useRef(0)
  const [spin, setSpin] = useState(0)
  const turn = (detents: number, fine: boolean) => {
    setSpin((a) => a + detents * DEGREES_PER_DETENT)
    props.onTurn?.(detents, fine)
  }
  const pot = props.pot === undefined ? undefined : Math.min(1, Math.max(0, props.pot))
  const angle = pot === undefined ? spin : -POT_SWEEP / 2 + pot * POT_SWEEP

  return (
      <div
        className={`encoder look-${look} ${props.cap ? `cap-${props.cap}` : ''} ${props.className ?? ''}`}
        style={{ left: (props.x ?? 0) + bx, top: (props.y ?? 0) + by, width: bw, height: bh }}
        data-wheel
        onPointerDown={(e) => {
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, acc: 0, moved: false, aside: false }
          if (props.chord && chordDown(props.chord, me.current)) props.onChord?.()
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          // sliding sideways to the pair's other knob turns nothing
          if (props.chord && !d.moved && Math.abs(e.clientX - d.x) > 8) d.aside = true
          if (d.aside || chordDone(props.chord)) return
          d.acc += d.y - e.clientY
          d.y = e.clientY
          const { detents, rest } = takeDetents(d.acc, props.steps?.() ? LIST_DRAG_PX : DRAG_PX_PER_DETENT)
          if (detents !== 0) {
            d.acc = rest
            d.moved = true
            turn(detents, e.shiftKey)
          }
        }}
        data-chord={props.chord}
        onPointerCancel={() => {
          drag.current = null
          if (props.chord) chordUp(props.chord, me.current)
        }}
        onPointerUp={(e) => {
          const d = drag.current
          if (props.chord && d) {
            drag.current = null
            const done = chordDone(props.chord)
            chordUp(props.chord, me.current)
            if (done) return
            const over = d.moved ? null : document.elementFromPoint?.(e.clientX, e.clientY)?.closest('[data-chord]')
            if (over && over !== e.currentTarget && over.getAttribute('data-chord') === props.chord) return props.onChord?.()
            if (!d.moved && !d.aside) props.onPress?.()
            return
          }
          // pressed here, or released here while a held key waits for a knob (holdState.ts)
          if (drag.current ? !drag.current.moved : anyKeyHeld() || (props.takesSel && selKeyHeld())) props.onPress?.()
          drag.current = null
        }}
        onWheel={(e) => {
          wheel.current += -wheelPixels(e.deltaY, e.deltaMode)
          const { detents, rest } = takeDetents(wheel.current, props.steps?.() ? LIST_WHEEL_PX : WHEEL_PX_PER_DETENT)
          wheel.current = rest
          if (detents !== 0) turn(detents, e.shiftKey)
        }}
      >
        <svg width={bw} height={bh} viewBox={`${bx} ${by} ${bw} ${bh}`} aria-hidden="true">
          {look === 'deck' ? <DeckKnob turn={angle} lean={props.lean ?? 0} /> : look === 'panel' ? <PanelKnob turn={angle} /> : <Pot turn={angle} />}
        </svg>
      </div>
  )
}

/** Outline of the grip seen from above: twelve soft teeth. */
const GRIP = (() => {
  const n = 12
  const p = (deg: number, rad: number) => `${(Math.sin((deg * Math.PI) / 180) * rad).toFixed(2)} ${(-Math.cos((deg * Math.PI) / 180) * rad).toFixed(2)}`
  let path = `M${p(-8, 15.4)}`
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n
    path += `Q${p(a, 16.4)} ${p(a + 8, 15.4)}Q${p(a + 15, 13.4)} ${p(a + 22, 15.4)}`
  }
  return `${path}Z`
})()

/** How far a deck knob's cap stands above its foot in the picture, before the deck is slanted. */
const STAND = 11.5

/** A deck knob from the operator's chair: the ribbed grip widens to its foot, the cap on top faces up. */
function DeckKnob({ turn, lean }: { turn: number; lean: number }) {
  const x = lean * 0.6
  const side = `M-15.4 0L${x - 11.4} ${-STAND}A11.4 11.4 0 0 1 ${x + 11.4} ${-STAND}L15.4 0A15.4 15.4 0 0 1 -15.4 0Z`
  let rib = ''
  for (let i = 0; i < 12; i++) {
    const t = ((turn + 15 + i * 30) * Math.PI) / 180
    const [s, c] = [Math.sin(t), Math.cos(t)]
    if (c > -0.2) rib += `M${(x + s * 11.2).toFixed(1)} ${(c * 11.2 - STAND).toFixed(1)}L${(s * 15).toFixed(1)} ${(c * 15).toFixed(1)}`
  }
  return (
    <>
      <ellipse cx={lean < 0 ? 7 : -7} cy={4} rx={20} ry={18} fill="url(#cl5k-shade)" />
      <g className="encoder-cap" style={{ '--turn': `${turn}deg` } as CSSProperties}>
        <path d={GRIP} transform={`rotate(${turn})`} className="k-grip" />
        <path d={side} fill="url(#cl5k-body)" />
        <path d={rib} className="k-rib-dark" />
        <path d={rib} transform="translate(1.6 0)" className="k-rib" />
        <path d={GRIP} transform={`translate(${x} ${-STAND}) rotate(${turn}) scale(.76)`} className="k-grip-top" />
      </g>
      <circle cx={x} cy={-STAND} r={9.8} className="k-cap" />
      <circle cx={x} cy={-STAND} r={9.8} fill="url(#cl5k-dish)" />
      <circle cx={x} cy={-STAND + 0.4} r={7.4} fill="url(#cl5k-hollow)" />
    </>
  )
}

/** Ribs of a knob seen from the front, `turn` degrees round. */
function ribs(turn: number): string {
  let path = ''
  for (let i = 0; i < 11; i++) {
    const t = (((turn % 360) + (i * 360) / 11) * Math.PI) / 180
    const [sx, c] = [Math.sin(t), Math.cos(t)]
    if (c < 0.05) continue
    path += `M${(sx * 10.6).toFixed(1)} ${(2.4 + c * 7.4).toFixed(1)}L${(sx * 11.6).toFixed(1)} ${(8.6 + c * 7).toFixed(1)}L${(sx * 13.6).toFixed(1)} ${(15.4 + c * 7).toFixed(1)}`
  }
  return path
}

/** Outline round the lower part of a panel knob, `drop` below its cap: the flutes show as waves that turn. */
function skirt(turn: number, drop: number): string {
  let path = `M-10.4 -1C-11.6 4 -14.4 ${8 + drop * 0.3} -14.8 ${15 + drop}`
  for (let i = 0; i <= 36; i++) {
    const t = Math.PI - (i * Math.PI) / 36
    const wave = 1 + (drop ? 0 : 0.02 * Math.cos(11 * (t - (turn * Math.PI) / 180)))
    path += `L${(Math.cos(t) * 14.9 * wave).toFixed(1)} ${(16 + drop + Math.sin(t) * 9.6 * wave).toFixed(1)}`
  }
  return `${path}L14.8 ${15 + drop}C14.4 ${8 + drop * 0.3} 11.6 4 10.4 -1Z`
}

/** A knob on the raised panel: (0, 0) is its coloured cap, the ribbed black grip widens to its coloured foot. */
function PanelKnob({ turn }: { turn: number }) {
  return (
    <>
      <ellipse cx={2.4} cy={19} rx={20} ry={15} fill="url(#cl5k-shade)" />
      <path d={skirt(0, 2)} className="k-ring" />
      <path d={skirt(turn, 0)} fill="url(#cl5k-body)" />
      <g className="encoder-cap" style={{ '--turn': `${turn}deg` } as CSSProperties}>
        <path d={ribs(turn + 9)} className="k-rib-dark" />
        <path d={ribs(turn)} className="k-rib" />
        <path d={GRIP} transform={`rotate(${turn}) scale(.735)`} className="k-crown" />
      </g>
      <path d={skirt(turn, 0)} fill="url(#cl5k-fall)" />
      <circle r={9.6} className="k-cap" />
      <circle r={9.6} fill="url(#cl5k-dish)" />
      <circle cy={0.5} r={7.4} fill="url(#cl5k-hollow)" />
      <path d="M-7.6 5.4A9.3 9.3 0 0 0 7.6 5.4" className="k-lip" />
    </>
  )
}

/** A pot: smooth black, standing on the deck, its line at the value. */
function Pot({ turn }: { turn: number }) {
  return (
    <>
      <ellipse cx={-3} cy={4} rx={19} ry={18} fill="url(#cl5k-shade)" />
      <path d="M-14.4 0L-12.6 -8A12.6 12.6 0 0 1 12.6 -8L14.4 0A14.4 14.4 0 0 1 -14.4 0Z" fill="url(#cl5k-body)" />
      <g transform="translate(0 -8)">
        <circle r={12.6} className="k-dial" />
        <circle r={11} fill="url(#cl5k-dial-top)" />
        <g className="encoder-cap" style={{ transform: `rotate(${turn}deg)` }}>
          <path d="M0 -12V-1" className="k-pointer" />
        </g>
      </g>
    </>
  )
}

/** Shading shared by every knob, key and fader cap; drawn once with the console. */
export const ControlDefs = memo(function ControlDefs() {
  const stops = (list: [number, string, number?][]) => list.map(([o, c, op]) => <stop key={o} offset={o} stopColor={c} stopOpacity={op ?? 1} />)
  return (
    <svg className="control-defs" width={0} height={0} aria-hidden="true">
      <defs>
        <radialGradient id="cl5k-shade">{stops([[0.45, '#000', 0.55], [1, '#000', 0]])}</radialGradient>
        <radialGradient id="cl5k-cone" cx="0.5" cy="0.4">{stops([[0.6, '#0b0b0b'], [1, '#0b0b0b', 0]])}</radialGradient>
        {/* a dished cap under the photo's light: bright far rim, shaded hollow, bright near slope, dark near rim */}
        <radialGradient id="cl5k-dish" cx="0.5" cy="0.46" r="0.56">{stops([[0, '#fff', 0], [0.62, '#fff', 0.02], [0.78, '#fff', 0.24], [0.88, '#fff', 0.1], [0.95, '#000', 0.25], [1, '#000', 0.5]])}</radialGradient>
        <linearGradient id="cl5k-hollow" x1="0.42" y1="0" x2="0.58" y2="1">{stops([[0, '#000', 0.1], [0.2, '#000', 0.22], [0.5, '#000', 0.04], [0.72, '#fff', 0.14], [0.9, '#fff', 0.2], [1, '#fff', 0]])}</linearGradient>
        <linearGradient id="cl5k-fall" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#000', 0.55], [0.45, '#000', 0.05], [0.8, '#fff', 0.03], [1, '#000', 0.4]])}</linearGradient>
        <radialGradient id="cl5k-dial-top" cx="0.4" cy="0.3">{stops([[0, '#454545'], [0.7, '#2a2a2a'], [1, '#1b1b1b']])}</radialGradient>
        <linearGradient id="cl5k-body">{stops([[0, '#2c2c2c'], [0.08, '#0c0c0c'], [0.22, '#1a1a1a'], [0.34, '#080808'], [0.52, '#1d1d1d'], [0.66, '#080808'], [0.86, '#191919'], [0.95, '#0a0a0a'], [1, '#323232']])}</linearGradient>
        <linearGradient id="cl5k-fader" x1="0" y1="0" x2="0" y2="1">
          {stops([[0, '#8a8a8a'], [0.03, '#e6e6e6'], [0.1, '#d2d2d2'], [0.18, '#a8a8a8'], [0.3, '#bdbdbd'], [0.42, '#b0b0b0'], [0.5, '#a2a2a2'], [0.54, '#e2e2e2'], [0.66, '#f4f4f4'], [0.78, '#dcdcdc'], [0.86, '#c4c4c4'], [0.93, '#dadada'], [1, '#777']])}
        </linearGradient>
        <clipPath id="cl5k-fader-clip"><rect x={1.6} y={1} width={FADER_CAP_W - 3.2} height={FADER_CAP_H - 2} /></clipPath>
        <radialGradient id="cl5k-chrome-dark">{stops([[0, '#3a3a3a', 0.62], [0.5, '#444', 0.4], [1, '#555', 0]])}</radialGradient>
        <radialGradient id="cl5k-chrome-light">{stops([[0, '#fff', 0.75], [1, '#fff', 0]])}</radialGradient>
        <linearGradient id="cl5k-fader-side">{stops([[0, '#000', 0.42], [0.1, '#000', 0.06], [0.3, '#fff', 0.14], [0.62, '#000', 0.04], [0.9, '#fff', 0.1], [1, '#000', 0.36]])}</linearGradient>
        <linearGradient id="cl5k-fader-shade">{stops([[0, '#000', 0.75], [1, '#000', 0]])}</linearGradient>
      </defs>
    </svg>
  )
})

// ---------- Fader ----------

/** Fader steps per wheel pixel: a two-finger swipe of ~700 px runs the whole travel. */
const FADER_WHEEL_STEPS_PER_PX = 1.5

/** 100 mm motor fader (OM p56), 1024 steps (RM p299). */
export function Fader(props: {
  step: number
  onChange: (step: number) => void
  height: number
  x?: number
  y?: number
  /** The master faders carry a red line. */
  red?: boolean
  /** The cap is touched: pressed, wheeled, or reached with a held [SEL] (RM p96: stops a fade). */
  onTouch?: () => void
}) {
  const track = useRef<HTMLDivElement>(null)
  const capH = FADER_CAP_H
  const travel = props.height - capH
  const pos = props.step / FADER_TOP_STEP
  const top = (1 - pos) * travel
  const drag = useRef<{ y: number; step: number } | null>(null)

  return (
    <div className="fader" style={{ left: (props.x ?? 0) - FADER_CAP_W / 2, top: props.y ?? 0, width: FADER_CAP_W, height: props.height }}>
      {/* Only the cap is held (Mert, 10 Dec 2026): the rail takes no press, click or wheel, so a
          zoomed view scrolls and pans over it. */}
      <div ref={track} className="fader-track">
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
        >
          <FaderCap red={props.red} />
        </div>
      </div>
    </div>
  )
}

/** Polished cap: a lip at each end cut round the slot, a hollow upper half, the bright lower half, the line. */
const FaderCap = memo(function FaderCap({ red }: { red?: boolean }) {
  const [w, h] = [FADER_CAP_W, FADER_CAP_H]
  const shape = `M.4 1Q1.4 0 2.6 .8L7.4 3.6Q${w / 2} 9.4 ${w - 7.4} 3.6L${w - 2.6} .8Q${w - 1.2} 0 ${w - 0.4} 1Q${w - 2} ${h / 2} ${w - 0.4} ${h - 1}Q${w - 1.2} ${h} ${w - 2.6} ${h - 0.8}L${w - 7.4} ${h - 4}Q${w / 2} ${h - 10} 7.4 ${h - 4}L2.6 ${h - 0.8}Q1.4 ${h} .4 ${h - 1}Q2 ${h / 2} .4 1Z`
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`M${w - 1.6} 3L${w + 9} 9V${h + 2}L${w - 1.6} ${h - 1}Z`} fill="url(#cl5k-fader-shade)" />
      <path d={`M3 3Q${w / 2} -3 ${w - 3} 3V9H3ZM3 ${h - 9}H${w - 3}V${h - 3}Q${w / 2} ${h + 4} 3 ${h - 3}Z`} fill="#151515" fillOpacity={0.85} />
      {/* its front, seen because the deck slants */}
      <path d={`M.6 ${h - 1.4}L1.6 ${h + 5}Q2 ${h + 6} 3.4 ${h + 5.4}L7.4 ${h + 2.6}Q${w / 2} ${h - 3.4} ${w - 7.4} ${h + 2.6}L${w - 3.4} ${h + 5.4}Q${w - 2} ${h + 6} ${w - 1.6} ${h + 5}L${w - 0.6} ${h - 1.4}L${w - 7.4} ${h - 4}Q${w / 2} ${h - 10} 7.4 ${h - 4}Z`} fill="#6b6b6b" stroke="#1c1c1c" strokeWidth={0.8} />
      <path d={shape} fill="url(#cl5k-fader)" stroke="#3a3a3a" strokeWidth={0.6} />
      <path d={shape} fill="url(#cl5k-fader-side)" />
      <g clipPath="url(#cl5k-fader-clip)">
        <ellipse cx={11} cy={19.6} rx={14} ry={4.4} fill="url(#cl5k-chrome-dark)" />
        <ellipse cx={25} cy={13.6} rx={11} ry={3.8} fill="url(#cl5k-chrome-dark)" />
        <ellipse cx={17} cy={24} rx={15} ry={3.4} fill="url(#cl5k-chrome-light)" />
        <ellipse cx={5.6} cy={28} rx={8} ry={3.4} fill="url(#cl5k-chrome-dark)" />
        <ellipse cx={27} cy={35} rx={9} ry={5} fill="url(#cl5k-chrome-dark)" opacity={0.35} />
        <ellipse cx={13} cy={40} rx={13} ry={7} fill="url(#cl5k-chrome-light)" />
        <ellipse cx={w / 2} cy={h - 10.4} rx={16} ry={1.7} fill="url(#cl5k-chrome-dark)" />
      </g>
      <path d={`M1.8 ${h / 2 + 0.5}H${w - 1.8}`} stroke={red ? '#bd7a72' : '#3f3f3f'} strokeWidth={red ? 1.8 : 1.5} />
    </svg>
  )
})

// ---------- LED meter ----------

/** Channel strip meter LEDs (their scale is printed on the strip): OVER, -6, -12, -18, -30, -60 (OM p10, p11). */
const STRIP_METER_POINTS = ['OVER', '-6', '-12', '-18', '-30', '-60']

export function StripMeter(props: { levelDb?: number }) {
  const thresholds = [0, -6, -12, -18, -30, -60]
  const lvl = props.levelDb ?? -Infinity
  return (
    <div className="strip-meter">
      {STRIP_METER_POINTS.map((p, i) => (
        <div key={p} className={`led ${lvl >= thresholds[i] ? (i === 0 ? 'led-red' : 'led-green') : ''}`} />
      ))}
    </div>
  )
}
