// The panels of the reverb, the delays and the modulation effects (OM p.271-275), each in the pixels of the manual's picture of it.

import { ZOOMS } from '../../model/rackMenu'
import { Up } from '../flat'
import { Bar, Drop, F, Knob, Lamp, Mark, Marks, Press, Read, Rocker, Screw, Sheet, Turn, useIo, usePlug, Values, Yamaha, LCD } from '../panelKit'
import { range } from '../menuParts'

const WIDE = "'Michroma', 'Eurostile', 'Microgramma', Arial, sans-serif"

// ---- REV-X (p.265): drawn at 642 × 576

/** The graph stands in a box seen from the side: x along the time, y down, z into the depth (frequency). */
const spot = (x: number, y: number, z: number): [number, number] => [63 + x * 338 + z * 109, 471 - y * 102 - z * 109]
const path = (p: [number, number][]) => `M${p.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}`
export function RevX() {
  const { t, num, txt, val } = usePlug()
  const long = ZOOMS[t.s.ui.rk.zoom]
  const time = num('REV TIME') / 1000
  const wait = num('INI. DLY') / 1000
  const rise = 0.02 + ((53 - num('DECAY')) / 53) * 0.25 + (num('ROOM SIZE') / 28) * 0.09
  // three hills: low, middle and high frequencies of the reverb
  const hill = (z: number, ratio: number) => {
    const T = Math.max(0.03, time * ratio)
    const pts: [number, number][] = [spot(Math.min(1, wait / long), 0, z)]
    for (let i = 0; i <= 70; i++) {
      const at = wait + ((T + rise) * i) / 70
      if (at > long) { pts.push(spot(1, pts.length > 1 ? (471 - z * 109 - pts.at(-1)![1]) / 102 : 0, z)); break }
      const v = at - wait
      const y = v < rise ? 1 - (1 - v / rise) ** 2.4 : Math.max(0, 1 - (v - rise) / T) ** (2 + (10 - num('DIFF.')) * 0.05)
      const bump = 1 + 0.02 * Math.sin(i * 0.8 + z * 7) * (v > rise ? 1 : 0)
      pts.push(spot(at / long, Math.min(1, y * bump), z))
    }
    const [x1] = pts.at(-1)!
    pts.push([x1, spot(0, 0, z)[1]])
    return pts
  }
  const [lo, hi] = [num('LO. RATIO'), num('HI. RATIO')]
  const cut = (z: number) => {
    const hz = 20 * 1000 ** z
    const [h, l] = [val('HPF'), val('LPF')]
    const db = (typeof h === 'number' ? -10 * Math.log10(1 + (h / hz) ** 2) : 0) + (typeof l === 'number' ? -10 * Math.log10(1 + (hz / l) ** 2) : 0)
    return Math.max(0, 1 + db / 60)
  }
  const reach = (z: number) => { const hz = 20 * 1000 ** z; const r = 1 + (lo - 1) / (1 + (hz / num('LO.FREQ')) ** 2) + (hi - 1) / (1 + (4000 / hz) ** 2); return Math.min(1, (time * r) / long) }
  const depth = range(21).map((i) => i / 20)
  const grid = [
    ...range(35).map((i) => `M${21 + i * 11.02} 260V514`), ...range(24).map((i) => `M21 ${260 + i * 11.02}H63`),
    ...range(30).flatMap((i) => [`M${172 + i * 11.02} 151V364`]), ...range(20).map((i) => `M172 ${151 + i * 11.02}H620`), ...range(5).map((i) => `M172 ${371 + i * 8}H620`),
    ...range(12).map((i) => `M${63 + i * 9.1} ${471 + 42 - i * 0}V${514}`),
    ...range(20).map((i) => path([spot(0, i / 9, 0), spot(0, i / 9, 1)])), ...range(18).map((i) => path([spot(0, 0, i / 17), spot(0, 2.1, i / 17)])),
  ]
  const floor = [...range(33).map((i) => path([spot(i / 32, 0, 0), spot(i / 32, 0, 1)])), ...range(15).map((i) => path([spot(0, 0, (i / 14) ** 1.5), spot(1, 0, (i / 14) ** 1.5)]))]
  const tag = (n: string, label: string, x: number, y: number, dir: 'u' | 'd' | 'l', a: 'start' | 'end' = 'start', two = false) => {
    const w = 4.4
    const tri = dir === 'u' ? `M${x - w} ${y + 4}h${w * 2}l${-w} ${-8}Z` : dir === 'd' ? `M${x - w} ${y - 4}h${w * 2}l${-w} 8Z` : `M${x + 4} ${y - w}v${w * 2}l-8 ${-w}Z`
    const v = txt(n)
    return (
      <Turn key={n} n={n} x={two ? x - 54 : x - 6} y={two ? y - 32 : y - 6} w={two ? 60 : 140} h={two ? 38 : 12}>
        <path d={tri} fill="#f01c22" />
        {two ? <><F x={dir === 'l' ? x + 9 : x - (n === 'HPF' ? 5 : 54)} y={y - (dir === 'l' ? 13 : 27)} s={11} a="start" bold={false} font={LCD}>{label}</F><F x={dir === 'l' ? x + 9 : x - (n === 'HPF' ? 5 : 54)} y={y - (dir === 'l' ? 0 : 13.5)} s={11} a="start" bold={false} font={LCD}>[{v}]</F></> : <F x={x + 9} y={y} s={11} a={a} bold={false} font={LCD}>{label} [{v}]</F>}
      </Turn>
    )
  }
  const cells: [string, string][] = [['Reverb Time', 'REV TIME'], ['Initial Delay', 'INI. DLY'], ['Decay', 'DECAY'], ['Room Size', 'ROOM SIZE'], ['Diffusion', 'DIFF.'], ['HPF', 'HPF'], ['LPF', 'LPF'], ['Hi Ratio', 'HI. RATIO'], ['Low Ratio', 'LO. RATIO'], ['Low Freq', 'LO.FREQ']]
  const mix = num('MIX BAL')
  const wood = (x: number, y: number, w: number, h: number) => <g><rect x={x} y={y} width={w} height={h} fill="url(#pm7-p-wood)" /><path d={range(Math.ceil(h / 5)).map((i) => `M${x} ${y + 2 + i * 5}q${w * 0.2} ${(i % 3) * 2 - 2} ${w * 0.45} 0t${w * 0.55} ${(i % 2) * 2 - 1}`).join('')} fill="none" stroke="#2a1003" strokeOpacity={0.5} strokeWidth={1.3} /><path d={`M${x} ${y + h}V${y}H${x + w}`} fill="none" stroke="#d79a55" strokeOpacity={0.7} strokeWidth={1.2} /><path d={`M${x} ${y + h}H${x + w}V${y}`} fill="none" stroke="#1a0a02" strokeWidth={1.6} /></g>
  return (
    <Sheet w={530} h={476} size={[642, 576]}>
      <rect width={642} height={576} fill="#060606" /><rect x={6} y={60} width={628} height={474} rx={8} fill="#020c15" />
      <path d={grid.join('')} stroke="#3f5a68" strokeOpacity={0.55} strokeWidth={0.7} fill="none" /><path d={floor.join('')} stroke="#7894a0" strokeOpacity={0.6} strokeWidth={0.7} fill="none" />
      <path d={`${path([spot(0, 1, 0), spot(0, 0, 0), spot(1, 0, 0), spot(1, 0, 1), spot(1, 1, 1), spot(0, 1, 1), spot(0, 0, 1)])}${path([spot(0, 0, 1), spot(1, 0, 1)])}`} fill="none" stroke="#a9c3cc" strokeOpacity={0.6} strokeWidth={0.8} />
      {([[0.9, hi, '#35b0c4', '#4ff2f2'], [0.56, 1, '#1c62ee', '#3f98ff'], [0.22, lo, '#0a0af4', '#2c48ff']] as const).map(([z, r, fill, ink]) => { const p = hill(z, r); return <g key={z}><path d={`${path(p)}Z`} fill={fill} fillOpacity={0.94} /><path d={path(p)} fill="none" stroke={ink} strokeWidth={0.9} /><path d={path([spot(wait / long, 0, z), spot(1, 0, z)])} stroke={ink} strokeWidth={1.1} /></g> })}
      <path d={path(depth.map((z) => spot(0, cut(z), z)))} fill="none" stroke="#8a4be0" strokeWidth={1.1} /><path d={path(depth.map((z) => spot(reach(z), 0, z)))} fill="none" stroke="#8a4be0" strokeWidth={1.1} />
      {[0, -20, -40, -60].map((v, i) => <F key={v} x={59} y={367 + i * 33.8} s={10.5} a="end" bold={false} font={LCD} fill="#c4d3da">{v ? String(v) : '0dB'}</F>)}
      {range(5).map((i) => <F key={i} x={65 + i * 85.4} y={480} s={10.5} bold={false} font={LCD} fill="#c4d3da">{i ? `${Number(((long * i) / 4).toPrecision(3))}s` : '0'}</F>)}
      {([['100', 340, 87], ['1k', 304, 123], ['10k', 268, 159]] as const).map(([l, y, x]) => <F key={l} x={x} y={y} s={10.5} a="end" bold={false} font={LCD} fill="#c4d3da">{l}</F>)}
      {tag('LPF', 'LPF', 157, 170, 'd', 'start', true)}{tag('HPF', 'HPF', 63, 300, 'd', 'start', true)}{tag('HI. RATIO', 'Hi Ratio', 311, 245, 'd')}{tag('LO. RATIO', 'Low Ratio', 448, 257, 'd')}{tag('DIFF.', 'Diffusion', 510, 269, 'd')}
      {tag('LO.FREQ', 'Low Freq', 480, 432, 'l', 'start', true)}{tag('INI. DLY', 'Initial Delay', 77, 491, 'u')}{tag('DECAY', 'Decay', 78, 503, 'u')}{tag('ROOM SIZE', 'Room Size', 293, 515, 'u')}{tag('REV TIME', 'Reverb Time', 293, 527, 'u')}
      {wood(4, 2, 250, 60)}{wood(622, 2, 16, 60)}{wood(3, 536, 350, 38)}{wood(355, 536, 283, 38)}
      <Yamaha x={20} y={9} w={70} fill="#f2ead8" /><F x={131} y={16.5} s={11.5} fill="#f2d49a" wide={1.18}>REV-X</F><F x={96} y={44} s={11.5} wide={1.15}>TYPE</F>
      <Drop n="TYPE" x={127} y={58} w={120}><rect x={127} y={29} width={120} height={29} rx={1} fill="#0b0c0f" stroke="#33343a" strokeWidth={0.8} /><F x={185} y={44} s={13} wide={1.12}>{String(val('TYPE'))}</F><path d="M233 41h9l-4.5 5Z" fill="#c9ced2" /></Drop>
      <rect x={260} y={0} width={357} height={232} fill="#6f8f8c" fillOpacity={0.62} stroke="#b9cbc6" strokeWidth={1.2} />
      {cells.map(([l, n], i) => { const [x, y] = [270 + (i > 4 ? 180 : 0), 15 + (i % 5) * 42.3]; const w = i > 4 ? 156 : 170; return <Turn key={n} n={n} x={x} y={y} w={w} h={38}><rect x={x} y={y} width={w} height={37} fill="#2d4a4c" fillOpacity={0.45} stroke="#8fb0a4" strokeOpacity={0.7} strokeWidth={1} /><F x={x + w - 74} y={y + 19.5} s={11.8} a="end" wide={1.08}>{l}</F><Read n={n} x={x + w - 65} y={y + 11.5} w={59} h={16.5} s={11} font={LCD} /></Turn> })}
      <rect x={522} y={455} width={100} height={60} fill="#03101a" stroke="#dfe7ea" strokeWidth={1} /><path d="M522 471.5H622M572 471.5V515" stroke="#dfe7ea" strokeWidth={1} /><F x={526} y={463.5} s={10.5} a="start" bold={false} font={LCD}>Zoom [</F><F x={618} y={463.5} s={10.5} a="end" bold={false} font={LCD}>{long < 1 ? `${long * 1000}ms` : `${long}s`}]</F>
      {(['Out', 'In'] as const).map((l, i) => <g key={l} data-btn={`rk-zoom|${i ? -1 : 1}`} role="button" aria-label={`Zoom ${l}`} className="pm7-btn"><rect x={523 + i * 50} y={472} width={48} height={42} fill="#03101a" />{i ? <path d="M584 495l7-16 6 9 4-6 8 13Z" fill="#dfe7ea" /> : <path d="M536 495v-16q4 14 10 15h13v1Z" fill="#dfe7ea" />}<F x={547 + i * 49} y={505} s={10.5} bold={false} font={LCD}>{l}</F></g>)}
      <F x={386} y={557.5} s={10} wide={1.1}>MIX</F><F x={414} y={557.5} s={7}>0</F><F x={608} y={557.5} s={7}>100</F>
      <Turn n="MIX BAL" x={424} y={546} w={176} h={24}><path d="M430 557H588" stroke="#1a1209" strokeWidth={4.6} /><path d="M430 557H588" stroke="#cfd6da" strokeWidth={2.4} /><g transform={`translate(${430 + mix * 1.54} 0)`}><rect x={-10} y={549} width={20} height={16} fill="#8a8218" stroke="#1c1a04" strokeWidth={0.8} /><path d="M-7 550V564M1 550V564" stroke="#f0ea7a" strokeWidth={2.4} /><path d="M7 550V564" stroke="#3a3608" strokeWidth={2.6} /></g></Turn>
    </Sheet>
  )
}

