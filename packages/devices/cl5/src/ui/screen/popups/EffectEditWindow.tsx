// EFFECT EDIT window (RM p140-141; layout of the RM p140 screenshot) and the EFFECT TYPE window
// (RM p140 screenshot). Parameters are turned with the multifunction knobs: pressing a knob
// assigns its row (RM p141 8). The mixer makes the sound (model/rackEffect.ts).

import { useStore } from '../../store'
import { channelLabel } from '../../../model/ids'
import {
  createEffect,
  EFFECT_TYPES,
  effectAllowed,
  effectLayout,
  effectParams,
  effectType,
  flatEq601,
  formatParam,
  hasTempo,
  MIX_BAL_SPEC,
  setTempo,
  specialParams,
  turnEffectParam,
  turnParam,
  type EffectParam,
  type ParamSpec,
  type ParamValue,
} from '../../../model/effect'
import { rackIn, rackOut, rackOutputDests, setEffectType } from '../../../model/rack'
import { pressCue } from '../../../model/monitor'
import { recallEffect, type EffectSnapshot } from '../../../model/library'
import type { ConsoleState } from '../../../model/console'
import { ScreenKnob } from '../widgets'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { RackChSelect } from '../RackScreen'
import { RackMeters } from '../RackMeters'
import { LibraryWindow } from './LibraryWindow'
import { ConfirmDialog } from './Window'
import { closeProcLibrary, openProcLibrary } from './libraryActions'
import { EffectIcon } from '../EffectIcon'
import { useFxGrDb } from '../../meters'

function patchLabel(c: ConsoleState, src: string | null | undefined): [string, string] | null {
  if (!src) return null
  const m = /^INS([12]):(.+)$/.exec(src)
  const id = m ? m[2] : src
  const ch = c.channels[id]
  return ch ? [`${m ? `INS${m[1]} ` : ''}${channelLabel(id)}`, ch.name] : null
}

function PatchBtn({ text, side, onPress }: { text: [string, string] | null; side: string; onPress: () => void }) {
  return (
    <div className="fxe-patch-row">
      <span className="vr-lr">{side}</span>
      <button type="button" className="vr-patch fxe-patch" onClick={onPress}>
        {text ? (
          <>
            <span className="vr-patch-top">{text[0]}</span>
            <span className="vr-patch-name">{text[1]}</span>
          </>
        ) : (
          <span className="vr-patch-none">NO ASSIGN</span>
        )}
        <span className="sb-popup" />
      </button>
    </div>
  )
}

/** Knob angle for a value: -135° at the start of the range, +135° at the end. */
function angleOf(spec: ParamSpec, v: ParamValue): number {
  if (spec.kind === 'list') {
    const n = spec.values.length
    return n <= 1 ? 0 : -135 + (270 * Math.max(0, spec.values.indexOf(String(v)))) / (n - 1)
  }
  if (typeof v === 'string') return spec.pre.includes(v) === spec.from <= spec.to ? -135 : 135
  const lo = Math.min(spec.from, spec.to)
  const hi = Math.max(spec.from, spec.to)
  let t = spec.log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo || 1)
  if (spec.from > spec.to) t = 1 - t
  return -135 + 270 * Math.max(0, Math.min(1, t))
}

function ParamKnob(props: { row: number; col: number; caption: string; spec: ParamSpec; value: ParamValue; turn: (d: number, fine: boolean) => void }) {
  const rowKey = `fx:r${props.row}`
  const f = knobFocus(rowKey, `${rowKey}@${props.col}`, undefined, props.turn)
  return (
    <div className="fxe-knob">
      <ScreenKnob
        color="white"
        angle={angleOf(props.spec, props.value)}
        size={30}
        selected={f.selected}
        assigned={f.assigned}
        value={formatParam(props.spec, props.value)}
        caption={props.caption}
        onPress={f.onPress}
      />
    </div>
  )
}

