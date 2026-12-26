// What the panels of the plug-ins are made of (PlugPanels.tsx): knobs, switches, lamps, meters, all bound to a parameter by its name.

import { createContext, useContext, type ReactNode } from 'react'
import type { Pm7Meters } from '../meters'
import { unitOf } from '../audio/rackParams'
import { plugPos, plugText, plugValue } from '../model/rack'
import { knobName } from '../model/rackMenu'
import type { PlugUnit } from '../model/rackState'
import { F as Text, Flat, Up, type TextLook } from './flat'
import { MARKS } from './panels/marks'
import { SIGNATURE, YAMAHA } from './logos'
import { useMeter } from './parts'
import type { Tools } from './windowParts'

export interface PanelProps { t: Tools; at: number; side: number; u: PlugUnit }
export const PanelContext = createContext<PanelProps | null>(null)
export const usePlug = () => {
  const p = useContext(PanelContext)!
  const { u, side, at, t } = p
  return {
    ...p, val: (n: string) => plugValue(u, side, n), num: (n: string) => { const v = plugValue(u, side, n); return typeof v === 'number' ? v : 0 }, pos: (n: string) => plugPos(u, side, n), txt: (n: string) => plugText(u, side, n),
    is: (n: string, v = 'ON') => plugValue(u, side, n) === v, meter: unitOf(t.s, { kind: 'plug', at, side }),
  }
}
type Num = number
/** The manual's lettering is a little larger and wider than ours of that size. */
export const F = (p: TextLook) => { const text = <Text {...p} s={(p.s ?? 8) * 1.05} wide={(p.wide ?? 1) * 1.05} />; return p.bold === false && p.font !== LCD ? <g stroke={p.fill ?? '#eef1f6'} strokeWidth={0.28}>{text}</g> : text }
/** A traced name where it stands in the manual's picture. */
export const Mark = ({ name, fill, x, y, k = 1 }: { name: string; fill: string; x?: number; y?: number; k?: number }) => { const [a, b, d] = MARKS[name]; return <path transform={`translate(${x ?? a} ${y ?? b})${k === 1 ? '' : ` scale(${k})`}`} d={d} fill={fill} pointerEvents="none" /> }
/** Where a drawing pixel stands on the screen. */
const Place = createContext((x: number, y: number): [number, number] => [x, y])
/** The panel in the middle of its window: `w` by `h` pixels of the screen, drawn at `size`. */
export function Sheet({ w, h, size: [W, H] = [w, h], children }: { w: number; h: number; size?: [number, number]; children: ReactNode }) {
  const { t } = usePlug()
  const [x, y] = [514 - w / 2, 303.5 - h / 2]
  return <Place value={(a, b) => [x + (a * w) / W, y + (b * h) / H]}><Flat t={t} x={x} y={y} w={w} h={h} size={[W, H]}>{children}</Flat></Place>
}
/** Opens the list of a parameter's values under a field `w` wide that ends at (x, y). */
export function Drop({ n, x, y, w, children }: { n: string; x: number; y: number; w: number; children: ReactNode }) {
  const { t } = usePlug()
  const at = useContext(Place)
  const [[a, b], [c]] = [at(x, y), at(x + w, y)]
  return <g data-btn={`list|plug|${n.replaceAll(' ', '_')}|${Math.round(a)}|${Math.round(b + 166)}|${Math.round(c - a)}|${'lc'[t.bay]}`} role="button" aria-label={n} className="pm7-btn">{children}</g>
}
/** Something that turns a parameter: dragged, or the wheel over it. */
export function Turn({ n, x, y, r, w, h, children }: { n: string; x: Num; y: Num; r?: Num; w?: Num; h?: Num; children?: ReactNode }) {
  const { t, at, side } = usePlug()
  const name = knobName(at, side, n)
  const lit = t.s.ui.touch === name
  return (
    <g data-turn={`${'lc'[t.bay]}||${name}`} role="slider" aria-label={n} className="pm7-btn">
      {r ? <Up x={x} y={y}><circle r={r * 1.12} fill="#000" fillOpacity={0} />{children}{lit && <circle r={r * 1.24} fill="none" stroke="#b13e9c" strokeWidth={2} />}</Up> : <>{children}<rect x={x} y={y} width={w} height={h} fill="#000" fillOpacity={0} stroke={lit ? '#b13e9c' : 'none'} strokeWidth={2} /></>}
    </g>
  )
}
/** Something that sets a parameter to `to`, or to its next value. */
export function Press({ n, to = '', children }: { n: string; to?: string; children: ReactNode }) {
  return <g data-btn={`rk-press|${n}|${to}`} role="button" aria-label={`${n} ${to}`.trim()} className="pm7-btn">{children}</g>
}

