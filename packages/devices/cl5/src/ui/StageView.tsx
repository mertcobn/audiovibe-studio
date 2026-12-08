// The virtual stage and its connection panel (plan §3.4, decision 35), laid out like a real show
// seen from above: the stage deck with the Rio3224-D stage box upstage, side fills, in-ear packs and
// wedges on it; PA tops and subs ground stacked at the front corners; FOH out in the audience with
// the CL5's OMNI OUT jacks and the engineer's own TONMEISTER IEM. Press a speaker's input to pick up its cable (it follows the mouse),
// then press a jack to plug it, or drag the cable from the input onto a jack; press a plug to pull
// it out. The listen switch next to each speaker
// adds it to what the computer plays in STAGE mode. Not part of the CL5.
// Drawn on the same 2546×1300 canvas as the console; every position is a canvas pixel.

import { useStore } from 'zustand'
import { useEffect, useState, type PointerEvent } from 'react'
import { omniOutMeters, rioOutMeters } from '../audio/engine'
import { OMNI_JACKS, RIO_JACKS, SPEAKERS, type Speaker } from '../model/stage'
import { useStage } from './stageStore'
import { SourcePlayer } from './SourcePlayer'
import { SiteBar } from './SiteBar'
import './stage.css'

const CANVAS_W = 2546
const CARD_W = 180
const CARD_H = 236
const IEM_W = 220

/** Top-left corner of each speaker card. */
const PLACE: Record<string, [number, number]> = {
  PAL: [580, 250],
  SUBL: [580, 500],
  PAR: [2350, 250],
  SUBR: [2350, 500],
  SFL: [800, 260],
  SFR: [2130, 260],
  IEM1: [1180, 240],
  IEM2: [1700, 240],
  W1: [1010, 490],
  W2: [1290, 490],
  W3: [1570, 490],
  W4: [1850, 490],
  // At FOH, next to the CL5 (decision 46)
  TM: [1880, 1010],
}

/** Cable colour family of a speaker. */
const family = (sp: Speaker) => (sp.sub ? 'sub' : sp.id.startsWith('PA') ? 'pa' : sp.id.startsWith('SF') ? 'sf' : sp.place === 'ST' ? 'iem' : 'wedge')

const cardWidth = (sp: Speaker) => (sp.inputs.length > 1 ? IEM_W : CARD_W)

/** Centre of a speaker input socket. */
function inputPoint(sp: Speaker, k: number): [number, number] {
  const [x, y] = PLACE[sp.id]
  const dx = sp.inputs.length > 1 ? (k === 0 ? -48 : 48) : 0
  return [x + cardWidth(sp) / 2 + dx, y + CARD_H - 34]
}

/** Rio3224-D stage box upstage; its jacks face downstage. */
const RIO_PLATE = { left: 820, top: 36, width: 1470, height: 160 }
const RIO_JACK_Y = 150
const rioX = (n: number) => 880 + (n - 1) * 90
/** CL5 OMNI OUT at FOH; its jacks face the stage. */
const OMNI_PLATE = { left: 1270, top: 950, width: 560, height: 160 }
const OMNI_JACK_Y = 1000
const omniX = (n: number) => 1320 + (n - 1) * 66

function jackPoint(jack: string): [number, number] {
  const n = Number(/\d+$/.exec(jack)![0])
  return jack.startsWith('RIO') ? [rioX(n), RIO_JACK_Y] : [omniX(n), OMNI_JACK_Y]
}

/** Signal present at a jack, for a powered speaker's SIGNAL lamp. TODO(verify): lamp threshold. */
const SIGNAL_DB = -60

function useJackLevel(jack: string | null): boolean {
  const rio = useStore(rioOutMeters, (s) => (jack?.startsWith('RIO') ? (s.levels[Number(jack.slice(3)) - 1] ?? -Infinity) : -Infinity) > SIGNAL_DB)
  const omni = useStore(omniOutMeters, (s) => (jack?.startsWith('OMNIOUT') ? (s.levels[Number(jack.slice(7)) - 1] ?? -Infinity) : -Infinity) > SIGNAL_DB)
  return rio || omni
}

function SignalLamp({ sp }: { sp: Speaker }) {
  const cables = useStage((s) => s.stage.cables)
  const a = useJackLevel(cables[sp.inputs[0]])
  const b = useJackLevel(sp.inputs[1] ? cables[sp.inputs[1]] : null)
  return (
    <div className="spk-sig">
      <span className={`spk-led ${a || b ? 'lit' : ''}`} />
      SIGNAL
    </div>
  )
}

