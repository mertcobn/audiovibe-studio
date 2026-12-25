// GAIN/PATCH window: 1ch, 8ch, CH 1-48, CH 49-72/ST IN and OUTPUT tabs (RM p29-32).

import { setGc } from '../../../model/gainComp'
import { ChannelIcon } from '../ChannelIcon'
import { produce } from 'immer'
import type { ReactNode } from 'react'
import { channelLabel, isInput, MONO_INPUT_IDS, OUTPUT_IDS, ST_IN_IDS } from '../../../model/ids'
import { danteSourceLabel } from '../../../model/dante'
import { HA_GAIN_MAX, HA_GAIN_MIN, headAmpOf } from '../../../model/headamp'
import { portName } from '../../../model/patch'
import type { Popup } from '../../../model/surface'
import { gainPatch8 } from '../multifunction'
import { useStore } from '../../store'
import { DIGITAL_GAIN_MAX, DIGITAL_GAIN_MIN, knobAngle } from '../../params'
import { patchLabel } from '../../labels'
import { ScreenButton, ScreenKnob } from '../widgets'
import { Window } from './Window'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'

type GP = Extract<Popup, { kind: 'GAIN_PATCH' }>

function useFocus() {
  useKnobFocusSubscription()
}

/** Head amp switches are I/O device settings, not scene data. */
function togglePhantom(id: string) {
  useStore.setState((st) => ({
    console: produce(st.console, (c) => {
      const ha = headAmpOf(c, id)
      if (ha) ha.phantom = !ha.phantom
    }),
  }))
}

function openPatch(id: string) {
  useStore.getState().openPopup({ kind: 'PATCH_NAME', channel: id, tab: 'patch', category: -1 })
}

function PatchButton({ id }: { id: string }) {
  const c = useStore((s) => s.console)
  const port = c.patch.input[id]
  const m = port && /^DANTE(\d+)$/.exec(port)
  const sub = m ? danteSourceLabel(c.dante.inputPatch[Number(m[1]) - 1]) : port?.startsWith('FX') ? 'EFFECT' : ''
  return (
    <button type="button" className="gp-patch" onClick={() => openPatch(id)}>
      <b>{isInput(id) ? portName(port) : patchLabel(c, id)}</b>
      <small>{sub}</small>
      <span className="sb-popup" />
    </button>
  )
}

export function ChannelHead({ id }: { id: string }) {
  const ch = useStore((s) => s.console.channels[id])
  const selected = useStore((s) => s.surface.selected === id)
  return (
    <button type="button" className={`gp-head ${selected ? `bg-${ch.color}` : `cn-${ch.color}`} with-icon`} onClick={() => useStore.getState().editSurface((s) => void (s.selected = id))}>
      <ChannelIcon icon={ch.icon} />
      <div>{channelLabel(id)}</div>
      <div className="gp-head-name">{ch.name}</div>
    </button>
  )
}

/** One column of the 8ch tab (RM p30). */
function Column8({ id, col }: { id: string; col: number }) {
  const c = useStore((s) => s.console)
  useFocus()
  const { editChannels } = useStore.getState()
  const ch = c.channels[id]
  const ha = headAmpOf(c, id)
  return (
    <div className="gp-col">
      <ChannelHead id={id} />
      <PatchButton id={id} />
      {ha ? (
        <>
          <ScreenButton variant="red" on={ha.phantom} className="gp-btn" onPress={() => togglePhantom(id)}>
            +48V
          </ScreenButton>
          <ScreenKnob color="white" size={36} angle={knobAngle(ha.gain, HA_GAIN_MIN, HA_GAIN_MAX)} value={ha.gain} caption="A.GAIN" {...knobFocus('gp8:a', `a@${col}`)} />
          <ScreenButton variant="on" on={ch.gc} className="gp-btn" onPress={() => useStore.getState().editConsole((c) => setGc(c, id, !c.channels[id].gc))}>
            GC
          </ScreenButton>
          <ScreenButton variant="on" on={ch.agDgLink} className="gp-btn tall" onPress={() => editChannels([id], (x) => void (x.agDgLink = !x.agDgLink))}>
            AG➔DG
            <br />
            LINK
          </ScreenButton>
        </>
      ) : (
        <div className="gp-noha" />
      )}
      <ScreenButton variant="on" on={ch.phase} className={`gp-btn ${ch.phase ? 'phase-on' : ''}`} onPress={() => editChannels([id], (x) => void (x.phase = !x.phase))}>
        ø
      </ScreenButton>
      <ScreenKnob color="white" size={32} angle={knobAngle(ch.digitalGain, DIGITAL_GAIN_MIN, DIGITAL_GAIN_MAX)} value={ch.digitalGain.toFixed(1)} caption="D.GAIN" {...knobFocus('gp8:d', `d@${col}`)} />
      <span className="gp-colidx">{col + 1}</span>
    </div>
  )
}

