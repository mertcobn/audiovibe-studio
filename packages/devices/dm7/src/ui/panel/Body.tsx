// Everything on the DM7's top panel that does not move, drawn once: lid, side cheeks, the wall with logos,
// USB ports and screen frames, the rail, the deck with its strips, scales and slots, the centre sections'
// displays, the arm rest. Places and tones measured on Yamaha's front photo (geo.ts); no photo is used.

import { memo } from 'react'
import { DM7_LOGO, YAMAHA } from '../logos'
import { CENTRE, COL_L, COL_R, EDGES, GLASS, LEFT, leanAt, MARKS, MINOR, px, r2, RIGHT, ROW, SEC_L, SEC_R, SLOT_DX, u, wx, type SectionGeo } from './geo'
import { T } from './T'

/** Colour of each knob's light, as set on the photo's console. */
const LIGHT = {
  l: Array.from({ length: 12 }, () => '#fefefe'),
  c: ['#ff6d67', '#ff6c72', '#ff6c6f', '#ff9692', '#ff9793', '#fb9c87', '#fcf259', '#fcf160', '#fcf05e', '#00eeae', '#07eaaf', '#01efae'],
  r: ['#fefefe', '#7eb1fb', '#00efaf', '#ff998f'],
}

const line = (x: number, y: number, a: number, b: number) => `M${r2(x + a)} ${y}H${r2(x + b)}`

/** The grey field of every other strip. */
const field = (x: number) => `M${px(x - 20.37, 510)} 510H${px(x + 20.37, 510)}L${px(x + 20.37, ROW.end)} ${ROW.end}H${px(x - 20.37, ROW.end)}Z`

function Strip({ x, n, light, pale }: { x: number; n: string; light: string; pale: boolean }) {
  const half = 20.37
  const at = (y: number) => px(x, y)
  const s = (y: number) => px(x + SLOT_DX, y)
  const l = at(ROW.light + 2.6)
  const ribs = Array.from({ length: 19 }, (_, i) => r2(570 + i * 1.33))
  return (
    <g>
      <ellipse cx={at(548)} cy={547} rx={14.4} ry={8} fill="url(#dm7-contact)" />
      {/* the light in front of the knob */}
      <path d={`M${r2(l - 9)} 556.4Q${r2(l + 0.9)} 559 ${r2(l + 10.4)} 556.4Q${r2(l + 11.3)} 556.2 ${r2(l + 11.2)} 557.2L${r2(l + 10.6)} 560.6Q${r2(l + 10.5)} 561.4 ${r2(l + 9.6)} 561.6Q${l} 563.8 ${r2(l - 9.6)} 561.6Q${r2(l - 10.4)} 561.4 ${r2(l - 10.3)} 560.6L${r2(l - 10)} 557.2Q${r2(l - 9.9)} 556.2 ${r2(l - 9)} 556.4Z`} fill={light} />
      {/* the ribbed band the SEL key stands in */}
      <path d={ribs.map((y) => `M${px(x - half + 1.8, y)} ${y}H${px(x + half - 1.8, y)}`).join('')} className={pale ? 'dm7-rib' : 'dm7-rib is-dark'} />
      {/* the fader's scale */}
      <path d={MINOR.map((y) => line(at(y), y, -17.4, 11)).join('')} className="dm7-tick is-minor" />
      <path d={MARKS.map(([y]) => line(at(y), y, -18, 11)).join('')} className="dm7-tick" />
      {MARKS.map(([y, t]) => <T key={y} x={r2(at(y) + (t === '∞' ? 11.6 : 12))} y={t === '∞' ? y - 0.8 : y} s={t === '∞' ? 6.6 : 4.9} k={t === '∞' ? 1.5 : 1.32} m={leanAt(x)} a="start" c="dm7-t is-scale">{t}</T>)}
      <path d={`M${s(692)} 692L${s(854.8)} 854.8`} className="dm7-slot-rim" />
      <path d={`M${s(692)} 692L${s(854.6)} 854.6`} className="dm7-slot" />
      <T x={at(ROW.num)} y={ROW.num} s={7.3} k={1.25} m={leanAt(x)} c="dm7-t is-num">{n}</T>
    </g>
  )
}

