// METER screen: INPUT, OUTPUT and RTA tabs (RM p119-122; layout of the RM p119 and p121
// screenshots), with the Centralogic fader display at the bottom (RM p120).
// Input meters follow the real signal chain (meter.ts); output meters show the bus levels the
// audio engine measures (STEREO and MONO since build step 2, MIX and MATRIX since step 4). The RTA
// graph stays empty.

import { useRta } from './rtaUi'
import { useRef, useState, type MouseEvent } from 'react'
import { useStore as useZustand } from 'zustand'
import { processing, useStore } from '../store'
import { rioMeters } from '../../audio/engine'
import { inputChannelLevel, INPUT_METER_POINTS, OUTPUT_METER_POINTS, OVER_DB, RTA_BANDS } from '../../model/meter'
import { FADER_TOP_STEP, formatStep } from '../../model/fader'
import { MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS } from '../../model/ids'
import { assignCentralogicFromMeter, centralogicStrips, type BankMode } from '../../model/surface'
import { sendDestId, sendSlot } from '../../model/buses'
import { assignText } from './monitorUi'
import { ScreenButton } from './widgets'
import { stripName, stripChannel } from '../store'
import { stripLabel } from '../labels'
import { byDevice, useOutputDb, useOutputOver } from '../meters'

/** Peak levels held while PEAK HOLD is on (RM p120). */
const peaks = new Map<string, number>()

/** Level of an input channel at the selected metering point, in whole dB. */
function useInputDb(id: string): number {
  const c = useStore(processing)
  return useZustand(rioMeters, (m) => Math.round(inputChannelLevel(c, id, byDevice(m.inputs), c.meter.inputPoint, m.ports)))
}

const meterPos = (db: number) => (db === -Infinity ? 0 : Math.max(0, Math.min(1, (db + 60) / 60)))

function Bar({ db, peakKey }: { db: number; peakKey?: string }) {
  const hold = useStore((s) => s.console.meter.peakHold)
  let peak = -Infinity
  if (peakKey) {
    if (!hold) peaks.delete(peakKey)
    else peaks.set(peakKey, (peak = Math.max(peaks.get(peakKey) ?? -Infinity, db)))
  }
  return (
    <div className="mt-bar">
      <div className={`mt-fill ${db >= OVER_DB ? 'over' : ''}`} style={{ height: `${meterPos(db) * 100}%` }} />
      {hold && peak > -Infinity && <div className="mt-peak" style={{ bottom: `${meterPos(peak) * 100}%` }} />}
    </div>
  )
}

function InputBar({ id }: { id: string }) {
  return <Bar db={useInputDb(id)} peakKey={id} />
}

/** Output channel at the selected output metering point. */
function OutputBar({ id }: { id: string }) {
  return <Bar db={useOutputDb(id)} peakKey={id} />
}

/** Small fader with its position; gray when the channel is off (RM p120 5). */
function MiniFader({ step, gray, color }: { step: number; gray: boolean; color?: string }) {
  return (
    <div className="mt-fader">
      <div className="mt-track" />
      <div className={`mt-cap ${gray ? 'gray' : ''}`} style={{ bottom: `${(step / FADER_TOP_STEP) * 86}%`, ...(color && !gray ? { background: `var(--cc-${color})` } : {}) }} />
    </div>
  )
}

/**
 * Fader of a channel; with SHOW SEND LEVEL in SENDS ON FADER mode it shows the send to the
 * selected bus in that bus's color (RM p121). Output channels: only MIX → MATRIX sends.
 */
function useFaderView(id: string): { step: number; gray: boolean; color?: string } {
  const c = useStore((s) => s.console)
  const sof = useStore((s) => s.surface.sof)
  const ch = c.channels[id]
  const slot = sof.active && c.meter.showSendLevel ? sendSlot(id, sof.dest) : undefined
  const sendView = slot !== undefined && (id.startsWith('CH') || id.startsWith('STIN') || (id.startsWith('MIX') && sof.dest >= 24))
  if (sendView) {
    const send = ch.sends[slot!]
    return { step: send.level, gray: !send.on || !ch.on, color: c.channels[sendDestId(sof.dest)].color }
  }
  return { step: ch.fader, gray: !ch.on }
}

