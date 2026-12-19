// DM7 top panel (OM p14, RM p34-36), drawn 1:1 in the top photo's pixels at half scale
// (foto-ust.jpg 4000 px: product box x 333…3666, y 849…3150 → the 1668 × 1152 canvas).
// Left bay: CH 1-12 under the OVERVIEW screen; centre bay: CH 13-24 under SELECTED CHANNEL VIEW;
// right bay A-D: MIX 1, MON A, ST A, ST B under the 7" utility screen. Screens are static pictures.

import { useState, useSyncExternalStore } from 'react'
import { produce, type Draft } from 'immer'
import { dm7Live } from '../live'
import { DM7_CANVAS as C } from '../layout'
import { createDm7State, OFF_DB, type Dm7State } from '../model/state'
import { CentreScreen, OverviewScreen, UtilityScreen } from './Screens'

export interface Dm7FrontProps {
  label: string
  state?: Dm7State
  onStateChange?: (state: Dm7State) => void
}

const PITCH = 43.35
const BAYS = { l: { x0: 134.6, first: 0 }, c: { x0: 777.3, first: 12 } } as const
const RIGHT_X = [1417, 1460.4, 1503.8, 1547.2]
const RIGHT = ['A', 'B', 'C', 'D']
const RIGHT_ARC = ['#fefefe', '#7eb1fb', '#00efaf', '#ff998f']
/** Knob ring colours of CH 13-24 (photo). */
const CENTRE_ARC = ['#ff6d67', '#ff6c72', '#ff6c6f', '#ff9692', '#ff9793', '#fb9c87', '#fcf259', '#fcf160', '#fcf05e', '#00eeae', '#07eaaf', '#01efae']

/** The fader scale printed beside every slot: dB → y (measured on the photo). */
const SCALE: [number, number, string][] = [
  [10, 782, '10'], [5, 807, '5'], [0, 831, '0'], [-5, 856, '5'], [-10, 880, '10'], [-20, 903.5, '20'],
  [-30, 927, '30'], [-40, 950.5, '40'], [-50, 962, '50'], [-60, 973.5, '60'], [OFF_DB, 983.5, '∞'],
]
const MINOR = [794.5, 819, 843.5, 868, 891.7, 915.2, 938.7]

export function faderY(db: number): number {
  if (db >= 10) return 782
  for (let i = 1; i < SCALE.length; i++) {
    const [d1, y1] = SCALE[i]
    const [d0, y0] = SCALE[i - 1]
    if (db >= d1) return y1 + ((db - d1) / (d0 - d1)) * (y0 - y1)
  }
  return 983.5
}

function Knob({ x, arc }: { x: number; arc: string }) {
  return (
    <g>
      <path d={`M${x - 10} 576 Q${x} 572 ${x + 10} 576 L${x + 9} 583 Q${x} 580 ${x - 9} 583 Z`} fill={arc} />
      <circle cx={x} cy={560} r={14} className="dm7-knob-skirt" />
      <circle cx={x} cy={560} r={12.5} className="dm7-knob-ridge" />
      <circle cx={x} cy={558.5} r={9} className="dm7-knob-cap" />
      <rect x={x - 1} y={546} width={2} height={6} className="dm7-knob-dot" />
    </g>
  )
}

