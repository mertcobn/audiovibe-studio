// Dante device pictures: the small picture in the device lists (I/O DEVICE DANTE PATCH page RM p154,
// DANTE SETUP DEVICE MOUNT and REMOTE HA ASSIGN RM p231-235) and the front panel on the AMP and
// WIRELESS pages (RM p159-160). Our own drawings after the manual's screenshots (decision 26), no
// maker logos except Yamaha's (decision 47). The manual shows only Rio3224-D, DVS, the XMV and ULXD4Q:
// the other devices are drawn the same way. TODO(verify): their pictures on a real console.

import type { Clash } from '../../model/danteSetup'
import type { ReactNode } from 'react'

type Family = 'rio' | 'ri' | 'rmio' | 'console' | 'amp' | 'wireless' | 'dvs' | 'other'

function familyOf(model: string): Family {
  if (/^Rio/.test(model)) return 'rio'
  if (/^R[io]8/.test(model)) return 'ri'
  if (/^RMio/.test(model)) return 'rmio'
  if (/^(CL|QL)\d/.test(model)) return 'console'
  if (/^XMV/.test(model)) return 'amp'
  if (/^ULXD/.test(model)) return 'wireless'
  if (model === 'DVS') return 'dvs'
  return 'other'
}

/** The name printed on the picture's top band ("Rio3224" on the RM p154 screenshot). */
function bandName(model: string): string {
  // TODO(verify): the band of a Rio3224-D2 / D3 on a real console; the generation is kept so they differ
  return model.replace(/-D$/, '')
}

/** Rio generation: 1 (Rio3224-D), 2 (D2: organic EL display) or 3 (D3: LCD and PHONES). */
const rioGen = (model: string) => (/-D3$/.test(model) ? 3 : /-D2$/.test(model) ? 2 : 1)

const knobRow = (x0: number, y: number, n: number, gap: number, r: number, fill = '#2a2c30') =>
  Array.from({ length: n }, (_, i) => <circle key={i} cx={x0 + i * gap} cy={y} r={r} fill={fill} />)

/** Honeycomb fan grille of the XMV amplifiers. */
function grille(cx: number, cy: number, r: number, hole: number): ReactNode {
  const holes: ReactNode[] = []
  const dx = hole * 2.3
  const dy = dx * 0.87
  for (let row = -6; row <= 6; row++)
    for (let col = -6; col <= 6; col++) {
      const x = cx + col * dx + (row % 2 ? dx / 2 : 0)
      const y = cy + row * dy
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) holes.push(<circle key={`${row},${col}`} cx={x} cy={y} r={hole} fill="#1a1b1d" />)
    }
  return <g>{holes}</g>
}

