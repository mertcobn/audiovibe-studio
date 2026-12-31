// The panels of the EQs (OM p.276-283), each in the pixels of the manual's picture of it.

import { dynEqSlope } from '@audiovibe/cl5/dsp/premiumDsp'
import { EQ_ZOOMS } from '../../model/rackMenu'
import { Up } from '../flat'
import { range } from '../menuParts'
import { Bar, Bat, F, Knob, Lamp, LampKey, LCD, Mark, Marks, Press, Read, Screw, Sheet, Signed, Turn, useBands, useIo, usePlug, Values, Yamaha } from '../panelKit'
import { answer, axes, Decades, filled, trace, type Shape } from './graph'

/** The curves the filters make: low shelf, bell, high shelf, low cut, high cut. */
const SHAPES = { low: 'M-9 4h5q4 0 6-5h7', bell: 'M-9 0h4q2 0 3-3 2-3 4 0 1 3 3 3h4M-5 0q2 0 3 3 2 3 4 0 1-3 3-3', high: 'M9 4h-5q-4 0-6-5h-7', cutLow: 'M-9 5q3-8 8-8h9', cutHigh: 'M9 5q-3-8-8-8h-9' }
const FORK = { low: 'M9 0h-9l-5-4h-5M0 0l-5 4h-5', high: 'M-9 0h9l5-4h5M0 0l5 4h5' }
const Shapes = ({ d, x, y, ink, k = 1, w = 1.4 }: { d: string; x: number; y: number; ink: string; k?: number; w?: number }) => <path transform={`translate(${x} ${y}) scale(${k})`} d={d} fill="none" stroke={ink} strokeWidth={w} pointerEvents="none" />

// ---- Rupert EQ 773 (p.276)

const W = '#ededef'
export function Eq773() {
  const { is, num } = usePlug()
  const ring = (x: number, y: number) => <><Marks x={x} y={y} n={17} r={34} dot={2.5} from={-122} to={122} ink={W} /><F x={x} y={y - 37} s={8.5}>0</F><F x={x - 26} y={y + 26} s={11}>−</F><F x={x + 26} y={y + 26} s={11}>+</F></>
  const freq = (n: string, x: number, y: number, list: [string, number][]) => <><Marks x={x} y={y} n={list.length} r={30} dot={2.2} from={list[0][1]} to={list.at(-1)![1]} ink={W} /><Values x={x} y={y} r={41} list={list} s={8.6} ink={W} bold /><Knob n={n} x={x} y={y} r={23} look="flute" fill="#c3c3c5" rim="#929294" from={list[0][1]} to={list.at(-1)![1]} /></>
  return (
    <Sheet w={640} h={180}>
      <rect width={640} height={180} rx={3} fill="#333335" /><rect width={640} height={180} rx={3} fill="url(#pm7-p-moss)" /><rect x={1} y={1} width={638} height={178} rx={3} fill="none" stroke="#959597" strokeOpacity={0.5} strokeWidth={1.4} />
      {[[14, 14], [624, 14], [14, 166], [624, 166]].map(([x, y]) => <Up key={`${x}${y}`} x={x} y={y}><circle r={8.5} fill="#4c4c4e" /><circle r={6} fill="#18181a" stroke="#636365" /></Up>)}
      <Yamaha x={35} y={10} w={80} fill={W} /><Mark name="EQ773" fill={W} />
      {([['FREQ [Hz]', 61], ['GAIN', 139], ['FREQ [Hz]', 223], ['GAIN', 301], ['FREQ [kHz]', 391], ['GAIN', 471], ['DRIVE', 551], ['EQL', 611]] as const).map(([l, x]) => <F key={x} x={x} y={46} s={10} fill={W} bold={false}>{l}</F>)}
      <Values x={64} y={101} r={41} s={8.6} ink={W} bold list={[['50', -80], ['80', -52], ['160', -36], ['300', 2]].map(([a, b]) => [a as string, b as number])} /><Marks x={64} y={101} n={5} r={31} dot={2.2} from={-108} to={0} ink={W} /><F x={19} y={118} s={8.6} fill={W}>OFF</F>
      <Knob n="LC" x={64} y={101} r={25} look="tear" fill="#a42c35" from={-118} to={0} />
      {ring(138, 105)}<Knob n="LF GAIN" x={138} y={105} r={28} look="flute" fill="#c3c3c5" rim="#929294" from={-122} to={122} />
      {freq('LF FREQ', 222, 105, [['OFF', -110], ['35', -84], ['60', -56], ['110', -30], ['220', -2]])}
      {ring(301, 105)}<Knob n="MF GAIN" x={301} y={105} r={28} look="flute" fill="#c3c3c5" rim="#929294" from={-122} to={122} />
      {freq('MF FREQ', 390, 105, [['OFF', -110], ['0.36', -84], ['0.7', -58], ['1.6', -30], ['3.2', 0], ['4.8', 32], ['7.2', 64]])}
      {ring(470, 105)}<Knob n="HF GAIN" x={470} y={105} r={28} look="flute" fill="#c3c3c5" rim="#929294" from={-122} to={122} />
      <Lamp x={518} y={46} r={5.4} on={num('DRIVE') > 0} color="#ee392d" off="#6e2927" /><Marks x={550} y={103} n={15} r={33} dot={2.5} from={-122} to={122} ink={W} /><F x={525} y={130} s={9.5}>0</F><F x={577} y={130} s={11}>+</F><Knob n="DRIVE" x={550} y={102} r={25} look="tear" fill="#467170" from={-122} to={122} />
      <Bat n="EQL" x={611} y={103} list={['OFF', 'ON']} h={14} /><F x={611} y={130} s={10} fill={is('EQL') ? '#fff' : W}>IN</F>
      <Shapes d={SHAPES.cutLow} x={61} y={150} ink={W} />{([[138, 222, FORK.low], [301, 390, SHAPES.bell]] as const).map(([a, b, d]) => <g key={a}><path d={`M${a} 145v5H${(a + b) / 2 - 11}M${b} 145v5H${(a + b) / 2 + 11}`} fill="none" stroke={W} strokeWidth={1.2} /><Shapes d={d} x={(a + b) / 2} y={149} ink={W} /></g>)}<Shapes d={FORK.high} x={470} y={149} ink={W} />
      <Mark name="APPROVED" fill={W} /><Signed x={563} y={138} k={1.2} fill={W} />
    </Sheet>
  )
}

// ---- Rupert EQ 810 (p.277)

