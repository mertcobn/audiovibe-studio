// The whole CL5 top panel, scaled to fit the browser window (desktop only).

import { useStore } from './store'
import { useEffect, useState } from 'react'
import { BlockA, BlockC, CentralogicBankKeys, CentralogicStrips, MasterSection } from './panel/Blocks'
import { Body } from './panel/Body'
import { brightnessVars } from './panel/brightness'
import { ControlDefs } from './panel/controls'
import { CANVAS_H, CANVAS_W, DECK_END, HINGE_Y, SCREEN, SLANT } from './panel/geo'
import { MeterSection, SceneMemorySection, SelectedChannelSection, UserDefinedKeys, UserDefinedKnobs } from './panel/Sections'
import { TouchScreen } from './screen/TouchScreen'
import { SourcePlayer } from './SourcePlayer'

/**
 * The operator's view (Mert, 20 and 26 Dec 2026): the raised panel as in Yamaha's front photo, the fader deck as
 * in the overhead photo but seen at a slant, every part at its measured place, size and colour (panel/geo.ts). All of it is SVG:
 * Body draws what never moves, the controls stand over it.
 */
export { CANVAS_H, CANVAS_W }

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

/**
 * `scale` given: drawn at that scale (audiovibe studio passes 1 and fits the tab itself); otherwise fitted to the window.
 * `player: false` hides the source player: in audiovibe studio the panel plays the source.
 */
export function Console(props: { scale?: number; player?: boolean }) {
  const fitted = useFitScale()
  const scale = props.scale ?? fitted
  const locked = useStore((s) => s.surface.locked)
  // BRIGHTNESS bank A or B (RM p224)
  const bright = useStore((s) => s.console.system.brightness[s.surface.userKeys.brightnessB ? 1 : 0])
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
            ...brightnessVars(bright),
          }}
        >
          {/* CONSOLE LOCK (RM p210): a cover over every control; the touch screen, MONITOR LEVEL and the source player stay above it */}
          {locked && <div className="lock-cover" />}
          <Body />
          <ControlDefs />
          <SelectedChannelSection />
          <div className="display-frame" style={{ left: SCREEN.x, top: SCREEN.y, width: SCREEN.w, height: SCREEN.h }}>
            <div className="screen-fit" style={{ transform: `scale(${SCREEN.w / 840}, ${SCREEN.h / 628})` }}>
              <TouchScreen />
            </div>
          </div>
          <UserDefinedKnobs />
          <MeterSection />
          {/* the fader deck: placed flat, seen at a slant (geo.ts SLANT) */}
          <div className="deck" style={{ transformOrigin: `0 ${HINGE_Y}px`, transform: `scaleY(${SLANT})` }}>
            {locked && <div className="lock-cover" style={{ width: CANVAS_W, top: HINGE_Y, bottom: 'auto', height: DECK_END - HINGE_Y }} />}
            <BlockA />
            <CentralogicStrips />
            <SceneMemorySection />
            <CentralogicBankKeys />
            <UserDefinedKeys />
            <BlockC />
            <MasterSection />
          </div>
          {props.player !== false && <div className="left-col"><SourcePlayer /></div>}
        </div>
      </div>
    </div>
    </div>
  )
}
