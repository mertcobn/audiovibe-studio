// The site's own bar beside the console: the PHONES LEVEL and TALKBACK LEVEL knobs. They are on the
// console's front panel under the armrest (OM p16), which the top view does not show, so they sit
// here. The stage, the speakers and what the computer plays belong to the panel (audiovibe studio).

import { useState } from 'react'
import { About } from './About'
import './siteBar.css'
import { Encoder } from './panel/controls'
import { useFrontPanel } from './frontPanelStore'
import { PHONES_LEVEL_MAX, TALKBACK_LEVEL_MAX } from '../model/frontPanel'

/** Knob position per detent; Shift turns finer (decision 4). */
const STEP = 0.2
const FINE = 0.05

function Info({ onClose }: { onClose: () => void }) {
  return (
    <div className="bar-info">
      <button type="button" className="bar-info-close" onClick={onClose}>
        ✕
      </button>
      <div className="bar-info-title">FRONT PANEL</div>
      <p>
        <b>PHONES LEVEL</b> is the headphone level knob on the front edge of a real CL5, under the armrest.
      </p>
      <p>
        <b>TALKBACK LEVEL</b> is the gain knob of the TALKBACK mic jack next to it. Your computer's microphone is the mic plugged into that jack: the browser
        asks for it the first time talkback is turned on. Use headphones, or the speakers can feed back into the mic, as on a real stage.
      </p>
    </div>
  )
}

export function SiteBar() {
  const level = useFrontPanel((s) => s.panel.phonesLevel)
  const tbLevel = useFrontPanel((s) => s.panel.talkbackLevel)
  const [info, setInfo] = useState(false)
  const [about, setAbout] = useState(false)
  const { setPhonesLevel, setTalkbackLevel } = useFrontPanel.getState()
  // Reads the store on every detent: several wheel detents can arrive between two renders
  const turner = (key: 'phonesLevel' | 'talkbackLevel', max: number, set: (v: number) => void) => (d: number, fine: boolean) =>
    set(Math.round(Math.min(max, Math.max(0, useFrontPanel.getState().panel[key] + d * (fine ? FINE : STEP))) * 100) / 100)
  return (
    <div className="site-bar">
      {info && <Info onClose={() => setInfo(false)} />}
      <button type="button" className={`bar-info-btn ${info ? 'on' : ''}`} onClick={() => setInfo(!info)} aria-label="Front panel info">
        i
      </button>
      <div className="bar-group bar-phones">
        <div className="bar-label">PHONES LEVEL</div>
        <Encoder size={34} angle={-135 + (level / PHONES_LEVEL_MAX) * 270} onTurn={turner('phonesLevel', PHONES_LEVEL_MAX, setPhonesLevel)} label={level.toFixed(1)} />
      </div>
      <div className="bar-group bar-tblevel">
        <div className="bar-label">TALKBACK LEVEL</div>
        <Encoder size={34} angle={-135 + (tbLevel / TALKBACK_LEVEL_MAX) * 270} onTurn={turner('talkbackLevel', TALKBACK_LEVEL_MAX, setTalkbackLevel)} label={tbLevel.toFixed(1)} />
      </div>
      {/* What the site is, what it leaves out and how to play it with a mouse (About.tsx) */}
      <button type="button" className={`bar-about-btn ${about ? 'on' : ''}`} onClick={() => setAbout(true)}>
        ABOUT
      </button>
      {about && <About onClose={() => setAbout(false)} />}
    </div>
  )
}