const N8 = '#323234'
const HUM = "'Optima', 'Candara', 'Gill Sans', 'Noto Sans', 'Trebuchet MS', sans-serif"
/** The light grey ground of the 810 and the 830. */
export const Pale = ({ w, h }: { w: number; h: number }) => <><rect width={w} height={h} rx={3} fill="#c1c1c3" /><rect width={w} height={h} rx={3} fill="url(#pm7-p-pale)" /><rect x={0.8} y={0.8} width={w - 1.6} height={h - 1.6} rx={3} fill="none" stroke="#4b4b4d" strokeWidth={1.4} /></>
const RIM = '#ceced0'
export const Rupert = ({ n, x, y, r, c }: { n: string; x: number; y: number; r: number; c: 'k' | 'b' | 'r' }) => <Knob n={n} x={x} y={y} r={r} rim={RIM} fill={{ k: '#333335', b: '#3c468d', r: '#962b36' }[c]} />
const RED = { color: '#ec3c2c', off: '#882b34', rim: '#404042' }
const OLIVE = { color: '#d8e32f', off: '#737a31', rim: '#404042' }
export function Eq810() {
  const { num } = usePlug()
  const gain = (n: string, y: number, x: number) => <g key={n}><Marks x={x} y={y} n={13} r={42} len={4} ink={N8} /><F x={x} y={y - 51} s={9} fill={N8} font={HUM}>0</F><F x={x - 28} y={y + 44} s={11} fill={N8}>−</F><F x={x + 30} y={y + 44} s={11} fill={N8}>+</F><Rupert n={n} x={x} y={y} r={39} c="k" /></g>
  const pan = (x: number, w: number, y: number, h: number) => <rect x={x} y={y} width={w} height={h} rx={5} fill="#adadaf" fillOpacity={0.8} />
  const band = (dx: number, lo: 'LF' | 'HF', mid: 'LMF' | 'HMF', list: [string, number][], r: string[]) => (
    <g key={lo} transform={`translate(${dx} 0)`}>
      {pan(5, 235, 26, 87)}{pan(5, 235, 116, 137)}<path d="M8 114H118L143 140H238" fill="none" stroke="#dedee0" strokeWidth={3} />
      <LampKey n={`${lo} IN`} x={21} y={42} r={8.6} {...RED} /><Shapes d={FORK[lo === 'LF' ? 'low' : 'high']} x={47} y={41} ink={N8} /><LampKey n={`${mid} IN`} x={21} y={132} r={8.6} {...RED} /><Shapes d={SHAPES.bell} x={47} y={131} ink={N8} k={1.1} />
      <Marks x={107} y={78} n={5} r={24} len={3} from={-90} to={30} ink={N8} /><Values x={107} y={78} r={36} s={9} ink={N8} bold font={HUM} list={list} /><F x={75} y={95} s={8.6} fill={N8} font={HUM}>Hz</F><Knob n={`${lo} FREQ`} x={107} y={78} r={20} rim={RIM} fill="#3c468d" from={-90} to={30} />
      {gain(`${lo} GAIN`, 84, 189)}{gain(`${mid} GAIN`, 198, 189)}
      <Marks x={107} y={163} n={2} r={24} len={5} from={-148} to={148} ink={N8} ring /><Rupert n={`${mid} FREQ`} x={107} y={163} r={20} c="b" />
      <F x={107} y={126} s={9} fill="#9a9a9c" font={HUM}>{r[0]}</F><F x={107} y={136} s={9} fill={N8} font={HUM}>{r[1]}</F><F x={95} y={191} s={9} fill={N8} font={HUM}>{r[2]}</F><F x={119} y={191} s={9} fill={N8} font={HUM}>{r[3]}</F><F x={93} y={201} s={9} fill="#9a9a9c" font={HUM}>{r[4]}</F><F x={120} y={201} s={9} fill="#9a9a9c" font={HUM}>{r[5]}</F>
      <Marks x={41} y={213} n={11} r={26} len={3.5} ink={N8} /><Rupert n={`${mid} Q`} x={41} y={213} r={22} c="b" /><Shapes d="M-7 3h3q2-5 8 0h4" x={23} y={245} ink={N8} /><Shapes d="M-7 3h3q3 0 3-8h3q0 8 3 8h3" x={60} y={246} ink={N8} />
      <LampKey n={`${mid} x3`} x={107} y={224} r={8.6} {...OLIVE} /><F x={107} y={246} s={10} fill={N8} font={HUM}>×3</F>
    </g>
  )
  return (
    <Sheet w={640} h={260}>
      <Pale w={640} h={260} /><Yamaha x={9} y={7} w={65} fill={N8} /><Mark name="EQ810" fill="#404042" />
      {band(0, 'LF', 'LMF', [['33', -90], ['56', -60], ['95', -33], ['160', -2], ['270', 38]], ['400', '120', '40', '400', '120', '1200'])}{band(238, 'HF', 'HMF', [['3.3k', -90], ['4.7k', -62], ['6.8k', -36], ['10k', 0], ['15k', 36]], ['6k', '1.8k', '.6k', '6k', '1.8k', '18k'])}
      <F x={522} y={31} s={11} fill={N8} font={HUM}>MicTrans.</F><F x={522} y={92} s={11} fill={N8} font={HUM}>LineTrans.</F><Bat n="TRANS" x={519} y={62} list={['MIC', 'LINE']} h={13} />
      <Lamp x={572} y={31} r={6.4} on={num('DRIVE') > -20} color="#5ab14f" off="#304a31" rim="#404042" /><F x={600} y={31} s={11} fill={N8} font={HUM}>Drive</F><Marks x={598} y={70} n={15} r={27} len={3} ink={N8} /><Rupert n="DRIVE" x={598} y={70} r={22} c="r" />
      <rect x={483} y={102} width={151} height={92} rx={5} fill="#c8c8ca" stroke="#8c8c8e" strokeWidth={1.2} />
      {([[509, 'HPF', [['Off', 0], ['36', 34], ['60', 62], ['105', 90], ['185', 118], ['330', 150]], SHAPES.cutLow], [579, 'LPF', [['Off', 0], ['16k', 34], ['12k', 62], ['8.2k', 90], ['5.6k', 118], ['3.9k', 150]], SHAPES.cutHigh]] as [number, string, [string, number][], string][]).map(([x, n, list, d]) => <g key={n}><Marks x={x} y={152} n={6} r={24} len={3} from={0} to={150} ink={N8} /><Values x={x} y={152} r={35} s={8.6} ink={N8} bold font={HUM} list={list} /><F x={x - 5} y={186} s={8.6} fill={N8} font={HUM}>Hz</F><Shapes d={d} x={x + 41} y={112} ink={N8} k={0.8} /><Knob n={n} x={x} y={152} r={21} rim={RIM} fill="#3c468d" from={0} to={150} /></g>)}
      <rect x={483} y={200} width={80} height={53} rx={5} fill="#adadaf" /><LampKey n="ALL EQ" x={497} y={227} r={8.6} {...RED} /><F x={535} y={228} s={11.5} fill={N8} font={HUM}>All EQ</F>
      <Mark name="APPROVED" fill={N8} x={572} y={195} k={0.94} /><Signed x={574} y={219} k={1.1} fill={N8} />
    </Sheet>
  )
}

// ---- Portico 5033 (p.278)

