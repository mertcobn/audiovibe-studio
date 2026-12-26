// The grid of the FOCUS window (RM p.77-78) and of the Recall Safe screen (p.86-87): side tabs Input, Output, DCA, Rack,
// Bus/Others; a row per channel with ON and All, a column per parameter with its own All.

import { useState } from 'react'
import { DCA_PARAMS, FOCUS_PARAMS, OUT_PARAMS, OUT_ROWS, type Dm7State, type SceneFocus } from '../../model/state'
import { Btn, Check, H, useSelTap } from './parts'

const TABS = ['Input', 'Output', 'DCA', 'Rack', 'Bus/Others']
const ROWS = 10
const KIND = ['ch', 'out', 'dca'] as const
const PARAMS = [FOCUS_PARAMS, OUT_PARAMS, DCA_PARAMS]
/** FOCUS Output rows in the ids of the panel's strips. */
const outId = (r: number) => (r < 48 ? `mix ${r + 1}` : r < 60 ? `mtx ${r - 47}` : r === 60 ? 'st' : 'mono')
const outName = (s: Dm7State, r: number): [string, string] => (r < 48 ? [`MX${r + 1}`, s.mixes[r].name] : r < 60 ? [`MT${r - 47}`, s.matrices[r - 48].name] : r === 60 ? ['ST A', 'ST A'] : ['ST B', 'ST B'])

const clone = (f: SceneFocus): SceneFocus => JSON.parse(JSON.stringify(f)) as SceneFocus
const RACKS: [keyof Pick<SceneFocus, 'fx' | 'premium' | 'geq'>, string][] = [['premium', 'Premium'], ['fx', 'FX'], ['geq', 'EQ']]
const OTHERS: [keyof Pick<SceneFocus, 'busType' | 'link' | 'layer'>, string][] = [['busType', 'Mix Bus Type'], ['link', 'CH Link'], ['layer', 'Fader Layer']]

