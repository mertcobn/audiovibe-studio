// PREMIUM RACK windows (RM p146-152; layouts of the RM p146-152 screenshots): the common top
// (rack select, ASSIST, LIBRARY, DEFAULT, COPY/PASTE/COMPARE, patching, BYPASS, CUE), the
// processor panel and the multifunction knob access field. A knob is turned by the
// multifunction knob whose number ASSIST shows; pressing a knob assigns its group (RM p146 4).
// The processors do not process the sound (plan §4.2): meters rest and graphs show settings.

import { premiumLib } from '../../../model/library'
import type { ReactNode } from 'react'
import { useStore } from '../../store'
import { channelLabel } from '../../../model/ids'
import { rackIn, rackOut, rackOutputDests, type PremiumType } from '../../../model/rack'
import {
  canRecallPremium,
  defaultPremium,
  dynEqCurve,
  formatPremium,
  knobOf,
  paramDef,
  paramPos,
  portico5033Response,
  premiumName,
  premiumTypeLine,
  premiumUnitList,
  pressPremium,
  recallPremium,
  snapshotPremium,
  turnPremium,
  PREMIUM_KNOBS,
  type PremiumParams,
  type PremiumRef,
  type PremiumSnapshot,
} from '../../../model/premium'
import { pressCue } from '../../../model/monitor'
import type { ConsoleState } from '../../../model/console'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { RackChSelect } from '../RackScreen'
import { openPremiumUnit, premiumRow } from '../rackUi'
import { LibraryWindow } from './LibraryWindow'
import { ConfirmDialog } from './Window'
import { useDynEqDb, useRackMeterDb } from '../../meters'
import { closeProcLibrary, openProcLibrary } from './libraryActions'

interface Ctx {
  type: PremiumType
  ref: PremiumRef
  u: PremiumParams
  stereo: boolean
  assist: boolean
  /** The OTHER cue now (Dynamic EQ SIDECHAIN CUE lights from it). */
  cue?: { id: string; d: 0 | 1 } | null
}

/** Is band b's SIDECHAIN CUE the cue now (RM p150)? */
const scCueOn = (ctx: Ctx, b: 1 | 2) => ctx.cue?.id === `PR${ctx.ref.n}SC${b}` && ctx.cue.d === ctx.ref.u

function patchLabel(src: string | undefined | null): string {
  if (!src) return 'NO ASSIGN'
  const m = /^INS([12]):(.+)$/.exec(src)
  return `${m ? `INS${m[1]} ` : ''}${channelLabel(m ? m[2] : src)}`
}

const editUnit = (ref: PremiumRef, fn: (u: PremiumParams, type: PremiumType) => void) =>
  useStore.getState().editConsole((x) => {
    const r = x.racks.premium[ref.n - 1]
    if (r.module !== 'BLANK') fn(r.units[ref.u], r.module)
  })

/** A processor knob: its ASSIST number (red when selected) and the multifunction turn handler. */
function PrKnob(props: { ctx: Ctx; name: string; skin: string; size?: number; caption?: ReactNode; value?: boolean; scale?: [string, string] }) {
  const { ctx, name } = props
  const def = paramDef(ctx.type, name)
  const k = knobOf(ctx.type, name)
  const row = premiumRow(k?.group ?? 0)
  const turn = (d: number, fine: boolean) => editUnit(ctx.ref, (u, t) => turnPremium(t, u, name, d, fine))
  const f = k ? knobFocus(row, `${row}@${k.knob}`, undefined, turn) : null
  const angle = def ? -135 + 270 * paramPos(def.spec, ctx.u[name] ?? def.def) : 0
  const size = props.size ?? 34
  return (
    <div className="prk-wrap" onClick={f?.onPress}>
      {props.caption !== undefined && <div className="prk-caption">{props.caption}</div>}
      <div className="prk-holder">
        {ctx.assist && f?.assigned && k && <span className={`prk-num ${f.selected ? 'sel' : ''}`}>{k.knob + 1}</span>}
        <div className={`prk prk-${props.skin}`} style={{ width: size, height: size }}>
          <div className="prk-pointer" style={{ transform: `rotate(${angle}deg)` }} />
        </div>
      </div>
      {props.scale && (
        <div className="prk-scale">
          <span>{props.scale[0]}</span>
          <span>{props.scale[1]}</span>
        </div>
      )}
      {props.value && <div className="prk-value">{formatPremium(ctx.type, ctx.u, name)}</div>}
    </div>
  )
}

