import type { Category } from '../domain/catalog'

const body = { fill: 'var(--ink-soft)' }
const part = { fill: 'var(--chip)' }
const glow = { fill: 'var(--muted)' }

/** Ana ekrandaki cihaz kartlarının sade çizimi; türe göre (renkler token'lardan). */
export function DeviceIcon({ category, type }: { category: Category; type: string }) {
  const row = (n: number, x0: number, dx: number, y: number, w: number, h: number) =>
    Array.from({ length: n }, (_, i) => <rect key={i} x={x0 + i * dx} y={y} width={w} height={h} rx={1} style={part} />)
  const dots = (n: number, x0: number, dx: number, y: number, r: number) =>
    Array.from({ length: n }, (_, i) => <circle key={i} cx={x0 + i * dx} cy={y} r={r} style={part} />)
  let inner
  if (type === 'pm7') {
    // three bays of faders under two touch screens
    inner = <><rect x={2} y={8} width={76} height={34} rx={3} style={body} />{row(4, 5, 5, 28, 3, 10)}{row(4, 27, 5, 28, 3, 10)}{row(5, 52, 5, 28, 3, 10)}<rect x={5} y={12} width={18} height={12} rx={1} style={glow} /><rect x={27} y={12} width={18} height={12} rx={1} style={glow} /></>
  } else if (category === 'mixer') {
    inner = <><rect x={2} y={8} width={76} height={34} rx={3} style={body} />{type === 'dm7' ? row(12, 6, 5.5, 26, 3, 12) : row(type === 'x32' ? 8 : 9, 8, 7.5, 26, 3, 12)}<rect x={48} y={12} width={24} height={11} rx={1} style={glow} /></>
  } else if (type === 'rpio622') {
    // a tall rack of six cards
    inner = <><rect x={16} y={3} width={48} height={43} rx={2} style={body} />{Array.from({ length: 6 }, (_, c) => <g key={c}>{Array.from({ length: 7 }, (_, r) => <circle key={r} cx={28 + c * 5} cy={8 + r * 5.5} r={1.7} style={part} />)}</g>)}<rect x={19} y={9} width={5} height={5} rx={1} style={glow} /></>
  } else if (category === 'stagebox') {
    inner = <><rect x={2} y={12} width={76} height={26} rx={2} style={body} />{dots(8, 10, 8, 25, 2.6)}</>
  } else if (category === 'splitter') {
    inner = <><rect x={2} y={16} width={76} height={18} rx={2} style={body} />{dots(10, 9, 6.9, 25, 2)}</>
  } else if (category === 'iem') {
    inner = <><rect x={28} y={6} width={24} height={36} rx={4} style={body} /><circle cx={40} cy={14} r={3} style={glow} /><rect x={33} y={22} width={14} height={2} style={part} /></>
  } else {
    const sub = type === 'sub'
    inner = sub
      ? <><rect x={20} y={8} width={40} height={36} rx={3} style={body} /><circle cx={40} cy={26} r={12} style={part} /></>
      : <><rect x={25} y={4} width={30} height={40} rx={3} style={body} /><circle cx={40} cy={29} r={9} style={part} /><circle cx={40} cy={12} r={4} style={part} /></>
  }
  return <svg aria-hidden viewBox="0 0 80 48" className="h-12 w-20">{inner}</svg>
}
