// The panels of the dynamics and of the OpenDeck (OM p.284-295), each in the pixels of the manual's picture of it.

import { Up } from '../flat'
import { knobName } from '../../model/rackMenu'
import { range } from '../menuParts'
import { Bar, Bat, Drop, F, Knob, Lamp, LampKey, LCD, Mark, Marks, Press, Read, Rocker, Screw, Sheet, Signed, Turn, useBands, useGr, useIo, usePlug, Values, Vu, Yamaha } from '../panelKit'
import { Pale, PoText, Portico, Rupert, Sky, Tag } from './Eq'
import { axes, Decades, trace } from './graph'

const W = '#ededef'
/** How many lamps of a scale are lit at a level. */
const lit = (scale: readonly number[], v: number) => scale.filter((d) => v >= d).length
type Angles = [string, number][]

// ---- Rupert Comp 754 (p.284)

const DBM: [number, number][] = [[12, 238], [8, 265], [4, 291], [0, 318], [-4, 343], [-8, 369], [-12, 395]]
const CUTS: [number, number][] = [[16, 239], [12, 261], [9, 283], [6, 306], [4, 328], [3, 351], [2, 373], [1, 395]]
export function Comp754() {
  const { val, side, u } = usePlug()
  const mode = String(val('METER SELECT'))
  const [a, b] = [useIo(mode !== 'OUT', side), useIo(true, side)]
  const [input, cut] = [useIo(false, side), -useGr(side)]
  const level = (mode === 'IN' ? input : mode === 'OUT' ? b : a) + 20
  // 0 dBm is −20 dBFS; the scale of the gain reduction is not even
  const y = mode !== 'GR' ? Math.min(406, Math.max(224, 318 - level * 6.54)) : cut < 1 ? 408 - cut * 13 : (() => { const i = Math.max(1, CUTS.findIndex(([v]) => cut >= v)); const [[p, q], [r, s]] = [CUTS[i - 1], CUTS[i]]; return cut > 16 ? 230 : q + ((s - q) * (p - cut)) / (p - r) })()
  const ring = (n: string, x: number, yy: number, list: Angles, unit?: string) => <g key={n}><Marks x={x} y={yy} n={19} r={33} dot={2.5} from={-140} to={140} ink={W} /><Values x={x} y={yy} r={44} s={10} ink={W} bold list={list} />{unit && <F x={x} y={yy + 38} s={10} fill={W}>{unit}</F>}<Knob n={n} x={x} y={yy} r={27} look="flute" fill="#a4a4a6" rim="#838385" /></g>
  const leaf = (n: string, x: number, yy: number, list: Angles) => <g key={n}><Marks x={x} y={yy} n={list.length} r={48} dot={2.4} from={list[0][1] + 6} to={list.at(-1)![1] - 6} ink={W} /><Values x={x} y={yy} r={56} s={10} ink={W} bold list={list} /><Knob n={n} x={x} y={yy} r={30} look="tear" fill="#7a7a7c" from={list[0][1] + 6} to={list.at(-1)![1] - 6} /></g>
  const label = (x: number, yy: number, l: string) => <F key={`${l}${x}${yy}`} x={x} y={yy} s={10.4} fill={W}>{l}</F>
  const inKey = (n: string, x: number) => <Press key={n} n={n}>{(() => { const on = val(n) === 'ON'; return <g><rect x={x - 17} y={99} width={34} height={54} rx={3} fill="#19191b" stroke="#8f8f91" strokeWidth={1.4} /><rect x={x - 14} y={102} width={28} height={48} fill={on ? '#a0a0a2' : '#2e2e30'} /><rect x={x - 14} y={on ? 138 : 104} width={28} height={9} fill="#e3cc8c" />{!on && <rect x={x - 14} y={116} width={28} height={34} fill="#242426" />}</g> })()}</Press>
  return (
    <Sheet w={640} h={480}>
      <rect width={640} height={480} fill="#1c1c1e" /><rect x={1} y={2} width={638} height={476} fill="#3e4348" /><rect x={1} y={2} width={638} height={476} fill="url(#pm7-p-moss)" /><rect x={1} y={2} width={638} height={11} fill="#8d8d8f" /><rect x={1} y={467} width={638} height={11} fill="#808082" />
      {[[16, 29], [624, 29], [16, 451], [624, 451]].map(([x, yy]) => <Up key={`${x}${yy}`} x={x} y={yy}><circle r={10} fill="#69696b" /><circle r={6.4} fill="#18181a" stroke="#717173" /></Up>)}
      <Yamaha x={37} y={33} w={80} fill={W} /><Mark name="COMP754" fill={W} /><path d="M197 87V446M442 87V446" stroke="#a9a9ab" strokeOpacity={0.75} strokeWidth={1.4} /><path d="M65 165V182H146V148M146 182V210" fill="none" stroke="#a9a9ab" strokeOpacity={0.75} strokeWidth={1.2} />
      {[label(65, 87, 'RESPONSE'), label(65, 101, 'NORM'), label(65, 159, 'FAST'), label(146, 87, 'SELECT'), label(146, 101, 'IN'), label(173, 131, 'GR'), label(146, 159, 'OUT'), label(266, 87, 'COMPRESS'), label(266, 162, 'IN'), label(514, 87, 'LIMIT'), label(514, 162, 'IN'), label(61, 200, 'INPUT ADJUST'), label(265, 190, 'THRESHOLD'), label(375, 174, 'RATIO'), label(515, 190, 'THRESHOLD'), label(598, 190, 'ATTACK'), label(598, 204, 'FAST'), label(598, 262, 'SLOW'), label(59, 334, 'BLEND'), label(264, 322, 'RECOVERY'), label(375, 335, 'GAIN MAKE UP'), label(515, 322, 'RECOVERY'), label(138, 433, 'dBm')]}
      <Bat n="RESPONSE" x={65} y={131} list={['NORM', 'FAST']} h={13} /><Bat n="METER SELECT" x={146} y={131} list={['IN', 'GR', 'OUT']} h={13} />{inKey('COMP IN', 266)}{inKey('LIMIT IN', 514)}<Bat n="LIMIT ATTACK" x={598} y={231} list={['FAST', 'SLOW']} h={13} />
      {ring('IN ADJUST', 59, 250, [['0', -47], ['+12', 142], ['-6', -142]], 'dB')}{ring('BLEND', 59, 392, [['0', -142], ['50', 0], ['100%', 138]])}{ring('COMP THRESHOLD', 266, 248, [['-20', -138], ['-10', -58], ['0', 16], ['+15', 138]], 'dBm')}{ring('LIMIT THRESHOLD', 515, 248, [['+4', -138], ['+6', -62], ['+8', 0], ['+10', 62], ['+12', 138]], 'dBm')}{ring('COMP GAIN', 375, 392, [['0', -142], ['10', 0], ['20', 142]], 'dB')}
      {leaf('COMP RATIO', 374, 248, [['1.5:1', -56], ['2:1', -26], ['3:1', 0], ['4:1', 26], ['6:1', 52]])}{leaf('COMP RECOVERY', 266, 392, [['400ms', -46], ['800ms', -21], ['1.5s', 16], ['AUTO', 40]])}{leaf('LIMIT RECOVERY', 515, 392, [['100ms', -46], ['200ms', -21], ['800ms', 21], ['AUTO', 40]])}
      <rect x={118} y={211} width={57} height={209} rx={4} fill="#101012" stroke="#656567" strokeWidth={1.4} /><rect x={129} y={221} width={36} height={190} fill="#e1d7c6" /><path d="M130.5 222V293" stroke="#d44332" strokeWidth={2} />{DBM.map(([v, p]) => <F key={v} x={140} y={p} s={9.4} fill="#c34a38">{v > 0 ? `+${v}` : String(v)}</F>)}{CUTS.map(([v, p]) => <F key={v} x={157} y={p} s={9.4} fill="#2e2e30">{String(v)}</F>)}<path d="M126 0H168" stroke="#c23e39" strokeWidth={2.4} style={{ transform: `translateY(${y.toFixed(1)}px)`, transition: `transform ${val('RESPONSE') === 'FAST' ? 50 : 300}ms linear` }} />
      <Mark name="APPROVED" fill={W} x={509} y={437} k={0.96} /><Signed x={556} y={424} k={1.15} fill={W} />{u.version === 'STEREO' && <Press n="LINK"><F x={326} y={452} s={9} fill={val('LINK') === 'ON' ? '#edce2f' : '#8f8f91'}>LINK</F><rect x={310} y={443} width={32} height={18} fill="#000" fillOpacity={0} /></Press>}
    </Sheet>
  )
}