/** ON/OFF parameter shown as a lamp button (IN, FB, LMF IN …). */
function Lamp({ ctx, name, label, color = 'green' }: { ctx: Ctx; name: string; label?: string; color?: string }) {
  const on = ctx.u[name] === 'ON'
  return (
    <div className="pr-lamp-wrap" onClick={() => editUnit(ctx.ref, (u, t) => pressPremium(t, u, name))}>
      {label && <span className="pr-lamp-label">{label}</span>}
      <span className={`pr-lamp pr-lamp-${color} ${on ? 'on' : ''}`} />
    </div>
  )
}

/** Toggle switch: up = first position given (EQ-1A IN, Buss Comp 369 switches). */
function Toggle({ ctx, name, up, labels }: { ctx: Ctx; name: string; up: string; labels?: [string, string] }) {
  const isUp = ctx.u[name] === up
  return (
    <div className="pr-toggle-wrap" onClick={() => editUnit(ctx.ref, (u, t) => pressPremium(t, u, name))}>
      {labels && <span className="pr-toggle-label">{labels[0]}</span>}
      <div className={`pr-toggle ${isUp ? 'up' : 'down'}`}>
        <span />
      </div>
      {labels && <span className="pr-toggle-label">{labels[1]}</span>}
    </div>
  )
}

/** Buttons that pick one value of a list parameter. */
function Choice({ ctx, name, values, labels, className }: { ctx: Ctx; name: string; values: string[]; labels?: ReactNode[]; className?: string }) {
  return (
    <div className={`pr-choice ${className ?? ''}`}>
      {values.map((v, i) => (
        <button key={v} type="button" className={`pr-btn ${ctx.u[name] === v ? 'on' : ''}`} onClick={() => editUnit(ctx.ref, (u, t) => pressPremium(t, u, name, v))}>
          {labels?.[i] ?? v}
        </button>
      ))}
    </div>
  )
}

/** What a meter shows: the unit's gain reduction, or its input or output level (VU: 0 VU = -18 dBFS + offset, RM p148). */
interface MeterSrc {
  ctx: Ctx
  /** Rack side: the unit's own in DUAL mounting, 0 or 1 in STEREO. */
  side?: 0 | 1
  what: 'gr' | 'in' | 'out'
  offset?: number
}