export function EffectEditWindow() {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  const buffer = useStore((s) => s.surface.fxBuffer)
  const rackSelect = useStore((s) => s.surface.rackSelect)
  useKnobFocusSubscription()
  if (p?.kind !== 'EFFECT_EDIT') return null
  const { editPopup, editConsole, editSurface, closePopup, editMonitor } = useStore.getState()
  const n = p.n
  const rack = c.racks.fx[n - 1]
  if (rack.module !== 'EFFECT') return null
  const type = rack.effect
  const t = effectType(type)
  const fx = rack.fx
  const params = effectParams(type)
  const byName = Object.fromEntries(params.map((x) => [x.name, x]))
  const editFx = (fn: (r: ConsoleState['racks']['fx'][number]) => void) => editConsole((x) => fn(x.racks.fx[n - 1]))
  const turn = (name: string) => (d: number, fine: boolean) => editFx((r) => turnEffectParam(r.effect, r.fx, name, d, fine))
  const cueOn = c.monitor.cue.other?.id === `FX${n}`
  const step = (d: number) => {
    // − / + and the rack tabs move between EFFECT racks that hold an effect
    const all = c.racks.fx.map((r, i) => (r.module === 'EFFECT' ? i + 1 : 0)).filter(Boolean)
    const i = all.indexOf(n)
    goTo(all[(i + d + all.length) % all.length])
  }
  const goTo = (to: number) => {
    // the effect cue only follows the displayed effect (RM p141 4). TODO(verify) on a rack change
    if (cueOn) editMonitor((x) => pressCue(x, ['OTHER']))
    editPopup((x) => x.kind === 'EFFECT_EDIT' && ((x.n = to), (x.typeWin = false), (x.lib = null)))
    editSurface((s) => void ((s.overviewFocus = null), (s.focusKnob = null)))
  }
  const pasteOk = !!buffer && effectAllowed(buffer.type, n)
  const paste = (snap: NonNullable<typeof buffer>) =>
    editFx((r) => {
      r.effect = snap.type
      r.fx = { ...r.fx, title: effectType(snap.type).title, params: { ...snap.params }, mixBal: snap.mixBal, solo: [] }
    })
  const layout = effectLayout(type, params.map((x) => x.name).filter((x) => !specialParams(type).includes(x)))

  return (
    <div className="window window-yellow fxe-win">
      <div className="win-title geq-title">
        <button type="button" className="sb step" onClick={() => step(-1)}>
          –
        </button>
        <div className="geq-title-name">EFFECT {n}</div>
        <button type="button" className="sb step" onClick={() => step(1)}>
          +
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray proc-tool" onClick={() => openProcLibrary('effect')}>
          <span className="proc-tool-icon">▭</span>LIBRARY
        </button>
        <button type="button" className="win-tool gray proc-tool" onClick={() => editPopup((x) => x.kind === 'EFFECT_EDIT' && void (x.confirm = true))}>
          <span className="proc-tool-icon">▯</span>DEFAULT
        </button>
        <button type="button" className="win-tool gray proc-tool" onClick={() => editSurface((s) => void (s.fxBuffer = { type, params: { ...fx.params }, mixBal: fx.mixBal }))}>
          <span className="proc-tool-icon">▤</span>COPY
        </button>
        <button type="button" className="win-tool gray proc-tool" disabled={!pasteOk} onClick={() => buffer && paste(buffer)}>
          <span className="proc-tool-icon">▥</span>PASTE
        </button>
        <button
          type="button"
          className="win-tool gray proc-tool"
          disabled={!pasteOk}
          onClick={() => {
            if (!buffer) return
            const current = { type, params: { ...fx.params }, mixBal: fx.mixBal }
            paste(buffer)
            editSurface((s) => void (s.fxBuffer = current))
          }}
        >
          <span className="proc-tool-icon">⚖</span>COMPARE
        </button>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="win-body fxe-body">
        <div className="fxe-head">
          <b>EFFECT {n}</b>
          <button type="button" className={`sb fxe-bypass ${rack.bypass ? 'lit' : ''}`} onClick={() => editFx((r) => void (r.bypass = !r.bypass))}>
            BYPASS
          </button>
        </div>
        <div className="fxe-top">
          <div className="fxe-left">
            <div className="fxe-typefield" onClick={() => editPopup((x) => x.kind === 'EFFECT_EDIT' && void (x.typeWin = true))}>
              <EffectIcon type={t.type} className="vr-fx-icon fxe-icon" />
              <div className="fxe-type-text">
                <span className="fxe-cap">TITLE:</span>
                <b>{fx.title}</b>
                <span className="fxe-cap">TYPE:</span>
                <span>
                  {t.type} [{t.ins}IN/2OUT]
                </span>
              </div>
              <span className="sb-popup" />
            </div>
            <button type="button" className={`sb fxe-cue ${cueOn ? 'lit' : ''}`} onClick={() => editMonitor((x) => pressCue(x, ['OTHER'], { id: `FX${n}`, d: 0 }))}>
              CUE
            </button>
            <div className="fxe-io">
              <div>
                <span className="fxe-io-title">INPUT</span>
                {(['L', 'R'] as const).map((sd) => (
                  <PatchBtn key={sd} side={sd} text={patchLabel(c, c.patch.output[rackIn('fx', n, sd)])} onPress={() => editSurface((s) => void (s.rackSelect = { port: rackIn('fx', n, sd), category: -1 }))} />
                ))}
              </div>
              <div>
                <span className="fxe-io-title">OUTPUT</span>
                {(['L', 'R'] as const).map((sd) => (
                  <PatchBtn
                    key={sd}
                    side={sd}
                    text={patchLabel(c, rackOutputDests(c, rackOut('fx', n, sd))[0])}
                    onPress={() => editSurface((s) => void (s.rackSelect = { port: rackOut('fx', n, sd), category: -1 }))}
                  />
                ))}
              </div>
            </div>
          </div>
          <SpecialField type={type} n={n} byName={byName} />
          {/* Input and output meters (RM p138-139) */}
          <RackMeters
            className="fxe-meters"
            ins={[[rackIn('fx', n, 'L')], [rackIn('fx', n, 'R')]]}
            outs={[[rackOut('fx', n, 'L')], [rackOut('fx', n, 'R')]]}
            foot="L R"
          />
        </div>
        <div className="fxe-grid">
          {layout.map((row, ri) =>
            row.map((name, ci) => {
              if (name === null) return <div key={`${ri}-${ci}`} className="fxe-empty" />
              if (name === 'MIX BAL.')
                return (
                  <ParamKnob
                    key="mixbal"
                    row={ri}
                    col={ci}
                    caption="MIX BAL."
                    spec={MIX_BAL_SPEC}
                    value={fx.mixBal}
                    turn={(d, fine) => editFx((r) => void (r.fx.mixBal = turnParam(MIX_BAL_SPEC, r.fx.mixBal, d, fine) as number))}
                  />
                )
              const prm = byName[name]
              return <ParamKnob key={name} row={ri} col={ci} caption={name} spec={prm.spec} value={fx.params[name]} turn={turn(name)} />
            }),
          )}
        </div>
      </div>
      <div className="win-tabs" data-pages="window">
        {c.racks.fx.map((r, i) => (
          <button key={i} type="button" className={`win-tab ${i + 1 === n ? 'on' : ''}`} disabled={r.module !== 'EFFECT'} onClick={() => goTo(i + 1)}>
            EFFECT {i + 1}
          </button>
        ))}
      </div>
      {rackSelect && <RackChSelect />}
      {p.typeWin && <EffectTypeWindow n={n} current={type} />}
      {p.lib && (
        <LibraryWindow
          kind="effect"
          ui={p.lib}
          id=""
          targets={[]}
          single
          snapshot={(): EffectSnapshot => {
            const r = useStore.getState().console.racks.fx[n - 1]
            return { type: r.effect, params: { ...r.fx.params }, mixBal: r.fx.mixBal }
          }}
          canRecall={(e) => effectAllowed((e.data as EffectSnapshot).type, n)}
          recall={(e) => editConsole((x) => void recallEffect(x, n, e))}
          onClose={closeProcLibrary}
        />
      )}
      {p.confirm && (
        // DEFAULT asks for confirmation (OM p26). TODO(verify): dialog text
        <ConfirmDialog
          message="Initialize effect parameters?"
          onOk={() => {
            editFx((r) => void (r.fx = { ...createEffect(r.effect), tempo: r.fx.tempo, midiClk: r.fx.midiClk }))
            editPopup((x) => x.kind === 'EFFECT_EDIT' && void (x.confirm = false))
          }}
          onCancel={() => editPopup((x) => x.kind === 'EFFECT_EDIT' && void (x.confirm = false))}
        />
      )}
    </div>
  )
}