// ---- Rupert Comp 830 (p.285)

const N8 = '#323234'
const HUM = "'Optima', 'Candara', 'Gill Sans', 'Noto Sans', 'Trebuchet MS', sans-serif"
const RED = { color: '#ec3c2c', off: '#772b32', rim: '#404042' }
const OLIVE = { color: '#d8e32f', off: '#737a31', rim: '#404042' }
export function Comp830() {
  const { u, side } = usePlug()
  const io = [useIo(false, u.version === 'DUAL' ? side : 0), useIo(false, 1)]
  const cut = -useGr()
  const T = (x: number, y: number, l: string, s = 11, fill = N8) => <F key={`${l}${x}${y}`} x={x} y={y} s={s} fill={fill} font={HUM}>{l}</F>
  const pan = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} rx={5} fill="#adadaf" fillOpacity={0.75} stroke="#dedee0" strokeWidth={1.2} />
  const dial = (n: string, x: number, y: number, c: 'k' | 'b' | 'r', list: Angles, r = 22, s = 9) => <g key={n}><Marks x={x} y={y} n={list.length > 3 ? list.length : 11} r={r + 3} len={4} ink={N8} from={list[0][1]} to={list.at(-1)![1]} /><Values x={x} y={y} r={r + 14} s={s} ink={N8} bold font={HUM} list={list} /><Knob n={n} x={x} y={y} r={r} rim="#ceced0" fill={{ k: '#333335', b: '#3c468d', r: '#962b36' }[c]} from={list[0][1]} to={list.at(-1)![1]} /></g>
  const at = (i: number) => 247 + i * 31.1
  return (
    <Sheet w={640} h={270}>
      <Pale w={640} h={270} /><Yamaha x={9} y={7} w={65} fill={N8} /><Mark name="COMP830" fill="#404042" />
      {pan(6, 27, 138, 135)}{pan(150, 27, 486, 137)}<rect x={8} y={50} width={67} height={113} fill="#c8c8ca" /><rect x={77} y={50} width={66} height={113} fill="#c8c8ca" />{pan(6, 170, 212, 94)}{pan(228, 168, 337, 96)}{T(75, 38, 'Side chain filter')}
      <LampKey n="HPF ON" x={24} y={66} r={8.6} {...RED} /><path d="M37 65q3-8 7-8h8" fill="none" stroke={N8} strokeWidth={1.3} /><LampKey n="LPF ON" x={93} y={66} r={8.6} {...RED} /><path d="M106 57h8q4 0 7 8" fill="none" stroke={N8} strokeWidth={1.3} />
      {dial('HPF FREQ', 41, 113, 'b', [['20', -150], ['400', 150]], 21)}{T(41, 156, 'Hz', 9)}{dial('LPF FREQ', 111, 113, 'b', [['1k', -150], ['20k', 150]], 21)}{T(111, 156, 'Hz', 9)}
      <LampKey n="COMP IN" x={167} y={42} r={8.6} {...RED} />{T(208, 42, 'Comp In')}{T(199, 68, 'Threshold')}{dial('THRESHOLD', 199, 118, 'r', [['-52', -126], ['-44', -90], ['-36', -52], ['-28', -4], ['-20', 50], ['-12', 90], ['-4', 122], ['0', 146]], 21)}{T(285, 68, 'Ratio')}{dial('RATIO', 285, 118, 'r', [['1.5', -60], ['2', -32], ['3', 0], ['5', 32], ['10', 62], ['∞', 92]], 21)}
      {T(367, 68, 'Attack')}{dial('ATTACK', 367, 118, 'r', [['F', -150], ['S', 150]], 21)}{T(443, 68, 'Release')}{dial('RELEASE', 443, 118, 'r', [['.1', -150], ['2s', 150]], 21)}<LampKey n="AUTO RELEASE" x={505} y={115} r={8.6} {...OLIVE} />{T(507, 138, 'Auto')}{T(507, 151, 'Release')}
      {T(583, 50, 'Gain')}<Marks x={583} y={104} n={13} r={43} len={4} ink={N8} /><Rupert n="GAIN" x={583} y={104} r={39} c="k" />{T(558, 151, '0', 9.4)}{T(602, 151, '+20', 9.4)}
      <LampKey n="MF ON" x={24} y={184} r={8.6} {...RED} /><path d="M40 181h4q2 0 3-3 2-3 4 0 1 3 3 3h4M44 181q2 0 3 3 2 3 4 0 1-3 3-3" fill="none" stroke={N8} strokeWidth={1.3} /><LampKey n="MF x10" x={50} y={230} r={8.6} {...OLIVE} />{T(52, 253, '×10', 10)}<Marks x={111} y={212} n={2} r={25} len={5} from={-148} to={148} ink={N8} ring /><Rupert n="MF FREQ" x={111} y={212} r={20} c="b" />{T(98, 241, '60', 9)}{T(124, 241, '600', 9)}{T(98, 252, '0.6k', 9, '#8f8f91')}{T(125, 252, '6k', 9, '#8f8f91')}
      <Marks x={186} y={217} n={11} r={24} len={3.5} ink={N8} />{T(186, 182, '0', 9)}{T(169, 249, '−', 11)}{T(203, 249, '+', 11)}<Rupert n="MF GAIN" x={186} y={217} r={20} c="k" />
      <rect x={236} y={188} width={302} height={57} rx={3} fill="#2c2c2e" stroke="#69696b" strokeWidth={1.4} />{range(11).map((i) => <g key={i}><F x={at(i) * 0.9 + 25} y={178} s={8.6} fill={N8}>{String(i * 4 - 40)}</F><F x={at(i) * 0.9 + 25} y={253} s={8.6} fill={N8}>{String(i * 2)}</F></g>)}
      {[0, 1].map((k) => <Bar key={k} x={246} y={204 + k * 9} n={41} w={3.4} h={4} dx={6.95} lit={u.version === 'DUAL' && k ? 0 : lit(range(41).map((i) => i - 40), io[k])} color={(i) => (i < 21 ? '#41a152' : '#e2942a')} off="#3f3f41" />)}<Bar x={246} y={226} n={41} w={3.4} h={4} dx={6.95} lit={Math.min(41, Math.round(cut * 2))} color={() => '#e2942a'} off="#3f3f41" />{T(549, 207, 'IN', 10)}{T(550, 227, 'GR', 10)}
      <Mark name="APPROVED" fill={N8} x={573} y={188} k={0.94} /><Signed x={575} y={211} k={1.1} fill={N8} />
    </Sheet>
  )
}

// ---- Portico 5043 and 5045 (p.286-287)

