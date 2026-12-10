// The X32's 7" main display (800 × 480, UM p43-50), scaled into the bezel. HOME shows the selected
// channel (UM p46: In, Gate, EQ, Dyn, Out, Sends) with the six encoder fields; METERS shows every
// channel, bus and main LR. The curves are the mixer's own filters and dynamics (params.ts).

import { useEffect, useState, useSyncExternalStore } from 'react'
import { dynCurve } from '@audiovibe/cl5/dsp/dynDsp'
import { x32Meters } from '../audio/engine'
import { dynSettings, eqResponse, gateSettings } from '../audio/params'
import { defaultName, OFF_DB, type X32State } from '../model/state'
import { faderPos } from '../model/fader'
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

/** A column of the HOME page: title on top, the rest below (light blue panel, X32 screen). */
function Col({ x, w, title, children }: { x: number; w: number; title: string; children?: React.ReactNode }) {
  return (
    <g transform={`translate(${x} 96)`}>
      <rect width={w} height={243} rx={6} className="x32d-col" />
      <text x={w / 2} y={22} className="x32d-coltitle">{title}</text>
      {children}
    </g>
  )
}

/** The yellow (on) / dark (off) tag under a column's graph. */
function Tag({ x, w, on, label }: { x: number; w: number; on: boolean; label: string }) {
  return (
    <g>
      <rect x={x} y={137} width={w} height={18} rx={2} className={on ? 'x32d-tag is-on' : 'x32d-tag'} />
      <text x={x + w / 2} y={151} className={on ? 'x32d-tagtext is-on' : 'x32d-tagtext'}>{label}</text>
    </g>
  )
}

/** A white value field. */
function Field({ x, w, y = 164, value }: { x: number; w: number; y?: number; value: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={15} className="x32d-field" />
      <text x={x + w / 2} y={y + 12} className="x32d-fieldtext">{value}</text>
    </g>
  )
}

/** The small knob icon with its yellow arc (0-1). */
function Dial({ cx, cy, t, r = 13 }: { cx: number; cy: number; t: number; r?: number }) {
  const a0 = (-225 * Math.PI) / 180
  const a1 = ((-225 + 270 * Math.max(0, Math.min(1, t))) * Math.PI) / 180
  const big = 270 * t > 180 ? 1 : 0
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} className="x32d-dial" />
      {t > 0.005 && <path d={`M${cx + Math.cos(a0) * (r + 2)} ${cy + Math.sin(a0) * (r + 2)}A${r + 2} ${r + 2} 0 ${big} 1 ${cx + Math.cos(a1) * (r + 2)} ${cy + Math.sin(a1) * (r + 2)}`} className="x32d-dialarc" />}
      <line x1={cx} y1={cy} x2={cx + Math.cos(a1) * (r - 2)} y2={cy + Math.sin(a1) * (r - 2)} className="x32d-dialmark" />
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

const panText = (p: number) => (p === 0 ? 'C' : p < 0 ? `L${-p}` : `R${p}`)
const lvlT = (db: number) => (db <= OFF_DB ? 0 : (db + 60) / 70)

