// The pieces of the PM7's rear panel, each drawn flat around its own origin (rear photo close-ups).
import type { ReactNode } from 'react'

const CAP = 0.716 // height of Arial's capitals per font size

/** Rear printing: x is the centre (or start / end by `a`), y the middle of the capitals, `h` their height, `w` the printed width. */
export function P({ x, y, h, w, a, v, c = 'pm7r-print', children }: {
  x: number; y: number; h: number; w?: number; a?: 'start' | 'end'; /** Reads upwards. */ v?: boolean; c?: string; children: ReactNode
}) {
  return (
    <text transform={`translate(${x} ${y})${v ? ' rotate(-90)' : ''}`} y={h / 2} fontSize={Math.round((h / CAP) * 100) / 100} textAnchor={a}
      textLength={w} lengthAdjust={w ? 'spacingAndGlyphs' : undefined} className={c}>{children}</text>
  )
}

/** A printed box whose top line is broken from g0 to g1 for its title. */
export const Box = ({ x0, y0, x1, y1, g0, g1, r = 5.5 }: { x0: number; y0: number; x1: number; y1: number; g0?: number; g1?: number; r?: number }) => (
  <path className="pm7r-line" d={
    `M${g0 ?? x0 + r} ${y0}H${x0 + r}Q${x0} ${y0} ${x0} ${y0 + r}V${y1 - r}Q${x0} ${y1} ${x0 + r} ${y1}H${x1 - r}Q${x1} ${y1} ${x1} ${y1 - r}V${y0 + r}Q${x1} ${y0} ${x1 - r} ${y0}H${g1 ?? x0 + r}`
  } />
)

/** Black Phillips screw, r 9.5; `ring` leaves a ring of white print around it. */
export const Screw = ({ x, y, r = 9.5, ring }: { x: number; y: number; r?: number; ring?: boolean }) => (
  <>
    {ring && <circle cx={x} cy={y} r={r + 1.7} className="pm7r-white" />}
    <use href="#pm7r-screw" transform={`translate(${x} ${y}) scale(${r / 9.5})`} />
  </>
)

/** The bright screws of plates and cards. */
export const SilverScrew = ({ x, y, r = 6.5 }: { x: number; y: number; r?: number }) => (
  <use href="#pm7r-silver-screw" transform={`translate(${x} ${y}) scale(${r / 6.5})`} />
)

/** Flush Torx screw of the upper panel. */
export const FlatScrew = ({ x, y }: { x: number; y: number }) => <use href="#pm7r-flat" x={x} y={y} />

export const Led = ({ x, y, r = 3.1, c }: { x: number; y: number; r?: number; c: 'red' | 'green' | 'yellow' | 'off' }) => (
  <circle cx={x} cy={y} r={r} className={`pm7r-led is-${c}`} />
)

export const Slot = ({ x0, x1, y, c = '#0b0f17' }: { x0: number; x1: number; y: number; c?: string }) => (
  <line x1={x0 + 2} x2={x1 - 2} y1={y} y2={y} stroke={c} strokeWidth={4.1} strokeLinecap="round" />
)

/** Gooseneck lamp connector: 4-pin XLR on a bright plate, the latch below. */
export const Lamp = ({ x, y }: { x: number; y: number }) => <use href="#pm7r-lamp" x={x} y={y} />
export const LampPrint = ({ x, y }: { x: number; y: number }) => (
  <g>
    <P x={x} y={y} h={7.6} w={27.6} a="start">LAMP</P>
    <P x={x} y={y + 11.4} h={5} w={11.5} a="start">12V</P>
    <path d={`M${x + 13} ${y + 10.2}H${x + 21.5}`} className="pm7r-hair" />
    <path d={`M${x + 13} ${y + 12.6}H${x + 21.5}`} strokeDasharray="2.1 1.1" className="pm7r-hair" />
    <P x={x} y={y + 18.2} h={5} w={27.6} a="start">MAX 5W</P>
  </g>
)