function useUnitMeter(src: MeterSrc | undefined): number | undefined {
  const side = src ? (src.ctx.stereo ? (src.side ?? 0) : src.ctx.ref.u) : 0
  const db = useRackMeterDb('premium', src?.ctx.ref.n ?? 1, side, src?.what ?? 'gr')
  if (!src) return undefined
  return src.what === 'gr' ? db : db + 18 - (src.offset ?? 0)
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

/** Analog VU or gain reduction meter (premiumDsp.ts through rackDsp.ts takeMeters); at rest without a source. */
function Vu({ label, gr, src }: { label?: string; gr?: boolean; src?: MeterSrc }) {
  const v = useUnitMeter(src)
  // GR: 0 to 20 dB across the scale; VU: -20 to +3 VU
  const pos = v === undefined ? 0 : gr ? clamp01(-v / 20) : clamp01((v + 20) / 23)
  return (
    <div className={`pr-vu ${gr ? 'gr' : ''}`}>
      <div className="pr-vu-scale">{gr ? '0  4  8  12  16  20' : '-20 -10 -7 -5 -3 0 +3'}</div>
      <div className="pr-vu-needle" style={{ transform: `rotate(${-50 + 100 * pos}deg)` }} />
      {label && <div className="pr-vu-label">{label}</div>}
    </div>
  )
}

/** LED bar meter (Portico5043 INPUT -22 … 0 dBFS / GAIN REDUCTION 0 … 22 dB). */
function LedBar({ marks, src }: { marks: string; src?: MeterSrc }) {
  const v = useUnitMeter(src)
  const fill = v === undefined ? 0 : src?.what === 'gr' ? clamp01(-v / 22) : clamp01((v - 18 + 22) / 22)
  return (
    <div className="pr-led">
      <div className="pr-led-marks">{marks}</div>
      <div className="pr-led-bar">
        <div className="pr-led-fill" style={{ width: `${fill * 100}%` }} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Processor panels
// ---------------------------------------------------------------------------

const GW = 600
const GH = 150
const gx = (f: number) => (Math.log10(f / 20) / 3) * GW
const gy = (db: number, range: number) => GH / 2 - (db / range) * (GH / 2 - 6)

function FreqGrid({ range, marks }: { range: number; marks: number[] }) {
  return (
    <>
      {marks.map((db) => (
        <line key={db} x1={0} x2={GW} y1={gy(db, range)} y2={gy(db, range)} className={db === 0 ? 'geq-zero' : 'geq-grid'} />
      ))}
      {[50, 100, 200, 500, 1000, 2000, 5000, 10000].map((f) => (
        <line key={f} x1={gx(f)} x2={gx(f)} y1={0} y2={GH} className="geq-grid" />
      ))}
    </>
  )
}

function Portico5033({ ctx }: { ctx: Ctx }) {
  const u = ctx.u
  const pts: string[] = []
  for (let i = 0; i <= 160; i++) {
    const f = 20 * Math.pow(1000, i / 160)
    pts.push(`${gx(f).toFixed(1)},${gy(Math.max(-14, Math.min(14, portico5033Response(u, f))), 14).toFixed(1)}`)
  }
  const dots: [string, string, string][] = [
    ['LF', 'LF FREQ', 'LF GAIN'],
    ['LMF', 'LMF FREQ', 'LMF GAIN'],
    ['MF', 'MF FREQ', 'MF GAIN'],
    ['HMF', 'HMF FREQ', 'HMF GAIN'],
    ['HF', 'HF FREQ', 'HF GAIN'],
  ]
  const k = (name: string, skin = 'navy', size = 30) => <PrKnob ctx={ctx} name={name} skin={skin} size={size} />
  return (
    <div className="pr-5033">
      <svg className="pr-graph" viewBox={`0 0 ${GW} ${GH}`} preserveAspectRatio="none">
        <FreqGrid range={14} marks={[12, 6, 0, -6, -12]} />
        <polyline points={pts.join(' ')} className="pr-curve" />
        {dots.map(([l, f, g], i) => (
          <g key={l} className={`pr-dot pr-dot-${i}`}>
            <circle cx={gx(Number(u[f]))} cy={gy(Number(u[g]), 14)} r={4} />
            <text x={gx(Number(u[f]))} y={gy(Number(u[g]), 14) - 7}>
              {l}
            </text>
          </g>
        ))}
      </svg>
      <div className="pr-panel pr-portico pr-5033-panel">
        <div className="pr-col">
          <span className="pr-cap">ALL BYPASS</span>
          <Lamp ctx={ctx} name="ALL BYPASS" color="dark" />
          <div className="pr-brand">
            <b>5033</b>
            <small>Portico Series 5Band Equalizer</small>
          </div>
          <PrKnob ctx={ctx} name="TRIM" skin="red" size={42} caption="TRIM" />
        </div>
        <div className="pr-col pr-sect">
          <span className="pr-cap">LF</span>
          {k('LF FREQ')}
          <PrKnob ctx={ctx} name="LF GAIN" skin="white" size={36} />
        </div>
        <div className="pr-col pr-sect">
          <div className="pr-row">
            {k('LMF Q')}
            <Lamp ctx={ctx} name="LMF IN" label="LMF IN" color="amber" />
            {k('LMF FREQ')}
          </div>
          <PrKnob ctx={ctx} name="LMF GAIN" skin="white" size={36} />
        </div>
        <div className="pr-col pr-sect">
          <span className="pr-cap">MF</span>
          <PrKnob ctx={ctx} name="MF GAIN" skin="white" size={36} />
          <div className="pr-row">
            {k('MF Q')}
            <Lamp ctx={ctx} name="MF IN" label="MF IN" color="amber" />
            {k('MF FREQ')}
          </div>
        </div>
        <div className="pr-col pr-sect">
          <div className="pr-row">
            {k('HMF Q')}
            <Lamp ctx={ctx} name="HMF IN" label="HMF IN" color="amber" />
            {k('HMF FREQ')}
          </div>
          <PrKnob ctx={ctx} name="HMF GAIN" skin="white" size={36} />
        </div>
        <div className="pr-col pr-sect">
          <span className="pr-cap">HF</span>
          {k('HF FREQ')}
          <div className="pr-row">
            <PrKnob ctx={ctx} name="HF GAIN" skin="white" size={36} />
            <Lamp ctx={ctx} name="LF/HF IN" label="LF/HF IN" />
          </div>
        </div>
      </div>
    </div>
  )
}

function Portico5043({ ctx }: { ctx: Ctx }) {
  return (
    <div className="pr-panel pr-portico pr-5043">
      <div className="pr-row pr-5043-top">
        <Lamp ctx={ctx} name="IN" label="IN" />
        <div className="pr-col">
          <span className="pr-cap">INPUT</span>
          {(ctx.stereo ? [0, 1] : [0]).map((i) => (
            <LedBar key={i} marks="-22 -18 -14 -10 -6 -4 -2 0" src={{ ctx, side: i as 0 | 1, what: 'in' }} />
          ))}
        </div>
        <Lamp ctx={ctx} name="FB" label="FB" />
        <div className="pr-col">
          <span className="pr-cap">GAIN REDUCTION</span>
          <LedBar marks="22 18 14 10 6 4 2 0" src={{ ctx, what: 'gr' }} />
        </div>
      </div>
      <div className="pr-row pr-5043-knobs">
        <div className="pr-brand">
          <b>5043</b>
          <small>Portico Series Compressor</small>
        </div>
        <PrKnob ctx={ctx} name="THRESHOLD" skin="navy" size={42} caption="THRESHOLD" scale={['-50', '0dB']} />
        <PrKnob ctx={ctx} name="RATIO" skin="white" size={38} caption="RATIO" scale={['1.1:1', 'LIMIT']} />
        <PrKnob ctx={ctx} name="ATTACK" skin="white" size={38} caption="ATTACK" scale={['20ms', '75']} />
        <PrKnob ctx={ctx} name="RELEASE" skin="white" size={38} caption="RELEASE" scale={['100ms', '2.5s']} />
        <PrKnob ctx={ctx} name="GAIN" skin="red" size={42} caption="GAIN" scale={['-6', '20']} />
      </div>
    </div>
  )
}

function U76({ ctx }: { ctx: Ctx }) {
  return (
    <div className="pr-panel pr-u76">
      <PrKnob ctx={ctx} name="INPUT" skin="chrome" size={54} caption="INPUT" scale={['∞', '0']} />
      <div className="pr-col">
        <PrKnob ctx={ctx} name="ATTACK" skin="chrome" size={28} caption="ATTACK" scale={['1', '7']} />
        <PrKnob ctx={ctx} name="RELEASE" skin="chrome" size={28} caption="RELEASE" scale={['1', '7']} />
      </div>
      <div className="pr-col">
        <span className="pr-cap">RATIO</span>
        <U76Buttons ctx={ctx} name="RATIO" values={['ALL', '20', '12', '8', '4']} />
      </div>
      <div className="pr-col pr-u76-mid">
        {/* METER: GR, or the output with 0 VU at -18 dBFS +4 / +8 dB; OFF rests (RM p148 5) */}
        <Vu gr={ctx.u.METER === 'GR'} src={ctx.u.METER === 'OFF' ? undefined : ctx.u.METER === 'GR' ? { ctx, what: 'gr' } : { ctx, what: 'out', offset: ctx.u.METER === '+8' ? 8 : 4 }} />
        <span className="pr-u76-name">U76 LIMITING AMPLIFIER</span>
      </div>
      <div className="pr-col">
        <span className="pr-cap">METER</span>
        <U76Buttons ctx={ctx} name="METER" values={['GR', '+8', '+4', 'OFF']} />
      </div>
      <PrKnob ctx={ctx} name="OUTPUT" skin="chrome" size={54} caption="OUTPUT" scale={['∞', '0']} />
    </div>
  )
}

/** U76 RATIO / METER buttons; turning their multifunction knob steps through them too. */
function U76Buttons({ ctx, name, values }: { ctx: Ctx; name: string; values: string[] }) {
  const k = knobOf(ctx.type, name)
  const row = premiumRow(k?.group ?? 0)
  const f = k ? knobFocus(row, `${row}@${k.knob}`, undefined, (d, fine) => editUnit(ctx.ref, (u, t) => turnPremium(t, u, name, d, fine))) : null
  return (
    <div className="pr-holder pr-u76-btns">
      {ctx.assist && f?.assigned && k && <span className={`prk-num ${f.selected ? 'sel' : ''}`}>{k.knob + 1}</span>}
      {values.map((v) => (
        <div key={v} className="pr-u76-btn-row">
          <span>{v}</span>
          <button
            type="button"
            className={`pr-u76-btn ${ctx.u[name] === v ? 'on' : ''}`}
            onClick={() => {
              f?.onPress()
              editUnit(ctx.ref, (u, t) => pressPremium(t, u, name, v))
            }}
          />
        </div>
      ))}
    </div>
  )
}

function Opt2A({ ctx }: { ctx: Ctx }) {
  return (
    <div className="pr-panel pr-opt">
      <div className="pr-opt-brand">
        LEVELING AMPLIFIER
        <br />
        MODEL OPT-2A
      </div>
      <PrKnob ctx={ctx} name="GAIN" skin="black" size={50} caption="GAIN" />
      <PrKnob ctx={ctx} name="PEAK REDUCTION" skin="black" size={50} caption="PEAK REDUCTION" />
      <Vu
        label="VU LEVEL INDICATOR"
        gr={ctx.u['METER SELECT'] === 'GAIN REDUCTION'}
        src={ctx.u['METER SELECT'] === 'GAIN REDUCTION' ? { ctx, what: 'gr' } : { ctx, what: 'out', offset: ctx.u['METER SELECT'] === 'OUTPUT+10' ? 10 : 4 }}
      />
      <PrKnob ctx={ctx} name="RATIO" skin="black" size={50} caption="RATIO" />
      <PrKnob ctx={ctx} name="METER SELECT" skin="black" size={40} caption={<>GAIN REDUCTION<br />OUTPUT+10 · OUTPUT+4</>} />
    </div>
  )
}

function Eq1A({ ctx }: { ctx: Ctx }) {
  return (
    <div className="pr-panel pr-eq1a">
      <div className="pr-row">
        <div className="pr-opt-brand">
          PROGRAM
          <br />
          EQUALIZER
          <br />
          EQ-1A
        </div>
        <PrKnob ctx={ctx} name="LOW BOOST" skin="black" size={46} caption="BOOST" />
        <PrKnob ctx={ctx} name="LOW ATTEN" skin="black" size={46} caption="ATTEN" />
        <PrKnob ctx={ctx} name="HIGH BOOST" skin="black" size={46} caption="BOOST" />
        <PrKnob ctx={ctx} name="HIGH ATTEN" skin="black" size={46} caption="ATTEN" />
        <PrKnob ctx={ctx} name="ATTEN SEL" skin="bar" size={34} caption="ATTEN SEL" scale={['5', '20']} />
      </div>
      <div className="pr-row">
        <Toggle ctx={ctx} name="IN" up="ON" labels={['IN', '']} />
        <PrKnob ctx={ctx} name="LOW FREQUENCY" skin="bar" size={34} caption="LOW FREQUENCY" scale={['20', '100']} />
        <PrKnob ctx={ctx} name="BAND WIDTH" skin="black" size={46} caption="BAND WIDTH" scale={['SHARP', 'BROAD']} />
        <PrKnob ctx={ctx} name="HIGH FREQUENCY" skin="bar" size={34} caption="HIGH FREQUENCY" scale={['3', '16']} />
        <span className={`pr-lamp pr-lamp-red ${ctx.u.IN === 'ON' ? 'on' : ''}`} />
      </div>
    </div>
  )
}

function DynamicEq({ ctx }: { ctx: Ctx }) {
  const u = ctx.u
  const side = ctx.stereo ? 0 : ctx.ref.u
  // the bands' gains now, from the mixer: the moving curve (RM p150 C)
  const live = [useDynEqDb(ctx.ref.n, side, 1), useDynEqDb(ctx.ref.n, side, 2)]
  const curves = ([1, 2] as const).map((b) => {
    const sc = scCueOn(ctx, b) || u[`${b} SC LISTEN`] === 'ON'
    const pts: string[] = []
    for (let i = 0; i <= 160; i++) {
      const f = 20 * Math.pow(1000, i / 160)
      pts.push(`${gx(f).toFixed(1)},${gy(dynEqCurve(u, b, f, sc, u[`${b} ON`] === 'ON' ? live[b - 1] : 0), 20).toFixed(1)}`)
    }
    return { b, sc, pts: pts.join(' ') }
  })
  return (
    <div className="pr-dyneq">
      <div className="pr-dyneq-title">DYNAMIC EQ</div>
      <svg className="pr-graph" viewBox={`0 0 ${GW} ${GH}`} preserveAspectRatio="none">
        <FreqGrid range={20} marks={[9, 6, 0, -6, -12, -18]} />
        {curves.map((c) => (
          <polyline key={c.b} points={c.pts} className={`pr-curve pr-dyn-${c.b} ${u[`${c.b} ON`] === 'ON' ? '' : 'off'}`} />
        ))}
      </svg>
      <div className="pr-dyneq-bands">
        {([1, 2] as const).map((b) => (
          <DynBand key={b} ctx={ctx} b={b} />
        ))}
      </div>
    </div>
  )
}

function DynBand({ ctx, b }: { ctx: Ctx; b: 1 | 2 }) {
  const n = (s: string) => `${b} ${s}`
  const press = (name: string) => () => editUnit(ctx.ref, (u, t) => pressPremium(t, u, name))
  return (
    <div className={`pr-dynband pr-dynband-${b}`}>
      <button type="button" className={`pr-power ${ctx.u[n('ON')] === 'ON' ? 'on' : ''}`} onClick={press(n('ON'))}>
        ⏻
      </button>
      <div className="pr-dyn-left">
        <span className="pr-cap">FILTER TYPE</span>
        <Choice ctx={ctx} name={n('TYPE')} values={['Low Shelf', 'Bell', 'Hi Shelf']} labels={['⊐', '⌒', '⊏']} className="pr-ftype" />
        <div className="pr-row">
          <PrKnob ctx={ctx} name={n('Q')} skin={`dyn${b}`} size={30} caption="Q" value />
          <PrKnob ctx={ctx} name={n('FREQUENCY')} skin={`dyn${b}`} size={30} caption="FREQUENCY" value />
        </div>
        <span className="pr-cap">ATTACK/RELEASE</span>
        <Choice ctx={ctx} name={n('ATK/REL')} values={['FAST', 'SLOW', 'AUTO']} />
        <span className="pr-cap">MODE</span>
        <Choice ctx={ctx} name={n('MODE')} values={['BELOW', 'ABOVE']} />
      </div>
      <div className="pr-dyn-mid">
        <span className="pr-cap">SIDECHAIN</span>
        <button type="button" className={`pr-btn ${ctx.u[n('SC LISTEN')] === 'ON' ? 'on' : ''}`} onClick={press(n('SC LISTEN'))}>
          LISTEN
        </button>
        <span className="pr-cap">IN-THRESH</span>
        <div className="pr-hbar" />
        <span className="pr-cap">SIDECHAIN</span>
        <button type="button" className={`pr-btn ${scCueOn(ctx, b) ? 'on' : ''}`} aria-label={`SIDECHAIN CUE ${b}`}
          onClick={() => useStore.getState().editMonitor((x) => pressCue(x, ['OTHER'], { id: `PR${ctx.ref.n}SC${b}`, d: ctx.ref.u }))}>
          CUE
        </button>
        <div className="pr-row">
          <PrKnob ctx={ctx} name={n('RATIO')} skin={`dyn${b}`} size={34} caption="RATIO" scale={['CUT', 'BOOST']} value />
          <PrKnob ctx={ctx} name={n('THRESHOLD')} skin={`dyn${b}`} size={34} caption="THRESHOLD" value />
        </div>
      </div>
      <div className="pr-vbar" title="EQ GAIN" />
    </div>
  )
}

function BussComp({ ctx }: { ctx: Ctx }) {
  const k = (name: string, caption: string, scale: [string, string]) => <PrKnob ctx={ctx} name={name} skin="teal" size={38} caption={caption} scale={scale} />
  return (
    <div className="pr-panel pr-buss">
      <div className="pr-buss-title">Buss Comp 369</div>
      <div className="pr-buss-grid">
        <div className="pr-buss-box">
          {k('INPUT ADJUST', 'input adjust', ['-15', '15'])}
        </div>
        {ctx.stereo && (
          <div className="pr-buss-box">
            <span className="pr-cap">link</span>
            <Toggle ctx={ctx} name="LINK" up="OFF" labels={['', 'in']} />
          </div>
        )}
        <div className="pr-buss-box pr-buss-wide">
          <div className="pr-col">
            <span className="pr-cap">compress</span>
            <Toggle ctx={ctx} name="COMP IN" up="OFF" labels={['', 'in']} />
          </div>
          {k('COMP THRESHOLD', 'threshold dBFS', ['-40', '-5'])}
          {k('COMP RECOVERY', 'recovery ms', ['100', 'a2'])}
          {k('COMP GAIN', 'gain', ['0', '20'])}
          {k('COMP RATIO', 'ratio', ['1.5:1', '6:1'])}
        </div>
      </div>
      <div className="pr-buss-grid">
        <div className="pr-buss-box pr-buss-meters">
          {ctx.stereo ? (
            <>
              <div className="pr-col">
                <span className="pr-cap">meter</span>
                <Choice ctx={ctx} name="METER" values={['GR', 'IN', 'OUT']} labels={['gr', 'in', 'out']} className="pr-vert" />
              </div>
              {/* the meters switch their design with METER: VU / GR / VU (RM p152 8) */}
              {([0, 1] as const).map((i) => (
                <Vu key={i} gr={ctx.u.METER === 'GR'} label={ctx.u.METER === 'GR' ? `gain reduction ${i + 1}` : `vu meter ${i + 1}`} src={{ ctx, side: i, what: ctx.u.METER === 'GR' ? 'gr' : ctx.u.METER === 'IN' ? 'in' : 'out' }} />
              ))}
            </>
          ) : (
            <>
              <div className="pr-col">
                <span className="pr-cap">vu</span>
                <Toggle ctx={ctx} name="VU" up="IN" labels={['in', 'out']} />
              </div>
              <Vu label="vu meter" src={{ ctx, what: ctx.u.VU === 'OUT' ? 'out' : 'in' }} />
              <Vu gr label="gain reduction" src={{ ctx, what: 'gr' }} />
            </>
          )}
        </div>
        <div className="pr-buss-box pr-buss-wide">
          <div className="pr-col">
            <span className="pr-cap">limit</span>
            <Toggle ctx={ctx} name="LIMIT IN" up="OFF" labels={['', 'in']} />
          </div>
          <div className="pr-col">
            <span className="pr-cap">attack</span>
            <Toggle ctx={ctx} name="LIMIT ATTACK" up="FAST" labels={['fast', 'slow']} />
          </div>
          {k('LIMIT THRESHOLD', 'threshold dBFS', ['-16', '-5'])}
          {k('LIMIT RECOVERY', 'recovery ms', ['50', 'a2'])}
        </div>
      </div>
    </div>
  )
}

function Panel({ ctx }: { ctx: Ctx }) {
  switch (ctx.type) {
    case 'Portico5033':
      return <Portico5033 ctx={ctx} />
    case 'Portico5043':
      return <Portico5043 ctx={ctx} />
    case 'U76':
      return <U76 ctx={ctx} />
    case 'Opt-2A':
      return <Opt2A ctx={ctx} />
    case 'EQ-1A':
      return <Eq1A ctx={ctx} />
    case 'Dynamic EQ':
      return <DynamicEq ctx={ctx} />
    case 'Buss Comp 369':
      return <BussComp ctx={ctx} />
  }
}

/**
 * Multifunction knob access field (RM p146 4): name and value of the parameters on knobs 1-8.
 * Pressing a cell selects that knob. TODO(verify) its look; the screenshots crop it.
 */
function AccessField({ ctx, focus }: { ctx: Ctx; focus: string | null }) {
  const m = focus && /^pr:(\d+)$/.exec(focus)
  const group = m ? Number(m[1]) : null
  const names = group !== null ? (PREMIUM_KNOBS[ctx.type][group] ?? []) : []
  const { editSurface } = useStore.getState()
  return (
    <div className="pr-access">
      {Array.from({ length: 8 }, (_, i) => {
        const name = names[i] ?? null
        return (
          <div
            key={i}
            className={`pr-access-cell ${name ? '' : 'empty'}`}
            onClick={() => name && group !== null && editSurface((s) => void ((s.overviewFocus = premiumRow(group)), (s.focusKnob = `${premiumRow(group)}@${i}`)))}
          >
            <span className="pr-access-name">{name ?? ''}</span>
            <span className="pr-access-value">{name ? formatPremium(ctx.type, ctx.u, name) : ''}</span>
          </div>
        )
      })}
    </div>
  )
}

export function PremiumEditWindow() {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  const buffer = useStore((s) => s.surface.premiumBuffer)
  const assist = useStore((s) => s.surface.premiumAssist)
  const rackSelect = useStore((s) => s.surface.rackSelect)
  const focus = useStore((s) => s.surface.overviewFocus)
  useKnobFocusSubscription()
  if (p?.kind !== 'PREMIUM_EDIT') return null
  const { editPopup, editConsole, editSurface, editMonitor, closePopup } = useStore.getState()
  const ref = p.ref
  const rack = c.racks.premium[ref.n - 1]
  if (rack.module === 'BLANK') return null
  const type = rack.module
  const stereo = rack.mount === 'STEREO'
  const u = rack.units[ref.u]
  const ctx: Ctx = { type, ref, u, stereo, assist, cue: c.monitor.cue.other }
  const set = (fn: (x: Extract<typeof p, { kind: 'PREMIUM_EDIT' }>) => void) => editPopup((x) => x.kind === 'PREMIUM_EDIT' && void fn(x))
  const cueOn = c.monitor.cue.other?.id === `PR${ref.n}` && c.monitor.cue.other.d === ref.u
  const scOn = !!c.monitor.cue.other?.id.startsWith(`PR${ref.n}SC`) && c.monitor.cue.other.d === ref.u
  const step = (d: number) => {
    const all = premiumUnitList(c)
    const i = all.findIndex((t) => t.n === ref.n && t.u === ref.u)
    if (!all.length) return
    // the cue follows the displayed processor. TODO(verify) on a rack change, like EFFECT EDIT
    if (cueOn || scOn) editMonitor((x) => pressCue(x, ['OTHER']))
    openPremiumUnit(all[(i + d + all.length) % all.length])
  }
  const pasteOk = !!buffer && canRecallPremium(c, ref, buffer)
  // a unit's patch buttons: L/R for STEREO, its own side for a DUAL unit (A = L, B = R)
  const sides = stereo ? (['L', 'R'] as const) : ([ref.u === 0 ? 'L' : 'R'] as const)
  const portBtn = (port: string, text: string, side: string) => (
    <div key={port} className="pr-patch-row">
      {stereo && <span className="vr-lr">{side}</span>}
      <button type="button" className="pr-patch" onClick={() => editSurface((s) => void (s.rackSelect = { port, category: -1 }))}>
        {text}
        <span className="sb-popup" />
      </button>
    </div>
  )

  return (
    <div className="window window-yellow pr-win">
      <div className="win-title geq-title">
        <button type="button" className="sb step" onClick={() => step(-1)}>
          –
        </button>
        <div className="geq-title-name pr-title-name">{premiumName(c, ref)}</div>
        <button type="button" className="sb step" onClick={() => step(1)}>
          +
        </button>
        <span className="geq-title-gap" />
        <button type="button" className={`win-tool proc-tool pr-assist ${assist ? 'on' : 'gray'}`} onClick={() => editSurface((s) => void (s.premiumAssist = !s.premiumAssist))}>
          <span className="proc-tool-icon">①</span>ASSIST
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray proc-tool" onClick={() => openProcLibrary(premiumLib(type))}>
          <span className="proc-tool-icon">▭</span>LIBRARY
        </button>
        <button type="button" className="win-tool gray proc-tool" onClick={() => set((x) => void (x.confirm = true))}>
          <span className="proc-tool-icon">▯</span>DEFAULT
        </button>
        <button type="button" className="win-tool gray proc-tool" onClick={() => editSurface((s) => void (s.premiumBuffer = snapshotPremium(c, ref)))}>
          <span className="proc-tool-icon">▤</span>COPY
        </button>
        <button type="button" className="win-tool gray proc-tool" disabled={!pasteOk} onClick={() => buffer && editConsole((x) => void recallPremium(x, ref, buffer))}>
          <span className="proc-tool-icon">▥</span>PASTE
        </button>
        <button
          type="button"
          className="win-tool gray proc-tool"
          disabled={!pasteOk}
          onClick={() => {
            if (!buffer) return
            const current = snapshotPremium(c, ref)
            editConsole((x) => void recallPremium(x, ref, buffer))
            editSurface((s) => void (s.premiumBuffer = current))
          }}
        >
          <span className="proc-tool-icon">⚖</span>COMPARE
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="pr-head">
        <div className="pr-io">
          <span className="pr-io-title">INPUT</span>
          <div className="pr-io-btns">{sides.map((sd) => portBtn(rackIn('premium', ref.n, sd), patchLabel(c.patch.output[rackIn('premium', ref.n, sd)]), sd))}</div>
        </div>
        <div className="pr-namebox">
          <b>{rack.title[ref.u]}</b>
          <span>{premiumTypeLine(type, rack.mount)}</span>
        </div>
        <div className="pr-io">
          <span className="pr-io-title">OUTPUT</span>
          <div className="pr-io-btns">{sides.map((sd) => portBtn(rackOut('premium', ref.n, sd), patchLabel(rackOutputDests(c, rackOut('premium', ref.n, sd))[0]), sd))}</div>
        </div>
        <button type="button" className={`sb pr-bypass ${rack.bypass[ref.u] ? 'lit' : ''}`} onClick={() => editConsole((x) => void (x.racks.premium[ref.n - 1].bypass[ref.u] = !x.racks.premium[ref.n - 1].bypass[ref.u]))}>
          BYPASS
        </button>
        <button type="button" className={`sb pr-cue ${cueOn ? 'lit' : ''}`} onClick={() => editMonitor((x) => pressCue(x, ['OTHER'], { id: `PR${ref.n}`, d: ref.u }))}>
          CUE
        </button>
      </div>
      <div className="win-body pr-body">
        <Panel ctx={ctx} />
      </div>
      <AccessField ctx={ctx} focus={focus} />
      {rackSelect && <RackChSelect />}
      {p.lib && (
        <LibraryWindow
          kind={premiumLib(type)}
          ui={p.lib}
          id=""
          targets={[]}
          single
          snapshot={(): PremiumSnapshot => snapshotPremium(useStore.getState().console, ref)}
          canRecall={(e) => canRecallPremium(useStore.getState().console, ref, e.data as PremiumSnapshot)}
          recall={(e) => editConsole((x: ConsoleState) => void recallPremium(x, ref, e.data as PremiumSnapshot, e.readOnly ? undefined : e.title))}
          onClose={closeProcLibrary}
        />
      )}
      {p.confirm && (
        // DEFAULT asks for confirmation (OM p26). TODO(verify): dialog text
        <ConfirmDialog
          message="Initialize Premium Rack parameters?"
          onOk={() => {
            editConsole((x) => defaultPremium(x, ref))
            set((x) => void (x.confirm = false))
          }}
          onCancel={() => set((x) => void (x.confirm = false))}
        />
      )}
    </div>
  )
}