function Home({ s }: { s: X32State }) {
  const sel = selection(s)
  const strip = sel.kind === 'strip' ? sel.c : null
  const c = sel.c
  const pan = 'pan' in c ? c.pan : 0
  const sends = strip ? strip.sends : 'matrix' in c ? c.matrix : []
  return (
    <g>
      <rect x={22} y={88} width={772} height={290} rx={8} className="x32d-panel" />
      <Col x={30} w={98} title="In">
        <rect x={8} y={32} width={18} height={92} className="x32d-graph" />
        {strip && (
          <>
            {[['48V', strip.phantom], ['Ø', strip.invert], ['Delay', false], ['Lo Cut', strip.lowCut.on]].map(([t, on], i) => (
              <g key={String(t)}>
                <rect x={32} y={34 + i * 22} width={11} height={11} rx={i < 2 ? 6 : 1} className={on ? 'x32d-check is-on' : 'x32d-check'} />
                <text x={47} y={44 + i * 22} className="x32d-small">{String(t)}</text>
              </g>
            ))}
          </>
        )}
        <Tag x={22} w={54} on={false} label="Link" />
        <Field x={22} w={54} value={strip ? `${strip.gain >= 0 ? '+' : ''}${strip.gain.toFixed(1)}` : ''} />
        <Dial cx={49} cy={206} t={strip ? (strip.gain + 12) / 72 : 0} />
        <text x={49} y={236} className="x32d-label">Gain</text>
      </Col>
      <Col x={131} w={104} title="Gate">
        {strip ? <DynGraph x={7} y={32} w={90} h={92} settings={gateSettings({ ...strip.gate, on: true })} on={strip.gate.on} /> : <rect x={7} y={32} width={90} height={92} className="x32d-graph" />}
        <Tag x={24} w={56} on={!!strip?.gate.on} label="Gate" />
        <Field x={24} w={56} value={strip ? strip.gate.threshold.toFixed(1) : ''} />
        <Dial cx={52} cy={206} t={strip ? (strip.gate.threshold + 80) / 80 : 0} />
        <text x={52} y={236} className="x32d-label">Thresh</text>
      </Col>
      <Col x={238} w={46} title="Ins">
        <line x1={23} y1={40} x2={23} y2={124} className="x32d-wire" />
        <circle cx={15} cy={78} r={4} className="x32d-port" />
        <circle cx={31} cy={78} r={4} className="x32d-port" />
        <Tag x={4} w={38} on={false} label="Ins" />
      </Col>
      <Col x={287} w={162} title="EQ">
        <EqGraph x={7} y={32} w={148} h={92} s={s} />
        <Tag x={48} w={66} on={c.eq.on} label="EQ" />
      </Col>
      <Col x={452} w={104} title="Dynamics">
        <DynGraph x={7} y={32} w={90} h={92} settings={dynSettings({ ...c.dyn, on: true })} on={c.dyn.on} />
        <Tag x={24} w={56} on={c.dyn.on} label="Dyn" />
        <Field x={24} w={56} value={c.dyn.threshold.toFixed(1)} />
        <Dial cx={52} cy={206} t={(c.dyn.threshold + 60) / 60} />
        <text x={52} y={236} className="x32d-label">Thresh</text>
      </Col>
      <Col x={559} w={92} title="Out">
        <rect x={56} y={32} width={30} height={92} className="x32d-graph" />
        <rect x={63} y={32 + 80 * (1 - faderPos(c.fader))} width={16} height={12} rx={2} className="x32d-cap" />
        {'mono' in c && <><rect x={6} y={50} width={11} height={11} className={c.mono ? 'x32d-check is-on' : 'x32d-check'} /><text x={20} y={60} className="x32d-small">Mono</text></>}
        <rect x={6} y={72} width={11} height={11} className={c.mute ? 'x32d-check is-mute' : 'x32d-check'} /><text x={20} y={82} className="x32d-small">Mute</text>
        <Tag x={20} w={52} on={'lr' in c ? c.lr : true} label="LR" />
        <Field x={20} w={52} value={panText(pan)} />
        <Dial cx={46} cy={206} t={(pan + 100) / 200} />
        <text x={46} y={236} className="x32d-label">Pan</text>
      </Col>
      <g transform="translate(656 96)">
        <rect width={132} height={276} rx={6} className="x32d-col" />
        <text x={66} y={18} className="x32d-coltitle">{strip ? 'Busses' : 'Matrix'}</text>
        {sends.map((x, i) => (
          <g key={i} transform={`translate(6 ${26 + i * 15.5})`}>
            <rect width={14} height={12} rx={3} className={x.on ? 'x32d-num is-on' : 'x32d-num'} />
            <text x={7} y={10} className="x32d-numtext">{i + 1}</text>
            <rect x={18} y={1} width={100} height={10} rx={2} className="x32d-sendbg" />
            <rect x={18} y={1} width={100 * Math.max(0, lvlT(x.level))} height={10} rx={2} className="x32d-send" />
          </g>
        ))}
      </g>
      {/* SAFE, DCA, mute groups */}
      <g transform="translate(30 344)">
        <rect width={620} height={30} rx={4} className="x32d-col" />
        <text x={10} y={23} className="x32d-safe">SAFE</text>
        <text x={92} y={20} className="x32d-small">DCA</text>
        {Array.from({ length: 8 }, (_, i) => {
          const on = sel.kind === 'strip' && sel.c.dca[i]
          return <g key={i}><rect x={124 + i * 22} y={7} width={17} height={17} rx={2} className={on ? 'x32d-num is-on' : 'x32d-num'} /><text x={132.5 + i * 22} y={20} className="x32d-numtext">{i + 1}</text></g>
        })}
        <text x={330} y={20} className="x32d-small">Mute Groups</text>
        {Array.from({ length: 6 }, (_, i) => {
          const on = 'muteGroups' in c && (c as { muteGroups: boolean[] }).muteGroups[i]
          return <g key={i}><rect x={410 + i * 26} y={7} width={18} height={17} rx={2} className={on ? 'x32d-num is-on' : 'x32d-num'} /><text x={419 + i * 26} y={20} className="x32d-numtext">{i + 1}</text></g>
        })}
      </g>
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
      <rect x={4} y={88} width={792} height={290} rx={8} className="x32d-panel" />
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

const ENCODERS_HOME = ['Gain', 'Threshold', 'Insert', 'Dynamics', 'Threshold', 'Pan']
const ENCODER_TAGS = ['Link', 'Gate', 'Insert', 'EQ', 'Dynamics', 'LR']

export function Display({ s, x, y, w, h }: { s: X32State; x: number; y: number; w: number; h: number }) {
  const clock = useClock()
  const sel = selection(s)
  const id = s.ui.selected
  const home = s.ui.screen === 'home'
  const c = sel.c
  const strip = sel.kind === 'strip' ? sel.c : null
  const pan = 'pan' in c ? c.pan : 0
  const values = [
    strip ? `${strip.gain >= 0 ? '+' : ''}${strip.gain.toFixed(1)}` : '',
    strip ? strip.gate.threshold.toFixed(1) : '',
    'PRE',
    'POST',
    c.dyn.threshold.toFixed(1),
    panText(pan),
  ]
  const dial = [strip ? (strip.gain + 12) / 72 : 0, strip ? (strip.gate.threshold + 80) / 80 : 0, 0, 0, (c.dyn.threshold + 60) / 60, (pan + 100) / 200]
  const tagOn = [false, !!strip?.gate.on, false, c.eq.on, c.dyn.on, 'lr' in c ? c.lr : true]
  return (
    <svg className="x32-screen" style={{ left: x, top: y, width: w, height: h }} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="X32 display">
      <rect width={W} height={H} className="x32d-bg" />
      {/* status bar: channel, scene, player, clock */}
      <rect x={4} y={4} width={98} height={60} rx={4} className="x32d-chbox" />
      <text x={10} y={18} className="x32d-chsmall">{c.name || defaultName(id)}</text>
      <circle cx={52} cy={38} r={9} className="x32d-micicon" />
      <rect x={104} y={4} width={5} height={60} className={`x32d-c-${c.color}`} />
      <text x={122} y={44} className="x32d-chnum">{stripNumber(id) || id}</text>
      <text x={180} y={30} className="x32d-scene">00: Default</text>
      <rect x={178} y={36} width={136} height={16} rx={3} className="x32d-status" />
      <text x={184} y={48} className="x32d-statustext">next scene</text>
      <rect x={320} y={8} width={176} height={44} rx={4} className="x32d-status" />
      <text x={330} y={26} className="x32d-statustext">USB  —</text>
      <rect x={502} y={8} width={154} height={44} rx={4} className="x32d-status" />
      <text x={512} y={26} className="x32d-statustext">A: 48K   B: —</text>
      <text x={664} y={44} className="x32d-clock">{clock.slice(0, 5)}</text>
      <text x={758} y={44} className="x32d-clocksec">{clock.slice(6, 8)}</text>
      {/* the page tab */}
      <path d="M100 88 V70 Q100 66 104 66 H190 Q194 66 196 70 L204 88 Z" className="x32d-pagetab" />
      <text x={150} y={83} className="x32d-pagetabtext">{home ? 'home' : 'meters'}</text>
      {home ? <Home s={s} /> : <Meters />}
      {/* encoder fields */}
      {ENCODERS_HOME.map((l, i) => (
        <g key={i} transform={`translate(${4 + i * 133} 386)`}>
          <rect width={128} height={78} rx={5} className="x32d-enc" />
          {home && (
            <>
              <Dial cx={22} cy={30} t={dial[i]} r={14} />
              <text x={82} y={18} className="x32d-enclabel">{l}</text>
              <Field x={46} w={70} y={24} value={values[i]} />
              <rect x={6} y={54} width={116} height={18} rx={2} className={tagOn[i] ? 'x32d-tag is-on' : 'x32d-tag'} />
              <text x={64} y={68} className={tagOn[i] ? 'x32d-tagtext is-on' : 'x32d-tagtext'}>{ENCODER_TAGS[i]}</text>
            </>
          )}
        </g>
      ))}
    </svg>
  )
}