function Key({ id, x, y, w, h, text, on, kind, onClick }: { id?: string; x: number; y: number; w: number; h: number; text: string; on?: boolean; kind: 'sel' | 'cue' | 'on' | 'sq'; onClick?: () => void }) {
  return (
    <g data-key={id} className={`dm7-key dm7-key-${kind}${on ? ' is-on' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined}>
      <rect x={x - w / 2 - 2.5} y={y - h / 2 - 2.5} width={w + 5} height={h + 5} rx={2} className="dm7-key-well" />
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.5} className="dm7-key-face" />
      {text ? <text x={x} y={y + h * 0.2} className="dm7-key-text">{text}</text> : <rect x={x - 2.5} y={y - 2.5} width={5} height={5} className="dm7-key-led" />}
    </g>
  )
}

function Fader({ x, db }: { x: number; db: number }) {
  const y = faderY(db)
  return (
    <g>
      {SCALE.map(([, ty, t]) => (
        <g key={ty}>
          <line x1={x - 17} y1={ty} x2={x + 10} y2={ty} className="dm7-tick" />
          <text x={x + 17} y={ty + 2.4} className="dm7-scale">{t}</text>
        </g>
      ))}
      {MINOR.map((ty) => <line key={ty} x1={x - 13} y1={ty} x2={x + 9} y2={ty} className="dm7-tick-minor" />)}
      <rect x={x - 3} y={769} width={6} height={230} rx={3} className="dm7-slot" />
      <g className="dm7-cap" transform={`translate(${x} ${y})`}>
        <path d="M-14 -27 Q0 -23 14 -27 L13 -2 Q0 1 -13 -2 Z" className="dm7-cap-top" />
        <path d="M-13 2 Q0 -1 13 2 L14 27 Q0 23 -14 27 Z" className="dm7-cap-bottom" />
        <rect x={-14} y={-1.3} width={28} height={2.6} className="dm7-cap-line" />
      </g>
    </g>
  )
}

/** The touch-and-turn knob, SHIFT, USER DEFINED KEYS with its three displays and keys 1-6 (dx: bay offset). */
function Centre({ dx, ring, keys }: { dx: number; ring: boolean; keys: [string, string, string, string][] }) {
  const x = 681.5 + dx
  return (
    <g>
      <rect x={x - 34} y={520} width={66} height={36} rx={5} className="dm7-tt-plate" />
      <circle cx={x} cy={536} r={17} className={ring ? 'dm7-tt-ring is-red' : 'dm7-tt-ring'} />
      <circle cx={x} cy={536} r={13} className="dm7-tt-knob" />
      <circle cx={x} cy={534} r={7} className="dm7-tt-cap" />
      <text x={x} y={587} className="dm7-print">SHIFT</text>
      <Key x={x} y={600} w={22} h={16} text="" kind="sq" />
      <text x={x} y={630} className="dm7-print">USER DEFINED KEYS</text>
      <rect x={x - 40} y={634} width={79} height={26} rx={2} className="dm7-bankbox" />
      <text x={x - 24} y={650} className="dm7-print">BANK</text>
      <Key x={x + 1} y={647} w={22} h={16} text="" kind="sq" on />
      {keys.map((k, i) => {
        const y = 686 + i * 125.5
        return (
          <g key={i}>
            <rect x={x - 40} y={y} width={81} height={48} rx={2} className="dm7-udk-frame" />
            {[0, 1].map((s) => (
              <g key={s}>
                <rect x={x - 38 + s * 40} y={y + 2} width={37} height={33} className={k[s * 2] === '→' ? 'dm7-udk is-alt' : 'dm7-udk'} />
                <text x={x - 19.5 + s * 40} y={y + 13} className="dm7-udk-small">{k[s * 2]}</text>
                <text x={x - 19.5 + s * 40} y={y + 28} className="dm7-udk-big">
                  {k[s * 2 + 1].split('|')[0]}
                  <tspan className="dm7-udk-sub">{k[s * 2 + 1].split('|')[1] ?? ''}</tspan>
                </text>
                <rect x={x - 37 + s * 40} y={y + 39} width={35} height={6} rx={1} className={dx === 0 && i === 2 && s === 1 ? 'dm7-udk-bar is-off' : 'dm7-udk-bar'} />
              </g>
            ))}
            {i < 2 && <line x1={x - 40} y1={y + 109} x2={x + 41} y2={y + 109} className="dm7-sep" />}
            <line x1={x} y1={y + 56} x2={x} y2={y + 88} className="dm7-sep" />
            <text x={x - 20} y={y + 60} className="dm7-print">{i * 2 + 1}</text>
            <text x={x + 21} y={y + 60} className="dm7-print">{i * 2 + 2}</text>
            <Key x={x - 20} y={y + 74} w={22} h={16} text="" kind="sq" on={dx === 0 && i === 0} />
            <Key x={x + 21} y={y + 74} w={22} h={16} text="" kind="sq" />
          </g>
        )
      })}
    </g>
  )
}

/** The key column beside a big screen. */
function SideKeys({ x }: { x: number }) {
  const rows: [string[], number, boolean?][] = [
    [['HOME'], 237], [['FADER BANK', 'IN'], 279, true], [['OUT'], 307], [['DCA/DAW'], 331],
    [['CUSTOM'], 356], [['SENDS ON', 'FADER'], 396], [['ENCODER', 'MODE'], 432],
  ]
  return (
    <g>
      {rows.map(([lines, y, on]) => (
        <g key={y}>
          {lines.map((t, i) => <text key={t} x={x} y={y - 9.5 - (lines.length - 1 - i) * 7.5} className="dm7-print">{t}</text>)}
          <Key x={x} y={y} w={19} h={11} text="" kind="sq" on={on} />
        </g>
      ))}
    </g>
  )
}

export function Dm7Front({ label, state: given, onStateChange }: Dm7FrontProps) {
  const [own, setOwn] = useState(createDm7State)
  const state = given ?? own
  const set = (next: Dm7State) => {
    if (!given) setOwn(next)
    onStateChange?.(next)
  }
  const select = (ch: number) => set({ ...state, ui: { ...state.ui, selected: ch } })
  const edit = (fn: (d: Draft<Dm7State>) => void) => set(produce(state, fn))
  // Rio UNIT IDs on the Dante network, for what the PATCH screen names (DANTE n or OMNI n)
  const units = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().units)

  const strips = (bay: 'l' | 'c') => {
    const { x0, first } = BAYS[bay]
    return Array.from({ length: 12 }, (_, i) => {
      const x = x0 + i * PITCH
      const ch = first + i
      const c = state.channels[ch]
      return (
        <g key={`${bay}${i}`}>
          <rect x={x - PITCH / 2} y={512} width={PITCH} height={536} className={i % 2 ? 'dm7-strip is-dark' : 'dm7-strip'} />
          <text x={x} y={485} className="dm7-num">{i + 1}</text>
          <Knob x={x} arc={bay === 'l' ? '#fefefe' : CENTRE_ARC[i]} />
          <Key id={`sel-${bay}-${i + 1}`} x={x} y={614} w={33} h={20} text="SEL" kind="sel" on={state.ui.selected === ch} onClick={() => select(ch)} />
          <Key x={x} y={651} w={24} h={16} text="CUE" kind="cue" />
          <Key x={x} y={690.5} w={33} h={19} text="ON" kind="on" on={!c.mute} />
          <Fader x={x} db={c.fader} />
          <text x={x} y={1031} className="dm7-num">{i + 1}</text>
        </g>
      )
    })
  }
  const busDb = [state.mixes[0].fader, state.mixes[0].fader, state.stereo.fader, state.mono.fader]
  return (
    <svg className="dm7-root" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7`}>
      <defs>
        <linearGradient id="dm7-hump" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#444" />
          <stop offset="0.85" stopColor="#484848" />
          <stop offset="1" stopColor="#3d3d3d" />
        </linearGradient>
        <linearGradient id="dm7-capg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8d8d8d" />
          <stop offset="0.25" stopColor="#f2f2f2" />
          <stop offset="0.7" stopColor="#d8d8d8" />
          <stop offset="1" stopColor="#7c7c7c" />
        </linearGradient>
        <linearGradient id="dm7-arm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#232323" />
          <stop offset="0.1" stopColor="#303030" />
          <stop offset="0.9" stopColor="#2e2e2e" />
          <stop offset="1" stopColor="#1c1c1c" />
        </linearGradient>
      </defs>
      {/* rear connector latches peeking over the top edge (the rear panel seen from above, mirrored) */}
      {[118, 168, 218, 268, 318, 368, 418, 468, 566, 616, 666, 716, 766, 816, 866, 906, 993, 1043, 1093, 1143, 1193, 1243, 1293, 1343].map((x) => (
        <rect key={x} x={x - 14} y={8} width={28} height={10} rx={2} className="dm7-peek" />
      ))}
      {/* chassis: black sides, sloping top, face, bays, arm rest */}
      <path d="M6 40 Q6 8 38 8 H1630 Q1662 8 1662 40 V1132 Q1662 1150 1644 1150 H24 Q6 1150 6 1132 Z" className="dm7-body" />
      <path d="M20 44 Q20 16 48 16 H1620 Q1648 16 1648 44 V206 H20 Z" fill="url(#dm7-hump)" />
      <rect x={34} y={206} width={1600} height={262} className="dm7-face" />
      <rect x={34} y={468} width={1600} height={30} className="dm7-numrow" />
      <rect x={34} y={498} width={1600} height={14} className="dm7-rail" />
      <rect x={34} y={512} width={1600} height={538} className="dm7-deck" />
      <rect x={30} y={1050} width={1608} height={96} rx={6} fill="url(#dm7-arm)" />

      {/* screens with their bezels and key columns */}
      <rect x={77} y={210} width={571} height={256} rx={4} className="dm7-bezel" />
      <OverviewScreen x={88} y={218} />
      <rect x={737} y={210} width={556} height={256} rx={4} className="dm7-bezel" />
      <CentreScreen x={745} y={218} state={state} units={units} edit={edit} />
      <rect x={1388} y={226} width={214} height={240} rx={4} className="dm7-bezel" />
      <UtilityScreen x={1397} y={235} />
      <SideKeys x={682} />
      <SideKeys x={1333} />
      <text x={681.5} y={485} className="dm7-print">TOUCH AND TURN</text>
      <text x={1325} y={485} className="dm7-print">TOUCH AND TURN</text>

      {/* bays */}
      {strips('l')}
      {strips('c')}
      {RIGHT_X.map((x, i) => (
        <g key={`r${i}`}>
          <rect x={x - PITCH / 2} y={512} width={PITCH} height={536} className={i % 2 ? 'dm7-strip is-dark' : 'dm7-strip'} />
          <text x={x} y={485} className="dm7-num">{RIGHT[i]}</text>
          <Knob x={x} arc={RIGHT_ARC[i]} />
          <Key x={x} y={614} w={33} h={20} text="SEL" kind="sel" />
          <Key x={x} y={651} w={24} h={16} text="CUE" kind="cue" />
          <Key x={x} y={690.5} w={33} h={19} text="ON" kind="on" on />
          <Fader x={x} db={busDb[i]} />
          <text x={x} y={1031} className="dm7-num">{RIGHT[i]}</text>
        </g>
      ))}
      <Centre dx={0} ring={false} keys={[['IN', '1|-12', 'IN', '13|-24'], ['IN', '25|-36', 'IN', '37|-48'], ['IN', '49|-60', '→', '61-120']]} />
      <Centre dx={643.5} ring keys={[['SENDS ON', 'MIX 1', 'SENDS ON', 'MIX 2'], ['TALKBACK', 'LATCH', 'MUTE', 'ON'], ['SCENE', 'RECALL', 'SCENE', 'INC']]} />
    </svg>
  )
}
