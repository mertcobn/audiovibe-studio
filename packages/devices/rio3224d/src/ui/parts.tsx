// Small hardware pieces shared by the front and rear panels. Everything is drawn with SVG; no images.

import { createContext, useContext } from 'react'
import { fs } from '../layout'

/** Prefix for gradient ids, so that two Rios on one page do not share defs. */
export const Ids = createContext('rio')
export const useUrl = () => {
  const p = useContext(Ids)
  return (name: string) => `url(#${p}-${name})`
}

export function Defs({ prefix }: { prefix: string }) {
  const id = (n: string) => `${prefix}-${n}`
  return (
    <defs>
      <radialGradient id={id('screw')} cx="40%" cy="35%" r="70%">
        <stop offset="0" stopColor="#55565a" />
        <stop offset="1" stopColor="#17171a" />
      </radialGradient>
      <radialGradient id={id('xlrf')} cx="50%" cy="40%" r="60%">
        <stop offset="0" stopColor="#2c2c2f" />
        <stop offset="1" stopColor="#141416" />
      </radialGradient>
      <linearGradient id={id('latch')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f1f1f1" />
        <stop offset="0.6" stopColor="#b9babd" />
        <stop offset="1" stopColor="#8d8e92" />
      </linearGradient>
      <linearGradient id={id('ring')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e2e3e5" />
        <stop offset="1" stopColor="#9c9da1" />
      </linearGradient>
      <linearGradient id={id('pin')} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff6d8" />
        <stop offset="1" stopColor="#b8a46a" />
      </linearGradient>
      <linearGradient id={id('logo')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.55" stopColor="#d6d7da" />
        <stop offset="1" stopColor="#9fa0a4" />
      </linearGradient>
      <linearGradient id={id('plug')} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d9dadc" />
        <stop offset="0.45" stopColor="#8a8b8f" />
        <stop offset="1" stopColor="#3b3c40" />
      </linearGradient>
      <radialGradient id={id('boot')} cx="45%" cy="40%" r="60%">
        <stop offset="0" stopColor="#3a3a3d" />
        <stop offset="1" stopColor="#0e0e10" />
      </radialGradient>
      <linearGradient id={id('cable')} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#111113" />
        <stop offset="0.35" stopColor="#5b5c60" />
        <stop offset="1" stopColor="#141416" />
      </linearGradient>
      <linearGradient id={id('cablefade')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" />
        <stop offset="0.7" stopColor="#fff" />
        <stop offset="1" stopColor="#000" />
      </linearGradient>
      <mask id={id('fade')} maskContentUnits="objectBoundingBox">
        <rect width="1" height="1" fill={`url(#${id('cablefade')})`} />
      </mask>
      <radialGradient id={id('fan')} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#2a2a2d" />
        <stop offset="1" stopColor="#0b0b0c" />
      </radialGradient>
      <pattern id={id('ribs')} width="6" height="6" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" fill="#36373a" />
        <rect width="6" height="2" fill="#2d2e31" />
      </pattern>
    </defs>
  )
}

/** Black Phillips screw head. */
export function Screw({ x, y, r = fs(9) }: { x: number; y: number; r?: number }) {
  const url = useUrl()
  const a = r * 0.55
  return (
    <g className="rio-screw">
      <circle cx={x} cy={y} r={r} fill={url('screw')} stroke="#0a0a0b" strokeWidth={1.5} />
      <path d={`M${x - a} ${y}H${x + a}M${x} ${y - a}V${y + a}`} stroke="#0b0b0c" strokeWidth={r * 0.28} strokeLinecap="round" />
    </g>
  )
}

/** LED lens. Off: dark tinted lens. On: glowing. */
export function Led({ id, x, y, color, on, r = fs(5) }: { id: string; x: number; y: number; color: 'green' | 'red' | 'orange'; on: boolean; r?: number }) {
  return (
    <g className={`rio-led rio-led-${color}${on ? ' is-on' : ''}`} data-led={id} data-on={on ? 'true' : 'false'}>
      <circle cx={x} cy={y} r={r * 1.45} className="rio-led-bezel" />
      {on && <circle cx={x} cy={y} r={r * 3} className="rio-led-glow" />}
      <circle cx={x} cy={y} r={r} className="rio-led-lens" />
      <circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.3} className="rio-led-spec" />
    </g>
  )
}

/** Panel-mount female XLR (inputs), latch on top. */
export function XlrFemale({ x, y, r }: { x: number; y: number; r: number }) {
  const url = useUrl()
  const h = r * 0.16
  return (
    <g className="rio-xlr rio-xlr-f">
      <circle cx={x} cy={y} r={r} fill="#0d0d0e" stroke="#2b2b2e" strokeWidth={2} />
      <circle cx={x} cy={y} r={r * 0.9} fill="none" stroke="#1f1f22" strokeWidth={r * 0.1} />
      <circle cx={x} cy={y} r={r * 0.78} fill={url('xlrf')} />
      <circle cx={x - r * 0.34} cy={y + r * 0.02} r={h} fill="#050506" />
      <circle cx={x + r * 0.34} cy={y + r * 0.02} r={h} fill="#050506" />
      <circle cx={x} cy={y + r * 0.42} r={h} fill="#050506" />
      <circle cx={x} cy={y + r * 0.02} r={h * 0.55} fill="none" stroke="#444" strokeWidth={1.2} />
      <text x={x - r * 0.34} y={y + r * 0.38} className="rio-xlr-num">2</text>
      <text x={x + r * 0.34} y={y + r * 0.38} className="rio-xlr-num">1</text>
      <text x={x - r * 0.16} y={y + r * 0.66} className="rio-xlr-num">3</text>
      {/* latch with PUSH */}
      <path
        d={`M${x - r * 0.62} ${y - r * 0.96} L${x - r * 0.62} ${y - r * 1.3} Q${x - r * 0.62} ${y - r * 1.5} ${x - r * 0.36} ${y - r * 1.5} H${x + r * 0.36} Q${x + r * 0.62} ${y - r * 1.5} ${x + r * 0.62} ${y - r * 1.3} L${x + r * 0.62} ${y - r * 0.96} Z`}
        fill={url('latch')}
        stroke="#5d5e62"
        strokeWidth={1.2}
      />
      <circle cx={x} cy={y - r * 1.36} r={r * 0.09} fill="none" stroke="#333" strokeWidth={1.4} />
      <text x={x} y={y - r * 1.03} className="rio-push">PUSH</text>
    </g>
  )
}

/** Panel-mount male XLR (outputs): black body, bright flange ring, three pins. */
export function XlrMale({ x, y, r }: { x: number; y: number; r: number }) {
  const url = useUrl()
  const p = r * 0.1
  return (
    <g className="rio-xlr rio-xlr-m">
      <circle cx={x} cy={y} r={r * 1.06} fill={url('ring')} />
      <circle cx={x} cy={y} r={r * 0.92} fill="#111113" stroke="#2a2a2d" strokeWidth={2} />
      <circle cx={x} cy={y} r={r * 0.72} fill="#060607" />
      <path d={`M${x - r * 0.12} ${y - r * 0.72} h${r * 0.24} v${r * 0.1} h${-r * 0.24} Z`} fill="#1d1d20" />
      <circle cx={x - r * 0.36} cy={y} r={p} fill={url('pin')} />
      <circle cx={x + r * 0.36} cy={y} r={p} fill={url('pin')} />
      <circle cx={x} cy={y + r * 0.42} r={p} fill={url('pin')} />
    </g>
  )
}

/** A cable plug seen from the front (its back end), with a short length of cable and a tape label. */
export function Plug({ x, y, r, to }: { x: number; y: number; r: number; to?: string }) {
  const url = useUrl()
  const len = r * 1.55
  const w = r * 0.42
  const natural = 16 + (to?.length ?? 0) * 9.4
  const tapeW = Math.min(r * 2.15, natural)
  const tapeY = y + r * 0.86
  return (
    <g className="rio-plug" data-plug="">
      <g mask={url('fade')}>
        <rect x={x - w / 2} y={y} width={w} height={len} rx={w / 2} fill={url('cable')} />
      </g>
      <circle cx={x} cy={y} r={r * 0.86} fill={url('plug')} stroke="#1a1a1c" strokeWidth={2} />
      <circle cx={x} cy={y} r={r * 0.7} fill="#1b1b1d" />
      <circle cx={x} cy={y} r={r * 0.62} fill={url('boot')} />
      <circle cx={x} cy={y} r={r * 0.48} fill="none" stroke="#2b2b2e" strokeWidth={2} />
      <circle cx={x} cy={y} r={r * 0.34} fill="none" stroke="#2b2b2e" strokeWidth={2} />
      <circle cx={x} cy={y} r={w / 2} fill="#0c0c0d" />
      {to && (
        <g className="rio-tape">
          <rect x={x - tapeW / 2} y={tapeY} width={tapeW} height={r * 0.46} rx={2} />
          <text x={x} y={tapeY + r * 0.34} textLength={natural > tapeW ? tapeW - 8 : undefined} lengthAdjust="spacingAndGlyphs">
            {to}
          </text>
        </g>
      )}
    </g>
  )
}