/** The bright lines between the strips of a bay, on the deck and on the wall under the screens. */
function Lines({ e }: { e: readonly number[] }) {
  const quad = (x: number, w: number, y0: number, y1: number, f: (x: number, y: number) => number) =>
    `M${r2(f(x, y0) - w / 2)} ${y0}h${w}L${r2(f(x, y1) + w / 2)} ${y1}h${-w}Z`
  const last = e.length - 1
  const of = (i: number) => (i === 0 ? e[0] - 0.8 : i === last ? e[last] + 0.8 : e[i])
  return <path className="dm7-line" d={e.map((_, i) => {
    const w = i === 0 || i === last ? 3.6 : 2
    return quad(of(i), w, 510.5, ROW.end, px) + quad(of(i), w, 460, 497.6, wx480)
  }).join('')} />
}
/** The strips go on up the wall under the screens: there they stand upright. */
const wx480 = (x: number, y: number) => 834 + (x - 834) * (0.9985 - 2.6e-5 * (y - 480))

/** Printing beside a big screen, and the FADER BANK field. */
function Column({ x }: { x: number }) {
  const t = (y: number, s: string, dx = 0) => <T x={r2(wx(x, y) + dx)} y={y} s={7.3} k={0.95} c="dm7-t is-wall">{s}</T>
  const q = (a: number, b: number, y0: number, y1: number, r: number) => {
    const l = (y: number) => r2(wx(x, y) + a)
    const e = (y: number) => r2(wx(x, y) + b)
    return `M${l(y0) + r} ${y0}H${e(y0) - r}q${r} 0 ${r} ${r}L${e(y1)} ${y1 - r}q0 ${r} ${-r} ${r}H${l(y1) + r}q${-r} 0 ${-r} ${-r}L${l(y0)} ${y0 + r}q0 ${-r} ${r} ${-r}Z`
  }
  const f = wx(x, 364)
  return (
    <g>
      <path d={q(-19, 19, 187.6, 327, 3.4)} fill="url(#dm7-bankfield)" />
      {t(136, 'HOME', -0.4)}{t(181.6, 'FADER BANK', -0.4)}{t(193.2, 'IN', -0.4)}{t(227.4, 'OUT', -0.4)}{t(261.4, 'DCA/DAW', -0.4)}{t(295.4, 'CUSTOM', -0.4)}
      {t(341, 'SENDS ON', -0.4)}{t(347.9, 'FADER', -0.4)}{t(390, 'ENCODER', -0.6)}{t(396.9, 'MODE', -0.6)}
      {/* the fader sign round SENDS ON FADER */}
      <path d={`M${r2(f + 8.8)} 351.4h8.2q1.7 0 1.7 1.7v22.4q0 1.7 -1.7 1.7H${r2(f - 19.4)}v-1.9h28.2Z`} className="dm7-sofsign" />
      {[355.6, 360.1, 364.6, 369].map((y) => <circle key={y} cx={r2(f + 15.2)} cy={y} r={1.7} className="dm7-sofdot" />)}
    </g>
  )
}

/** A screen's frame: four mitred bevels round the glass; `out` is how far each one reaches. */
function Frame({ g, id }: { g: readonly [number, number, number, number, number, number]; id: 'l' | 'c' | 'r' }) {
  const [tl, tr, br, bl, y0, y1] = g
  const [a, b, c, d, t, e] = [tl - (id === 'r' ? 3.6 : 6), tr + 4.6, br + 4.6, bl - 4.8, y0 - 4.4, y1 + 4.4]
  return (
    <g>
      <path d={`M${a} ${t}H${b}L${tr} ${y0}H${tl}Z`} className="dm7-frame-top" />
      <path d={`M${a} ${t}L${tl} ${y0}L${bl} ${y1}L${d} ${e}Z`} fill="url(#dm7-frame-l)" />
      <path d={`M${b} ${t}L${tr} ${y0}L${br} ${y1}L${c} ${e}Z`} fill="url(#dm7-frame-r)" />
      <path d={`M${d} ${e}H${c}L${br} ${y1}H${bl}Z`} fill="url(#dm7-frame-b)" />
      <path d={`M${tl} ${y0}H${tr}L${br} ${y1}H${bl}Z`} className="dm7-glass" />
      <path d={`M${a} ${t}L${tl} ${y0}M${b} ${t}L${tr} ${y0}M${d} ${e}L${bl} ${y1}M${c} ${e}L${br} ${y1}M${a + 1} ${t}H${b - 1}`} className="dm7-mitre" />
      <path d={`M${tl + 0.3} ${y0 + 1}L${bl + 0.3} ${y1 - 1}M${a + 2} ${t + 1.1}H${b - 2}`} className="dm7-frame-hi" />
      <path d={`M${d + 1} ${e + 0.3}H${c - 1}`} className="dm7-mitre" />
    </g>
  )
}

