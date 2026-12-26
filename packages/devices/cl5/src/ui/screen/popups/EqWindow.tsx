// HPF/EQ window: 1ch, 8ch, CH 1-48, CH 49-72/ST IN and OUTPUT tabs (RM p58-60), with the
// tool buttons (OM p22, p26-27). EQ does not change the sound yet (plan §4.2).

import { useRta } from '../rtaUi'
import { ChannelIcon } from '../ChannelIcon'
import { useState } from 'react'
import { isInput } from '../../../model/ids'
import { channelPort, HA_HPF_HZ } from '../../../model/gainComp'
import { headAmpOf } from '../../../model/headamp'
import { useNetwork } from '../../network'
import {
  applyEq, bandFilterAvailable, bandGainText, canPasteEq, defaultEq, EQ_BAND_NAMES, eqSettings, flatEq, hasQ, isPassFilter, toggleBandFilter, type BandFilter,
} from '../../../model/eq'
import type { ProcTab } from '../../../model/surface'
import { useStore } from '../../store'
import { formatFreq, knobAngle, turnChannels, type ParamKey } from '../../params'
import { EqGraph, ScreenButton, ScreenKnob } from '../widgets'
import { OverIndicator } from '../OverIndicator'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { ConfirmDialog, Window } from './Window'
import { LevelMeters, ProcChannelButton, ToolButtons } from './ProcParts'
import { LibraryWindow } from './LibraryWindow'
import { closeProcLibrary, openProcLibrary } from './libraryActions'
import { eqLib, recallEq } from '../../../model/library'
import { displayId, procGrid, proc8, procTabs, procTargets, withPartner } from './procChannels'

const edit = (id: string, fn: Parameters<ReturnType<typeof useStore.getState>['editChannels']>[1]) =>
  useStore.getState().editChannels(withPartner(id), fn)
const turn = (id: string, key: ParamKey) => (d: number, fine: boolean) => turnChannels(withPartner(id), key, d, fine)

function FilterButton({ id, f }: { id: string; f: BandFilter }) {
  const bands = useStore((s) => s.console.channels[id].eq.bands)
  const on = bands[f === 'lshelf' || f === 'hpf' ? 3 : 0].type === f
  return (
    <ScreenButton variant="on" on={on} className={`eq-filter eq-filter-${f}`} onPress={() => edit(id, (ch) => toggleBandFilter(ch, f))}>
      {/* Filter pictures of the RM p58 screenshot */}
      <svg viewBox="0 0 30 14" width={30} height={14}>
        {f === 'lshelf' && <path d="M2 4H10L16 10H28" />}
        {f === 'hshelf' && <path d="M2 10H14L20 4H28" />}
        {f === 'hpf' && <path d="M4 13L12 4H28" />}
        {f === 'lpf' && <path d="M2 4H18L26 13" />}
      </svg>
    </ScreenButton>
  )
}

/**
 * Knob row of the 1ch tab: columns 3-8 hold the HIGH MID + HIGH (upper row) or LOW + LOW MID
 * (lower row) knobs (RM p58 screenshot). ATT and HPF FREQUENCY (columns 1-2) belong to both
 * rows. TODO(verify): which row they join on the real console.
 */
const ROW_BANDS: Record<'top' | 'bot', [number, number]> = { top: [1, 0], bot: [3, 2] }

function sharedKnob(col: number, fn: (d: number, fine: boolean) => void) {
  const s = useStore.getState().surface
  const row = s.overviewFocus === 'eq1:bot' ? 'eq1:bot' : 'eq1:top'
  const other = row === 'eq1:top' ? 'eq1:bot' : 'eq1:top'
  knobFocus(other, `${other}@${col}`, undefined, fn)
  return knobFocus(row, `${row}@${col}`, undefined, fn)
}

