// The grey pictures on the SETUP screen buttons (RM p186 screenshot), our own drawings.

import type { ReactNode } from 'react'

const G = '#80838a'

function Svg({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  return (
    <svg className="setup-icon" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      {children}
    </svg>
  )
}

/** A person with a raised hand: USER SETUP. */
export const UserIcon = () => (
  <Svg w={40} h={30}>
    <circle cx={18} cy={9} r={6} fill={G} />
    <path d="M6 30 Q6 17 18 17 Q30 17 30 30 Z" fill={G} />
    <path d="M28 20 L36 6 L39 8 L32 22 Z" fill={G} />
  </Svg>
)

/** A key: CREATE USER KEY. */
export const KeyIcon = () => (
  <Svg w={40} h={30}>
    <circle cx={30} cy={11} r={8} fill={G} />
    <circle cx={32} cy={9} r={2.5} fill="#3b3d42" />
    <path d="M24 15 L6 28 L4 25 L8 22 L6 20 L10 19 L22 11 Z" fill={G} />
  </Svg>
)

/** A USB stick with in/out arrows: SAVE/LOAD. */
export const UsbIcon = () => (
  <Svg w={44} h={30}>
    <rect x={20} y={6} width={22} height={18} rx={2} fill={G} />
    <rect x={14} y={10} width={7} height={10} fill={G} />
    <path d="M2 11 L12 11 L12 7 L17 13 L12 19 L12 15 L2 15 Z" fill={G} opacity={0.8} />
  </Svg>
)

/** Word clock pulses. */
export const ClockIcon = () => (
  <Svg w={44} h={28}>
    <path d="M2 12 H8 V4 H14 V12 H20 V4 H26 V12 H32" fill="none" stroke={G} strokeWidth={2} />
    <path d="M2 26 H10 V18 H16 V26 H24 V18 H30 V26 H40" fill="none" stroke={G} strokeWidth={2} />
    <path d="M38 23 L42 26 L38 29" fill="none" stroke={G} strokeWidth={1.5} />
  </Svg>
)

/** Two consoles' fader banks: CASCADE. */
export const CascadeIcon = () => (
  <Svg w={50} h={30}>
    {[0, 1].map((k) => (
      <g key={k} transform={`translate(${k * 26} ${k ? 0 : 6})`}>
        <rect x={0} y={0} width={22} height={24} rx={2} fill="none" stroke={G} strokeWidth={1.5} />
        {[4, 9, 14, 18].map((x, i) => (
          <g key={x}>
            <rect x={x} y={4} width={1.5} height={16} fill={G} />
            <rect x={x - 1.5} y={6 + ((i * 5) % 11)} width={4.5} height={3} fill={G} />
          </g>
        ))}
      </g>
    ))}
  </Svg>
)

/** A female XLR face: OUTPUT PORT. */
export const XlrIcon = () => (
  <Svg w={32} h={32}>
    <circle cx={16} cy={16} r={14} fill="none" stroke={G} strokeWidth={2} />
    <circle cx={10.5} cy={13} r={2.6} fill={G} />
    <circle cx={21.5} cy={13} r={2.6} fill={G} />
    <circle cx={16} cy={21} r={2.6} fill={G} />
  </Svg>
)

/** A five-pin DIN face: MIDI/GPI. */
export const DinIcon = () => (
  <Svg w={32} h={32}>
    <circle cx={16} cy={16} r={14} fill={G} />
    <rect x={14} y={2} width={4} height={4} fill="#3b3d42" />
    {[-150, -105, -75, -30, 180].map((a, i) =>
      i === 4 ? null : <circle key={a} cx={16 + 8 * Math.cos((a * Math.PI) / 180)} cy={18 + 8 * Math.sin((a * Math.PI) / 180)} r={1.8} fill="#3b3d42" />,
    )}
    <circle cx={16} cy={10} r={1.8} fill="#3b3d42" />
  </Svg>
)

/** Bus lines feeding a matrix: BUS SETUP. */
export const BusIcon = () => (
  <Svg w={48} h={36}>
    {[4, 10, 16, 22].map((y) => (
      <rect key={y} x={0} y={y} width={30} height={1.5} fill={G} />
    ))}
    {[30, 35, 40, 45].map((x) => (
      <rect key={x} x={x} y={0} width={2} height={32} fill={G} />
    ))}
    <rect x={0} y={30} width={30} height={2} fill={G} />
  </Svg>
)

/** A surround speaker ring: SURROUND SETUP. */
export const SurroundIcon = () => (
  <Svg w={28} h={28}>
    <circle cx={14} cy={14} r={11} fill="none" stroke={G} strokeWidth={2} strokeDasharray="5 3" />
    <circle cx={14} cy={14} r={5} fill={G} />
  </Svg>
)

/** A padlock: CONSOLE LOCK. */
export const LockIcon = () => (
  <Svg w={30} h={36}>
    <path d="M7 16 V10 Q7 2 15 2 Q23 2 23 10 V16" fill="none" stroke={G} strokeWidth={3} />
    <rect x={3} y={15} width={24} height={20} rx={3} fill={G} />
    <circle cx={15} cy={24} r={3} fill="#3b3d42" />
    <rect x={14} y={25} width={2} height={6} fill="#3b3d42" />
  </Svg>
)
