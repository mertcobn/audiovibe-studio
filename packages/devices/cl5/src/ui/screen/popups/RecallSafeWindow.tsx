// RECALL SAFE MODE window (RM p73-76) and its GLOBAL RECALL SAFE window.
// While it is open the [SEL] keys pick the channel or DCA group shown (store.ts sel); with
// SET BY SEL they switch the channel's Recall Safe on and off.

import { ChannelIcon } from '../ChannelIcon'
import { isDca } from '../../../model/banks'
import { channelKind, channelLabel, DCA_COUNT, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS, ST_IN_COUNT } from '../../../model/ids'
import {
  dcaSafeStatus,
  FX_SAFE_COUNT,
  GEQ_SAFE_COUNT,
  GLOBAL_PARAMS,
  globalSafeParams,
  INPUT_UNITS,
  SAFE_UNITS,
  safeParamRows,
  safeStatus,
  setAllSafe,
  toggleDcaSafe,
  toggleSafeParam,
  toggleWithSend,
  type DcaSafe,
  type GlobalParam,
  type RecallSafeState,
  type SafeParam,
} from '../../../model/recallSafe'
import type { ConsoleState } from '../../../model/console'
import type { Popup } from '../../../model/surface'
import { extrasOf, type SceneSlot } from '../../../model/scene'
import { pad3 } from '../sceneUi'
import { useStore } from '../../store'

type RS = Extract<Popup, { kind: 'RECALL_SAFE' }>

const ST_IN_UNITS = Array.from({ length: ST_IN_COUNT }, (_, i) => `STIN${i + 1}`)
const DCA_UNITS = Array.from({ length: DCA_COUNT }, (_, i) => `DCA${i + 1}`)
/** Order of the channel select (−/+) buttons. */
const STEP_UNITS = [...SAFE_UNITS, ...DCA_UNITS]

// CH RECALL SAFE field blocks (RM p74 screenshot)
const BLOCKS: { label: string; units: string[]; area: string }[] = [
  { label: 'CH 1-16', units: MONO_INPUT_IDS.slice(0, 16), area: 'a' },
  { label: 'CH17-32', units: MONO_INPUT_IDS.slice(16, 32), area: 'b' },
  { label: 'CH33-48', units: MONO_INPUT_IDS.slice(32, 48), area: 'c' },
  { label: 'CH49-64', units: MONO_INPUT_IDS.slice(48, 64), area: 'd' },
  { label: 'CH65-72', units: MONO_INPUT_IDS.slice(64), area: 'e' },
  { label: 'ST IN', units: ST_IN_UNITS, area: 'f' },
  { label: 'DCA', units: DCA_UNITS, area: 'l' },
  { label: 'MIX 1-8', units: MIX_IDS.slice(0, 8), area: 'g' },
  { label: 'MIX 9-16', units: MIX_IDS.slice(8, 16), area: 'h' },
  { label: 'MIX17-24', units: MIX_IDS.slice(16), area: 'i' },
  { label: 'MATRIX', units: MATRIX_IDS, area: 'j' },
  { label: 'STEREO\n/MONO', units: ['ST', 'MONO'], area: 'k' },
]

const rackLabels = (count: number) => Array.from({ length: count }, (_, i) => `${Math.floor(i / 2) + 1}${i % 2 ? 'B' : 'A'}`)

function set(fn: (p: RS) => void) {
  useStore.getState().editPopup((p) => p.kind === 'RECALL_SAFE' && fn(p))
}

/** The window edits Recall Safe, or a scene's Focus as the FOCUS RECALL window (RM p95: same procedure). */
function focusSlot(): SceneSlot | undefined {
  const p = useStore.getState().surface.popup
  return p?.kind === 'RECALL_SAFE' ? p.focus : undefined
}
function stateOf(c: ConsoleState, slot: SceneSlot | undefined): RecallSafeState {
  return slot === undefined ? c.recallSafe : extrasOf(c.scenes, slot)!.focus
}
function edit(fn: (r: RecallSafeState) => void) {
  const slot = focusSlot()
  if (slot === undefined) useStore.getState().editConsole((c) => fn(c.recallSafe))
  else useStore.getState().editScenes((c) => fn(stateOf(c, slot)))
}

function status(r: RecallSafeState, unit: string) {
  return isDca(unit) ? dcaSafeStatus(r, Number(unit.slice(3)) - 1) : safeStatus(r, unit)
}