function Usb({ x }: { x: number }) {
  return (
    <g>
      <T x={x - 10.2} y={83.6} s={8} c="dm7-t is-bright">USB</T>
      <g className="dm7-usbsign">
        <path d={`M${x + 2} 83.4H${x + 14.6}M${x + 5} 83.4L${x + 7.4} 80.7H${x + 10}M${x + 6.6} 83.4L${x + 9} 86.3H${x + 11.4}`} />
        <path d={`M${x + 14} 81.8L${x + 17.8} 83.4L${x + 14} 85Z`} className="is-fill" /><circle cx={x + 2.6} cy={83.4} r={1.5} className="is-fill" />
        <circle cx={x + 10.8} cy={80.7} r={1.1} className="is-fill" /><rect x={x + 11} y={85.2} width={2.2} height={2.2} className="is-fill" />
      </g>
      <rect x={x - 15} y={89.6} width={30} height={15.8} rx={1.6} fill="#0a0a0a" />
      <path d={`M${x - 13.6} 91.6h3.6v8.6h20v-8.6h3.6v11.4h-27.2Z`} fill="url(#dm7-metal)" />
      <rect x={x - 11.6} y={91} width={23.2} height={3} fill="#1a1a1a" />
      <rect x={x - 12} y={93.4} width={24} height={8} fill="#060606" />
      <path d={`M${x - 8.6} 97h2.4m3 0h2.4m3 0h2.4m3 0h2.4`} stroke="#4a4a4a" strokeWidth={0.8} />
      <rect x={x - 10} y={102.6} width={20} height={1.5} fill="#e4e4e4" />
    </g>
  )
}

type Lines4 = [string, ...string[]]
const UDK_L: [Lines4, Lines4][] = [[['IN', '1', '-12'], ['IN', '13', '-24']], [['IN', '25', '-36'], ['IN', '37', '-48']], [['IN', '49', '-60'], ['→', '61-120']]]
const UDK_R: [Lines4, Lines4][] = [
  [['SENDS ON', 'FADER', 'MIX 1', 'THIS BAY'], ['SENDS ON', 'FADER', 'MIX 2', 'THIS BAY']],
  [['TALKBACK', 'ON', 'LATCH', 'CURRENT'], ['MUTE', 'MUTE 1', 'ON']],
  [['SCENE', 'DEC RECALL'], ['SCENE', 'INC RECALL']],
]
/** The bank with the TAP Tempo keys (RM p.403). TODO(verify): which bank holds them from the factory. */
const UDK_TAP: [Lines4, Lines4][] = [[['TAP', 'TEMPO 1'], ['TAP', 'TEMPO 2']], [['TAP', 'TEMPO 3'], ['TAP', 'TEMPO 4']], [[''], ['']]]
const BAR_TAP: [string, string][] = [0, 1, 2].map(() => ['#c6c6c6', '#c6c6c6'])
const BAR_L: [string, string][] = [['#43fbd6', '#43fbd6'], ['#6dffde', '#6dffde'], ['#6dffde', '#c6c6c6']]
const BAR_R: [string, string][] = [['#43fbd6', '#76a8ff'], ['#ff92fb', '#ff8a8a'], ['#6dffde', '#6dffde']]