const BLUE = '#3f4680'
/** A PORTICO knob: a coloured cap on a grey skirt, blue marks round it. */
export const Portico = ({ n, x, y, r = 19, c, from = -140, to = 140 }: { n: string; x: number; y: number; r?: number; c: 'b' | 'w' | 'r'; from?: number; to?: number }) => (
  <><Marks x={x} y={y} n={11} r={r + 2.5} len={6} w={1.7} from={from} to={to} ink={BLUE} /><Knob n={n} x={x} y={y} r={r} rim="#9b9ba9" fill={{ b: '#3f467a', w: '#eaeaec', r: '#bf3334' }[c]} ink={c === 'w' ? '#252527' : '#fff'} from={from} to={to} /></>
)
export const PoText = ({ x, y, s = 9.4, a, children }: { x: number; y: number; s?: number; a?: 'start' | 'end'; children: string }) => <F x={x} y={y} s={s} fill={BLUE} a={a} font="'Futura', 'Century Gothic', 'Jost', Arial, sans-serif">{children}</F>
export const Sky = ({ y = 0, w, h }: { y?: number; w: number; h: number }) => <><rect y={y} width={w} height={h} fill="#cdd6ec" /><rect y={y} width={w} height={h} fill="url(#pm7-p-sky)" /></>
const LAMP = { color: '#eba328', off: '#85623a', rim: '#8d8d9d' }
export function Eq5033() {
  const { num, is } = usePlug()
  const a = axes(26, 626, 20, 25000, 107, 6.58, 9, 204)
  const flat = is('ALL BYPASS')
  const bands = ([['LF', '#e0922a', 'LF/HF IN', 'lshelf'], ['LMF', '#dbcb2f', 'LMF IN', 'peak'], ['MF', '#58b04e', 'MF IN', 'peak'], ['HMF', '#3f8aaa', 'HMF IN', 'peak'], ['HF', '#8a3a9b', 'LF/HF IN', 'hshelf']] as const).map(([b, ink, sw, kind]) => {
    const [f, g] = [num(`${b} FREQ`), num(`${b} GAIN`)]
    const on = !flat && is(sw)
    return { b, ink, f, g, on, at: answer(...([kind, f, kind === 'peak' ? num(`${b} Q`) : Math.SQRT1_2, on ? g : 0] as Shape)) }
  })
  const all = (hz: number) => bands.reduce((v, b) => v + b.at(hz), 0)
  const div = (d: string) => <path key={d} d={d} fill="none" stroke={BLUE} strokeWidth={2} />
  return (
    <Sheet w={642} h={401}>
      <rect width={642} height={401} fill="#101012" /><path d={range(9).map((i) => `M26 ${107 - (i - 4) * 19.75}H626`).join('')} stroke="#434345" strokeWidth={0.7} /><path d={range(5).map((i) => `M26 ${107 - (i - 2) * 39.5}H626`).join('')} stroke="#7e7e80" strokeWidth={0.7} /><Decades a={a} ink="#434345" strong="#7e7e80" /><rect x={26} y={9} width={600} height={195} fill="none" stroke="#7e7e80" strokeWidth={0.8} />
      <path d={filled(a, all)} fill="#ababad" fillOpacity={0.5} />{bands.map((b) => <path key={b.b} d={trace(a, b.at)} fill="none" stroke={b.ink} strokeOpacity={0.75} strokeWidth={1} />)}<path d={trace(a, all)} fill="none" stroke="#fff" strokeWidth={1.3} />
      {bands.map((b) => { const [x, y] = [a.x(b.f), a.y(b.on ? b.g : 0)]; return <Turn key={b.b} n={`${b.b} GAIN`} x={x - 8} y={y - 8} w={16} h={16}><Up x={x} y={y}><circle r={2.8} fill={b.ink} /></Up><F x={x} y={y + (b.g < 0 ? 10 : -9)} s={9} bold={false} font={LCD}>{b.b}</F></Turn> })}
      {[12, 6, 0, -6, -12].map((v) => <F key={v} x={23} y={107 - v * 6.58} s={9} a="end" bold={false} font={LCD}>{v > 0 ? `+${v}` : String(v)}</F>)}{([['20', 20], ['100', 100], ['1k', 1000], ['10k', 10000]] as const).map(([l, f]) => <F key={l} x={a.x(f)} y={212} s={9} bold={false} font={LCD}>{l}</F>)}
      <Sky y={225} w={642} h={176} /><path d="M0 225H642" stroke="#f4faff" strokeWidth={2} />
      {['M78 237V288L114 320V378', 'M150 237V285L186 320V378', 'M299 237V283L264 318V378', 'M377 237V285L413 320V378', 'M526 237V283L491 318V378'].map(div)}
      <PoText x={57} y={242}>ALL</PoText><PoText x={57} y={253}>BYPASS</PoText><LampKey n="ALL BYPASS" x={57} y={266} r={6} color="#ed5c34" off="#5d5d5f" rim="#8d8d9d" /><Mark name="P5033" fill={BLUE} /><PoText x={9} y={304} s={8.2} a="start">Portico Series</PoText><PoText x={9} y={312.5} s={8.2} a="start">5Band Equalizer</PoText>
      <PoText x={88} y={305}>0dB</PoText><Portico n="TRIM" x={81} y={339} r={20} c="r" /><PoText x={58} y={368}>-12</PoText><PoText x={99} y={368}>+12</PoText><PoText x={81} y={374}>TRIM</PoText>
      <PoText x={114} y={236}>150</PoText><PoText x={140} y={241}>LF</PoText><Portico n="LF FREQ" x={114} y={266} c="b" /><PoText x={100} y={294}>30Hz</PoText><PoText x={132} y={294}>300</PoText>
      {([[152, 'LF GAIN', 339], [226, 'LMF GAIN', 339], [339, 'MF GAIN', 263], [452, 'HMF GAIN', 339], [530, 'HF GAIN', 339]] as const).map(([x, n, y]) => <g key={n}><PoText x={x} y={y - 33}>0</PoText><Portico n={n} x={x} y={y} c="w" /><PoText x={x - 21} y={y + 28.5}>-12dB</PoText><PoText x={x + 21} y={y + 28.5}>+12dB</PoText></g>)}
      {([['LMF', 189, 266, 224, 262, '175', '50Hz', '400', 241], ['MF', 302, 339, 339, 375, '850', '330Hz', '2500', 364], ['HMF', 415, 266, 452, 490, '6kHz', '1.8', '16', 241]] as const).map(([b, qx, y, lx, fx, top, lo, hi, ty]) => <g key={b}><PoText x={qx} y={y - 31}>2</PoText><Portico n={`${b} Q`} x={qx} y={y} c="b" /><PoText x={qx - 17} y={y + 28}>.7</PoText><PoText x={qx} y={y + 28}>Q</PoText><PoText x={qx + 17} y={y + 28}>5</PoText><PoText x={lx} y={ty}>{b}</PoText><PoText x={lx} y={ty + 10}>IN</PoText><LampKey n={`${b} IN`} x={lx} y={y + 2} r={6.6} {...LAMP} /><PoText x={fx} y={y - 31}>{top}</PoText><Portico n={`${b} FREQ`} x={fx} y={y} c="b" /><PoText x={fx - 15} y={y + 28}>{lo}</PoText><PoText x={fx + 18} y={y + 28}>{hi}</PoText></g>)}
      <PoText x={312} y={241}>MF</PoText><PoText x={538} y={241}>HF</PoText><PoText x={563} y={236}>4kHz</PoText><Portico n="HF FREQ" x={563} y={266} c="b" /><PoText x={547} y={294}>2.5</PoText><PoText x={580} y={294}>25</PoText>
      <LampKey n="LF/HF IN" x={584} y={342} r={6.6} color="#7dc543" off="#3a563f" rim="#8d8d9d" /><PoText x={585} y={360}>LF/HF</PoText><PoText x={585} y={371}>IN</PoText><Signed x={570} y={272} k={2} fill={BLUE} />
    </Sheet>
  )
}