function SafeMap({ p, r }: { p: RS; r: RecallSafeState }) {
  return (
    <div className="rs-map">
      <div className="rs-map-title">{p.focus === undefined ? 'CH RECALL SAFE' : 'FOCUS CH'}</div>
      <div className="rs-blocks">
        {BLOCKS.map((b) => (
          <div key={b.label} className={`cs-block rsa-${b.area}`}>
            <div className="cs-block-label">{b.label}</div>
            <div className="cs-faders">
              {b.units.flatMap((u) =>
                (u === 'ST' ? ['STL', 'STR'] : [u]).map((f) => <span key={f} className={`cs-fader rs-${status(r, u)} ${u === p.unit ? 'rs-cur' : ''}`} />),
              )}
            </div>
          </div>
        ))}
      </div>
      <button type="button" className={`rs-setbysel ${p.setBySel ? 'on' : ''}`} onClick={() => set((x) => void (x.setBySel = !x.setBySel))}>
        SET BY SEL
      </button>
    </div>
  )
}

/**
 * GLOBAL RECALL SAFE: shown small in the window; pressing it opens the GLOBAL RECALL SAFE window
 * (RM p74). The manual has no picture of that window: it repeats the same buttons. TODO(verify)
 */
function GlobalPanel({ r, big }: { r: RecallSafeState; big: boolean }) {
  const btn = (key: string, label: string, on: boolean, toggle: () => void) =>
    big ? (
      <button key={key} type="button" className={`rs-g ${on ? 'on' : ''}`} onClick={toggle}>
        {label}
      </button>
    ) : (
      <span key={key} className={`rs-g ${on ? 'on' : ''}`}>
        {label}
      </span>
    )
  const racks = (title: string, list: 'geq' | 'effect' | 'premium', count: number) => (
    <>
      <div className="rs-gline">{title}</div>
      <div className="rs-grack">
        {rackLabels(count).map((l, i) => btn(l, l, r[list][i], () => edit((x) => void (x[list][i] = !x[list][i]))))}
      </div>
    </>
  )
  return (
    <div className={`rs-global ${big ? 'big' : ''}`}>
      <div className="rs-gparams">
        {GLOBAL_PARAMS.map((g: GlobalParam) => btn(g, g, r.global[g], () => edit((x) => void (x.global[g] = !x.global[g]))))}
      </div>
      {racks('GEQ RACK', 'geq', GEQ_SAFE_COUNT)}
      {racks('EFFECT RACK', 'effect', FX_SAFE_COUNT)}
      {racks('PREMIUM RACK', 'premium', FX_SAFE_COUNT)}
      <div className="rs-gline">FADER BANK SELECT</div>
      <div className="rs-gbank">
        {(['A', 'B', 'C'] as const).map((l, i) => (
          <span key={l} className={`rs-gb ${r.faderBank[i] ? 'on' : ''}`} onClick={big ? () => edit((x) => void (x.faderBank[i] = !x.faderBank[i])) : undefined}>
            {l}
          </span>
        ))}
      </div>
    </div>
  )
}

function ChannelDisplay({ unit, c }: { unit: string; c: ConsoleState }) {
  if (isDca(unit)) {
    const d = c.dcas[Number(unit.slice(3)) - 1]
    return (
      <div className="rs-ch cn-yellow">
        <div>{`DCA${unit.slice(3)}`}</div>
        <div>{d.name}</div>
      </div>
    )
  }
  const id = unit === 'ST' ? 'STL' : unit.startsWith('STIN') ? `${unit}L` : unit
  const ch = c.channels[id]
  return (
    <div className={`rs-ch cn-${ch.color} with-icon`}>
      <ChannelIcon icon={ch.icon} />
      <div>{unit === 'ST' ? 'STEREO' : unit.startsWith('STIN') ? `ST IN${unit.slice(4)}` : channelLabel(unit)}</div>
      <div>{ch.name}</div>
    </div>
  )
}

function ParamButtons({ unit, r }: { unit: string; r: RecallSafeState }) {
  if (isDca(unit)) {
    const g = Number(unit.slice(3)) - 1
    const d = r.dcas[g]
    const b = (k: keyof DcaSafe, label: string) => (
      <button type="button" className={`rs-p ${d[k] ? 'on' : ''}`} onClick={() => edit((x) => toggleDcaSafe(x, g, k))}>
        {label}
      </button>
    )
    return (
      <div className="rs-params rs-dca">
        <div className="rs-prow">
          {b('all', 'ALL')}
          {b('levelOn', 'LEVEL\nON')}
        </div>
        <div className="rs-prow">
          <span className="rs-gap" />
          {b('name', 'NAME')}
        </div>
      </div>
    )
  }
  const ch = r.channels[unit]
  const greens = globalSafeParams(r, unit)
  const rows = safeParamRows(unit)
  const kind = channelKind(unit === 'ST' ? 'STL' : unit.startsWith('STIN') ? `${unit}L` : unit)
  const input = kind === 'mono' || kind === 'stin'
  const pb = (p: SafeParam | 'ALL' | null, i: number) => {
    if (p === null) return <span key={i} className="rs-gap" />
    const on = p === 'ALL' ? ch.all : ch.params.includes(p)
    const green = p !== 'ALL' && greens.includes(p)
    return (
      <button key={p} type="button" className={`rs-p ${green ? 'global' : on ? 'on' : ''}`} onClick={() => edit((x) => toggleSafeParam(x, unit, p))}>
        {p.replace(' ', '\n')}
      </button>
    )
  }
  return (
    <div className="rs-params">
      <div className="rs-with">
        {(kind === 'mix' || kind === 'matrix') && (
          <button type="button" className={`rs-p rs-wide ${ch.withSend ? 'on' : ''}`} onClick={() => edit((x) => toggleWithSend(x, unit))}>
            WITH
            <br />
            {kind === 'mix' ? 'MIX SEND' : 'MATRIX SEND'}
          </button>
        )}
      </div>
      <div className="rs-pgrid" style={{ marginLeft: input ? 0 : 4 * 49 }}>
        <div className="rs-prow">{(['ALL', ...rows[0]] as (SafeParam | 'ALL' | null)[]).map(pb)}</div>
        <div className="rs-prow">{rows[1].map(pb)}</div>
      </div>
    </div>
  )
}

