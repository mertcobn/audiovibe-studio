// X32 rear panel (rear photo, UM p17-18): drawn in the pixels of Behringer's rear photo (2000 wide) and
// scaled onto the canvas; every place, size and tone is measured there, light and shadow included.
// Audio jacks take cables (the panel owns them; the view draws the plugs and reports clicks); the
// digital connectors (AES50, ULTRANET, AES/EBU, MIDI, remote, card) are drawn only.

import type { JackState } from '@audiovibe/device-kit'
import { Defs, Ids, Plug } from '@audiovibe/device-kit/ui'
import { memo, useId } from 'react'
import { X32_REAR_CANVAS as C, jackName } from '../layout'
import { BEHRINGER_REAR, CARD_XUSB } from './logos'
import { T } from './panel/T'

const S = C.width / 2000
/** Radius of an XLR and of a phone jack. */
const R = 24
const TRS = 14.6

export interface X32RearProps {
  label: string
  jacks?: Record<string, JackState>
  selected?: string | null
  onJack?: (id: string) => void
}

const range = (from: number, to: number) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => (from < to ? from + i : from - i))
const ROW = [378, 436, 494, 552, 610, 668, 726, 784]
const IN_A = [887, 945, 1003, 1061, 1119, 1177, 1235, 1293]
const IN_B = [1396, 1454, 1512, 1570, 1628, 1686, 1744, 1802]
const AUX_X = [1428.3, 1569.7, 1627.6, 1685.5, 1743.5, 1801.4]

/** Every jack: id, centre, kind. */
const JACKS: { id: string; x: number; y: number; kind: 'xlrf' | 'xlrm' | 'trs' }[] = [
  { id: 'MONR', x: 192.6, y: 213.3, kind: 'xlrm' },
  { id: 'MONL', x: 250.6, y: 213.3, kind: 'xlrm' },
  ...range(8, 1).map((n, i) => ({ id: `OUT${n}`, x: ROW[i], y: 213, kind: 'xlrm' as const })),
  ...range(16, 9).map((n, i) => ({ id: `OUT${n}`, x: ROW[i], y: 300, kind: 'xlrm' as const })),
  ...range(16, 9).map((n, i) => ({ id: `IN${n}`, x: IN_A[i], y: 212.8, kind: 'xlrf' as const })),
  ...range(8, 1).map((n, i) => ({ id: `IN${n}`, x: IN_B[i], y: 212.8, kind: 'xlrf' as const })),
  ...range(32, 25).map((n, i) => ({ id: `IN${n}`, x: IN_A[i], y: 299.4, kind: 'xlrf' as const })),
  ...range(24, 17).map((n, i) => ({ id: `IN${n}`, x: IN_B[i], y: 299.4, kind: 'xlrf' as const })),
  ...range(6, 1).map((n, i) => ({ id: `AUXIN${n}`, x: AUX_X[i], y: 366.6, kind: 'trs' as const })),
  ...range(6, 1).map((n, i) => ({ id: `AUXOUT${n}`, x: AUX_X[i], y: 409, kind: 'trs' as const })),
]

/** The mark of the housing, split into its triangle and its word, for the small print on the card. */
const MARK = BEHRINGER_REAR.split(/(?=M)/)
const TRIANGLE = MARK.filter((d) => parseFloat(d.slice(1)) < 555).join('')
const WORD = MARK.filter((d) => parseFloat(d.slice(1)) >= 555).join('')

/** A cross-head screw. */
const Screw = ({ x, y, r = 5.6 }: { x: number; y: number; r?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r + 1} cy={0.6} fill="#000" opacity={0.28} />
    <circle r={r} fill="url(#x32r-screw)" />
    <path d={`M${-r * 0.44} ${-r * 0.3}L${r * 0.44} ${r * 0.3}M${-r * 0.3} ${r * 0.44}L${r * 0.3} ${-r * 0.44}`} stroke="#131312" strokeWidth={r * 0.24} strokeLinecap="round" />
  </g>
)

/** The flange of a D-type connector with its two screws. */
const Flange = ({ x, y }: { x: number; y: number }) => (
  <>
    <Screw x={x - 22} y={y - 21.6} /><Screw x={x + 22} y={y + 22.4} />
    <circle cx={x} cy={y + 0.8} r={R + 1.6} fill="#000" opacity={0.35} />
    <circle cx={x} cy={y} r={R + 0.4} fill="url(#x32r-flange)" stroke="#191918" strokeWidth={1.5} />
  </>
)