const PO = { color: '#7dc543', off: '#3f5d44', rim: '#8d8d9d' }
export function P5043() {
  const { u, side } = usePlug()
  const io = [useIo(false, u.version === 'DUAL' ? side : 0), useIo(false, 1)]
  const cut = -useGr()
  const scale = [-22, -18, -14, -10, -6, -4, -2, 0]
  const T = (x: number, y: number, l: string, s = 9.4) => <PoText key={`${l}${x}`} x={x} y={y} s={s}>{l}</PoText>
  const knob = (n: string, x: number, c: 'b' | 'w' | 'r', marks: [string, number, number][], l = n) => <g key={n}><Portico n={n} x={x} y={105} r={19} c={c} />{marks.map(([t, a, b]) => T(a, b, t))}{T(x, 150, l, 10)}</g>
  return (
    <Sheet w={530} h={166}>
      <Sky w={530} h={166} /><path d="M0 1H530" stroke="#f4faff" strokeWidth={2} /><Mark name="P5043" fill="#3f4680" /><PoText x={7} y={88} s={8.2} a="start">Portico Series</PoText><PoText x={7} y={96.5} s={8.2} a="start">Duo Compressor</PoText>
      {T(100, 26, 'IN', 10)}<LampKey n="IN" x={100} y={46} r={7} {...PO} />{T(204, 20, 'INPUT', 10)}{scale.map((v, i) => T(147 + i * 16.3, 31, String(v), 8))}{T(129, 41, 'A')}{T(129, 53, 'B')}{[0, 1].map((k) => <g key={k}><rect x={137} y={37 + k * 11.5} width={133} height={8} rx={4} fill="#4b4b4d" stroke="#2f2f31" strokeWidth={0.8} /><Bar x={141} y={39 + k * 11.5} n={8} w={12} h={4} dx={16.2} lit={u.version === 'DUAL' && k ? 0 : lit(scale, io[k])} color={(i) => (i < 7 ? '#94c63d' : '#ed5933')} off="#8d8367" /></g>)}
      {T(296, 26, 'FB', 10)}<LampKey n="FB" x={296} y={46} r={7} {...PO} />{T(388, 26, 'GAIN   REDUCTION', 10)}{[22, 18, 14, 10, 6, 4, 2, 0].map((v, i) => T(334 + i * 16, 36, String(v), 8))}<rect x={323} y={42} width={133} height={8} rx={4} fill="#4b4b4d" stroke="#2f2f31" strokeWidth={0.8} /><g>{range(8).map((i) => <rect key={i} x={327 + i * 16.2} y={44} width={12} height={4} fill={cut >= [22, 18, 14, 10, 6, 4, 2, 0.5][i] ? '#94c63d' : '#8d8367'} />)}</g>
      {knob('THRESHOLD', 100, 'b', [['-33', 73, 78], ['-17', 125, 78], ['-50', 76, 138], ['0dB', 123, 138]])}{knob('RATIO', 181, 'w', [['2:1', 154, 81], ['3:1', 208, 81], ['8:1', 216, 106], ['1.1:1', 157, 139], ['LIMIT', 204, 139]])}{knob('ATTACK', 265, 'w', [['40', 240, 81], ['50', 289, 81], ['20ms', 248, 139], ['75', 288, 139]])}{knob('RELEASE', 349, 'w', [['250', 321, 81], ['500', 376, 81], ['100ms', 328, 139], ['2.5s', 373, 139]])}{knob('GAIN', 433, 'r', [['0', 408, 79], ['4', 433, 71], ['8', 458, 79], ['-6', 409, 139], ['20', 456, 139]])}
      <Signed x={447} y={48} k={2} fill="#3f4680" />
    </Sheet>
  )
}
export function P5045() {
  const { is, num, u, side } = usePlug()
  const cut = useGr()
  const io = useIo(false, u.version === 'DUAL' ? side : 0)
  // it lets the source through while nothing is taken off
  const active = is('ENGAGE') && io > num('THRESHOLD') - 6 && cut > num('DEPTH') / 2
  const T = (x: number, y: number, l: string, s = 9.4) => <F key={`${l}${x}`} x={x} y={y} s={s} fill="#3f4680" bold={false} font="'Verdana', 'DejaVu Sans', sans-serif" wide={0.92}>{l}</F>
  return (
    <Sheet w={620} h={150}>
      <Sky w={620} h={150} /><path d="M0 1H620" stroke="#f4faff" strokeWidth={2} /><Mark name="P5045" fill="#3f4680" /><F x={49} y={86} s={7.8} fill="#3f4680" italic>Primary Source Enhancer</F>
      <LampKey n="ENGAGE" x={116} y={91} r={7.4} color="#5b9bd3" off="#677185" rim="#8d8d9d" />{T(117, 114, 'PROCESS', 8.2)}{T(117, 125, 'ENGAGE', 8.2)}
      <Marks x={201} y={88} n={6} r={26} len={6} w={1.5} from={-88} to={52} ink="#3f4680" ring /><Values x={201} y={88} r={41} s={10.5} ink="#3f4680" from={-88} to={52} list={['A', 'B', 'C', 'D', 'E', 'F']} /><Knob n="TIME CONSTANT" x={201} y={88} r={22} rim="#9b9ba9" fill="#bf3334" from={-88} to={52} />{T(200, 124, 'TIME CONSTANT', 10.5)}
      <LampKey n="DETECT" x={285} y={91} r={7.4} off="#5d5d5f" rim="#8d8d9d" />{T(278, 114, 'RMS', 8.2)}{T(276, 125, 'PEAK', 8.2)}<path d="M291 117h14M294 117v-5h8v5M291 128h14M294 128v-3h8v3M296 121v2M300 121v2" stroke="#3f4680" strokeWidth={1.2} fill="none" />
      {([[368, 'THRESHOLD', '-27dB', '-42', '-12'], [488, 'DEPTH', '-10dB', '0', '-20']] as const).map(([x, n, top, lo, hi]) => <g key={n}>{T(x, 29, n, 10.5)}{T(x + 1, 52, top)}<Marks x={x} y={88} n={11} r={23} len={5} w={1.5} ink="#3f4680" ring /><Knob n={n} x={x} y={88} r={20} rim="#9b9ba9" fill="#eaeaec" ink="#252527" />{T(x - 24, 121, lo)}{T(x + 19, 121, hi)}</g>)}
      <Lamp x={429} y={91} r={7.4} on={active} color="#7dc543" off="#3f5d44" rim="#8d8d9d" />{T(429, 114, 'PROCESS', 8.2)}{T(429, 125, 'ACTIVE', 8.2)}<Signed x={527} y={34} k={1.9} fill="#3f4680" />{T(576, 103, 'RUPERT NEVE DESIGNS', 6.4)}
    </Sheet>
  )
}

// ---- U76 (p.288)

