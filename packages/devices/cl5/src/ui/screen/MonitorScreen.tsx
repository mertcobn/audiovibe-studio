// MONITOR screen: CUE, MONITOR, OSCILLATOR and TALKBACK fields (RM p104, p111, p115, p116-117;
// layout of the RM p104 screenshot). The monitor and cue signals are heard from build step 5.

import { monitorFaderAssign } from '../../model/monitorFader'
import { activeUser } from '../../model/userSetup'
import { useState } from 'react'
import { useStore } from '../store'
import { FADER_TOP_STEP, formatStep } from '../../model/fader'
import { MONO_INPUT_IDS, ST_IN_IDS } from '../../model/ids'
import { clearCue, DIMMER_MIN, nextOscMode, OSC_LEVEL_MIN, OSC_MODES, setCueMode, stepDb } from '../../model/monitor'
import { portName } from '../../model/patch'
import { knobAngle } from '../params'
import { ScreenButton } from './widgets'
import { AssignDots, MonKnob, MonMeters } from './MonitorParts'
import { editMon, faderTurn, openMonitorWindow, SOURCE_BUTTONS } from './monitorUi'

function DisplayButton({ onPress }: { onPress: () => void }) {
  return (
    <button type="button" className="mon-display" onClick={onPress}>
      <span className="sb-popup" />
    </button>
  )
}

function CueField() {
  const cue = useStore((s) => s.console.monitor.cue)
  const { editMonitor } = useStore.getState()
  return (
    <div className="mon-sec mon-cue">
      <div className="mon-sec-title">CUE</div>
      <DisplayButton onPress={() => openMonitorWindow('cue')} />
      <div className="mon-box mon-cuemode">
        <span>CUE MODE</span>
        <div>
          {(['MIX', 'LAST'] as const).map((m) => (
            <ScreenButton key={m} variant="on" on={cue.mode === m} onPress={() => editMonitor((c) => setCueMode(c, m))}>
              {m} CUE
            </ScreenButton>
          ))}
        </div>
      </div>
      {/* INPUT/DCA/OUTPUT CUE field: press to open the CUE window (RM p111) */}
      <div className="mon-cuepoints" onClick={() => openMonitorWindow('cue')}>
        <div>
          <span>INPUT</span>
          <b>{cue.input}</b>
          <small>{cue.inputTrim}</small>
        </div>
        <div>
          <span>DCA</span>
          <b>{cue.dca}</b>
          <small>{cue.dcaTrim}</small>
          <em className={cue.dcaUnity ? 'lit' : ''}>DCA UNITY</em>
        </div>
        <div>
          <span>OUTPUT</span>
          <b>{cue.output}</b>
          <small>{cue.outputTrim}</small>
        </div>
        <span className="sb-popup" />
      </div>
      <div className="mon-box mon-level">
        <span>LEVEL</span>
        <MonKnob id="cue:level" angle={knobAngle(cue.level, 0, FADER_TOP_STEP)} value={formatStep(cue.level)} turn={(d, f) => editMon((m) => void (m.cue.level = faderTurn(m.cue.level, d, f)))} />
      </div>
      <div className="mon-right">
        <ScreenButton variant="on" on={cue.outputOn} onPress={() => editMon((m) => void (m.cue.outputOn = !m.cue.outputOn))}>
          OUTPUT
        </ScreenButton>
        <ScreenButton variant="plain" onPress={() => editMonitor(clearCue)}>
          CLEAR
          <br />
          CUE
        </ScreenButton>
      </div>
    </div>
  )
}

function MonitorField() {
  const m = useStore((s) => s.console.monitor.monitor)
  const fassign = useStore((s) => monitorFaderAssign(activeUser(s.console.users)))
  return (
    <div className="mon-sec mon-mon">
      <div className="mon-sec-title">MONITOR</div>
      <DisplayButton onPress={() => openMonitorWindow('monitor')} />
      <div className="mon-box mon-source">
        <span>SOURCE SELECT</span>
        <div className="mon-source-grid">
          {SOURCE_BUTTONS.map(([src, label]) => (
            <ScreenButton key={src} variant="plain" on={m.source === src} className="mon-src" onPress={() => editMon((x) => void (x.monitor.source = src))}>
              {label}
            </ScreenButton>
          ))}
        </div>
      </div>
      <div className="mon-box mon-dim">
        <span>DIMMER</span>
        <MonKnob id="mon:dimmer" angle={knobAngle(m.dimmer, DIMMER_MIN, 0)} value={String(m.dimmer)} turn={(d) => editMon((x) => void (x.monitor.dimmer = stepDb(x.monitor.dimmer, d, DIMMER_MIN, 0)))} />
        <ScreenButton variant="on" on={m.dimmerOn} onPress={() => editMon((x) => void (x.monitor.dimmerOn = !x.monitor.dimmerOn))}>
          ON
        </ScreenButton>
      </div>
      <div className="mon-box mon-fader">
        <span>
          MONITOR
          <br />
          FADER
        </span>
        <MonKnob id="mon:fader" angle={knobAngle(m.fader, 0, FADER_TOP_STEP)} value={formatStep(m.fader)} turn={(d, f) => editMon((x) => void (x.monitor.fader = faderTurn(x.monitor.fader, d, f)))} />
        <span>
          FADER
          <br />
          ASSIGN
        </span>
        <b className="mon-fassign">{fassign}</b>
      </div>
      {/* Meter field: press to open the MONITOR window (RM p104) */}
      <div className="mon-meterfield" onClick={() => openMonitorWindow('monitor')}>
        <MonMeters labels={['L', 'R', 'C']} ids={['MONIL', 'MONIR', 'MONIC']} />
        <span className="sb-popup" />
      </div>
      <div className="mon-right">
        <ScreenButton variant="on" on={m.output} onPress={() => editMon((x) => void (x.monitor.output = !x.monitor.output))}>
          OUTPUT
        </ScreenButton>
        <ScreenButton variant="on" on={m.phonesLink} onPress={() => editMon((x) => void (x.monitor.phonesLink = !x.monitor.phonesLink))}>
          PHONES
          <br />
          LEVEL LINK
        </ScreenButton>
        <ScreenButton variant="on" on={m.mono} className="mon-mono" onPress={() => editMon((x) => void (x.monitor.mono = !x.monitor.mono))}>
          MONO
          <br />
          MONITOR
        </ScreenButton>
      </div>
    </div>
  )
}

