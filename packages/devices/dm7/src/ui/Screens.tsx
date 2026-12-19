// The DM7's three touch screens as static pictures of the top photo (RM p34-36): OVERVIEW of CH 1-12
// on the left 12.1" screen, SELECTED CHANNEL VIEW (EQ) on the centre one, USER DEFINED KEYS on the 7"
// utility screen. Local coordinates: canvas pixels from each screen's top-left corner.

import type { Dm7State } from '../model/state'
import { MenuBar, ScreenWindow, type Edit } from './screen/Pages'
import { openScreen, screenOf, toggleMenu, type ScreenId } from './screen/specs'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
/** Channel colours as set on the photo's console (name tiles, knob rings). */
const LEFT_COLOR = (i: number) => (i < 4 ? '#1d8cff' : i < 8 ? '#f2d100' : '#ff4fa8')
const CENTRE_COLOR = (i: number) => (i < 4 ? '#e23ee0' : i < 7 ? '#24d6e8' : '#26d07c')

/** Toolbar (RM p.52): scene area → SCENE, meters → METER, Patch, Rack, menu button. */
function TopBar({ w, meters, x0, onTool, bare = false }: { bare?: boolean; w: number; meters: string[]; x0: number; onTool?: (id: ScreenId | 'menu') => void }) {
  const hit = (id: ScreenId | 'menu', x: number, width: number) =>
    onTool && <rect data-screen-btn={`tool-${id}`} x={x} y={0} width={width} height={19} className="dm7-s-hitbox" role="button" onClick={() => onTool(id)} />
  if (bare) return <g>{hit('scene', 0, x0 - 4)}{hit('meter', x0, meters.length * 26.2)}{hit('patch', w - 66, 20)}{hit('rack', w - 44, 20)}{hit('menu', w - 22, 20)}</g>
  return (
    <g>
      <rect width={w} height={19} className="dm7-s-bar" />
      <text x={5} y={8} className="dm7-s-t6 is-bold">7.00  DM7</text>
      <text x={x0 - 6} y={16} className="dm7-s-t7 is-bold" textAnchor="end">19:07:03</text>
      {meters.map((m, i) => (
        <g key={m} transform={`translate(${x0 + i * 26.2} 1)`}>
          {range(8).map((k) => <rect key={k} x={1 + k * 3} y={1} width={2} height={9} className={k % 3 === 2 ? 'dm7-s-mt is-y' : 'dm7-s-mt'} />)}
          <rect y={11} width={25} height={6} className={i === 0 ? 'dm7-s-tabsel' : 'dm7-s-tab'} />
          <text x={12.5} y={16} className="dm7-s-t4">{m}</text>
        </g>
      ))}
      {['Patch', 'Rack'].map((t, i) => (
        <g key={t} transform={`translate(${w - 66 + i * 22} 1)`}>
          <rect width={20} height={17} rx={1} className="dm7-s-btn" />
          <text x={10} y={15} className="dm7-s-t4">{t}</text>
        </g>
      ))}
      <rect x={w - 21} y={3} width={18} height={12} rx={1} className="dm7-s-btn" />
      {[6, 9, 12].map((y) => <rect key={y} x={w - 17} y={y} width={10} height={1.2} className="dm7-s-white" />)}
      {hit('scene', 0, x0 - 4)}
      {hit('meter', x0, meters.length * 26.2)}
      {hit('patch', w - 66, 20)}
      {hit('rack', w - 44, 20)}
      {hit('menu', w - 22, 20)}
    </g>
  )
}

/** Dynamics thumbnail: gate (orange, rising) or compressor (blue, knee). */
function DynThumb({ x, y, w, h, kind }: { x: number; y: number; w: number; h: number; kind: 'gate' | 'comp' }) {
  const d = kind === 'gate'
    ? `M${x + w * 0.35} ${y + h} L${x + w * 0.45} ${y + h * 0.55} L${x + w} ${y} V${y + h} Z`
    : `M${x} ${y + h} L${x + w * 0.6} ${y + h * 0.35} L${x + w} ${y + h * 0.2} V${y + h} Z`
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="dm7-s-graph" />
      <path d={d} className={kind === 'gate' ? 'dm7-s-gate' : 'dm7-s-comp'} />
    </g>
  )
}