// ---- EQ-1A (p.279)

const T1 = '#dedee0'
export function Eq1a() {
  const { is } = usePlug()
  const nums = range(11).map(String)
  const dial = (n: string, x: number, y: number, l: string, ly: number, r = 34) => <g key={n}><F x={x} y={ly} s={9.8} fill={T1}>{l}</F><Values x={x} y={y} r={r + 8} s={8} ink={T1} from={-148} to={148} list={nums} /><Knob n={n} x={x} y={y} r={r} look="cog" from={-148} to={148} ink="#e5e5e7" /></g>
  return (
    <Sheet w={642} h={232}>
      <rect width={642} height={232} fill="#1b1b1d" /><rect x={1} y={2} width={639} height={228} rx={2} fill="#5a6b77" /><rect x={1} y={2} width={639} height={228} rx={2} fill="url(#pm7-p-pale)" fillOpacity={0.5} /><path d="M2 3H639M2 229H639" stroke="#c1c1c3" strokeOpacity={0.6} strokeWidth={1.4} strokeDasharray="22 3 40 2 9 5" />
      {[[17, 54], [623, 54], [17, 175], [623, 175]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} r={6} fill="#a3a3a5" />)}
      <Yamaha x={12} y={79} w={68} fill={T1} />{['PROGRAM', 'EQUALIZER', 'EQ-1A'].map((l, i) => <F key={l} x={54} y={104 + i * 10} s={8.6} fill={T1} bold={false}>{l}</F>)}
      {dial('LOW BOOST', 131, 63, 'BOOST', 10)}{dial('LOW ATTEN', 237, 63, 'ATTEN', 10)}{dial('HIGH BOOST', 369, 63, 'BOOST', 10)}{dial('HIGH ATTEN', 474, 63, 'ATTEN', 10)}{dial('BAND WIDTH', 302, 167, 'BAND WIDTH', 221)}
      <F x={573} y={10} s={9.8} fill={T1}>ATTEN SEL</F><Values x={572} y={62} r={37} s={8} ink={T1} list={[['5', -35], ['10', 0], ['20', 37]]} /><Knob n="ATTEN SEL" x={571} y={62} r={33} look="key" from={-35} to={35} /><F x={573} y={114} s={9.8} fill={T1}>KCS</F>
      <F x={184} y={112} s={9.8} fill={T1}>CPS</F><Values x={182} y={167} r={42} s={8} ink={T1} list={[['20', -62], ['30', -20], ['60', 22], ['100', 63]]} /><Knob n="LOW FREQUENCY" x={182} y={168} r={33} look="key" from={-62} to={62} /><F x={185} y={221} s={9.8} fill={T1}>LOW FREQUENCY</F>
      <F x={421} y={112} s={9.8} fill={T1}>KCS</F><Values x={422} y={167} r={42} s={8} ink={T1} list={[['3', -90], ['4', -62], ['5', -30], ['8', 0], ['10', 32], ['12', 62], ['16', 90]]} /><Knob n="HIGH FREQUENCY" x={422} y={168} r={33} look="key" from={-90} to={90} /><F x={422} y={221} s={9.8} fill={T1}>HIGH FREQUENCY</F>
      <F x={262} y={209} s={7.6} fill={T1}>SHARP</F><F x={345} y={209} s={7.6} fill={T1}>BROAD</F>
      <F x={95} y={125} s={9.8} fill={T1}>IN</F><Press n="IN"><Up x={95} y={165}><path d="M-19 0L-9-16H9L19 0 9 16H-9Z" fill="#9d927e" stroke="#333335" strokeWidth={1.2} /><circle r={12} fill="#c1bba8" stroke="#625c55" strokeWidth={1} /><circle r={7} fill="#242426" /><path d={is('IN') ? 'M-5-28a5 6 0 0110 0L3 4h-6Z' : 'M-5 28a5 6 0 0010 0L3-4h-6Z'} fill="#2a2a2c" stroke="#000" strokeWidth={0.8} /><circle cx={-1.5} cy={is('IN') ? -27 : 27} r={1.6} fill="#89898b" /></Up></Press>
      <Up x={528} y={171}><circle r={15} fill="#969698" /></Up><Lamp x={528} y={171} r={10} on={is('IN')} color="#ed3730" off="#782a31" rim="#424244" />
    </Sheet>
  )
}

// ---- Equalizer601 (p.28)

