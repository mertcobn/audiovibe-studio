// Premium Rack processor pictures for the PREMIUM RACK MOUNTER buttons and the mounted rack (RM p145:
// each MODULE SELECT entry and each mounted processor shows a small picture of the processor's face).
// Our own drawings after the manual's screenshots (decision 26: Yamaha's bitmaps are not copied):
// the face color, the knob layout and the meters, no maker logos.

import type { ReactNode } from 'react'
import type { PremiumType } from '../../model/rack'

/** A round knob with a pointer line; `ring` adds the tick marks around it. */
function knob(x: number, y: number, r: number, fill: string, opts: { ring?: string; ptr?: string; angle?: number } = {}): ReactNode {
  const a = ((opts.angle ?? -30) * Math.PI) / 180
  const ticks = opts.ring
    ? Array.from({ length: 11 }, (_, i) => {
        const t = ((-135 + i * 27) * Math.PI) / 180
        return <line key={i} x1={x + Math.sin(t) * (r + 1.2)} y1={y - Math.cos(t) * (r + 1.2)} x2={x + Math.sin(t) * (r + 2.6)} y2={y - Math.cos(t) * (r + 2.6)} stroke={opts.ring} strokeWidth={0.9} />
      })
    : null
  return (
    <g key={`${x},${y}`}>
      {ticks}
      <circle cx={x + 0.8} cy={y + 1} r={r} fill="rgba(0,0,0,0.25)" />
      <circle cx={x} cy={y} r={r} fill={fill} />
      <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.45} fill="rgba(255,255,255,0.22)" />
      <line x1={x} y1={y} x2={x + Math.sin(a) * r * 0.9} y2={y - Math.cos(a) * r * 0.9} stroke={opts.ptr ?? '#fff'} strokeWidth={1.1} strokeLinecap="round" />
    </g>
  )
}

/** A VU meter: frame, face, scale arc and needle. */
function vu(x: number, y: number, w: number, h: number, face: string, frame: string, needle = '#222'): ReactNode {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={0.8} fill={frame} />
      <rect x={x + 1.2} y={y + 1.2} width={w - 2.4} height={h - 2.4} fill={face} />
      <path d={`M${x + w * 0.18} ${y + h * 0.5} Q${x + w / 2} ${y + h * 0.22} ${x + w * 0.82} ${y + h * 0.5}`} fill="none" stroke="#333" strokeWidth={0.5} />
      <path d={`M${x + w * 0.62} ${y + h * 0.4} Q${x + w * 0.72} ${y + h * 0.38} ${x + w * 0.82} ${y + h * 0.5}`} fill="none" stroke="#c22" strokeWidth={0.9} />
      <line x1={x + w * 0.42} y1={y + h - 1.5} x2={x + w * 0.68} y2={y + h * 0.3} stroke={needle} strokeWidth={0.6} />
    </g>
  )
}

/** Small text lines (the legend printed on the face, too small to read on the console). */
const legend = (x: number, y: number, w: number, color: string, n = 1, gap = 1.6) =>
  Array.from({ length: n }, (_, i) => <rect key={i} x={x} y={y + i * gap} width={w * (i % 2 ? 0.8 : 1)} height={0.7} fill={color} />)

const PORTICO_BG = '#cdd5f2'
const PORTICO_INK = '#2a3fa8'

function portico(model: '5033' | '5043'): ReactNode {
  const eq = model === '5033'
  return (
    <>
      <rect width={64} height={38} fill={PORTICO_BG} />
      <text x={3} y={15} fontSize={10} fontWeight="bold" fill={PORTICO_INK} fontFamily="Arial, sans-serif">
        {model}
      </text>
      {legend(3, 18, 18, PORTICO_INK, 2)}
      <text x={2} y={34} fontSize={eq ? 12 : 10.5} fontWeight="bold" fill={PORTICO_INK} fontFamily="Arial, sans-serif">
        {eq ? 'EQ' : 'COMP'}
      </text>
      {eq ? (
        <>
          <path d="M27 0 V8 L40 18 V38" fill="none" stroke={PORTICO_INK} strokeWidth={1.2} />
          <circle cx={21} cy={8} r={2} fill="#8a8f9c" />
          {legend(16, 2, 9, PORTICO_INK, 1)}
          {knob(46, 7, 5, '#26338c', { ring: PORTICO_INK })}
          {knob(29, 26, 6.5, '#b52a2a', { ring: PORTICO_INK, angle: 0 })}
          {knob(62, 26, 6, '#e8e8ec', { ring: PORTICO_INK, ptr: '#333', angle: 10 })}
        </>
      ) : (
        <>
          <circle cx={39} cy={8} r={2.2} fill="#7fe07a" stroke="#4a9" strokeWidth={0.6} />
          {Array.from({ length: 2 }, (_, row) =>
            Array.from({ length: 6 }, (_, i) => <rect key={`${row}-${i}`} x={46 + i * 3} y={4 + row * 4} width={2.2} height={2.6} fill="#8fd86a" stroke="#4c8a3c" strokeWidth={0.3} />),
          )}
          {knob(39, 25, 7, '#26338c', { ring: PORTICO_INK, angle: -10 })}
          {knob(62, 25, 6, '#e8e8ec', { ring: PORTICO_INK, ptr: '#333', angle: -40 })}
        </>
      )}
    </>
  )
}

