// TO STEREO/MONO window: 8ch, CH 1-48, CH 49-72/ST IN and OUTPUT tabs (RM p34-35).

import { channelKind, channelLabel } from '../../../model/ids'
import { formatPan, PAN_LIMIT } from '../../../model/fader'
import { CSR_MAX, pressLcrMode, pressPanMode } from '../../../model/stereo'
import type { ChannelState } from '../../../model/console'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'
import { knobAngle } from '../../params'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { OverIndicator } from '../OverIndicator'
import { ScreenButton, ScreenKnob } from '../widgets'
import { ChannelHead } from './GainPatchWindow'
import { toStereo8, toStereoGrid } from './toStereoChannels'
import { Window } from './Window'

type TS = Extract<Popup, { kind: 'TO_STEREO' }>

/** Edit both sides of a stereo pair together (RM p6). */
function edit(ids: string[], fn: (ch: ChannelState, id: string) => void) {
  useStore.getState().editConsole((c) => {
    for (const id of ids) fn(c.channels[id], id)
  })
}

const isStereoSource = (id: string) => channelKind(id) === 'stin'

/** One mode box: two LEDs and a MODE button (RM p34). */
function ModeBox({ ids, modes, press }: { ids: string[]; modes: [string, boolean][]; press: (ch: ChannelState, id: string) => void }) {
  return (
    <div className="ts-mode">
      {modes.map(([label, on]) => (
        <div key={label} className="ts-led-row">
          <span className={`ts-led ${on ? 'on' : ''}`} />
          {label}
        </div>
      ))}
      <ScreenButton className="ts-mode-btn" onPress={() => edit(ids, press)}>
        ⇕MODE
      </ScreenButton>
    </div>
  )
}

function PanKnob({ ids, row, knob, size }: { ids: string[]; row: string; knob: string; size: number }) {
  const ch = useStore((s) => s.console.channels[ids[0]])
  const balance = isStereoSource(ids[0]) && ch.panMode === 'balance'
  return (
    <div className="ts-pan">
      <span className="ts-sigma">
        <OverIndicator id={ids[0]}>Σ</OverIndicator>
      </span>
      <ScreenKnob color="red" size={size} angle={knobAngle(ch.pan, -PAN_LIMIT, PAN_LIMIT)} value={formatPan(ch.pan)} caption={balance ? 'BAL' : 'PAN'} {...knobFocus(row, knob)} />
    </div>
  )
}

/** One channel of the 8ch tab (RM p34). */
function Column({ ids, col }: { ids: string[]; col: number }) {
  const ch = useStore((s) => s.console.channels[ids[0]])
  useKnobFocusSubscription()
  const lcr = ch.lcr
  return (
    <div className="ts-col">
      <ChannelHead id={ids[0]} />
      <ModeBox
        ids={ids}
        modes={[
          ['ST/MONO', !ch.lcr],
          ['LCR', ch.lcr],
        ]}
        press={pressLcrMode}
      />
      {lcr ? (
        <>
          <ScreenButton variant="plain" on={ch.lcrOn} className="ts-btn ts-lcr" onPress={() => edit(ids, (x) => void (x.lcrOn = !x.lcrOn))}>
            LCR
          </ScreenButton>
          <ScreenKnob color="white" size={34} angle={knobAngle(ch.csr, 0, CSR_MAX)} value={ch.csr} caption="CSR" {...knobFocus('ts:csr', `csr@${col}`)} />
        </>
      ) : (
        <>
          <ScreenButton variant="red" on={ch.toStereo} className="ts-btn" onPress={() => edit(ids, (x) => void (x.toStereo = !x.toStereo))}>
            ST
          </ScreenButton>
          <ScreenButton variant="plain" on={ch.toMono} className="ts-btn ts-mono" onPress={() => edit(ids, (x) => void (x.toMono = !x.toMono))}>
            MONO
          </ScreenButton>
        </>
      )}
      <PanKnob ids={ids} row="ts:pan" knob={`pan@${col}`} size={40} />
      {isStereoSource(ids[0]) && (
        <ModeBox
          ids={ids}
          modes={[
            ['PAN', ch.panMode === 'pan'],
            ['BALANCE', ch.panMode === 'balance'],
          ]}
          press={pressPanMode}
        />
      )}
    </div>
  )
}

/** One cell of the CH 1-48 / CH 49-72 ST IN / OUTPUT tabs (RM p35). */
function Cell({ ids, index, tab }: { ids: string[]; index: number; tab: TS['tab'] }) {
  const ch = useStore((s) => s.console.channels[ids[0]])
  useKnobFocusSubscription()
  const lcr = ch.lcr
  const label = isStereoSource(ids[0]) ? `ST IN${ids[0].slice(4, -1)}` : channelLabel(ids[0])
  return (
    <div className="gp-cell ts-cell">
      <div className={`gp-cell-head cn-${ch.color}`} onClick={() => useStore.getState().editSurface((s) => void (s.selected = ids[0]))}>
        <div>{label}</div>
        <b>{ch.name}</b>
      </div>
      <div className="gp-cell-body">
        {/* Pressing a knob assigns its row of eight to the multifunction knobs; the id carries the column for TOUCH AND TURN (RM p35) */}
        <PanKnob ids={ids} row={`tsg:${tab}:${Math.floor(index / 8)}`} knob={`${ids[0]}@${index % 8}`} size={28} />
        <div className="ts-ind">
          {lcr ? (
            <span className={`ts-tag ${ch.lcrOn ? 'lcr' : ''}`}>LCR</span>
          ) : (
            <>
              <span className={`ts-tag ${ch.toStereo ? 'st' : ''}`}>ST</span>
              <span className={`ts-tag ${ch.toMono ? 'mono' : ''}`}>MONO</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function ToStereoWindow() {
  const popup = useStore((s) => s.surface.popup) as TS
  useStore((s) => s.surface.centralogic)
  useStore((s) => s.surface.selected)
  const setTab = (tab: TS['tab']) => useStore.getState().editPopup((p) => p.kind === 'TO_STEREO' && void (p.tab = tab))
  const tabs = (['8ch', '1-48', '49-72', 'output'] as const).map((t) => ({
    label: { '8ch': '8ch', '1-48': 'CH 1-48', '49-72': 'CH 49-72 ST IN', output: 'OUTPUT' }[t],
    on: popup.tab === t,
    onPress: () => setTab(t),
  }))
  return (
    <Window title="TO STEREO / MONO" tabs={tabs}>
      {popup.tab === '8ch' ? (
        <div className="ts-8">
          {toStereo8().map((ids, i) => (
            <Column key={ids[0]} ids={ids} col={i} />
          ))}
        </div>
      ) : (
        <div className="gp-grid">
          {toStereoGrid(popup.tab).map((ids, i) => (
            <Cell key={ids[0]} ids={ids} index={i} tab={popup.tab} />
          ))}
        </div>
      )}
    </Window>
  )
}
