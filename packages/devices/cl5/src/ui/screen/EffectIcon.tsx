// Effect type icons for the VIRTUAL RACK, EFFECT EDIT and EFFECT TYPE windows. The console shows a
// picture per type, colored by family (RM p140 EFFECT TYPE screenshot: reverbs blue/teal, delays
// green, modulation yellow, combinations gray, others black, DYNAMICS & EQ device faces). These are
// our own drawings (decision 26: Yamaha's bitmaps are not copied).

import type { ReactNode } from 'react'

type Family = 'revx' | 'reverb' | 'delay' | 'mod' | 'other' | 'combo' | 'device' | 'mband'

const BG: Record<Family, [string, string]> = {
  revx: ['#26305e', '#0d1230'],
  reverb: ['#2f7f86', '#0f3438'],
  delay: ['#3d9a4c', '#123d1a'],
  mod: ['#b8a43c', '#4a3f0e'],
  other: ['#3a3a3a', '#0b0b0b'],
  combo: ['#6b7378', '#2b3033'],
  device: ['#30343a', '#101215'],
  mband: ['#d6b13c', '#7a5c12'],
}

const W = '#f2f2ea'

function familyOf(type: string): Family {
  if (type.startsWith('REV-X')) return 'revx'
  if (/[+]|->/.test(type)) return 'combo'
  if (/REVERB|EARLY|GATE|PLATE/.test(type)) return 'reverb'
  if (/DELAY|ECHO/.test(type)) return 'delay'
  if (/CHORUS|FLANGE|SYMPHONIC|PHASER|PITCH/.test(type)) return 'mod'
  if (/^COMP|EQUALIZER|OPENDECK/.test(type)) return 'device'
  if (/^M\.BAND/.test(type)) return 'mband'
  return 'other'
}

/** Ripples: reverb (spreading arcs). */
const ripples = (x: number, y: number, n: number, s = 1) =>
  Array.from({ length: n }, (_, i) => <path key={i} d={`M${x + (4 + i * 5) * s} ${y - (6 + i * 4) * s} a${(7 + i * 5) * s} ${(7 + i * 5) * s} 0 0 1 0 ${(12 + i * 8) * s}`} fill="none" stroke={W} strokeWidth={1.4} opacity={1 - i * 0.18} />)

/** Repeats: delay (circles getting smaller). */
const repeats = (x: number, y: number, n: number, gap = 7) =>
  Array.from({ length: n }, (_, i) => <circle key={i} cx={x + i * gap} cy={y} r={7 - i * 1.2} fill="none" stroke={W} strokeWidth={1.4} opacity={1 - i * 0.2} />)

const wave = (x: number, y: number, w: number, a: number, cycles = 2) => {
  let d = `M${x} ${y}`
  const step = w / (cycles * 2)
  for (let i = 0; i < cycles * 2; i++) d += ` q${step / 2} ${i % 2 ? a : -a} ${step} 0`
  return <path d={d} fill="none" stroke={W} strokeWidth={1.6} />
}

const arrow = (x: number, y: number, dir = 1) => <path d={`M${x} ${y - 3} l${3 * dir} 3 l${-3 * dir} 3 z`} fill={W} />