// ---- Analog Delay (p.271)

const E10 = '#8f8b78'
export function AnalogDelay() {
  const { num, u, is, txt } = usePlug()
  const side = [useIo(true, 0), useIo(true, 1)]
  const sync = is('SYNC')
  const knobs: [string, string, number][] = [['INPUT', 'INPUT', 39], ['BASS', 'BASS', 125], ['TREBLE', 'TREBLE', 201], ['DELAY', sync ? 'NOTE' : 'DELAY', 277], ['FEEDBACK', 'FEEDBACK', 353], ['FREQUENCY', 'FREQUENCY', 439], ['DEPTH', 'DEPTH', 515], ['MIX', 'MIX', 601]]
  const keys = (n: string, list: string[], x: number, y: number, w: number, h: number) => (
    <g><rect x={x - 3} y={y - 3} width={list.length * w + 6} height={h + 6} rx={2} fill="#0a0b0d" stroke="#3b3a35" strokeWidth={1} />{list.map((l, i) => { const on = is(n, l); return <Press key={l} n={n} to={l}><rect x={x + i * w + 1} y={y} width={w - 2} height={h} fill={on ? '#101113' : 'url(#pm7-p-black)'} stroke="#000" strokeWidth={1} />{!on && <path d={`M${x + i * w + 2} ${y + 1.5}h${w - 4}`} stroke="#4c5055" strokeWidth={1} />}</Press> })}</g>
  )
  return (
    <Sheet w={640} h={300}>
      <rect width={640} height={300} fill="#17191d" /><rect y={9} width={640} height={280} fill="#1c1e23" /><path d="M0 9H640M0 289H640" stroke="#000" strokeWidth={1.6} />
      <rect x={25} y={29} width={35} height={151} rx={2} fill="#0a0a0b" />{range(2).map((k) => <Bar key={k} x={34 + k * 10.5} y={171} n={46} w={7} h={2} dy={-3} lit={Math.round(((side[k] + 60) / 60) * 46)} color={() => '#e0261c'} off="#221010" />)}
      <path d={range(11).map((i) => `M17 ${40 + i * 13}h${i % 5 ? 5 : 8}M${i % 5 ? 63 : 60} ${40 + i * 13}h${i % 5 ? 5 : 8}`).join('')} stroke={E10} strokeWidth={0.9} />
      <Yamaha x={118} y={37} w={79} fill={E10} /><F x={119} y={65} s={9.8} fill={E10} a="start" bold={false}>ANALOG DELAY</F><F x={119} y={77} s={9.8} fill={E10} a="start" bold={false}>MODELING E1010</F>
      <F x={274} y={64} s={10} fill={E10} a="end" bold={false}>BBD</F><F x={274} y={76} s={10} fill={E10} a="end" bold={false}>TYPE</F>{['A', 'B', 'C', 'D', 'E'].map((l, i) => <F key={l} x={317 + i * 64} y={47} s={10} fill={E10} bold={false}>{l}</F>)}{keys('BBD', ['A', 'B', 'C', 'D', 'E'], 285, 59, 64, 21)}
      <rect x={119} y={102} width={489} height={66} rx={5} fill="none" stroke="#57554b" strokeWidth={1} /><path d="M277 168V190" stroke="#57554b" strokeWidth={1} />
      <rect x={131} y={114} width={186} height={41} rx={2} fill="#050506" stroke="#2a2a28" strokeWidth={1} /><F x={155} y={135} s={24} fill="#2a0c0a" italic font="'DSEG7 Classic', 'Arial Narrow', Arial">{num('DELAY') < 1000 ? '8' : ''}</F><F x={216} y={135} s={24} fill="#ff2e1c" a="end" italic font="'DSEG7 Classic', 'Arial Narrow', Arial">{num('DELAY').toFixed(0)}</F><F x={229} y={143} s={8.5} fill="#ff2e1c" bold={false}>ms</F>
      <Press n="SYNC"><rect x={250} y={118} width={56} height={34} fill="#000" fillOpacity={0} /><path d="M257 121h-4v28h4M296 121h4v28h-4" fill="none" stroke={sync ? '#ff2e1c' : '#7a2018'} strokeWidth={1} /><F x={276} y={129} s={9.5} fill={sync ? '#ff6a52' : '#c94232'} bold={false}>BPM</F><F x={276} y={142} s={9.5} fill={sync ? '#ff2e1c' : '#a2281c'}>{String(u.bpm)}</F></Press>
      <F x={386} y={136} s={10} fill={E10} a="end" bold={false}>TIME</F><F x={386} y={148} s={10} fill={E10} a="end" bold={false}>RANGE</F>{['1-200', '201-600', '601-1000'].map((l, i) => <F key={l} x={430 + i * 64} y={119} s={10} fill={E10} bold={false}>{l}</F>)}{keys('RANGE', ['1-200', '201-600', '601-1000'], 398, 131, 64, 21)}
      <path d="M82 197V273M396 197V273M558 197V273" stroke="#57554b" strokeWidth={1} /><F x={477} y={186} s={10} fill={E10} bold={false}>MODULATION</F>
      {knobs.map(([l, n, x]) => <g key={l}><F x={x} y={201} s={10} fill={E10} bold={false}>{l}</F><Marks x={x} y={242} n={11} r={27} len={4} ink={E10} w={0.8} /><Marks x={x} y={242} n={41} r={28.5} len={2.2} ink={E10} w={0.5} /><Knob n={n} x={x} y={242} r={24} look="bar" ink="#e6dfc4" /></g>)}
      {sync && <F x={277} y={278} s={9} fill="#ff6a52">{txt('NOTE')}</F>}
    </Sheet>
  )
}