const INKS = ['#db3f2f', '#e08430', '#dbcb2f', '#3f9d52', '#3f8aa7', '#8a3a9b']
const B6 = ['LO', 'MID1', 'MID2', 'MID3', 'MID4', 'HI']
export function Eq601() {
  const { t, is, num, txt, val } = usePlug()
  const out = [useIo(true, 0), useIo(true, 1)]
  const span = EQ_ZOOMS[t.s.ui.rk.eqZoom]
  const a = axes(104, 563, 20, 20000, 77, 57 / span, 20, 134)
  const at = B6.map((b, i) => {
    const kind = String(val(`${b} TYPE`))
    // the types ending in 1 are first order
    const order = kind.endsWith('1') ? '1' : ''
    if (!is(`${b} SW`)) return () => 0
    return answer(...((i % 5 ? ['peak', num(`${b} F`), num(`${b} Q`), num(`${b} G`)] : /PF/.test(kind) ? [`${i ? 'lpf' : 'hpf'}${order}`, num(`${b} F`)] : [`${i ? 'hshelf' : 'lshelf'}${order}`, num(`${b} F`), Math.SQRT1_2, num(`${b} G`)]) as Shape))
  })
  const all = (hz: number) => at.reduce((v, f) => v + f(hz), 0)
  const xs = [235, 301, 366, 432, 498, 565]
  return (
    <Sheet w={640} h={400}>
      <rect width={640} height={400} fill="#1c1c1e" /><rect x={1} y={1} width={638} height={168} fill="#525969" /><rect x={1} y={171} width={638} height={228} fill="#525969" /><rect x={1} y={1} width={638} height={398} fill="url(#pm7-p-worn)" /><path d="M0 170H640" stroke="#1c1c1e" strokeWidth={2.4} />
      <rect x={58} y={3} width={524} height={162} rx={8} fill="#74788e" stroke="#414553" strokeWidth={2} /><rect x={69} y={10} width={504} height={146} rx={7} fill="#101012" stroke="#2f313a" strokeWidth={2} />{[[17, 14], [619, 14], [17, 155], [619, 155], [17, 186], [619, 186], [17, 384], [619, 384]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} r={5.6} fill="#69696b" />)}
      <Decades a={a} ink="#31373f" /><path d={range(9).map((i) => `M104 ${20 + i * 14.25}H563`).join('')} stroke="#31373f" strokeWidth={0.7} /><path d="M104 20V134H563M104 77H563" fill="none" stroke="#596e8d" strokeWidth={0.9} />
      {at.map((f, i) => <path key={i} d={trace(a, f)} fill="none" stroke={INKS[i]} strokeOpacity={0.6} strokeWidth={0.9} />)}<path d={trace(a, all)} fill="none" stroke="#fff" strokeWidth={1.3} />{B6.map((b, i) => <Turn key={b} n={`${b} F`} x={a.x(num(`${b} F`)) - 7} y={a.y(is(`${b} SW`) ? num(`${b} G`) : 0) - 7} w={14} h={14}><Up x={a.x(num(`${b} F`))} y={a.y(is(`${b} SW`) ? num(`${b} G`) : 0)}><circle r={2.6} fill={INKS[i]} /></Up></Turn>)}
      {range(9).map((i) => { const v = span - (i * span) / 4; return <F key={i} x={98} y={20 + i * 14.25} s={8.4} a="end" bold={false} fill="#7488b1">{v > 0 ? `+${v}` : v ? String(v) : '0dB'}</F> })}{['20', '50', '100', '200', '500', '1k', '2k', '5k', '10k', '20k'].map((l) => <F key={l} x={a.x(parseFloat(l) * (l.endsWith('k') ? 1000 : 1))} y={144} s={8.4} bold={false} fill="#7488b1">{l}</F>)}
      <F x={610} y={54} s={9.4}>zoom</F>{['+', '−'].map((l, i) => <g key={l} data-btn={`rk-eqzoom|${i ? -1 : 1}`} role="button" aria-label={`zoom ${l}`} className="pm7-btn"><rect x={601} y={64 + i * 24} width={18} height={17} rx={1} fill="#c2bcaf" stroke="#343436" strokeWidth={1.4} /><F x={610} y={72.5 + i * 24} s={13} fill="#2c2c2e">{l}</F></g>)}
      {[8, 612].map((x) => <g key={x}><rect x={x} y={208} width={13} height={152} rx={2} fill="url(#pm7-p-dull)" stroke="#2d2d2f" strokeWidth={1} /></g>)}
      <Yamaha x={32} y={188} w={72} fill={T1} /><F x={156} y={196.5} s={13} fill={T1} bold={false} wide={0.95}>EQUALIZER 601</F>
      <rect x={47} y={220} width={147} height={44} rx={4} fill="none" stroke="#c3c3c5" strokeWidth={1.3} /><Lamp x={78} y={234} r={4} on={is('TYPE', 'DRIVE')} color="#ee4635" off="#482628" /><Lamp x={78} y={251} r={3.4} on={is('TYPE', 'CLEAN')} color="#94bb3a" off="#2f2e2c" /><F x={93} y={234} s={9} a="start">DRIVE</F><F x={93} y={251.5} s={9} a="start">CLEAN</F><Bat n="TYPE" x={158} y={240} list={['DRIVE', 'CLEAN']} h={11} />
      {(['INPUT', 'OUTPUT'] as const).map((n, i) => { const x = i ? 171 : 71; return <g key={n}><F x={x} y={285} s={9}>{n}</F><Marks x={x} y={319} n={11} r={25} len={3} ink={T1} /><Knob n={n} x={x} y={319} r={22} look="bar" /><F x={x + 8} y={352.5} s={9.4} bold={false} font={LCD}>{txt(n)}</F></g> })}
      <F x={127} y={284} s={7}>PEAK</F><rect x={117} y={289} width={9} height={72} fill="#18181a" /><rect x={130} y={289} width={9} height={72} fill="#18181a" />{[0, 1].map((k) => <Bar key={k} x={118 + k * 13} y={355} n={10} w={7} h={5.6} dy={-7.2} lit={[-30, -27, -24, -21, -18, -15, -12, -9, -6, 0].filter((v) => out[k] >= v).length} color={(i) => (i < 5 ? '#8ab93f' : i < 9 ? '#e49828' : '#ee3b2d')} off="#2e2e30" />)}{['6', '12', '18', '24', '30'].map((l, i) => <F key={l} x={110} y={305 + i * 12.2} s={6.6}>{l}</F>)}
      <F x={165} y={374} s={9}>FLAT</F><g data-btn="rk-flat" role="button" aria-label="FLAT" className="pm7-btn"><rect x={181} y={368} width={13} height={12} rx={1} fill="#c2bcaf" stroke="#343436" strokeWidth={1.3} /></g>
      <path d={[267, 333, 399, 465, 531].map((x) => `M${x} 182V382`).join('')} stroke="#c3c3c5" strokeOpacity={0.8} strokeWidth={1.2} />
      {B6.map((b, i) => { const x = xs[i]; const end = i % 5 === 0; const q = end ? `${b} TYPE` : `${b} Q`; return (
        <g key={b}>
          {end ? <><Shapes d={i ? SHAPES.cutHigh : SHAPES.cutLow} x={x - 12} y={186} ink={T1} k={0.55} /><Shapes d={i ? FORK.high : FORK.low} x={x + 12} y={186} ink={T1} k={0.55} /></> : <><Shapes d={SHAPES.bell} x={x - 20} y={188} ink={T1} k={0.7} /><Shapes d={SHAPES.bell} x={x + 21} y={188} ink={T1} k={0.7} /></>}
          <Marks x={x} y={210} n={end ? 4 : 11} r={21} len={2.5} ink={T1} {...(end ? { from: -60, to: 60 } : {})} />{end ? <Knob n={q} x={x} y={213} r={17.5} look="tear" fill="#a9523b" from={-60} to={60} /> : <Knob n={q} x={x} y={209} r={17.5} look="flute" fill="#8f4b3c" rim="#a9533c" />}<F x={x + 3} y={239} s={9.8} bold={false} font={LCD}>{txt(q).replace('-', ' ')}</F>
          <Marks x={x} y={267} n={11} r={21} len={2.5} ink={T1} /><Knob n={`${b} F`} x={x} y={267} r={17.5} look="flute" fill="#928b86" rim="#a7a197" /><F x={x} y={294.5} s={9.8} bold={false} font={LCD}>{txt(`${b} F`).replace(' ', '')}</F>
          <Marks x={x} y={326} n={11} r={21} len={2.5} ink={T1} /><Knob n={`${b} G`} x={x} y={326} r={17.5} look="flute" fill="#455e78" rim="#4f6a89" /><F x={x + 3} y={353} s={9.8} bold={false} font={LCD}>{`${num(`${b} G`) > 0 ? '+' : ''}${num(`${b} G`).toFixed(1)}dB`}</F>
          <LampKey n={`${b} SW`} x={x} y={374} r={5} color={INKS[i]} off="#343436" rim="#8c8c8e" /><F x={x} y={390.5} s={8.6}>ON</F>
        </g>) })}
      {(['Q', 'F', 'G'] as const).map((l, i) => <F key={l} x={598} y={225 + i * 47} s={10} fill={T1} bold={false}>{l}</F>)}
    </Sheet>
  )
}