const G7 = '#c2bcaf'
export function U76() {
  const { is, side } = usePlug()
  const m = (v: string) => is('METER', v)
  const big = (n: string, x: number) => <g key={n}><Marks x={x} y={79} n={41} r={35} len={3} ink={G7} w={0.7} /><Values x={x} y={79} r={46} s={7.8} ink={G7} list={['96', '48', '36', '30', '24', '18', '12', '6', '0']} /><Up x={x} y={79}><circle r={34} fill="#212123" stroke="#3a3a3c" /></Up><Knob n={n} x={x} y={79} r={34} look="flute" fill="#212123" rim="#28282a" /><g pointerEvents="none"><Up x={x} y={79}><circle r={17} fill="url(#pm7-p-steel)" stroke="#171719" strokeWidth={1.4} /></Up></g><F x={x + (n === 'INPUT' ? 0 : -1)} y={145} s={8.4} fill={G7} bold={false}>{n}</F></g>
  const small = (n: string, y: number, l: number) => <g key={n}><F x={180} y={l} s={8.4} fill={G7} bold={false}>{n}</F><Marks x={180} y={y} n={7} r={16} dot={0.9} ink={G7} /><Values x={180} y={y} r={24} s={7.4} ink={G7} list={[['1', -128], ['3', -58], ['5', 58], ['7', 128]]} /><Knob n={n} x={180} y={y} r={14} rim="#8f8882" fill="#c2bdb2" ink="#212123" /></g>
  const keys = (n: string, x: number, list: string[], right: boolean, dy: number) => <g key={n}><rect x={x - 8} y={26} width={16} height={list.length * dy + 1} rx={1} fill="#111113" stroke="#474749" strokeWidth={0.8} />{list.map((v, i) => <Press key={v} n={n} to={v}><rect x={x - 6} y={28 + i * dy} width={12} height={dy - 3} fill={is(n, v) ? '#19191b' : '#3b3b3d'} />{!is(n, v) && <path d={`M${x - 6} ${28.5 + i * dy}h12`} stroke="#646466" strokeWidth={1} />}<rect x={right ? x - 8 : x - 32} y={27 + i * dy} width={40} height={dy - 1} fill="#000" fillOpacity={0} /><F x={right ? x + 14 : x - 13} y={37 + i * dy} s={8.4} a={right ? 'start' : 'end'} fill={is(n, v) ? '#f7e6a1' : G7} bold={false}>{v}</F></Press>)}</g>
  return (
    <Sheet w={640} h={160}>
      <rect width={640} height={160} fill="#28282a" /><path d={range(38).map((i) => `M0 ${3 + i * 4.2}H640`).join('')} stroke="#1b1b1d" strokeWidth={1} /><rect x={1} y={1} width={638} height={158} fill="none" stroke="#625c57" strokeOpacity={0.6} strokeWidth={1.2} strokeDasharray="30 6 12 3" />{[[12, 20], [628, 20], [12, 140], [628, 140]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} r={5.6} fill="#5a5957" />)}
      {big('INPUT', 82)}{big('OUTPUT', 558)}{small('ATTACK', 47, 14)}{small('RELEASE', 113, 145)}<F x={256} y={14} s={8.4} fill={G7} bold={false}>RATIO</F>{keys('RATIO', 256, ['ALL', '20', '12', '8', '4'], false, 23.8)}<F x={450} y={14} s={8.4} fill={G7} bold={false}>METER</F>{keys('METER', 450, ['GR', '+8', '+4', 'OFF'], true, 23.8)}
      <Yamaha x={317} y={9} w={69} fill={G7} /><rect x={281} y={33} width={142} height={82} rx={2} fill="#161618" stroke="#555557" strokeWidth={1.2} /><Vu x={291} y={43} w={122} h={46} side={side} gr={m('GR')} off={m('OFF')} down={m('+4') ? -6 : -10} /><rect x={289} y={91} width={126} height={18} fill="#232325" /><Up x={352} y={98}><circle r={4} fill="#0f0f11" stroke="#474749" /></Up>
      <F x={352} y={130} s={10} fill={G7}>U76 LIMITING AMPLIFIER</F><F x={352} y={145} s={9} fill={G7}>REV. B</F>
    </Sheet>
  )
}

// ---- Opt-2A (p.289)

const I2 = '#393836'
export function Opt2a() {
  const { is, side } = usePlug()
  const m = (v: string) => is('METER SELECT', v)
  const dial = (n: string, x: number, l: string) => <g key={n}><Marks x={x} y={137} n={21} r={31} len={3.5} ink={I2} w={0.8} />{range(11).map((i) => { const d = -148 + i * 29.6; const a = (d * Math.PI) / 180; return <F key={i} x={x + Math.sin(a) * 38} y={137 - Math.cos(a) * 43} s={8.4} fill={I2} bold={false} rot={i < 3 || i > 7 ? d + (i > 7 ? 180 : 180) : d}>{String(i * 10)}</F> })}<Knob n={n} x={x} y={137} r={27} look="chicken" fill="#323234" from={-148} to={148} /><F x={x} y={197} s={9.6} fill={I2} bold={false}>{l}</F></g>
  return (
    <Sheet w={640} h={230}>
      <rect width={640} height={230} fill="#b2a898" /><rect width={640} height={230} fill="url(#pm7-p-pale)" /><path d={range(56).map((i) => `M0 ${2 + i * 4}H640`).join('')} stroke="#908677" strokeOpacity={0.25} strokeWidth={0.8} /><rect y={220} width={640} height={10} fill="#928879" /><path d={`M0 220H640${range(21).map((i) => `M${10 + i * 31} 220V230`).join('')}`} stroke="#41403e" strokeWidth={1.2} />
      {[[24, 15], [615, 15]].map(([x, y]) => <Screw key={x} x={x} y={y} r={7.5} fill="#c6bfad" />)}{[[16, 209], [231, 209], [408, 209], [623, 209], [396, 36]].map(([x, y]) => <Screw key={x} x={x} y={y} r={4.6} fill="#c6bfad" />)}
      <Yamaha x={27} y={41} w={68} fill={I2} /><path d="M107 36H187M107 61H187" stroke="#ba453a" strokeWidth={1.2} /><F x={108} y={43} s={7.2} a="start" fill="#ba453a">LEVELING AMPLIFIER</F><F x={108} y={53} s={7.2} a="start" fill="#ba453a">MODEL OPT-2A</F>
      {dial('GAIN', 65, 'GAIN')}{dial('PEAK REDUCTION', 170, 'PEAK REDUCTION')}{dial('RATIO', 469, 'RATIO')}
      <path d="M236 46H403V143H236Z" fill="#8a8a8c" stroke="#58585a" strokeWidth={1.4} /><path d="M236 46L248 58M403 46L391 58M236 143L248 131M403 143L391 131" stroke="#58585a" strokeWidth={1} /><rect x={247} y={57} width={145} height={75} fill="#2a2a2c" /><Vu x={251} y={61} w={137} h={67} side={side} gr={m('GAIN REDUCTION')} down={m('OUTPUT+4') ? -6 : -12} face="#e3c77e" /><g pointerEvents="none"><F x={320} y={66} s={5.4} fill="#5c4432">VU LEVEL INDICATOR</F><rect x={305} y={101} width={30} height={12} fill="#efddac" /><Yamaha x={296} y={108} w={47} fill="#5c4432" /></g>
      <Up x={320} y={172}><circle r={3} fill="#18181a" /></Up><F x={559} y={34} s={8.8} fill={I2} bold={false}>GAIN REDUCTION</F><F x={523} y={45} s={8.8} fill={I2} bold={false}>OUTPUT+10</F><F x={592} y={45} s={8.8} fill={I2} bold={false}>OUTPUT+4</F><Knob n="METER SELECT" x={558} y={85} r={27} look="chicken" fill="#323234" from={-34} to={34} />
    </Sheet>
  )
}

// ---- Comp276 (p.29)