const polar = (deg: number, r: number): [number, number] => [Math.sin((deg * Math.PI) / 180) * r, -Math.cos((deg * Math.PI) / 180) * r]
const spread = (i: number, n: number, from: number, to: number) => (n > 1 ? from + ((to - from) * i) / (n - 1) : from)
export interface Dialing { from?: number; to?: number }
/** Marks round a knob: `n` lines or dots from one end of its way to the other. */
export function Marks({ x, y, n, r, len = 4, ink = '#e5e5e7', w = 0.9, dot, from = -140, to = 140, ring }: Dialing & { x: Num; y: Num; n: number; r: number; len?: number; ink?: string; w?: number; dot?: number; ring?: boolean }) {
  const at = Array.from({ length: n }, (_, i) => spread(i, n, from, to))
  const [a, b] = [polar(from, r), polar(to, r)]
  return <Up x={x} y={y}>{dot ? at.map((d) => { const [p, q] = polar(d, r); return <circle key={d} cx={p} cy={q} r={dot} fill={ink} /> }) : <path d={at.map((d) => { const [p, q, e, f] = [...polar(d, r), ...polar(d, r + len)]; return `M${p.toFixed(1)} ${q.toFixed(1)}L${e.toFixed(1)} ${f.toFixed(1)}` }).join('')} stroke={ink} strokeWidth={w} />}{ring && <path d={`M${a[0]} ${a[1]}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b[0]} ${b[1]}`} fill="none" stroke={ink} strokeWidth={w} />}</Up>
}
/** Values round a knob, evenly over its way unless each has its own angle. */
export const Values = ({ x, y, r, list, s = 9, ink = '#e5e5e7', bold = false, from = -140, to = 140, font }: Dialing & { x: Num; y: Num; r: number; list: (string | [string, number])[]; s?: number; ink?: string; bold?: boolean; font?: string }) => (
  <>{list.map((l, i) => { const [label, deg] = typeof l === 'string' ? [l, spread(i, list.length, from, to)] : l; const [a, b] = polar(deg, r); return label && <F key={i} x={x + a * 0.927} y={y + b * 1.044} s={s} fill={ink} bold={bold} font={font}>{label}</F> })}</>
)