/** The metal PUSH tab over a female XLR or an etherCON. */
const PushTab = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-6.4 -10.6H6.4L5.6 -6.6H-5.6Z" fill="#b5b3af" />
    <path d="M-8 -21.4Q0 -24.4 8 -21.4Q11.6 -20 11.6 -15.6Q11.4 -10.6 7.6 -9H-7.6Q-11.4 -10.6 -11.6 -15.6Q-11.6 -20 -8 -21.4Z" transform="translate(0 -1)" fill="url(#x32r-tab)" stroke="#8a8884" strokeWidth={0.5} />
    <T x={0} y={-16.4} s={7} k={1.15} c="x32-t is-pushed">PUSH</T>
  </g>
)

/** A jack at the origin of its place. */
function Jack({ x, y, kind }: { x: number; y: number; kind: 'xlrf' | 'xlrm' | 'trs' }) {
  if (kind === 'trs') {
    return (
      <g className="x32-trs">
        <circle cx={x} cy={y + 0.8} r={TRS + 1.2} fill="#000" opacity={0.35} />
        <circle cx={x} cy={y} r={TRS} fill="url(#x32r-nut)" />
        <circle cx={x} cy={y} r={TRS * 0.8} fill="none" stroke="#7f7a73" strokeWidth={0.9} />
        <circle cx={x} cy={y} r={TRS * 0.64} fill="url(#x32r-nut2)" />
        <circle cx={x} cy={y} r={TRS * 0.5} fill="#030303" />
      </g>
    )
  }
  if (kind === 'xlrm') {
    return (
      <g>
        <Flange x={x} y={y} />
        <circle cx={x} cy={y} r={18.6} fill="#0d0d0d" stroke="#040404" strokeWidth={1.4} />
        <path d={`M${x + 11} ${y - 14.6}L${x + 15.6} ${y - 14.2}L${x + 15} ${y - 9.6}ZM${x - 6} ${y + 16.4}H${x + 6}V${y + 18.4}H${x - 6}Z`} fill="#0b0b0b" />
        <path d={`M${x - 7} ${y - 16.8}Q${x} ${y - 19} ${x + 7} ${y - 16.8}`} fill="none" stroke="#bdbbb7" strokeWidth={0.9} opacity={0.5} />
        {[[-8.9, -0.2], [8.9, -0.2], [0, 8.8]].map(([a, b]) => <circle key={a} cx={x + a} cy={y + b} r={1.7} fill="url(#x32r-pin)" />)}
      </g>
    )
  }
  return (
    <g>
      <Flange x={x} y={y} />
      <circle cx={x} cy={y} r={22.4} fill="#070707" />
      <circle cx={x} cy={y} r={18} fill="url(#x32r-core)" />
      {[[-9, 0.4], [9, 0.4], [0, 9.4]].map(([a, b]) => <circle key={a} cx={x + a} cy={y + b} r={2.8} fill="#040404" />)}
      <PushTab x={x} y={y - 9.6} />
    </g>
  )
}

/** A printed frame with its name on a light field. */
const Frame = ({ x, y, w, h, title, s = 8.6 }: { x: number; y: number; w: number; h: number; title?: string; s?: number }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={4.4} className="x32-rear-frame" />
    {title && <path d={`M${x} ${y + 13}V${y + 4.4}Q${x} ${y} ${x + 4.4} ${y}H${x + w - 4.4}Q${x + w} ${y} ${x + w} ${y + 4.4}V${y + 13}Z`} className="x32-rear-tag" />}
    {title && <T x={x + w / 2} y={y + 6.8} s={s} k={1.08} c="x32-t is-dark">{title}</T>}
  </g>
)

