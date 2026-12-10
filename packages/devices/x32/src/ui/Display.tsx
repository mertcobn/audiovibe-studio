// The X32's 7" main display (800 × 480, UM p43-50), scaled into the bezel. HOME shows the selected
// channel (UM p46: In, Gate, EQ, Dyn, Out, Sends) with the six encoder fields; METERS shows every
// channel, bus and main LR. The curves are the mixer's own filters and dynamics (params.ts).

import { useEffect, useState, useSyncExternalStore } from 'react'
import { dynCurve } from '@audiovibe/cl5/dsp/dynDsp'
import { x32Meters } from '../audio/engine'
import { dynSettings, eqResponse, gateSettings } from '../audio/params'
import { defaultName, OFF_DB, RATIOS, type Dyn, type Gate, type X32State } from '../model/state'
import { formatDb } from '../model/fader'
import { stripNumber } from '../model/banks'
import { selection } from './selection'

const W = 800
const H = 480
const FREQS = Array.from({ length: 96 }, (_, i) => 20 * Math.pow(1000, i / 95))

function useClock(): string {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return now.toTimeString().slice(0, 8)
}

function Box({ x, y, w, h, title, children }: { x: number; y: number; w: number; h: number; title: string; children?: React.ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx={6} className="x32d-box" />
      <rect width={w} height={22} rx={6} className="x32d-boxhead" />
      <text x={8} y={16} className="x32d-boxtitle">{title}</text>
      {children}
    </g>
  )
}

/** A dynamics curve (in/out, −60…0 dB) in a w × h box. */
function DynGraph({ x, y, w, h, settings, on }: { x: number; y: number; w: number; h: number; settings: ReturnType<typeof gateSettings>; on: boolean }) {
  const pts = Array.from({ length: 41 }, (_, i) => {
    const inDb = -60 + (i * 60) / 40
    const out = settings ? Math.max(-60, Math.min(0, dynCurve(settings, inDb))) : inDb
    return `${x + ((inDb + 60) / 60) * w},${y + (-out / 60) * h}`
  })
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="x32d-graph" />
      <polyline points={pts.join(' ')} className={on ? 'x32d-curve' : 'x32d-curve is-off'} />
    </g>
  )
}

function EqGraph({ x, y, w, h, s }: { x: number; y: number; w: number; h: number; s: X32State }) {
  const sel = selection(s)
  const db = eqResponse(sel.c.eq, sel.kind === 'strip' ? sel.c.lowCut : null, FREQS)
  const pts = db.map((v, i) => `${x + (i / (FREQS.length - 1)) * w},${y + h / 2 - (Math.max(-18, Math.min(18, v)) / 18) * (h / 2)}`)
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="x32d-graph" />
      {[100, 1000, 10000].map((f) => {
        const gx = x + (Math.log10(f / 20) / 3) * w
        return <line key={f} x1={gx} x2={gx} y1={y} y2={y + h} className="x32d-grid" />
      })}
      <line x1={x} x2={x + w} y1={y + h / 2} y2={y + h / 2} className="x32d-grid" />
      <polyline points={pts.join(' ')} className={sel.c.eq.on ? 'x32d-curve' : 'x32d-curve is-off'} />
    </g>
  )
}

const ratio = (d: Dyn) => `${RATIOS[d.ratio]}`
const gateText = (g: Gate) => `${g.mode} ${g.threshold.toFixed(1)} dB`