export function RecallSafeWindow() {
  const p = useStore((s) => s.surface.popup) as RS
  const c = useStore((s) => s.console)
  if (stateOf(c, p.focus) === undefined) return null
  const r = stateOf(c, p.focus)
  const focus = p.focus !== undefined
  const name = focus ? 'FOCUS RECALL' : 'RECALL SAFE'
  const close = () => useStore.getState().closePopup()
  const step = (d: number) => set((x) => void (x.unit = STEP_UNITS[(STEP_UNITS.indexOf(x.unit) + d + STEP_UNITS.length) % STEP_UNITS.length]))
  const dca = isDca(p.unit)
  const input = INPUT_UNITS.includes(p.unit)
  const safe = !dca && r.channels[p.unit].safe
  return (
    <div className={`ga rs ${focus ? 'rs-focus' : ''}`}>
      <div className="ga-title">
        <span>{focus ? `FOCUS RECALL [${p.focus === 'current' ? 'CURRENT SETTING' : `SCENE #${pad3(p.focus as number)}`}]` : 'RECALL SAFE MODE'}</span>
        <button type="button" className="ga-tool" onClick={() => edit((x) => setAllSafe(x, true))}>
          SET ALL
        </button>
        <button type="button" className="ga-tool" onClick={() => edit((x) => setAllSafe(x, false))}>
          CLEAR ALL
        </button>
        <button type="button" className="ga-x" onClick={close}>
          ✕
        </button>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Press &apos;SEL&apos; to select TARGET CH and choose parameters for {name}.
      </div>
      <div className="rs-top">
        <SafeMap p={p} r={r} />
        <div className="rs-gwrap" onClick={() => set((x) => void (x.global = true))}>
          <div className="rs-gtitle">
            {focus ? 'FOCUS PARAMETER' : 'GLOBAL RECALL SAFE'}<span className="sb-popup" />
          </div>
          <GlobalPanel r={r} big={false} />
        </div>
      </div>
      <div className="rs-bottom">
        <div className="rs-sel">
          <button type="button" className="rs-step" onClick={() => step(-1)}>
            −
          </button>
          <ChannelDisplay unit={p.unit} c={c} />
          <button type="button" className="rs-step" onClick={() => step(1)}>
            +
          </button>
        </div>
        {!dca && (
          <button
            type="button"
            className={`rs-apply ${r.applyAll[input ? 'input' : 'output'] ? 'on' : ''}`}
            onClick={() => edit((x) => void (x.applyAll[input ? 'input' : 'output'] = !x.applyAll[input ? 'input' : 'output']))}
          >
            APPLY TO
            <br />
            {input ? 'ALL INPUT' : 'ALL OUTPUT'}
          </button>
        )}
        {!dca && (
          <button type="button" className={`rs-safe ${safe ? 'on' : ''}`} onClick={() => edit((x) => void (x.channels[p.unit].safe = !safe))}>
            {focus ? 'FOCUS' : 'SAFE'}
          </button>
        )}
        <ParamButtons unit={p.unit} r={r} />
      </div>
      <button type="button" className="chs-close ga-close" onClick={close}>
        CLOSE
      </button>
      {p.global && (
        <div className="ga rs-gwin">
          <div className="ga-title">
            <span>{focus ? 'FOCUS PARAMETER' : 'GLOBAL RECALL SAFE'}</span>
            <button type="button" className="ga-x" onClick={() => set((x) => void (x.global = false))}>
              ✕
            </button>
          </div>
          <GlobalPanel r={r} big />
          <button type="button" className="chs-close ga-close" onClick={() => set((x) => void (x.global = false))}>
            CLOSE
          </button>
        </div>
      )}
    </div>
  )
}