function glyph(type: string, f: Family): ReactNode {
  const tag = (t: string) => (
    <text x="56" y="8" fontSize="6" fontWeight="bold" textAnchor="end" fill="#1b1b1b">
      <tspan>{t}</tspan>
    </text>
  )
  switch (f) {
    case 'revx':
      return (
        <>
          <circle cx="20" cy="22" r="11" fill="none" stroke="#e8b440" strokeWidth="2" />
          <text x="20" y="25" fontSize="7" fontWeight="bold" textAnchor="middle" fill={W}>
            REV
          </text>
          <text x="52" y="11" fontSize="5.5" textAnchor="end" fill={W}>
            {type.replace('REV-X ', '').toUpperCase()}
          </text>
          {ripples(30, 24, 2, 0.8)}
        </>
      )
    case 'reverb':
      if (/HALL|ROOM|STAGE/.test(type) && !type.startsWith('STEREO'))
        return (
          <>
            <path d={type.includes('HALL') ? 'M8 8 h44 l-8 26 h-28 z' : type.includes('ROOM') ? 'M16 10 h28 v24 h-28 z' : 'M22 8 h16 l12 26 h-40 z'} fill="none" stroke={W} strokeWidth="1.6" />
            {type.includes('STAGE') && <path d="M30 8 l-10 26 M30 8 l10 26" stroke={W} strokeWidth="0.8" opacity="0.6" />}
          </>
        )
      return (
        <>
          <circle cx="16" cy="22" r="4" fill={W} />
          {ripples(16, 22, type.includes('EARLY') ? 2 : 3)}
          {(type.includes('GATE') || type.includes('EARLY')) && <path d="M46 8 v28" stroke={W} strokeWidth="2" />}
          {type.startsWith('REVERSE') && <path d="M8 22 h6" stroke={W} strokeWidth="1.4" />}
        </>
      )
    case 'delay':
      return (
        <>
          {repeats(type === 'ECHO' ? 22 : 16, 22, type === 'STEREO DELAY' || type === 'DELAY LCR' ? 3 : 4)}
          {type === 'MOD.DELAY' && wave(10, 34, 40, 3, 3)}
          {type === 'DELAY LCR' && (
            <text x="54" y="10" fontSize="6" textAnchor="end" fill={W}>
              LCR
            </text>
          )}
          {type === 'STEREO DELAY' && repeats(16, 30, 3)}
        </>
      )
    case 'mod':
      if (type.includes('PITCH'))
        return (
          <>
            <ellipse cx="30" cy="22" rx="20" ry="9" fill="none" stroke={W} strokeWidth="1.4" transform="rotate(-15 30 22)" />
            <circle cx="14" cy="26" r="2.5" fill={W} />
            <circle cx="46" cy="17" r="2.5" fill={W} />
            {type.startsWith('DUAL') && <ellipse cx="30" cy="22" rx="20" ry="5" fill="none" stroke={W} strokeWidth="1" transform="rotate(15 30 22)" />}
          </>
        )
      return (
        <>
          {type === 'CHORUS' ? repeats(14, 22, 4, 8) : wave(8, 22, 40, 10, type === 'PHASER' || type.endsWith('PHASER') ? 3 : 2)}
          {type === 'SYMPHONIC' && <path d="M30 8 c-8 6 8 10 0 16 c-8 6 8 10 0 12" fill="none" stroke={W} strokeWidth="1.2" />}
          {arrow(52, 22)}
          {type.startsWith('DYNA.') && (
            <>
              <rect x="38" y="2" width="20" height="8" fill="#e6c94a" />
              {tag('DYNA')}
            </>
          )}
        </>
      )
    case 'combo': {
      const serial = type.includes('->')
      const [a, b] = type.split(/\+|->/)
      const mini = (t: string, x: number, y: number) => (
        <g transform={`translate(${x} ${y})`}>
          <rect width="18" height="11" fill={/REV/.test(t) ? '#2f7f86' : /DELAY/.test(t) ? '#3d9a4c' : /DIST/.test(t) ? '#8a1616' : /ER\./.test(t) ? '#2f7f86' : '#b8a43c'} stroke={W} strokeWidth="0.8" />
          {/REV|ER\./.test(t) ? <path d="M6 3 a4 4 0 0 1 0 5 M9 2 a6 6 0 0 1 0 7" fill="none" stroke={W} strokeWidth="0.8" /> : /DELAY/.test(t) ? <circle cx="7" cy="5.5" r="3" fill="none" stroke={W} strokeWidth="0.8" /> : /DIST/.test(t) ? <path d="M3 8 v-5 h4 v5 h4 v-5 h4" fill="none" stroke={W} strokeWidth="0.8" /> : <path d="M2 5.5 q2 -4 4 0 t4 0 t4 0" fill="none" stroke={W} strokeWidth="0.8" />}
        </g>
      )
      return serial ? (
        <>
          <path d="M4 22 h52" stroke={W} strokeWidth="1" />
          {mini(a, 6, 16)}
          {mini(b, 34, 16)}
          {arrow(57, 22)}
        </>
      ) : (
        <>
          <path d="M4 22 h6 M10 12 v20 M50 12 v20 M50 22 h6" stroke={W} strokeWidth="1" />
          {mini(a, 21, 6)}
          {mini(b, 21, 27)}
          <path d="M10 12 h11 M39 12 h11 M10 32 h11 M39 32 h11" stroke={W} strokeWidth="1" />
          {arrow(57, 22)}
        </>
      )
    }
    case 'device':
      return (
        <>
          <rect x="4" y="9" width="52" height="26" rx="1.5" fill={type.startsWith('COMP276') ? '#3a4d6b' : type.startsWith('COMP260') ? '#1d1d1d' : type === 'OPENDECK' ? '#d8d6cc' : '#2a2a2a'} stroke="#888" strokeWidth="0.8" />
          {type === 'OPENDECK' ? (
            <>
              <circle cx="18" cy="20" r="6" fill="none" stroke="#222" strokeWidth="1.4" />
              <circle cx="42" cy="20" r="6" fill="none" stroke="#222" strokeWidth="1.4" />
              <path d="M18 26 h24" stroke="#222" />
            </>
          ) : type === 'EQUALIZER601' ? (
            <path d="M8 26 q8 -12 16 -2 t16 -6 t12 4" fill="none" stroke="#e8b440" strokeWidth="1.2" />
          ) : (
            <>
              <rect x="8" y="13" width="14" height="9" fill="#d9d2b0" />
              <path d="M10 20 l9 -5" stroke="#222" strokeWidth="0.8" />
              {[30, 38, 46].map((x) => (
                <circle key={x} cx={x} cy="18" r="2.6" fill="#bbb" />
              ))}
              {type.endsWith('S') && (
                <text x="52" y="32" fontSize="5" textAnchor="end" fill="#eee">
                  S
                </text>
              )}
            </>
          )}
        </>
      )
    case 'mband':
      return (
        <>
          <rect x="6" y="6" width="48" height="32" fill="#fff6d0" opacity="0.15" />
          <path d="M8 34 l14 -10 l12 -6 l18 -10" fill="none" stroke="#1b1b1b" strokeWidth="1.2" />
          <path d="M22 6 v32 M38 6 v32" stroke="#1b1b1b" strokeWidth="0.8" opacity="0.6" />
          {type.includes('DYNA') && <path d="M8 34 l10 -2" stroke="#1b1b1b" strokeWidth="1.2" />}
        </>
      )
    default:
      if (type === 'TREMOLO') return wave(6, 22, 48, 9, 3)
      if (type === 'AUTO PAN')
        return (
          <>
            <path d="M10 17 h40 M10 27 h40" stroke={W} strokeWidth="1.4" />
            {arrow(52, 17)}
            {arrow(8, 27, -1)}
          </>
        )
      if (type === 'ROTARY')
        return (
          <>
            <ellipse cx="30" cy="22" rx="20" ry="7" fill="none" stroke={W} strokeWidth="1.4" />
            <circle cx="30" cy="22" r="5" fill="none" stroke={W} strokeWidth="1.4" />
          </>
        )
      if (type === 'RING MOD.')
        return [0, 60, 120].map((r) => <ellipse key={r} cx="30" cy="22" rx="20" ry="6" fill="none" stroke={W} strokeWidth="1.1" transform={`rotate(${r} 30 22)`} />)
      if (type === 'MOD.FILTER' || type === 'DYNA.FILTER')
        return (
          <>
            <path d="M8 22 h44 M30 8 v28" stroke={W} strokeWidth="1.6" />
            {type === 'DYNA.FILTER' && (
              <>
                <rect x="38" y="2" width="20" height="8" fill="#e6c94a" />
                {tag('DYNA')}
              </>
            )}
          </>
        )
      if (type === 'MULTI FILTER') return [12, 20, 28].map((y, i) => <path key={y} d={`M8 ${y + 4} h${30 - i * 6} l12 -6`} fill="none" stroke={W} strokeWidth="1.4" />)
      if (type === 'FREEZE')
        return (
          <>
            <circle cx="30" cy="20" r="12" fill="none" stroke={W} strokeWidth="1.6" />
            <path d="M30 20 v-8 M30 20 l6 4 M26 34 h8" stroke={W} strokeWidth="1.4" />
          </>
        )
      if (type === 'DISTORTION')
        return (
          <>
            <rect x="0" y="0" width="60" height="44" fill="#6b0d0d" opacity="0.7" />
            <path d="M6 30 v-16 h10 v16 h10 v-16 h10 v16 h10 v-16 h8" fill="none" stroke={W} strokeWidth="1.8" />
          </>
        )
      if (type === 'AMP SIMULATE')
        return (
          <>
            <rect x="6" y="8" width="48" height="28" rx="3" fill="none" stroke={W} strokeWidth="1.4" />
            {[14, 22, 30, 38, 46].map((x) => (
              <circle key={x} cx={x} cy="27" r="2.6" fill={W} />
            ))}
            <path d="M10 15 h40" stroke={W} strokeWidth="1" />
          </>
        )
      return null
  }
}

/** The icon of an effect type (`EffectType.type`, effect.ts). */
export function EffectIcon({ type, className }: { type: string; className?: string }) {
  const f = familyOf(type)
  const [top, bottom] = BG[f]
  const id = `fxg-${f}`
  return (
    <svg className={className} viewBox="0 0 60 44" preserveAspectRatio="none" role="img" aria-label={type}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect width="60" height="44" rx="2" fill={`url(#${id})`} />
      {glyph(type, f)}
    </svg>
  )
}
