// DYNAMICS 1/2 window: 1ch, 8ch, CH 1-48, CH 49-72/ST IN and OUTPUT tabs (RM p61-64), the
// KEY IN SOURCE SELECT window (RM p63) and the tool buttons (OM p22, p26-27). Dynamics do not
// change the sound yet (plan §4.2).

import { ChannelIcon } from '../ChannelIcon'
import { channelLabel, isInput } from '../../../model/ids'
import {
  canPasteDyn, defaultDyn, dynCount, dynParamPos, dynParams, dynTypes, formatDynParam, hasKeyCue, hasKeyIn, keyInBlock,
  PARAM_CAPTION, setDynType, type DynamicsState, type KeyFilterType, type KeyInSource,
} from '../../../model/dynamics'
import type { ProcTab } from '../../../model/surface'
import { useStore } from '../../store'
import { formatFreq, knobAngle, turnChannels, type ParamKey } from '../../params'
import { ScreenButton, ScreenKnob } from '../widgets'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { ConfirmDialog, Window } from './Window'
import { DynGraph, LevelMeters, MeterBar, ProcChannelButton, ToolButtons } from './ProcParts'
import { LibraryWindow } from './LibraryWindow'
import { closeProcLibrary, openProcLibrary } from './libraryActions'
import { recallDyn } from '../../../model/library'
import { cancelOtherCue, pressCue } from '../../../model/monitor'
import { displayId, proc8, procGrid, procTabs, procTargets, withPartner } from './procChannels'

/** Processor shown for a channel: output channels only have Dynamics 1 (RM p61). */
const procOf = (id: string, d: 0 | 1): 0 | 1 => (dynCount(id) === 1 ? 0 : d)

const editDyn = (id: string, d: 0 | 1, fn: (x: DynamicsState) => void) =>
  useStore.getState().editChannels(withPartner(id), (ch) => fn(ch.dynamics[d]))
const turn = (id: string, key: ParamKey) => (det: number, fine: boolean) => turnChannels(withPartner(id), key, det, fine)

const angle = (pos: number) => -135 + Math.max(0, Math.min(1, pos)) * 270

/** SOURCE button text (RM p62 screenshot "SELF POST EQ"). */
function keyInLabel(k: KeyInSource): [string, string] {
  if (k === 'SELF PRE EQ' || k === 'SELF POST EQ') return ['SELF', k.slice(5)]
  const mix = /^MIX(\d+)$/.exec(k)
  if (mix && Number(mix[1]) >= 21) return ['MIX OUT', mix[1]]
  return [k.startsWith('STIN') ? `ST IN${k.slice(4)}` : channelLabel(k), 'POST EQ']
}