/** One LCD with the two bars under it and the print of its two keys. */
function Display({ d, text, bars, n, dots }: { d: SectionGeo['disp'][number]; text: [Lines4, Lines4]; bars: [string, string]; n: number; dots: boolean }) {
  const w = d.x1 - d.x0
  const h = d.y1 - d.y0
  const mid = d.split - d.x0
  const m = leanAt(u((d.x0 + d.x1) / 2, d.y0))
  const ky = d.keyY - d.y0
  return (
    <g transform={`matrix(1 0 ${m} 1 ${d.x0} ${d.y0})`}>
      <rect x={-2.8} y={-2.4} width={w + 5.4} height={h + 12.8} rx={1.6} className="dm7-lcdframe" />
      <rect width={w} height={h} rx={0.8} fill="url(#dm7-lcd)" />
      {dots && <rect x={1} y={1.4} width={w - 2} height={4.9} className="dm7-lcdhead" />}
      <rect x={mid - 0.8} y={dots ? 5 : 1} width={1.7} height={h - (dots ? 6 : 2)} className="dm7-lcdhead" />
      {text.map((t, k) => {
        const [a, b] = k ? [mid + 3.4, w - 3.2] : [3, mid - 4.4]
        const c = (a + b) / 2
        if (dots) return (
          <g key={k}>
            <T x={c} y={3.9} s={4.3} k={1.32} c="dm7-dot is-head">{t[0]}</T>
            {t.slice(1).map((s, i) => <T key={i} x={c} y={r2(9 + i * h * 0.225)} s={4} k={1.42} c="dm7-dot">{s}</T>)}
          </g>
        )
        if (t[0] === '→') return (
          <g key={k}>
            <rect x={a - 0.4} y={1.3} width={b - a + 0.8} height={h - 2.4} className="dm7-lcdkey" />
            <path d={`M${c - 5} 6.4h10m-3.4 -2.6l3.6 2.6l-3.6 2.6`} className="dm7-lcdarrow" />
            <T x={c} y={h - 6} s={6.2} k={1.2} c="dm7-lcdnum is-white">{t[1]}</T>
          </g>
        )
        return (
          <g key={k}>
            <rect x={a} y={1.2} width={b - a} height={h - 2.4} className="dm7-lcdbox" />
            <T x={c} y={6.2} s={6.2} k={0.95} c="dm7-lcdin">{t[0]}</T>
            <T x={c - 0.4} y={h - 6.2} s={7.2} k={1.34} a="end" c="dm7-lcdnum">{t[1]}</T>
            <T x={c + 0.8} y={h - 6.6} s={5.2} k={1.1} a="start" c="dm7-lcdin">{t[2]}</T>
          </g>
        )
      })}
      <rect x={0.4} y={h + 4.5} width={mid - 4.6} height={4.7} rx={0.9} fill={bars[0]} className="dm7-lcdbar" />
      <rect x={mid + 4.4} y={h + 4.5} width={w - mid - 4.8} height={4.7} rx={0.9} fill={bars[1]} className="dm7-lcdbar" />
      <rect width={w} height={h} rx={0.8} className="dm7-lcddim" />
      <T x={r2(d.keys[0] - d.x0 - m * (ky - 4.4))} y={r2(ky - 4.6)} s={6.4} k={1.3}>{n}</T>
      <T x={r2(d.keys[1] - d.x0 - m * (ky - 4.4))} y={r2(ky - 4.6)} s={6.4} k={1.3}>{n + 1}</T>
      <path d={`M${r2(mid - 0.2)} ${r2(ky - 7)}V${r2(ky + 21)}`} className="dm7-sep" />
    </g>
  )
}