// ---- DynamicEQ (p.281) and DynamicEQ4 (p.283)

/** Deepest the reference curve of a RATIO goes: measured on the six bands of the manual's pictures, 18 dB × the slope. */
const depth = (ratio: string) => Math.max(-18, Math.min(9, dynEqSlope(ratio) * 18))
const GREY = '#2e2e30'
const Power = ({ n, x, y, ink }: { n: string; x: number; y: number; ink: string }) => { const { is } = usePlug(); const on = is(n); return <Press n={n}><rect x={x} y={y} width={33} height={24} rx={3} fill={on ? ink : '#59595b'} stroke="#e7e7e9" strokeWidth={1.4} />{on && <rect x={x + 2} y={y + 2} width={29} height={20} rx={3} fill="url(#pm7-p-lit)" />}<Up x={x + 16.5} y={y + 12.5}><path d="M-3.6-4.6a5.6 5.6 0 107.2 0M0-7V-1" fill="none" stroke={on ? '#fff' : '#98989a'} strokeWidth={1.8} strokeLinecap="round" /></Up></Press> }
/** A small light button; on: in the band's colour. */
export const Tag = ({ n, to, x, y, w, h = 20, on, ink = '#395887', label, s = 9.6, shape, plain = '#d6d6d8' }: { n: string; to?: string; x: number; y: number; w: number; h?: number; on: boolean; ink?: string; label?: string; s?: number; shape?: string; plain?: string }) => <Press n={n} to={to}><rect x={x} y={y} width={w} height={h} rx={1.6} fill={on ? ink : plain} stroke="#4c4c4e" strokeWidth={1} /><path d={`M${x + 1.5} ${y + h - 1.5}V${y + 1.5}H${x + w - 1.5}`} fill="none" stroke="#fff" strokeOpacity={on ? 0.35 : 0.9} strokeWidth={1} />{shape ? <Shapes d={shape} x={x + w / 2} y={y + h / 2} ink={on ? '#fff' : GREY} /> : <F x={x + w / 2} y={y + h / 2} s={s} fill={on ? '#fff' : GREY}>{label}</F>}</Press>
const Silver = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => <><rect x={x} y={y} width={w} height={h} fill="#b5b5b7" /><rect x={x} y={y} width={w} height={h} fill="url(#pm7-p-pale)" /></>
/** The level into a band against its threshold, from left to right, and what the band does now, up and down. */
function Cross({ x0, x1, zero, y, top, bottom, x, over, gain, thick }: { x0: number; x1: number; zero: number; y: number; top: number; bottom: number; x: number; over: number; gain: number; thick: number }) {
  // -30 … +15 dB up and down, the first six wider
  const v = (db: number) => (db > 0 ? y - (y - top) * Math.min(1, (db / 15) ** 0.72) : y + (bottom - y) * Math.min(1, (-db / 30) ** 0.72))
  const n = Math.round((x1 - x0) / 3)
  const at = over > 0 ? zero + (x1 - zero) * Math.min(1, over / 18) : zero - (zero - x0) * Math.min(1, -over / 30)
  return <g pointerEvents="none"><rect x={x - thick / 2 - 1} y={top - 2} width={thick + 2} height={bottom - top + 4} fill="#343436" /><rect x={x - thick / 2} y={Math.min(y, v(gain))} width={thick} height={Math.abs(v(gain) - y)} fill="#ebbf27" /><rect x={x0 - 2} y={y - 6} width={x1 - x0 + 4} height={12} rx={1} fill="#3b3b3d" stroke="#737375" strokeWidth={0.7} />{range(n).map((i) => { const a = x0 + ((x1 - x0) * i) / n; return <rect key={i} x={a} y={y - 4} width={2.3} height={8} fill={a < at ? (a < zero ? '#6baf48' : '#e65d33') : '#545456'} /> })}</g>
}
const RATIO_AT = (n: string, x: number, y: number, r: number, ink: string) => <Knob n={n} x={x} y={y} r={r} rim="#343436" fill={ink} />

