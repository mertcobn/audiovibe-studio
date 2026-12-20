// The whole CL5 top panel, scaled to fit the browser window (desktop only).
// Section placement follows the CL5 top panel illustration (OM p10).

import { useStore } from './store'
import { useEffect, useState } from 'react'
import { BlockA, BlockC, CentralogicBankKeys, CentralogicStrips, MasterSection } from './panel/Blocks'
import { MeterSection, SceneMemorySection, SelectedChannelSection, UsbConnector, UserDefinedKeys, UserDefinedKnobs } from './panel/Sections'
import { TouchScreen } from './screen/TouchScreen'
import { SourcePlayer } from './SourcePlayer'
import { FrontEdge } from './FrontEdge'

/**
 * The operator's view from in front of the console, like the DM7 (Mert, 20 Dec 2026), after Yamaha's front
 * photo of the CL5 (project files cl5-aci/cl5-on-yamaha.jpg): the raised panel stands in its housing with
 * silver trims on both sides, the fader section's side walls flare out toward the operator, and the thick
 * arm rest closes it at the front. Like the DM7, the panel itself keeps its straight layout (every control
 * keeps its size and place); only the body around it is drawn in that view (ConsoleBody).
 */
export const SHELL_SIDE = 80
export const SHELL_TOP = 46
const PANEL_W = 2546
const ARMREST_H = 110
const FRONT_EDGE_H = 70
/** The panel inside the body. */
export const CANVAS_W = PANEL_W + 2 * SHELL_SIDE
/** Housing top + top panel 1300 + the YAMAHA band over the screen 24 + armrest + front edge. */
export const CANVAS_H = SHELL_TOP + 1324 + ARMREST_H + FRONT_EDGE_H
/** Where the raised panel meets the fader section, and where the fader section ends. */
const HINGE_Y = SHELL_TOP + 664
const DECK_END = CANVAS_H - ARMREST_H - FRONT_EDGE_H

/** The body around the panel (CL5 front photo): housing, silver trims, flaring side walls, arm rest. */
function ConsoleBody() {
  const W = CANVAS_W
  const s = SHELL_SIDE
  const wall = (x0: number, x1: number, xf: number) =>
    `M${x0} ${HINGE_Y - 20}L${x1} ${HINGE_Y - 20}L${x1} ${DECK_END + 4}L${xf} ${DECK_END + 4}Z`
  return (
    <svg className="cl5-body" width={W} height={CANVAS_H} viewBox={`0 0 ${W} ${CANVAS_H}`} aria-hidden="true">
      <defs>
        <linearGradient id="cl5b-housing" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3c3d40" />
          <stop offset="0.012" stopColor="#252629" />
          <stop offset="1" stopColor="#1e1f22" />
        </linearGradient>
        <linearGradient id="cl5b-trim" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#55575b" />
          <stop offset="0.4" stopColor="#d9dbde" />
          <stop offset="0.7" stopColor="#a4a6aa" />
          <stop offset="1" stopColor="#3d3f43" />
        </linearGradient>
        <linearGradient id="cl5b-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#202124" />
          <stop offset="1" stopColor="#2a2b2e" />
        </linearGradient>
        <linearGradient id="cl5b-arm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6a6b6e" />
          <stop offset="0.04" stopColor="#3c3d40" />
          <stop offset="0.34" stopColor="#2e2f31" />
          <stop offset="0.4" stopColor="#141415" />
          <stop offset="0.9" stopColor="#0a0a0b" />
          <stop offset="1" stopColor="#030303" />
        </linearGradient>
      </defs>
      {/* the raised panel's housing: rounded top corners, full width of the panel plus the trims */}
      <path
        d={`M${s - 40} ${HINGE_Y}V40Q${s - 40} 4 ${s - 4} 4H${W - s + 4}Q${W - s + 40} 4 ${W - s + 40} 40V${HINGE_Y}Z`}
        fill="url(#cl5b-housing)"
      />
      {/* silver trims down both sides of the housing */}
      <path d={`M${s - 40} ${HINGE_Y}V40Q${s - 40} 8 ${s - 16} 6L${s - 30} 40V${HINGE_Y}Z`} fill="url(#cl5b-trim)" />
      <path d={`M${W - s + 40} ${HINGE_Y}V40Q${W - s + 40} 8 ${W - s + 16} 6L${W - s + 30} 40V${HINGE_Y}Z`} fill="url(#cl5b-trim)" />
      {/* the fader section's side walls flare out toward the operator, the silver edge along them */}
      <path d={wall(s - 40, s, 4)} fill="url(#cl5b-wall)" />
      <path d={wall(W - s + 40, W - s, W - 4)} fill="url(#cl5b-wall)" />
      <path d={`M${s - 35} ${HINGE_Y - 20}L${7} ${DECK_END + 4}`} className="cl5b-edge" />
      <path d={`M${W - s + 35} ${HINGE_Y - 20}L${W - 7} ${DECK_END + 4}`} className="cl5b-edge" />
      {/* the arm rest: its padded top lit from above, the tall black front face */}
      <path
        d={`M0 ${DECK_END + 10}Q0 ${DECK_END} 12 ${DECK_END}H${W - 12}Q${W} ${DECK_END} ${W} ${DECK_END + 10}V${DECK_END + ARMREST_H - 36}Q${W} ${DECK_END + ARMREST_H} ${W - 40} ${DECK_END + ARMREST_H}H40Q0 ${DECK_END + ARMREST_H} 0 ${DECK_END + ARMREST_H - 36}Z`}
        fill="url(#cl5b-arm)"
      />
    </svg>
  )
}