export type Look = 'cap' | 'steel' | 'flute' | 'tear' | 'bar' | 'gear' | 'cog' | 'chicken' | 'key'
/** Twelve or so scallops round a circle. */
const wavy = (r: number, n: number, deep: number) => { const p = Array.from({ length: n * 2 }, (_, i) => polar((i * 180) / n, i % 2 ? r * (1 - deep) : r)); return `M${p.map(([a, b]) => `${a.toFixed(2)} ${b.toFixed(2)}`).join('L')}Z` }
interface KnobProps extends Dialing { n: string; x: Num; y: Num; r: number; look?: Look; fill?: string; rim?: string; ink?: string }
/** A knob: `cap` a coloured top in a rim, `steel` spun metal, `flute` a grey one with a dot, `tear` and `chicken` point with their shape, `bar` has a grip, `gear` an eight-sided dome, `cog` a scalloped edge and rings, `key` a flat handle. */
export function Knob({ n, x, y, r, look = 'cap', fill = '#323234', rim = '#c4c4c6', ink = '#fff', from = -140, to = 140 }: KnobProps) {
  const { pos } = usePlug()
  const deg = from + (to - from) * Math.min(1, Math.max(0, pos(n)))
  const line = (a: number, b: number, w: number, c = ink) => <path d={`M0 ${-a * r}V${-b * r}`} stroke={c} strokeWidth={w * r} strokeLinecap="round" />
  return (
    <Turn n={n} x={x} y={y} r={r}>
      <ellipse cx={r * 0.18} cy={r * 0.26} rx={r * (look === 'key' ? 0.76 : 1.04)} ry={r * (look === 'key' ? 0.76 : 1.02)} fill="#000" fillOpacity={0.34} />
      {look === 'cap' && <><circle r={r} fill={rim} stroke="#202022" strokeWidth={r * 0.05} /><circle r={r * 0.86} fill="none" stroke="#000" strokeOpacity={0.22} strokeWidth={r * 0.14} strokeDasharray={`${r * 0.09} ${r * 0.09}`} /><circle r={r * 0.74} fill={fill} /><circle r={r * 0.74} fill="url(#pm7-p-shine)" /></>}
      {look === 'steel' && <><path d={wavy(r, 22, 0.05)} fill="#39393b" /><circle r={r * 0.82} fill="url(#pm7-p-steel)" /><path d={`M${polar(30, r * 0.8)}A${r * 0.8} ${r * 0.8} 0 0 1 ${polar(75, r * 0.8)}L0 0ZM${polar(210, r * 0.8)}A${r * 0.8} ${r * 0.8} 0 0 1 ${polar(255, r * 0.8)}L0 0Z`} fill="#fff" fillOpacity={0.35} /></>}
      {look === 'flute' && <><path d={wavy(r, 18, 0.1)} fill={fill} stroke="#252527" strokeWidth={r * 0.05} /><circle r={r * 0.68} fill={rim} stroke="#fff" strokeOpacity={0.3} strokeWidth={r * 0.05} /><circle r={r * 0.68} fill="url(#pm7-p-shine)" /></>}
      <g transform={`rotate(${deg.toFixed(1)})`}>
        {look === 'cap' && line(0.7, 0.1, 0.13)}
        {look === 'steel' && line(0.98, 0.42, 0.11, ink)}
        {look === 'flute' && line(0.95, 0.72, 0.13)}
        {look === 'tear' && <><path d={`M0 ${-r * 1.32}Q${r * 0.2} ${-r * 0.94} ${r * 0.62} ${-r * 0.66}A${r * 0.9} ${r * 0.9} 0 0 1 ${r * 0.62} ${r * 0.66}Q${r * 0.22} ${r * 0.92} 0 ${r * 1.3}Q${-r * 0.22} ${r * 0.92} ${-r * 0.62} ${r * 0.66}A${r * 0.9} ${r * 0.9} 0 0 1 ${-r * 0.62} ${-r * 0.66}Q${-r * 0.2} ${-r * 0.94} 0 ${-r * 1.32}Z`} fill={fill} stroke="#252527" strokeWidth={r * 0.05} /><circle r={r * 0.62} fill="url(#pm7-p-shine)" />{line(1.02, 0.62, 0.11)}</>}
        {look === 'chicken' && <><circle r={r * 0.86} fill="#1e1e20" /><path d={`M${-r * 0.2} ${-r * 1.18}H${r * 0.2}L${r * 0.42} ${r * 0.66}Q0 ${r * 1.02} ${-r * 0.42} ${r * 0.66}Z`} fill={fill} stroke="#000" strokeWidth={r * 0.05} /><path d={`M${-r * 0.2} ${-r * 1.18}L${-r * 0.42} ${r * 0.66}`} stroke="#fff" strokeOpacity={0.25} strokeWidth={r * 0.07} />{line(1.1, 0.2, 0.12)}</>}
        {look === 'bar' && <><circle r={r} fill="#1e1e20" stroke="#434345" strokeWidth={r * 0.05} /><rect x={-r * 0.26} y={-r * 0.94} width={r * 0.52} height={r * 1.88} rx={r * 0.1} fill="url(#pm7-p-bar)" stroke="#000" strokeWidth={r * 0.04} />{line(0.86, 0.12, 0.09)}</>}
        {look === 'gear' && <><path d={wavy(r, 8, 0.09)} fill="#28282a" stroke="#131315" strokeWidth={r * 0.05} strokeLinejoin="round" />{line(0.98, 0.36, 0.13)}</>}
        {look === 'cog' && <><path d={wavy(r, 9, 0.12)} fill="#2a2a2c" stroke="#000" strokeWidth={r * 0.05} strokeLinejoin="round" />{[0.72, 0.52, 0.32, 0.14].map((k) => <circle key={k} r={r * k} fill="#333335" stroke="#575759" strokeWidth={r * 0.035} />)}{line(0.98, 0.72, 0.09)}</>}
        {look === 'key' && <><circle r={r * 0.7} fill="#242426" /><rect x={-r * 0.34} y={-r} width={r * 0.68} height={r * 2} rx={r * 0.1} fill="url(#pm7-p-bar)" stroke="#000" strokeWidth={r * 0.05} />{line(0.94, 0.3, 0.14)}</>}
      </g>
      {look === 'steel' && <circle r={r * 0.4} fill="url(#pm7-p-steel)" stroke="#646466" strokeWidth={r * 0.04} />}
      {(look === 'gear' || look === 'cog') && <circle r={r * 0.9} fill="url(#pm7-p-gear)" fillOpacity={look === 'cog' ? 0.45 : 1} />}
    </Turn>
  )
}
/** Two positions and more of a bat of polished metal; `list`: its values from the top down (or from left to right). */
export function Bat({ n, x, y, list, h = 18, flat }: { n: string; x: Num; y: Num; list: string[]; h?: number; flat?: boolean }) {
  const { val } = usePlug()
  const at = Math.max(0, list.indexOf(String(val(n))))
  const p = list.length > 1 ? (at / (list.length - 1)) * 2 - 1 : 0
  return <Press n={n} to={list[(at + 1) % list.length]}><Up x={x} y={y} rot={flat ? -90 : 0}><rect x={-h * 0.8} y={-h * 1.5} width={h * 1.6} height={h * 3} fill="#000" fillOpacity={0} /><path d={wavy(h * 0.62, 6, 0.12)} fill="#908574" stroke="#29292b" strokeWidth={1} /><circle r={h * 0.36} fill="#242426" /><path d={`M${-h * 0.16} 0L${-h * 0.24} ${p * h}A${h * 0.25} ${h * 0.25} 0 0 ${p > 0 ? 0 : 1} ${h * 0.24} ${p * h}L${h * 0.16} 0Z`} fill="url(#pm7-p-bat)" stroke="#3b3b3d" strokeWidth={0.7} /><circle cy={p * h} r={h * 0.24} fill="#ded9cf" /></Up></Press>
}
/** A rocker: the pressed half darker. `list`: its values from the top down. */
export function Rocker({ n, x, y, w = 13, h = 34, list, light = '#d3d3d5', dark = '#737375', body = '#1a1a1c', flat }: { n: string; x: Num; y: Num; w?: number; h?: number; list: string[]; light?: string; dark?: string; body?: string; flat?: boolean }) {
  const { val } = usePlug()
  const at = Math.max(0, list.indexOf(String(val(n))))
  const k = list.length > 1 ? at / (list.length - 1) : 0
  // the end that is pressed lies in the shade
  const edge = -h / 2 + h * (0.36 + k * 0.28)
  return <Press n={n} to={list[(at + 1) % list.length]}><Up x={x} y={y} rot={flat ? -90 : 0}><rect x={-w / 2 - 2} y={-h / 2 - 2} width={w + 4} height={h + 4} rx={2} fill={body} /><rect x={-w / 2} y={-h / 2} width={w} height={h} rx={1} fill={light} /><rect x={-w / 2} y={k < 0.5 ? edge + h * 0.3 : -h / 2} width={w} height={h * 0.34} fill={dark} /><path d={`M${-w / 2} ${k < 0.5 ? edge + h * 0.3 : edge - h * 0.3 + h * 0.02}h${w}`} stroke="#000" strokeOpacity={0.45} strokeWidth={0.9} /></Up></Press>
}
export const Lamp = ({ x, y, r = 5, on, color = '#ee392d', off, rim = '#39393b' }: { x: Num; y: Num; r?: number; on: boolean; color?: string; off?: string; rim?: string }) => <Up x={x} y={y}>{on && <circle r={r * 1.6} fill={color} fillOpacity={0.16} />}<circle r={r * 1.22} fill={rim} /><circle r={r} fill={on ? color : off ?? '#5b2a26'} /><circle cx={-r * 0.25} cy={-r * 0.3} r={r * 0.36} fill="#fff" fillOpacity={on ? 0.75 : 0.18} /></Up>
/** A lamp that is a switch, too. */
export const LampKey = ({ n, ...lamp }: { n: string; x: Num; y: Num; r?: number; color?: string; off?: string; rim?: string }) => { const { is } = usePlug(); return <Press n={n}><Lamp {...lamp} on={is(n)} /></Press> }