export function OverviewScreen({ x, y }: { x: number; y: number }) {
  const meters = ['CH 1-12', 'CH13-24', 'CH25-36', 'CH37-48', 'CH49-60', 'CH61-72', 'CH73-84', 'CH85-96', 'CH97-108', 'CH109-120']
  return (
    <g transform={`translate(${x} ${y})`} className="dm7-screen">
      <rect width={549} height={244} className="dm7-s-bg" />
      <TopBar w={549} meters={meters} x0={122} />
      {range(12).map((i) => {
        const cx = 12 + i * 45
        const n = i + 1
        return (
          <g key={i} transform={`translate(${cx} 0)`}>
            <rect x={-2} y={19} width={44} height={223} className="dm7-s-col" />
            <rect y={20} width={40} height={8} className={i === 0 ? 'dm7-s-namesel' : 'dm7-s-name'} />
            <text x={20} y={27} className="dm7-s-t6 is-bold">ch {n}</text>
            <rect x={1} y={31} width={14} height={6} className="dm7-s-btn" />
            <text x={8} y={36} className="dm7-s-t3">D.Out</text>
            <rect x={1} y={39} width={14} height={6} className="dm7-s-btn" />
            <text x={8} y={44} className="dm7-s-t3">Delay</text>
            <circle cx={8} cy={51} r={3} className="dm7-s-btn" />
            <rect x={18} y={31} width={4} height={24} className="dm7-s-meter" />
            <rect x={18} y={43} width={4} height={12} className="dm7-s-meterlit" />
            {['OVR', '6', '12', '18', '30', '60'].map((t, k) => <text key={t} x={31} y={34 + k * 4.4} className="dm7-s-t3">{t}</text>)}
            <rect x={1} y={59} width={39} height={8} className="dm7-s-btn" />
            <text x={20} y={65.5} className="dm7-s-t4">Send</text>
            <rect x={1} y={69} width={39} height={15} rx={1} className={i === 0 ? 'dm7-s-gain is-sel' : 'dm7-s-gain'} />
            <text x={20} y={75.5} className="dm7-s-t4 is-bold">A.Gain</text>
            <text x={20} y={82.5} className="dm7-s-t6 is-bold">-6</text>
            <rect x={1} y={87} width={20} height={6} className="dm7-s-btn" />
            <text x={11} y={92} className="dm7-s-t3">+48V</text>
            <rect x={23} y={87} width={17} height={6} className="dm7-s-btn" />
            <text x={31.5} y={92} className="dm7-s-t3">Φ</text>
            <text x={2} y={101} className="dm7-s-t3 is-left">DYN1</text>
            <DynThumb x={22} y={97} w={17} h={18} kind="gate" />
            <text x={30} y={117} className="dm7-s-t3">Gate</text>
            <text x={2} y={122} className="dm7-s-t3 is-left">EQ</text>
            <path d="M1 132 Q8 124 14 125 H40" className="dm7-s-eq" />
            <text x={31} y={133} className="dm7-s-t3">PRECISE</text>
            <text x={2} y={138} className="dm7-s-t3 is-left">DYN2</text>
            <DynThumb x={1} y={136} w={34} h={16} kind="comp" />
            <rect x={36} y={136} width={3} height={7} className="dm7-s-orange" />
            <text x={18} y={151} className="dm7-s-t3">Legacy Comp</text>
            <rect x={1} y={155} width={39} height={7} className="dm7-s-empty" />
            <rect x={1} y={163} width={39} height={7} className="dm7-s-empty" />
            <rect x={6} y={173} width={29} height={13} className="dm7-s-pan" />
            <text x={20} y={179} className="dm7-s-t4 is-bold">Pan</text>
            <text x={20} y={185} className="dm7-s-t4 is-bold">C</text>
            <rect x={3} y={188} width={16} height={6} className="dm7-s-sta" />
            <text x={11} y={193} className="dm7-s-t3 is-dark">ST A</text>
            <rect x={21} y={188} width={16} height={6} className="dm7-s-btn" />
            <text x={29} y={193} className="dm7-s-t3">ST B</text>
            {range(2).map((r) => range(8).map((k) => <rect key={`${r}${k}`} x={2 + k * 4.7} y={197 + r * 5} width={4} height={4} className="dm7-s-empty" />))}
            <rect y={210} width={40} height={30} className={i === 0 ? 'dm7-s-tilesel' : 'dm7-s-tile'} style={i === 0 ? undefined : { stroke: LEFT_COLOR(i) }} />
            <rect y={237} width={40} height={3} fill={LEFT_COLOR(i)} />
            <text x={2} y={216} className="dm7-s-t3 is-left">CH {n}</text>
            <text x={18} y={231} className="dm7-s-t7 is-bold">ch {n}</text>
            <rect x={35} y={212} width={3} height={24} className="dm7-s-meterlit" />
          </g>
        )
      })}
    </g>
  )
}