const C2 = '#ced3dd'
export function Comp276() {
  const { is, u, side } = usePlug()
  const m = (v: string) => is('METER', v)
  const dual = u.version === 'DUAL'
  const dial = (n: string, x: number, y: number, r: number, l: string) => <g key={n}><F x={x} y={y - r - (n === 'RATIO' ? 19 : 9)} s={9.2} fill={C2}>{l}</F>{n === 'RATIO' ? <Values x={x} y={y} r={r + 8} s={7.4} ink={C2} list={['2', '4', '8', '12', '20']} /> : <Marks x={x} y={y} n={11} r={r + 2} len={3} ink={C2} w={0.8} />}<Knob n={n} x={x} y={y} r={r} rim="#202022" fill="#b2ada7" ink="#1e1e20" /></g>
  const tog = (n: string, x: number, a: string, b: string) => <g key={n}><F x={x} y={104} s={8.8} fill={C2}>{a}</F><F x={x} y={114} s={8.8} fill={C2}>{b}</F><Lamp x={x} y={126} r={4.4} on={is(n)} color="#ee3a2e" off="#6a2c28" rim="#313842" /><Bat n={n} x={x} y={151} list={['ON', 'OFF']} h={12} /></g>
  return (
    <Sheet w={640} h={200}>
      <rect width={640} height={200} rx={4} fill="#242426" /><rect x={8} y={9} width={390} height={183} rx={3} fill="#445a6d" /><rect x={405} y={9} width={226} height={183} rx={3} fill="#445a6d" /><path d={range(45).map((i) => `M9 ${11 + i * 4}H397M406 ${11 + i * 4}H630`).join('')} stroke="#3d5264" strokeWidth={1} /><rect x={8} y={9} width={390} height={183} rx={3} fill="none" stroke="#8593a7" strokeOpacity={0.5} strokeWidth={1.2} /><rect x={405} y={9} width={226} height={183} rx={3} fill="none" stroke="#8593a7" strokeOpacity={0.5} strokeWidth={1.2} />
      {[[20, 19], [622, 19], [20, 181], [622, 181]].map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} r={5.4} fill="#6a6d78" />)}<Yamaha x={27} y={77} w={70} fill={C2} /><F x={64} y={105} s={9.4} fill={C2}>COMPRESSOR</F><F x={64} y={118} s={9.4} fill={C2}>276</F>
      {dial('INPUT', 143, 61, 23, 'INPUT')}{dial('RATIO', 241, 61, 17, 'RATIO')}{dial('ATTACK', 333, 61, 17, 'ATTACK')}{dial('OUTPUT', 143, 147, 23, 'OUTPUT')}{dial('RELEASE', 333, 147, 17, 'RELEASE')}{tog('MAKE UP', 213, 'AUTO', 'MAKEUP')}{tog('SIDE HPF', 269, 'SIDECHAIN', 'HPF')}
      {[0, 1].map((k) => <g key={k}><rect x={431} y={26 + k * 79} width={124} height={68} rx={2} fill="#171719" stroke="#3a3e45" strokeWidth={1.2} /><Vu x={440} y={34 + k * 79} w={106} h={43} side={dual ? side : k} gr={m('GR')} off={m('OFF') || (dual && k === 1)} down={m('-10') ? -10 : 0} /></g>)}
      {['GR', '-10', '-20', 'OFF'].map((v, i) => <Press key={v} n="METER" to={v}><rect x={573} y={26 + i * 39.2} width={31} height={31} rx={2} fill="#1c1c1e" /><rect x={576} y={29 + i * 39.2} width={25} height={25} rx={1} fill={m(v) ? '#ebce94' : '#676769'} stroke={m(v) ? '#faefd4' : '#7f7f81'} strokeWidth={0.8} /><F x={588.5} y={41.5 + i * 39.2} s={9} fill={m(v) ? '#5a402b' : '#252527'}>{v}</F></Press>)}
    </Sheet>
  )
}

// ---- Buss Comp 369 (p.291-292)

const B3 = '#d2d2d4'
const NARROW = "'Arial Narrow', 'Liberation Sans Narrow', 'Roboto Condensed', Arial, sans-serif"
export function Comp369() {
  const { u, side, is } = usePlug()
  const dual = u.version === 'DUAL'
  const T = (x: number, y: number, l: string, s = 12) => <F key={`${l}${x}`} x={x} y={y} s={s} fill={B3} bold={false} font={NARROW}>{l}</F>
  const box = (x: number, y: number, w: number, h: number) => <rect key={`${x}${y}`} x={x} y={y} width={w} height={h} fill="none" stroke="#b5b5b7" strokeWidth={1.5} />
  const dial = (n: string, x: number, y: number, l: string, list: Angles, from = -138, to = 138) => <g key={n}>{T(x + (l.includes('dBm') ? 1 : 0), y - 61, l)}<Marks x={x} y={y} n={from === -138 ? 21 : list.length} r={26} len={4} from={from} to={to} ink={B3} ring={from !== -138} /><Values x={x} y={y} r={39} s={9.8} ink={B3} font={NARROW} list={list} /><Knob n={n} x={x} y={y} r={22} rim="#c0c0c2" fill="#4993b4" from={from} to={to} /></g>
  const sw = (n: string, x: number, y: number, l: string, list: string[], under: string, over = '') => <g key={n}>{T(x, y - 51, l)}{over && T(x, y - 34, over)}<Up x={x} y={y}><ellipse rx={11} ry={19} fill="#2e2e30" /></Up><Rocker n={n} x={x} y={y} w={11} h={32} list={list} light="#ece5d3" dark="#91897c" body="#202022" />{T(x, y + 34, under)}</g>
  return (
    <Sheet w={640} h={370}>
      <rect width={640} height={370} fill="#1c1c1e" /><rect x={1} y={1} width={638} height={368} fill="#4f5b67" /><rect x={1} y={1} width={638} height={368} fill="url(#pm7-p-worn)" /><rect x={1} y={3} width={638} height={8} fill="#757577" /><rect x={1} y={359} width={638} height={8} fill="#757577" /><Yamaha x={13} y={22} w={82} fill={B3} /><Mark name="COMP369" fill={B3} />
      {box(5, 48, 104, 148)}{!dual && box(115, 48, 53, 148)}{dual ? box(155, 48, 479, 148) : box(173, 48, 461, 148)}{box(5, 202, 313, 150)}{box(323, 202, 311, 150)}
      {dial('INPUT ADJUST', 58, 129, 'input adjust', [['-15', -138], ['-10', -92], ['-5', -44], ['0', 0], ['5', 40], ['10', 88], ['15', 138]])}{!dual && sw('LINK', 142, 122, 'link', ['OFF', 'ON'], 'in')}{sw('COMP IN', dual ? 195 : 209, 122, 'compress', ['OFF', 'ON'], 'in')}
      {dial('COMP THRESHOLD', 292, 129, 'threshold dBm', [['-20', -114], ['16', -88], ['12', -56], ['8', -28], ['4', -2], ['0', 24], ['4', 54], ['8', 88], ['12', 118], ['+15', 152]])}{dial('COMP RECOVERY', 389, 129, 'recovery ms', [['100', -75], ['400', -51], ['800', -20], ['1500', 20], ['a1', 50], ['a2', 75]], -75, 75)}
      {dial('COMP GAIN', 478, 129, 'gain', [['0', -76], ['4', -46], ['8', -15], ['12', 15], ['16', 46], ['20', 76]], -76, 76)}{dial('COMP RATIO', 575, 129, 'ratio', [['1·5:1', -70], ['2:1', -40], ['3:1', 0], ['4:1', 34], ['6:1', 66]], -66, 66)}
      {dual ? <>{sw('VU', 45, 283, 'vu', ['IN', 'OUT'], 'out', 'in')}{T(130, 224, 'vu meter')}{T(245, 224, 'gain reduction')}</> : <>{sw('METER', 45, 283, 'meter', ['GR', 'IN', 'OUT'], 'out', 'gr')}{T(22, 283, 'in')}{T(130, 224, 'gain reduction 1')}{T(244, 224, 'gain reduction 2')}</>}
      {[0, 1].map((k) => { const x = 81 + k * 119; const gr = dual ? k === 1 : is('METER', 'GR'); return <g key={k}><rect x={x - 5} y={238} width={110} height={102} fill="#171719" stroke="#828284" strokeWidth={1.2} />{gr ? <Vu x={x} y={243} w={100} h={56} side={dual ? side : k} gr dark /> : <Vu x={x} y={243} w={100} h={56} side={dual ? side : k} input={is(dual ? 'VU' : 'METER', 'IN')} />}<rect x={x - 3} y={301} width={106} height={36} fill="#1f1f21" /><Up x={x + 50} y={320}><circle r={6} fill="#2b2b2d" stroke="#424244" /><path d="M-3 0H3" stroke="#424244" strokeWidth={1.2} /></Up></g> })}
      {sw('LIMIT IN', 356, 283, 'limit', ['OFF', 'ON'], 'in')}{sw('LIMIT ATTACK', 404, 283, 'attack', ['FAST', 'SLOW'], 'slow', 'fast')}{dial('LIMIT THRESHOLD', 478, 283, 'threshold dBm', [['+4', -160], ['5', -134], ['6', -104], ['7', -72], ['8', -44], ['9', -14], ['10', 11], ['11', 42], ['12', 72], ['13', 102], ['14', 132], ['+15', 164]])}{dial('LIMIT RECOVERY', 575, 283, 'recovery ms', [['50', -73], ['100', -46], ['200', -18], ['800', 18], ['a1', 48], ['a2', 73]], -73, 73)}
    </Sheet>
  )
}

// ---- MBC4 (p.293-294)