/** A value in its small display. */
export function Read({ n, x, y, w, h = 13, s = 10, ink = '#f2f4f6', bg = '#111113', a, font, text }: { n: string; x: Num; y: Num; w: number; h?: number; s?: number; ink?: string; bg?: string; a?: 'start' | 'end'; font?: string; text?: string }) {
  const { txt } = usePlug()
  return <g pointerEvents="none"><rect x={x} y={y} width={w} height={h} rx={1} fill={bg} /><F x={a === 'end' ? x + w - 4 : a === 'start' ? x + 4 : x + w / 2} y={y + h / 2} s={s} fill={ink} bold={false} a={a} font={font}>{text ?? txt(n)}</F></g>
}
export const LCD = "'Lucida Console', 'DejaVu Sans Mono', Menlo, monospace"

/** What the units report: dBFS in and out, the gain reduction (≤ 0), the bands. */
export const useIo = (out: boolean, side?: number) => { const { meter: [id, k] } = usePlug(); return useMeter((m: Pm7Meters) => m.rack[id]?.io[(out ? 2 : 0) + (side ?? k)] ?? -120) }
export const useGr = (side?: number) => { const { meter: [id, k] } = usePlug(); return useMeter((m: Pm7Meters) => m.rack[id]?.gr[side ?? k] ?? 0) }
/** Whole tenths, so a still needle does not draw again. */
export const useBands = () => { const { meter: [id, k] } = usePlug(); const s = useMeter((m: Pm7Meters) => (m.rack[id]?.x[k] ?? []).map((v) => v.toFixed(1)).join()); return s ? s.split(',').map(Number) : [] }