/** The face below the name band, in a 50 x 23 area starting at y = 11. */
function thumbFace(f: Family, model: string): ReactNode {
  switch (f) {
    case 'rio':
      // D2 / D3: a blue-grey face with the input XLR block on the left and the outputs on the right;
      // the D2's long black display strip, the D3's blue LCD and PHONES knob (their own front panels)
      if (rioGen(model) > 1) {
        const d3 = rioGen(model) === 3
        return (
          <>
            <rect x={1} y={12} width={48} height={21} fill="#5d6577" />
            <rect x={1} y={12} width={48} height={1} fill="#8a93a6" />
            {[17, 22, 27, 31.5].map((y) => (
              <g key={y}>{knobRow(4, y, 6, 3.6, 1.2, '#16171a')}</g>
            ))}
            <rect x={25} y={13.5} width={22} height={6} fill="#141518" />
            {d3 ? (
              <>
                <circle cx={28} cy={16.5} r={1.6} fill="#2a2c30" />
                <rect x={33} y={14.5} width={7} height={4} fill="#3f7fd8" />
                <circle cx={44} cy={16.5} r={1.6} fill="#2a2c30" />
              </>
            ) : (
              <rect x={27} y={15.2} width={18} height={1.6} fill="#2b2f36" />
            )}
            {[24, 29].map((y) => (
              <g key={y}>{knobRow(27, y, 5, 4.3, 1.3, '#d9dce2')}</g>
            ))}
          </>
        )
      }
      // a grey rack face with rows of head amp knobs and the output block (RM p154 screenshot)
      return (
        <>
          <rect x={1} y={12} width={48} height={21} fill="#8d9096" />
          <rect x={1} y={12} width={48} height={1} fill="#c4c7cc" />
          {[16, 21].map((y) => (
            <g key={y}>
              {knobRow(4, y, model.includes('1608') ? 6 : 8, model.includes('1608') ? 4.4 : 3.4, 1.1)}
              <rect x={31} y={y - 1.8} width={16} height={3.4} fill="#6d7076" />
              {knobRow(33, y, 5, 3, 0.9, '#3a3c40')}
            </g>
          ))}
          <rect x={3} y={25} width={44} height={1.2} fill="#5c5f64" />
          {knobRow(5, 29, 9, 5, 1.2, '#202226')}
        </>
      )
    case 'ri':
      return (
        <>
          <rect x={6} y={13} width={38} height={19} fill="#8d9096" />
          <rect x={6} y={13} width={38} height={1} fill="#c4c7cc" />
          {knobRow(10, 19, 8, 4.3, 1.4, model.startsWith('Ro') ? '#3a3c40' : '#202226')}
          {knobRow(10, 27, 8, 4.3, 1.4, '#202226')}
        </>
      )
    case 'rmio':
      return (
        <>
          <rect x={1} y={16} width={48} height={12} fill="#2b2d31" />
          <rect x={1} y={16} width={48} height={1} fill="#55585e" />
          {knobRow(6, 22, 8, 3, 0.8, '#5fd06a')}
          <rect x={33} y={19} width={13} height={6} fill="#3e4146" />
        </>
      )
    case 'console':
      // top view: the touch screen above the fader strips
      return (
        <>
          <path d="M3 33 L7 13 H43 L47 33 Z" fill="#3a3d42" />
          <rect x={18} y={14.5} width={14} height={7} fill="#2f6fb0" />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={7 + i * 3.1} y={24} width={1} height={8} fill="#8a8d92" />
          ))}
        </>
      )
    case 'amp':
      return (
        <>
          <rect x={1} y={13} width={48} height={19} fill="#a9acb1" />
          {grille(12, 22.5, 7, 0.8)}
          {grille(38, 22.5, 7, 0.8)}
          {knobRow(21, 20, 4, 2.6, 0.5, '#5fd06a')}
          <rect x={22} y={24} width={6} height={3} fill="#2a1414" />
        </>
      )
    case 'wireless':
      return (
        <>
          <rect x={1} y={17} width={48} height={11} fill="#1d1e20" />
          <rect x={4} y={19} width={8} height={5} fill="#c9cdd2" />
          {Array.from({ length: model.endsWith('Q') ? 4 : 2 }, (_, i) => (
            <g key={i}>
              {knobRow(16 + i * 8, 21, 2, 2, 0.6, '#e0a030')}
              {knobRow(16 + i * 8, 24, 2, 2, 0.6, '#5fd06a')}
            </g>
          ))}
        </>
      )
    default:
      return (
        <>
          <rect x={4} y={14} width={42} height={17} fill="#55585e" />
          {knobRow(9, 22.5, 6, 6.4, 1.3, '#2a2c30')}
        </>
      )
  }
}

