// The pieces of the RPio622's two panels, each drawn once around its own origin (<defs>) and placed with <use>.
// Places, sizes and colours are measured on Yamaha's photos (layout.ts). No CSS filters: a unit has a hundred connectors.
import type { ReactNode } from 'react'

const CAP = 0.716 // height of Arial's capitals per font size

/** Printing: x is the centre (or start / end by `a`), y the middle of the capitals, `h` their height, `w` the printed width. */
export function P({ x, y, h, w, a, v, c = 'rp-print', children }: {
  x: number; y: number; h: number; w?: number; a?: 'start' | 'end'; /** Reads upwards. */ v?: boolean; c?: string; children: ReactNode
}) {
  return (
    <text transform={`translate(${x} ${y})${v ? ' rotate(-90)' : ''}`} y={h / 2} fontSize={Math.round((h / CAP) * 100) / 100} textAnchor={a ?? 'middle'}
      textLength={w} lengthAdjust={w ? 'spacingAndGlyphs' : undefined} className={c}>{children}</text>
  )
}

export type LampColor = 'green' | 'red' | 'yellow'
/** A small lens of the front panel; the panel finds it by `id` ('IN1-SIG'). */
export const Lamp = ({ x, y, c, on, id, r = 10 }: { x: number; y: number; c: LampColor; on: boolean; id?: string; r?: number }) => (
  <g data-led={id} data-on={on ? 'true' : 'false'}>
    <circle cx={x} cy={y + 1.4} r={r + 0.6} fill="#1a1f29" fillOpacity={0.55} />
    <circle cx={x} cy={y} r={r} fill={on ? `url(#rp-${c})` : 'url(#rp-off)'} />
    <path d={`M${x - r * 0.62} ${y - r * 0.4}A${r * 0.74} ${r * 0.74} 0 0 1 ${x + r * 0.5} ${y - r * 0.55}`} className={on ? 'rp-lens is-on' : 'rp-lens'} />
  </g>
)

