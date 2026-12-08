// The site's own switches, under the source player in both views (not part of the CL5, like the
// source player): CONSOLE / STAGE view (decision 35), what the computer's speakers play, PHONES or
// STAGE (decision 34), and the PHONES LEVEL and TALKBACK LEVEL knobs. Those knobs are on the
// console's front panel under the armrest (OM p16), which the top view does not show, so they sit
// here. The info box says what the box is for (Mert, 5 Oct 2026).

import { useState } from 'react'
import { About } from './About'
import { Encoder } from './panel/controls'
import { useStage } from './stageStore'
import { PHONES_LEVEL_MAX, TALKBACK_LEVEL_MAX } from '../model/stage'

/** Knob position per detent; Shift turns finer (decision 4). */
const STEP = 0.2
const FINE = 0.05

function Segment<T extends string>(props: { label: string; value: T; options: T[]; onPick: (v: T) => void; className: string }) {
  return (
    <div className={`bar-group ${props.className}`}>
      <div className="bar-label">{props.label}</div>
      <div className="bar-seg">
        {props.options.map((o) => (
          <button key={o} type="button" className={props.value === o ? 'on' : ''} onClick={() => props.onPick(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}

function Info({ onClose }: { onClose: () => void }) {
  return (
    <div className="bar-info">
      <button type="button" className="bar-info-close" onClick={onClose}>
        ✕
      </button>
      <div className="bar-info-title">STAGE AND LISTENING</div>
      <p>This box is not part of the CL5. Like the source player, it belongs to this site: a real console has a stage in front of it, a browser does not.</p>
      <p>
        <b>VIEW</b> switches between the console and the virtual stage. The sound keeps running in both.
      </p>
      <p>
        <b>STAGE</b> shows the PA and subs at the front corners of the stage, side fills, four wedges and two in-ear mixes, the Rio3224-D OUTPUT jacks on stage,
        and at FOH the CL5 OMNI OUT jacks and the engineer's own TONMEISTER IEM: send it whatever you want to hear. To plug a cable, press a speaker input, then a jack. Press a plug to pull it out. A speaker plays only when every
        link of the chain works: console output, OUTPUT PORT, Dante and the Rio OUTPUT PATCH (for Rio jacks), the jack and the cable.
      </p>
      <p>
        <b>SPEAKERS PLAY</b> picks what your computer plays. PHONES is the console's headphone output: the MONITOR source, or the cue while a [CUE] key is on.
        STAGE is the sum of the stage speakers whose listen switch (headphone icon) is on: left speakers on the left, right ones on the right, wedges in the
        middle, in-ears in stereo. Subs play only the lows, like real powered subwoofers.
      </p>
      <p>
        <b>PHONES LEVEL</b> is the headphone level knob on the front edge of a real CL5, under the armrest. It does not change STAGE.
      </p>
      <p>
        <b>TALKBACK LEVEL</b> is the gain knob of the TALKBACK mic jack next to it. Your computer's microphone is the mic plugged into that jack: the browser
        asks for it the first time talkback is turned on. Use headphones, or the speakers can feed back into the mic, as on a real stage.
      </p>
    </div>
  )
}

export function SiteBar() {
  const view = useStage((s) => s.view)
  const hear = useStage((s) => s.stage.hear)
  const level = useStage((s) => s.stage.phonesLevel)
  const tbLevel = useStage((s) => s.stage.talkbackLevel)
  const [info, setInfo] = useState(false)
  const [about, setAbout] = useState(false)
  const { setView, setHear, setPhonesLevel, setTalkbackLevel } = useStage.getState()
  // Reads the store on every detent: several wheel detents can arrive between two renders
  const turner = (key: 'phonesLevel' | 'talkbackLevel', max: number, set: (v: number) => void) => (d: number, fine: boolean) =>
    set(Math.round(Math.min(max, Math.max(0, useStage.getState().stage[key] + d * (fine ? FINE : STEP))) * 100) / 100)
  return (
    <div className="site-bar">
      {info && <Info onClose={() => setInfo(false)} />}
      <Segment className="bar-view" label="VIEW" value={view} options={['CONSOLE', 'STAGE']} onPick={setView} />
      <Segment className="bar-hear" label="SPEAKERS PLAY" value={hear} options={['PHONES', 'STAGE']} onPick={setHear} />
      <button type="button" className={`bar-info-btn ${info ? 'on' : ''}`} onClick={() => setInfo(!info)} aria-label="Stage info">
        i
      </button>
      {/* The front-panel knobs on a second row */}
      <div className="bar-break" />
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