/** S: the SPEED follows the tempo; the knob then goes through the notes. */
const SyncMark = ({ n, x, y, r, ink, ground, lit }: { n: string; x: number; y: number; r: number; ink: string; ground: string; lit: string }) => { const { is } = usePlug(); const on = is(n); return <Press n={n}><Up x={x} y={y}><circle r={r * 1.5} fill="#000" fillOpacity={0} /><circle r={r} fill={on ? lit : ink} /></Up><F x={x} y={y} s={r * 1.7} fill={ground}>S</F></Press> }

export function Max100() {
  const { is, txt } = usePlug()
  const on = is('FOOT')
  const INK = '#26340a'
  const sync = is('SYNC')
  return (
    <Sheet w={222} h={262}>
      <rect width={222} height={262} fill="#060806" /><rect x={0} y={118} width={14} height={26} rx={3} fill="#9aa196" /><rect x={208} y={118} width={14} height={26} rx={3} fill="#9aa196" /><path d="M3 118V144M8 118V144M214 118V144M219 118V144" stroke="#3c4138" strokeWidth={1.4} />
      <rect x={12} y={3} width={197} height={256} rx={12} fill="#5f8c08" /><rect x={14} y={5} width={193} height={250} rx={10} fill="url(#pm7-p-lime)" /><rect x={18} y={9} width={185} height={242} rx={8} fill="none" stroke="#d4f55c" strokeOpacity={0.6} strokeWidth={1.6} />
      <path d="M168 5l5-1 4 2-6 4ZM13 88l3 4-2 6ZM207 60l-3 3 3 5ZM22 250l4-3 5 5h-8ZM203 196l-3 4 4 4ZM30 6l4 2 6-2ZM209 160l-4 6 3 4ZM15 180l2 6-3 3ZM70 104l2 1-1 1ZM180 210l2 1-2 1ZM160 96l2 1-1 1Z" fill="#23310a" />
      <F x={66} y={28} s={11.5} fill={INK}>MODE</F><F x={154} y={28} s={11.5} fill={INK}>SPEED</F>
      <Knob n="MODE" x={66} y={60} r={24.5} look="gear" from={218} to={142} ink="#ecece0" /><Knob n={sync ? 'NOTE' : 'SPEED'} x={155} y={60} r={24.5} look="gear" from={-142} to={142} ink="#ecece0" />
      {([['I', 45, 87, 45, 79.5], ['II', 57, 94, 58, 87], ['III', 72.5, 94, 72, 87], ['IV', 88.5, 88, 85, 79.5]] as const).map(([l, x, y, a, b], i) => <Press key={l} n="MODE" to={String(i + 1)}><rect x={x - 8} y={y - 13} width={16} height={20} fill="#000" fillOpacity={0} /><Up x={a} y={b}><circle r={1.3} fill={INK} /></Up><F x={x} y={y} s={10} fill={INK} bold={false} font="'Times New Roman', Times, serif">{l}</F></Press>)}
      <Up x={134} y={78}><circle r={1.3} fill={INK} /></Up><Up x={169} y={84}><circle r={1.3} fill={INK} /></Up><SyncMark n="SYNC" x={139.5} y={88} r={5.4} ink={INK} ground="#a8e020" lit="#c81c10" />{sync && <F x={184} y={88} s={8} fill={INK}>{txt('NOTE')}</F>}
      <Yamaha x={57} y={114} w={101} fill="#1c2a08" /><F x={30} y={131} s={10} fill={INK} rot={-90}>OUTPUT</F><F x={192} y={131} s={10} fill={INK} rot={90}>INPUT</F>
      <Lamp x={111.5} y={155} r={6} on={on} color="#f41608" off="#5a0d06" rim="#4a6a08" />
      <Press n="FOOT"><Up x={111} y={183}><circle cx={3} cy={4} r={15} fill="#1c2a04" fillOpacity={0.5} /><circle r={15} fill="#7a7a70" stroke="#34352e" strokeWidth={1} /><circle r={11.5} fill="url(#pm7-p-steel)" stroke="#5d5e55" strokeWidth={0.8} /></Up></Press>
      <Mark name="MAX100" fill="#20300a" />
    </Sheet>
  )
}