/** The small picture in a device list (about 50 x 34 on the RM p154 screenshot). */
export function DeviceThumb({ model, className }: { model: string; className?: string }) {
  const f = familyOf(model)
  return (
    <svg className={className} viewBox="0 0 50 34" role="img" aria-label={model}>
      {f === 'dvs' ? (
        // Dante Virtual Soundcard: a light software window (RM p154 screenshot)
        <>
          <rect width={50} height={34} fill="#e9e4ec" />
          <text x={9} y={10} fontSize={7} fontWeight="bold" fill="#3a3a48" fontFamily="Arial, sans-serif">
            DVS
          </text>
          <rect x={9} y={12} width={26} height={1} fill="#9a98a6" />
          <circle cx={11} cy={19} r={2.6} fill="#2f8f4a" />
          <rect x={15} y={18} width={24} height={2} fill="#b8b6c2" />
          <rect x={9} y={24} width={32} height={3} fill="#c8c6d0" />
        </>
      ) : (
        <>
          <rect width={50} height={34} fill="#0c0c0d" />
          <text x={1} y={9} fontSize={8.6} fontWeight="bold" fill="#f2f2f2" fontFamily="Arial Narrow, Arial, sans-serif" textLength={bandName(model).length > 5 ? 48 : undefined} lengthAdjust="spacingAndGlyphs">
            {bandName(model)}
          </text>
          {thumbFace(f, model)}
        </>
      )}
    </svg>
  )
}

/** Devices sharing a UNIT ID (RM p154): red CONFLICT at the left, yellow DUPLICATE at the right, below the device. */
export function ClashMark({ clash }: { clash?: Clash | null }) {
  return clash ? <span className={`dev-clash ${clash.toLowerCase()}`}>{clash}</span> : null
}

/** A device in a list: the picture with VIRTUAL under it, the label and the model line (RM p154, p232). */
export function DeviceEntry({ model, label, inputs, outputs, virtual, clash }: { model: string; label: string; inputs: number; outputs: number; virtual: boolean; clash?: Clash | null }) {
  return (
    <div className="dev-entry">
      <div className="dev-thumb">
        <DeviceThumb model={model} className="dev-thumb-pic" />
        {virtual && <span className="dev-virtual">VIRTUAL</span>}
        <ClashMark clash={clash} />
      </div>
      <div className="dev-text">
        <div className="dev-label">{label}</div>
        <div className="dev-info">
          <span>({model}</span>
          <span>
            {inputs}in/{outputs}out)
          </span>
        </div>
      </div>
    </div>
  )
}

/** XMV amplifier front panel (RM p159 screenshot): fan grilles, channel lamps, display, knob. */
function ampFront(model: string): ReactNode {
  const chs = model.startsWith('XMV8') ? 8 : 4
  const gap = chs === 8 ? 7 : 11
  const x0 = 150 - ((chs - 1) * gap) / 2
  return (
    <>
      <rect x={0} y={0} width={300} height={60} rx={2} fill="#1d1e21" />
      <rect x={8} y={2} width={284} height={56} fill="#b4b7bc" />
      <rect x={8} y={2} width={284} height={2} fill="#d8dade" />
      {[4, 56].map((y) => [4, 296].map((x) => <circle key={`${x},${y}`} cx={x} cy={y} r={2.4} fill="#6a6d72" stroke="#333" strokeWidth={0.6} />))}
      <text x={13} y={11} fontSize={6} fontWeight="bold" fill="#333" fontFamily="Arial, sans-serif">
        YAMAHA
      </text>
      <text x={170} y={10.5} fontSize={6.4} fontWeight="bold" fill="#333" fontFamily="Arial, sans-serif">
        {model}
      </text>
      <rect x={16} y={19} width={11} height={17} rx={1} fill="#222" />
      <rect x={18} y={21} width={7} height={13} fill="#3a3a3c" />
      {grille(60, 31, 22, 2.2)}
      {grille(240, 31, 22, 2.2)}
      {Array.from({ length: chs }, (_, i) => (
        <g key={i}>
          {[15, 19, 23].map((y, k) => (
            <circle key={y} cx={x0 - 16 + i * gap * 0.8} cy={y} r={0.9} fill={k === 2 ? '#5fd06a' : '#55585e'} />
          ))}
          <rect x={x0 - 18 + i * gap * 0.8} y={33} width={4} height={7} rx={0.8} fill="#4a4c50" />
        </g>
      ))}
      <rect x={176} y={14} width={20} height={9} fill="#1a0b0b" />
      <text x={190} y={21.5} fontSize={7} fill="#e8332a" fontFamily="monospace">
        0
      </text>
      <circle cx={186} cy={38} r={7} fill="#2a2b2e" />
      <circle cx={184} cy={36} r={2.4} fill="rgba(255,255,255,0.15)" />
      <rect x={268} y={18} width={13} height={16} rx={1} fill="none" stroke="#555" strokeWidth={0.8} />
      {[22, 26, 30].map((y, i) => (
        <circle key={y} cx={272} cy={y} r={0.9} fill={i === 2 ? '#e0402a' : '#5fd06a'} />
      ))}
      <rect x={270} y={42} width={7} height={5} rx={0.8} fill="#4a4c50" />
    </>
  )
}

