// The console's front edge, which the photo from above does not show: the recess under the arm rest with BRIGHTNESS of the
// light below the console, the headphone hanger and PHONES A, B (OM p.72). Sizes and places: Yamaha's drawing of the CSD-R7
// (1548.6 mm wide = the canvas), the plate's lettering: OM p.72. TODO(verify) its colours; no photo shows it.

import { memo } from 'react'
import { PM7_CANVAS } from '../layout'
import { T } from './parts'

const EDGE = `M80 1825H3545V${PM7_CANVAS.height}H80Z`
const at = (x: number, y: number) => `translate(${x} ${y})`
const [L, R, BOTTOM] = [2873, 3404, 1961]
const plate = `M${L} 1855H${R}V${BOTTOM - 26}Q${R} ${BOTTOM} ${R - 26} ${BOTTOM}H${L + 26}Q${L} ${BOTTOM} ${L} ${BOTTOM - 26}Z`
/** The frame round PHONES A or B, open under its name. */
const frame = (x0: number, x1: number, mid: number, gap: number) => `M${mid - gap} 1949.6H${x0 + 5}Q${x0} 1949.6 ${x0} 1944.6V1869Q${x0} 1864 ${x0 + 5} 1864H${x1 - 5}Q${x1} 1864 ${x1} 1869V1944.6Q${x1} 1949.6 ${x1 - 5} 1949.6H${mid + gap}`

const MARKS = Array.from({ length: 51 }, (_, i) => ((-150 + i * 6) * Math.PI) / 180)
const mark = (t: number, r: number) => `${(Math.sin(t) * r).toFixed(1)} ${(-Math.cos(t) * r).toFixed(1)}`
const FLUTES = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).map((t) => `M${mark(t, 11.4)}L${mark(t, 15.4)}`).join('')
/** The black knobs of the panel (parts.tsx Pointer), seen straight on. */
const Knob = ({ id, x, y, turn }: { id: string; x: number; y: number; turn: number }) => (
  <g data-knob={id} data-wheel="" className="pm7-knob" transform={at(x, y)}>
    <path d={MARKS.map((t, i) => (i % 5 ? '' : `M${mark(t, 17.6)}L${mark(t, 21.6)}`)).join('')} className="pm7-tick" />
    <path d={MARKS.map((t, i) => (i % 5 ? `M${mark(t, 19)}L${mark(t, 20.2)}` : '')).join('')} className="pm7-tick is-dot" />
    <circle cy={1.2} r={16.4} fill="#04060a" />
    <circle r={15.6} fill="#12151b" stroke="#2c323d" strokeWidth={0.8} />
    <g transform={`rotate(${-150 + turn * 300})`}>
      <path d={FLUTES} stroke="#3b424f" strokeWidth={2} />
      <circle r={11.2} fill="url(#pm7-hanger)" stroke="#0b0d12" strokeWidth={0.8} />
      <rect x={-1.6} y={-15.4} width={3.2} height={15} rx={0.8} className="pm7-pointer-line" />
    </g>
  </g>
)

const Jack = ({ id, x, plugged }: { id: string; x: number; plugged: boolean }) => (
  <g data-key={id} className="pm7-key" transform={at(x, 1901)}>
    <rect x={-20} y={-20} width={40} height={42} fill="transparent" />
    <circle r={13.6} className="pm7-xlr-edge" />
    <circle r={12.2} fill="#7d8592" />
    <circle r={9.6} fill="#4b515c" />
    <circle r={7.6} className="pm7-xlr-gap" />
    {plugged && (
      <g>
        <path d={`M0 0C2 26 ${x < 3200 ? -6 : 6} 40 0 66`} className="pm7-cord" />
        <circle r={10.4} fill="#0b0c0f" stroke="#3b414d" strokeWidth={1.2} />
        <circle r={6.4} fill="#17191f" stroke="#2c313a" strokeWidth={0.8} />
        <path d="M-7 -5A8.6 8.6 0 0 1 4 -7.6" fill="none" stroke="#8a93a3" strokeWidth={1.1} strokeLinecap="round" />
      </g>
    )}
  </g>
)

export const FrontEdge = memo(function FrontEdge({ phones, plug, light }: { phones: number[]; plug: number; light: number }) {
  const slot = (x: number) => (
    <g key={x} transform={at(x, 1911)}>
      <rect x={-5} y={-28} width={10} height={57} rx={5} fill="#07090d" stroke="#4d5666" strokeWidth={0.9} />
      <path d="M-5 -13H5M-5 13H5" stroke="#4d5666" strokeWidth={0.9} />
      <rect x={-3.6} y={-12} width={7.2} height={24} fill="#2a303c" />
    </g>
  )
  const foot = (x: number) => <g key={x}><rect x={x} y={1899} width={55} height={56} fill="#0b0e13" stroke="#2b323e" /><path d={`M${x + 1} 1904.6H${x + 54}M${x + 1} 1951H${x + 54}`} stroke="#2b323e" /></g>
  return (
    <g>
      <path d={EDGE} fill="url(#pm7-under)" />
      <path d="M80 1879.4H3545M80 1890.4H3545" stroke="#2a313d" strokeWidth={1.1} />
      {light > 0 && <path d={EDGE} fill="url(#pm7-underlight)" opacity={light} />}
      {foot(107)}{foot(3463)}
      <Knob id="light" x={2656} y={1853} turn={light} />
      <path d={plate} fill="url(#pm7-edge-plate)" stroke="#0a0c11" strokeWidth={1.6} />
      <path d={`M${L + 3} 1857.4H${R - 3}`} stroke="#5d687a" strokeWidth={1.4} />
      <path d={`M${L + 20} ${BOTTOM - 4}H${R - 20}`} stroke="#0c0f15" strokeWidth={1} />
      {/* headphone hanger: pushed in */}
      <g transform={at(2916, 1898.6)}><circle r={23.6} fill="#0a0c10" /><circle r={22.4} fill="#2d3440" /><circle r={18.8} fill="url(#pm7-hanger)" stroke="#0e1116" strokeWidth={1} /></g>
      <path d={frame(3023.6, 3191.6, 3121.6, 27)} className="pm7-edge-frame" />
      <path d={frame(3204.8, 3372.8, 3274.2, 27)} className="pm7-edge-frame" />
      {([[3063.6, 3121.6, 'A'], [3333.4, 3274.2, 'B']] as const).map(([knob, name, ab], i) => (
        <g key={ab}>
          <T x={knob} y={1874} s={8}>LEVEL</T>
          <Knob id={`phones-${i + 1}`} x={knob} y={1902} turn={phones[i]} />
          <T x={knob - 22} y={1921} s={7.6}>0</T><T x={knob + 22} y={1921} s={7.6}>10</T>
          <T x={name} y={1949.6} s={8.4}>{`PHONES  ${ab}`}</T>
        </g>
      ))}
      {[3122, 3274.4].map(slot)}
      {[3169, 3227.8].map((x, i) => (
        <g key={x}>
          <use href="#pm7-screw-light" x={x} y={1877.6} />
          <Jack id={`phones-jack-${i + 1}`} x={x} plugged={(plug ? 1 : 0) === i} />
        </g>
      ))}
    </g>
  )
})