const stops = (list: [number, string, number?][]) => list.map(([o, c, k]) => <stop key={o} offset={o} stopColor={c} stopOpacity={k} />)
/** Speckles of the hammered paint: one small tile, repeated (a noise filter would be redrawn with every lamp). */
const GRAIN = ['M37 7h2M83 39h1.5M77 54h1.5M51 89h2M19 70h2.5M20 6h2.5M1 63h1.5M23 4h1.5M2 89h2M69 7h2.5M85 13h2M24 87h2M15 32h2M72 37h2.5M37 36h2.5M14 8h2.5M63 57h2M75 20h2.5M82 19h1.5M90 82h2.5M88 83h2M8 7h2M48 19h2.5M64 4h1.5M12 56h1.5M53 85h1.5M90 88h2.5M14 3h2.5M85 47h2.5M7 86h2.5M14 73h2M1 9h2.5M68 32h2.5M55 62h2.5M82 54h1.5M21 23h2.5M39 42h2M70 19h2M27 71h1.5M8 42h2M34 19h2.5M58 87h2M31 34h2M3 48h1.5M38 25h2.5M75 91h1.5M34 33h2.5M35 46h1.5M75 31h1.5M57 34h2.5M47 30h1.5M50 16h1.5M21 64h2.5M71 73h2M7 56h2M89 44h1.5M92 16h2.5M37 87h2M58 61h2M25 74h2M45 26h2.5M52 54h1.5M27 22h2.5M52 6h2M72 81h2M7 79h2M47 62h2.5M64 91h2M76 0h2.5M83 72h1.5M8 47h2.5M33 85h2M25 84h2.5M60 21h2M54 95h2M16 55h2.5M66 73h2M19 24h2M56 93h2.5M37 21h2M38 86h2.5M1 49h2M74 60h2M10 39h1.5M90 22h1.5M28 78h2.5M46 49h1.5M57 49h2.5M7 51h2.5M80 89h1.5M14 40h2.5M92 81h2M5 83h1.5M2 13h2.5M93 57h1.5M70 20h1.5M20 33h2.5M81 65h2.5M45 75h1.5M18 22h2M57 62h1.5M90 30h1.5M58 78h2M41 89h2M8 9h2M65 86h2M44 34h2M55 14h2M27 43h1.5M44 68h2M93 45h1.5M32 77h2M83 50h1.5M77 79h1.5M75 50h1.5M55 47h1.5M83 22h1.5M6 39h1.5M34 17h2M47 46h2M50 48h2M82 68h2M64 2h2.5M1 75h2.5M12 0h2.5M94 47h2M54 9h1.5M91 63h1.5M77 85h1.5M94 29h1.5M26 51h1.5M69 67h2M12 47h2.5M79 74h2.5M22 26h2M29 42h2M60 6h1.5M77 3h1.5M3 61h1.5M28 77h2M1 39h2M92 48h1.5M34 85h1.5M71 31h2.5M66 86h2.5M56 59h1.5M24 92h2M72 43h1.5M26 27h2M45 90h1.5M57 74h2M2 48h2.5M64 56h2.5M14 94h2M57 71h2M29 9h1.5M12 2h1.5M67 44h2.5M86 56h1.5M18 64h1.5M93 51h1.5M35 47h2M67 90h1.5M89 68h1.5M70 21h1.5M16 33h2M88 1h2M51 6h2.5M36 24h1.5M37 57h1.5M56 35h1.5M5 84h1.5M42 59h2.5M95 75h2M58 84h2M12 66h2M30 80h2M75 95h1.5M4 54h2.5M35 40h1.5M3 56h1.5M86 35h1.5M37 30h2M47 73h1.5M19 8h2M74 78h2M13 87h2M64 41h2.5M89 44h1.5M28 14h2.5M22 56h2.5M50 35h2M48 43h2M7 77h2.5M78 30h1.5M9 90h2M53 81h2M28 82h2M42 22h2.5M10 19h2M64 37h1.5M78 66h2M26 6h1.5M46 43h2.5M17 22h2M34 21h2M87 59h2M77 93h1.5M42 45h2.5M60 81h2M18 89h2.5M31 87h1.5M29 70h2M58 77h1.5M35 50h2M59 89h2.5M95 67h1.5M80 70h2M23 90h1.5M79 11h1.5M46 50h2M75 56h1.5M87 57h2.5M11 47h2.5M89 83h2M94 52h1.5M21 51h1.5M12 22h2M88 37h1.5M68 36h1.5M75 62h1.5M45 37h1.5M93 43h1.5M25 69h2.5M9 14h2.5M95 47h1.5M38 11h2M68 88h1.5M63 40h2M61 28h1.5M4 64h1.5M53 29h2M33 51h1.5M51 25h1.5M50 1h2M13 64h2M6 36h2M93 79h2M9 75h2.5M74 53h2.5M39 20h2M71 39h2M45 39h2.5M21 7h1.5M35 11h2.5M66 5h2M26 80h2.5M11 52h2.5M65 7h1.5M39 88h2M34 10h2.5M73 9h1.5M42 54h1.5M16 38h2.5M45 93h1.5M79 23h1.5M6 32h2.5M17 11h1.5M74 14h2M35 81h1.5M2 93h2.5M20 35h2M76 57h2.5M60 64h2M68 20h2M49 71h1.5M7 73h1.5M89 3h1.5M2 32h2.5M29 42h2M38 92h2M53 15h2.5M12 80h1.5M19 15h1.5M37 83h1.5M79 18h1.5M92 56h1.5M54 48h1.5M23 66h2M62 82h1.5M3 18h2M48 77h2.5M59 19h1.5M48 95h2.5M86 11h2.5M2 84h2.5M56 3h2.5M11 9h1.5M47 83h2M56 73h2.5M39 88h2.5M42 95h1.5M7 74h2M2 43h1.5M34 78h2M39 77h2M12 29h1.5M38 13h2M50 51h2M78 67h2M16 92h2.5M29 28h2.5M0 73h2M76 34h2M86 93h1.5M69 88h2M41 21h2.5M69 94h2.5M21 53h2M61 44h2.5M8 56h2M45 12h1.5M14 58h1.5M33 42h2.5M16 56h2.5M74 12h2.5M72 55h2M36 11h2M45 21h2.5M89 79h2.5M95 46h2.5M73 52h2M63 89h2M86 16h2.5M70 56h2M49 30h1.5M41 32h1.5M77 15h2.5M60 45h1.5M42 57h2.5M0 43h1.5M19 46h2M5 11h2.5M18 88h2.5M76 86h1.5M53 88h2M48 44h1.5M80 90h2M33 88h1.5M78 17h2.5M39 80h1.5M49 7h1.5M60 88h2.5M86 35h1.5M83 47h2M11 57h2M65 95h2M66 48h2.5M85 47h2.5M20 7h2M2 77h1.5M95 69h2M30 82h1.5M43 52h2.5M43 11h2.5M15 55h2.5M77 29h2.5M42 79h2.5M33 41h2M13 80h1.5M7 69h2.5M95 62h2.5M58 22h1.5M5 66h2.5M54 52h2M20 47h2M23 64h2.5M12 22h2M91 53h2M90 94h2.5M50 72h2M92 49h2M14 40h2M3 75h2M87 84h1.5M43 71h2.5M62 24h2M72 31h2.5M79 23h1.5M22 74h1.5M50 79h2M53 91h2M58 68h1.5M60 8h1.5M65 21h2M47 30h2.5M83 70h1.5M66 41h1.5M26 43h2M31 33h2M28 73h1.5M89 16h2M13 55h2M14 14h2.5M71 43h2.5M93 46h1.5M20 52h2.5M11 55h1.5M89 22h1.5M82 83h2.5M51 6h1.5M52 70h1.5M60 30h2M3 32h1.5M47 28h2.5M38 91h2.5M85 36h1.5M36 28h2.5M57 37h2.5M44 76h2', 'M76 40h1.5M26 95h1.5M72 42h1.5M22 45h1.5M48 40h1.5M80 56h2.5M16 38h2.5M5 60h1.5M43 67h2.5M34 80h2.5M30 30h2M45 9h2M94 68h2M62 78h1.5M92 8h2M71 67h1.5M61 28h2.5M6 18h2.5M71 30h2.5M53 54h1.5M91 58h2M65 27h2.5M91 47h2M22 15h1.5M37 19h2M70 53h2.5M10 8h1.5M36 1h2.5M62 8h1.5M52 37h2.5M79 91h2M28 3h1.5M68 29h2.5M3 24h2.5M12 13h1.5M71 82h2.5M67 12h2M28 28h2.5M74 10h1.5M12 29h1.5M72 31h2.5M69 36h2M85 42h1.5M31 50h1.5M23 83h2M53 54h1.5M33 52h1.5M70 18h1.5M19 55h2M74 89h2.5M91 22h1.5M19 69h2M55 40h2.5M7 60h2.5M31 72h2M31 2h2.5M72 88h2.5M57 74h1.5M86 89h1.5M53 58h1.5M65 60h1.5M73 13h2M69 20h1.5M64 19h2.5M57 42h2.5M46 13h2.5M88 58h1.5M89 46h2M53 6h2.5M75 91h2M15 47h1.5M39 64h2M95 92h2.5M40 79h2.5M79 3h2M84 0h2M75 1h1.5M86 79h1.5M34 91h1.5M19 50h2M54 27h2M37 66h2M47 86h2.5M49 4h1.5M23 16h2M63 89h2.5M9 91h2.5M54 15h2M45 29h2.5M70 43h2M35 5h2.5M9 77h2M10 76h2.5M64 1h1.5M47 23h2M78 39h2M89 73h1.5M5 70h2.5M69 6h1.5M24 77h1.5M84 81h2.5M57 16h1.5M54 54h1.5M57 39h2.5M65 80h1.5M49 0h1.5M64 92h2.5M86 40h1.5M31 25h2M80 48h2M71 7h2.5M49 0h2.5M73 26h2.5M75 74h2M36 76h2M66 94h2M55 64h2.5M79 62h2M85 57h2.5M6 24h2M4 11h1.5M94 12h1.5M76 43h1.5M84 39h1.5M55 23h2.5M52 93h2M6 67h2.5M67 0h1.5M27 58h2M28 54h2.5M46 83h2M66 95h2.5M12 66h2M20 55h2.5M74 19h2.5M33 70h2.5M54 80h1.5M11 38h2M36 75h1.5M19 56h2.5M55 15h2.5M39 25h1.5M64 51h2.5M26 39h2M76 70h1.5M43 9h1.5M49 14h2.5M25 39h2.5M21 64h2M38 29h2.5M62 36h1.5M69 4h2.5M48 50h1.5M21 73h2M31 68h2.5M80 56h1.5M34 48h2M10 85h2.5M48 8h2M79 65h2.5M28 85h1.5M21 1h2M24 70h1.5M54 19h2.5M14 53h2.5M1 36h1.5M5 32h2.5M1 20h2M30 53h2M83 79h2.5M75 83h2.5M33 68h2.5M40 8h2.5M69 77h1.5M79 67h1.5M54 17h2M87 21h2M52 59h1.5M0 40h2.5M58 6h1.5M26 16h1.5M90 54h1.5M59 90h1.5M90 35h1.5M33 6h1.5M10 65h2M83 31h2.5M47 33h1.5M48 1h1.5M71 9h2.5M17 52h1.5M14 32h2M55 46h1.5M38 11h1.5M77 47h2M35 93h2.5M94 16h2.5M77 86h1.5M93 53h1.5M81 13h2.5M32 37h2M10 29h2M77 12h1.5M51 2h2.5M37 17h1.5M82 55h2M40 51h1.5M89 88h2M23 53h2M36 10h1.5M62 76h2M15 82h2.5M2 82h2.5M10 41h2.5M68 84h1.5M69 37h2.5M18 63h2.5M85 95h1.5M14 66h2.5M75 65h1.5M45 3h2M89 1h1.5M57 84h1.5M39 13h2M18 40h2M41 75h2.5M63 39h2M85 13h2.5M40 90h1.5M85 64h1.5M34 73h2M13 94h2.5M35 35h1.5M78 26h2M1 45h1.5M1 13h2M47 45h2M41 52h1.5M38 64h2.5M72 67h2.5M41 39h2M92 51h2.5M66 69h2M54 92h2M21 72h1.5M62 84h1.5M11 95h1.5M11 1h2.5M47 87h1.5M54 84h2.5M8 81h1.5M44 64h1.5M28 74h1.5M46 9h2M95 59h1.5M70 10h2M95 42h2M53 57h2.5M74 75h1.5M3 59h2M58 26h2M80 90h1.5M86 46h1.5M27 6h1.5M92 20h2.5M74 72h2.5M80 19h2.5M90 62h2M14 44h1.5M83 28h2.5M3 70h2.5M46 67h2M17 40h2.5M21 42h2M27 42h2.5M26 33h2.5M55 45h1.5M7 78h2M8 38h1.5M10 19h2.5M52 45h2.5M91 0h2M93 27h1.5M35 89h2M52 31h2.5M42 36h1.5M19 51h1.5M93 46h2M13 13h2.5M3 50h1.5M24 12h1.5M76 94h1.5M78 84h2.5M82 81h2M63 89h2M62 58h2M57 90h1.5M74 43h2M82 79h2M28 90h1.5M80 19h2.5M37 20h2.5M2 62h2.5M26 27h2M81 9h1.5M46 22h2M67 52h1.5M67 32h2M57 23h1.5M38 63h1.5M68 5h1.5M79 88h2.5M39 38h2M4 29h1.5M89 88h1.5M41 21h1.5M1 27h2M34 79h2M9 36h2.5M66 73h2.5M43 91h1.5M62 1h2.5M21 83h2.5M64 19h1.5M27 74h2.5M95 5h1.5M61 89h2.5M91 75h1.5M84 71h2M16 71h2.5M8 22h1.5M37 92h1.5M2 27h1.5M92 6h2.5M90 38h2.5M30 68h2.5M58 86h2M67 61h2.5M70 36h2.5M72 69h2M16 50h2.5M37 23h1.5M19 85h2M40 50h2.5M0 77h1.5M25 79h2.5M51 27h2M95 66h2M50 30h1.5M94 20h2M31 57h1.5M39 61h2M61 90h2M90 41h1.5M94 27h2.5M23 65h2.5M12 7h2M8 21h2.5M70 79h2.5M82 20h1.5M85 42h1.5M62 35h2M39 8h2.5M51 35h2.5M10 57h2.5M89 38h2M33 86h2M10 90h1.5M72 37h2.5M4 61h2.5M43 72h2.5M43 38h1.5M15 74h2.5M20 77h2M32 53h1.5M55 85h1.5M42 33h1.5M10 59h2.5M53 75h2M82 23h2M72 71h1.5M94 54h2.5M45 0h1.5M60 54h2M72 44h1.5M16 7h2.5M14 51h2M13 87h2M50 59h1.5M94 7h1.5M65 7h1.5M60 48h2M85 0h2.5M42 74h2.5M34 24h1.5M57 43h2M74 69h1.5M78 37h1.5M55 16h2.5M59 24h2M15 23h2.5M16 83h2M57 70h2.5M13 88h1.5M21 52h1.5M21 39h2M82 29h1.5M17 34h2.5M47 66h1.5M41 4h1.5M31 65h2.5M53 75h2M87 63h1.5M71 69h1.5M71 13h1.5M91 35h2.5M82 17h1.5M53 44h1.5M6 88h2M78 69h2']
const CROSS = 'M-2.6 -10H2.6L3 -3L10 -2.6V2.6L3 3L2.6 10H-2.6L-3 3L-10 2.6V-2.6L-3 -3Z'
/** The maker's oval that releases a connector, reading upwards; its neck is at the right. */
const latch = 'M-3 -36.5Q8 -37 12 -30L17 -20.5H23V20H17L12 30Q8 37 -3 36.5Q-22 34 -22.6 0Q-22 -34 -3 -36.5Z'