/** Special parameter field (RM p140-141): TEMPO, PLAY/REC, SOLO, gain reduction or Equalizer601 TYPE. */
function SpecialField({ type, n, byName }: { type: string; n: number; byName: Record<string, EffectParam> }) {
  const c = useStore((s) => s.console)
  const { editConsole } = useStore.getState()
  const fx = c.racks.fx[n - 1].fx
  const editFx = (fn: (f: typeof fx) => void) => editConsole((x) => fn(x.racks.fx[n - 1].fx))
  if (hasTempo(type)) {
    const f = knobFocus('fx:tempo', 'fx:tempo@6', undefined, (d) => editFx((x) => setTempo(type, x, x.tempo + d)))
    return (
      <div className="fxe-special">
        <span className="fxe-sp-title">TEMPO</span>
        <ScreenKnob color="white" angle={-135 + (270 * (fx.tempo - 20)) / 280} size={30} selected={f.selected} assigned={f.assigned} value={`${fx.tempo} BPM`} onPress={f.onPress} />
        <button type="button" className={`sb ${fx.midiClk ? 'sb-lit' : ''}`} onClick={() => editFx((x) => void (x.midiClk = !x.midiClk))}>
          MIDI CLK
        </button>
      </div>
    )
  }
  if (type === 'FREEZE') {
    // REC records up to 5.9 s of the input, PLAY plays it back (RM p144, audio/fxTypes.ts Freeze)
    const on = (k: string) => fx.solo.includes(k)
    const toggle = (k: string) => editFx((x) => void (x.solo = on(k) ? x.solo.filter((s) => s !== k) : [...x.solo, k]))
    return (
      <div className="fxe-special">
        <span className="fxe-sp-title">PLAY/REC</span>
        <div className="fxe-sp-row">
          <button type="button" className={`sb ${on('PLAY') ? 'sb-lit' : ''}`} onClick={() => toggle('PLAY')}>
            PLAY
          </button>
          <button type="button" className={`sb fxe-rec ${on('REC') ? 'sb-lit' : ''}`} onClick={() => toggle('REC')}>
            REC
          </button>
        </div>
        <div className="fxe-progress" />
      </div>
    )
  }
  if (type === 'M.BAND DYNA.' || type === 'M.BAND COMP') {
    return (
      <div className="fxe-special fxe-solo">
        <span className="fxe-sp-title">SOLO</span>
        <div className="fxe-sp-col">
          {['HIGH', 'MID', 'LOW'].map((b) => (
            <button key={b} type="button" className={`sb ${fx.solo.includes(b) ? 'sb-lit' : ''}`} onClick={() => editFx((x) => void (x.solo = x.solo.includes(b) ? x.solo.filter((s) => s !== b) : [...x.solo, b]))}>
              {b}
            </button>
          ))}
        </div>
        <GrMeters n={n} labels={['LOW', 'MID', 'HIGH']} />
      </div>
    )
  }
  if (/^COMP2[67]/.test(type)) {
    return (
      <div className="fxe-special">
        <span className="fxe-sp-title">GAIN REDUCTION</span>
        <GrMeters n={n} labels={type.endsWith('S') ? [''] : ['1', '2']} />
      </div>
    )
  }
  if (type === 'EQUALIZER601') {
    const spec = byName.TYPE.spec
    return (
      <div className="fxe-special">
        <span className="fxe-sp-title">TYPE</span>
        <div className="fxe-sp-row">
          {spec.kind === 'list' &&
            spec.values.map((v) => (
              <button key={v} type="button" className={`sb ${fx.params.TYPE === v ? 'sb-lit' : ''}`} onClick={() => editFx((x) => void (x.params.TYPE = v))}>
                {v}
              </button>
            ))}
        </div>
        <button type="button" className="sb" onClick={() => editFx((x) => flatEq601(x))}>
          FLAT
        </button>
      </div>
    )
  }
  return <div className="fxe-special fxe-special-empty" />
}