export function FocusGrid({ s, value, prefix, onChange }: { s: Dm7State; value: SceneFocus; prefix: string; onChange: (f: SceneFocus) => void }) {
  const [tab, setTab] = useState(0)
  const [top, setTop] = useState(0)
  const [bySel, setBySel] = useState(false)
  const set = (fn: (f: SceneFocus) => void) => { const f = clone(value); fn(f); onChange(f) }
  useSelTap(s, bySel, (id) => set((f) => {
    const [list, k] = id.startsWith('ch ') ? [f.chOn, Number(id.slice(3)) - 1] : id.startsWith('dca ') ? [f.dcaOn, Number(id.slice(4)) - 1] : [f.outOn, Array.from({ length: OUT_ROWS }, (_, r) => outId(r)).indexOf(id)]
    if (k >= 0) list[k] = !list[k]
  }))
  const kind = KIND[tab]
  const all = (on: boolean) => set((f) => {
    for (const k of KIND) f[k] = f[k].map(() => (on ? (1 << PARAMS[KIND.indexOf(k)].length) - 1 : 0))
    for (const [k] of RACKS) f[k] = f[k].map(() => on)
    for (const [k] of OTHERS) f[k] = on
  })
  const grid = () => {
    const params = PARAMS[tab]
    const full = (1 << params.length) - 1
    const bits = value[kind]
    const on = value[`${kind}On`]
    const px = (k: number) => 113 + k * 19.6
    return (
      <g>
        {params.map((p, k) => {
          const lit = bits.every((b) => b & (1 << k))
          return (
            <g key={p}>
              <rect x={px(k)} y={46} width={18.6} height={29} className="dm7-s-head" />
              <text transform={`translate(${px(k) + 11} 73) rotate(-90)`} className="dm7-s-t3 is-bold is-left is-side">{p}</text>
              <Check id={`${prefix}-col-${k + 1}`} x={px(k)} y={76} w={18.6} h={8} text="All" on={lit} cls="t2" onClick={() => set((f) => { f[kind] = f[kind].map((b) => (lit ? b & ~(1 << k) : b | (1 << k))) })} />
            </g>
          )
        })}
        <Check id={`${prefix}-all-on`} x={79} y={76} w={15} h={8} text="ON" on={on.every(Boolean)} cls="t2" onClick={() => set((f) => { const v = !on.every(Boolean); f[`${kind}On`] = on.map(() => v) })} />
        <Check id={`${prefix}-all-params`} x={96} y={76} w={15} h={8} text="All" on={bits.every((b) => (b & full) === full)} cls="t2" onClick={() => set((f) => { const v = bits.every((b) => (b & full) === full) ? 0 : full; f[kind] = bits.map(() => v) })} />
        {Array.from({ length: Math.min(ROWS, on.length - top) }, (_, j) => {
          const i = top + j
          const y = 86 + j * 15.4
          const [id, name] = kind === 'ch' ? [`CH ${i + 1}`, s.channels[i].name] : kind === 'dca' ? [`DCA${i + 1}`, s.dcas[i].name] : outName(s, i)
          return (
            <g key={i}>
              <rect x={18} y={y} width={59} height={14.4} className="dm7-s-field" />
              <text x={20} y={y + 5} className="dm7-s-t2 is-left is-bold">{id}</text>
              <text x={75} y={y + 11.6} className="dm7-s-t4 is-end is-bold">{name}</text>
              <Check id={`${prefix}-on-${i + 1}`} x={79} y={y} w={15} h={14.4} text="ON" on={on[i]} cls="t3" onClick={() => set((f) => { f[`${kind}On`][i] = !on[i] })} />
              <Check id={`${prefix}-row-${i + 1}`} x={96} y={y} w={15} h={14.4} text="All" on={(bits[i] & full) === full} cls="t3" onClick={() => set((f) => { f[kind][i] = (bits[i] & full) === full ? 0 : full })} />
              {params.map((_, k) => (
                <rect key={k} data-screen-btn={`${prefix}-${i + 1}-${k + 1}`} x={px(k)} y={y} width={18.6} height={14.4} className={`dm7-s-hit ${bits[i] & (1 << k) ? 'dm7-s-btnon' : 'dm7-s-btn'}`}
                  onClick={() => set((f) => { f[kind][i] ^= 1 << k })} />
              ))}
            </g>
          )
        })}
        <rect x={508} y={46} width={3} height={194} rx={1} className="dm7-s-scroll" />
        <Btn id={`${prefix}-up`} x={514} y={46} w={20} h={20} text="▲" cls="t5" onClick={() => setTop(Math.max(0, top - ROWS))} />
        <Btn id={`${prefix}-down`} x={514} y={220} w={20} h={20} text="▼" cls="t5" onClick={() => setTop(Math.min(Math.max(0, on.length - ROWS), top + ROWS))} />
      </g>
    )
  }
  return (
    <g>
      {TABS.map((t, k) => (
        <g key={t} data-screen-btn={`${prefix}-tab-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => { setTab(k); setTop(0) }}>
          <rect x={2} y={33 + k * 42} width={13} height={41} rx={0.8} className={k === tab ? 'dm7-s-tabon' : 'dm7-s-taboff'} />
          {k === tab && <rect x={2} y={34 + k * 42} width={1.2} height={39} className="dm7-s-tabline" />}
          <text transform={`translate(10 ${53.5 + k * 42}) rotate(-90)`} className={`dm7-s-t4 is-bold is-side${k === tab ? '' : ' is-dim'}`}>{t}</text>
        </g>
      ))}
      <Check id={`${prefix}-bysel`} x={79} y={H - 198} w={32} h={14} text="Set by SEL" on={bySel} cls="t3" onClick={() => setBySel(!bySel)} />
      <Btn id={`${prefix}-allon`} {...(prefix === 'safe' ? { x: 18, y: 46, w: 40, h: 13 } : { x: 472, y: 33, w: 30, h: 11 })} text="All On" cls="t3" onClick={() => all(true)} />
      <Btn id={`${prefix}-alloff`} {...(prefix === 'safe' ? { x: 18, y: 62, w: 40, h: 13 } : { x: 504, y: 33, w: 30, h: 11 })} text="All Off" cls="t3" onClick={() => all(false)} />
      {tab < 3 && grid()}
      {tab === 3 && RACKS.map(([k, t], j) => (
        <g key={k}>
          <text x={24} y={96 + j * 40} className="dm7-s-t5 is-left is-bold">{t}</text>
          {value[k].map((on, i) => (
            <Check key={i} id={`${prefix}-${k}-${i + 1}`} x={70 + (i % 16) * 27} y={80 + j * 40 + Math.floor(i / 16) * 18} w={25} h={16} text={`${i + 1}`} on={on} cls="t4" onClick={() => set((f) => { f[k][i] = !on })} />
          ))}
        </g>
      ))}
      {tab === 4 && OTHERS.map(([k, t], j) => <Check key={k} id={`${prefix}-${k}`} x={24 + j * 100} y={90} w={92} h={22} text={t} on={value[k]} cls="t5" onClick={() => set((f) => { f[k] = !value[k] })} />)}
    </g>
  )
}