/** RJ45: metal shell, the opening with its contacts. */
const Rj = ({ x, y, w, h, leds }: { x: number; y: number; w: number; h: number; leds?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-w / 2 - 1} y={-h / 2 - 1} width={w + 2} height={h + 2} rx={1.4} fill="#1c1c1b" />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={1} fill="url(#x32r-shell)" />
    <path d={`M${-w * 0.38} ${-h * 0.3}H${w * 0.38}V${h * 0.16}H${w * 0.22}V${h * 0.28}H${w * 0.12}V${h * 0.38}H${-w * 0.12}V${h * 0.28}H${-w * 0.22}V${h * 0.16}H${-w * 0.38}Z`} fill="#0a0a0a" />
    {leds && <><rect x={-w * 0.4} y={h * 0.26} width={7} height={4} fill="#58e63a" /><rect x={w * 0.4 - 7} y={h * 0.26} width={7} height={4} fill="#f6ee2c" /><path d={Array.from({ length: 8 }, (_, i) => `M${-9.4 + i * 2.7} ${-h * 0.3}V${-h * 0.1}`).join('')} stroke="#5f4a2e" strokeWidth={0.9} /></>}
  </g>
)

/** USB type B. */
const UsbB = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-14.4} y={-13} width={28.8} height={26} rx={1.6} fill="#1a1a19" />
    <rect x={-13} y={-11.6} width={26} height={23.2} rx={0.8} fill="url(#x32r-shell)" />
    <path d="M-10.6 9V-3L-6 -8.4H6L10.6 -3V9Z" fill="#0b0b0b" />
    <rect x={-5} y={-3.6} width={10} height={7.6} fill="#2b2a2a" />
    <path d="M-3 -4.4V-2.6M3 -4.4V-2.6M-3 3V4.8M3 3V4.8" stroke="#8a4a3a" strokeWidth={1.1} />
  </g>
)

const CAP = 'M98 68C88 68.4 80 70.6 73 74C62 81 54 92 47 104C34 128 25 152 19 176C9 215 2 270 2 310C2 350 7 390 14 416C17 428 26 433 38 436L69 440L96 444.6H123.4V104C122.8 92 117 86 98 68Z'
/** The lit side of the cap, up to the groove that runs round it. */
const CAP_SIDE = 'M98 68C88 68.4 80 70.6 73 74C62 81 54 92 47 104C34 128 25 152 19 176C9 215 2 270 2 310C2 350 7 390 14 416C17 428 26 433 38 436L44 436.6C38 428 35 416 33 400C29 366 26 330 28 296C30 262 33 228 37 200C41 172 48 138 57 112C64 94 78 78 98 68Z'

function EndCap() {
  return (
    <g>
      <path d={CAP} fill="url(#x32r-cap)" />
      <path d={CAP_SIDE} fill="url(#x32r-capside)" />
      <path d="M98 68C78 78 64 94 57 112C48 138 41 172 37 200C33 228 30 262 28 296C26 330 29 366 33 400C35 416 38 428 44 436.6" fill="none" stroke="#1c1c1b" strokeWidth={3} opacity={0.75} filter="url(#x32r-soft1)" />
      <path d="M92 80C80 90 72 104 67 118C58 142 51 174 46 204C41 236 38 268 37 300C36 334 38 366 42 398C44 412 48 424 56 434" fill="none" stroke="#535150" strokeWidth={5.6} opacity={0.75} filter="url(#x32r-soft1)" />
      <path d="M84 96Q104 104 123 106" fill="none" stroke="#4e4c4b" strokeWidth={14} opacity={0.4} filter="url(#x32r-soft)" />
      <path d="M50 411C72 420 100 432 122 438" fill="none" stroke="#4b4a49" strokeWidth={1.6} opacity={0.8} />
      <path d="M42 120Q36 134 36.4 148M23.4 382Q24 400 27.6 412" fill="none" stroke="#111" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M98 68.4C117 86 122.6 92 123.2 104V445" fill="none" stroke="#141413" strokeWidth={1.3} />
      <path d="M125.6 181V406" stroke="#191918" strokeWidth={3} />
    </g>
  )
}

const VENT_Y = [71.6, 75.4, 80.2, 86, 93, 100.5, 108.6]

