// The console's front edge, which the photo from above does not show: the recess under the arm rest with its vents, the
// headphone hanger and PHONES A, B. Sizes and places: Yamaha's drawing of the CSD-R7 (1548.6 mm wide = the canvas) and
// OM p.72 (vents, screws); under it the base and the feet it stands on, from the same drawing; colours, hanger, cable guards, jacks, screws and the ends of the scales: a photo of
// the plate from the front (docs/kaynaklar/pm7-farklar.md). TODO(verify) BRIGHTNESS: on the drawing, not on OM p.72.

import { memo } from 'react'
import { T } from './parts'

const EDGE = 'M80 1825H3545V1966H80Z'
const PRINT = 'pm7-print is-edge'
const at = (x: number, y: number) => `translate(${x} ${y})`
const [L, R, BOTTOM] = [2873, 3404, 1961]
const plate = `M${L} 1855H${R}V${BOTTOM - 26}Q${R} ${BOTTOM} ${R - 26} ${BOTTOM}H${L + 26}Q${L} ${BOTTOM} ${L} ${BOTTOM - 26}Z`
/** The frame round PHONES A or B, open under its name. */
const frame = (x0: number, x1: number, mid: number, gap: number) => `M${mid - gap} 1949.6H${x0 + 5}Q${x0} 1949.6 ${x0} 1944.6V1869Q${x0} 1864 ${x0 + 5} 1864H${x1 - 5}Q${x1} 1864 ${x1} 1869V1944.6Q${x1} 1949.6 ${x1 - 5} 1949.6H${mid + gap}`

const MARKS = Array.from({ length: 51 }, (_, i) => ((-150 + i * 6) * Math.PI) / 180)
const mark = (t: number, r: number) => `${(Math.sin(t) * r).toFixed(1)} ${(-Math.cos(t) * r).toFixed(1)}`
const FLUTES = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).map((t) => `M${mark(t, 11.4)}L${mark(t, 15.4)}`).join('')
/** The ends of a dial's scale, led to its 0 and 10. */
const ENDS = 'M-10.8 18.7L-11.8 20.2H-16.6M10.8 18.7L11.8 20.2H16.2'

/** Vents (OM p.72): 161 columns in 4 rows, the middle rows with two gaps; each run is one dashed line. */
const [VENT, PITCH] = [191, 16.38]
const RUNS = [[1897.6, 0, 160], ...[1914.4, 1931.2].flatMap((y) => [[y, 0, 50], [y, 55, 110], [y, 115, 160]]), [1948, 0, 160]]
const vent = (i: number) => (VENT + i * PITCH).toFixed(1)
const Vents = () => (
  <g data-part="vents" stroke="#010203" strokeWidth={10.8} strokeDasharray={`6 ${PITCH - 6}`}>
    {RUNS.map(([y, from, to]) => <path key={`${y} ${from}`} d={`M${vent(from)} ${y}H${(VENT + to * PITCH + 6).toFixed(1)}`} />)}
  </g>
)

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
    <circle cx={2.4} cy={2} r={14.4} fill="#0b0e14" fillOpacity={0.4} />
    <circle r={13.6} fill="#0a0b0d" stroke="#2b2f36" strokeWidth={0.8} />
    <circle r={10} fill="url(#pm7-chrome)" />
    <circle r={7.9} fill="#020203" stroke="#4a4a49" strokeWidth={0.7} />
    {plugged && (
      <g>
        <path d={`M0 0C2 40 ${x < 3200 ? -8 : 8} 90 0 145`} className="pm7-cord" />
        <circle r={10.4} fill="#0b0c0f" stroke="#3b414d" strokeWidth={1.2} />
        <circle r={6.4} fill="#17191f" stroke="#2c313a" strokeWidth={0.8} />
        <path d="M-7 -5A8.6 8.6 0 0 1 4 -7.6" fill="none" stroke="#8a93a3" strokeWidth={1.1} strokeLinecap="round" />
      </g>
    )}
  </g>
)

const rubber = (x: number) => <path data-part="rubber" d={`M${x - 31} 2008L${x - 29} 2041Q${x - 28} 2044 ${x - 25} 2044L${x + 25} 2044Q${x + 28} 2044 ${x + 29} 2041L${x + 31} 2008Z`} fill="#050608" stroke="#1b1f25" strokeWidth={1} />

/** A foot of the console: block, tapered shoe, rubber. */
const Stand = ({ x, top }: { x: number; top: number }) => (
  <g data-part="stand">
    {rubber(x + 105.5)}
    <path d={`M${x + 6} 1994H${x + 205}L${x + 198} 2025H${x + 13}Z`} fill="#0b0d11" stroke="#262b33" strokeWidth={1.1} />
    <path d={`M${x + 35} 1995V2024M${x + 176} 1995V2024`} stroke="#262b33" strokeWidth={1} />
    <path d={`M${x} ${top}H${x + 211}V1991Q${x + 211} 1995 ${x + 207} 1995H${x + 4}Q${x} 1995 ${x} 1991Z`} fill="#14171c" stroke="#2b3038" strokeWidth={1.2} />
    <path d={`M${x + 1} ${top + 3.5}H${x + 210}`} stroke="#3b424d" strokeWidth={1.2} />
  </g>
)