function ChannelFader({ id }: { id: string }) {
  const v = useFaderView(id)
  return <MiniFader {...v} />
}

function FaderValue({ id }: { id: string }) {
  const v = useFaderView(id)
  return <span>{formatStep(v.step)}</span>
}

function OverLamp({ ids }: { ids: string[] }) {
  const c = useStore(processing)
  const over = useZustand(rioMeters, (m) => ids.some((id) => inputChannelLevel(c, id, byDevice(m.inputs), 'PRE D.GAIN', m.ports) >= OVER_DB))
  return (
    <div className={`mt-over ${over ? 'lit' : ''}`}>
      Σ<br />
      OVER
    </div>
  )
}

function OutputOverLamp({ ids }: { ids: string[] }) {
  const over = useOutputOver(ids)
  return <div className={`mt-over ${over ? 'lit' : ''}`}>OVER</div>
}

const SCALE = ['10', '0', '10', '30', '∞']

/**
 * A group of channels: numbers, meters with the Σ/OVER lamp, faders with scale and values.
 * Pressing the meters assigns the group's bank to the Centralogic section (RM p120 NOTE).
 */
function MeterGroup(props: { title?: string; prefix?: string; labels: string[]; ids: string[]; meters: string[][]; bank?: [BankMode, number]; input: boolean }) {
  const assign = () => props.bank && useStore.getState().editSurface((s) => assignCentralogicFromMeter(s, props.bank![0], props.bank![1]))
  return (
    <div className="mt-group">
      {props.title !== undefined && <div className="mt-gtitle">{props.title || '\u00a0'}</div>}
      <div className="mt-nums">
        {props.prefix && <b className="mt-prefix">{props.prefix}</b>}
        {props.labels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
      <div className="mt-meters" onClick={assign}>
        {props.meters.map((ms, i) => (
          <div key={i} className="mt-chmeter">
            {ms.map((m) => (props.input ? <InputBar key={m} id={m} /> : <OutputBar key={m} id={m} />))}
          </div>
        ))}
        {props.input ? <OverLamp ids={props.meters.flat()} /> : <OutputOverLamp ids={props.meters.flat()} />}
      </div>
      <div className="mt-faders">
        {props.ids.map((id) => (
          <ChannelFader key={id} id={id} />
        ))}
        <div className="mt-scale">
          {SCALE.map((s, i) => (
            <span key={i}>{s}</span>
          ))}
        </div>
      </div>
      <div className="mt-values">
        {props.ids.map((id, i) => (
          <div key={id} className={i % 2 ? 'low' : ''}>
            <FaderValue id={id} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** A meter with a fader that is not a channel: CUE LEVEL and MONITOR FADER (RM p119 screenshot). */
function LevelGroup({ title, labels, ids, step }: { title: string; labels: string[]; ids: string[]; step: number }) {
  return (
    <div className="mt-group small">
      <div className="mt-gtitle">{title}</div>
      <div className="mt-nums">
        {labels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
      <div className="mt-meters">
        {ids.map((id) => (
          <div key={id} className="mt-chmeter">
            <OutputBar id={id} />
          </div>
        ))}
        <div className="mt-over">OVER</div>
      </div>
      <div className="mt-faders">
        <MiniFader step={step} gray={false} />
        <div className="mt-scale">
          {SCALE.map((s, i) => (
            <span key={i}>{s}</span>
          ))}
        </div>
      </div>
      <div className="mt-values">
        <div>
          <span>{formatStep(step)}</span>
        </div>
      </div>
    </div>
  )
}

function InputTab() {
  const groups = Array.from({ length: 9 }, (_, g) => MONO_INPUT_IDS.slice(g * 8, g * 8 + 8))
  const stIds = Array.from({ length: 8 }, (_, i) => `STIN${i + 1}L`)
  return (
    <div className="mt-grid">
      {groups.map((ids, g) => (
        <MeterGroup key={g} labels={ids.map((id) => id.slice(2))} ids={ids} meters={ids.map((id) => [id])} bank={['input', g]} input />
      ))}
      <MeterGroup prefix="ST" labels={['1', '2', '3', '4', '5', '6', '7', '8']} ids={stIds} meters={stIds.map((id) => [id, id.replace(/L$/, 'R')])} bank={['output', 7]} input />
    </div>
  )
}

function OutputTab() {
  const c = useStore((s) => s.console)
  return (
    <div className="mt-out">
      <div className="mt-outrow">
        {[0, 1, 2].map((g) => (
          <MeterGroup key={g} title={g === 1 ? 'MIX' : ''} labels={MIX_IDS.slice(g * 8, g * 8 + 8).map((id) => id.slice(3))} ids={MIX_IDS.slice(g * 8, g * 8 + 8)} meters={MIX_IDS.slice(g * 8, g * 8 + 8).map((id) => [id])} bank={['output', 2 + g]} input={false} />
        ))}
        <MeterGroup title="MATRIX" labels={MATRIX_IDS.map((id) => id.slice(4))} ids={MATRIX_IDS} meters={MATRIX_IDS.map((id) => [id])} bank={['output', 5]} input={false} />
      </div>
      <div className="mt-outrow">
        <MeterGroup title="STEREO/MONO" labels={['L', 'R', 'M']} ids={['STL', 'MONO']} meters={[['STL'], ['STR'], ['MONO']]} bank={['output', 6]} input={false} />
        <LevelGroup title="CUE" labels={['L', 'R']} ids={['CUEL', 'CUER']} step={c.monitor.cue.level} />
        <LevelGroup title="MONITOR" labels={['L', 'R', 'C']} ids={['MONIL', 'MONIR', 'MONIC']} step={c.monitor.monitor.fader} />
      </div>
    </div>
  )
}

const RTA_SOURCES = [...MIX_IDS, ...MATRIX_IDS, 'STL', 'STR', 'MONO', 'LR']

function RtaTab() {
  const c = useStore((s) => s.console)
  const rta = c.meter.rta
  const graph = useRef<HTMLDivElement>(null)
  const [w, h] = [520, 200]
  const edit = (fn: (r: typeof rta) => void) => useStore.getState().editMonitor((x) => fn(x.meter.rta))
  // the selected output channel at POST ON, or the CUE signal with CUE OVERRIDE (RM p121 2, p122 5)
  const levels = useRta(rta.cueOverride ? { cue: true } : { node: rta.source === 'LR' ? ['STL', 'STR'] : rta.source, post: true, postOn: true }, { ballistics: rta.ballistics, speed: rta.speed, hold: rta.hold })
  const x = (f: number) => (Math.log2(f / 20) / Math.log2(1000)) * w
  const y = (db: number) => ((-db) / 66) * h
  // Cross-hair cursor: the frequency and level of the touched point (RM p121 4)
  const touch = (e: MouseEvent) => {
    if (!rta.cursor.on || !graph.current) return
    const r = graph.current.getBoundingClientRect()
    const fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
    const fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    const band = RTA_BANDS.reduce((best, f) => (Math.abs(Math.log2(f) - Math.log2(20 * Math.pow(1000, fx))) < Math.abs(Math.log2(best) - Math.log2(20 * Math.pow(1000, fx))) ? f : best))
    edit((r2) => void (r2.cursor = { on: true, freq: Math.round(band), level: -Math.round(fy * 66) }))
  }
  const label = (id: string) => (id === 'LR' ? ['STEREO', 'L+R'] : id === 'STL' || id === 'STR' ? ['STEREO', c.channels[id].name] : assignText(c, id))
  return (
    <div className="mt-rta">
      <div className="rta-graph-box">
        <div className="rta-cursor">
          <ScreenButton variant="on" on={rta.cursor.on} onPress={() => edit((r) => void (r.cursor.on = !r.cursor.on))}>
            ON
          </ScreenButton>
          <span>CURSOR</span>
          <div>
            <small>FREQ</small>
            <b>{rta.cursor.on ? rta.cursor.freq : '---'}</b>
          </div>
          <div>
            <small>LEVEL</small>
            <b>{rta.cursor.on ? `${rta.cursor.level}dB` : '---'}</b>
          </div>
        </div>
        <div className="rta-graph" ref={graph} onClick={touch}>
          <svg width={w} height={h}>
            {[0, -6, -12, -18, -30, -40, -50, -60].map((db) => (
              <g key={db}>
                <line x1={0} x2={w} y1={y(db)} y2={y(db)} className="rta-grid" />
                <text x={-4} y={y(db) + 3} className="rta-label" textAnchor="end">
                  {db === 0 ? 'OVER' : db}
                </text>
              </g>
            ))}
            {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map((f) => (
              <g key={f}>
                <line x1={x(f)} x2={x(f)} y1={0} y2={h} className="rta-grid" />
                <text x={x(f)} y={h + 12} className="rta-label" textAnchor="middle">
                  {f >= 1000 ? `${f / 1000}k` : f}
                </text>
              </g>
            ))}
            {/* 61 bands from 0 dB (OVER) down to -66 dB (RM p121 1, 3) */}
            {RTA_BANDS.map((f, i) => {
              const v = levels[i] ?? -Infinity
              const top = v > -66 ? Math.max(0, y(Math.min(0, v))) : h - 1
              return <rect key={f} x={x(f) - 3} y={top} width={6} height={Math.max(1, h - top)} className={v >= 0 ? 'rta-bar over' : 'rta-bar'} />
            })}
            {rta.cursor.on && (
              <>
                <line x1={x(rta.cursor.freq)} x2={x(rta.cursor.freq)} y1={0} y2={h} className="rta-cross" />
                <line x1={0} x2={w} y1={y(rta.cursor.level)} y2={y(rta.cursor.level)} className="rta-cross" />
              </>
            )}
          </svg>
        </div>
      </div>
      <div className="rta-side">
        <span>CUE OVERRIDE</span>
        <ScreenButton variant="on" on={rta.cueOverride} onPress={() => edit((r) => void (r.cueOverride = !r.cueOverride))}>
          ON
        </ScreenButton>
        <span>BALLISTICS</span>
        <ScreenButton variant="on" on={rta.ballistics} onPress={() => edit((r) => void (r.ballistics = !r.ballistics))}>
          ON
        </ScreenButton>
        {(['FAST', 'SLOW'] as const).map((sp) => (
          <ScreenButton key={sp} variant="on" on={rta.speed === sp} onPress={() => edit((r) => void (r.speed = sp))}>
            {sp}
          </ScreenButton>
        ))}
      </div>
      <div className="rta-sources">
        <div className="mon-agrid-sub">MIX</div>
        <div className="mon-agrid-rows">
          {MIX_IDS.map((id) => (
            <RtaSource key={id} label={label(id) as [string, string]} on={rta.source === id} onPress={() => edit((r) => void (r.source = id))} />
          ))}
        </div>
        <div className="mon-agrid-sub">MATRIX</div>
        <div className="mon-agrid-rows">
          {MATRIX_IDS.map((id) => (
            <RtaSource key={id} label={label(id) as [string, string]} on={rta.source === id} onPress={() => edit((r) => void (r.source = id))} />
          ))}
        </div>
        <div className="mon-agrid-sub">STEREO/MONO</div>
        <div className="rta-last">
          {RTA_SOURCES.slice(32).map((id) => (
            <RtaSource key={id} label={label(id) as [string, string]} on={rta.source === id} onPress={() => edit((r) => void (r.source = id))} />
          ))}
          <div className="rta-hold">
            <span>HOLD</span>
            <ScreenButton variant="on" on={rta.hold} onPress={() => edit((r) => void (r.hold = !r.hold))}>
              HOLD
            </ScreenButton>
          </div>
        </div>
      </div>
    </div>
  )
}

function RtaSource({ label, on, onPress }: { label: [string, string]; on: boolean; onPress: () => void }) {
  return (
    <button type="button" className={`mon-assign rta-src ${on ? 'sel' : ''}`} onClick={onPress}>
      <small>{label[0]}</small>
      <span>{label[1]}</span>
    </button>
  )
}

/** Centralogic fader display: channels on the Centralogic faders and their levels (RM p120). */
function CentralogicDisplay() {
  const c = useStore((s) => s.console)
  const bank = useStore((s) => s.surface.centralogic.faderBank)
  return (
    <div className="mt-cl">
      {centralogicStrips(bank).map((t, i) => {
        const ch = stripChannel(c, t)
        const dca = t.startsWith('DCA') ? c.dcas[Number(t.slice(3)) - 1] : undefined
        const step = ch?.fader ?? dca?.fader
        return (
          <div key={i} className={`mt-cl-cell ${ch ? `cn-${ch.color}` : ''}`}>
            <div className="mt-cl-name">
              <b>{t ? stripName(c, t) : ''}</b>
              <small>{t ? stripLabel(t) : ''}</small>
            </div>
            <div className="mt-cl-val">{step === undefined ? '' : `${formatStep(step)} dB`}</div>
          </div>
        )
      })}
    </div>
  )
}

export function MeterScreen() {
  const [tab, setTab] = useState<'input' | 'output' | 'rta'>('input')
  const m = useStore((s) => s.console.meter)
  const edit = (fn: (x: typeof m) => void) => useStore.getState().editMonitor((c) => fn(c.meter))
  return (
    <div className="mt-screen">
      <div className="mt-head" data-pages="screen">
        <span>METER</span>
        {(['input', 'output', 'rta'] as const).map((t) => (
          <button key={t} type="button" className={`mt-tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>
            {t.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="mt-body">
        {tab === 'input' && <InputTab />}
        {tab === 'output' && <OutputTab />}
        {tab === 'rta' && <RtaTab />}
        {tab !== 'rta' && (
          <div className="mt-controls">
            <div className="mon-box mt-points">
              <span>METERING POINT</span>
              <div>
                {(tab === 'input' ? INPUT_METER_POINTS : OUTPUT_METER_POINTS).map((pt) => (
                  <ScreenButton
                    key={pt}
                    variant="on"
                    on={tab === 'input' ? m.inputPoint === pt : m.outputPoint === pt}
                    onPress={() => edit((x) => void (tab === 'input' ? (x.inputPoint = pt as typeof x.inputPoint) : (x.outputPoint = pt as typeof x.outputPoint)))}
                  >
                    {pt.replace(' ', '\n')}
                  </ScreenButton>
                ))}
              </div>
            </div>
            <div className="mon-box">
              <span>
                SHOW
                <br />
                SEND LEVEL
              </span>
              <ScreenButton variant="on" on={m.showSendLevel} onPress={() => edit((x) => void (x.showSendLevel = !x.showSendLevel))}>
                ON
              </ScreenButton>
            </div>
            <div className="mon-box">
              <span>PEAK HOLD</span>
              <ScreenButton variant="on" on={m.peakHold} onPress={() => edit((x) => void (x.peakHold = !x.peakHold))}>
                PEAK
                <br />
                HOLD
              </ScreenButton>
            </div>
          </div>
        )}
      </div>
      <CentralogicDisplay />
    </div>
  )
}