export const Defs = () => (
  <defs>
    <radialGradient id="rp-green" cx=".42" cy=".36" r=".72">{stops([[0, '#9df0b0'], [0.5, '#5fd883'], [1, '#279a4c']])}</radialGradient>
    <radialGradient id="rp-red" cx=".42" cy=".36" r=".72">{stops([[0, '#ff9c9a'], [0.5, '#f0575c'], [1, '#b32530']])}</radialGradient>
    <radialGradient id="rp-yellow" cx=".42" cy=".36" r=".72">{stops([[0, '#fff0a0'], [0.5, '#f1c93c'], [1, '#a37a12']])}</radialGradient>
    <radialGradient id="rp-off" cx=".42" cy=".36" r=".72">{stops([[0, '#4a4a4c'], [0.7, '#353537'], [1, '#232326']])}</radialGradient>
    <radialGradient id="rp-shade">{stops([[0, '#0c1018', 0.62], [0.55, '#0c1018', 0.4], [0.8, '#0c1018', 0.13], [1, '#0c1018', 0]])}</radialGradient>
    <linearGradient id="rp-fall" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#0c1018', 0.55], [1, '#0c1018', 0]])}</linearGradient>
    <linearGradient id="rp-nickel" x1=".1" y1="0" x2=".7" y2="1">{stops([[0, '#7e786c'], [0.25, '#a59e90'], [0.6, '#827c70'], [1, '#b4ad9f']])}</linearGradient>
    <linearGradient id="rp-ring" x1=".1" y1="0" x2=".8" y2="1">{stops([[0, '#a39d8f'], [0.5, '#969083'], [1, '#8b8578']])}</linearGradient>
    <linearGradient id="rp-shine" x1="0" y1="0" x2=".5" y2="1">{stops([[0, '#6e695e'], [0.3, '#d8d2c4'], [0.65, '#8f897d'], [1, '#e9e4d8']])}</linearGradient>
    <linearGradient id="rp-latch" x1="0" y1="0" x2="1" y2=".25">{stops([[0, '#bdb6a8'], [0.5, '#d3ccbe'], [0.82, '#a29b8d'], [1, '#6f695e']])}</linearGradient>
    <linearGradient id="rp-black-screw" x1=".2" y1="0" x2=".7" y2="1">{stops([[0, '#4d4e50'], [0.55, '#333436'], [1, '#1d1e20']])}</linearGradient>
    <radialGradient id="rp-thumb" cx=".42" cy=".3" r=".78">{stops([[0, '#465069'], [0.45, '#2b3242'], [1, '#0f131b']])}</radialGradient>
    <linearGradient id="rp-flat" x1="0" y1="0" x2="0" y2="1">{stops([[0, '#ffffff', 0.1], [1, '#ffffff', 0.02]])}</linearGradient>
    <linearGradient id="rp-lip" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#5f594e'], [0.4, '#a59f91'], [1, '#fbf7ee']])}</linearGradient>
    <radialGradient id="rp-pin" cx=".42" cy=".34" r=".7">{stops([[0, '#fff3dc'], [0.22, '#c4a681'], [0.6, '#8a6d50'], [1, '#4a3625']])}</radialGradient>
    <radialGradient id="rp-well" cx=".5" cy=".42" r=".6">{stops([[0, '#1c1c1d'], [0.8, '#131314'], [1, '#080808']])}</radialGradient>

    <pattern id="rp-grain" width={96} height={96} patternUnits="userSpaceOnUse">
      <path d={GRAIN[0]} stroke="#fff" strokeOpacity={0.036} strokeWidth={2} /><path d={GRAIN[1]} stroke="#000" strokeOpacity={0.042} strokeWidth={2} />
    </pattern>

    {/* flush Torx screw of the painted panel */}
    <g id="rp-torx">
      <ellipse cx={4} cy={6} rx={25} ry={24} fill="url(#rp-shade)" opacity={0.85} />
      <circle r={19.5} className="rp-torx" /><circle r={19.5} fill="url(#rp-flat)" /><circle r={19.2} fill="none" stroke="#1c222d" strokeOpacity={0.35} strokeWidth={1.2} />
      <path d="M-13 13.6A19 19 0 0 0 18 5" fill="none" stroke="#fff" strokeOpacity={0.1} strokeWidth={1.6} />
      <path d="M0 -10Q2.2 -6.4 3.4 -6.2Q5.6 -6 8.8 -5.2Q7 -1.8 7 0Q7 1.8 8.8 5.2Q5.6 6 3.4 6.2Q2.2 6.4 0 10Q-2.2 6.4 -3.4 6.2Q-5.6 6 -8.8 5.2Q-7 1.8 -7 0Q-7 -1.8 -8.8 -5.2Q-5.6 -6 -3.4 -6.2Q-2.2 -6.4 0 -10Z" fill="#29303d" />
      
    </g>
    {/* black Phillips screw of the connectors */}
    <g id="rp-screw">
      <ellipse cx={2} cy={5} rx={24} ry={22.6} fill="url(#rp-shade)" />
      <circle r={20.4} fill="url(#rp-black-screw)" /><circle r={19.8} fill="none" stroke="#5a5b5d" strokeOpacity={0.4} strokeWidth={0.9} />
      <path d={CROSS} transform="rotate(12) scale(.9)" fill="#0b0b0c" />
      <path d="M-6.6 3.6L-3 2.6M3 7.4L6.6 6.2M5.6 -3.6L8.6 -2.8M-2.4 -8.6L-1 -5" stroke="#6b6c6e" strokeWidth={1.3} strokeLinecap="round" /><path d="M-15 -9A17.6 17.6 0 0 1 8 -15.4" fill="none" stroke="#6d6e70" strokeOpacity={0.5} strokeWidth={1.6} />
    </g>
    {/* knurled thumbscrew of a card */}
    <g id="rp-thumbscrew">
      <ellipse cx={14} cy={16} rx={44} ry={40} fill="url(#rp-shade)" opacity={0.9} />
      <circle cx={0.6} cy={3} r={33.4} fill="#10141c" /><circle cx={0.6} cy={3.4} r={32.2} fill="none" stroke="#2e3646" strokeWidth={2.6} strokeDasharray="1.8 2.4" />
      <circle cy={-1.6} r={31.6} fill="url(#rp-thumb)" />
      <path d="M-24 -18A30 30 0 0 1 16 -26" fill="none" stroke="#5c6983" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
      <path d={CROSS} transform="rotate(-20) scale(1.32)" fill="#0a0d13" />
      <path d="M-11 5.4L-4 3M5 11.4L8.4 10.2" stroke="#5f6c86" strokeWidth={1.8} strokeLinecap="round" />
    </g>

    {/* RY16 connector, female: nickel ring with its latch at the left, 1 at the top */}
    <g id="rp-female">
      <ellipse cx={3} cy={8} rx={92} ry={90} fill="url(#rp-shade)" opacity={0.75} />
      <circle r={86.5} fill="#1b1a18" />
      <circle r={85.6} fill="url(#rp-shine)" />
      <circle r={82.6} fill="url(#rp-nickel)" /><circle r={80.4} fill="none" stroke="#efe9dc" strokeOpacity={0.55} strokeWidth={1.4} />
      <circle r={79} fill="#38342d" /><circle r={77} fill="#0d0d0d" />
      <path d="M-86 -29L-74 -21V21L-86 30Z" fill="#17181a" />
      <path d="M-73 -38L-66 -33.6M-73 38L-65 34" stroke="#0a0a0a" strokeWidth={4} />
      <circle cx={1.6} cy={1.4} r={62.4} fill="#29292a" /><circle cx={0.8} cy={0.6} r={61.6} fill="#3a3a3b" />
      <path d="M-44 -42A61 61 0 0 1 44 -42" fill="none" stroke="#5b5b5c" strokeWidth={1.8} />
      <path d="M-62 -11H-55V11H-62Z" fill="#0b0b0b" /><circle cx={-42.6} cy={44.6} r={4.4} fill="#4e4e4f" />
      {[[-0.4, -29.4], [34, 0.6], [-0.4, 30.4]].map(([x, y]) => <g key={y}><circle cx={x} cy={y} r={10.6} fill="#2a2a2b" /><circle cx={x + 0.4} cy={y + 0.4} r={9.2} fill="#070707" /></g>)}
      <circle cx={0.4} cy={1} r={10} fill="none" stroke="#272728" strokeWidth={1.6} /><path d="M-3.4 5V-3.4H1V5M1 -1.6H5.4V3" fill="none" stroke="#272728" strokeWidth={1.6} transform="translate(-.4 .4) rotate(-90)" />
      <g className="rp-emboss"><P x={-23.4} y={1} h={7.6} w={78} v c="">NEUTRIK</P><P x={20} y={-41} h={10} v c="">1</P><P x={44} y={21} h={10} v c="">3</P><P x={20} y={43.4} h={10} v c="">2</P></g>
      <g transform="translate(-103.4 -1.4)">
        <path d={latch} fill="#17130e" opacity={0.5} transform="translate(1.6 3)" />
        <path d={latch} fill="url(#rp-latch)" stroke="#6b655a" strokeWidth={1.2} />
        <g className="rp-stamp"><P x={4.4} y={-0.8} h={14.4} w={47} v c="">PUSH</P><circle cx={-12.6} cy={-0.6} r={7} fill="none" /><path d="M-15.6 2.4H-9.6M-15.6 -3.4H-9.6M-12.6 -3.4V2.4" /></g>
        <path d="M20 -20V20" stroke="#4c473e" strokeWidth={1.6} />
      </g>
    </g>
    {/* RY16 connector, male */}
    <g id="rp-male">
      <ellipse cx={3} cy={8} rx={92} ry={90} fill="url(#rp-shade)" opacity={0.75} />
      <circle r={86.4} fill="#1b1a18" /><circle r={85.4} fill="url(#rp-shine)" /><circle r={82.8} fill="url(#rp-ring)" />
      <path d="M-57 60A82.8 82.8 0 0 1 -72 41L-76 44M57 -60A82.8 82.8 0 0 1 72 -41" fill="none" stroke="#6d675b" strokeWidth={2.4} />
      <circle r={65.8} fill="url(#rp-lip)" /><circle cx={1} cy={1.4} r={63.4} fill="url(#rp-well)" />
      <path d="M-50.6 -47.6Q-46 -54 -40.4 -50.6L-38 -45L-46 -38L-50 -40Z" fill="#0d0d0d" />
      <path d="M60 -3.4H65V4H60Z" fill="#8f897d" />
      {[[0.4, -29.4], [30.4, 0.6], [0.4, 30.4]].map(([x, y]) => <g key={y}><circle cx={x + 1} cy={y + 2} r={10.6} fill="#050505" /><circle cx={x} cy={y} r={9.6} fill="url(#rp-pin)" /></g>)}
    </g>
  </defs>
)