export function DynEq() {
  const { is, num, val, txt } = usePlug()
  const x = useBands()
  const a = axes(33, 623, 20, 20000, 89, 5, 44, 184)
  const inks = [['#446193', '#648ec9', '#4693b6'], ['#89377d', '#b9429d', '#b9459e']]
  const bands = [1, 2].map((k) => {
    const n = (s: string) => `${k} ${s}`
    const kind = { 'Low Shelf': 'lshelf', Bell: 'peak', 'Hi Shelf': 'hshelf' }[String(val(n('TYPE')))] as 'peak'
    const [f, q] = [num(n('FREQUENCY')), num(n('Q'))]
    const heard = is(n('SC LISTEN')) || is(n('SC CUE'))
    const ref = depth(String(val(n('RATIO'))))
    const on = is(n('ON'))
    const side = answer(kind === 'peak' ? 'bpf' : kind === 'lshelf' ? 'lpf' : 'hpf', f, kind === 'peak' ? q : Math.SQRT1_2)
    return { k, n, f, on, heard, ref, line: heard ? side : answer(kind, f, q, on ? ref : 0), now: answer(kind, f, q, on ? x[k - 1] ?? 0 : 0) }
  })
  return (
    <Sheet w={640} h={480}>
      <rect width={640} height={480} fill="#171719" /><Yamaha x={10} y={4} w={52} /><Mark name="DYNEQ" fill="#f4f6f6" />
      <Silver x={2} y={20} w={636} h={458} /><rect x={7} y={26} width={626} height={183} rx={2} fill="#2c2c2e" stroke="#171719" strokeWidth={1.6} /><Decades a={{ ...a, top: 27, bottom: 208 }} ink="#545456" /><path d={[9, 6, 3, 0, -3, -6, -9, -12, -15, -18].map((v) => `M8 ${89 - v * 5}H632`).join('')} stroke="#545456" strokeWidth={0.7} />
      {['20', '50', '100', '500', '1k', '5k', '10k', '20k'].map((l) => <F key={l} x={a.x(parseFloat(l) * (l.endsWith('k') ? 1000 : 1)) + (l === '20' ? 5 : l === '20k' ? -20 : 0)} y={34} s={9} bold={false} font={LCD}>{l}</F>)}{[9, 6, 0, -6, -12, -18].map((v) => <F key={v} x={29} y={89 - v * 5 + (v ? 0 : 5)} s={9} a="end" bold={false} font={LCD}>{v > 0 ? `+${v}` : String(v)}</F>)}
      {bands.map((b, i) => <g key={b.k}>{!b.heard && <path d={filled(a, b.now)} fill={inks[i][1]} fillOpacity={0.9} />}<path d={trace(a, b.line)} fill="none" stroke={inks[i][1]} strokeWidth={1.3} strokeOpacity={b.on ? 1 : 0.4} /><Turn n={b.n('FREQUENCY')} x={a.x(b.f) - 8} y={a.y(b.heard ? 0 : b.on ? b.ref : 0) - 8} w={16} h={16}><Up x={a.x(b.f)} y={a.y(b.heard ? 0 : b.on ? b.ref : 0)}><circle r={3.2} fill={inks[i][1]} /></Up></Turn></g>)}
      <path d="M318.5 211V478" stroke="#171719" strokeWidth={2.2} />
      {bands.map((b, i) => { const { n } = b; const ink = inks[i][0]; return (
        <g key={b.k} transform={`translate(${i * 318} 0)`}>
          <rect x={12} y={221} width={139} height={134} rx={7} fill="#cfcfd1" fillOpacity={0.8} /><F x={83} y={234} s={9.8} fill={GREY}>FILTER TYPE</F>{(['Low Shelf', 'Bell', 'Hi Shelf'] as const).map((v, j) => <Tag key={v} n={n('TYPE')} to={v} x={23 + j * 38} y={243} w={38} on={is(n('TYPE'), v)} ink={ink} shape={[FORK.low, SHAPES.bell, FORK.high][j]} />)}
          <F x={44} y={278} s={9.8} fill={GREY}>Q</F><F x={109} y={278} s={9.8} fill={GREY}>FREQUENCY</F><Marks x={46} y={310} n={11} r={17} len={2.5} ink={GREY} /><Knob n={n('Q')} x={46} y={310} r={14.5} rim="#2d2d2f" fill="#676769" /><Marks x={109} y={310} n={11} r={21} len={2.5} ink={GREY} /><Knob n={n('FREQUENCY')} x={109} y={310} r={18.5} rim="#2d2d2f" fill="#676769" /><Read n={n('Q')} x={28} y={334} w={37} h={14} /><Read n={n('FREQUENCY')} x={86} y={334} w={52} h={14} />
          <F x={195} y={226} s={9.8} fill={GREY}>SIDECHAIN</F><Tag n={n('SC LISTEN')} x={167} y={234} w={55} h={22} on={is(n('SC LISTEN'))} ink="#db9628" label="LISTEN" /><F x={201} y={277} s={9.8} fill={GREY}>IN-THRESH</F>{([[-24, 190], [-6, 234], [6, 264], [15, 289]] as const).map(([v, p]) => <F key={v} x={p} y={306} s={8.6} fill={GREY}>{v > 0 ? `+${v}` : String(v)}</F>)}
          <Cross x0={177} x1={296} zero={250} y={290} top={223} bottom={380} x={245} over={x[b.k + 1] ?? -100} gain={b.on ? x[i] ?? 0 : 0} thick={9} />{([[15, 222], [9, 239], [6, 256], [3, 273], [-3, 316], [-6, 331], [-15, 356], [-30, 381]] as const).map(([v, p]) => <F key={v} x={256} y={p} s={8.6} a="start" fill={GREY}>{v > 0 ? `+${v}` : String(v)}</F>)}
          <F x={195} y={325} s={9.8} fill={GREY}>SIDECHAIN</F><Tag n={n('SC CUE')} x={167} y={335} w={55} h={22} on={is(n('SC CUE'))} ink="#db9628" label="CUE" /><Power n={n('ON')} x={285} y={210} ink={inks[i][2]} />
          <F x={69} y={390} s={9.6} fill={GREY}>ATTACK/RELEASE</F>{(['FAST', 'SLOW', 'AUTO'] as const).map((v, j) => <Tag key={v} n={n('ATK/REL')} to={v} x={12 + j * 39} y={398} w={39} h={21} on={is(n('ATK/REL'), v)} ink={ink} label={v} />)}<F x={50} y={436} s={9.6} fill={GREY}>MODE</F>{(['BELOW', 'ABOVE'] as const).map((v, j) => <Tag key={v} n={n('MODE')} to={v} x={12 + j * 42} y={446} w={42} h={21} on={is(n('MODE'), v)} ink={ink} label={v} />)}
          <F x={188} y={377} s={9.6} fill={GREY}>RATIO</F><Values x={188} y={423} r={35} s={8} ink={GREY} bold list={[['4:1', -92], ['2:1', -58], ['1:1', 0], ['1:1.2', 58]]} /><Marks x={188} y={423} n={13} r={26} len={2.5} ink={GREY} />{RATIO_AT(n('RATIO'), 188, 423, 24, ink)}<F x={160} y={447} s={7.8} fill={GREY}>CUT</F><F x={220} y={447} s={7.8} fill={GREY}>BOOST</F><Read n={n('RATIO')} x={162} y={454} w={52} h={13} />
          <F x={271} y={398} s={9.4} fill={GREY}>THRESHOLD</F><Marks x={271} y={429} n={13} r={21.5} len={2.5} ink={GREY} />{RATIO_AT(n('THRESHOLD'), 271, 429, 19.5, ink)}<Read n={n('THRESHOLD')} x={248} y={454} w={48} h={13} text={txt(n('THRESHOLD')).replace(' ', '')} />
        </g>) })}
    </Sheet>
  )
}