/** Everything on the rear panel that never changes. */
const RearBody = memo(function RearBody() {
  return (
    <g>
      <defs>
        <linearGradient id="x32r-top" x1="0" y1="67" x2="0" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9a9998" /><stop offset=".025" stopColor="#8d8c8b" /><stop offset=".045" stopColor="#4c4a4a" /><stop offset=".1" stopColor="#5f5d5d" /><stop offset=".17" stopColor="#696765" /><stop offset=".27" stopColor="#646261" /><stop offset=".39" stopColor="#4f4d4c" /><stop offset=".45" stopColor="#4d4b4a" /><stop offset=".55" stopColor="#605e5d" /><stop offset=".64" stopColor="#72706f" /><stop offset=".72" stopColor="#626060" /><stop offset=".92" stopColor="#5e5c5c" /><stop offset=".94" stopColor="#323231" /><stop offset="1" stopColor="#292928" />
        </linearGradient>
        <linearGradient id="x32r-face" x1="0" y1="150" x2="0" y2="446" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5f5d5d" /><stop offset=".12" stopColor="#575454" /><stop offset=".35" stopColor="#504e4d" /><stop offset=".95" stopColor="#4a4847" /><stop offset=".965" stopColor="#343433" /><stop offset="1" stopColor="#1c1c1b" />
        </linearGradient>
        <linearGradient id="x32r-hump" x1="0" y1="0" x2="0" y2="70" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#40403f" /><stop offset=".35" stopColor="#373736" /><stop offset=".45" stopColor="#292928" /><stop offset="1" stopColor="#323231" /></linearGradient>
        <linearGradient id="x32r-humpside" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0f0f0f" stopOpacity=".5" /><stop offset=".02" stopColor="#5a5a59" stopOpacity=".45" /><stop offset=".06" stopColor="#5a5a59" stopOpacity="0" /><stop offset=".94" stopColor="#5a5a59" stopOpacity="0" /><stop offset=".98" stopColor="#5a5a59" stopOpacity=".45" /><stop offset="1" stopColor="#0f0f0f" stopOpacity=".5" /></linearGradient>
        <linearGradient id="x32r-cap" x1="0" y1="68" x2="0" y2="445" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#434241" /><stop offset=".2" stopColor="#3f3e3d" /><stop offset=".36" stopColor="#383837" /><stop offset=".62" stopColor="#2d2d2c" /><stop offset="1" stopColor="#292928" /></linearGradient>
        <linearGradient id="x32r-capside" x1="0" y1="0" x2="60" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#6e6c6b" /><stop offset=".33" stopColor="#5f5d5d" /><stop offset=".6" stopColor="#525050" /><stop offset="1" stopColor="#444342" /></linearGradient>
        <linearGradient id="x32r-chrome" x1="0" y1="8" x2="0" y2="54" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#d6d7d7" /><stop offset=".38" stopColor="#f0f1f1" /><stop offset=".42" stopColor="#8b8a89" /><stop offset=".8" stopColor="#989796" /><stop offset="1" stopColor="#7d7c7b" /></linearGradient>
        <linearGradient id="x32r-foot" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#252524" /><stop offset=".2" stopColor="#313130" /><stop offset=".4" stopColor="#222221" /><stop offset=".85" stopColor="#292928" /><stop offset="1" stopColor="#1f1f1e" /></linearGradient>
        <radialGradient id="x32r-screw" cx=".42" cy=".36" r=".7"><stop offset="0" stopColor="#4a4a49" /><stop offset=".7" stopColor="#343433" /><stop offset="1" stopColor="#1b1b1a" /></radialGradient>
        <linearGradient id="x32r-flange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#30302f" /><stop offset="1" stopColor="#3f3f3e" /></linearGradient>
        <radialGradient id="x32r-core" cy=".4"><stop offset="0" stopColor="#3b3b3a" /><stop offset="1" stopColor="#2a2a29" /></radialGradient>
        <linearGradient id="x32r-tab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e9e8e6" /><stop offset=".6" stopColor="#c9c7c4" /><stop offset="1" stopColor="#9d9b97" /></linearGradient>
        <radialGradient id="x32r-pin"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#b9b7b3" /></radialGradient>
        <linearGradient id="x32r-nut" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stopColor="#d6d1ca" /><stop offset=".3" stopColor="#938d85" /><stop offset=".55" stopColor="#c4beb6" /><stop offset="1" stopColor="#7c776f" /></linearGradient>
        <linearGradient id="x32r-nut2" x1=".8" y1="0" x2=".2" y2="1"><stop offset="0" stopColor="#8a857d" /><stop offset="1" stopColor="#d2cdc5" /></linearGradient>
        <linearGradient id="x32r-shell" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d5d2cc" /><stop offset="1" stopColor="#a5a19a" /></linearGradient>
        <radialGradient id="x32r-lit"><stop offset="0" stopColor="#ff7a70" /><stop offset=".3" stopColor="#ff2f2a" /><stop offset=".45" stopColor="#e01d1a" stopOpacity=".5" /><stop offset="1" stopColor="#c01010" stopOpacity="0" /></radialGradient>
        <pattern id="x32r-grain" width="53" height="47" patternUnits="userSpaceOnUse">
          {Array.from({ length: 420 }, (_, i) => <rect key={i} x={((i * 17.31 + ((i * i) % 97) * 0.31) % 52).toFixed(1)} y={((i * 23.77 + i * i * 0.113) % 46).toFixed(1)} width={1} height={0.8} fill={i % 2 ? '#000' : '#fff'} opacity={0.02 + ((i * 7) % 5) * 0.007} />)}
        </pattern>
        <filter id="x32r-soft1" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="1.3" /></filter>
        <filter id="x32r-soft" x="-60%" y="-10%" width="220%" height="120%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>

      {/* knobs and faders that show over the edge, the display pod */}
      <path d="M166 63.4Q177 60 188 63.4V65H183V68H172V65H166ZM276 68L277 58Q288 53 298 57L300 68Z" fill="#222221" />
      {[1045, 1221.6, 1444, 1650, 1791].map((x) => <path key={x} d={`M${x - 11.6} 68Q${x - 11.6} 61 ${x - 4} 60.4H${x + 4}Q${x + 11.6} 61 ${x + 11.6} 68Z`} fill="#262625" />)}
      <path d="M353 68.6C358 44 362 24 369 11Q374 2 388 1.8H936Q950 2 956 10C964 24 970 46 974 68.6Z" fill="url(#x32r-hump)" />
      <path d="M353 68.6C358 44 362 24 369 11Q374 2 388 1.8H936Q950 2 956 10C964 24 970 46 974 68.6Z" fill="url(#x32r-humpside)" />
      <path d="M380 2.4H944" stroke="#5a5a59" strokeWidth={1} opacity={0.7} />
      <path d={BEHRINGER_REAR} fill="#0c0c0c" transform="translate(.6 1.2)" opacity={0.6} />
      <path d={BEHRINGER_REAR} fill="url(#x32r-chrome)" />

      {/* feet */}
      {[[165, 88, 93], [1045 - 88, 88, 88], [1747, 88, 88]].map(([x, w, d]) => (
        <g key={x}>
          <rect x={x} y={440} width={d} height={x === 165 ? 48.4 : 47} rx={1.6} fill="#1d1d1c" />
          <path d={`M${x + (x > 1700 ? 4 : 0)} 440H${x + w}V491Q${x + w} 493.4 ${x + w - 2.4} 493.4H${x + (x > 1700 ? 4 : 0) + 2.4}Q${x + (x > 1700 ? 4 : 0)} 493.4 ${x + (x > 1700 ? 4 : 0)} 491Z`} fill="url(#x32r-foot)" />
        </g>
      ))}
      <path d="M364 444H374L371 448.4H367ZM595 444H605L602 448.4H598Z" fill="#141413" />

      {/* housing: the rolled top with its vents, the hinge line, the panel */}
      <path d="M98 67.4H1902C1884 84 1877 92 1876.6 104V150.4H123.4V104C122.8 92 117 86 98 67.4Z" fill="url(#x32r-top)" />
      <rect x={123.4} y={150} width={1753.2} height={295.4} fill="url(#x32r-face)" />
      <path d="M123.4 109H1876.6V438H123.4Z" fill="url(#x32r-grain)" />
      <path d="M123.4 150.2H1876.6" stroke="#0f0f0f" strokeWidth={1.4} />
      {[201, 461, 721, 981, 1241, 1501, 1761].map((x) => <path key={x} d={`M${x} 142.4V145.4H${x + 37.4}V142.4`} fill="none" stroke="#1d1d1c" strokeWidth={1} />)}
      {[208.5, 1121].flatMap((x0) => VENT_Y.map((y, i) => <path key={`${x0} ${y}`} d={Array.from({ length: 40 }, (_, k) => { const [x, ry] = [x0 + k * 17 + (i % 2 ? 0 : 8.5), [0.9, 1.4, 2, 2.6, 3.1, 3.5, 3.7][i]]; return `M${x - 3.6} ${y}a3.6 ${ry} 0 1 0 7.2 0a3.6 ${ry} 0 1 0 -7.2 0Z` }).join('')} fill="#050505" />))}
      <EndCap />
      <g transform="matrix(-1,0,0,1,2000,0)"><EndCap /></g>
      {[158.8, 399, 639.5, 879.6, 1120, 1360, 1600.6, 1841].map((x) => <Screw key={x} x={x} y={137.4} r={6} />)}

      {/* MONITOR / CONTROL ROOM OUT */}
      <Frame x={131} y={163.4} w={210.8} h={91} title="MONITOR / CONTROL ROOM OUT" />
      <T x={214.6} y={185.6} s={8.6} k={1}>R</T><T x={272.8} y={185.6} s={8.6} k={1}>L</T>
      <T x={330.4} y={192.4} s={8.6} k={1}>L</T><T x={330.8} y={234.6} s={8.6} k={1}>R</T>
      <T x={307} y={213.2} s={5.6} k={1.1}>BAL / UNBAL</T>
      <Jack x={307} y={192} kind="trs" /><Jack x={307} y={234.8} kind="trs" />

      {/* OUT 1–16: names on light fields; IN 1–32: names in frames */}
      <Frame x={346} y={164} w={469} h={169.6} />
      <Frame x={854.2} y={163.6} w={980} h={170} />
      {JACKS.filter((j) => j.kind !== 'trs' && !j.id.startsWith('MON')).map((j) => {
        const y = j.y < 250 ? 169.2 : 256.4
        return (
          <g key={j.id}>
            <rect x={j.x - 24.8} y={y - 5.8} width={49.6} height={11.6} rx={3.2} className={j.kind === 'xlrm' ? 'x32-rear-tag' : 'x32-rear-name'} />
            <T x={j.x} y={y + 0.2} s={8.4} k={1.12} c={j.kind === 'xlrm' ? 'x32-t is-dark' : 'x32-t'}>{jackName(j.id)}</T>
          </g>
        )
      })}
      <T x={378} y={267.4} s={5.8} k={1.1}>(MAIN RIGHT)</T><T x={436} y={267.4} s={5.8} k={1.1}>(MAIN LEFT)</T>
      <T x={580} y={180.6} s={5} k={1.1}>PIN 2 = HOT / PIN 3 = COLD</T><T x={580} y={267.6} s={5} k={1.1}>PIN 2 = HOT / PIN 3 = COLD</T>
      {JACKS.filter((j) => j.kind === 'xlrf').map((j) => (
        <g key={`l${j.id}`}><circle cx={j.x - 24.8} cy={j.y + 23.4} r={3} fill="#3a1412" /><circle cx={j.x - 25.2} cy={j.y + 23} r={1.6} fill="#8d3a36" /></g>
      ))}

      {/* power */}
      <path d="M208.4 293.4L236 311Q241.4 314 241.4 320V402Q241.4 408 236 411L208.4 428.4L180.4 411Q175 408 175 402V320Q175 314 180.4 311Z" fill="#000" opacity={0.35} transform="translate(0 1.4)" />
      <path d="M208.4 294L236 311.6Q240.6 314.6 240.6 320V402Q240.6 407 236 410L208.4 427.4L180.4 410Q175.8 407 175.8 402V320Q175.8 314.6 180.4 311.6Z" fill="#2c2c2b" stroke="#3f3f3e" strokeWidth={0.8} />
      <Screw x={208.2} y={303.4} r={6.4} /><Screw x={208.2} y={417.4} r={6.4} />
      <rect x={181.4} y={318} width={53.6} height={45.8} fill="#0b0b0b" /><rect x={186.6} y={326} width={43} height={32.4} fill="#1f1f1e" /><path d="M186.6 329.4H229.6M186.6 343H229.6" stroke="#3b3b3a" strokeWidth={3} opacity={0.6} />
      <rect x={207.2} y={334.4} width={2.2} height={7} fill="#fff" /><circle cx={208.3} cy={349.4} r={3.6} fill="none" stroke="#fff" strokeWidth={2} />
      <path d="M181.4 368.4H235V391L224 403.4H192.4L181.4 391Z" fill="#050505" />
      <path d="M193 377V386M223.8 377V386M208.2 386V395" stroke="#a5a29d" strokeWidth={2.4} />

      {/* the card in its slot */}
      
      <T x={519} y={351.6} s={9.4} k={1.12}>SLOT</T>
      <path d="M345 360.6H693Q704 360.6 704 372V417Q704 428.6 693 428.6H345Q335.6 428.6 335.6 417V372Q335.6 360.6 345 360.6Z" fill="#2b2b2a" stroke="#222221" strokeWidth={0.8} />
      <Screw x={346.8} y={394.4} r={6.6} /><Screw x={691.6} y={394.4} r={6.6} />
      <Frame x={360.6} y={364.6} w={317.4} h={60} title={"32-CHANNEL\u2002USB\u2002AUDIO\u2002INTERFACE"} s={9} />
      <g opacity={0.6}>{[375, 519, 663.4].map((x) => <Screw key={x} x={x} y={408} r={5} />)}</g>
      {[385.6, 652.6].map((x) => <g key={x}><circle cx={x} cy={395.6} r={6.6} fill="#8b8883" /><circle cx={x} cy={394.6} r={6.2} fill="#dedad4" /></g>)}
      <path d={TRIANGLE} transform="translate(141.4 381) scale(.53 .52)" className="x32-rear-cardlogo" /><path d={WORD} transform="translate(319.2 407.4) scale(.138 .15)" className="x32-rear-cardlogo" /><path d={CARD_XUSB} className="x32-rear-cardlogo" />
      <circle cx={538.4} cy={409.4} r={10} fill="url(#x32r-lit)" /><circle cx={538.4} cy={409.4} r={3.4} fill="#ff4a42" />
      <T x={576.6} y={382.8} s={7.6} k={1.1}>USB 2.0</T><UsbB x={576.4} y={402.4} />

      {/* REMOTE CONTROL, MIDI, AES/EBU OUT, ULTRANET, AES50 */}
      <Frame x={715.4} y={339.6} w={99.8} h={94.4} title="REMOTE CONTROL" />
      <T x={736.8} y={366} s={7.6} k={1.1}>USB</T><T x={787.4} y={366} s={7.6} k={1.1}>ETHERNET</T>
      <path d="M730 380H744M734 380L736.4 377.6H739M736.4 380L738.4 382.4H740.6" fill="none" className="x32-print-line is-thin" /><circle cx={729.6} cy={380} r={1.5} className="x32-print-fill" /><path d="M743 378.4L746 380L743 381.6Z" className="x32-print-fill" />
      <UsbB x={737.4} y={403.4} /><Rj x={787.6} y={400.6} w={36} h={31} leds />
      <circle cx={822.6} cy={406.4} r={1.4} fill="#0c0c0c" /><circle cx={948.4} cy={406.4} r={1.4} fill="#0c0c0c" />
      <Frame x={828.8} y={339.6} w={116.2} h={94.4} title="MIDI" />
      <T x={858.6} y={366} s={7.6} k={1.1}>IN</T><T x={915} y={366} s={7.6} k={1.1}>OUT</T>
      {[858.8, 915.2].map((x) => (
        <g key={x} transform={`translate(${x} 392.4)`}>
          <circle r={20} cy={0.8} fill="#000" opacity={0.3} /><circle r={19.2} fill="#8f8e8c" /><circle r={16.4} fill="#a9a8a6" /><circle r={14.6} fill="#151514" /><rect x={-3} y={-14} width={6} height={4.4} fill="#040404" />
          {[-72, -36, 0, 36, 72].map((a) => <path key={a} d="M0 6V10.6" transform={`rotate(${a})`} stroke="#5d5c5b" strokeWidth={1.8} strokeLinecap="round" />)}
        </g>
      ))}
      <Frame x={950.8} y={339.6} w={70.4} h={94.4} title="AES/EBU OUT" />
      <Jack x={985.8} y={387.6} kind="xlrm" />{[[-8.9, -0.2], [8.9, -0.2], [0, 8.8]].map(([a, b]) => <circle key={a} cx={985.8 + a} cy={387.6 + b} r={1.9} fill="#d9a878" />)}
      <Frame x={1026.8} y={339.6} w={45.4} h={94.4} title="ULTRANET" s={8} />
      <T x={1049.4} y={366} s={7} k={1}>PERSONAL</T><T x={1049.4} y={374} s={7} k={1}>MONITORING</T><Rj x={1049.4} y={400.2} w={34} h={30} />
      <Frame x={1077.8} y={339.6} w={117.8} h={94.4} title="B — AES50 — A" />
      {[1107.4, 1165.4].map((x) => (
        <g key={x}>
          <Flange x={x} y={387.4} /><circle cx={x} cy={387.4} r={22.4} fill="#070707" /><circle cx={x} cy={387.4} r={18.4} fill="url(#x32r-core)" />
          <path d={`M${x - 13} 382.4H${x + 13}V391H${x + 9.4}V394.6H${x + 5.6}V398.4H${x - 5.6}V394.6H${x - 9.4}V391H${x - 13}Z`} fill="#030303" />
          <path d={Array.from({ length: 8 }, (_, i) => `M${x - 10.4 + i * 3} 382.6V387.6`).join('')} stroke="#6e4d34" strokeWidth={0.9} />
          <PushTab x={x} y={378} />
        </g>
      ))}

      {/* AUX IN, AUX OUT */}
      <path d="M1356.6 387H1404.6V434H1361Q1356.6 434 1356.6 429.6Z" className="x32-rear-tag" />
      <Frame x={1356.6} y={339.6} w={477.6} h={94.4} />
      <path d="M1404.6 339.6V434M1356.6 387H1834.2" className="x32-rear-frame" />
      <T x={1380.8} y={363.4} s={9.2} k={1.06}>AUX IN</T><T x={1380.6} y={410.6} s={9.2} k={1.06} c="x32-t is-dark">AUX OUT</T>
      {[[1449.4, 6], [1483.4, 6], [1514.4, 5], [1590.8, 5], [1648.6, 4], [1706.6, 3], [1764.6, 2], [1822.6, 1]].map(([x, n]) => (
        <g key={x}>
          <rect x={x - 5.6} y={343} width={11.2} height={10.6} rx={1.6} className="x32-rear-name" /><T x={x} y={348.4} s={8.2} k={1.05}>{n}</T>
          <rect x={x - 6} y={420.4} width={12} height={11} rx={1.6} className="x32-rear-tag" /><T x={x} y={426} s={8.2} k={1.05} c="x32-t is-dark">{n}</T>
        </g>
      ))}
      {[372, 403].map((y) => (
        <g key={y}>
          <T x={1462.8} y={y - 0.4} s={8} k={1}>R</T><T x={1534.4} y={y - 0.4} s={8} k={1}>L</T>
          <path d={`M1494 ${y - 0.4}H1503`} stroke="#c9ccca" strokeWidth={1} />
          {[1483.4, 1514.6].map((x, i) => (
            <g key={x}><circle cx={x} cy={y + 0.6} r={12.6} fill="#000" opacity={0.3} /><circle cx={x} cy={y} r={12} fill="url(#x32r-nut)" /><circle cx={x} cy={y} r={9} fill="#cfccc6" /><circle cx={x} cy={y} r={6.6} fill={i ? '#eceae6' : '#d8231f'} /><circle cx={x} cy={y} r={4} fill="#060606" /></g>
          ))}
        </g>
      ))}
      <Screw x={1498.6} y={387.4} r={6} />
    </g>
  )
})

export function X32Rear({ label, jacks = {}, selected = null, onJack }: X32RearProps) {
  const prefix = 'x32r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root x32-rear" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · X32 rear`}>
        <Defs prefix={prefix} />
        <g transform={`scale(${S})`}>
          <RearBody />
          {JACKS.map((j) => {
            const plugged = !!jacks[j.id]?.plugged
            const { x, y } = j
            const r = j.kind === 'trs' ? TRS : R
            return (
              <g key={j.id} data-jack={j.id} className={`x32-jack${selected === j.id ? ' is-selected' : ''}`} role="button" aria-label={jackName(j.id)}
                onClick={() => onJack?.(j.id)}>
                <Jack x={x} y={y} kind={j.kind} />
                {plugged && <Plug x={x} y={y} r={r} />}
                <circle cx={x} cy={y} r={r * 1.4} className="x32-hit" />
                {selected === j.id && <circle cx={x} cy={y} r={r * 1.3} className="x32-jack-ring" />}
              </g>
            )
          })}
        </g>
      </svg>
    </Ids.Provider>
  )
}