function Section({ g, right, tap }: { g: SectionGeo; right?: boolean; tap?: boolean }) {
  const [a, b, c, d] = g.plate
  const x = g.tt
  const text = tap ? UDK_TAP : right ? UDK_R : UDK_L
  const m = leanAt(x)
  const light = right ? '#ff7a78' : '#ffffff'
  return (
    <g>
      <ellipse cx={x - 0.6} cy={549} rx={24} ry={9} fill={right ? 'url(#dm7-glow-red)' : 'url(#dm7-glow-white)'} />
      <path d={`M${a + 1.6} 519H${b - 1.6}q1.5 0 1.6 1.5L${c} 540.4q0 1.7 -1.7 1.7H${x + 21}Q${x + 13} 547.8 ${x - 0.4} 548T${x - 21} 542.1H${d + 1.6}q-1.7 0 -1.6 -1.7L${a} 520.5q0.1 -1.5 1.6 -1.5Z`} fill="url(#dm7-plate)" />
      <path d={`M${a + 2} 520.9h8.4L${r2(a + 1.6 + m * 6)} 527Z`} className="dm7-platemark" />
      <path d={`M${x - 10} 540.2H${x + 10.2}V545.8Q${x} 549.6 ${x - 10} 545.8Z`} fill={light} />
      <path d={`M${x - 10} 540.2Q${x} 543.8 ${x + 10.2} 540.2V541.4Q${x} 545 ${x - 10} 541.4Z`} fill="#0b0b0b" />
      <T x={x + (right ? -3.4 : 1.2)} y={482} s={7.3} k={0.93} c="dm7-t is-wall">TOUCH AND TURN</T>
      <T x={g.shift + (right ? -1.6 : 0)} y={561.1} s={5.1} k={1.32} m={m}>SHIFT</T>
      <T x={g.title} y={590.6} s={5.4} k={1.31} m={m} c="dm7-t is-spaced">USER DEFINED KEYS</T>
      <g transform={`matrix(1 0 ${m} 1 ${right ? 1264.9 : 649.6} 594.6)`}>
        <path d="M2.4 0H73q2.4 0 2.4 2.4V18.4H0V2.4Q0 0 2.4 0Z" className="dm7-bankbox" />
      </g>
      <T x={g.bankText} y={603.9} s={5.1} k={1.32} m={m}>BANK</T>
      {g.disp.map((q, i) => <Display key={i} d={q} text={text[i]} bars={(tap ? BAR_TAP : right ? BAR_R : BAR_L)[i]} n={i * 2 + 1} dots={!!right} />)}
      {[707.7, 798.9].map((y, i) => <path key={y} d={`M${r2(g.disp[i + 1].x0 + 0.4 - m * 12)} ${y}H${r2(g.disp[i + 1].x1 - 0.6 - m * 12)}`} className="dm7-sep" />)}
    </g>
  )
}

const SIDE_EDGE = 'M58.9 37.6L60.2 130L63.4 340L63.8 480L62.4 512L60.4 606L49.4 680L28.6 800L11.4 900L2.6 950Q0 962 0 972V990'
/** The left cheek and the end of the arm rest; the right one is its mirror. */
function Side() {
  return (
    <g>
      {/* housing side: from the lid's round corner down to the arm rest's end */}
      <clipPath id="dm7-side-clip"><path d="M59 40H120V990H0V972Q0 962 2.6 950L11.4 900L28.6 800L49.4 680L60.4 606L62.4 512L63.8 480L63.4 340L60.2 130Z" /></clipPath>
      <path d="M112 0.4H103Q97 1.2 92 4.4L69 18.6Q59.4 25 58.9 37.6L60.2 130L63.4 340L63.8 480L62.4 512L60.4 606L49.4 680L28.6 800L11.4 900L2.6 950Q0 962 0 972V983Q0 987 1.8 991Q7 1005 17 1017Q26 1027.6 36 1034.6Q45 1039.4 57 1038.8L59 1032H120V500L112 400Z" fill="url(#dm7-side)" />
      <path d="M69 18.6L92 4.4Q97 1.2 103 0.4H112L88 17L84 18Q74 19 69 26Z" fill="#0c0c0c" />
      {[5, 3, 1.4].map((w) => <path key={w} d="M62.6 33Q64.4 24.6 73 21.6L86 18.2" className="dm7-side-shine" strokeWidth={w} />)}
      <path d="M87.6 66L105 500V542H58V66Z" fill="url(#dm7-pillar)" clipPath="url(#dm7-side-clip)" />
      <path d="M89 74.6L95 84L97.4 170L104.4 420V523L98.4 526.6L95.6 300L88.8 78Z" fill="url(#dm7-pillar-in)" />
      <path d="M97 66.4L98.6 170L103.4 380L104.8 500" className="dm7-gap" />
      <path d="M112 1L86 16.6L88.6 74" className="dm7-gap is-wide" />
      {/* the deck's own cheek, in front of the housing */}
      <path d="M103.6 523.4L98 526.6L85 527.2Q75.6 528 73.4 541L61.4 604L49.4 680L28.6 800L11.4 900L2.6 950Q0 962 0 972V986H30L28.4 948L37.2 892H42.4L76 702L91 602Z" fill="url(#dm7-cheek)" />
      <path d="M103.6 523.4L91 602L76 702L42.4 891" className="dm7-seam" />
      <path d="M0 984V984Q0 987 1.8 991Q7 1005 17 1017Q26 1027.6 36 1034.6Q45 1039.4 57 1038.8L59 1032H120V984Z" fill="#000" />
      {/* the outer edge turns away from the light */}
      <g clipPath="url(#dm7-side-clip)">{[17, 15, 13, 11, 9, 7, 5, 3].map((w) => <path key={w} d={SIDE_EDGE} className="dm7-side-edge" strokeWidth={w} />)}</g>
    </g>
  )
}