function Home({ s }: { s: X32State }) {
  const sel = selection(s)
  const strip = sel.kind === 'strip' ? sel.c : null
  const c = sel.c
  const pan = 'pan' in c ? c.pan : 0
  return (
    <g>
      <Box x={10} y={98} w={118} h={290} title="In">
        {strip ? (
          <>
            <text x={10} y={50} className="x32d-big">{`${strip.gain >= 0 ? '+' : ''}${strip.gain.toFixed(1)} dB`}</text>
            <text x={10} y={80} className={strip.phantom ? 'x32d-on' : 'x32d-off'}>48V</text>
            <text x={60} y={80} className={strip.invert ? 'x32d-on' : 'x32d-off'}>Ø</text>
            <text x={10} y={110} className={strip.lowCut.on ? 'x32d-on' : 'x32d-off'}>{`Lo Cut ${strip.lowCut.freq.toFixed(0)} Hz`}</text>
          </>
        ) : <text x={10} y={50} className="x32d-off">—</text>}
      </Box>
      <Box x={136} y={98} w={118} h={290} title="Gate">
        {strip && <DynGraph x={9} y={32} w={100} h={100} settings={gateSettings({ ...strip.gate, on: true })} on={strip.gate.on} />}
        {strip && <text x={10} y={156} className={strip.gate.on ? 'x32d-on' : 'x32d-off'}>{gateText(strip.gate)}</text>}
      </Box>
      <Box x={262} y={98} w={270} h={180} title="EQ">
        <EqGraph x={9} y={30} w={252} h={140} s={s} />
      </Box>
      <Box x={540} y={98} w={118} h={290} title="Dyn">
        <DynGraph x={9} y={32} w={100} h={100} settings={dynSettings({ ...c.dyn, on: true })} on={c.dyn.on} />
        <text x={10} y={156} className={c.dyn.on ? 'x32d-on' : 'x32d-off'}>{`${c.dyn.mode} ${c.dyn.threshold.toFixed(1)}`}</text>
        <text x={10} y={178} className="x32d-off">{`Ratio ${ratio(c.dyn)}`}</text>
      </Box>
      <Box x={666} y={98} w={124} h={290} title="Out">
        <text x={10} y={50} className="x32d-big">{formatDb(c.fader)}</text>
        <text x={10} y={80} className="x32d-off">{`Pan ${pan === 0 ? 'C' : pan < 0 ? `L${-pan}` : `R${pan}`}`}</text>
        {'lr' in c && <text x={10} y={108} className={c.lr ? 'x32d-on' : 'x32d-off'}>LR</text>}
        {'mono' in c && <text x={50} y={108} className={c.mono ? 'x32d-on' : 'x32d-off'}>M/C</text>}
        <text x={10} y={136} className={c.mute ? 'x32d-mute' : 'x32d-off'}>{c.mute ? 'MUTED' : ''}</text>
      </Box>
      <Box x={262} y={286} w={270} h={102} title={strip ? 'Sends' : 'Matrix'}>
        {(strip ? strip.sends : 'matrix' in c ? c.matrix : []).map((x, i, all) => {
          const bw = 250 / all.length
          const t = x.level <= OFF_DB ? 0 : (x.level + 60) / 70
          return <rect key={i} x={10 + i * bw} y={88 - Math.max(0, t) * 60} width={bw - 3} height={Math.max(0, t) * 60} className={x.on ? 'x32d-bar' : 'x32d-bar is-off'} />
        })}
      </Box>
    </g>
  )
}

function Bar({ x, y, h, node, label }: { x: number; y: number; h: number; node: number; label: string }) {
  const lvl = useSyncExternalStore(x32Meters.subscribe, () => Math.round(x32Meters.getState().nodes[node] ?? -Infinity))
  const t = lvl === -Infinity ? 0 : Math.max(0, (lvl + 60) / 60)
  return (
    <g>
      <rect x={x} y={y} width={12} height={h} className="x32d-graph" />
      <rect x={x} y={y + h * (1 - t)} width={12} height={h * t} className={lvl > -6 ? 'x32d-meter-hot' : 'x32d-meter'} />
      <text x={x + 6} y={y + h + 14} className="x32d-tiny">{label}</text>
    </g>
  )
}