function Dyn1ch({ id, d }: { id: string; d: 0 | 1 }) {
  const ch = useStore((s) => s.console.channels[id])
  const keyCue = useStore((s) => s.console.monitor.cue.other)
  useKnobFocusSubscription()
  const dyn = ch.dynamics[d]
  const input = isInput(id)
  const params = dynParams(dyn.type)
  const row = 'dyn1'
  const k = (col: number, key: ParamKey) => knobFocus(row, `${row}@${col}`, undefined, turn(id, key))
  const cueOn = keyCue?.id === id && keyCue.d === d
  const label = id.startsWith('STIN') ? `ST IN${id.slice(4, -1)}` : id === 'STL' ? 'STEREO' : id
  const [srcTop, srcBottom] = keyInLabel(dyn.keyIn)
  const setType = (t: DynamicsState['type']) => {
    editDyn(id, d, (x) => setDynType(x, t))
    // Cue is canceled if the new type has no KEY IN CUE button (RM p62)
    if (!hasKeyCue(t) && cueOn) useStore.getState().editMonitor(cancelOtherCue)
  }
  return (
    <div className="dyn1">
      <div className={`eq1-name eqn-${ch.color} with-icon`}>
        <ChannelIcon icon={ch.icon} />
        <span>{label}</span>
        <b>{ch.name}</b>
      </div>
      <div className="dyn1-types">
        {dynTypes(id, d).map((t) => (
          <ScreenButton key={t} variant="plain" on={dyn.type === t} onPress={() => setType(t)}>
            {t}
          </ScreenButton>
        ))}
      </div>
      <div className="dyn1-graph">
        <DynGraph dyn={dyn} size={220} labels />
      </div>
      <div className="dyn1-meters">
        <LevelMeters id={id} gr={d} />
      </div>
      <ScreenButton variant="on" on={dyn.on} className="dyn1-on" onPress={() => editDyn(id, d, (x) => void (x.on = !x.on))}>
        ON
      </ScreenButton>
      {hasKeyCue(dyn.type) && (
        // KEY IN CUE monitors the key-in signal (RM p62). TODO: cue output comes with the MONITOR section
        <ScreenButton
          variant="plain"
          on={cueOn}
          className="dyn1-cue"
          onPress={() => useStore.getState().editMonitor((c) => pressCue(c, ['OTHER'], { id, d }))}
        >
          KEY IN
          <br />
          CUE
        </ScreenButton>
      )}
      <div className="dyn1-params">
        <div className="dyn1-section-title param">PARAMETER</div>
        {params.map((p, i) => (
          <div key={p} className="dyn1-knob" style={{ left: i * 86 }}>
            <ScreenKnob color="white" size={40} angle={angle(dynParamPos(dyn, p, input, d))} value={formatDynParam(dyn, p)} caption={PARAM_CAPTION[p]} {...k(i, `dyn${d === 0 ? 1 : 2}:${p}`)} />
          </div>
        ))}
        {hasKeyIn(dyn.type) && (
          <>
            <div className="dyn1-section-title keyin">KEY IN</div>
            <div className="dyn1-keyfilter">
              {(['HPF', 'BPF', 'LPF'] as KeyFilterType[]).map((f) => (
                <ScreenButton
                  key={f}
                  variant="plain"
                  on={dyn.keyFilter.type === f}
                  // Pressing the lit button turns the filter off (RM p62)
                  onPress={() => editDyn(id, d, (x) => void (x.keyFilter.type = x.keyFilter.type === f ? null : f))}
                >
                  {f}
                </ScreenButton>
              ))}
            </div>
            <div className="dyn1-knob" style={{ left: params.length * 86 }}>
              <ScreenKnob color="white" size={36} angle={knobAngle(Math.log(dyn.keyFilter.q), Math.log(0.1), Math.log(10))} value={dyn.keyFilter.q.toFixed(2)} caption="Q" {...k(params.length, `keyf:${d === 0 ? 1 : 2}:q`)} />
            </div>
            <div className="dyn1-knob" style={{ left: (params.length + 1) * 86 }}>
              <ScreenKnob color="white" size={36} angle={knobAngle(Math.log(dyn.keyFilter.freq), Math.log(20), Math.log(20000))} value={formatFreq(dyn.keyFilter.freq)} caption="FREQUENCY" {...k(params.length + 1, `keyf:${d === 0 ? 1 : 2}:freq`)} />
            </div>
            <div className="dyn1-source">
              <ScreenButton popup variant="plain" onPress={() => useStore.getState().editPopup((x) => x.kind === 'DYNAMICS' && void (x.keySource = true))}>
                {srcTop}
                <br />
                {srcBottom}
              </ScreenButton>
              <span>SOURCE</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** KEY IN SOURCE SELECT window (RM p63 screenshot). */
function KeyInSourceWindow({ id, d }: { id: string; d: 0 | 1 }) {
  const keyIn = useStore((s) => s.console.channels[id].dynamics[d].keyIn)
  const set = (k: KeyInSource) => editDyn(id, d, (x) => void (x.keyIn = k))
  const close = () => useStore.getState().editPopup((x) => x.kind === 'DYNAMICS' && void (x.keySource = false))
  const btn = (k: KeyInSource) => {
    const [a, b] = keyInLabel(k)
    return (
      <ScreenButton key={k} variant="on" on={keyIn === k} className="kis-btn" onPress={() => set(k)}>
        {a}
        <br />
        {b}
      </ScreenButton>
    )
  }
  return (
    <div className="kis-shade">
      <div className="kis">
        <div className="kis-title">KEY IN SOURCE SELECT</div>
        <div className="kis-msg">
          <span className="kis-q">?</span> Select KEY IN source.
        </div>
        <div className="kis-body">
          <div className="kis-row">{btn('SELF PRE EQ')}{btn('SELF POST EQ')}</div>
          <div className="kis-row">{[21, 22, 23, 24].map((n) => btn(`MIX${n}`))}</div>
          <div className="kis-row kis-block">{keyInBlock(id).map(btn)}</div>
        </div>
        <button type="button" className="kis-close" onClick={close}>
          CLOSE
        </button>
      </div>
    </div>
  )
}

function Dyn8Column({ id, col, list, picked, d }: { id: string; col: number; list: string[]; picked: boolean; d: 0 | 1 }) {
  const ch = useStore((s) => s.console.channels[id])
  useKnobFocusSubscription()
  const pd = procOf(id, d)
  const dyn = ch.dynamics[pd]
  const open1ch = () => {
    useStore.getState().editSurface((s) => void (s.selected = id))
    useStore.getState().editPopup((x) => x.kind === 'DYNAMICS' && void (x.tab = '1ch'))
  }
  return (
    <div className="eq8-col">
      <ProcChannelButton id={id} list={list} picked={picked} />
      {/* Pressing the graph opens the 1ch tab of the channel (RM p63) */}
      <div className="dyn8-graph" onClick={open1ch}>
        <div className="dyn8-leds">
          <MeterBar db={-Infinity} className="h" />
        </div>
        <DynGraph dyn={dyn} size={70} />
        <div className="eq8-type">{dyn.type}</div>
      </div>
      <ScreenKnob color="white" size={38} angle={angle(dynParamPos(dyn, 'threshold', isInput(id), pd))} value={dyn.threshold} caption="THRESHOLD" {...knobFocus('dyn8:thr', `dyn8:thr@${col}`, undefined, turn(id, pd === 0 ? 'dyn1' : 'dyn2'))} />
      <ScreenButton variant="on" on={dyn.on} className="dyn8-on" onPress={() => editDyn(id, pd, (x) => void (x.on = !x.on))}>
        ON
      </ScreenButton>
    </div>
  )
}

/** Grid cell (RM p64): type (other than GATE/COMPRESSOR), output and GR meters, threshold. */
function DynCell({ id, list, picked, d }: { id: string; list: string[]; picked: boolean; d: 0 | 1 }) {
  const ch = useStore((s) => s.console.channels[id])
  const dyn = ch.dynamics[procOf(id, d)]
  const showType = !['GATE', 'COMPRESSOR'].includes(dyn.type)
  const open1ch = () => {
    useStore.getState().editSurface((s) => void (s.selected = id))
    useStore.getState().editPopup((x) => x.kind === 'DYNAMICS' && void (x.tab = '1ch'))
  }
  return (
    <div className="proc-cell">
      <ProcChannelButton id={id} list={list} picked={picked} className="small" />
      <div className={`proc-cell-body dyn-cell ${dyn.on ? 'on' : ''}`} onClick={open1ch}>
        <span className="dyn-cell-type">{showType ? dyn.type : ''}</span>
        <span className="dyn-cell-thr">{dyn.threshold}dB</span>
        <div className="dyn-cell-bars">
          <MeterBar db={-Infinity} className="h" />
          <MeterBar db={-Infinity} className="h" />
          <MeterBar db={-Infinity} className="h" />
        </div>
      </div>
    </div>
  )
}

export function DynamicsWindow() {
  const p = useStore((s) => s.surface.popup)
  const selected = useStore((s) => s.surface.selected)
  const buffer = useStore((s) => s.surface.dynBuffer)
  const c = useStore((s) => s.console)
  useStore((s) => s.surface.centralogic)
  if (p?.kind !== 'DYNAMICS') return null
  const { editSurface, editPopup, editConsole } = useStore.getState()
  const id = displayId(selected)
  const d = procOf(id, p.d)
  const dyn = c.channels[id].dynamics[d]
  const targets = procTargets(p.range, selected)
  const single = targets.length === withPartner(id).length
  const pasteTo = targets.filter((t) => canPasteDyn(buffer, c.channels[t].dynamics[procOf(t, p.d)]))
  const picked = (x: string) => (p.range.length > 1 ? p.range.includes(x) : x === id)
  const setTab = (tab: ProcTab) => {
    // KEY IN CUE is canceled when its button leaves the screen (RM p62)
    if (tab !== '1ch') useStore.getState().editMonitor(cancelOtherCue)
    editPopup((x) => x.kind === 'DYNAMICS' && void (x.tab = tab))
  }
  const closeConfirm = () => editPopup((x) => x.kind === 'DYNAMICS' && void (x.confirm = false))

  const tools = (
    <ToolButtons
      onLibrary={() => openProcLibrary('dynamics')}
      onDefault={() => editPopup((x) => x.kind === 'DYNAMICS' && void (x.confirm = true))}
      onCopy={single ? () => editSurface((s) => void (s.dynBuffer = structuredClone(dyn))) : undefined}
      onPaste={
        buffer && pasteTo.length
          ? () => editConsole((x) => pasteTo.forEach((t) => (x.channels[t].dynamics[procOf(t, p.d)] = structuredClone(buffer))))
          : undefined
      }
      onCompare={
        single && canPasteDyn(buffer, dyn)
          ? () => {
              const current = structuredClone(dyn)
              editConsole((x) => withPartner(id).forEach((t) => (x.channels[t].dynamics[d] = structuredClone(buffer))))
              editSurface((s) => void (s.dynBuffer = current))
            }
          : undefined
      }
    />
  )

  let body
  if (p.tab === '1ch') body = <Dyn1ch id={id} d={d} />
  else if (p.tab === '8ch') {
    const list = proc8()
    body = (
      <div className="eq8">
        {list.map((x, i) => (
          <Dyn8Column key={x} id={x} col={i} list={list} picked={picked(x)} d={p.d} />
        ))}
      </div>
    )
  } else {
    const list = procGrid(p.tab)
    body = (
      <div className="proc-grid">
        {list.map((x) => (
          <DynCell key={x} id={x} list={list} picked={picked(x)} d={p.d} />
        ))}
      </div>
    )
  }

  // Output channels have only Dynamics 1 (RM p61)
  const n = p.tab === '1ch' ? d : p.tab === 'output' ? 0 : p.d
  return (
    <Window title={`DYNAMICS ${n + 1}`} titleExtra={tools} tabs={procTabs(p.tab, setTab)}>
      {body}
      {p.keySource && p.tab === '1ch' && <KeyInSourceWindow id={id} d={d} />}
      {p.lib && (
        <LibraryWindow
          kind="dynamics"
          ui={p.lib}
          id={id}
          d={d}
          targets={targets}
          single={single}
          snapshot={() => structuredClone(useStore.getState().console.channels[id].dynamics[d])}
          recall={(e) => editConsole((x) => targets.forEach((t) => recallDyn(x, t, procOf(t, p.d), e)))}
          onClose={closeProcLibrary}
        />
      )}
      {p.confirm && (
        // DEFAULT asks for confirmation (OM p26). TODO(verify): dialog text
        <ConfirmDialog
          message="Initialize dynamics settings?"
          onOk={() => {
            editConsole((x) => targets.forEach((t) => defaultDyn(x.channels[t], t, procOf(t, p.d))))
            closeConfirm()
          }}
          onCancel={closeConfirm}
        />
      )}
    </Window>
  )
}