function u76(): ReactNode {
  const silver = '#b8bcc2'
  return (
    <>
      <rect width={64} height={38} fill="#1b1b1c" />
      {legend(9, 2, 12, '#888', 1)}
      {knob(14, 10, 4.5, silver, { ring: '#aaa', ptr: '#222', angle: 30 })}
      {knob(14, 27, 4.5, silver, { ring: '#aaa', ptr: '#222', angle: -20 })}
      {knob(1, 19, 5, silver, { ptr: '#222' })}
      {knob(64, 19, 5, silver, { ptr: '#222' })}
      {Array.from({ length: 5 }, (_, i) => <rect key={i} x={23} y={8 + i * 4.4} width={2.6} height={3.4} fill="#3a3a3c" stroke="#555" strokeWidth={0.3} />)}
      {Array.from({ length: 4 }, (_, i) => <rect key={i} x={50} y={9 + i * 4.4} width={2.6} height={3.4} fill="#3a3a3c" stroke="#555" strokeWidth={0.3} />)}
      {legend(28, 4, 16, '#999', 1)}
      {vu(28, 9, 18, 13, '#e9c98a', '#4a4a4c')}
      {legend(29, 29, 16, '#aaa', 1)}
    </>
  )
}

function opt2a(): ReactNode {
  return (
    <>
      <rect width={64} height={38} fill="#d8d4c3" />
      {legend(2, 3, 12, '#555', 1)}
      {legend(2, 6, 12, '#c33', 2)}
      {vu(21, 2, 24, 17, '#e3c99b', '#6a6e78')}
      {legend(48, 3, 12, '#777', 2)}
      {knob(58, 12, 4.8, '#1d1d1f', { ptr: '#ddd' })}
      {knob(1, 28, 6, '#1d1d1f', { ptr: '#ddd' })}
      {knob(20, 28, 6, '#1d1d1f', { ring: '#555', ptr: '#ddd', angle: -40 })}
      <circle cx={32} cy={28} r={0.9} fill="#333" />
      {knob(44, 28, 6, '#1d1d1f', { ring: '#555', ptr: '#ddd', angle: 30 })}
      {legend(14, 36, 36, '#777', 1)}
    </>
  )
}

function eq1a(): ReactNode {
  const lever = (x: number, y: number, angle: number) => (
    <g key={`l${x}`} transform={`rotate(${angle} ${x} ${y})`}>
      <circle cx={x} cy={y} r={3.2} fill="#1b1b1c" />
      <rect x={x - 1.6} y={y - 7} width={3.2} height={9} rx={1.4} fill="#2b2b2d" />
      <rect x={x - 0.6} y={y - 6} width={1.2} height={4} fill="rgba(255,255,255,0.3)" />
    </g>
  )
  return (
    <>
      <rect width={64} height={38} fill="#57798a" />
      {[1.5, 12.5].map((y) => (
        <rect key={y} x={0} y={y} width={64} height={0.6} fill="#7d9aa8" />
      ))}
      {knob(9, 10, 5.5, '#1a1a1b', { ring: '#c9d4da', ptr: '#ddd' })}
      {knob(27, 10, 5.5, '#1a1a1b', { ring: '#c9d4da', ptr: '#ddd', angle: 20 })}
      {knob(45, 10, 5.5, '#1a1a1b', { ring: '#c9d4da', ptr: '#ddd', angle: -50 })}
      {knob(63, 10, 5, '#1a1a1b', { ptr: '#ddd' })}
      {lever(9, 29, -35)}
      {knob(27, 28, 5.5, '#1a1a1b', { ring: '#c9d4da', ptr: '#ddd', angle: 40 })}
      {lever(44, 29, 30)}
      <circle cx={57} cy={28} r={2.6} fill="#e03a2a" />
      <circle cx={56.3} cy={27.2} r={0.9} fill="#ffb3a8" />
      {legend(3, 35.5, 58, '#c9d4da', 1)}
    </>
  )
}