export function CentreScreen({ x, y, state, units = [], edit, photo = false }: { x: number; photo?: boolean; y: number; state: Dm7State; units?: readonly number[]; edit?: Edit }) {
  const sel = state.ui.selected
  const name = state.channels[sel]?.name.replace(' ', '') ?? 'ch13'
  const meters = ['CH 1-12', 'CH13-24', 'CH25-36', 'CH37-48', 'CH49-60', 'CH61-72', 'CH73-84', 'CH85-96', 'CH97-108', 'CH109-120']
  // a spectrum of bars over the EQ graph (deterministic, like the photo's pink-noise hill)
  const bars = range(90).map((k) => 0.15 + 0.75 * Math.exp(-(((k - 32) / 22) ** 2)) * (0.7 + 0.3 * Math.abs(Math.sin(k * 1.7))))
  return (
    <g transform={`translate(${x} ${y})`} className="dm7-screen">
      {!photo && <rect width={540} height={244} className="dm7-s-bg" />}
      <TopBar bare={photo} w={540} meters={meters} x0={122} onTool={edit && ((id) => edit((d) => (id === 'menu' ? toggleMenu(d) : openScreen(d, id))))} />
      {!photo && (<>
      <rect y={19} width={44} height={22} className="dm7-s-ch" />
      <text x={22} y={27} className="dm7-s-t4 is-bold">CH{sel + 1}</text>
      <text x={22} y={38} className="dm7-s-t6 is-bold">{name}</text>
      <rect x={50} y={22} width={30} height={16} rx={1} className="dm7-s-btn" />
      <text x={65} y={33} className="dm7-s-t5 is-bold">OSC</text>
      {[['A.Gain', '-6', 106], ['D.Gain', '0.00', 160], ['Delay', '0.00 ms', 222], ['Pan', 'C', 370], ['Fader', '0.00', 438]].map(([t, v, cx]) => (
        <g key={t as string}>
          <rect x={(cx as number) - 22} y={22} width={44} height={16} rx={1} className={t === 'Pan' ? 'dm7-s-pan' : 'dm7-s-field'} />
          <text x={cx as number} y={29} className="dm7-s-t4">{t}</text>
          <text x={cx as number} y={36.5} className="dm7-s-t5 is-bold">{v}</text>
        </g>
      ))}
      <rect x={2} y={44} width={40} height={14} className="dm7-s-btn" />
      <text x={22} y={54} className="dm7-s-t4">Library</text>
      <rect x={14} y={62} width={8} height={108} className="dm7-s-meter" />
      <rect x={14} y={95} width={8} height={75} className="dm7-s-meterlit" />
      <text x={22} y={176} className="dm7-s-t3">Pre HPF</text>
      {/* EQ */}
      <rect x={48} y={44} width={316} height={132} className="dm7-s-eqbox" />
      {[['Bank A', 80, true], ['Bank B', 108], ['PRECISE', 154], ['Flat', 208], ['RTA', 233, true], ['EQ', 335, true]].map(([t, cx, on]) => (
        <g key={t as string}>
          <rect x={(cx as number) - 13} y={47} width={26} height={10} rx={1} className={on ? (t === 'EQ' ? 'dm7-s-on' : 'dm7-s-sta') : 'dm7-s-btn'} />
          <text x={cx as number} y={54.5} className={on ? 'dm7-s-t4 is-dark' : 'dm7-s-t4'}>{t}</text>
        </g>
      ))}
      <rect x={60} y={62} width={300} height={95} className="dm7-s-graph" />
      {bars.map((b, k) => <rect key={k} x={62 + k * 3.3} y={157 - b * 90} width={2.6} height={b * 90} className="dm7-s-rta" />)}
      {[0.2, 0.4, 0.6, 0.8].map((f) => <line key={f} x1={60} x2={360} y1={62 + f * 95} y2={62 + f * 95} className="dm7-s-grid" />)}
      <path d="M60 157 Q85 108 110 104 H360" className="dm7-s-eqcurve" />
      {[[100, '1', '#e84a2f'], [146, '2', '#f29a1d'], [278, '3', '#e8e22a'], [304, '4', '#38c64a']].map(([cx, t, c]) => (
        <g key={t as string}>
          <circle cx={cx as number} cy={104} r={4.5} fill={c as string} className="dm7-s-dot" />
          <text x={cx as number} y={106} className="dm7-s-t4 is-dark">{t}</text>
        </g>
      ))}
      <text x={210} y={83} className="dm7-s-title">{name}</text>
      {[['Slope', '-12 dB/oct', 88], ['Freq', '80.0', 132], ['HPF', '', 168], ['Slope', '-12 dB/oct', 220], ['Freq', '16.0k', 262], ['LPF', '', 300], ['EQ ATT', '0.0', 340]].map(([t, v, cx], k) => (
        <g key={k}>
          <rect x={(cx as number) - 17} y={161} width={34} height={13} rx={1} className={t === 'HPF' ? 'dm7-s-sta' : 'dm7-s-field'} />
          <text x={cx as number} y={v ? 166.5 : 170} className={t === 'HPF' ? 'dm7-s-t4 is-dark' : 'dm7-s-t4'}>{t}</text>
          {v && <text x={cx as number} y={172.5} className="dm7-s-t4 is-bold">{v}</text>}
        </g>
      ))}
      {/* dynamics */}
      {[['DYN 1', 41, 'gate', 'Gate'], ['DYN 2', 108, 'comp', 'Legacy Comp']].map(([t, y0, k, n]) => (
        <g key={t as string}>
          <rect x={366} y={y0 as number} width={130} height={66} className="dm7-s-col" />
          <DynThumb x={370} y={(y0 as number) + 4} w={90} h={58} kind={k as 'gate' | 'comp'} />
          <text x={440} y={(y0 as number) + 56} className="dm7-s-t4">{n}</text>
          <rect x={464} y={(y0 as number) + 4} width={30} height={10} className={k === 'gate' ? 'dm7-s-dyn1' : 'dm7-s-dyn2'} />
          <text x={479} y={(y0 as number) + 11.5} className="dm7-s-t4 is-bold">{t}</text>
          <rect x={472} y={(y0 as number) + 18} width={4} height={44} className="dm7-s-meter" />
          <rect x={482} y={(y0 as number) + 18} width={4} height={44} className="dm7-s-meter" />
          <rect x={482} y={(y0 as number) + 36} width={4} height={26} className="dm7-s-meterlit" />
        </g>
      ))}
      {['MX1', 'MX5', 'MX9', 'MX13', 'MX17', 'MX21', 'MX25', 'MX29', 'MX33', 'MX37', 'MX41', 'MX45', 'MT1', 'MT5', 'MT9'].map((t, k) => (
        <g key={t}>
          <rect x={500} y={42 + k * 7.8} width={18} height={6.5} className="dm7-s-empty" />
          <text x={509} y={47 + k * 7.8} className="dm7-s-t3">{t}</text>
        </g>
      ))}
      <text x={520} y={166} className="dm7-s-t4">Safe</text>
      {/* EQ bands */}
      <rect y={177} width={540} height={32} className="dm7-s-bands" />
      {range(4).map((b) => {
        const bx = 4 + b * 131
        const vals = [['Q', ['4.0', '1.4', '1.4', '4.0'][b]], ['Freq', ['125', '355', '3.55k', '6.30k'][b]], ['Gain', '0.0']]
        return (
          <g key={b}>
            {(b === 0 || b === 3) && <rect x={bx} y={180} width={22} height={10} className="dm7-s-sta" />}
            <text x={bx + 45} y={188} className="dm7-s-t6 is-bold">{b + 1}</text>
            <rect x={bx + 96} y={180} width={28} height={10} className="dm7-s-btn" />
            <text x={bx + 110} y={187.5} className="dm7-s-t4">Bypass</text>
            {vals.map(([t, v], k) => (
              <g key={t}>
                <rect x={bx + k * 43} y={193} width={40} height={14} className="dm7-s-field" />
                <text x={bx + 20 + k * 43} y={199} className="dm7-s-t4">{t}</text>
                <text x={bx + 20 + k * 43} y={206} className="dm7-s-t5 is-bold">{v}</text>
              </g>
            ))}
          </g>
        )
      })}
      {range(12).map((i) => {
        const tx = 1 + i * 45
        const on = sel === 12 + i
        return (
          <g key={i}>
            <rect x={tx} y={211} width={42} height={31} className={on ? 'dm7-s-tilech' : 'dm7-s-tile'} />
            <rect x={tx} y={239} width={42} height={3} fill={CENTRE_COLOR(i)} />
            <text x={tx + 2} y={217} className="dm7-s-t3 is-left">CH{13 + i}</text>
            <text x={tx + 19} y={232} className="dm7-s-t7 is-bold">ch{13 + i}</text>
            <rect x={tx + 37} y={213} width={3} height={24} className="dm7-s-meterlit" />
          </g>
        )
      })}
      </>)}
      {edit && screenOf(state) && <ScreenWindow s={state} units={units} edit={edit} />}
      {edit && state.ui.menu && <MenuBar edit={edit} />}
    </g>
  )
}