export const EtherCon = ({ x, y }: { x: number; y: number }) => <use href="#pm7r-ethercon" x={x} y={y} />
export const Fan = ({ x, y }: { x: number; y: number }) => <use href="#pm7r-fan" x={x} y={y} />
export const Rubber = ({ x, y }: { x: number; y: number }) => <use href="#pm7r-rubber" x={x} y={y} />

/** Wired-network pictogram, 24 wide. */
export const NetMark = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} className="pm7r-white">
    <path d="M-4.2 -6.8H4.2V-2.4H-4.2ZM-12 4.2H-4V8.6H-12ZM4.6 4.2H12.6V8.6H4.6Z" />
    <path d="M0 -2.4V0.8M-12.4 0.8H12.6M-8 0.8V4.2M8.6 0.8V4.2" className="pm7r-hair" />
  </g>
)

export const Usb = ({ x, y }: { x: number; y: number }) => (
  <g>
    <g transform={`translate(${x + 0.4} ${y - 27.2}) scale(.78)`}>
      <path d="M-9 0H9M-4 0L0 -4H3.5M-6 0L-2 4H2.4" className="pm7r-hair" />
      <circle cx={-9.6} r={2.4} className="pm7r-white" />
      <path d="M8 -2.2L13 0L8 2.2Z" className="pm7r-white" />
      <circle cx={4.4} cy={-4} r={1.7} className="pm7r-white" />
      <rect x={2} y={2.4} width={3.2} height={3.2} className="pm7r-white" />
    </g>
    <use href="#pm7r-usb" x={x} y={y} />
  </g>
)

export const Bnc = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx={2} cy={15} rx={14} ry={11} fill="url(#pm7r-drop)" />
    <circle r={16} fill="url(#pm7r-bnc)" stroke="#3a3936" strokeWidth={0.7} />
    <circle r={12.6} fill="none" stroke="#4b4a47" strokeWidth={1} />
    <circle r={11} fill="#5a5d64" />
    <circle r={6.4} fill="#c3c6cc" stroke="#4a4946" strokeWidth={1} />
    <path d="M-3.2 -.8H3.2M-2 1.4H2.4" stroke="#6c7078" strokeWidth={1} />
    <path d="M-15 0H-11.4M11.4 0H15" stroke="#c0beb8" strokeWidth={2} />
  </g>
)