/** One cell of the CH 1-48 / CH 49-72 tabs (RM p32). */
function Cell({ id, param }: { id: string; param: GP['param'] }) {
  const c = useStore((s) => s.console)
  useFocus()
  const ch = c.channels[id]
  const ha = headAmpOf(c, id)
  let body: ReactNode
  if (param === 'patch') body = <PatchButton id={id} />
  else if (param === 'digital')
    body = <ScreenKnob color="white" size={28} angle={knobAngle(ch.digitalGain, DIGITAL_GAIN_MIN, DIGITAL_GAIN_MAX)} value={ch.digitalGain.toFixed(1)} {...knobFocus(`gpc:d:${id}`, id)} />
  else if (ha) body = <ScreenKnob color="white" size={28} angle={knobAngle(ha.gain, HA_GAIN_MIN, HA_GAIN_MAX)} value={ha.gain} {...knobFocus(`gpc:a:${id}`, id)} />
  else body = <div className="gp-cell-port">{portName(c.patch.input[id])}</div> // no head amp: the patched port is shown (RM p32)
  return (
    <div className="gp-cell">
      <div className={`gp-cell-head cn-${ch.color}`} onClick={() => useStore.getState().editSurface((s) => void (s.selected = id))}>
        <div>{channelLabel(id)}</div>
        <b>{ch.name}</b>
      </div>
      <div className="gp-cell-body">
        {body}
        <div className="gp-cell-tags">
          {param !== 'patch' && ha && <span className={`ov-tag ${ha.phantom ? 'lit' : ''}`}>+48V</span>}
          <span className={`ov-tag ${ch.phase ? 'lit' : ''}`}>ø</span>
        </div>
      </div>
    </div>
  )
}

export function GainPatchWindow() {
  const popup = useStore((s) => s.surface.popup) as GP
  const selected = useStore((s) => s.surface.selected)
  useStore((s) => s.surface.centralogic)
  const { editPopup, editConsole } = useStore.getState()
  const setTab = (tab: GP['tab']) => editPopup((p) => p.kind === 'GAIN_PATCH' && void (p.tab = tab))
  const setParam = (param: GP['param']) => editPopup((p) => p.kind === 'GAIN_PATCH' && void (p.param = param))
  const all = (k: 'gc' | 'agDgLink', v: boolean) =>
    editConsole((c) => {
      for (const id of MONO_INPUT_IDS) {
        if (k === 'gc') setGc(c, id, v)
        else c.channels[id][k] = v
      }
    })
  const tabs = (['1ch', '8ch', '1-48', '49-72', 'output'] as const).map((t) => ({
    label: { '1ch': '1ch', '8ch': '8ch', '1-48': 'CH 1-48', '49-72': 'CH 49-72 ST IN', output: 'OUTPUT' }[t],
    on: popup.tab === t,
    onPress: () => setTab(t),
  }))
  const big = popup.tab === '1-48' || popup.tab === '49-72'
  const toolbar = (
    <>
      <button type="button" className="win-tool gray" onClick={() => all('gc', true)}>
        GC
        <br />
        ALL ON
      </button>
      <button type="button" className="win-tool gray" onClick={() => all('gc', false)}>
        GC
        <br />
        ALL OFF
      </button>
      {big ? (
        <div className="gp-paramsel">
          {(['analog', 'digital', 'patch'] as const).map((p) => (
            <button key={p} type="button" className={`gp-param ${popup.param === p ? 'on' : ''}`} onClick={() => setParam(p)}>
              {p === 'patch' ? 'PATCH' : `${p.toUpperCase()}\nGAIN`}
            </button>
          ))}
        </div>
      ) : (
        <>
          <button type="button" className="win-tool gray" onClick={() => all('agDgLink', true)}>
            AG➔DG
            <br />
            ALL ON
          </button>
          <button type="button" className="win-tool gray" onClick={() => all('agDgLink', false)}>
            AG➔DG
            <br />
            ALL OFF
          </button>
        </>
      )}
    </>
  )
  let body: ReactNode
  if (popup.tab === '8ch') {
    body = (
      <div className="gp-8">
        {gainPatch8().map((id, i) => (
          <Column8 key={id} id={id} col={i} />
        ))}
      </div>
    )
  } else if (popup.tab === '1ch') {
    const id = isInput(selected) ? selected : 'CH1'
    body = (
      <div className="gp-1">
        <Column8 id={id} col={0} />
      </div>
    )
  } else if (popup.tab === 'output') {
    body = (
      <div className="gp-grid">
        {OUTPUT_IDS.map((id) => (
          <div key={id} className="gp-cell">
            <div className="gp-cell-head" onClick={() => useStore.getState().editSurface((s) => void (s.selected = id))}>
              <div>{channelLabel(id)}</div>
            </div>
            <div className="gp-cell-body">
              <PatchButton id={id} />
            </div>
          </div>
        ))}
      </div>
    )
  } else {
    const ids = popup.tab === '1-48' ? MONO_INPUT_IDS.slice(0, 48) : MONO_INPUT_IDS.slice(48)
    body = (
      <div className="gp-grid">
        {ids.map((id) => (
          <Cell key={id} id={id} param={popup.param} />
        ))}
        {popup.tab === '49-72' && (
          <>
            <div className="gp-sep">ST IN</div>
            {ST_IN_IDS.map((id) => (
              <Cell key={id} id={id} param={popup.param} />
            ))}
          </>
        )}
      </div>
    )
  }
  return (
    <Window title="GAIN / PATCH" titleExtra={toolbar} tabs={tabs}>
      {body}
    </Window>
  )
}
