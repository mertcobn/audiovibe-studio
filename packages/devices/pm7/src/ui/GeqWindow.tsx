// The windows of 31BandGEQ, Flex15GEQ (OM p.251-253) and 8BandPEQ (OM p.254-255), and GEQ LINK (OM p.252).

import type { ReactNode } from 'react'
import { biquadMag, type Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import { geqDesign, peqDesign } from '@audiovibe/cl5/dsp/rackDsp'
import { eqFilters } from '../model/eq'
import { usedBands } from '../model/rack'
import { FADER_BANDS } from '../model/rackMenu'
import { FLEX_BANDS, GEQ_LIMITS, geqSize, type GeqUnit } from '../model/rackState'
import { freqPos } from './Windows'
import { useMeter } from './parts'
import { range } from './menuParts'
import { ioOf } from './Rack'
import { BG, rackBtn } from './rackParts'
import { onOff, scale, Seg, type Tools } from './windowParts'

const FS = 48000
const POINTS = range(121).map((i) => 20 * 1000 ** (i / 120))
const curve = (q: Biquad[]) => POINTS.map((f) => 20 * Math.log10(Math.max(1e-6, q.reduce((m, b) => m * biquadMag(b, f, FS), 1))))

interface Plot { x0: number; x1: number; y: number; k: number }
/** The spectrum of what RTA hears, from the bottom of a graph. */
function Rta({ t, p }: { t: Tools; p: Plot }) {
  const base = p.y + 20 * p.k
  const read = (list?: readonly number[]) => (list ?? []).map((v) => Math.round(Math.min(40, Math.max(0, ((v + 60) / 60) * 40)) * p.k)).join()
  const bars = useMeter((m) => read(m.rta))
  const held = useMeter((m) => read(m.rtaHeld))
  const w = (p.x1 - p.x0) / 121
  const draw = (list: string, tall: boolean) => (list ? list.split(',').map((v, i) => (Number(v) ? t.path(p.x0 + i * w, base - Number(v), p.x0 + (i + 0.8) * w, tall ? base : base - Number(v) + 1.4) : '')).join('') : '')
  return <g data-rta=""><path d={draw(bars, true)} fill="#4a7cb8" /><path d={draw(held, false)} fill="#e2453a" /></g>
}
/** SHOW GRAPH and what holds the RTA; (x, y): the middle of its name. */
function GraphTools({ t, x, y }: { t: Tools; x: number; y: number }) {
  const { graph } = t.s.ui
  const b = (x0: number, y0: number, x1: number, y1: number, label: string, on: boolean, id: string) => rackBtn(t, x + x0, y + y0, x + x1, y + y1, label, on ? 'light' : 'off', id, 13)
  return (
    <g>
      {t.text(x, y, 13, 'SHOW GRAPH', 'is-grey')}
      {b(-80, 12, -4, 43, '', graph.eq, 'graph|eq')}{b(6, 12, 82, 43, '', graph.rta, 'graph|rta')}
      <g pointerEvents="none">
        {[1, -1].map((k) => <g key={k}>{t.line([[-74, k], [-66, k * 1.6], [-58, k * 3], [-50, 0], [-42, -k * 0.6]].map(([a, h]): [number, number] => [x + a, y + 27 + h * 1.4]), graph.eq ? '#1b202a' : '#8d95a4', 1)}</g>)}{t.text(x - 24, y + 27, 13, 'EQ', graph.eq ? 'is-dark is-btn' : 'is-grey is-btn')}
        <path d={[6, 9, 14, 8, 12, 7, 15, 10, 13, 6, 9].map((h, i) => { const [a, c] = [x + 13 + i * 3, y + 36]; return `M${t.x(a, c)} ${t.y(c)}v${-h * 0.6}` }).join('')} stroke={graph.rta ? '#1b202a' : '#8d95a4'} strokeWidth={1} />{t.text(x + 61, y + 27, 13, 'RTA', graph.rta ? 'is-dark is-btn' : 'is-grey is-btn')}
      </g>
      {t.line([[x + 43, y + 44], [x + 43, y + 60]], '#a9b7bd', 0.8)}{t.rect(x - 85, y + 61, x + 86, y + 155, 'none', 1.6, '#a9b7bd', 0.8)}
      {b(-80, 66, 21, 99, 'PEAK HOLD', graph.peak, 'graph|peak')}{b(27, 66, 82, 99, 'HOLD', graph.hold, 'graph|hold')}
      {t.line([[x - 78, y + 111], [x - 32, y + 111]], '#8d979c', 0.6)}{t.line([[x + 34, y + 111], [x + 80, y + 111]], '#8d979c', 0.6)}{t.text(x + 1, y + 111, 10.5, 'BALLISTICS', 'is-grey is-plain')}
      {t.field(x - 80, y + 118, x + 21, y + 151, graph.slow ? 'SLOW' : 'FAST', { list: 'ballistics|' })}{b(27, 118, 82, 151, 'ON', graph.ballistics, 'graph|ballistics')}
    </g>
  )
}
/** A curve over its middle line, filled down or up to it. */
function Curve({ t, p, db, on }: { t: Tools; p: Plot; db: number[]; on: boolean }) {
  const pts = db.map((v, i): [number, number] => [p.x0 + (i / 120) * (p.x1 - p.x0), p.y - Math.max(-20, Math.min(20, v)) * p.k])
  return <g>{t.line([...pts, [p.x1, p.y], [p.x0, p.y]], 'none', 0, on ? '#1f7a2ecc' : '#3c4448aa')}{t.line([[p.x0, p.y], [p.x1, p.y]], '#e6f0e8', 0.9)}{t.line(pts, on ? '#63d46a' : '#8d979c', 1)}</g>
}
const DB = [20, 10, 0, -10, -20]
const signed = (v: number) => (v > 0 ? `+${v}` : String(v))

interface GeqProps { t: Tools; half: number; pair: number; mount: string; head: ReactNode }
export function GeqWindow(p: GeqProps) {
  const u = p.t.s.rack.geq[p.half]
  return (
    <g data-plug={u.type}>
      {p.t.rect(0, 0, 1027, 602, BG)}{p.t.rect(3, 48, 1024, 592, '#0e1214', 1)}{p.head}
      {u.peq ? <Peq {...p} u={u} /> : <Geq {...p} u={u} />}
      {p.t.s.ui.sub.startsWith('glink|') && <LinkWindow {...p} u={u} />}
    </g>
  )
}
/** The name at the left, LINK, FLAT and ON. */
const linkName = (half: number, wide: boolean) => (wide ? `GEQ ${((half >> 1) & ~1) + 1}/${((half >> 1) & ~1) + 2}` : `GEQ${(half >> 1) + 1} A/B`)
const unitTitle = (half: number, wide: boolean) => (wide ? `GEQ${(half >> 1) + 1}` : `GEQ${(half >> 1) + 1} ${'AB'[half & 1]}`)

const LABELS = ['20', '25', '31.5', '40', '50', '63', '80', '100', '125', '160', '200', '250', '315', '400', '500', '630', '800', '1k', '1.25k', '1.6k', '2k', '2.5k', '3.15k', '4k', '5k', '6.3k', '8k', '10k', '12.5k', '16k', '20k']
const ASSIGN = ['20-250', '80-1k', '250-3.15k', '1.6k-20k']
function Geq({ t, half, pair, mount, u }: GeqProps & { u: GeqUnit }) {
  const { graph, rk } = t.s.ui
  const wide = geqSize(u.type) === 2
  const plot: Plot = { x0: 56, x1: 783, y: 218, k: 3.5 }
  const reach = Math.abs(u.limit)
  const [top, bottom] = [345, 438]
  // 0 dB in the middle; with −24 dB at the top. TODO(verify) the marks beside the narrower limits
  const y = (g: number) => (u.limit < 0 ? top + (-g / reach) * (bottom - top) : (top + bottom) / 2 - (g / reach) * ((bottom - top) / 2))
  const marks = u.limit < 0 ? [0, -6, -12, -18, -24] : { 15: [15, 12, 6, 0, -6, -12, -15], 12: [12, 6, 0, -6, -12], 6: [6, 3, 0, -3, -6] }[reach]!
  const from = rk.faders >= 0 ? FADER_BANDS[rk.faders] : -99
  const x = (i: number) => 60.5 + i * 24.05
  return (
    <g>
      {t.rect(9, 72, 926, 523, '#222a2f', 2)}{t.rect(890, 119, 1018, 523, '#222a2f', 2)}
      {t.field(17, 80, 181, 120, '', { id: `rk-mount|${mount}` })}<g pointerEvents="none">{t.text(25, 95, 12.5, u.type, 'is-plain', 'start')}{t.text(169, 109, 12.5, unitTitle(half, wide), 'is-plain', 'end')}</g>
      {rackBtn(t, 666, 80, 761, 121, [linkName(half, wide), 'LINK'], u.link && pair >= 0 ? 'light' : 'dark', pair < 0 ? undefined : u.link ? 'rk-geq|make|' : 'rk-geq|link', 13)}
      {rackBtn(t, 794, 80, 892, 121, 'FLAT', 'dark', 'rk-geq|flat', 13)}{rackBtn(t, 931, 76, 1014, 113, 'ON', u.on ? 'light' : 'off', 'rk-geq|on', 13)}
      {t.rect(14, 128, 1014, 306, '#37444b', 2)}{t.rect(22, 134, 821, 300, '#0b0e0f', 2)}
      {[100, 1000, 10000].map((f) => { const a = 56 + (Math.log10(f / 20) / 3) * 727; return <g key={f}>{t.line([[a, 148], [a, 288]], '#30383c', 0.8)}</g> })}
      {DB.map((d) => <g key={d}>{t.line([[56, 218 - d * 3.5], [783, 218 - d * 3.5]], '#30383c', 0.8)}{t.text(50, 218 - d * 3.5, 10, signed(d), 'is-grey is-plain', 'end')}{t.text(788, 218 - d * 3.5, 10, signed(d), 'is-grey is-plain', 'start')}</g>)}
      {graph.rta && <Rta t={t} p={plot} />}{graph.eq && <Curve t={t} p={plot} db={curve(geqDesign(FS, u.gain) ?? [])} on={u.on} />}
      <GraphTools t={t} x={916} y={142} />
      {marks.map((d) => <g key={d}>{t.line([[50, y(d)], [792, y(d)]], '#8d979c', 0.5)}{t.text(45, y(d), 10, signed(d), 'is-grey is-plain', 'end')}{t.text(797, y(d), 10, signed(d), 'is-grey is-plain', 'start')}</g>)}
      {LABELS.map((l, i) => {
        const on = i >= from && i < from + 12
        const [a, b] = [x(i), y(u.gain[i])]
        return (
          <g key={l}>
            {t.text(a, 330, 9.6, l, 'is-grey is-plain')}{t.rect(a - 2.4, top - 1, a + 2.4, bottom + 1, i === rk.links ? '#9a3ff0' : '#070909')}
            <g data-turn={`${'lc'[t.bay]}||&${half}.gain.${i}`} role="slider" aria-label={`${l} GAIN`} aria-valuenow={u.gain[i]} className="pm7-btn">
              <path d={t.path(a - 11, 340, a + 11, 443)} fill="#000" fillOpacity={0} />
              {on ? <>{t.rect(a - 7.4, b - 11, a + 7.4, b + 11, '#e8eaea', 1.6, '#0b0e0f', 0.8)}{t.text(a, b, 10.4, String(i - from + 1), 'is-dark')}</>
                : <>{t.rect(a - 7.4, b - 11, a + 7.4, b + 11, 'url(#pm7-r-cap)', 1.4, '#0b0e0f', 0.8)}{t.line([[a - 7, b], [a + 7, b]], '#f4f6f6', 1)}</>}
            </g>
            {t.line([[a, 441], [a, i % 2 ? 474 : 454]], '#6a757a', 0.5)}{t.rect(a - 19.6, i % 2 ? 474 : 454, a + 19.6, i % 2 ? 488 : 468, '#0b0e0f', 1, '#3a4448', 0.5)}{t.text(a, i % 2 ? 481.4 : 461.4, 10.4, u.gain[i].toFixed(2), 'is-plain')}
          </g>
        )
      })}
      {FADER_BANDS.map((n, k) => {
        const on = rk.faders === k
        const [a, b, c] = [x(n), x(n + 11), 178 + k * 157]
        const low = 499 + (k % 2) * 10
        return <g key={k}>{t.line([[a, 489], [a, low], [b, low], [b, 489]], on ? '#fff' : '#8d979c', on ? 1.2 : 0.8)}{t.line([[c, low + 3], [c, 531]], on ? '#fff' : '#8d979c', 1.4)}{t.line([[c - 5, low], [c + 5, low], [c, low + 5]], 'none', 0, on ? '#fff' : '#8d979c')}</g>
      })}
      {t.rect(9, 526, 822, 579, '#37444b', 2)}{t.text(17, 547, 12.5, 'FADER', 'is-grey', 'start')}{t.text(17, 561, 12.5, 'ASSIGN', 'is-grey', 'start')}
      {ASSIGN.map((l, k) => rackBtn(t, 113 + k * 157, 531, 244 + k * 157, 573, l, rk.faders === k ? 'light' : 'off', `rk-geq|faders|${k}`, 13))}
      {u.type === 'Flex15GEQ' && <>{t.rect(829, 526, 1018, 579, '#37444b', 2)}{t.text(836, 547, 12.5, 'AVAILABLE', 'is-grey', 'start')}{t.text(836, 561, 12.5, 'BANDS', 'is-grey', 'start')}{t.rect(962, 531, 1014, 574, '#0b0e0f', 1.6)}{t.text(988, 553, 13, String(FLEX_BANDS - usedBands(u)))}</>}
      {t.line([[822, 345], [824, 345], [824, 438], [819, 438]], '#a9b7bd', 0.8)}{t.line([[824, 392], [893, 392]], '#a9b7bd', 0.8)}{t.line([[893, 388], [888, 392], [893, 396]], 'none', 0, '#a9b7bd')}
      {t.text(947, 326, 10, 'LIMIT', 'is-grey is-plain')}{t.rect(893, 333, 1002, 505, 'none', 1.6, '#a9b7bd', 0.8)}
      {GEQ_LIMITS.map((l, i) => rackBtn(t, 899, 339 + i * 40, 996, 378 + i * 40, `${l < 0 ? '' : '±'}${l}dB`, u.limit === l ? 'light' : 'off', `rk-geq|limit|${l}`, 13))}
    </g>
  )
}

const DOTS = ['#e2353a', '#ee7a35', '#e5df4a', '#6fcf32', '#3cc3a0', '#4a7df0', '#3a4af0', '#d83cf0']
function Peq({ t, half, pair, mount, u }: GeqProps & { u: GeqUnit }) {
  const { graph } = t.s.ui
  const q = u.peq!
  const plot: Plot = { x0: 212, x1: 730, y: 180, k: 2.83 }
  const px = (f: number) => plot.x0 + freqPos(f) * (plot.x1 - plot.x0)
  const db = curve([...eqFilters(FS, { on: true, type: q.type, lowShelf: q.lowShelf, highShelf: q.highShelf, bands: q.bands }), ...(peqDesign(FS, { bands: [], hpf: { on: false, freq: 20, slope: 12 }, lpf: { on: false, freq: 20000, slope: 12 }, notch: q.notch }) ?? [])])
  const knob = (x: number, y: number, what: string, label?: string) => t.knob(x, y, '', `&${half}.${what}`, { label, up: 29, value: 27, boxed: true, dark: true, size: 11 })
  const io = (out: boolean) => ioOf(t.s, { kind: 'geq', at: half, side: 0 }, out)
  return (
    <g>
      {t.rect(6, 69, 1021, 580, 'url(#pm7-w-silver)', 2)}
      {t.field(10, 82, 173, 124, '', { id: `rk-mount|${mount}` })}<g pointerEvents="none">{t.text(18, 98, 12.5, u.type, 'is-plain', 'start')}{t.text(160, 112, 12.5, unitTitle(half, false), 'is-plain', 'end')}</g>
      {t.rect(179, 67, 924, 259, '#14181a', 3)}{t.rect(900, 121, 1019, 259, '#14181a', 3)}
      {t.field(187, 74, 345, 108, q.type, { list: 'peq-type|' })}
      {rackBtn(t, 510, 74, 604, 108, [linkName(half, false), 'LINK'], u.link && pair >= 0 ? 'light' : 'dark', pair < 0 ? undefined : u.link ? 'rk-geq|make|' : 'rk-geq|link', 12.5)}{rackBtn(t, 641, 74, 735, 108, 'FLAT', 'dark', 'rk-geq|flat', 13)}
      {t.rect(187, 114, 737, 252, '#0b0e0f', 2)}
      {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map((f, i) => <g key={f}>{t.line([[px(f), 120], [px(f), 238]], '#30383c', 0.6)}{t.text(px(f) + (i ? (i === 9 ? -8 : 0) : 4), 245, 9.8, ['20', '50', '100', '200', '500', '1k', '2k', '5k', '10k', '20k'][i], 'is-grey is-plain')}</g>)}
      {DB.map((d) => <g key={d}>{t.line([[212, 180 - d * 2.83], [730, 180 - d * 2.83]], '#30383c', 0.6)}{t.text(209, 180 - d * 2.8, 9.8, signed(d), 'is-grey is-plain', 'end')}</g>)}
      {graph.rta && <Rta t={t} p={plot} />}
      {graph.eq && <><Curve t={t} p={plot} db={db} on={u.on} />{q.bands.map((b, i) => <g key={i}><circle cx={t.x(px(b.freq), 180 - b.gain * 2.83)} cy={t.y(180 - b.gain * 2.83)} r={1.8} fill={DOTS[i]} />{t.text(px(b.freq), 189 - b.gain * 2.83, 10, String(i + 1))}</g>)}{q.notch.map((b, i) => <g key={i}><circle cx={t.x(px(b.freq), 180)} cy={t.y(180)} r={1.6} fill="#c9ced2" />{t.text(px(b.freq) + 4, 201, 10, 'ABCD'[i])}</g>)}</>}
      <GraphTools t={t} x={831} y={81} />
      {rackBtn(t, 934, 77, 1018, 113, 'ON', u.on ? 'light' : 'off', 'rk-geq|on', 13)}
      <Seg t={t} x={952} y={129} h={104} read={io(false)} /><Seg t={t} x={995} y={129} h={104} read={io(true)} />{scale(t, 973, 129, 104, undefined, 9.5, 13)}
      {[264, 386, 509].map((y) => <g key={y}>{t.line([[10, y], [1017, y]], '#15171a', 1.4)}</g>)}
      {[1, 2, 3].map((i) => <g key={i}>{t.line([[3 + i * 256.4, 268], [3 + i * 256.4, 572]], '#15171a', 1.2)}</g>)}
      {q.bands.map((b, i) => {
        const [x0, y0] = [(i % 4) * 256, i < 4 ? 400 : 278]
        const shelf = i === 0 ? q.lowShelf : q.highShelf
        const end = i === 0 || i === 7
        const draw = i ? [[0, 0], [8, 0], [14, -4], [22, -4]] : [[0, -4], [8, -4], [14, 0], [22, 0]]
        return (
          <g key={i}>
            {t.text(x0 + 128, y0, 13.5, String(i + 1), 'is-dark')}
            {end && <>{t.btn(x0 + 11, y0 - 10, x0 + 57, y0 + 20, '', onOff(shelf), i ? 'rk-geq|high' : 'rk-geq|low')}<g pointerEvents="none">{[1, -1].map((k) => <g key={k}>{t.line(draw.map(([a, h]): [number, number] => [x0 + 23 + a, y0 + 5 + h * k]), shelf ? '#1b202a' : '#c9ced2', 1.2)}</g>)}</g></>}
            {rackBtn(t, x0 + 187, y0 - 9, x0 + 251, y0 + 24, 'BYPASS', b.bypass ? 'orange' : 'off', `rk-geq|byp|${i}`, 13)}
            {knob(x0 + 46, y0 + 61, `q.${i}`, 'Q')}{knob(x0 + 131, y0 + 69, `freq.${i}`, 'FREQUENCY')}{knob(x0 + 216, y0 + 61, `gain.${i}`, 'GAIN')}
          </g>
        )
      })}
      {q.notch.map((b, i) => <g key={i}>{knob(i * 256 + 46, 544, `nq.${i}`, 'Q')}{knob(i * 256 + 131, 544, `nfreq.${i}`, 'FREQUENCY')}{t.text(i * 256 + 219, 518, 11, `NOTCH ${'ABCD'[i]}`, 'is-dark')}{rackBtn(t, i * 256 + 187, 526, i * 256 + 251, 559, 'ON', b.on ? 'light' : 'off', `rk-geq|notch|${i}`, 13)}</g>)}
    </g>
  )
}

/** GEQ LINK: which of the pair the other takes its settings from. */
function LinkWindow({ t, half, pair, u }: GeqProps & { u: GeqUnit }) {
  const wide = geqSize(u.type) === 2
  const [a, b] = [Math.min(half, pair), Math.max(half, pair)].map((h) => unitTitle(h, wide))
  const [x, y] = [326, 150]
  return (
    <g data-sub="GEQ LINK">
      <path d={t.path(0, 0, 1027, 602)} fill="#05070a" fillOpacity={0.55} />
      {t.rect(x, y, x + 376, y + 288, '#232425', 0, '#43ab7d', 1.4)}{t.rect(x, y, x + 376, y + 42, '#43ab7d')}{t.text(x + 14, y + 23, 13.5, 'GEQ LINK', 'is-btn', 'start')}{t.btn(x + 310, y + 5, x + 370, y + 39, '×', 'teal', 'close', 24)}
      {t.rect(x + 25, y + 56, x + 50, y + 81, '#43ab7d', 1.6, '#eef1f6', 0.8)}{t.text(x + 37.5, y + 69, 20, '?', 'is-btn')}{t.text(x + 59, y + 69, 13.5, 'Make Link?', '', 'start')}
      {[[a, b, 'A'], [b, a, 'B']].map(([p, q, id], i) => { const v = y + 137 + i * 56; return <g key={id}>{t.btn(x + 59, v - 22, x + 324, v + 22, '', 'dark', `rk-geq|make|${id}`)}<g pointerEvents="none">{t.text(x + 143, v, 13, p)}{t.text(x + 239, v, 13, q)}{t.line([[x + 183, v], [x + 194, v]], '#fff', 1.8)}{t.line([[x + 192, v - 6], [x + 200, v], [x + 192, v + 6]], 'none', 0, '#fff')}</g></g> })}
      {t.btn(x + 130, y + 235, x + 244, y + 274, 'CANCEL', 'dark', 'close|', 13)}
    </g>
  )
}