export function VintagePhaser() {
  const { is, txt } = usePlug()
  const sync = is('SYNC')
  const P = '#f3dff0'
  return (
    <Sheet w={382} h={262}>
      <rect width={382} height={262} fill="#08060a" />{[68, 121].map((x) => <g key={x}><rect x={x - 13} y={6} width={27} height={7} rx={2} fill="#8f938e" /><rect x={x - 7} y={0} width={15} height={7} rx={1} fill="#c9ccc4" /></g>)}
      <path d="M5 13H376L379 256H3Z" fill="#451445" /><path d="M5 13H376V38H5Z" fill="url(#pm7-p-plum)" /><path d="M8 104H375V130H8Z" fill="#6a2a68" /><path d="M8 130H375L378 254H5Z" fill="url(#pm7-p-plum2)" />
      <rect x={11} y={40} width={360} height={64} fill="#dccfa6" /><path d="M11 40H371M11 104H371" stroke="#2a0c2a" strokeWidth={1.4} /><path d={range(16).map((i) => `M11 ${43 + i * 4}H371`).join('')} stroke="#b9a878" strokeOpacity={0.4} strokeWidth={0.6} />
      <Yamaha x={22} y={17} w={69} fill={P} /><Mark name="VINTAGE" fill="#e8a020" />
      {(['SPEED', 'MANUAL', 'DEPTH', 'FEEDBACK', 'COLOR'] as const).map((l, i) => { const x = 60 + i * 65.2; return <g key={l}><F x={x} y={48} s={9.4} fill="#2a1c1c">{l}</F><Marks x={x} y={74} n={2} r={24.5} dot={1.1} ink="#2a1c1c" /><Knob n={l === 'SPEED' && sync ? 'NOTE' : l} x={x} y={74} r={19} look="gear" ink="#f2f0e4" /></g> })}
      <SyncMark n="SYNC" x={48} y={98} r={5} ink="#1c1414" ground="#dccfa6" lit="#c81c10" />{sync && <F x={76} y={98} s={8} fill="#2a1c1c">{txt('NOTE')}</F>}
      <F x={49} y={119} s={9.6} fill={P}>MODE</F><F x={75.5} y={119} s={11} fill={P} font="'Times New Roman', serif">I</F><F x={129.5} y={119} s={11} fill={P} font="'Times New Roman', serif">II</F>
      <Press n="MODE"><rect x={83} y={111} width={39} height={16} rx={2} fill="#0a080a" stroke="#6d4a6c" strokeWidth={0.8} /><rect x={is('MODE', '2') ? 101 : 85} y={113} width={19} height={12} fill="#34343a" /><path d={range(5).map((i) => `M${(is('MODE', '2') ? 103 : 87) + i * 3.6} 113v12`).join('')} stroke="#c4c4c8" strokeWidth={1.2} /></Press>
      <F x={103} y={155} s={9.6} fill={P}>STAGE</F>
      <Knob n="STAGE" x={106} y={206} r={20} look="chicken" from={-136} to={0} ink="#f4f2ea" />
      {([['4', 81, 236, 87.5, 230], ['6', 69.5, 221, 77, 219], ['8', 66, 205, 72.5, 205], ['10', 68, 189, 76.5, 190], ['12', 79, 174, 87.5, 179], ['16', 101, 169, 102, 175]] as const).map(([l, x, y, a, b]) => <Press key={l} n="STAGE" to={l}><rect x={x - 8} y={y - 7} width={20} height={14} fill="#000" fillOpacity={0} /><F x={x} y={y} s={9} fill={P}>{l}</F><Up x={a} y={b}><circle r={0.9} fill={P} /></Up></Press>)}
      <Lamp x={279} y={118} r={5} on={is('FOOT')} color="#f41608" off="#4a0d12" rim="#2a0a2a" />
      <Press n="FOOT"><path d="M243 132H316L310 232Q309 247 295 247H264Q250 247 249 232Z" fill="#38103a" stroke="#1c061c" strokeWidth={1.6} /><path d="M253 142H306V170H253Z" fill="#c9cbb4" /><path d="M253 153H306V159H253Z" fill="#8f907c" /><path d="M253 170H306L304 228Q303 236 295 236H264Q256 236 255 228Z" fill="url(#pm7-p-pad)" stroke="#6d6e5c" strokeWidth={1} /></Press>
    </Sheet>
  )
}