function SpeakerIcon({ sp }: { sp: Speaker }) {
  if (sp.place === 'ST')
    return (
      <svg className="spk-icon" viewBox="0 0 80 60">
        <rect x="22" y="6" width="36" height="46" rx="5" />
        <circle cx="40" cy="20" r="5" />
        <path d="M10 56 C 4 40, 4 30, 14 26 M70 56 C 76 40, 76 30, 66 26" fill="none" />
      </svg>
    )
  if (sp.sub)
    return (
      <svg className="spk-icon" viewBox="0 0 80 60">
        <rect x="12" y="4" width="56" height="52" rx="3" />
        <circle cx="40" cy="30" r="19" />
        <circle cx="40" cy="30" r="6" />
      </svg>
    )
  if (sp.place === 'C')
    return (
      <svg className="spk-icon" viewBox="0 0 80 60">
        <path d="M6 54 L22 10 L74 22 L74 54 Z" />
        <circle cx="46" cy="36" r="11" />
      </svg>
    )
  return (
    <svg className="spk-icon" viewBox="0 0 80 60">
      <rect x="22" y="2" width="36" height="56" rx="3" />
      <circle cx="40" cy="38" r="12" />
      <circle cx="40" cy="14" r="5" />
    </svg>
  )
}

function SpeakerCard({ sp }: { sp: Speaker }) {
  const [x, y] = PLACE[sp.id]
  const listen = useStage((s) => s.stage.listen[sp.id])
  const cables = useStage((s) => s.stage.cables)
  const picked = useStage((s) => s.picked)
  const { toggleListen, pickInput } = useStage.getState()
  return (
    <div className={`spk spk-${family(sp)}`} data-speaker={sp.id} style={{ left: x, top: y, width: cardWidth(sp), height: CARD_H }}>
      <div className="spk-name">{sp.name}</div>
      <SpeakerIcon sp={sp} />
      <div className="spk-row">
        <SignalLamp sp={sp} />
        <button type="button" className={`spk-listen ${listen ? 'on' : ''}`} onClick={() => toggleListen(sp.id)} aria-label={`Listen ${sp.name}`}>
          <svg viewBox="0 0 24 24">
            <path d="M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z" />
          </svg>
        </button>
      </div>
      {sp.inputs.map((input, k) => (
        <button
          key={input}
          type="button"
          className={`spk-in ${picked === input ? 'picked' : ''} ${cables[input] ? 'plugged' : ''}`}
          data-input={input}
          style={{ left: inputPoint(sp, k)[0] - x }}
          onPointerDown={(e) => {
            // Press picks the cable up (or puts it down again); dragging it onto a jack plugs it (StageView onPointerUp)
            const was = useStage.getState().picked === input
            pickInput(input)
            drag = was ? null : { x: e.clientX, y: e.clientY }
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <span className="spk-in-label">{sp.inputs.length > 1 ? (k === 0 ? 'L' : 'R') : 'IN'}</span>
        </button>
      ))}
    </div>
  )
}

function Jack({ jack, n }: { jack: string; n: number }) {
  const [x, y] = jackPoint(jack)
  const used = useStage((s) => Object.values(s.stage.cables).includes(jack))
  const picking = useStage((s) => s.picked !== null)
  return (
    <button
      type="button"
      className={`jack ${jack.startsWith('RIO') ? 'jack-rio' : 'jack-omni'} ${used ? 'used' : ''} ${picking ? 'target' : ''}`}
      data-jack={jack}
      style={{ left: x, top: y }}
      onClick={(e) => {
        e.stopPropagation()
        useStage.getState().pressJack(jack)
      }}
    >
      <span className="jack-num">{n}</span>
    </button>
  )
}

/** A cable lying on the floor: it leaves the speaker socket downwards and enters the jack from its open side. */
function cablePath([x1, y1]: [number, number], [x2, y2]: [number, number], jackFacesDown: boolean | null): string {
  const out = 110
  const into = jackFacesDown === null ? 0 : jackFacesDown ? 140 : -140
  return `M${x1} ${y1} C${x1} ${y1 + out}, ${x2} ${y2 + into}, ${x2} ${y2}`
}

const speakerOf = (input: string) => SPEAKERS.find((sp) => sp.inputs.includes(input))!

/** Where a drag from a speaker input started (screen pixels); null when no drag is under way. */
let drag: { x: number; y: number } | null = null
/** Screen pixels a press must move to count as a drag rather than a click. */
const DRAG_PX = 8

/** Plugged cables, drawn over the speakers and plates so both plugs show (Mert, 6 Oct 2026). */
function Cables() {
  const cables = useStage((s) => s.stage.cables)
  return (
    <svg className="cables" width={CANVAS_W} height={1300}>
      {SPEAKERS.flatMap((sp) =>
        sp.inputs.map((input, k) => {
          const jack = cables[input]
          if (!jack) return null
          const from = inputPoint(sp, k)
          const to = jackPoint(jack)
          return (
            <g key={input} data-cable={input}>
              <path className={`cable cable-${family(sp)}`} d={cablePath(from, to, jack.startsWith('RIO'))} />
              <circle className={`plug plug-${family(sp)}`} cx={from[0]} cy={from[1]} r={11} />
              <circle className={`plug plug-${family(sp)}`} cx={to[0]} cy={to[1]} r={13} />
            </g>
          )
        }),
      )}
    </svg>
  )
}

/** The cable in your hand: from the picked speaker input to the mouse. */
function LooseCable({ at }: { at: [number, number] | null }) {
  const picked = useStage((s) => s.picked)
  if (!picked || !at) return null
  const sp = speakerOf(picked)
  const from = inputPoint(sp, sp.inputs.indexOf(picked))
  return (
    <svg className="cables loose" width={CANVAS_W} height={1300}>
      <path className={`cable cable-${family(sp)}`} d={cablePath(from, at, null)} />
      <circle className={`plug plug-${family(sp)}`} cx={at[0]} cy={at[1]} r={13} />
    </svg>
  )
}

export function StageView() {
  const picked = useStage((s) => s.picked)
  const [mouse, setMouse] = useState<[number, number] | null>(null)
  // Escape puts a picked-up cable down.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useStage.setState({ picked: null })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!picked) return
    // Canvas pixels from screen pixels: the canvas is scaled to the window (Console.tsx)
    const r = e.currentTarget.getBoundingClientRect()
    const k = r.width / CANVAS_W
    setMouse([(e.clientX - r.left) / k, (e.clientY - r.top) / k])
  }
  return (
    <div
      className={`stage-view ${picked ? 'picking' : ''}`}
      onPointerMove={onMove}
      onPointerDownCapture={(e) => {
        // Where the hand is when it picks a cable up
        const r = e.currentTarget.getBoundingClientRect()
        const k = r.width / CANVAS_W
        setMouse([(e.clientX - r.left) / k, (e.clientY - r.top) / k])
      }}
      onPointerUp={(e) => {
        // The end of a drag from a speaker input: plug into the jack under the pointer, or put the cable down
        const d = drag
        drag = null
        if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_PX) return
        const jack = (e.target as HTMLElement).closest('[data-jack]')?.getAttribute('data-jack')
        if (jack) useStage.getState().pressJack(jack)
        else useStage.setState({ picked: null })
      }}
      onClick={() => useStage.setState({ picked: null })}
    >
      <div className="left-col stage-left" onClick={(e) => e.stopPropagation()}>
        <div className="stage-left-spacer" />
        <SourcePlayer />
        <SiteBar />
      </div>
      <div className="audience">
        <span className="area-label">AUDIENCE</span>
      </div>
      <div className="stage-floor">
        <span className="area-label">STAGE</span>
      </div>
      <div className="foh">
        <span className="area-label">FOH</span>
        <div className="foh-console">CL5</div>
      </div>
      {SPEAKERS.map((sp) => (
        <SpeakerCard key={sp.id} sp={sp} />
      ))}
      <div className="plate" style={RIO_PLATE}>
        <div className="plate-title">Rio3224-D · OUTPUT</div>
      </div>
      <div className="plate plate-omni" style={OMNI_PLATE}>
        <div className="plate-title">CL5 · OMNI OUT</div>
      </div>
      {OMNI_JACKS.map((j, i) => (
        <Jack key={j} jack={j} n={i + 1} />
      ))}
      {RIO_JACKS.map((j, i) => (
        <Jack key={j} jack={j} n={i + 1} />
      ))}
      <Cables />
      <LooseCable at={picked ? mouse : null} />
    </div>
  )
}
