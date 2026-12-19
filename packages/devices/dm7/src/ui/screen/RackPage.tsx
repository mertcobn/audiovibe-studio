// The RACK screen (RM p.245-250) inside the centre screen's window: Premium, FX and EQ (GEQ) racks.
// A touched parameter takes TOUCH AND TURN (`ui.tt`, model/rack.ts turnRack). 540 × 244 layout.

import { useState } from 'react'
import {
  FX_TYPE_NAMES, FX_TYPES, GEQ_HZ, GEQ_TARGETS, geqTargetName, PREMIUM_NAMES, premiumKnobs, premiumText, setFxType, setPremiumType,
} from '../../model/rack'
import { CHANNELS, type Dm7State } from '../../model/state'
import { Btn, Check, W, type Edit } from './parts'

const cycle = (v: number, n: number, lo: number, hi: number) => (v + n > hi ? lo : v + n < lo ? hi : v + n)
const fmt = (v: number, unit: string) => `${v >= 1000 && unit === 'Hz' ? `${(v / 1000).toFixed(1)}k` : Math.abs(v) < 10 && v % 1 ? v.toFixed(2) : Math.round(v)}${unit === 'Hz' ? '' : ` ${unit}`}`

/** − value + / ◀ value ▶ */
function Pick({ id, x, y, label, value, arrows = false, onStep }: { id: string; x: number; y: number; label: string; value: string; arrows?: boolean; onStep: (n: number) => void }) {
  return (
    <g>
      <text x={x} y={y + 8.5} className="dm7-s-t4 is-left is-bold">{label}</text>
      <Btn id={`${id}-${arrows ? 'prev' : 'down'}`} x={x + 32} y={y} w={13} h={12} text={arrows ? '◀' : '-'} cls="t5" onClick={() => onStep(-1)} />
      <rect x={x + 46} y={y} width={44} height={12} className="dm7-s-field" />
      <text x={x + 68} y={y + 8.5} className="dm7-s-t4 is-bold">{value}</text>
      <Btn id={`${id}-${arrows ? 'next' : 'up'}`} x={x + 91} y={y} w={13} h={12} text={arrows ? '▶' : '+'} cls="t5" onClick={() => onStep(1)} />
    </g>
  )
}

/** A parameter field that takes TOUCH AND TURN when touched. */
function Param({ id, x, y, w, name, value, tt, onTap }: { id: string; x: number; y: number; w: number; name: string; value: string; tt: boolean; onTap: () => void }) {
  return (
    <g data-screen-btn={id} role="button" className="dm7-s-hit" onClick={onTap}>
      <rect x={x} y={y} width={w} height={22} rx={1} className={tt ? 'dm7-s-field is-tt' : 'dm7-s-field'} />
      <text x={x + w / 2} y={y + 8} className="dm7-s-t4">{name}</text>
      <text x={x + w / 2} y={y + 18} className="dm7-s-t6 is-bold">{value}</text>
    </g>
  )
}

function RackList({ prefix, n, sel, label, onSel }: { prefix: string; n: number; sel: number; label: (k: number) => string; onSel: (k: number) => void }) {
  return (
    <g>
      {Array.from({ length: n }, (_, k) => (
        <Check key={k} id={`rack-${prefix}-${k + 1}`} x={6 + (k % 2) * 50} y={48 + Math.floor(k / 2) * 23.5} w={48} h={21.5} text={label(k)} on={sel === k} cls="t3" onClick={() => onSel(k)} />
      ))}
    </g>
  )
}