/** ULXD digital wireless receiver front panel (RM p160 screenshot); maker logo left blank. */
function wirelessFront(model: string): ReactNode {
  const chs = model.endsWith('Q') ? 4 : 2
  const w = 120 / chs
  return (
    <>
      <rect x={0} y={0} width={300} height={30} rx={1.5} fill="#151618" />
      {[6, 294].map((x) => (
        <g key={x}>
          <circle cx={x} cy={8} r={2.2} fill="#55585e" />
          <circle cx={x} cy={22} r={2.2} fill="#55585e" />
          <circle cx={x === 6 ? 15 : 285} cy={15} r={3.4} fill="#050505" />
        </g>
      ))}
      <rect x={24} y={2} width={252} height={26} fill="#1f2023" stroke="#2e3034" strokeWidth={0.6} />
      <rect x={30} y={6} width={14} height={3} fill="#9a9da2" />
      <rect x={30} y={11} width={4} height={8} fill="#3a2a2c" />
      <rect x={50} y={8} width={26} height={11} fill="#d8dce0" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={80} y={8 + i * 4} width={6} height={2.4} fill={i === 1 ? '#c33' : '#3c3e42'} />
      ))}
      <circle cx={97} cy={14} r={5.5} fill="#0d0d0e" stroke="#4a4c50" strokeWidth={0.8} />
      {Array.from({ length: chs }, (_, c) => {
        const x = 110 + c * w
        return (
          <g key={c}>
            <rect x={x} y={4} width={0.5} height={22} fill="#3a3c40" />
            <rect x={x + 3} y={10} width={6} height={4} fill="#2c2e32" />
            <rect x={x + 3} y={17} width={6} height={4} fill="#2c2e32" />
            {Array.from({ length: 5 }, (_, k) => (
              <g key={k}>
                <rect x={x + w * 0.45} y={8 + k * 3.4} width={1.6} height={2.2} fill={k < 1 ? '#e03a2a' : '#e0a030'} />
                <rect x={x + w * 0.45 + 4} y={8 + k * 3.4} width={1.6} height={2.2} fill={k < 1 ? '#e03a2a' : '#5fd06a'} />
              </g>
            ))}
            <rect x={x + w - 8} y={9} width={5} height={4} fill="#2c2e32" />
            <rect x={x + w - 8} y={16} width={5} height={4} fill="#2c2e32" />
          </g>
        )
      })}
      <rect x={258} y={9} width={6} height={11} rx={1} fill="#2c2e32" stroke="#55585e" strokeWidth={0.5} />
    </>
  )
}

/** The device's front panel on the AMP or WIRELESS page. */
export function DeviceFront({ model, className }: { model: string; className?: string }) {
  const wireless = familyOf(model) === 'wireless'
  return (
    <svg className={className} viewBox={wireless ? '0 0 300 30' : '0 0 300 60'} role="img" aria-label={model}>
      {wireless ? wirelessFront(model) : ampFront(model)}
    </svg>
  )
}