export const FrontEdge = memo(function FrontEdge({ phones, plug, light }: { phones: number[]; plug: number; light: number }) {
  /** The U-shaped guard that keeps a plug's cable, seen straight on: a glossy black bar and its shadow. */
  const guard = (x: number) => (
    <g key={x} data-part="guard" transform={at(x, 1910)}>
      <rect x={1} y={-24} width={15} height={56} rx={6} fill="#0b0e14" fillOpacity={0.32} />
      <rect x={-5.2} y={-28} width={10.4} height={56} rx={5.2} fill="#07080a" stroke="#1d2026" strokeWidth={0.8} />
      <path d="M-2.2 -17V13" stroke="#dfe3e8" strokeOpacity={0.55} strokeWidth={1.3} strokeLinecap="round" />
      <path d="M2.8 -22V22" stroke="#4a4f58" strokeOpacity={0.6} strokeWidth={0.9} strokeLinecap="round" />
    </g>
  )
  const foot = (x: number) => <g key={x}><rect x={x} y={1899} width={55} height={56} fill="#050608" stroke="#2b323e" /><path d={`M${x + 1} 1904.6H${x + 54}M${x + 1} 1951H${x + 54}`} stroke="#2b323e" /></g>
  return (
    <g>
      <path d="M158 1964H3467V2006Q3467 2009 3464 2009H161Q158 2009 158 2006Z" fill="#090a0d" stroke="#1d2127" strokeWidth={1} />
      {rubber(1811)}
      <Stand x={3032} top={1955} />
      <path d={EDGE} fill="url(#pm7-under)" />
      <path d="M80 1965.4H3545" stroke="#0a0c10" strokeWidth={1.4} />
      {/* the cheeks' shadow on the recessed face */}
      {[80, 3531].map((x) => <path key={x} d={`M${x} 1825h14V1966h-14Z`} fill="#05070a" fillOpacity={0.45} />)}
      <path d="M80 1879.4H3545M80 1890.4H3545" stroke="#0d1015" strokeOpacity={0.7} strokeWidth={1.1} />
      {light > 0 && <path d={EDGE} fill="url(#pm7-underlight)" opacity={light} />}
      <Vents />
      <Stand x={382} top={1911} />
      {foot(107)}{foot(3463)}
      <Knob id="light" x={2656} y={1853} turn={light} />
      <path d={plate} fill="url(#pm7-edge-plate)" stroke="#0a0c11" strokeWidth={1.6} />
      {[2899.5, 3058, 3220, 3379].map((x) => <use key={x} href="#pm7-screw-black" x={x} y={1842.2} />)}
      <path d={`M${L + 3} 1857.2H${R - 3}`} stroke="#5d6675" strokeOpacity={0.7} strokeWidth={1.1} />
      <path d={`M${L + 20} ${BOTTOM - 4}H${R - 20}`} stroke="#7c8593" strokeOpacity={0.5} strokeWidth={1} />
      {/* headphone hanger: pushed in, a satin cap in its chrome collar */}
      <g data-part="hanger" transform={at(2916, 1898.6)}>
        <circle cx={7} cy={5} r={24.5} fill="#0b0e14" fillOpacity={0.35} />
        <circle r={23.6} fill="#0d0f13" />
        <circle r={22.4} fill="url(#pm7-chrome)" />
        <circle r={20} fill="#1d1f22" />
        <circle r={18.8} fill="url(#pm7-satin)" stroke="#77787a" strokeWidth={0.9} />
      </g>
      <path d={frame(3023.6, 3191.6, 3121.6, 27)} className="pm7-edge-frame" />
      <path d={frame(3204.8, 3372.8, 3274.2, 27)} className="pm7-edge-frame" />
      {([[3063.6, 3121.6, 'A'], [3333.4, 3274.2, 'B']] as const).map(([knob, name, ab], i) => (
        <g key={ab}>
          <T x={knob} y={1873} s={8.8} c={PRINT}>LEVEL</T>
          <Knob id={`phones-${i + 1}`} x={knob} y={1902} turn={phones[i]} />
          <path data-part="scale-end" d={ENDS} transform={at(knob, 1902)} className="pm7-edge-scale" />
          <T x={knob - 20.4} y={1922} s={7.4} c={PRINT}>0</T><T x={knob + 22} y={1922} s={7.4} c={PRINT}>10</T>
          <T x={name} y={1949.6} s={8.4} c={PRINT}>{`PHONES ${ab}`}</T>
        </g>
      ))}
      {[3121.8, 3274].map(guard)}
      {[3169, 3227.8].map((x, i) => (
        <g key={x}>
          <use href="#pm7-screw-black" x={x} y={1877.6} />
          <Jack id={`phones-jack-${i + 1}`} x={x} plugged={(plug ? 1 : 0) === i} />
        </g>
      ))}
    </g>
  )
})