function FxTab({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [r, setR] = useState(0)
  const f = s.rack.fx[r]
  const spec = FX_TYPES[f.type]
  return (
    <g>
      <RackList prefix="fx" n={16} sel={r} label={(k) => `FX${k + 1} ${s.rack.fx[k].type || '----'}`} onSel={setR} />
      {FX_TYPE_NAMES.map((t, k) => (
        <Check key={t} id={`fx-type-${t}`} x={110 + (k % 5) * 85} y={48 + Math.floor(k / 5) * 13} w={83} h={11.5} text={t} on={f.type === t} cls="t4" onClick={() => edit((d) => setFxType(d, r, t))} />
      ))}
      <Pick id="fx-in" arrows x={110} y={104} label="Input" value={f.src < 0 ? '----' : `MIX ${f.src + 1}`} onStep={(n) => edit((d) => { d.rack.fx[r].src = cycle(f.src, n, -1, 47) })} />
      <Pick id="fx-ret" x={230} y={104} label="Return" value={`${f.ret.toFixed(0)} dB`} onStep={(n) => edit((d) => { d.rack.fx[r].ret = Math.min(10, Math.max(-60, f.ret + n)) })} />
      <Check id="fx-on" x={350} y={104} w={40} h={12} text="ON" on={f.on} cls="t5" onClick={() => edit((d) => { d.rack.fx[r].on = !f.on })} />
      <text x={400} y={113} className="dm7-s-t4 is-left">→ STEREO</text>
      {spec?.params.map((p, k) => (
        <Param key={p.name} id={`fx-p-${k + 1}`} x={110 + k * 70} y={124} w={66} name={p.name} value={fmt(f.params[k], p.unit)} tt={s.ui.tt === `fx${r}p${k}`}
          onTap={() => edit((d) => { d.ui.tt = `fx${r}p${k}` })} />
      ))}
    </g>
  )
}

function PremiumTab({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [r, setR] = useState(0)
  const p = s.rack.premium[r]
  return (
    <g>
      <RackList prefix="pr" n={8} sel={r} label={(k) => `${k + 1} ${s.rack.premium[k].type || '----'}`} onSel={setR} />
      {['', ...PREMIUM_NAMES].map((t, k) => (
        <Check key={t || 'blank'} id={`pr-type-${t || 'BLANK'}`} x={110 + (k % 4) * 105} y={48 + Math.floor(k / 4) * 14} w={102} h={12} text={t || 'BLANK'} on={p.type === t} cls="t4" onClick={() => edit((d) => setPremiumType(d, r, t))} />
      ))}
      <Pick id="pr-ch" arrows x={110} y={80} label="Insert" value={p.ch < 0 ? '----' : `CH ${p.ch + 1}`} onStep={(n) => edit((d) => { d.rack.premium[r].ch = cycle(p.ch, n, -1, CHANNELS - 1) })} />
      <Check id="pr-on" x={230} y={80} w={40} h={12} text="ON" on={p.on} cls="t5" onClick={() => edit((d) => { d.rack.premium[r].on = !p.on })} />
      {p.type && premiumKnobs(p.type).map((name, k) => (
        <Param key={name} id={`pr-p-${k + 1}`} x={110 + (k % 4) * 105} y={100 + Math.floor(k / 4) * 28} w={100} name={name} value={premiumText(p, name)} tt={s.ui.tt === `pr${r}:${name}`}
          onTap={() => edit((d) => { d.ui.tt = `pr${r}:${name}` })} />
      ))}
    </g>
  )
}

function EqTab({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [r, setR] = useState(0)
  const g = s.rack.geq[r]
  const y0 = 140
  return (
    <g>
      <RackList prefix="geq" n={16} sel={r} label={(k) => `GEQ${k + 1} ${geqTargetName(s.rack.geq[k].node)}`} onSel={setR} />
      <Pick id="geq-t" arrows x={110} y={48} label="Insert" value={geqTargetName(g.node)} onStep={(n) => edit((d) => { d.rack.geq[r].node = cycle(g.node, n, -1, GEQ_TARGETS - 1) })} />
      <Check id="geq-on" x={230} y={48} w={40} h={12} text="EQ ON" on={g.on} cls="t5" onClick={() => edit((d) => { d.rack.geq[r].on = !g.on })} />
      <Btn id="geq-flat" x={W - 60} y={48} w={50} h={12} text="FLAT" cls="t5" onClick={() => edit((d) => { d.rack.geq[r].bands = d.rack.geq[r].bands.map(() => 0) })} />
      <line x1={110} x2={W - 8} y1={y0} y2={y0} className="dm7-s-grid0" />
      {g.bands.map((v, k) => {
        const x = 112 + k * 13.6
        const tt = s.ui.tt === `geq${r}b${k}`
        return (
          <g key={k} data-screen-btn={`geq-b-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.tt = `geq${r}b${k}` })}>
            <rect x={x} y={66} width={11} height={148} className={tt ? 'dm7-s-field is-tt' : 'dm7-s-field'} />
            <rect x={x + 2} y={v >= 0 ? y0 - v * 4.8 : y0} width={7} height={Math.abs(v) * 4.8} className="dm7-s-send" />
            <rect x={x} y={y0 - v * 4.8 - 1.5} width={11} height={3} className="dm7-s-white" />
            <text x={x + 5.5} y={220} className="dm7-s-t2">{GEQ_HZ[k] >= 1000 ? `${GEQ_HZ[k] / 1000}k` : GEQ_HZ[k]}</text>
            <text x={x + 5.5} y={226} className="dm7-s-t2">{v.toFixed(1)}</text>
          </g>
        )
      })}
    </g>
  )
}

export function RackPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  if (s.ui.tab === 1) return <FxTab s={s} edit={edit} />
  if (s.ui.tab === 2) return <EqTab s={s} edit={edit} />
  return <PremiumTab s={s} edit={edit} />
}