function BandKnobs({ id, row }: { id: string; row: 'top' | 'bot' }) {
  const bands = useStore((s) => s.console.channels[id].eq.bands)
  useKnobFocusSubscription()
  const r = `eq1:${row}`
  return (
    <div className={`eq1-row eq1-${row}`}>
      {ROW_BANDS[row].map((b, k) => {
        const band = bands[b]
        const col = 2 + k * 3
        return (
          <div key={b} className="eq1-band">
            <div className="eq1-band-name">{EQ_BAND_NAMES[b]}</div>
            <div className="eq1-band-knobs">
              {hasQ(band) ? (
                <ScreenKnob color="green" size={34} angle={knobAngle(Math.log(band.q), Math.log(0.1), Math.log(10))} value={band.q.toFixed(2)} caption="Q" {...knobFocus(r, `${r}@${col}`, undefined, turn(id, `eq:${b}:q`))} />
              ) : (
                <div className="eq1-noq" />
              )}
              <ScreenKnob color="green" size={40} angle={knobAngle(Math.log(band.freq), Math.log(20), Math.log(20000))} value={formatFreq(band.freq)} caption="FREQUENCY" {...knobFocus(r, `${r}@${col + 1}`, undefined, turn(id, `eq:${b}:freq`))} />
              <ScreenKnob color="green" size={34} angle={isPassFilter(band) ? (band.filterOff ? -135 : 135) : knobAngle(band.gain, -18, 18)} value={bandGainText(band)} caption="GAIN" {...knobFocus(r, `${r}@${col + 2}`, undefined, turn(id, `eq:${b}:gain`))} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Eq1ch({ id }: { id: string }) {
  const ch = useStore((s) => s.console.channels[id])
  const ha = useStore((s) => (isInput(id) ? headAmpOf(s.console, id) : undefined))
  const haPort = useStore((s) => (isInput(id) ? channelPort(s.console, id) : null))
  const haHz = useNetwork((s) => (haPort && s.hpfHz[haPort]) || HA_HPF_HZ)
  useKnobFocusSubscription()
  const [rta, setRta] = useState({ on: false, hold: false })
  const levels = useRta(rta.on ? { node: id, post: true } : null, { hold: rta.hold })
  const input = isInput(id)
  const label = id.startsWith('STIN') ? `ST IN${id.slice(4, -1)}` : id === 'STL' ? 'STEREO' : id
  return (
    <div className="eq1">
      <div className={`eq1-name eqn-${ch.color} with-icon`}>
        <ChannelIcon icon={ch.icon} />
        <span>{label}</span>
        <b>{ch.name}</b>
      </div>
      <div className="eq1-low-btns">
        <FilterButton id={id} f="lshelf" />
        {bandFilterAvailable(id, 'hpf') && <FilterButton id={id} f="hpf" />}
      </div>
      {/* RTA overlays the spectrum after EQ on the graph (RM p59 8) */}
      <div className="eq1-rta">
        <span>RTA</span>
        <ScreenButton variant="plain" on={rta.on} onPress={() => setRta({ ...rta, on: !rta.on })}>
          ON
        </ScreenButton>
        <ScreenButton variant="plain" on={rta.hold} onPress={() => setRta({ ...rta, hold: !rta.hold })}>
          HOLD
        </ScreenButton>
      </div>
      <ScreenButton variant="plain" className="eq1-flat" onPress={() => edit(id, flatEq)}>
        FLAT
      </ScreenButton>
      <div className="eq1-high-btns">
        <FilterButton id={id} f="hshelf" />
        <FilterButton id={id} f="lpf" />
      </div>
      <ScreenButton variant="on" on={ch.eq.on} className="eq1-on" onPress={() => edit(id, (x) => void (x.eq.on = !x.eq.on))}>
        ON
      </ScreenButton>
      <div className="eq1-types">
        {(['I', 'II'] as const).map((t) => (
          <ScreenButton key={t} variant="plain" on={ch.eq.type === t} onPress={() => edit(id, (x) => void (x.eq.type = t))}>
            TYPE
            <br />
            {t}
          </ScreenButton>
        ))}
      </div>
      <div className="eq1-graph">
        <EqGraph eq={ch.eq} hpf={input ? ch.hpf : undefined} width={502} height={135} labels full rta={rta.on ? levels : undefined} />
      </div>
      <div className="eq1-meters">
        <LevelMeters id={id} />
      </div>
      <div className="eq1-knobs">
        <div className="eq1-att">
          <ScreenKnob color="white" size={40} angle={knobAngle(ch.eq.att, -96, 0)} value={ch.eq.att.toFixed(1)} caption="ATT" {...sharedKnob(0, turn(id, 'att'))} />
          {ha && (
            // HPF of the head amp the channel is patched to (RM p59 N, O; the Rio's HPF, I/O DEVICE RM p156),
            // as the HA field of SELECTED CHANNEL VIEW shows it (RM p8). TODO(verify): the Rio3224-D HPF frequency (80 Hz)
            <div className="eq1-hahpf">
              <span>HA HPF</span>
              <span className={`eq1-ind ${ha.hpf ? 'lit' : ''}`}>ON</span>
              <span className="eq1-hafreq">{haHz < 100 ? haHz.toFixed(1) : Math.round(haHz)}</span>
              <small>FREQUENCY</small>
            </div>
          )}
        </div>
        {input ? (
          <div className="eq1-hpf">
            <span>HPF</span>
            <ScreenButton variant="on" on={ch.hpf.on} onPress={() => edit(id, (x) => void (x.hpf.on = !x.hpf.on))}>
              ON
            </ScreenButton>
            <ScreenKnob color="green" size={36} angle={knobAngle(Math.log(ch.hpf.freq), Math.log(20), Math.log(600))} value={formatFreq(ch.hpf.freq)} caption="FREQUENCY" {...sharedKnob(1, turn(id, 'hpf'))} />
            <div className="eq1-slope">
              {([-6, -12] as const).map((sl) => (
                <ScreenButton key={sl} variant="on" on={ch.hpf.slope === sl} onPress={() => edit(id, (x) => void (x.hpf.slope = sl))}>
                  {sl}dB
                  <br />
                  /oct
                </ScreenButton>
              ))}
            </div>
          </div>
        ) : (
          <div className="eq1-hpf" />
        )}
        <BandKnobs id={id} row="top" />
        <BandKnobs id={id} row="bot" />
      </div>
    </div>
  )
}

function Eq8Column({ id, col, list, picked }: { id: string; col: number; list: string[]; picked: boolean }) {
  const ch = useStore((s) => s.console.channels[id])
  useKnobFocusSubscription()
  return (
    <div className="eq8-col">
      <ProcChannelButton id={id} list={list} picked={picked} />
      <div className="eq8-graph">
        <EqGraph eq={ch.eq} hpf={isInput(id) ? ch.hpf : undefined} width={72} height={30} />
      </div>
      <div className="eq8-type">TYPE {ch.eq.type}</div>
      <div className="eq8-on">
        <span className="eq8-clip">
          <OverIndicator id={id}> </OverIndicator>
        </span>
        <ScreenButton variant="on" on={ch.eq.on} onPress={() => edit(id, (x) => void (x.eq.on = !x.eq.on))}>
          ON
        </ScreenButton>
      </div>
      {isInput(id) && (
        <div className="eq8-hpf">
          <span>HPF</span>
          <ScreenKnob color="green" size={38} angle={knobAngle(Math.log(ch.hpf.freq), Math.log(20), Math.log(600))} value={formatFreq(ch.hpf.freq)} caption="FREQUENCY" {...knobFocus('eq8:hpf', `eq8:hpf@${col}`, undefined, turn(id, 'hpf'))} />
          <ScreenButton variant="on" on={ch.hpf.on} onPress={() => edit(id, (x) => void (x.hpf.on = !x.hpf.on))}>
            ON
          </ScreenButton>
        </div>
      )}
    </div>
  )
}

/** Grid tabs: display only; the channel select buttons choose channels for the tool buttons (RM p60). */
function EqCell({ id, list, picked }: { id: string; list: string[]; picked: boolean }) {
  const ch = useStore((s) => s.console.channels[id])
  return (
    <div className="proc-cell">
      <ProcChannelButton id={id} list={list} picked={picked} className="small" />
      <div className="proc-cell-body">
        <span className="proc-cell-clip">
          <OverIndicator id={id}> </OverIndicator>
        </span>
        <EqGraph eq={ch.eq} hpf={isInput(id) ? ch.hpf : undefined} width={74} height={34} />
      </div>
    </div>
  )
}

export function EqWindow() {
  const p = useStore((s) => s.surface.popup)
  const selected = useStore((s) => s.surface.selected)
  const buffer = useStore((s) => s.surface.eqBuffer)
  const c = useStore((s) => s.console)
  useStore((s) => s.surface.centralogic)
  if (p?.kind !== 'EQ') return null
  const { editSurface, editPopup, editConsole } = useStore.getState()
  const id = displayId(selected)
  const targets = procTargets(p.range, selected)
  const single = targets.length === withPartner(id).length
  const pasteTo = targets.filter((t) => canPasteEq(buffer, t))
  const picked = (x: string) => (p.range.length > 1 ? p.range.includes(x) : x === id)
  const setTab = (tab: ProcTab) => editPopup((x) => x.kind === 'EQ' && void (x.tab = tab))

  const tools = (
    <ToolButtons
      onLibrary={() => openProcLibrary(eqLib(id))}
      onDefault={() => editPopup((x) => x.kind === 'EQ' && void (x.confirm = true))}
      // COPY needs a single source channel (OM p27 NOTE)
      onCopy={single ? () => editSurface((s) => void (s.eqBuffer = eqSettings(c.channels[id], id))) : undefined}
      onPaste={buffer && pasteTo.length ? () => editConsole((x) => pasteTo.forEach((t) => applyEq(x.channels[t], buffer))) : undefined}
      onCompare={
        single && canPasteEq(buffer, id)
          ? () => {
              const current = eqSettings(c.channels[id], id)
              editConsole((x) => withPartner(id).forEach((t) => applyEq(x.channels[t], buffer)))
              editSurface((s) => void (s.eqBuffer = current))
            }
          : undefined
      }
    />
  )

  let body
  if (p.tab === '1ch') body = <Eq1ch id={id} />
  else if (p.tab === '8ch') {
    const list = proc8()
    body = (
      <div className="eq8">
        {list.map((x, i) => (
          <Eq8Column key={x} id={x} col={i} list={list} picked={picked(x)} />
        ))}
      </div>
    )
  } else {
    const list = procGrid(p.tab)
    body = (
      <div className="proc-grid">
        {list.map((x) => (
          <EqCell key={x} id={x} list={list} picked={picked(x)} />
        ))}
      </div>
    )
  }

  return (
    <Window title="HPF / EQ" titleExtra={tools} tabs={procTabs(p.tab, setTab)} className={p.tab === '8ch' ? 'eq-win-8ch' : undefined}>
      {body}
      {p.lib && (
        <LibraryWindow
          kind={eqLib(id)}
          ui={p.lib}
          id={id}
          targets={targets}
          single={single}
          snapshot={() => eqSettings(useStore.getState().console.channels[id], id)}
          recall={(e) => editConsole((x) => targets.forEach((t) => recallEq(x, t, e)))}
          onClose={closeProcLibrary}
        />
      )}
      {p.confirm && (
        // DEFAULT asks for confirmation (OM p26). TODO(verify): dialog text
        <ConfirmDialog
          message="Initialize EQ settings?"
          onOk={() => {
            editConsole((x) => targets.forEach((t) => defaultEq(x.channels[t], t)))
            editPopup((x) => x.kind === 'EQ' && void (x.confirm = false))
          }}
          onCancel={() => editPopup((x) => x.kind === 'EQ' && void (x.confirm = false))}
        />
      )}
    </Window>
  )
}