/** GAIN REDUCTION meters (RM p140-141): each bar fills down from the top, 0 to -30 dB. */
function GrMeters({ n, labels }: { n: number; labels: string[] }) {
  return (
    <div className="fxe-gr">
      {labels.map((l, i) => (
        <GrBar key={i} n={n} k={i} label={l} />
      ))}
    </div>
  )
}

function GrBar({ n, k, label }: { n: number; k: number; label: string }) {
  const db = useFxGrDb(n, k)
  const fill = Math.min(1, Math.max(0, -db / 30))
  return (
    <div className="fxe-gr-col">
      <div className="fxe-gr-bar" data-gr={db}>
        <div className="fxe-gr-fill" style={{ height: `${fill * 100}%` }} />
      </div>
      <span>{label}</span>
    </div>
  )
}

/** EFFECT TYPE window (RM p140 screenshot): eight types a row, DYNAMICS & EQ types apart. */
function EffectTypeWindow({ n, current }: { n: number; current: string }) {
  const { editConsole, editPopup } = useStore.getState()
  const close = () => editPopup((x) => x.kind === 'EFFECT_EDIT' && void (x.typeWin = false))
  // rows of the screenshot: 8, 8, 8, 6, 8, 8, then the DYNAMICS & EQ row of 8
  const rows = [EFFECT_TYPES.slice(0, 8), EFFECT_TYPES.slice(8, 16), EFFECT_TYPES.slice(16, 24), EFFECT_TYPES.slice(24, 30), EFFECT_TYPES.slice(30, 38), EFFECT_TYPES.slice(38, 46)]
  const dyn = EFFECT_TYPES.slice(46)
  const cell = (t: (typeof EFFECT_TYPES)[number]) => (
    <button
      key={t.type}
      type="button"
      className={`fxt-cell ${t.type === current ? 'on' : ''}`}
      disabled={!effectAllowed(t.type, n)}
      onClick={() => editConsole((x) => void setEffectType(x, n, t.type))}
    >
      <EffectIcon type={t.type} className="fxt-icon" />
      <span className="fxt-name">{t.type}</span>
    </button>
  )
  return (
    <div className="window window-yellow fxt-win">
      <div className="win-title">
        <span>EFFECT TYPE</span>
        <button type="button" className="win-close" onClick={close}>
          ✕
        </button>
      </div>
      <div className="win-body fxt-body">
        {rows.map((r, i) => (
          <div key={i} className="fxt-row">
            {r.map(cell)}
          </div>
        ))}
        <div className="fxt-sep">DYNAMICS &amp; EQ</div>
        <div className="fxt-row">{dyn.map(cell)}</div>
      </div>
    </div>
  )
}
