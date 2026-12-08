// The whole CL5 top panel, scaled to fit the browser window (desktop only).
// Section placement follows the CL5 top panel illustration (OM p10).

import { useStore } from './store'
import { useEffect, useState } from 'react'
import { BlockA, BlockC, CentralogicBankKeys, CentralogicStrips, MasterSection } from './panel/Blocks'
import { MeterSection, SceneMemorySection, SelectedChannelSection, UsbConnector, UserDefinedKeys, UserDefinedKnobs } from './panel/Sections'
import { TouchScreen } from './screen/TouchScreen'
import { SourcePlayer } from './SourcePlayer'
import { SiteBar } from './SiteBar'
import { StageView } from './StageView'
import { useStage } from './stageStore'

export const CANVAS_W = 2546
export const CANVAS_H = 1300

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
 * forks in a circle and the wordmark, our own drawing. On the CL5 it sits above the touch screen
 * (OM p9 drawing); the fixed canvas has no room there (decision 5), so it stands under the meters
 * next to the model name until step 8.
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

/** "DIGITAL MIXING CONSOLE CL5" under the output meters (OM p9 drawing). */
function ModelName() {
  return (
    <div className="model-name">
      <MakerLogo />
      <span className="model-name-text">DIGITAL MIXING CONSOLE</span>
      <ModelLogo />
    </div>
  )
}

/** `scale` given: drawn at that scale (audiovibe studio passes 1 and fits the tab itself); otherwise fitted to the window. */
export function Console(props: { scale?: number }) {
  const fitted = useFitScale()
  const scale = props.scale ?? fitted
  const locked = useStore((s) => s.surface.locked)
  const view = useStage((s) => s.view)
  return (
    <div className="cl5-root">
    <div className="viewport">
      {/* The console and the stage share one canvas; the source player and the site bar sit in the left column of both (decision 35) */}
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
            display: view === 'CONSOLE' ? undefined : 'none',
          }}
        >
          {/* CONSOLE LOCK (RM p210): a cover over every control; the touch screen, MONITOR LEVEL and the source player stay above it */}
          {locked && <div className="lock-cover" />}
          <div className="row-top">
            <div className="left-col">
              <div className="grille">
                <ModelLogo />
              </div>
              {/* Mounted in one view at a time: the stage view has its own (StageView.tsx) */}
              {view === 'CONSOLE' && <SourcePlayer />}
              {view === 'CONSOLE' && <SiteBar />}
            </div>
            <SelectedChannelSection />
            <div className="display-frame">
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
        </div>
        {view === 'STAGE' && <StageView />}
      </div>
    </div>
    </div>
  )
}