/** Mains inlet; the A side has its cover shut in the photo, B is open. */
export const Inlet = ({ x, y, open }: { x: number; y: number; open?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-8 -58Q0 -62 8 -58Q12 -55 26 -29V29Q12 60 4 62Q0 64 -4 62Q-14 58 -26 29V-29Z" transform="translate(3 6)" fill="#1c222d" fillOpacity={0.45} />
    <path d="M-6 -57.6Q0 -60.4 6 -57.6Q10 -55 26.4 -28.6V29Q12 55 6.4 57.6Q0 60.4 -6.4 57.6Q-12 55 -26.4 29V-28.6Q-12 -53 -6 -57.6Z" fill="#212733" stroke="#07090d" strokeWidth={1.8} />
    <path d="M-20 -34.5H14L23 -26V27Q22 34 17 34H-14Q-22 32 -23 25V-26Q-23 -33 -20 -34.5Z" fill="#1a1f29" stroke="#3b4454" strokeWidth={1.1} />
    <path d="M-19.8 -26Q-19.6 -29.4 -16.4 -29.4H11.8L20.2 -21V22L12.4 29H-16.4Q-19.6 29 -19.8 26Z" fill={open ? '#020305' : '#171b23'} stroke={open ? 'none' : '#0d1015'} strokeWidth={1} />
    {[[-4.4, -16.7], [4.6, -0.2], [-4.4, 16.3]].map(([a, b]) => (
      <g key={b}><rect x={a - 4.4} y={b - 2} width={8.8} height={4} fill="#4b4644" /><rect x={a - 2.4} y={b - 1.3} width={4.8} height={2} fill="#b9b1a9" /></g>
    ))}
    <path d="M-13 31H7" stroke="#6b7484" strokeWidth={1} />
    {[-47, 46.6].map((b) => <g key={b} transform={`translate(0 ${b})`}><circle r={7} fill="#7d8798" /><circle r={7} fill="none" stroke="#4a5263" strokeWidth={0.8} /><path d="M-4 -1.6L4 1.6M-1.6 4L1.6 -4" stroke="#39414f" strokeWidth={2.2} /></g>)}
  </g>
)

export const PowerSwitch = ({ x, y, name }: { x: number; y: number; name: string }) => (
  <g>
    <P x={x} y={y - 65.6} h={9}>{name}</P>
    <path d={`M${x} ${y - 55.4}V${y - 44.8}`} className="pm7r-line" />
    <use href="#pm7r-switch" x={x} y={y} />
    <path transform={`translate(${x} ${y + 51.8})`} d="M0 -5.6V.4M-2.7 -3.6A4.7 4.7 0 1 0 2.7 -3.6" className="pm7r-line" />
  </g>
)

const FAN_R = [104.2, 90.6, 77, 63.4, 49.2, 35.2, 21.5]
const VANES = Array.from({ length: 7 }, (_, i) => i * 51.4 + 12)
const rj = 'M-13.4 -8.6H13.4V3.6H9.4V7.4H5.6V11H-5.6V7.4H-9.4V3.6H-13.4Z'
/** Embossed maker's plate that serves as the latch of the XLRs and etherCONs, 21 × 12. */
const latch = 'M-5 -6.2Q0 -7 5 -6.2Q7 -5.6 7.4 -4Q10.4 -3.6 10.6 0Q10.4 4 7.4 4.4Q6.6 6.4 4 6.4H-4Q-6.6 6.4 -7.4 4.4Q-10.4 4 -10.6 0Q-10.4 -3.6 -7.4 -4Q-7 -5.6 -5 -6.2Z'

export const RearDefs = () => (
  <defs>
    {/* the panel darkens to the right; one ramp for its upright faces, one for the lit ledge and top rail */}
    <linearGradient id="pm7r-face" gradientUnits="userSpaceOnUse" x1={80} y1={0} x2={3545} y2={0}>
      {[['0', '#5c6678'], ['.24', '#576172'], ['.42', '#505a6b'], ['.6', '#4a5364'], ['.72', '#454e5f'], ['.88', '#3e4555'], ['1', '#383f4e']].map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
    </linearGradient>
    <linearGradient id="pm7r-ledge" gradientUnits="userSpaceOnUse" x1={80} y1={0} x2={3545} y2={0}>
      {[['0', '#707b8d'], ['.24', '#697486'], ['.42', '#626d7f'], ['.6', '#596476'], ['.72', '#545d6e'], ['.88', '#475060'], ['1', '#404757']].map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
    </linearGradient>
    <linearGradient id="pm7r-rail" x1={0} y1={0} x2={1} y2={0}><stop offset="0" stopColor="#3a4252" /><stop offset="1" stopColor="#303846" /></linearGradient>
    {([
      ['fall', [[0, 0.03], [1, 0.11]]], ['ledge-fall', [[0, 0.02], [0.4, 0.06], [1, 0.2]]], ['rail-fall', [[0, 0], [0.6, 0.1], [1, 0.27]]],
      ['low-fall', [[0, 0.02], [0.45, 0.02], [0.95, 0.17], [1, 0.3]]],
    ] as [string, number[][]][]).map(([id, s]) => (
      <linearGradient key={id} id={`pm7r-${id}`} x1="0" y1="0" x2="0" y2="1">{s.map(([o, k]) => <stop key={o} offset={o} stopColor="#0a0e16" stopOpacity={k} />)}</linearGradient>
    ))}
    <linearGradient id="pm7r-end" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3d4656" /><stop offset=".08" stopColor="#2b323f" /><stop offset=".3" stopColor="#242a36" /><stop offset=".6" stopColor="#222631" /><stop offset="1" stopColor="#252b37" /></linearGradient>
    <linearGradient id="pm7r-end-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#252a35" /><stop offset=".3" stopColor="#1d212b" /><stop offset=".6" stopColor="#14171e" /><stop offset="1" stopColor="#1a1e27" /></linearGradient>
    <linearGradient id="pm7r-scoop" x1=".5" y1="0" x2=".35" y2="1"><stop offset="0" stopColor="#1f232e" stopOpacity="0" /><stop offset=".55" stopColor="#232833" /><stop offset=".8" stopColor="#363e4c" /><stop offset="1" stopColor="#4d586a" /></linearGradient>
    <linearGradient id="pm7r-trim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8d96a5" /><stop offset=".22" stopColor="#c3cad5" /><stop offset=".42" stopColor="#eef2f8" /><stop offset=".6" stopColor="#c9d0db" /><stop offset=".61" stopColor="#868f9f" /><stop offset="1" stopColor="#a4adbd" /></linearGradient>
    <linearGradient id="pm7r-plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b3bac6" /><stop offset="1" stopColor="#a3abb9" /></linearGradient>
    <linearGradient id="pm7r-xlr" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#8f8b80" /><stop offset=".5" stopColor="#a5a196" /><stop offset="1" stopColor="#c3c0b6" /></linearGradient>
    <linearGradient id="pm7r-con" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stopColor="#3b4251" /><stop offset=".5" stopColor="#8f98a8" /><stop offset="1" stopColor="#c2c8d2" /></linearGradient>
    <radialGradient id="pm7r-black" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#272b33" /><stop offset=".6" stopColor="#0f1217" /><stop offset="1" stopColor="#07090d" /></radialGradient>
    <radialGradient id="pm7r-bnc"><stop offset=".6" stopColor="#6e7178" /><stop offset=".85" stopColor="#999ca3" /><stop offset="1" stopColor="#5c5f66" /></radialGradient>
    <radialGradient id="pm7r-steel" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#f2f4f8" /><stop offset=".6" stopColor="#b1b7c1" /><stop offset="1" stopColor="#7c8493" /></radialGradient>
    <radialGradient id="pm7r-drop"><stop offset="0" stopColor="#0c1018" stopOpacity=".6" /><stop offset=".5" stopColor="#0c1018" stopOpacity=".38" /><stop offset=".78" stopColor="#0c1018" stopOpacity=".12" /><stop offset="1" stopColor="#0c1018" stopOpacity="0" /></radialGradient>
    <linearGradient id="pm7r-drop-down" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1018" stopOpacity=".55" /><stop offset="1" stopColor="#0c1018" stopOpacity="0" /></linearGradient>
    <linearGradient id="pm7r-rocker" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#181d26" /><stop offset=".5" stopColor="#343c4b" /><stop offset="1" stopColor="#202632" /></linearGradient>
    <linearGradient id="pm7r-cheek" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10141b" /><stop offset=".55" stopColor="#7a879e" /><stop offset="1" stopColor="#10141b" /></linearGradient>
    <linearGradient id="pm7r-cage" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#11151d" /><stop offset=".45" stopColor="#1a1f29" /><stop offset="1" stopColor="#2b323e" /></linearGradient>
    <linearGradient id="pm7r-slot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b0f18" /><stop offset="1" stopColor="#0e1219" /></linearGradient>
    <linearGradient id="pm7r-foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1016" /><stop offset="1" stopColor="#1b212b" /></linearGradient>

    <g id="pm7r-screw">
      <ellipse cx={1.2} cy={4.4} rx={11.4} ry={10.6} fill="url(#pm7r-drop)" />
      <circle r={9.5} fill="url(#pm7r-black)" />
      <path d="M-4.2 -.6L4.2 .6M-.7 4.2L.7 -4.2" stroke="#000" strokeWidth={2} />
      <path d="M-3.4 -1.6L-1.4 -1.2M1.4 1.4L3.6 1.8M-1.4 2.2L-1.6 3.8M1.6 -3.6L1.4 -1.8" stroke="#565d69" strokeWidth={0.8} />
      <path d="M-6.6 -4.6A8 8 0 0 1 3 -7.6" fill="none" stroke="#3d434e" strokeWidth={1.1} />
    </g>
    <g id="pm7r-silver-screw">
      <circle r={6.5} fill="url(#pm7r-steel)" stroke="#79818f" strokeWidth={0.5} />
      <path d="M-3.4 -1.4L3.4 1.4M-1.4 3.4L1.4 -3.4" stroke="#5d6470" strokeWidth={1.7} />
      <path d="M-5 1A5 5 0 0 1 -2 -4.6" fill="none" stroke="#fff" strokeWidth={0.9} />
    </g>
    <g id="pm7r-flat">
      <circle r={7.6} className="pm7r-flat" />
      <path d="M0 -3.4L1 -1.4L3 -1.7L1.9 0L3 1.7L1 1.4L0 3.4L-1 1.4L-3 1.7L-1.9 0L-3 -1.7L-1 -1.4Z" fill="#1d2430" />
      <path d="M-6 6.4A8.6 8.6 0 0 0 6 6.4" fill="none" stroke="#8691a4" strokeOpacity={0.35} strokeWidth={0.8} />
    </g>
    <g id="pm7r-lamp">
      <rect x={-27} y={-30} width={60} height={74} rx={3} fill="url(#pm7r-drop-down)" />
      <rect x={-10} y={38} width={34} height={18} rx={4} fill="url(#pm7r-drop)" />
      <rect x={-28.6} y={-34.4} width={57.6} height={69.6} rx={2} fill="url(#pm7r-plate)" />
      <path d="M-27.6 -33.8H28" stroke="#dbe0e8" strokeWidth={1} />
      <circle r={23.2} fill="#07090d" />
      <circle r={18.2} fill="#657081" />
      <path d="M-6.2 19H6.2V27.6H-6.2Z" fill="#07090d" />
      <path d="M-6 25.6H6V30H11V43.4Q11 45 9.4 45H-9Q-10.6 45 -10.6 43.4V30H-6Z" fill="#aeb5c2" stroke="#7f8897" strokeWidth={0.6} />
      {[[-5.3, -9.7], [5, -7.7], [-9.3, 0.3], [9.3, 2.7]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={3.4} fill="#0a0c11" />)}
      <use href="#pm7r-silver-screw" x={-21.7} y={-27} />
      <use href="#pm7r-silver-screw" x={20.7} y={27.3} />
    </g>
    <g id="pm7r-latch">
      <path d={latch} fill="#a39f98" stroke="#5f5d59" strokeWidth={0.6} />
      <path d="M-7.4 -1.6V2M-4.6 -3.4V1.6L-2 -3.4V2.4M.6 -3V2.4H2.6M5 -3V1M7.6 -1.6V2M-4 -4.8H4" stroke="#dedbd4" strokeWidth={0.8} fill="none" />
      <path d="M-5 3.8H5M-5.4 0H-4.6M2.4 -1.4H4" stroke="#5c5a56" strokeWidth={0.8} />
    </g>
    <g id="pm7r-xlrf">
      <ellipse cx={1.5} cy={4} rx={27.5} ry={27} fill="url(#pm7r-drop)" />
      <circle r={25.4} fill="url(#pm7r-xlr)" />
      <circle r={23} fill="#060709" />
      <circle r={18.8} fill="#36383a" />
      <path d="M-12 -14.4A18.8 18.8 0 0 1 12 -14.4L10 -17.4Q0 -21 -10 -17.4Z" fill="#1a1b1d" />
      <path d="M-11 -7H11" stroke="#47494b" strokeWidth={1.6} strokeDasharray="1.6 .8" />
      <circle cy={0.2} r={2.4} fill="none" stroke="#47494b" strokeWidth={0.9} />
      {[[-9, 0.5], [9, 0.5], [0, 11]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={3} fill="#07080a" />)}
      <path d="M-13 -22H13L10.6 -25.8H-10.6Z" fill="#74726c" />
      <use href="#pm7r-latch" y={-30.6} />
    </g>
    <g id="pm7r-xlrm">
      <ellipse cx={1.5} cy={4} rx={28} ry={27.6} fill="url(#pm7r-drop)" />
      <circle r={26} fill="url(#pm7r-xlr)" />
      <circle r={25.4} fill="none" stroke="#d9d6cd" strokeOpacity={0.5} strokeWidth={0.8} />
      <circle r={19} fill="#0b0c0d" stroke="#55534d" strokeWidth={0.7} />
      {[[-9, -0.4], [9, -0.4], [0, 8.8]].map(([a, b]) => <g key={a}><circle cx={a} cy={b} r={2.9} fill="#b08a63" /><circle cx={a + 0.2} cy={b - 0.5} r={1.7} fill="#f3e3cd" /></g>)}
      <path d="M-1.6 18.9H1.6" stroke="#c9c6bc" strokeWidth={1.4} />
    </g>
    <g id="pm7r-ethercon">
      <ellipse cx={1.5} cy={4.5} rx={28} ry={27} fill="url(#pm7r-drop)" />
      <circle r={25.6} fill="url(#pm7r-con)" />
      <circle r={23.6} fill="#14171d" />
      <circle r={20.6} fill="#1a1e25" stroke="#090b0e" strokeWidth={1.4} />
      <path d={rj} fill="#050608" />
      {[-17.4, 13.4].map((a) => <rect key={a} x={a} y={-4} width={4} height={8.4} rx={0.8} fill="#6d7482" />)}
      <path d="M-11.6 -8H11.6" stroke="#6b5f55" strokeWidth={2} strokeDasharray="1.4 1.6" />
      <path d="M-14 -21.4H14L11.6 -25.4H-11.6Z" fill="#646c7b" />
      <use href="#pm7r-latch" y={-31} />
    </g>
    <g id="pm7r-din">
      <circle r={17.4} fill="#0c0f14" /><circle cy={0.8} r={14.4} fill="#1f242d" />
      <rect x={-3.6} y={-14.6} width={7.2} height={5} fill="#030405" />
      {[[-8.4, 1], [8.4, 1], [-5.8, 6.6], [5.8, 6.6], [0, 9]].map(([a, b]) => <circle key={a} cx={a} cy={b} r={1.7} fill="#050608" />)}
    </g>
    <g id="pm7r-usb">
      <rect x={-9.6} y={-18} width={19.2} height={36.4} rx={1} fill="#3a4250" />
      <path d="M-6 -17.4H8.4Q9.4 -17 9.4 -16V16.6Q9.2 17.8 8 17.8H-6L-9 12V8.6H-6.4V-8.6H-9V-12Z" fill="#7d8797" stroke="#b4bcc9" strokeWidth={0.9} />
      <rect x={-4.6} y={-14.6} width={10.6} height={28.8} fill="#8b95a5" />
      <rect x={-0.8} y={-12.4} width={3.8} height={24.8} fill="#0b0d12" />
    </g>
    <g id="pm7r-fan">
      <rect x={-101.2} y={-102.2} width={202.4} height={204.4} rx={52} fill="#0f131a" />
      <circle r={100} fill="#05070a" />
      {VANES.map((a) => <path key={a} transform={`rotate(${a})`} d="M30 -8L101 -20A103 103 0 0 1 98 32L34 18Z" fill="#10141b" />)}
      <circle r={40} fill="#090c11" />
      {FAN_R.map((r) => <g key={r} fill="none"><circle r={r} stroke="#697487" strokeWidth={3} /><circle cx={-0.3} cy={-0.4} r={r} stroke="#c0c7d3" strokeWidth={1.3} /></g>)}
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a})`} strokeLinecap="round">
          <path d="M-85.4 -94.2L-5.8 -14.6M-97 -85.4L-5.8 4.8" stroke="#5f6a7d" strokeWidth={3.4} />
          <path d="M-85.4 -94.7L-5.8 -15.1M-97 -85.9L-5.8 4.3" stroke="#cbd1dc" strokeWidth={1.5} />
        </g>
      ))}
      {[[-96.6, -96.8], [96.6, -96.8], [-96.6, 97], [96.6, 97]].map(([a, b]) => (
        <g key={`${a}${b}`} transform={`translate(${a} ${b})`}>
          <ellipse cx={2} cy={7} rx={16} ry={14} fill="url(#pm7r-drop)" />
          <circle r={13.8} fill="#a9b1be" fillOpacity={0.55} /><circle r={13.4} fill="none" stroke="#c6ccd6" strokeOpacity={0.6} strokeWidth={0.8} />
          <circle r={9.6} fill="url(#pm7r-steel)" />
          <path d="M-3.4 -2.6H-1.2M1.2 -2.6H3.4M-3.4 2.6H-1.2M1.2 2.6H3.4" stroke="#3f3f42" strokeWidth={2.4} />
        </g>
      ))}
    </g>
    <g id="pm7r-rubber">
      <ellipse cx={6} cy={34} rx={36} ry={48} fill="url(#pm7r-drop)" />
      <rect x={-20.4} y={-40.2} width={41} height={80.6} rx={8} fill="#1a1f2a" />
      <rect x={-17.6} y={-37.4} width={35.4} height={74.6} rx={5} fill="#222733" stroke="#343b49" strokeWidth={0.8} />
      <path d="M-12.6 -34.4H12.8" stroke="#c4cbd6" strokeWidth={1.7} strokeLinecap="round" />
      <path d="M-13 34.8H13" stroke="#59627280" strokeWidth={1.2} strokeLinecap="round" />
      <circle cy={1.4} r={10.6} fill="#2b313d" /><circle r={9.8} fill="#07090d" />
      <path d="M-4 -1L4 1M-1 4L1 -4" stroke="#1d222b" strokeWidth={2.4} /><path d="M-2 -.6H1" stroke="#737a86" strokeWidth={1} />
    </g>
    <g id="pm7r-switch">
      <rect x={-22} y={-36} width={52} height={84} rx={4} fill="url(#pm7r-drop-down)" />
      <rect x={-25.8} y={-41.2} width={51.6} height={82.6} rx={1.6} fill="#1b212c" stroke="#07090d" strokeWidth={1.4} />
      <path d="M-24.4 -36.6H24.4" stroke="#56617440" strokeWidth={1.6} />
      <path d="M-23 -32Q-19 -14 -20 8Q-20 18 -23.4 30Z" fill="url(#pm7r-cheek)" />
      <path d="M23 -32Q19 -14 20 8Q20 18 23.4 30Z" fill="url(#pm7r-cheek)" />
      <path d="M-18.4 -34H18.4L16 -10V29H-16V-10Z" fill="#12161e" />
      <rect x={-12.4} y={-24.6} width={24.8} height={10} fill="#1e2430" />
      <rect x={-12.4} y={-14.6} width={24.8} height={44} rx={1} fill="url(#pm7r-rocker)" />
      <path d="M-23.6 31.6H23.6" stroke="#465062" strokeWidth={1} />
    </g>
  </defs>
)