function dynamicEq(): ReactNode {
  const half = (x0: number, accent: string) => (
    <g key={x0}>
      <rect x={x0 + 1} y={1} width={30} height={36} fill="#c3c7cc" />
      <rect x={x0 + 24} y={2} width={6} height={3} fill={accent} />
      {[4, 16, 28].map((y) => (
        <g key={y}>
          <rect x={x0 + 3} y={y} width={5} height={2} fill={y === 4 ? '#e8eaec' : accent} />
          <rect x={x0 + 9} y={y} width={7} height={2} fill="#e8eaec" stroke="#999" strokeWidth={0.3} />
        </g>
      ))}
      <rect x={x0 + 17} y={6} width={4} height={6} fill="#e8eaec" stroke="#999" strokeWidth={0.3} />
      <rect x={x0 + 17} y={19} width={4} height={5} fill="#e8eaec" stroke="#999" strokeWidth={0.3} />
      {knob(x0 + 5, 11, 2.4, '#2d2f33', { ptr: '#ccc' })}
      {knob(x0 + 12, 11, 2.4, '#2d2f33', { ptr: '#ccc' })}
      <rect x={x0 + 24.5} y={7} width={1.4} height={28} fill="#55585e" />
      <rect x={x0 + 22} y={18} width={6.4} height={2.6} fill="#2d2f33" />
      <rect x={x0 + 22} y={20.6} width={6.4} height={0.8} fill={accent} />
      {knob(x0 + 8, 33, 2.8, accent, { ptr: '#fff' })}
      {knob(x0 + 15, 33, 2.8, accent, { ptr: '#fff' })}
    </g>
  )
  return (
    <>
      <rect width={64} height={38} fill="#8d9197" />
      {half(0, '#3fa7d8')}
      {half(32, '#b04bd0')}
    </>
  )
}

function bussComp(): ReactNode {
  const blue = (x: number, y: number) => knob(x, y, 4.6, '#3a8fd8', { ring: '#bcd', ptr: '#fff', angle: -20 })
  return (
    <>
      <rect width={64} height={38} fill="#4f6f88" />
      <rect x={1} y={1} width={21} height={14} rx={1} fill="#5c7f9a" stroke="#3a556b" strokeWidth={0.6} />
      <rect x={24} y={1} width={39} height={14} rx={1} fill="#5c7f9a" stroke="#3a556b" strokeWidth={0.6} />
      {blue(9, 8)}
      <rect x={30} y={3} width={2.4} height={7} rx={1} fill="#e6e1c9" />
      <rect x={30} y={3} width={2.4} height={3} rx={1} fill="#222" />
      {blue(43, 8)}
      {blue(56, 8)}
      <rect x={1} y={17} width={44} height={20} rx={1} fill="#5c7f9a" stroke="#3a556b" strokeWidth={0.6} />
      {vu(3, 21, 18, 14, '#e2c27c', '#2b2f33')}
      {vu(23, 21, 19, 14, '#2a2c30', '#2b2f33', '#ddd')}
      {legend(4, 18.6, 14, '#cde', 1)}
      {legend(25, 18.6, 14, '#cde', 1)}
      <rect x={47} y={17} width={16} height={20} rx={1} fill="#5c7f9a" stroke="#3a556b" strokeWidth={0.6} />
      {[50, 58].map((x) => (
        <g key={x}>
          <rect x={x - 1.4} y={27} width={2.8} height={6} rx={1} fill="#222" />
          <rect x={x - 1} y={27.5} width={2} height={2.5} fill="#ddd" />
        </g>
      ))}
      {legend(49, 20, 12, '#cde', 2)}
    </>
  )
}

const ART: Record<PremiumType, () => ReactNode> = {
  Portico5033: () => portico('5033'),
  Portico5043: () => portico('5043'),
  U76: u76,
  'Opt-2A': opt2a,
  'EQ-1A': eq1a,
  'Dynamic EQ': dynamicEq,
  'Buss Comp 369': bussComp,
}

export function PremiumIcon({ type, className }: { type: PremiumType; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 38" preserveAspectRatio="xMidYMid slice" role="img" aria-label={type}>
      {ART[type]()}
    </svg>
  )
}