function OscillatorField() {
  const o = useStore((s) => s.console.monitor.oscillator)
  const [tab, setTab] = useState<'in1' | 'in2' | 'out'>('out')
  const in1 = MONO_INPUT_IDS.slice(0, 48)
  const in2 = [...MONO_INPUT_IDS.slice(48), ...ST_IN_IDS]
  const has = (ids: string[]) => o.assign.some((a) => ids.includes(a))
  const outAssigned = o.assign.some((a) => !in1.includes(a) && !in2.includes(a))
  const tabs: [typeof tab, string, boolean][] = [
    ['in1', 'CH1-48', has(in1)],
    ['in2', 'CH49-72/STIN', has(in2)],
    ['out', 'OUTPUT', outAssigned],
  ]
  return (
    <div className="mon-sec mon-osc">
      <div className="mon-sec-title">OSCILLATOR</div>
      <DisplayButton onPress={() => openMonitorWindow('osc')} />
      <div className="mon-osc-level">
        <div className="mon-osc-name" />
        <span>LEVEL</span>
        <div className="mon-osc-knob">
          <MonKnob id="osc:level" angle={knobAngle(o.level, OSC_LEVEL_MIN, 0)} value={String(o.level)} turn={(d) => editMon((x) => void (x.oscillator.level = stepDb(x.oscillator.level, d, OSC_LEVEL_MIN, 0)))} />
          <MonMeters labels={['']} ids={['OSC L']} />
        </div>
      </div>
      <div className="mon-osc-mode">
        {OSC_MODES.map((md) => (
          <span key={md} className={o.mode === md ? 'lit' : ''}>
            <i />
            {md}
          </span>
        ))}
        {/* Each press steps to the next mode (RM p117) */}
        <ScreenButton variant="plain" onPress={() => editMon((x) => void (x.oscillator.mode = nextOscMode(x.oscillator.mode)))}>
          ⇕ MODE
        </ScreenButton>
      </div>
      <div className="mon-osc-tabs">
        {tabs.map(([t, label, assigned]) => (
          <ScreenButton key={t} variant="plain" on={tab === t} onPress={() => setTab(t)}>
            {label}
            <small className={assigned ? 'assigned' : ''}>ASSIGNED</small>
          </ScreenButton>
        ))}
      </div>
      <div className="mon-dotfield" onClick={() => useStore.getState().openPopup({ kind: 'MONITOR_WIN', which: 'osc', oscTab: tab })}>
        {tab === 'out' ? <AssignDots assign={o.assign} /> : <ChannelDots ids={tab === 'in1' ? in1 : in2} assign={o.assign} />}
        <span className="sb-popup" />
      </div>
      <div className="mon-right">
        <ScreenButton variant="on" on={o.output} onPress={() => editMon((x) => void (x.oscillator.output = !x.oscillator.output))}>
          OUTPUT
        </ScreenButton>
      </div>
    </div>
  )
}

/** Input channel dots of the OSCILLATOR ASSIGN field, eight per line. */
function ChannelDots({ ids, assign }: { ids: string[]; assign: string[] }) {
  return (
    <div className="mon-dots">
      <div className="mon-dots-title">ASSIGN</div>
      {Array.from({ length: Math.ceil(ids.length / 8) }, (_, r) => (
        <div key={r} className="mon-dots-line">
          {ids.slice(r * 8, r * 8 + 8).map((id) => (
            <i key={id} className={`mon-dot ${assign.includes(id) ? 'lit' : ''}`} />
          ))}
        </div>
      ))}
    </div>
  )
}

function TalkbackField() {
  const t = useStore((s) => s.console.monitor.talkback)
  return (
    <div className="mon-sec mon-tb">
      <div className="mon-sec-title">TALKBACK</div>
      <DisplayButton onPress={() => openMonitorWindow('talkback')} />
      <div className="mon-box mon-tbin">
        <span>TALKBACK IN</span>
        <em className={t.phantom ? 'lit' : ''}>+48V</em>
        <MonMeters labels={['']} ids={['TB IN']} />
      </div>
      <div className="mon-box mon-tbinput">
        <span>INPUT TO TALKBACK</span>
        <button type="button" className="mon-patch" onClick={() => openMonitorWindow('talkback')}>
          {t.inputPort ? portName(t.inputPort) : '----'}
          <span className="sb-popup" />
        </button>
      </div>
      <div className="mon-dotfield" onClick={() => openMonitorWindow('talkback')}>
        <AssignDots assign={t.assign} />
        <span className="sb-popup" />
      </div>
      <div className="mon-right">
        <ScreenButton variant="on" on={t.on} className="mon-tbon" onPress={() => editMon((x) => void (x.talkback.on = !x.talkback.on))}>
          TALKBACK
          <br />
          ON
        </ScreenButton>
      </div>
    </div>
  )
}

export function MonitorScreen() {
  return (
    <div className="mon-screen">
      <div className="mon-title">MONITOR</div>
      <CueField />
      <MonitorField />
      <OscillatorField />
      <TalkbackField />
    </div>
  )
}
