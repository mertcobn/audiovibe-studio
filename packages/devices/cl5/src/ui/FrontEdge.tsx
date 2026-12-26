// The console's front edge under the armrest (OM p16, Front Panel): PHONES LEVEL knob, PHONES Out
// jack, TALKBACK jack and TALKBACK LEVEL knob, left to right. Both knobs are analog pots with end
// stops. The computer's microphone is the mic plugged into the TALKBACK jack (Mert's decision; the
// browser asks for it the first time talkback is turned on).

import { Encoder } from './panel/controls'
import { CANVAS_H, CANVAS_W } from './panel/geo'
import { T } from './panel/Print'
import { useFrontPanel } from './frontPanelStore'
import { PHONES_LEVEL_MAX, TALKBACK_LEVEL_MAX } from '../model/frontPanel'

/** Knob position per detent; Shift turns finer (decision 4). */
const STEP = 0.2
const FINE = 0.05

type Key = 'phonesLevel' | 'talkbackLevel'

/** Reads the store on every detent: several wheel detents can arrive between two renders. */
function turner(key: Key, max: number, set: (v: number) => void) {
  return (d: number, fine: boolean) => set(Math.round(Math.min(max, Math.max(0, useFrontPanel.getState().panel[key] + d * (fine ? FINE : STEP))) * 100) / 100)
}

const KNOB_Y = 1569
/** Ticks printed round a pot, those the knob leaves in sight. */
const ticks = (x: number) =>
  [-120, -105, -90, -75, -60, 60, 75, 90, 105, 120].map((a) => {
    const [s, c] = [Math.sin((a * Math.PI) / 180), -Math.cos((a * Math.PI) / 180)]
    return `M${(x + s * 20).toFixed(1)} ${(KNOB_Y - 12 + c * 20).toFixed(1)}L${(x + s * 23).toFixed(1)} ${(KNOB_Y - 12 + c * 23).toFixed(1)}`
  }).join('')
/** U-shaped line of a group, its name let into the bottom. */
const frame = (x0: number, x1: number, n0: number, n1: number) => `M${x0} 1530V1566Q${x0} 1571 ${x0 + 5} 1571H${n0}M${n1} 1571H${x1 - 5}Q${x1} 1571 ${x1} 1566V1530`

/** The front plate under the arm rest as in the front photo: PHONES at the left, TALKBACK at the right. */
function Plate() {
  return (
    <svg className="fe-plate" width={CANVAS_W} height={CANVAS_H} viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`} aria-hidden="true">
      <defs>
        <linearGradient id="cl5fe-plate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d0d0d" /><stop offset="0.3" stopColor="#1b1b1b" /><stop offset="1" stopColor="#262626" />
        </linearGradient>
      </defs>
      <path d="M1380 1528H1996V1570Q1996 1578 1988 1578H1388Q1380 1578 1380 1570Z" fill="url(#cl5fe-plate)" />
      <path d="M1390 1577.4H1986" stroke="#4c4c4c" strokeWidth={1.2} />
      {[1396, 1976].map((x) => <path key={x} d={`M${x - 6} 1528H${x + 6}V1576Q${x + 6} 1589 ${x} 1589Q${x - 6} 1589 ${x - 6} 1576Z`} fill="#161616" stroke="#3b3b3b" strokeWidth={0.8} />)}
      <path d={frame(1414, 1670, 1516, 1568) + frame(1704, 1960, 1800, 1864)} className="fe-line" />
      <path d={ticks(1484) + ticks(1894)} className="fe-line" />
      {/* the 1/4" phone jack and the TALKBACK XLR with its latch, half under the arm rest */}
      <path d="M1564 1528H1602V1532Q1602 1551 1583 1551Q1564 1551 1564 1532Z" fill="#8b8b8b" stroke="#111" />
      <path d="M1569 1528H1597V1531Q1597 1545 1583 1545Q1569 1545 1569 1531Z" fill="#141414" />
      <circle cx={1583} cy={1531} r={6} fill="#020202" />
      <path d="M1750 1528H1832V1530Q1832 1562 1791 1562Q1750 1562 1750 1530Z" fill="#101010" stroke="#3a3a3a" />
      <path d="M1758 1528H1824Q1822 1555 1791 1555Q1760 1555 1758 1528Z" fill="#060606" />
      <path d="M1776 1534h5v5h-5zM1801 1534h5v5h-5zM1788 1544h5v5h-5z" fill="#2c2c2c" />
      <path d="M1745 1528H1767Q1767 1542 1756 1542Q1745 1542 1745 1528Z" fill="#77777a" />
      <T x={1542} y={1570.6} s={8.4} c="print fe-print">PHONES</T>
      <T x={1832} y={1570.6} s={8.4} c="print fe-print">TALKBACK</T>
      {[1484, 1894].map((x) => (
        <g key={x}>
          <T x={x - 27} y={1562} s={8.4} c="print fe-print">0</T>
          <T x={x + 29} y={1562} s={8.4} c="print fe-print">10</T>
        </g>
      ))}
    </svg>
  )
}

export function FrontEdge() {
  const phones = useFrontPanel((s) => s.panel.phonesLevel)
  const talkback = useFrontPanel((s) => s.panel.talkbackLevel)
  const { setPhonesLevel, setTalkbackLevel } = useFrontPanel.getState()
  return (
    <div className="front-edge" aria-label="Front Panel">
      <Plate />
      <div className="fe-item fe-knob">
        <Encoder look="edge" x={1484} y={KNOB_Y} pot={phones / PHONES_LEVEL_MAX} onTurn={turner('phonesLevel', PHONES_LEVEL_MAX, setPhonesLevel)} />
      </div>
      <div className="fe-item fe-knob">
        <Encoder look="edge" x={1894} y={KNOB_Y} pot={talkback / TALKBACK_LEVEL_MAX} onTurn={turner('talkbackLevel', TALKBACK_LEVEL_MAX, setTalkbackLevel)} />
      </div>
    </div>
  )
}