/** A fine grain, always the same one: short strokes, or little waves for the arm rest's leather. */
const grain = (n: number, w: number, h: number, l: number, wave = 0) => {
  let r = 20261
  const next = () => {
    r = (r + 0x6d2b79f5) | 0
    let t = Math.imul(r ^ (r >>> 15), 1 | r)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Array.from({ length: n }, () => {
    const [x, y, k] = [next() * w, next() * h, l * (0.5 + next())]
    return `M${x.toFixed(1)} ${y.toFixed(1)}${wave ? `q${(k / 4).toFixed(1)} ${(-wave * next()).toFixed(1)} ${(k / 2).toFixed(1)} 0t${(k / 2).toFixed(1)} 0` : `h${k.toFixed(1)}`}`
  }).join('')
}
const LEATHER = [grain(1100, 97, 61, 2.8, 1.1), grain(1200, 96.4, 61, 3, 1.1)]
const FINE = [grain(420, 37, 29, 0.6), grain(440, 36.5, 28, 0.6)]

type Stop = [number, string, number?]
const Grad = ({ id, stops, h, y }: { id: string; stops: Stop[]; h?: boolean; y?: [number, number] }) => (
  <linearGradient id={id} x1="0" y1={y ? y[0] : 0} x2={h ? 1 : 0} y2={y ? y[1] : h ? 0 : 1} gradientUnits={y ? 'userSpaceOnUse' : undefined}>
    {stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}
  </linearGradient>
)
const Glow = ({ id, c, a }: { id: string; c: string; a: number }) => (
  <radialGradient id={id}><stop offset="0" stopColor={c} stopOpacity={a} /><stop offset=".45" stopColor={c} stopOpacity={a * 0.45} /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>
)

export function BodyDefs() {
  return (
    <defs>
      <Grad id="dm7-lid" y={[0, 66]} stops={[[0, '#050505'], [0.2, '#0a0a0a'], [0.26, '#141414'], [0.29, '#3a3a3a'], [0.32, '#6a6a6a'], [0.35, '#3a3a3a'], [0.42, '#141414'], [1, '#141414']]} />
      <Grad id="dm7-wall" y={[66, 498]} stops={[[0, '#919191'], [0.02, '#7d7d7d'], [0.045, '#6e6e6e'], [0.08, '#646464'], [0.125, '#5e5e5e'], [0.22, '#4e4e4e'], [0.4, '#474747'], [0.54, '#444'], [0.84, '#3d3d3d'], [1, '#3a3a3a']]} />
      <linearGradient id="dm7-wall-l" gradientUnits="userSpaceOnUse" x1="97" y1="0" x2="250" y2="0"><stop offset="0" stopOpacity=".34" /><stop offset=".35" stopOpacity=".16" /><stop offset="1" stopOpacity="0" /></linearGradient>
      <Grad id="dm7-rail" y={[497.4, 511.4]} stops={[[0, '#4a4a4a'], [0.05, '#707070'], [0.12, '#4a4a4a'], [0.2, '#515151'], [0.35, '#707070'], [0.43, '#666'], [0.54, '#3f3f3f'], [0.65, '#333'], [0.78, '#3c3c3c'], [0.82, '#727272'], [0.88, '#2a2a2a'], [0.93, '#0a0a0a'], [1, '#161616']]} />
      <Grad id="dm7-deck" y={[511, 892]} stops={[[0, '#353535'], [0.3, '#393939'], [1, '#3b3b3b']]} />
      <Grad id="dm7-rest" y={[892, 1034]} stops={[[0, '#1f1f1f'], [0.02, '#212121'], [0.4, '#232323'], [0.415, '#363636'], [0.44, '#525252'], [0.47, '#5f5f5f'], [0.5, '#525252'], [0.535, '#323232'], [0.57, '#161616'], [0.62, '#050505'], [0.66, '#000'], [1, '#000']]} />
      <Grad id="dm7-side" y={[0, 1000]} stops={[[0, '#0e0e0e'], [0.07, '#121212'], [0.2, '#202020'], [0.3, '#2e2e2e'], [0.4, '#454545'], [0.5, '#5a5a5a'], [0.6, '#333'], [0.88, '#2c2c2c'], [1, '#000']]} />
      <Grad id="dm7-pillar" y={[60, 524]} stops={[[0, '#121212'], [0.3, '#1f1f1f'], [0.52, '#2f2f2f'], [0.73, '#454545'], [0.9, '#565656'], [1, '#606060']]} />
      <Grad id="dm7-pillar-in" y={[74, 520]} stops={[[0, '#484848'], [0.3, '#3a3a3a'], [0.5, '#383838'], [0.73, '#444'], [1, '#505050']]} />
      <Grad id="dm7-cheek" y={[523, 985]} stops={[[0, '#272727'], [0.3, '#242424'], [0.6, '#2b2b2b'], [0.909, '#2e2e2e'], [0.929, '#323232'], [0.935, '#4a4a4a'], [0.946, '#6e6e6e'], [0.952, '#6e6e6e'], [0.959, '#585858'], [0.967, '#303030'], [0.98, '#141414'], [1, '#000']]} />
      <Grad id="dm7-lcd" stops={[[0, '#e2eefc'], [1, '#dde9f9']]} />
      <Grad id="dm7-plate" h stops={[[0, '#a6a6a6'], [0.5, '#9a9a9a'], [1, '#b2b2b2']]} />
      <Grad id="dm7-bankfield" stops={[[0, '#7b7b7b'], [0.3, '#6c6c6c'], [1, '#626262']]} />
      <Grad id="dm7-frame-l" stops={[[0, '#7a7a7a'], [0.12, '#5c5c5c'], [0.7, '#4b4b4b'], [1, '#5f5f5f']]} />
      <Grad id="dm7-frame-r" stops={[[0, '#858585'], [0.12, '#676767'], [0.7, '#525252'], [1, '#6a6a6a']]} />
      <Grad id="dm7-frame-b" stops={[[0, '#6f6f6f'], [0.7, '#666'], [1, '#444']]} />
      <Grad id="dm7-metal" stops={[[0, '#6a6a6a'], [0.6, '#b9b9b9'], [1, '#efefef']]} />
      <radialGradient id="dm7-contact"><stop offset="0" stopColor="#000" stopOpacity=".9" /><stop offset=".78" stopColor="#000" stopOpacity=".42" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      <Glow id="dm7-glow-white" c="#fff" a={0.42} />
      <Glow id="dm7-glow-red" c="#ff8a80" a={0.36} />
      <pattern id="dm7-leather" width="97" height="61" patternUnits="userSpaceOnUse">
        <path d={LEATHER[0]} fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth=".6" /><path d={LEATHER[1]} fill="none" stroke="#000" strokeOpacity=".32" strokeWidth=".6" />
      </pattern>
      <pattern id="dm7-grain-fine" width="37" height="29" patternUnits="userSpaceOnUse" patternTransform="scale(.62)">
        <path d={FINE[0]} stroke="#fff" strokeOpacity=".035" strokeWidth=".7" /><path d={FINE[1]} stroke="#000" strokeOpacity=".07" strokeWidth=".7" />
      </pattern>
    </defs>
  )
}

const WALL = 'M96.6 66H1571.4L1569 170L1564.6 380L1563 498H105L103.4 380L99 170Z'
const DECK = `M104 510.5H1564L1577 602L1592 702L1626 892H42L76 702L91 602Z`
const REST = 'M37 892H1631L1639.6 948Q1641.4 962 1641 984Q1638 1034.6 1608 1034.6H60Q30 1034.6 27 984Q26.6 962 28.4 948Z'

export const Body = memo(function Body({ tap }: { tap: boolean }) {
  return (
    <g className="dm7-body">
      <BodyDefs />
      <Side />
      <g transform="matrix(-1 0 0 1 1668 0)"><Side /></g>
      {/* the lid over the wall */}
      <path d="M111 0.8H1557L1583 17L1579.6 66H88.4L85 17Z" fill="url(#dm7-lid)" />
      <path d="M85.6 26H1582.4L1579.6 66H88.4Z" fill="url(#dm7-grain-fine)" />
      <path d={WALL} fill="url(#dm7-wall)" />
      <path d={WALL} fill="url(#dm7-wall-l)" />
      <path d={WALL} fill="url(#dm7-wall-l)" transform="matrix(-1 0 0 1 1668 0)" />
      <path d={WALL} fill="url(#dm7-grain-fine)" />
      <path d="M97 66.2H1571" stroke="#0c0c0c" strokeWidth={0.9} />
      <g transform="scale(0.5)">
        <path d={YAMAHA} className="dm7-logo" fillRule="evenodd" />
        <path d={DM7_LOGO} className="dm7-logo" fillRule="evenodd" />
      </g>
      <Usb x={1404} />
      <Usb x={1492} />

      {/* the strips' numbers under the screens */}
      {([['l', LEFT], ['c', CENTRE], ['r', RIGHT]] as const).map(([b, xs]) => (
        <g key={b}>
          {xs.map((x, i) => {
            const e = (o: number, y: number) => r2(wx480(x + o, y))
            return (
              <g key={i}>
                {i % 2 === 0 && <path d={`M${e(-20.37, 460)} 460H${e(20.37, 460)}L${e(20.37, 497.6)} 497.6H${e(-20.37, 497.6)}Z`} className="dm7-lane is-wall" />}
                <T x={e(0, 481.6)} y={481.6} s={7.2} k={1.02} c="dm7-t is-num">{b === 'r' ? 'ABCD'[i] : i + 1}</T>
              </g>
            )
          })}
        </g>
      ))}
      <Frame g={GLASS.l} id="l" />
      <Frame g={GLASS.c} id="c" />
      <Frame g={GLASS.r} id="r" />
      <Column x={COL_L} />
      <Column x={COL_R} />

      {/* the deck */}
      <path d={DECK} fill="url(#dm7-deck)" />
      <path d={[LEFT, CENTRE, RIGHT].flatMap((xs) => xs.filter((_, i) => i % 2 === 0).map(field)).join('')} className="dm7-lane" />
      <path d={DECK} fill="url(#dm7-grain-fine)" />
      {LEFT.map((x, i) => <Strip key={`l${i}`} x={x} n={`${i + 1}`} light={LIGHT.l[i]} pale={i % 2 === 0} />)}
      {CENTRE.map((x, i) => <Strip key={`c${i}`} x={x} n={`${i + 1}`} light={LIGHT.c[i]} pale={i % 2 === 0} />)}
      {RIGHT.map((x, i) => <Strip key={`r${i}`} x={x} n={'ABCD'[i]} light={LIGHT.r[i]} pale={i % 2 === 0} />)}
      <Lines e={EDGES.l} /><Lines e={EDGES.c} /><Lines e={EDGES.r} />
      <rect x={105} y={497.4} width={1458} height={14} fill="url(#dm7-rail)" />
      <Section g={SEC_L} />
      <Section g={SEC_R} right tap={tap} />

      {/* PHONES LEVEL under the front edge, then the arm rest */}
      <path d="M1411.6 1030H1437.8V1041Q1434 1048.4 1427 1048.8H1417Q1412 1043 1411.6 1030Z" fill="#050505" />
      <path d="M1417.4 1048.4L1425.4 1042.4" stroke="#7d7d7d" strokeWidth={2.4} strokeLinecap="round" />
      <path d={REST} fill="url(#dm7-rest)" />
      <path d="M37 892H1631L1639.6 948L1640 952H28L28.4 948Z" fill="url(#dm7-leather)" />
      <path d="M28 952H1640V965H28Z" fill="url(#dm7-leather)" opacity={0.3} />
      <path d="M28 965H1640V983H28Z" fill="url(#dm7-leather)" />
      <path d="M38 892.3H1630" stroke="#0d0d0d" strokeWidth={0.8} />
      <path d="M37 892L28.4 948Q26.6 962 27 984M1631 892L1639.6 948Q1641.4 962 1641 984" className="dm7-gap is-rest" />
    </g>
  )
})

