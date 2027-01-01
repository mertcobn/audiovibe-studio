// BUS SETUP › Send Point (Input) and Send Point (Output) (RM p.117-118): for the bus in Send To, every channel's pre and post
// point and whether its pre send follows ON, fader and DCA; the heads set all channels. The MIX channels here have no filter,
// EQ or dynamics, so the output page has one pre point (Pre Fader) and, with no DCA on outputs, no DCA. 540 × 244 (parts.tsx).

import { useState } from 'react'
import { POST_POINTS, PRE_POINTS, routeOf, setRoute, type Route } from '../../model/sendPoint'
import { CHANNELS, MATRICES, MIXES, type Dm7State } from '../../model/state'
import { Btn, Check, type Edit } from './parts'

const ROWS = 11
const X0 = 84
const CW = 43.6
type Col = { id: string; text: string; on: (r: Route) => boolean; part: (r: Route) => Partial<Route> }
const INPUT: Col[] = [
  ...PRE_POINTS.map((text, k): Col => ({ id: `pre${k}`, text, on: (r) => r.pre === k, part: () => ({ pre: k }) })),
  ...POST_POINTS.map((text, k): Col => ({ id: `post${k}`, text, on: (r) => r.post === k, part: () => ({ post: k }) })),
  { id: 'on', text: 'ON', on: (r) => r.on, part: (r) => ({ on: !r.on }) },
  { id: 'fader', text: 'Fader', on: (r) => r.fader, part: (r) => ({ fader: !r.fader }) },
  { id: 'dca', text: 'DCA', on: (r) => r.dca, part: (r) => ({ dca: !r.dca }) },
]
const OUTPUT = INPUT.filter((c) => !/^(pre[0-3]|dca)$/.test(c.id))

export function SendPointPage({ s, edit, out }: { s: Dm7State; edit: Edit; out: boolean }) {
  const [to, setTo] = useState(0)
  const [top, setTop] = useState(0)
  const [list, setList] = useState(false)
  const buses = out ? MATRICES : MIXES + MATRICES
  const rows = out ? MIXES : CHANNELS
  const cols = out ? OUTPUT : INPUT
  const name = (k: number) => (!out && k < MIXES ? `MX ${k + 1}` : `MT ${out ? k + 1 : k - MIXES + 1}`)
  const title = (k: number) => (!out && k < MIXES ? s.mixes[k].name : s.matrices[out ? k : k - MIXES].name)
  const own = (d: Dm7State, i: number): { route: number[] } => (out ? d.mixes[i] : d.channels[i])
  const routes = Array.from({ length: rows }, (_, i) => routeOf(own(s, i).route[to]))
  const step = (n: number) => setTo((to + n + buses) % buses)
  const x = (k: number) => X0 + k * CW
  const first = (id: string) => cols.findIndex((c) => c.id.startsWith(id))
  const all = (c: Col) => edit((d) => {
    // a Follow head lights all, or puts all out when all are lit
    const part = c.part(routes.every(c.on) ? routes[0] : { ...routes[0], on: false, fader: false, dca: false })
    for (let i = 0; i < rows; i++) setRoute(own(d as Dm7State, i), to, part)
  })
  return (
    <g data-send-point={out ? 'output' : 'input'}>
      <text x={42} y={67} className="dm7-s-t4 is-bold">Send To</text>
      {([['pre', 'Pre Point'], ['post', 'Post Point'], ['on', 'Follow']] as const).map(([id, t]) => <text key={id} x={x(first(id)) + 2} y={67} className="dm7-s-t4 is-left is-bold">{t}</text>)}
      <rect x={4} y={70} width={76} height={19} rx={1.5} className="dm7-s-group" />
      <Btn id="sp-prev" x={5} y={71} w={12} h={17} text="<" cls="t5" onClick={() => step(-1)} />
      <Btn id="sp-list" x={18} y={71} w={48} h={17} text={name(to)} cls="t5" on={list} onClick={() => setList(!list)} />
      <Btn id="sp-next" x={67} y={71} w={12} h={17} text=">" cls="t5" onClick={() => step(1)} />
      {cols.map((c, k) => <Check key={c.id} id={`sp-${c.id}-all`} x={x(k)} y={70} w={CW - 1.6} h={19} text={c.text} cls="t4" on={routes.every(c.on)} onClick={() => all(c)} />)}
      {routes.slice(top, top + ROWS).map((r, j) => {
        const i = top + j
        const y = 91 + j * 13.8
        return (
          <g key={i}>
            <rect x={4} y={y} width={76} height={12.6} className="dm7-s-field" />
            <text x={7} y={y + 5} className="dm7-s-t3 is-left">{`${out ? 'MX' : 'CH'} ${i + 1}`}</text>
            <text x={77} y={y + 10.4} className="dm7-s-t5 is-end">{out ? s.mixes[i].name : s.channels[i].name}</text>
            {cols.map((c, k) => <Check key={c.id} id={`sp-${c.id}-${i + 1}`} x={x(k)} y={y} w={CW - 1.6} h={12.6} text="" on={c.on(r)} onClick={() => edit((d) => setRoute(own(d as Dm7State, i), to, c.part(r)))} />)}
          </g>
        )
      })}
      <Btn id="sp-up" x={524} y={91} w={13} h={20} text="▲" cls="t5" onClick={() => setTop(Math.max(0, top - 12))} />
      <Btn id="sp-down" x={524} y={221} w={13} h={20} text="▼" cls="t5" onClick={() => setTop(Math.min(rows - ROWS, top + 12))} />
      {list && (
        <g data-sheet="send-to">
          <rect x={4} y={90} width={532} height={100} rx={2} className="dm7-s-win" />
          {Array.from({ length: buses }, (_, k) => (
            <Check key={k} id={`sp-to-${k + 1}`} x={9 + (k % 12) * 43.6} y={94 + Math.floor(k / 12) * 18.6} w={42} h={17} text={`${name(k)} ${title(k)}`} cls="t3" on={k === to} onClick={() => { setTo(k); setList(false) }} />
          ))}
        </g>
      )}
    </g>
  )
}