export function UtilityScreen({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="dm7-screen">
      <rect width={196} height={225} className="dm7-s-bg" />
      <rect width={196} height={19} className="dm7-s-bar" />
      <text x={12} y={16} className="dm7-s-t4">Assist</text>
      <text x={185} y={16} className="dm7-s-t4">Home</text>
      <rect x={0} y={19} width={196} height={20} className="dm7-s-black" />
      <text x={98} y={35} className="dm7-s-clock">19:07:03</text>
      <text x={78} y={50} className="dm7-s-t6 is-bold">USER DEFINED KEYS</text>
      {range(4).map((k) => (
        <g key={k}>
          <rect x={8 + k * 37} y={53} width={33} height={11} className={k === 1 ? 'dm7-s-sta' : 'dm7-s-btn'} />
          <text x={24.5 + k * 37} y={61} className={k === 1 ? 'dm7-s-t5 is-dark' : 'dm7-s-t5'}>{k + 1}</text>
        </g>
      ))}
      {range(12).map((k) => {
        const kx = 7 + (k % 4) * 37
        const ky = 70 + Math.floor(k / 4) * 33.5
        return (
          <g key={k}>
            <rect x={kx} y={ky} width={34} height={30} className="dm7-s-udk" />
            <text x={kx + 17} y={ky + 6} className="dm7-s-t3 is-bold">SENDS ON</text>
            <text x={kx + 17} y={ky + 11.5} className="dm7-s-t3 is-bold">FADER</text>
            <text x={kx + 17} y={ky + 17} className="dm7-s-t3 is-bold">MIX {k + 1}</text>
            <text x={kx + 17} y={ky + 22.5} className="dm7-s-t3 is-bold">THIS BAY</text>
            <rect x={kx} y={ky + 24} width={34} height={2} className="dm7-s-orange" />
            <text x={kx + 17} y={ky + 29.5} className="dm7-s-t3">{k + 1}</text>
          </g>
        )
      })}
      <rect x={157} y={70} width={34} height={110} className="dm7-s-col" />
      <text x={174} y={78} className="dm7-s-t3">ST A</text>
      {[166, 171].map((mx) => <rect key={mx} x={mx} y={84} width={4} height={80} className="dm7-s-meter" />)}
      {[166, 171].map((mx) => <rect key={`l${mx}`} x={mx} y={110} width={4} height={54} className="dm7-s-meterlit" />)}
      <text x={174} y={176} className="dm7-s-t3">Bank 2</text>
      {['SEL CH Gain', 'SEL CH DGain', 'SEL CH HPF', 'SEL CH Pan'].map((t, k) => (
        <g key={t}>
          <rect x={4 + k * 48} y={176} width={45} height={17} className="dm7-s-field" />
          <text x={26.5 + k * 48} y={182} className="dm7-s-t3">{t}</text>
          <text x={26.5 + k * 48} y={190.5} className="dm7-s-t5 is-bold">{['', '0.0', '80.0', 'C'][k]}</text>
        </g>
      ))}
      {[['MX 1', '#1d8cff'], ['MON A', '#26d07c'], ['ST A', '#e8e8e8'], ['ST B', '#e8e8e8']].map(([t, c], k) => (
        <g key={t}>
          <rect x={2 + k * 48.5} y={196} width={46} height={28} className="dm7-s-tile" />
          <rect x={2 + k * 48.5} y={221} width={46} height={3} fill={c} />
          <text x={4 + k * 48.5} y={202} className="dm7-s-t3 is-left">{['MX1', 'MON A', 'STAL', 'STBL'][k]}</text>
          <text x={23 + k * 48.5} y={216} className="dm7-s-t7 is-bold">{t}</text>
          <rect x={42 + k * 48.5} y={198} width={3} height={22} className="dm7-s-meterlit" />
        </g>
      ))}
    </g>
  )
}
