// Pictograms of the 40 channel icons (PATCH/NAME ICON tab, RM p28 screenshot). Drawn for this site
// after the manual's screenshot (the console's own bitmaps are Yamaha's artwork and are not copied).
// Each one is a 48×30 drawing in currentColor; ChannelIcon.tsx places it on the button.
import type { ReactNode } from 'react'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const F = { fill: 'currentColor' } as const

/** Star polygon centred at (cx, cy). */
function star(cx: number, cy: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.42 : r
    return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`
  }).join(' ')
}

/** Head in profile facing left, hair behind (Male/Female/Choir). */
function head(x: number, long: boolean): ReactNode {
  return (
    <g>
      <path {...F} d={`M${x + 4} 29 L${x + 5} 24 Q${x} 23 ${x + 1} 19 L${x - 1} 17 L${x + 1} 15 Q${x} 8 ${x + 7} 6 Q${x + 14} 5 ${x + 15} 12 Q${x + 15} 19 ${x + 12} 22 L${x + 13} 29 Z`} />
      {long ? (
        <path {...F} opacity={0.6} d={`M${x + 8} 5 Q${x + 19} 4 ${x + 19} 15 Q${x + 19} 25 ${x + 22} 29 L${x + 14} 29 L${x + 13} 22 Q${x + 16} 18 ${x + 15} 11 Z`} />
      ) : (
        <path {...F} opacity={0.6} d={`M${x + 6} 7 Q${x + 9} 3 ${x + 15} 5 Q${x + 18} 8 ${x + 16} 14 L${x + 14} 12 Z`} />
      )}
    </g>
  )
}

/** Horizontal stripes on the left, like the manual's "sound wave" background of the voice icons. */
const stripes = (x0: number, x1: number) =>
  Array.from({ length: 8 }, (_, i) => <line key={i} x1={x0} x2={x1 - (i % 3)} y1={6 + i * 3} y2={6 + i * 3} stroke="currentColor" strokeWidth={1} opacity={0.55} />)

export const ICON_ART: Record<string, ReactNode> = {
  Kick: (
    <g>
      <path {...F} d="M12 5 H27 V27 H12 Z" opacity={0.55} />
      <ellipse {...F} cx={27} cy={16} rx={6} ry={11} />
      <ellipse cx={27} cy={16} rx={3.6} ry={7.5} fill="none" stroke="#2b2d31" strokeWidth={1} />
      <ellipse {...S} cx={12} cy={16} rx={6} ry={11} />
      <path {...S} d="M33 25 L40 21 L44 29 H36 M9 26 L4 29 M15 26 L18 29" />
    </g>
  ),
  Snare: (
    <g>
      <ellipse {...S} cx={22} cy={14} rx={13} ry={3.5} />
      <path {...S} d="M9 14 V22 Q22 28 35 22 V14" />
      <path {...S} d="M13 17 V24 M18 18 V26 M26 18 V26 M31 17 V24" opacity={0.7} />
      <line {...S} x1={24} y1={12} x2={44} y2={3} />
    </g>
  ),
  'Hi-Hat': (
    <g>
      <path {...F} d="M8 14 Q24 8 40 14 Q24 12 8 14 Z" />
      <path {...F} d="M8 16 Q24 22 40 16 Q24 18 8 16 Z" />
      <line {...S} x1={24} y1={9} x2={24} y2={29} />
      <line {...S} x1={28} y1={11} x2={45} y2={4} />
    </g>
  ),
  Tom: (
    <g>
      <ellipse {...S} cx={24} cy={9} rx={9} ry={3} />
      <path {...S} d="M15 9 V21 Q24 25 33 21 V9" />
      <path {...S} d="M17 22 L13 29 M31 22 L35 29 M24 24 V29" />
      <path {...S} d="M19 11 V21 M29 11 V21" opacity={0.6} />
    </g>
  ),
  DrumKit: (
    <g>
      <circle {...S} cx={26} cy={21} r={7} />
      <circle {...S} cx={18} cy={11} r={4} />
      <circle {...S} cx={29} cy={10} r={4} />
      <ellipse {...S} cx={37} cy={20} rx={5} ry={4} />
      <ellipse {...S} cx={12} cy={20} rx={5} ry={3} />
      <path {...S} d="M4 5 Q10 3 16 5 M41 4 Q46 3 47 5 M10 5 L8 29 M44 5 L46 29" />
    </g>
  ),
  'Perc.': (
    <g>
      <path {...S} d="M12 7 Q20 5 26 7 L23 28 Q19 29 15 28 Z" />
      <ellipse {...S} cx={19} cy={7} rx={7} ry={2} />
      <path {...S} d="M28 11 Q35 9 41 11 L39 27 Q34 28 30 27 Z" />
      <ellipse {...S} cx={34.5} cy={11} rx={6.5} ry={2} />
      <path {...S} d="M14 12 L24 20 M24 12 L15 22 M30 15 L39 22 M39 15 L31 23" opacity={0.6} />
    </g>
  ),
  'A.Bass': (
    <g>
      <path {...F} d="M24 10 Q18 10 18 15 Q18 18 20 19 Q16 21 17 26 Q19 30 25 30 Q31 30 33 26 Q34 21 30 19 Q32 18 32 15 Q32 10 26 10 Z" />
      <rect {...F} x={24} y={1} width={2} height={11} />
      <path {...S} d="M34 21 H46 M35 24 H46 M36 27 H46" opacity={0.6} />
    </g>
  ),
  Strings: (
    <g>
      <g transform="rotate(-40 18 18)">
        <ellipse {...F} cx={18} cy={22} rx={6.5} ry={6} />
        <ellipse {...F} cx={18} cy={13} rx={5} ry={5} />
        <rect {...F} x={17} y={0} width={2} height={10} />
      </g>
      <line {...S} x1={12} y1={7} x2={44} y2={29} />
    </g>
  ),
  'E.Bass': (
    <g>
      <path {...F} d="M7 27 Q4 23 7 20 Q9 18 11 19 Q12 15 16 16 Q19 17 18 20 Q21 21 19 24 Q17 28 13 27 Q10 30 7 27 Z" />
      <line {...S} x1={15} y1={21} x2={42} y2={4} />
      <path {...F} d="M41 3 L46 1 L45 6 Z" />
    </g>
  ),
  'A.Guitar': (
    <g>
      <path {...F} d="M10 21 Q7 26 12 29 Q17 31 20 27 Q23 25 22 21 Q25 19 23 16 Q21 13 17 15 Q12 14 10 17 Q9 19 10 21 Z" />
      <circle cx={16} cy={21} r={2} fill="#000" opacity={0.5} />
      <line {...S} x1={17} y1={20} x2={38} y2={5} />
      <rect {...F} x={37} y={2} width={6} height={4} transform="rotate(-35 40 4)" />
    </g>
  ),
  'E.Guitar': (
    <g>
      <path {...F} d="M7 24 L13 17 L17 19 L21 15 L19 22 L22 26 L15 25 L11 29 Z" />
      <line {...S} x1={16} y1={21} x2={40} y2={6} />
      <path {...F} d="M39 5 L46 1 L44 7 Z" />
    </g>
  ),
  BassAmp: (
    <g>
      <rect {...S} x={13} y={4} width={22} height={25} rx={1} />
      <line {...S} x1={13} y1={8} x2={35} y2={8} />
      <circle {...S} cx={19} cy={14} r={3.5} />
      <circle {...S} cx={29} cy={14} r={3.5} />
      <circle {...S} cx={19} cy={23} r={3.5} />
      <circle {...S} cx={29} cy={23} r={3.5} />
    </g>
  ),
  GuitarAmp: (
    <g>
      <rect {...S} x={6} y={5} width={36} height={23} rx={2} />
      <line {...S} x1={6} y1={11} x2={42} y2={11} />
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={9} x2={39} y1={14 + i * 3} y2={14 + i * 3} stroke="currentColor" strokeWidth={1} />)}
      {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={24 + i * 3} cy={8} r={0.9} fill="currentColor" />)}
    </g>
  ),
  Trumpet: (
    <g>
      <path {...S} d="M4 18 H30 M8 22 H28 Q31 22 31 18" />
      <path {...F} d="M30 16 L44 9 V27 L30 20 Z" />
      <rect {...F} x={14} y={11} width={2} height={7} />
      <rect {...F} x={18} y={11} width={2} height={7} />
      <rect {...F} x={22} y={11} width={2} height={7} />
      <rect {...F} x={2} y={16.5} width={3} height={3} />
    </g>
  ),
  Trombone: (
    <g>
      <path {...S} d="M8 28 L38 3 M12 29 L42 5 M38 3 L42 5" />
      <path {...S} d="M8 28 L14 22 M12 29 L17 24" />
      <path {...F} d="M14 22 L22 15 L26 19 L17 24 Z" opacity={0.85} />
      <path {...F} d="M3 27 L10 21 L12 25 Z" />
    </g>
  ),
  Saxophone: (
    <g>
      <path {...S} strokeWidth={3} d="M30 3 Q26 4 27 9 L27 21 Q27 28 21 28 Q16 28 16 23" />
      <path {...F} d="M12 21 Q16 18 20 21 L18 24 Q15 23 13 25 Z" />
      <circle cx={27} cy={12} r={1} fill="#000" opacity={0.6} />
      <circle cx={27} cy={16} r={1} fill="#000" opacity={0.6} />
      <circle cx={27} cy={20} r={1} fill="#000" opacity={0.6} />
    </g>
  ),
  Piano: (
    <g>
      <path {...F} d="M6 15 L10 7 Q14 3 22 6 L40 13 L40 17 L6 17 Z" />
      <rect {...S} x={6} y={17} width={34} height={4} />
      {Array.from({ length: 8 }, (_, i) => <line key={i} x1={8 + i * 4} x2={8 + i * 4} y1={17} y2={21} stroke="currentColor" strokeWidth={1} />)}
      <path {...S} d="M9 21 V29 M37 21 V29 M23 21 V27" />
    </g>
  ),
  Organ: (
    <g>
      <rect {...F} x={20} y={6} width={6} height={23} />
      <rect {...F} x={28} y={6} width={6} height={23} />
      <rect {...F} x={36} y={6} width={6} height={23} />
      <path {...S} d="M8 5 V16 M12 5 V12 M16 5 V18" />
      <rect {...F} x={6.5} y={15} width={3} height={3} />
      <rect {...F} x={10.5} y={11} width={3} height={3} />
      <rect {...F} x={14.5} y={17} width={3} height={3} />
    </g>
  ),
  Keyboard: (
    <g>
      <path {...S} d="M6 18 L32 4 L44 12 L18 27 Z" />
      <path {...S} d="M13 21 L36 8" opacity={0.6} />
      {Array.from({ length: 7 }, (_, i) => <line key={i} x1={15 + i * 3.4} y1={23 - i * 1.85} x2={12 + i * 3.4} y2={20 - i * 1.85} stroke="currentColor" strokeWidth={1.2} />)}
      <rect {...F} x={30} y={8} width={5} height={3} transform="rotate(-28 32 9)" />
    </g>
  ),
  Male: (
    <g>
      {stripes(2, 18)}
      {head(20, false)}
    </g>
  ),
  Female: (
    <g>
      {stripes(2, 16)}
      {head(18, true)}
    </g>
  ),
  Choir: (
    <g>
      {stripes(30, 47)}
      <g opacity={0.55}>{head(18, false)}</g>
      <g opacity={0.8}>{head(10, true)}</g>
      {head(2, false)}
    </g>
  ),
  Dynamic: (
    <g>
      <circle {...F} cx={37} cy={8} r={6} />
      <path {...F} d="M32 11 L35 14 L17 27 Q15 28 14 26 Z" />
      <path {...S} strokeWidth={1.2} d="M15 27 Q20 31 30 27 Q40 24 46 28" />
    </g>
  ),
  Condenser: (
    <g>
      <rect {...F} x={30} y={4} width={7} height={18} rx={3} />
      <path {...S} d="M30 13 H26 M33.5 22 V29" />
      <path {...S} d="M26 13 L12 29" />
      <rect {...S} x={2} y={3} width={22} height={5} rx={2} />
    </g>
  ),
  Wireless: (
    <g>
      <circle {...F} cx={37} cy={8} r={6} />
      <path {...F} d="M32 11 L35 14 L21 25 Q19 26 18 24 Z" />
      <path {...F} d="M16 17 L8 24 L13 24 L3 30 L16 22 L11 22 L19 18 Z" />
    </g>
  ),
  Podium: (
    <g>
      <path {...F} d="M12 12 L30 12 L30 29 L14 29 Z" />
      <path {...F} d="M10 10 L32 10 L30 13 L12 13 Z" opacity={0.8} />
      <path {...S} d="M27 10 Q27 5 31 4" />
      <rect {...F} x={30} y={2.5} width={4} height={2.5} rx={1} />
      <line x1={21} y1={15} x2={21} y2={29} stroke="#000" strokeWidth={1} opacity={0.4} />
    </g>
  ),
  Wedge: (
    <g>
      <path {...F} d="M4 26 L14 8 L34 14 L26 29 Z" />
      <rect x={17} y={13} width={10} height={9} rx={2} fill="#000" opacity={0.35} transform="rotate(16 22 17)" />
      <circle cx={22} cy={18} r={2.6} fill="none" stroke="#000" strokeWidth={1} opacity={0.5} />
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={29 + i * 1.5} x2={47} y1={18 + i * 2.5} y2={18 + i * 2.5} stroke="currentColor" strokeWidth={1} opacity={0.6} />)}
    </g>
  ),
  '2way': (
    <g>
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={2} x2={18 - i * 1.5} y1={18 + i * 2.5} y2={18 + i * 2.5} stroke="currentColor" strokeWidth={1} opacity={0.6} />)}
      <path {...F} d="M18 5 L36 3 L36 29 L18 28 Z" />
      <rect x={22} y={6} width={10} height={5} rx={1} fill="#000" opacity={0.4} />
      <circle cx={27} cy={20} r={5.5} fill="#000" opacity={0.4} />
      <circle cx={27} cy={20} r={2} fill="currentColor" />
      <path {...F} d="M36 3 L42 6 L42 27 L36 29 Z" opacity={0.6} />
    </g>
  ),
  'In-Ear': (
    <g>
      <rect {...S} x={10} y={15} width={9} height={13} rx={1} />
      <path {...S} d="M14.5 15 V8" />
      <path {...S} d="M19 20 Q26 22 28 16 Q30 10 34 12 M28 16 Q30 24 37 21" />
      <circle {...F} cx={36} cy={10} r={3} />
      <circle {...F} cx={39} cy={20} r={3} />
    </g>
  ),
  Effector: (
    <g>
      <rect {...S} x={4} y={6} width={40} height={20} rx={1} />
      <circle {...F} cx={10} cy={12} r={2.6} />
      <circle {...F} cx={17} cy={12} r={2.6} />
      <circle {...F} cx={10} cy={20} r={2.6} />
      <circle {...F} cx={17} cy={20} r={2.6} />
      <circle {...F} cx={24} cy={20} r={2} />
      <rect {...S} x={28} y={9} width={12} height={7} />
      <path {...S} d="M30 14 L34 10" strokeWidth={1} />
      <circle {...F} cx={36} cy={21} r={2.6} />
    </g>
  ),
  Media1: (
    <g>
      <circle {...F} cx={17} cy={16} r={13} />
      <circle cx={17} cy={16} r={3} fill="#2b2d31" />
      <text x={20} y={22} fontSize={13} fontWeight={900} fontFamily="Arial, sans-serif" fill="currentColor" stroke="#2b2d31" strokeWidth={1.2} paintOrder="stroke">
        disc
      </text>
    </g>
  ),
  Media2: (
    <g>
      <rect {...F} x={17} y={2} width={15} height={27} rx={2.5} />
      <rect x={19} y={4.5} width={11} height={9} fill="#000" opacity={0.4} />
      <circle cx={24.5} cy={21} r={4.6} fill="#000" opacity={0.4} />
      <circle cx={24.5} cy={21} r={1.6} fill="currentColor" />
    </g>
  ),
  Video: (
    <g>
      <text x={24} y={22} textAnchor="middle" fontSize={17} fontStyle="italic" fontWeight={900} fontFamily="Arial, sans-serif" fill="currentColor">
        DVD
      </text>
      <ellipse cx={24} cy={26} rx={16} ry={3} fill="currentColor" />
      <ellipse cx={24} cy={26} rx={5} ry={1} fill="#2b2d31" />
    </g>
  ),
  Mixer: (
    <g>
      <path {...F} d="M4 24 L12 6 H44 L40 24 Z" opacity={0.35} />
      <path {...S} d="M4 24 L12 6 H44 L40 24 Z M4 24 V28 H40 V24 M44 6 V10 L40 28" />
      {Array.from({ length: 7 }, (_, i) => <circle key={i} cx={15 + i * 4} cy={10} r={1.1} fill="currentColor" />)}
      {Array.from({ length: 7 }, (_, i) => <line key={i} x1={13.5 + i * 4} y1={14} x2={11.5 + i * 4} y2={21} stroke="currentColor" strokeWidth={1.3} />)}
    </g>
  ),
  PC: (
    <g>
      <rect {...S} x={12} y={3} width={24} height={17} rx={1} />
      <path {...F} d="M8 22 H40 L44 27 H4 Z" />
      <text x={24} y={16.5} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily="Arial, sans-serif" fill="currentColor">
        PC
      </text>
    </g>
  ),
  Processor: (
    <g>
      <rect {...S} x={3} y={9} width={42} height={16} rx={1} />
      <rect {...F} x={12} y={13} width={12} height={6} />
      <circle {...F} cx={31} cy={16} r={2.6} />
      <circle {...F} cx={39} cy={16} r={2.6} />
      <path {...S} d="M6 13 V21" />
    </g>
  ),
  Audience: (
    <g>
      {[[8, 12], [17, 10], [26, 12], [35, 10], [43, 12], [4, 22], [13, 21], [22, 22], [31, 21], [40, 22]].map(([x, y], i) => (
        <g key={i}>
          <circle {...F} cx={x} cy={y} r={3} />
          <path {...F} d={`M${x - 4} ${y + 9} Q${x} ${y + 2} ${x + 4} ${y + 9} Z`} />
        </g>
      ))}
      <path {...S} strokeWidth={1.2} d="M10 6 L12 2 M30 6 L33 2 M20 5 L19 1" />
    </g>
  ),
  Star1: <polygon {...F} points={star(24, 17, 12)} />,
  Star2: <polygon {...S} points={star(24, 17, 12)} />,
  Blank: null,
}
