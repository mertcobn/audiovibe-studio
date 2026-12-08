// INPUT DELAY window: 8ch, CH 1-48 and CH 49-72/ST IN tabs (RM p40-42).
// 8ch: multifunction knob n turns column n once a delay knob was touched; the Centralogic
// bank keys switch the eight channels (RM p41 NOTE). Grid tabs: the pressed knob follows the
// multifunction knobs (RM p42).

import { channelLabel, MONO_INPUT_IDS, ST_IN_IDS } from '../../../model/ids'
import { DELAY_MAX_MS, delayUnitLabel, formatDelay } from '../../../model/delay'
import type { Popup } from '../../../model/surface'
import { gainPatch8 } from '../multifunction'
import { useStore } from '../../store'
import { knobAngle } from '../../params'
import { ScreenButton, ScreenKnob } from '../widgets'
import { Window } from './Window'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { ChannelHead } from './GainPatchWindow'
import { DelayScaleButton, DelayScaleWindow } from './DelayScale'

type ID = Extract<Popup, { kind: 'INPUT_DELAY' }>

function toggleOn(id: string) {
  useStore.getState().editChannels([id], (x) => void (x.delay.on = !x.delay.on))
}

/** Value below a delay knob in the current scale, with its unit (nothing for ms, RM p41). */
function ScaleValue({ ms }: { ms: number }) {
  const s = useStore((st) => st.console.setup.delayScale)
  if (s.unit === 'ms') return null
  return (
    <>
      {formatDelay(ms, s)}
      <br />
      <small>{delayUnitLabel(s)}</small>
    </>
  )
}

function Column8({ id, col }: { id: string; col: number }) {
  const ch = useStore((s) => s.console.channels[id])
  useKnobFocusSubscription()
  return (
    <div className="dl-col">
      <ChannelHead id={id} />
      <div className="dl-ms">{ch.delay.ms.toFixed(2)}ms</div>
      <ScreenKnob color="blue" size={40} angle={knobAngle(ch.delay.ms, 0, DELAY_MAX_MS)} value={<ScaleValue ms={ch.delay.ms} />} {...knobFocus('dl8', `dl@${col}`)} />
      <ScreenButton variant="on" on={ch.delay.on} className="dl-on" onPress={() => toggleOn(id)}>
        ON
      </ScreenButton>
    </div>
  )
}

function Cell({ id }: { id: string }) {
  const ch = useStore((s) => s.console.channels[id])
  const selected = useStore((s) => s.surface.selected === id)
  useKnobFocusSubscription()
  return (
    <div className="dl-cell">
      <div className={`dl-cell-head ${selected ? `bg-${ch.color}` : `cn-${ch.color}`}`} onClick={() => useStore.getState().editSurface((s) => void (s.selected = id))}>
        <div>{channelLabel(id)}</div>
        <b>{ch.name}</b>
      </div>
      <div className="dl-cell-body">
        <ScreenKnob color="blue" size={28} angle={knobAngle(ch.delay.ms, 0, DELAY_MAX_MS)} {...knobFocus(`dlc:${id}`, id)} />
        <div className="dl-cell-vals">
          <span>{ch.delay.ms.toFixed(2)}</span>
          <small>ms</small>
          <span className="dl-cell-scale">
            <ScaleValue ms={ch.delay.ms} />
          </span>
        </div>
        <ScreenButton variant="on" on={ch.delay.on} className="dl-cell-on" onPress={() => toggleOn(id)}>
          ON
        </ScreenButton>
      </div>
    </div>
  )
}

export function InputDelayWindow() {
  const p = useStore((s) => s.surface.popup) as ID
  useStore((s) => s.surface.centralogic)
  useStore((s) => s.surface.selected)
  const setTab = (tab: ID['tab']) => useStore.getState().editPopup((x) => x.kind === 'INPUT_DELAY' && void (x.tab = tab))
  // Tab row of the RM p41-42 screenshots: an unused tab at each end
  const tabs = [
    { label: '----', on: false, onPress: () => {} },
    { label: '8ch', on: p.tab === '8ch', onPress: () => setTab('8ch') },
    { label: 'CH 1-48', on: p.tab === '1-48', onPress: () => setTab('1-48') },
    { label: 'CH 49-72 ST IN', on: p.tab === '49-72', onPress: () => setTab('49-72') },
    { label: '------', on: false, onPress: () => {} },
  ]
  return (
    <Window title="INPUT DELAY" titleExtra={<DelayScaleButton />} tabs={tabs}>
      {p.tab === '8ch' ? (
        <div className="dl-8">
          {gainPatch8().map((id, i) => (
            <Column8 key={id} id={id} col={i} />
          ))}
        </div>
      ) : (
        <div className="dl-grid">
          {(p.tab === '1-48' ? MONO_INPUT_IDS.slice(0, 48) : [...MONO_INPUT_IDS.slice(48), ...ST_IN_IDS]).map((id) => (
            <Cell key={id} id={id} />
          ))}
        </div>
      )}
      {p.scale && <DelayScaleWindow />}
    </Window>
  )
}