/** Degrees of the needle for VU −20…+3. */
const VU: [number, number][] = [[-20, -46], [-10, -30], [-7, -22], [-5, -14], [-3, -4], [-2, 2], [-1, 9], [0, 17], [1, 26], [2, 36], [3, 46]]
const vuDeg = (v: number) => { if (v <= -20) return -48; for (let i = 1; i < VU.length; i++) if (v <= VU[i][0]) { const [[a, p], [b, q]] = [VU[i - 1], VU[i]]; return p + ((v - a) / (b - a)) * (q - p) } return 48 }
/** A VU meter, 0 VU at −20 dBFS and `down` below it; `gr` shows the gain reduction from 0 downwards. `dark`: a black face with a scale of 0-20 dB of reduction. */
export function Vu({ x, y, w, h, side, gr, input, down = 0, dark, off, face = '#d09447' }: { x: Num; y: Num; w: number; h: number; side?: number; gr?: boolean; input?: boolean; down?: number; dark?: boolean; off?: boolean; face?: string }) {
  const out = useIo(!input, side)
  const cut = useGr(side)
  const id = `${Math.round(x)}-${Math.round(y)}`
  // the needle turns below the face; the scale lies on the arc it draws
  const [cx, cy, R] = [x + w / 2, y + h * 1.24, h]
  const wide = (w / h) * 0.6
  const deg = dark ? -46 + Math.min(1, -cut / 20) ** 0.7 * 92 : off ? -48 : vuDeg(gr ? cut : out + 20 + down)
  const at = (d: number, r: number): [number, number] => { const [a, b] = polar(d * 0.98, R * r); return [cx + a * wide, cy + b] }
  const to = (d: number, a: number, b: number) => `M${at(d, a).map((v) => v.toFixed(1)).join(' ')}L${at(d, b).map((v) => v.toFixed(1)).join(' ')}`
  const arc = (a: number, b: number, r: number) => `M${Array.from({ length: 9 }, (_, i) => at(a + ((b - a) * i) / 8, r).map((v) => v.toFixed(1)).join(' ')).join('L')}`
  const ink = dark ? '#dddddf' : '#3d291a'
  const marks: [string, number][] = dark ? ['0', '4', '8', '12', '16', '20'].map((l, i) => [l, -46 + ((i * 4) / 20) ** 0.7 * 92]) : VU.map(([v, d]) => [v > 0 ? `+${v}` : String(v), d])
  const names = marks.filter(([l]) => dark || !(w / h < 2.2 ? ['-7', '-2', '-1', '+1'] : ['-2', '-1', '+1']).includes(l))
  return (
    <g pointerEvents="none">
      <clipPath id={`pm7-vu-${id}`}><rect x={x} y={y} width={w} height={h} /></clipPath>
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={2} fill="#18181a" stroke="#58585a" strokeWidth={1} /><rect x={x} y={y} width={w} height={h} fill={dark ? '#2c2c2e' : face} />{!dark && <rect x={x} y={y} width={w} height={h} fill="url(#pm7-p-glow)" />}
      <path d={arc(-46, dark ? 46 : 17, 0.86)} fill="none" stroke={ink} strokeWidth={0.9} />{!dark && <path d={arc(17, 46, 0.83)} fill="none" stroke="#c24836" strokeWidth={h * 0.09} />}
      <path d={marks.map(([, d]) => to(d, 0.86, 0.95)).join('')} stroke={ink} strokeWidth={0.9} />{names.map(([l, d]) => { const [a, b] = at(d, 1.05); return <F key={d} x={a} y={b} s={Math.max(5.6, h * 0.15)} fill={!dark && d > 17 ? '#c24836' : ink}>{l}</F> })}
      {dark ? <F x={cx} y={y + h * 0.66} s={h * 0.16} fill={ink} italic>dB</F> : ['VU', 'VU'].map((l, i) => <F key={i} x={x + (i ? w - h * 0.17 : h * 0.17)} y={y + h * 0.12} s={h * 0.14} fill={i ? '#c24836' : ink}>{l}</F>)}
      <g clipPath={`url(#pm7-vu-${id})`}><path d={`M${cx} ${cy}L${at(deg, 0.98).map((v) => v.toFixed(1)).join(' ')}`} stroke={dark ? '#fff' : '#2b211d'} strokeWidth={1.3} /></g>
    </g>
  )
}
/** A row or a column of small lamps; `level`: how many are lit. */
export const Bar = ({ x, y, n, w, h, dx = 0, dy = 0, lit, color, off = '#333335' }: { x: Num; y: Num; n: number; w: number; h: number; dx?: number; dy?: number; lit: number; color: (i: number) => string; off?: string }) => <g pointerEvents="none">{Array.from({ length: n }, (_, i) => <rect key={i} x={x + i * dx} y={y + i * dy} width={w} height={h} fill={i < lit ? color(i) : off} />)}</g>