// ---- Dual Phaser (p.273)

const DP = '#cfd8ff'
export function DualPhaser() {
  const { is, val, txt } = usePlug()
  const box = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} rx={5} fill="#4652b4" fillOpacity={0.55} stroke="#b9c4ee" strokeWidth={1.6} />
  const knob = (n: string, x: number, y: number, label: string, first: string, sync?: string) => {
    const on = !!sync && is(sync)
    return <g key={n}><F x={x} y={y - 38} s={9.2} fill={DP}>{label}</F><Marks x={x} y={y} n={11} r={20} len={3} ink={DP} w={0.8} /><Values x={x} y={y} r={29} s={8} ink={DP} list={[first, '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']} /><Knob n={on ? sync!.replace('SYNC', 'NOTE') : n} x={x} y={y} r={18} rim="#c4c8c8" fill="#15171c" />{sync && <SyncMark n={sync} x={x - 12} y={y + 26} r={4.6} ink={DP} ground="#3c48a8" lit="#ff4a3a" />}{on && <F x={x + 14} y={y - 48 + 87} s={7} fill="#ffb8b0">{txt(sync!.replace('SYNC', 'NOTE'))}</F>}</g>
  }
  const wave = (x: number, y: number, sq: boolean) => <path d={sq ? `M${x - 6} ${y + 2}v-4h6v4h6v-4` : `M${x - 6} ${y}q3-6 6 0t6 0`} fill="none" stroke={DP} strokeWidth={1.1} />
  // I A over B, II A then B beside, III one after the other, IV side by side
  const row = (y: number, i: number) => { const g = (x: number, dy: number, l: string) => <g key={l}><rect x={x - 5} y={y + dy - 4} width={9} height={8} fill="#3c48a8" stroke={DP} strokeWidth={0.8} /><F x={x - 0.5} y={y + dy} s={6.4} fill={DP}>{l}</F></g>; return <g fill="none" stroke={DP} strokeWidth={0.8}><path d={[`M546 ${y - 5}h10v10h-10M556 ${y}h11M567 ${y - 5}h18M567 ${y + 5}h18M567 ${y - 5}v10M582 ${y - 7}l3 2-3 2M582 ${y + 3}l3 2-3 2`, `M546 ${y - 5}h10v10h-10M556 ${y}h14M570 ${y - 5}h15M570 ${y + 5}h15M570 ${y - 5}v10M582 ${y - 7}l3 2-3 2M582 ${y + 3}l3 2-3 2`, `M546 ${y - 5}h8v10h-8M554 ${y}h20M574 ${y - 5}h11M574 ${y + 5}h11M574 ${y - 5}v10M582 ${y - 7}l3 2-3 2M582 ${y + 3}l3 2-3 2`, `M546 ${y - 5}h39M546 ${y + 5}h39M582 ${y - 7}l3 2-3 2M582 ${y + 3}l3 2-3 2`][i]} /><g stroke="none">{[[g(574, -5, 'A'), g(574, 5, 'B')], [g(562, 0, 'A'), g(576, 5, 'B')], [g(560, 0, 'A'), g(570, 0, 'B')], [g(561, -5, 'A'), g(561, 5, 'B')]][i]}</g></g> }
  const at = (n: string) => String(val(n))
  return (
    <Sheet w={642} h={262}>
      <rect width={642} height={262} fill="#101214" /><rect x={3} y={3} width={636} height={256} rx={3} fill="#b9bec2" /><rect x={5} y={5} width={632} height={3} fill="#e6e9eb" /><rect x={29} y={34} width={585} height={216} rx={4} fill="url(#pm7-p-blue)" stroke="#5d6470" strokeWidth={1.4} />
      <Yamaha x={31} y={12} w={68} fill="#15181c" /><Mark name="DUAL" fill="#15181c" />{[[14, 32], [626, 32], [14, 235], [626, 235]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} r={5.6} />)}
      {box(37, 42, 132, 98)}{box(173, 42, 330, 98)}{box(37, 146, 132, 98)}{box(173, 146, 330, 98)}{box(508, 42, 98, 202)}
      {[1, 2].map((k) => { const y = k === 1 ? 101 : 205; return <g key={k}><F x={62} y={y - 49} s={10} fill={DP}>{`LFO ${k}`}</F>{knob(`LFO${k} RATE`, 76, y, 'RATE', '', `SYNC ${k}`)}<F x={137} y={y - 38} s={9.2} fill={DP}>SHAPE</F>{wave(137, y - 29, false)}{wave(137, y + 27, true)}<Rocker n={`LFO${k} SHAPE`} x={137} y={y - 1} w={17} h={42} list={['SINE', 'SQUARE']} light="#a4a8b0" dark="#8b9098" /></g> })}
      {['A', 'B'].map((k, i) => { const y = i ? 205 : 101; return <g key={k}><F x={212} y={y - 49} s={10} fill={DP}>{`PHASER ${k}`}</F>{knob(`${k} DEPTH`, 215, y, 'DEPTH', '')}{knob(`${k} FEEDBACK`, 286, y, 'FEEDBACK', '')}<F x={471} y={y - 43} s={8.8} fill={DP}>ON/OFF</F><Lamp x={471} y={y - 32} r={2.8} on={is(`${k} ON`)} color="#ff2a20" rim="#272c60" /><Rocker n={`${k} ON`} x={471} y={y - 2} w={17} h={44} list={['ON', 'OFF']} light="#7ad0c8" dark="#4a9a94" /></g> })}
      <rect x={336} y={151} width={105} height={89} rx={4} fill="#131418" /><F x={387} y={162} s={8.5} fill="#e6e8ee">SWEEP</F><F x={367} y={174} s={8} fill="#e6e8ee">LFO1</F><F x={410} y={174} s={8} fill="#e6e8ee">NORM</F><F x={367} y={229} s={8} fill="#e6e8ee">LFO2</F><F x={410} y={229} s={8} fill="#e6e8ee">REV</F>
      <Rocker n="B SWEEP" x={367} y={201} w={16} h={42} list={['LFO1', 'LFO2']} light="#a4a8b0" dark="#7b8088" /><Rocker n="B PHASE" x={410} y={201} w={16} h={42} list={['NORM', 'REV']} light="#ee3a4c" dark="#f0909a" />
      <F x={556} y={52} s={9.4} fill={DP}>MODE</F>{['I', 'II', 'III', 'IV'].map((l, i) => <Press key={l} n="MODE" to={String(i + 1)}><rect x={520} y={72 + i * 21} width={72} height={19} fill="#000" fillOpacity={0} /><F x={531} y={82 + i * 21} s={8.6} fill={at('MODE') === String(i + 1) ? '#fff' : DP} bold={false} font="'Times New Roman', serif">{l}</F>{row(82 + i * 21, i)}</Press>)}
      <Values x={557} y={205} r={29} s={9} ink={DP} font="'Times New Roman', serif" list={[['I', -62], ['II', -20], ['III', 20], ['IV', 62]]} /><Marks x={557} y={205} n={4} r={20} len={3} from={-62} to={62} ink={DP} /><Knob n="MODE" x={557} y={205} r={17} rim="#d5d8d6" fill="#e6e8e6" from={-62} to={62} ink="#1a1c20" />
    </Sheet>
  )
}