function useFitScale(): number {
  const calc = () => Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H)
  const [scale, setScale] = useState(calc)
  useEffect(() => {
    const onResize = () => setScale(calc())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return scale
}

/** "CL5" lettering on the left grille, traced from the top panel drawing (OM p10). */
function ModelLogo() {
  return (
    <svg className="model-logo" viewBox="0 0 525 84" aria-label="CL5">
      <path d="M160,0 H20 Q0,0 0,20 V64 Q0,84 20,84 H160 V70 H44 Q38,70 38,64 V20 Q38,14 44,14 H160 Z" />
      <path d="M175,0 H213 V70 H345 V84 H195 Q175,84 175,64 Z" />
      <path d="M525,0 V14 H396 V36 H505 Q525,36 525,56 V64 Q525,84 505,84 H358 V70 H481 Q487,70 487,64 V56 Q487,50 481,50 H378 Q358,50 358,30 V20 Q358,0 378,0 Z" />
    </svg>
  )
}

/**
 * Maker logo (Mert, 12th session: "Yamaha logosu kullan"): the emblem of three crossed tuning
 * forks in a circle and the wordmark, our own drawing. It sits on the screen's frame, above the
 * touch screen (OM p10 drawing).
 */
function MakerLogo() {
  const fork = (r: number) => (
    <g key={r} transform={`rotate(${r} 12 12)`}>
      <path d="M12 3.2 V12" strokeWidth="1.6" />
      <path d="M10.2 3.2 V7 Q10.2 8.6 12 8.6 Q13.8 8.6 13.8 7 V3.2" fill="none" strokeWidth="1" />
    </g>
  )
  return (
    <div className="maker-logo" aria-label="YAMAHA">
      <svg viewBox="0 0 24 24" className="maker-emblem">
        <circle cx="12" cy="12" r="10.6" fill="none" strokeWidth="1.4" />
        {[0, 120, 240].map(fork)}
      </svg>
      <span className="maker-word">YAMAHA</span>
    </div>
  )
}

/** Room for the housing's top edge over the raised panel (drawn by ConsoleBody). */
function RearTop() {
  return <div className="rear-top" aria-hidden="true" />
}

/** "DIGITAL MIXING CONSOLE CL5" under the output meters (OM p9 drawing). */
function ModelName() {
  return (
    <div className="model-name">
      <span className="model-name-text">DIGITAL MIXING CONSOLE</span>
      <ModelLogo />
    </div>
  )
}

/**
 * `scale` given: drawn at that scale (audiovibe studio passes 1 and fits the tab itself); otherwise fitted to the window.
 * `player: false` hides the source player: in audiovibe studio the panel plays the source.
 */
export function Console(props: { scale?: number; player?: boolean }) {
  const fitted = useFitScale()
  const scale = props.scale ?? fitted
  const locked = useStore((s) => s.surface.locked)
  return (
    <div className="cl5-root">
    <div className="viewport">
      <div
        className="canvas-stack"
        style={{
          width: CANVAS_W,
          height: CANVAS_H,
          transform: `scale(${scale})`,
        }}
      >
        <div
          className={`console ${locked ? 'locked' : ''}`}
          style={{
            width: CANVAS_W,
            height: CANVAS_H,
          }}
        >
          {/* CONSOLE LOCK (RM p210): a cover over every control; the touch screen, MONITOR LEVEL, the front edge and the source player stay above it */}
          {locked && <div className="lock-cover" />}
          <ConsoleBody />
          <RearTop />
          <div className="row-top">
            <div className="left-col">
              <div className={`grille ${props.player === false ? 'tall' : ''}`}>
                <ModelLogo />
                {/* the book holder's lip along the bottom of the grille (OM p10 drawing) */}
                <div className="book-holder" />
              </div>
              {props.player !== false && <SourcePlayer />}
            </div>
            <SelectedChannelSection />
            <div className="display-frame">
              <MakerLogo />
              <TouchScreen />
            </div>
            <UserDefinedKnobs />
            <div className="top-right">
              <MeterSection />
              <ModelName />
              <UsbConnector />
            </div>
          </div>
          <div className="row-bottom">
            <BlockA />
            <CentralogicStrips />
            <div className="center-col">
              <SceneMemorySection />
              <div className="center-lower">
                <CentralogicBankKeys />
                <UserDefinedKeys />
              </div>
            </div>
            <BlockC />
            <MasterSection />
          </div>
          <div className="armrest" />
          <FrontEdge />
        </div>
      </div>
    </div>
    </div>
  )
}