export function DynEq4() {
  const { is, num, val, txt } = usePlug()
  const x = useBands()
  const a = axes(23, 631, 20, 20000, 74, 4.45, 32, 164)
  const inks = [['#3d7647', '#50a553'], ['#415b7b', '#4b6db8'], ['#514d8b', '#585daa'], ['#85367a', '#a14fa3']]
  const bands = 'ABCD'.split('').map((k, i) => {
    const n = (s: string) => `${k} ${s}`
    const shelf = is(n('SHELF'))
    const kind = shelf ? (i ? 'hshelf' : 'lshelf') : 'peak'
    const [f, q, on, cue, ref] = [num(n('FREQUENCY')), num(n('Q')), is(n('ON')), is(n('KEY IN CUE')), depth(String(val(n('RATIO'))))] as const
    return { k, n, shelf, f, on, cue, ref, line: cue ? answer(shelf ? (i ? 'hpf' : 'lpf') : 'bpf', f, shelf ? Math.SQRT1_2 : q) : answer(kind, f, q, on ? ref : 0), now: answer(kind, f, q, on ? x[i] ?? 0 : 0) }
  })
  return (
    <Sheet w={640} h={480}>
      <rect width={640} height={480} fill="#171719" /><Yamaha x={18} y={4} w={52} /><Mark name="DYNEQ4" fill="#f4f6f6" /><rect x={1} y={17} width={638} height={150} fill="#212123" /><Decades a={{ ...a, top: 18, bottom: 166 }} ink="#4b4b4d" /><path d={[9, 6, 3, 0, -3, -6, -9, -12, -15, -18].map((v) => `M1 ${74 - v * 4.45}H639`).join('')} stroke="#4b4b4d" strokeWidth={0.7} />
      {['20', '50', '100', '200', '500', '1k', '2k', '5k', '10k', '20k'].map((l) => <F key={l} x={a.x(parseFloat(l) * (l.endsWith('k') ? 1000 : 1)) + (l === '20' ? 8 : l === '20k' ? -12 : 0)} y={25} s={9} bold={false} font={LCD}>{l}</F>)}{[9, 6, 0, -6, -12, -18].map((v) => <F key={v} x={21} y={74 - v * 4.45 + (v ? 0 : 5)} s={9} a="end" bold={false} font={LCD}>{v > 0 ? `+${v}` : String(v)}</F>)}
      {bands.map((b, i) => <g key={b.k}>{!b.cue && <path d={filled(a, b.now)} fill={inks[i][1]} fillOpacity={0.65} />}<path d={trace(a, b.line)} fill="none" stroke={inks[i][1]} strokeWidth={1.3} strokeOpacity={b.on ? 1 : 0.4} /></g>)}
      {bands.map((b, i) => { const [p, q] = [Math.min(630, a.x(b.f)), a.y(b.cue ? 0 : b.on ? b.ref : 0)]; return <Turn key={b.k} n={b.n('FREQUENCY')} x={p - 8} y={q - 8} w={16} h={16}><Up x={p} y={q}><circle r={6} fill="#212123" stroke={inks[i][1]} strokeWidth={1.6} /></Up><F x={p} y={q} s={8} fill={inks[i][1]}>{b.k}</F></Turn> })}
      {bands.map((b, i) => { const { n } = b; const ink = inks[i][0]; return (
        <g key={b.k} transform={`translate(${i * 160} 0)`}>
          <Silver x={1} y={169} w={158} h={309} /><F x={16} y={188} s={25} fill="#808082" bold={false}>{b.k}</F>
          {(i === 0 || i === 3) && <Tag n={n('SHELF')} x={56} y={169} w={48} h={18} on={b.shelf} ink={ink} shape={i ? FORK.high : FORK.low} />}<Power n={n('ON')} x={124} y={170} ink={['#40965b', '#56829b', '#5c5da7', '#b3429b'][i]} />
          <F x={41} y={198} s={9.4} fill={GREY}>F</F><Marks x={41} y={226} n={11} r={20.5} len={2.5} ink={GREY} /><Knob n={n('FREQUENCY')} x={41} y={226} r={18.5} rim="#2d2d2f" fill="#676769" /><Read n={n('FREQUENCY')} x={20} y={248} w={42} h={14} text={txt(n('FREQUENCY')).replace(' ', '')} />
          {([[15, 199], [9, 216], [6, 232], [3, 249], [-3, 301], [-6, 312], [-15, 336], [-30, 361]] as const).map(([v, p]) => <F key={v} x={86} y={p} s={8.6} a="start" fill={GREY}>{v > 0 ? `+${v}` : String(v)}</F>)}<Cross x0={10} x1={131} zero={86} y={273} top={197} bottom={363} x={79} over={x[i + 4] ?? -100} gain={b.on ? x[i] ?? 0 : 0} thick={6} />{([[-24, 21], [-6, 56], [6, 99], [15, 121]] as const).map(([v, p]) => <F key={v} x={p} y={288} s={8.2} fill={GREY}>{v > 0 ? `+${v}` : String(v)}</F>)}
          <F x={135} y={210} s={8.6} fill={GREY}>KEY IN</F>{(['EXT', 'INT'] as const).map((v, j) => <Tag key={v} n={n('KEY IN')} to={v} x={116} y={219 + j * 21} w={38} h={20} on={is(n('KEY IN'), v)} ink={ink} label={v} />)}
          <F x={41} y={298} s={9.4} fill={GREY}>Q</F><Marks x={41} y={323} n={11} r={18.5} len={2.5} ink={GREY} /><Knob n={n('Q')} x={41} y={323} r={16.5} rim="#2d2d2f" fill="#676769" /><Read n={n('Q')} x={20} y={345} w={42} h={14} ink={b.shelf ? '#656567' : undefined} />
          <F x={135} y={307} s={8.6} fill={GREY}>KEY IN</F><Tag n={n('KEY IN CUE')} x={116} y={317} w={38} h={20} on={b.cue} ink="#db9628" label="CUE" />
          <F x={31} y={370} s={8.8} fill={GREY}>RATIO</F><F x={88} y={387} s={8.8} fill={GREY}>THRESH</F><F x={135} y={369} s={8.6} fill={GREY}>MODE</F>
          <Marks x={32} y={402} n={13} r={24} len={2.5} ink={GREY} />{RATIO_AT(n('RATIO'), 32, 402, 22, ink)}<F x={14} y={427.5} s={6.6} fill={GREY}>CUT</F><F x={48} y={427.5} s={6.6} fill={GREY}>BOOST</F><Marks x={88} y={410} n={13} r={19.5} len={2.5} ink={GREY} />{RATIO_AT(n('THRESHOLD'), 88, 410, 17.5, ink)}
          <Read n={n('RATIO')} x={9} y={433} w={48} h={14} /><Read n={n('THRESHOLD')} x={62} y={433} w={52} h={14} text={txt(n('THRESHOLD')).replace(' ', '')} />{(['ABOVE', 'BELOW'] as const).map((v, j) => <Tag key={v} n={n('MODE')} to={v} x={116} y={378 + j * 21} w={38} h={20} on={is(n('MODE'), v)} ink={ink} label={v} s={8.6} />)}
          {(['FAST', 'SLOW', 'AUTO'] as const).map((v, j) => <Tag key={v} n={n('ATK/REL')} to={v} x={6 + j * 49.5} y={452} w={49.5} h={20} on={is(n('ATK/REL'), v)} ink={ink} label={v} />)}
        </g>) })}
    </Sheet>
  )
}
export const EqDefs = () => (
  <>
    <radialGradient id="pm7-p-moss" cx=".32" cy="0" r=".7"><stop offset="0" stopColor="#858a82" stopOpacity=".85" /><stop offset="1" stopColor="#333335" stopOpacity="0" /></radialGradient>
    <linearGradient id="pm7-p-pale" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".34" /><stop offset=".5" stopColor="#fff" stopOpacity=".05" /><stop offset="1" stopColor="#252c33" stopOpacity=".12" /></linearGradient>
    <linearGradient id="pm7-p-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".3" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#8fa0cb" stopOpacity=".35" /></linearGradient>
    <linearGradient id="pm7-p-worn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8d91a0" stopOpacity=".25" /><stop offset=".5" stopColor="#313643" stopOpacity=".1" /><stop offset="1" stopColor="#242732" stopOpacity=".45" /></linearGradient>
    <linearGradient id="pm7-p-dull" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5b5b5d" /><stop offset=".45" stopColor="#98989a" /><stop offset="1" stopColor="#4e4e50" /></linearGradient>
    <radialGradient id="pm7-p-lit" cx=".5" cy=".5" r=".7"><stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
  </>
)