function Meters() {
  return (
    <g>
      <text x={14} y={114} className="x32d-boxtitle">Channel</text>
      {Array.from({ length: 32 }, (_, k) => <Bar key={k} x={14 + k * 24} y={122} h={100} node={k} label={String(k + 1)} />)}
      <text x={14} y={266} className="x32d-boxtitle">Aux / Mix Bus / Main</text>
      {Array.from({ length: 8 }, (_, k) => <Bar key={`a${k}`} x={14 + k * 24} y={274} h={90} node={32 + k} label={`A${k + 1}`} />)}
      {Array.from({ length: 16 }, (_, k) => <Bar key={`b${k}`} x={220 + k * 24} y={274} h={90} node={48 + k} label={`${k + 1}`} />)}
      <Bar x={620} y={274} h={90} node={64} label="L" />
      <Bar x={644} y={274} h={90} node={65} label="R" />
    </g>
  )
}

const ENCODERS_HOME = ['Gain', 'Lo Cut', 'Gate', 'Thresh', 'Pan', 'Fader']

export function Display({ s, x, y, w, h }: { s: X32State; x: number; y: number; w: number; h: number }) {
  const clock = useClock()
  const sel = selection(s)
  const id = s.ui.selected
  const home = s.ui.screen === 'home'
  const c = sel.c
  const values = [
    sel.kind === 'strip' ? `${sel.c.gain.toFixed(1)} dB` : '',
    sel.kind === 'strip' ? `${sel.c.lowCut.freq.toFixed(0)} Hz` : '',
    sel.kind === 'strip' ? `${sel.c.gate.threshold.toFixed(1)}` : '',
    `${c.dyn.threshold.toFixed(1)}`,
    'pan' in c ? `${c.pan}` : '',
    formatDb(c.fader),
  ]
  return (
    <svg className="x32-screen" style={{ left: x, top: y, width: w, height: h }} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="X32 display">
      <rect width={W} height={H} className="x32d-bg" />
      {/* status bar: channel, scene, player, clock */}
      <rect x={6} y={6} width={150} height={56} rx={4} className={`x32d-chan x32d-c-${c.color}`} />
      <text x={14} y={28} className="x32d-chnum">{stripNumber(id) || id}</text>
      <text x={14} y={52} className="x32d-chname">{c.name || defaultName(id)}</text>
      <rect x={162} y={6} width={250} height={56} rx={4} className="x32d-status" />
      <text x={172} y={28} className="x32d-scene">00: Default</text>
      <text x={172} y={50} className="x32d-tiny-left">next</text>
      <rect x={418} y={6} width={200} height={56} rx={4} className="x32d-status" />
      <text x={428} y={40} className="x32d-tiny-left">0:00   - 0:00</text>
      <rect x={624} y={6} width={170} height={56} rx={4} className="x32d-status" />
      <text x={634} y={40} className="x32d-clock">{clock}</text>
      {/* tabs */}
      {(home ? ['home', 'config', 'gate', 'dyn', 'eq', 'sends', 'main'] : ['in', 'aux', 'bus', 'mtx', 'fx', 'mute']).map((t, i) => (
        <g key={t}>
          <rect x={10 + i * 112} y={68} width={106} height={22} rx={3} className={i === 0 ? 'x32d-tab is-on' : 'x32d-tab'} />
          <text x={63 + i * 112} y={84} className="x32d-tabtext">{t}</text>
        </g>
      ))}
      {home ? <Home s={s} /> : <Meters />}
      {/* encoder fields */}
      {ENCODERS_HOME.map((l, i) => (
        <g key={l} transform={`translate(${6 + i * 132} 400)`}>
          <rect width={126} height={74} rx={4} className={home ? 'x32d-enc' : 'x32d-enc is-off'} />
          <text x={63} y={30} className="x32d-encval">{home ? values[i] : ''}</text>
          <text x={63} y={62} className="x32d-enclabel">{home ? l : ''}</text>
        </g>
      ))}
    </svg>
  )
}