const BANDS = [['LOW', '#8ca23c', '#a4c133', '#626b30'], ['LOW MID', '#478c76', '#4ab489', '#24503d'], ['HIGH MID', '#5581a2', '#609cd4', '#343964'], ['HIGH', '#9a56a5', '#9c56a5', '#403b67']] as const
const BAR4 = ['#969960', '#5a9683', '#6b84a0', '#8184b9']
const GLASS = '#c0c0c2'
const INK4 = '#2d2d2f'
const db = (x: number) => (x > 1e-6 ? 20 * Math.log10(x) : -120)
/** The level meter of a band: 0 to −80 dB on its uneven scale. */
const SCALE4: [number, number][] = [[0, 264], [6, 284], [12, 304], [18, 324], [30, 344], [60, 374], [80, 394]]
const down4 = (v: number) => { const k = Math.min(80, Math.max(0, -v)); const i = Math.max(1, SCALE4.findIndex(([s]) => s >= k)); const [[a, p], [b, q]] = [SCALE4[i - 1], SCALE4[i]]; return p + ((k - a) / (b - a)) * (q - p) }
export function Mbc4() {
  const { t, num, is, txt, at, side, u, val } = usePlug()
  const x = useBands()
  const io = [useIo(false, u.version === 'DUAL' ? side : 0), useIo(false, 1), useIo(true, u.version === 'DUAL' ? side : 0), useIo(true, 1)]
  const a = axes(25, 555, 20, 20000, 86, 4.65, 22, 163)
  const cuts = ['XOVER LOW', 'XOVER MID', 'XOVER HIGH'].map((n) => num(n))
  // each band fades into the next one at 24 dB/oct
  const share = (hz: number) => { const w = cuts.map((c) => 1 / (1 + (hz / c) ** 8)); return [w[0], (1 - w[0]) * w[1], (1 - w[1]) * w[2], 1 - w[2]] }
  const blend = (v: number[]) => (hz: number) => { const w = share(hz); return w.reduce((s, k, i) => s + k * v[i], 0) / Math.max(0.01, w[0] + w[1] + w[2] + w[3]) }
  const on = BANDS.map(([b]) => is(`${b} IN`))
  const gain = BANDS.map(([b], i) => (on[i] ? num(`${b} GAIN`) : 0))
  const most = BANDS.map(([b], i) => gain[i] - (on[i] ? (1 - 1 / num(`${b} RATIO`)) * 14 : 0))
  const now = gain.map((g, i) => g + (x[i] ?? 0))
  const edge = [25, ...cuts.map((c) => a.x(c)), 555]
  const line = trace(a, blend(gain))
  const linked = t.s.ui.touch.startsWith(knobName(at, side, 'LINK ')) ? t.s.ui.touch.split(' ').at(-1) : ''
  const short = (n: string) => txt(n).replace(/^\+| /g, '').replace(/^(\d\d+)\.0ms$/, '$1ms')
  return (
    <Sheet w={640} h={480}>
      <rect width={640} height={480} fill="#18181a" /><rect x={4} y={5} width={555} height={177} fill="#101012" />
      {BANDS.map(([b, , ink, deep], i) => <g key={b}><rect x={edge[i]} y={22} width={Math.max(0, edge[i + 1] - edge[i])} height={142} fill={deep} fillOpacity={0.22} /><rect x={edge[i]} y={86} width={Math.max(0, edge[i + 1] - edge[i])} height={78} fill={deep} fillOpacity={0.62} /><path d={`M${edge[i]} ${20.5}H${edge[i + 1]}`} stroke={ink} strokeOpacity={0.8} strokeWidth={1.6} /></g>)}
      <Decades a={a} ink="#4d4d4f" /><path d={[12, 6, 0, -6, -12].map((v) => `M25 ${a.y(v)}H555`).join('')} stroke="#5b5b5d" strokeWidth={0.7} />
      <path d={`${line}L${trace(a, blend(now)).slice(1).split('L').reverse().join('L')}Z`} fill="#9c2b36" fillOpacity={0.7} /><path d={trace(a, blend(most))} fill="none" stroke="#d99129" strokeWidth={1} /><path d={line} fill="none" stroke="#e25a5d" strokeWidth={2} />
      {['20', '50', '100', '200', '500', '1k', '2k', '5k', '10k', '20k'].map((l) => { const p = a.x(parseFloat(l) * (l.endsWith('k') ? 1000 : 1)); return <g key={l}><path d={`M${p} 6V16`} stroke="#8f8f91" strokeWidth={0.8} /><F x={l === '20k' ? p - 11 : p + 3} y={12.5} s={8.8} a={l === '20k' ? undefined : 'start'} bold={false} font={LCD}>{l}</F></g> })}{[12, 6, 0, -6, -12, -18].map((v) => <F key={v} x={21} y={86 - v * 4.65 + (v === 12 ? 1 : 0)} s={8.8} a="end" bold={false} font={LCD}>{String(v)}</F>)}
      {cuts.map((c, i) => { const p = a.x(c); const ink = ['#cbdc44', '#66abbb', '#656bb3'][i]; const cx = [120, 262, 405][i]; return <g key={i}><Turn n={['XOVER LOW', 'XOVER MID', 'XOVER HIGH'][i]} x={p - 6} y={22} w={12} h={156}><path d={`M${p} 21V177`} stroke={ink} strokeWidth={1.3} /><rect x={p - 2.5} y={171} width={5} height={5} fill={ink} /></Turn><Turn n={['XOVER LOW', 'XOVER MID', 'XOVER HIGH'][i]} x={cx} y={183} w={102} h={22}><rect x={cx} y={183} width={102} height={21} rx={2} fill={['#949f79', '#6c8593', '#8182b2'][i]} stroke="#e0e0e2" strokeWidth={0.8} /><F x={cx + 8} y={194} s={9.4} a="start" fill="#f4fafa">{['LOW', 'MID', 'HIGH'][i]}</F><F x={cx + 97} y={194} s={10.6} a="end" font={LCD} fill="#fff">{short(['XOVER LOW', 'XOVER MID', 'XOVER HIGH'][i])}</F></Turn></g> })}<F x={63} y={191} s={9.4} fill="#c2c2c4">CROSSOVER</F>
      <rect x={3} y={206} width={61} height={256} rx={2} fill="#838385" /><rect x={3} y={462} width={61} height={15} fill="#a9a9ab" /><F x={33} y={469.5} s={9.4} fill={INK4}>LINK</F>
      {['GAIN', 'THRESH', 'RATIO', 'ATTACK', 'RELEASE'].map((p, r) => <g key={p}><rect x={7} y={211 + r * 49} width={52} height={46} fill={linked === p ? '#f4f8f8' : GLASS} stroke="#5d5d5f" strokeWidth={1} /><Turn n={`LINK ${p}`} x={33} y={234 + r * 49} r={18}><circle r={18} fill="#333335" /><circle r={14.5} fill="#676769" /><path d={range(8).map((i) => { const k = (i * Math.PI) / 4; return `M${Math.sin(k) * 13} ${-Math.cos(k) * 13}L${Math.sin(k) * 15.5} ${-Math.cos(k) * 15.5}` }).join('')} stroke="#c3c3c5" strokeWidth={2} /><circle r={9} fill="#c1c1c3" stroke="#2f2f31" strokeWidth={2} /></Turn></g>)}
      {BANDS.map(([b, ink, bright], i) => { const X = 67 + i * 123.8; const lvl = down4(db(x[i + 4] ?? 0)); return (
        <g key={b}>
          <rect x={X} y={206} width={120.5} height={256} rx={2} fill="#8f8f91" /><rect x={X} y={462} width={121} height={15} fill={BAR4[i]} /><F x={X + 60} y={469.5} s={9.8} fill="#fff">{b}</F>
          {['GAIN', 'THRESH', 'RATIO', 'ATTACK', 'RELEASE'].map((p, r) => { const n = `${b} ${p}`; return <Turn key={p} n={n} x={X + 5} y={211 + r * 49} w={68} h={46}><rect x={X + 5} y={211 + r * 49} width={68} height={46} rx={2} fill={linked === p ? BAR4[i] : GLASS} stroke="#5d5d5f" strokeWidth={1} /><F x={X + 13} y={224 + r * 49} s={9.8} a="start" fill={INK4}>{p}</F><F x={X + 69} y={245 + r * 49} s={11.4} a="end" fill={INK4} font={LCD}>{short(n)}</F></Turn> })}
          <Tag n={`${b} CUE`} x={X + 79} y={211} w={36} h={36} on={is(`${b} CUE`)} ink="#eabc29" plain="#818183" label="CUE" s={9.8} />
          <Turn n={`${b} THRESH`} x={X + 78} y={253} w={38} h={150}><rect x={X + 78} y={253} width={38} height={150} rx={2} fill="#252527" />{range(34).map((k) => <rect key={k} x={X + 89} y={262 + k * 4} width={6} height={2.6} fill={262 + k * 4 >= lvl && lvl < 394 ? bright : '#4b4b4d'} />)}{SCALE4.map(([v, y]) => <F key={v} x={X + 106} y={y} s={7.8} fill="#dedee0">{String(v)}</F>)}<path d={`M${X + 82} ${down4(num(`${b} THRESH`)) - 3}l7 3-7 3Z`} fill="#ed4037" /></Turn>
          <Press n={`${b} IN`}><rect x={X + 76} y={416} width={36} height={36} rx={3} fill={on[i] ? ink : '#68686a'} stroke="#e5e5e7" strokeWidth={1.4} />{on[i] && <rect x={X + 78} y={418} width={32} height={32} rx={3} fill="url(#pm7-p-lit)" fillOpacity={0.5} />}<F x={X + 94} y={434} s={10.4} fill="#fff">IN</F></Press>
        </g>) })}
      <rect x={564} y={5} width={74} height={194} fill="#1c1c1e" stroke="#5d5d5f" strokeWidth={1} /><Yamaha x={570} y={12} w={57} /><F x={601} y={38} s={11.5} bold={false} wide={1.2}>MBC4</F>{([['OVER', 53], ['6', 74], ['12', 98], ['18', 122], ['30', 146], ['60', 182]] as const).map(([l, y]) => <F key={l} x={600} y={y} s={8}>{l}</F>)}{io.map((v, k) => <Bar key={k} x={[571, 580, 614, 623][k]} y={180} n={34} w={5} h={2.6} dy={-4} lit={u.version === 'DUAL' && k % 2 ? 0 : v >= 0 ? 34 : Math.max(0, Math.round((v > -30 ? 9 + ((v + 30) / 30) * 24 : ((v + 60) / 30) * 9)))} color={(i) => (i < 15 ? '#6baf48' : i < 32 ? '#dda828' : '#ee3b2d')} off="#38383a" />)}<F x={578} y={191} s={8}>IN</F><F x={621} y={191} s={8}>OUT</F>
      <rect x={564} y={205} width={74} height={272} fill="#acacae" />{([['MASTER', 257, 218], ['KNEE', 336, 308]] as const).map(([n, y, l]) => <g key={n}><F x={600} y={l} s={9.8} fill={INK4}>{n}</F><Marks x={600} y={y} n={n === 'KNEE' ? 6 : 11} r={21} len={3} ink={INK4} /><Knob n={n} x={600} y={y} r={18} rim="#2f2f31" fill="#dfdfe1" ink="#252527" /></g>)}<F x={600} y={228} s={7.6} fill={INK4}>0</F><F x={577} y={277} s={7.6} fill={INK4}>-18</F><F x={624} y={269} s={7.6} fill={INK4}>12</F><Read n="MASTER" x={568} y={283} w={65} h={13} a="end" /><F x={582} y={364} s={7.8} fill={INK4}>HARD</F><F x={617} y={364} s={7.8} fill={INK4}>SOFT</F><Read n="KNEE" x={568} y={371} w={65} h={13} />
      <F x={600} y={399} s={9.6} fill={INK4}>FLAVOUR</F>{['VCA', 'OPTO'].map((v, i) => { const y = val('FLAVOUR') === v; return <Press key={v} n="FLAVOUR" to={v}><rect x={567 + i * 34} y={408} width={33} height={29} rx={3} fill={y ? '#ae3f4d' : '#818183'} stroke="#dedee0" strokeWidth={1.2} /><F x={583.5 + i * 34} y={423} s={9.4} fill={y ? '#fff' : '#252527'}>{v}</F></Press> })}<Press n="HARMO"><rect x={567} y={450} width={66} height={20} rx={3} fill={is('HARMO') ? '#ba424a' : '#818183'} stroke="#dedee0" strokeWidth={1.2} /><F x={600} y={460} s={9.6} fill={is('HARMO') ? '#fff' : '#252527'}>HARMO</F></Press>
    </Sheet>
  )
}