export const Yamaha = ({ x, y, w, fill = '#e5e5e7' }: { x: Num; y: Num; w: number; fill?: string }) => <path transform={`translate(${x} ${y}) scale(${(w / 582.4).toFixed(4)}) translate(-231.2 -104.2)`} d={YAMAHA} fill={fill} pointerEvents="none" />
export const Signed = ({ x, y, k = 1, fill }: { x: Num; y: Num; k?: number; fill: string }) => <path transform={`translate(${x} ${y}) scale(${k}) translate(-2305 -420)`} d={SIGNATURE} fill={fill} pointerEvents="none" />
export const Screw = ({ x, y, r = 5, fill = '#8b8b8d' }: { x: Num; y: Num; r?: number; fill?: string }) => <Up x={x} y={y}><circle r={r} fill={fill} stroke="#29292b" strokeWidth={1} /><path d={`M${-r * 0.6} ${-r * 0.3}L${r * 0.6} ${r * 0.3}M${-r * 0.3} ${r * 0.6}L${r * 0.3} ${-r * 0.6}`} stroke="#29292b" strokeWidth={r * 0.24} /></Up>

export const PanelDefs = () => (
  <>
    <radialGradient id="pm7-p-shine" cx=".35" cy=".25" r=".9"><stop offset="0" stopColor="#fff" stopOpacity=".13" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".42" /></radialGradient>
    <radialGradient id="pm7-p-gear" cx=".33" cy=".38" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".62" /><stop offset=".4" stopColor="#cbcbcd" stopOpacity=".2" /><stop offset="1" stopColor="#cbcbcd" stopOpacity="0" /></radialGradient>
    <linearGradient id="pm7-p-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f5f4" /><stop offset=".45" stopColor="#959597" /><stop offset=".6" stopColor="#d2d2d4" /><stop offset="1" stopColor="#7d7d7f" /></linearGradient>
    <linearGradient id="pm7-p-bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#575759" /><stop offset=".3" stopColor="#39393b" /><stop offset="1" stopColor="#202022" /></linearGradient>
    <linearGradient id="pm7-p-bat" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8c857e" /><stop offset=".4" stopColor="#f2f2ec" /><stop offset="1" stopColor="#707072" /></linearGradient>
    <radialGradient id="pm7-p-glow" cx=".5" cy=".9" r=".9"><stop offset="0" stopColor="#faeabe" stopOpacity=".9" /><stop offset="1" stopColor="#fbf1d5" stopOpacity="0" /></radialGradient>
  </>
)