// ---- H3000 Live (p.275)

const GREEN = '#c4dc3c'
export function H3000() {
  const { t, num, val } = usePlug()
  const io = [useIo(false, 0), useIo(false, 1), useIo(true, 0), useIo(true, 1)]
  const { h3, typed } = t.s.ui.rk
  const program = String(val('PROGRAM'))
  const [, no, name] = /^(\S+) (.*)$/.exec(program) ?? ['', '', program]
  const cells: [string, string, string, string][] = [['MIX', 'MIX', 'MIX', '%'], ['MOD', 'MODULATION', 'MOD', '%'], ['L SHIFT', 'SHIFT', 'LSHFT', 'c'], ['L DELAY', 'DELAY', 'LDLY', 'ms'], ['L FEEDBACK', 'FEEDBACK', 'LFDBK', '%'], ['R SHIFT', 'SHIFT', 'RSHFT', 'c'], ['R DELAY', 'DELAY', 'RDLY', 'ms'], ['R FEEDBACK', 'FEEDBACK', 'RFDBK', '%']]
  const pad: [string, string][] = [['1', '1'], ['2', '2'], ['3', '3'], ['↑', 'up'], ['4', '4'], ['5', '5'], ['6', '6'], ['↓', 'down'], ['7', '7'], ['8', '8'], ['9', '9'], ['CXL', 'CXL'], ['+', 'plus'], ['0', '0'], ['-', 'minus'], ['ENT', 'ENT']]
  const lcd = (x: number, y: number, w: number, h: number) => <g><rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={5} fill="#0a0c0e" stroke="#7d8a96" strokeWidth={1.4} /><rect x={x} y={y} width={w} height={h} rx={2} fill="#182004" /><path d={range(Math.floor(w / 4)).map((i) => `M${x + 2 + i * 4} ${y}v${h}`).join('')} stroke="#0c1202" strokeWidth={0.8} /></g>
  const frame = (x: number, y: number, w: number, h: number, l: string, at: number, gap: number) => <g><rect x={x} y={y} width={w} height={h} rx={8} fill="none" stroke="#9aa8b6" strokeWidth={1.6} /><rect x={at - gap / 2} y={y - 3} width={gap} height={6} fill="#222a34" /><F x={at} y={y} s={10.5} bold={false} wide={1.02}>{l}</F></g>
  const text = (v: number, unit: string) => `${unit === 'c' && v > 0 ? '+' : ''}${unit === 'ms' ? Number(v.toFixed(1)) : v}${unit}`
  return (
    <Sheet w={640} h={405}>
      <rect width={640} height={405} rx={3} fill="#222a34" /><rect y={0} width={640} height={60} fill="url(#pm7-p-dusk)" /><rect x={1} y={1} width={638} height={403} rx={3} fill="none" stroke="#5d6976" strokeWidth={1.4} />
      <Mark name="EVENTIDE" fill="#e8ecf0" /><F x={212} y={37} s={12} bold={false} wide={1.04}>ULTRA - HARMONIZER</F><Mark name="H3000" fill="#e8ecf0" /><Mark name="LIVE" fill="#c4b01c" />
      {frame(5, 66, 449, 93, 'PROGRAM', 229, 70)}{lcd(18, 91, 362, 44)}<F x={27} y={102} s={12.5} fill={GREEN} a="start" bold={false}>[{no}] {name}</F><F x={372} y={123} s={12.5} fill={GREEN} a="end" bold={false}>{`<H3000 Algorithm: [${no}] ${name}>`}</F>
      <F x={419} y={82} s={9.6} bold={false}>SELECT</F><Drop n="PROGRAM" x={200} y={60} w={241}><rect x={398} y={96} width={43} height={42} fill="#11161c" stroke="#4a5562" strokeWidth={1.2} /><Up x={420} y={117}><circle r={17} fill="url(#pm7-p-dome)" /></Up><path d="M414 114h12l-6 7Z" fill="#c4ccd4" /></Drop>
      {pad.map(([l, k], i) => { const [x, y] = [472 + (i % 4) * 40, 66 + Math.floor(i / 4) * 40]; return <g key={k} data-btn={`rk-pad|${k}`} role="button" aria-label={k} className="pm7-btn"><rect x={x - 1.5} y={y - 1} width={31} height={32} rx={3} fill="#0c1014" /><rect x={x} y={y} width={28} height={29} rx={2} fill="url(#pm7-p-key)" /><F x={x + 14} y={y + 14.5} s={l.length > 1 ? 10 : 15} fill="#1a2028" bold={false} font={l.length > 1 ? undefined : WIDE}>{l}</F></g> })}
      {['INPUT', 'OUTPUT'].map((l, k) => <g key={l}><F x={61} y={185 + k * 31.5} s={11.5} a="end" bold={false}>{l}</F>{['L', 'R'].map((c, j) => { const y = 179 + k * 31 + j * 11; return <g key={c}><F x={70.5} y={y} s={9.5} bold={false}>{c}</F><Bar x={77.5} y={y - 2.5} n={22} w={12.5} h={4.5} dx={14} lit={Math.round(((io[k * 2 + j] + 66) / 66) * 22)} color={(i) => (i < 16 ? '#a4d81c' : '#f0b83c')} off="#c9cdc4" /></g> })}</g>)}
      <F x={421} y={184} s={9.6} bold={false}>OVER</F><rect x={416} y={195} width={11} height={10} fill={Math.max(io[2], io[3]) > 0 ? '#ff2a20' : '#d5d8d0'} />
      {frame(5, 239, 630, 157, 'PARAMETERS', 320, 92)}<F x={83} y={255} s={9.2} bold={false}>GLOBAL</F><F x={281} y={255} s={9.2} bold={false}>LEFT</F><F x={518} y={255} s={9.2} bold={false}>RIGHT</F><path d="M163 251V259M399 251V259M163 318V357M399 318V357" stroke="#a49420" strokeWidth={1.2} />{lcd(18, 268, 606, 37)}
      {cells.map(([n, l, short, unit], i) => { const x = 45 + i * 79; const typing = i === h3 && typed; return <g key={n}><Turn n={n} x={x - 36} y={269} w={72} h={35}><F x={x} y={277.5} s={12.5} fill={GREEN} bold={false}>{short}</F><F x={x} y={295} s={12.5} fill={GREEN} bold={false}>{typing ? `${typed}_` : text(num(n), unit)}</F></Turn><g data-btn={`rk-h3|${i}`} role="button" aria-label={l} className="pm7-btn"><rect x={x - 22} y={318} width={43} height={42} fill="#1a2027" stroke="#4a5562" strokeWidth={1.2} /><Up x={x} y={340}><circle r={16} fill="url(#pm7-p-dome)" /></Up>{i === h3 && <circle cx={x + 15} cy={324} r={5} fill="#ff4a90" fillOpacity={0.35} />}<circle cx={x + 15} cy={324} r={2.4} fill={i === h3 ? '#ff8ab8' : '#8a3048'} /></g><F x={x} y={370} s={l.length > 9 ? 9.4 : 10} bold={false}>{l}</F></g> })}
    </Sheet>
  )
}
export const ModDefs = () => (
  <>
    <linearGradient id="pm7-p-wood" x1="0" y1="0" x2="1" y2=".12"><stop offset="0" stopColor="#4e2408" /><stop offset=".3" stopColor="#8c5218" /><stop offset=".55" stopColor="#3c1a05" /><stop offset=".8" stopColor="#7a4412" /><stop offset="1" stopColor="#331404" /></linearGradient>
    <linearGradient id="pm7-p-black" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f3338" /><stop offset="1" stopColor="#1d2024" /></linearGradient>
    <linearGradient id="pm7-p-lime" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b0ea28" /><stop offset=".6" stopColor="#9edc14" /><stop offset="1" stopColor="#7cb808" /></linearGradient>
    <linearGradient id="pm7-p-plum" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a4688" /><stop offset="1" stopColor="#5a2058" /></linearGradient>
    <linearGradient id="pm7-p-plum2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5c1c5a" /><stop offset="1" stopColor="#47123f" /></linearGradient>
    <linearGradient id="pm7-p-pad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d4d6c0" /><stop offset=".85" stopColor="#c0c2ac" /><stop offset="1" stopColor="#e6e8d8" /></linearGradient>
    <linearGradient id="pm7-p-blue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5f6cc8" /><stop offset=".5" stopColor="#3a46a4" /><stop offset="1" stopColor="#303a90" /></linearGradient>
    <linearGradient id="pm7-p-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2e3844" /><stop offset="1" stopColor="#222a34" /></linearGradient>
    <linearGradient id="pm7-p-key" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#dfe4e8" /><stop offset="1" stopColor="#8f98a2" /></linearGradient>
    <radialGradient id="pm7-p-dome" cx=".5" cy=".85" r=".9"><stop offset="0" stopColor="#5d6670" /><stop offset=".6" stopColor="#2a313a" /><stop offset="1" stopColor="#141a20" /></radialGradient>
  </>
)