// ---- OpenDeck (p.295)

const DECKS: Record<string, string> = { Swss70: "Swiss 70's", Swss78: "Swiss 78's", Swss85: "Swiss 85's", Amer70: "America 70's" }
export function OpenDeck() {
  const { is, val, num } = usePlug()
  const rec = is('MONITOR', 'RECORD')
  // RECORD: what goes into the recording deck
  const up = rec ? num('REC LVL') : 0
  const io = [useIo(!rec, 0), useIo(!rec, 1)].map((v) => v + up)
  const zero = num('0VU')
  const adjust = is('VU ADJUST')
  const dial = (n: string, x: number, y: number, r: number, look: 'cap' | 'gear', top = '') => <g key={n}><Marks x={x} y={y} n={11} r={r + 3} len={3} ink="#dcdcde" />{top ? null : <Values x={x} y={y} r={r + (r > 16 ? 10 : 8)} s={7.6} ink="#dcdcde" list={['0', '2', '4', '6', '8', '10']} />}<Knob n={n} x={x} y={y} r={r} look={look} rim="#bebec0" fill="#28282a" /></g>
  const T = (x: number, y: number, l: string, s = 9) => <F key={`${l}${x}`} x={x} y={y} s={s} fill="#e5e5e7">{l}</F>
  const field = (n: string, x: number, y: number, w: number) => <g key={`${n} value`}><Read n={n} x={x} y={y} w={w} h={14} a="end" font={LCD} s={11} text={num(n).toFixed(n === 'REC BIAS' ? 2 : 1)} />{n !== 'REC BIAS' && <F x={x + w + 9} y={y + 8} s={8}>dB</F>}</g>
  const pick = (n: string, x: number, w: number) => <Drop key={n} n={n} x={x} y={27} w={w}><rect x={x} y={6} width={w} height={21} fill="#1d1d1f" stroke="#676769" strokeWidth={1} /><F x={x + w / 2 - 2} y={16.5} s={11.5}>{DECKS[String(val(n))] ?? String(val(n))}</F><path d={`M${x + w - 12} 10h7l-3.5 4Z`} fill="#dcdcde" /></Drop>
  const reel = (x: number, k: number) => <g key={x}><ellipse cx={x} cy={302} rx={137} ry={19} fill="#1b1b1d" /><ellipse cx={x} cy={297} rx={137} ry={19} fill="#8e8e90" /><ellipse cx={x} cy={295} rx={136} ry={18.5} fill="url(#pm7-p-reel)" /><ellipse cx={x} cy={294} rx={92} ry={11.5} fill="#2b211e" /><ellipse cx={x} cy={287} rx={92} ry={11.5} fill="#3a2c29" /><ellipse cx={x} cy={283} rx={136} ry={17} fill="url(#pm7-p-reel)" fillOpacity={0.55} /><path d={`M${x - 116} ${285 + k}q116 22 232 0`} fill="none" stroke="#dedee0" strokeOpacity={0.4} strokeWidth={1} /><ellipse cx={x} cy={277} rx={34} ry={6} fill="#242426" /><rect x={x - 34} y={267} width={68} height={10} fill="#2c2c2e" /><ellipse cx={x} cy={267} rx={34} ry={6} fill="#58585a" /><path d={`M${x - 7} ${266}V257h14v9Z`} fill="#3d3d3f" /><path d={`M${x - 3} ${256}V245h6v11Z`} fill="#737375" /></g>
  return (
    <Sheet w={640} h={400}>
      <rect width={640} height={400} fill="url(#pm7-p-room)" /><rect x={35} y={0} width={570} height={245} fill="#3f3f41" /><rect x={35} y={0} width={570} height={35} fill="#353537" /><path d="M35 35H605" stroke="#171719" strokeWidth={1.6} /><Yamaha x={48} y={9} w={71} />{pick('REC DEC', 139, 100)}{pick('REPR DEC', 400, 101)}{T(280, 16.5, 'RECORD')}{T(355, 16.5, 'REPRO')}
      <Press n="MONITOR"><rect x={305} y={9} width={31} height={15} rx={7} fill="#171719" stroke="#737375" strokeWidth={1} /><Up x={rec ? 312.5 : 328.5} y={16.5}><circle r={6.5} fill="url(#pm7-p-steel)" /></Up></Press>
      <rect x={35} y={36} width={16} height={198} fill="url(#pm7-p-wood)" /><rect x={397} y={36} width={12} height={198} fill="url(#pm7-p-wood)" />{[[51, 180], [231, 166]].map(([x, w]) => <g key={x}><rect x={x} y={36} width={w} height={198} fill="#666668" /><rect x={x} y={36} width={w} height={198} fill="url(#pm7-p-worn)" /><rect x={x} y={36} width={w} height={198} fill="none" stroke="#262628" strokeWidth={1.4} />{[[x + 7, 43], [x + w - 7, 43], [x + 7, 226], [x + w - 7, 226]].map(([p, q]) => <Screw key={`${p}${q}`} x={p} y={q} r={4.5} fill="#5b5b5d" />)}</g>)}
      <rect x={409} y={35} width={196} height={199} fill="#d0c4aa" /><rect x={417} y={43} width={180} height={183} rx={5} fill="#1a1a1c" stroke="#464648" strokeWidth={1.6} />
      <path d={range(5).map((i) => `M76 ${64 + i * 3.8}H124`).join('')} stroke="#242426" strokeWidth={2} />{T(100, 90, 'RECORD')}{dial('REC LVL', 100, 130, 20, 'cap')}{field('REC LVL', 75, 164, 50)}{T(172, 54, '- ADJUST -')}{T(172, 63.5, 'HIGH')}{dial('REC HI', 173, 93, 15, 'cap')}{field('REC HI', 151, 121, 43)}{T(172, 147, 'BIAS')}{T(172, 156, 'NORMAL', 6.4)}{dial('REC BIAS', 173, 176, 15, 'cap', ' ')}{T(156, 197, 'LESS', 6.4)}{T(188, 197, 'OVER', 6.4)}{field('REC BIAS', 151, 203, 43)}
      {T(100, 192, 'AUTO MAKEUP')}{T(72, 206, 'OFF')}{T(126, 206, 'ON')}<Press n="MAKE UP"><rect x={85} y={198} width={31} height={15} rx={7} fill="#171719" stroke="#7f7f81" strokeWidth={1} /><Up x={is('MAKE UP', 'On') ? 108.5 : 92.5} y={205.5}><circle r={6.5} fill="url(#pm7-p-steel)" /></Up></Press>
      {(adjust ? [0] : [0, 1]).map((k) => <g key={k}>{(['30', '24', '18', '12', '6'] as const).map((l, i) => T(271 + i * 21, 58 + k * 88, l, 7.4))}{T(377, 58 + k * 88, 'PEAK', 6.4)}{range(15).map((i) => { const v = i === 14 ? 0 : -30 + i * 2; const hot = io[k] >= v; return <Up key={i} x={266 + i * 8} y={67 + k * 88}><circle r={3.3} fill={hot ? (i < 7 ? '#8ab93f' : i < 14 ? '#e49828' : '#ee3b2d') : '#343436'} stroke="#1a1a1c" strokeWidth={0.8} /></Up> })}<Vu x={265} y={77 + k * 88} w={112} h={49} side={k} input={rec} down={-20 - zero + up} /></g>)}
      {adjust && <>{T(321, 150, 'VU ADJUST')}<Marks x={321} y={184} n={11} r={23} len={3} ink="#dcdcde" /><Knob n="0VU" x={321} y={184} r={20} fill="#28282a" rim="#bebec0" /><Read n="0VU" x={296} y={210} w={50} h={14} font={LCD} s={11} text={`${zero.toFixed(1)}`} /></>}
      {T(467, 55, '- ADJUST -')}{T(467, 64, 'HIGH')}{dial('REPR HI', 468, 93, 15, 'gear')}{field('REPR HI', 445, 119, 45)}{T(467, 147, 'LOW')}{dial('REPR LO', 468, 176, 15, 'gear')}{field('REPR LO', 445, 202, 45)}{T(541, 94, 'REPRODUCE')}{dial('REPR LVL', 541, 130, 20, 'gear')}{field('REPR LVL', 515, 158, 50)}<Up x={541} y={77}><circle r={4} fill="#2c2c2e" stroke="#4b4b4d" /></Up>
      <path d="M35 245H605L625 262H15Z" fill="#242426" /><path d="M0 330Q320 262 640 330V362H0Z" fill="#202022" /><rect x={0} y={310} width={640} height={90} fill="#252527" />{reel(139, 0)}{reel(501, 3)}<path d="M10 318Q120 352 236 332L420 332Q540 350 632 316" fill="none" stroke="#4b332b" strokeWidth={7} /><rect x={233} y={308} width={164} height={40} rx={3} fill="#3f3f41" stroke="#171719" strokeWidth={1.2} />{[247, 304, 352].map((x) => <g key={x}><rect x={x} y={314} width={29} height={27} fill="url(#pm7-p-dull)" /><rect x={x + 3} y={323} width={23} height={9} fill="#b8a880" /></g>)}{[[139, 334], [501, 334], [446, 330]].map(([x, y]) => <g key={x}><rect x={x - 21} y={y - 12} width={42} height={22} fill="url(#pm7-p-dull)" /><ellipse cx={x} cy={y - 12} rx={21} ry={5} fill="#c2c2c4" /></g>)}
      <rect x={0} y={361} width={640} height={39} fill="#323234" /><path d="M0 361H640" stroke="#171719" strokeWidth={1.4} />{T(67, 380.5, 'VU ADJUST')}<LampKey n="VU ADJUST" x={108} y={380} r={5} color="#ee392d" off="#892a34" />{T(357, 380.5, 'SPEED')}{T(501, 380.5, 'TAPE KIND')}
      {([['TP SPEED', '15ips', '15', 379], ['TP SPEED', '30ips', '30', 413], ['TP KIND', 'Old', 'OLD', 536], ['TP KIND', 'New', 'NEW', 571]] as const).map(([n, v, l, x]) => <Press key={x} n={n} to={v}><rect x={x} y={371} width={32} height={20} rx={3} fill={is(n, v) ? '#edd18b' : '#747476'} stroke="#171719" strokeWidth={1.4} /><F x={x + 16} y={381} s={8.8} fill={is(n, v) ? '#5a432b' : '#2e2e30'}>{l}</F></Press>)}
    </Sheet>
  )
}
export const DynDefs = () => (
  <>
    <linearGradient id="pm7-p-room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e4e6" /><stop offset=".6" stopColor="#99999b" /><stop offset=".85" stopColor="#4c4c4e" /><stop offset="1" stopColor="#2e2e30" /></linearGradient>
    <linearGradient id="pm7-p-reel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4b4b4d" /><stop offset=".22" stopColor="#8e8e90" /><stop offset=".45" stopColor="#4c4c4e" /><stop offset=".72" stopColor="#b2b2b4" /><stop offset="1" stopColor="#464648" /></linearGradient>
  </>
)
