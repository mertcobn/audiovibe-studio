// MONITOR, CUE, OSCILLATOR and TALKBACK windows (RM p105-106, p112-113, p115-118; layouts of
// the screenshots) and their PORT SELECT windows.

import { monitorFaderAssign } from '../../../model/monitorFader'
import { activeUser } from '../../../model/userSetup'
import { useStore } from '../../store'
import { clamp, FADER_TOP_STEP, formatStep } from '../../../model/fader'
import type { ReactNode } from 'react'
import { MONO_INPUT_IDS, ST_IN_IDS } from '../../../model/ids'
import {
  BUS_ASSIGN_IDS, DIMMER_MIN, MONITOR_DEFINE_MAX, MONITOR_DEFINE_SOURCES, MONITOR_DELAY_MAX, OSC_FREQ_MAX, OSC_FREQ_MIN, OSC_LEVEL_MIN,
  OSC_MODES, setCueMode, clearCue, stepDb, toggleDefine, toggleIn, TRIM_MAX, TRIM_MIN, type OscillatorState,
} from '../../../model/monitor'
import { INPUT_PORT_CATEGORIES, OUTPUT_PORT_CATEGORIES, portButtonText, portName, portsOfSource, pressOutputPort } from '../../../model/patch'
import { headAmpOfPort, HA_GAIN_MAX, HA_GAIN_MIN } from '../../../model/headamp'
import { delayUnitLabel, formatDelay, turnDelay } from '../../../model/delay'
import { logStep } from '../../../model/eq'
import type { OscTab } from '../../../model/surface'
import { formatFreq, knobAngle } from '../../params'
import { ScreenButton } from '../widgets'
import { AssignButton, MonKnob, MonMeters } from '../MonitorParts'
import { editMon, faderTurn, outPatchText, SOURCE_BUTTONS } from '../monitorUi'
import { PortButton, Window } from './Window'
import { PortSelectFrame } from './DanteWindows'

const openPorts = (target: { kind: 'monOut'; source: string } | { kind: 'tbIn' }) =>
  useStore.getState().editSurface((s) => void (s.portSelect = { target, category: -1 }))

/** MONITOR OUT / CUE OUT PATCH button (RM p106, p113). */
function OutPatchButton({ source }: { source: string }) {
  const c = useStore((s) => s.console)
  const [a, b] = outPatchText(c, source)
  return (
    <button type="button" className="mon-outpatch" onClick={() => openPorts({ kind: 'monOut', source })}>
      <b>{a}</b>
      <span>{b || '----'}</span>
      <i className="sb-popup" />
    </button>
  )
}

/** Grid of ASSIGN buttons: MIX 1-24 in rows of eight, then MATRIX, then the rest (RM p105, p115, p117). */
function AssignGrid(props: { ids: string[]; on: (id: string) => boolean; press: (id: string) => void; full?: boolean; extra?: ReactNode }) {
  const mix = props.ids.filter((x) => x.startsWith('MIX'))
  const mtx = props.ids.filter((x) => x.startsWith('MTRX'))
  const rest = props.ids.filter((x) => !mix.includes(x) && !mtx.includes(x))
  const btn = (id: string) => <AssignButton key={id} id={id} on={props.on(id)} disabled={!props.on(id) && props.full} onPress={() => props.press(id)} />
  return (
    <div className="mon-agrid">
      <div className="mon-agrid-title">ASSIGN</div>
      <div className="mon-agrid-sub">MIX</div>
      <div className="mon-agrid-rows">{mix.map(btn)}</div>
      <div className="mon-agrid-sub">MATRIX</div>
      <div className="mon-agrid-rows">{mtx.map(btn)}</div>
      <div className="mon-agrid-last">
        {rest.map(btn)}
        {props.extra}
      </div>
    </div>
  )
}

function MonitorWindow() {
  const m = useStore((s) => s.console.monitor.monitor)
  const fassign = useStore((s) => monitorFaderAssign(activeUser(s.console.users)))
  const scale = useStore((s) => s.console.setup.delayScale)
  return (
    <div className="monw">
      <div className="mon-box monw-source">
        <span>SOURCE SELECT</span>
        <div className="mon-source-grid">
          {SOURCE_BUTTONS.map(([src, label]) => (
            <ScreenButton key={src} variant="plain" on={m.source === src} className="mon-src" onPress={() => editMon((x) => void (x.monitor.source = src))}>
              {label}
            </ScreenButton>
          ))}
        </div>
      </div>
      <div className="mon-box monw-dim">
        <span>DIMMER</span>
        <MonKnob id="monw:dimmer" angle={knobAngle(m.dimmer, DIMMER_MIN, 0)} value={String(m.dimmer)} turn={(d) => editMon((x) => void (x.monitor.dimmer = stepDb(x.monitor.dimmer, d, DIMMER_MIN, 0)))} />
        <ScreenButton variant="on" on={m.dimmerOn} onPress={() => editMon((x) => void (x.monitor.dimmerOn = !x.monitor.dimmerOn))}>
          ON
        </ScreenButton>
        <span>
          TALKBACK
          <br />
          DIMMER
        </span>
        <MonKnob id="monw:tbdim" angle={knobAngle(m.talkbackDimmer, DIMMER_MIN, 0)} value={String(m.talkbackDimmer)} turn={(d) => editMon((x) => void (x.monitor.talkbackDimmer = stepDb(x.monitor.talkbackDimmer, d, DIMMER_MIN, 0)))} />
        {/* TALKBACK ON indicator (RM p105 5) */}
        <em className={useStore.getState().console.monitor.talkback.on ? 'lit' : ''}>ON</em>
      </div>
      <div className="monw-links">
        <ScreenButton variant="on" on={m.phonesLink} onPress={() => editMon((x) => void (x.monitor.phonesLink = !x.monitor.phonesLink))}>
          PHONES
          <br />
          LEVEL LINK
        </ScreenButton>
        <ScreenButton variant="on" on={m.cueInterruption} onPress={() => editMon((x) => void (x.monitor.cueInterruption = !x.monitor.cueInterruption))}>
          CUE
          <br />
          INTERRUPTION
        </ScreenButton>
      </div>
      <div className="mon-box monw-fader">
        <span>
          MONITOR
          <br />
          FADER
        </span>
        <MonKnob id="monw:fader" angle={knobAngle(m.fader, 0, FADER_TOP_STEP)} value={formatStep(m.fader)} turn={(d, f) => editMon((x) => void (x.monitor.fader = faderTurn(x.monitor.fader, d, f)))} />
        <span>
          FADER
          <br />
          ASSIGN
        </span>
        <b className="mon-fassign">{fassign}</b>
      </div>
      <div className="mon-box monw-delay">
        <span>
          MONITOR
          <br />
          DELAY
        </span>
        <ScreenButton variant="on" on={m.delay.autoBypass} onPress={() => editMon((x) => void (x.monitor.delay.autoBypass = !x.monitor.delay.autoBypass))}>
          AUTO
          <br />
          BYPASS
        </ScreenButton>
        {/* ms above the knob, the DELAY SCALE value below (RM p106 C) */}
        <small>{scale.unit === 'ms' ? '' : `${m.delay.ms.toFixed(2)}ms`}</small>
        <MonKnob
          id="monw:delay"
          angle={knobAngle(m.delay.ms, 0, MONITOR_DELAY_MAX)}
          value={scale.unit === 'ms' ? `${m.delay.ms.toFixed(2)}ms` : `${formatDelay(m.delay.ms, scale)} ${delayUnitLabel(scale)}`}
          turn={(d, f) => editMon((x) => void (x.monitor.delay.ms = turnDelay(x.monitor.delay.ms, d, f)))}
        />
        <ScreenButton variant="on" on={m.delay.on} onPress={() => editMon((x) => void (x.monitor.delay.on = !x.monitor.delay.on))}>
          ON
        </ScreenButton>
      </div>
      <ScreenButton variant="on" on={m.mono} className="monw-mono" onPress={() => editMon((x) => void (x.monitor.mono = !x.monitor.mono))}>
        MONO
        <br />
        MONITOR
      </ScreenButton>
      <ScreenButton variant="on" on={m.output} className="monw-output" onPress={() => editMon((x) => void (x.monitor.output = !x.monitor.output))}>
        OUTPUT
      </ScreenButton>
      <div className="monw-meters">
        <MonMeters labels={['L', 'R', 'C']} ids={['MONIL', 'MONIR', 'MONIC']} />
        <div className="monw-patch">
          <OutPatchButton source="MONIL" />
          <OutPatchButton source="MONIR" />
          <OutPatchButton source="MONIC" />
        </div>
      </div>
      {/* ASSIGN field: DEFINE sources, at most eight (RM p106) */}
      <div className={`monw-assign ${m.source === 'DEFINE' ? '' : 'dim'}`}>
        <AssignGrid
          ids={MONITOR_DEFINE_SOURCES}
          on={(id) => m.define.includes(id)}
          full={m.define.length >= MONITOR_DEFINE_MAX}
          press={(id) => editMon((x) => toggleDefine(x.monitor, id))}
          extra={
            <ScreenButton variant="plain" className="mon-clearall" onPress={() => editMon((x) => void (x.monitor.define = []))}>
              CLEAR
              <br />
              ALL
            </ScreenButton>
          }
        />
      </div>
    </div>
  )
}

function CueWindow() {
  const cue = useStore((s) => s.console.monitor.cue)
  const groupOn = useStore((s) => s.console)
  const { editMonitor } = useStore.getState()
  const active = (['input', 'dca', 'output'] as const).map((g) => ({ g, on: activeGroupIs(groupOn, g) }))
  const trim = (id: string, key: 'inputTrim' | 'dcaTrim' | 'outputTrim') => (
    <MonKnob id={id} angle={knobAngle(cue[key], TRIM_MIN, TRIM_MAX)} value={String(cue[key])} caption={id.endsWith('dca') ? 'DCA TRIM' : 'PFL TRIM'} turn={(d) => editMon((m) => void (m.cue[key] = stepDb(m.cue[key], d, TRIM_MIN, TRIM_MAX)))} />
  )
  return (
    <div className="cuew">
      <div className="mon-box cuew-mode">
        <span>CUE MODE</span>
        <div>
          {(['MIX', 'LAST'] as const).map((md) => (
            <ScreenButton key={md} variant="on" on={cue.mode === md} onPress={() => editMonitor((c) => setCueMode(c, md))}>
              {md} CUE
            </ScreenButton>
          ))}
        </div>
      </div>
      <div className="mon-box cuew-release">
        <span>
          FADER
          <br />
          CUE RELEASE
        </span>
        <ScreenButton variant="on" on={cue.faderRelease.on} onPress={() => editMon((m) => void (m.cue.faderRelease.on = !m.cue.faderRelease.on))}>
          ON
        </ScreenButton>
        <MonKnob
          id="cue:release"
         
          angle={knobAngle(cue.faderRelease.threshold, -138, 10)}
          value={cue.faderRelease.threshold.toFixed(2)}
          caption="THRESHOLD"
          turn={(d) => editMon((m) => void (m.cue.faderRelease.threshold = clamp(m.cue.faderRelease.threshold + d, -138, 10)))}
        />
      </div>
      <div className="mon-box cuew-points">
        <div>
          <span>INPUT</span>
          {(['PFL', 'AFL', 'POST PAN'] as const).map((pt) => (
            <ScreenButton key={pt} variant="on" on={cue.input === pt} onPress={() => editMon((m) => void (m.cue.input = pt))}>
              {pt}
            </ScreenButton>
          ))}
          {trim('cue:intrim', 'inputTrim')}
        </div>
        <div>
          <span>DCA</span>
          {(['PRE PAN', 'POST PAN'] as const).map((pt) => (
            <ScreenButton key={pt} variant="on" on={cue.dca === pt} onPress={() => editMon((m) => void (m.cue.dca = pt))}>
              {pt}
            </ScreenButton>
          ))}
          {trim('cue:dca', 'dcaTrim')}
          <ScreenButton variant="on" on={cue.dcaUnity} onPress={() => editMon((m) => void (m.cue.dcaUnity = !m.cue.dcaUnity))}>
            UNITY
          </ScreenButton>
        </div>
        <div>
          <span>OUTPUT</span>
          {(['PFL', 'AFL'] as const).map((pt) => (
            <ScreenButton key={pt} variant="on" on={cue.output === pt} onPress={() => editMon((m) => void (m.cue.output = pt))}>
              {pt}
            </ScreenButton>
          ))}
          {trim('cue:outtrim', 'outputTrim')}
        </div>
      </div>
      <div className="cuew-meters">
        <MonMeters labels={['L', 'R']} ids={['CUEL', 'CUER']} />
        <div className="monw-patch">
          <OutPatchButton source="CUEL" />
          <OutPatchButton source="CUER" />
        </div>
      </div>
      <div className="cuew-right">
        <ScreenButton variant="on" on={cue.outputOn} onPress={() => editMon((m) => void (m.cue.outputOn = !m.cue.outputOn))}>
          OUTPUT
        </ScreenButton>
        <div className="mon-box">
          <span>LEVEL</span>
          <MonKnob id="cuew:level" angle={knobAngle(cue.level, 0, FADER_TOP_STEP)} value={formatStep(cue.level)} turn={(d, f) => editMon((m) => void (m.cue.level = faderTurn(m.cue.level, d, f)))} />
        </div>
        <div className="mon-box cuew-active">
          <span>ACTIVE CUE</span>
          {active.map(({ g, on }) => (
            <em key={g} className={`ac-${g} ${on ? 'lit' : ''}`}>
              <i />
              {g.toUpperCase()}
            </em>
          ))}
          <ScreenButton variant="plain" onPress={() => editMonitor(clearCue)}>
            CLEAR
            <br />
            CUE
          </ScreenButton>
        </div>
      </div>
    </div>
  )
}

function activeGroupIs(c: ReturnType<typeof useStore.getState>['console'], g: 'input' | 'dca' | 'output'): boolean {
  if (g === 'dca') return c.dcas.some((d) => d.cue)
  return Object.entries(c.channels).some(([id, ch]) => ch.cue && (g === 'input') === /^(CH|STIN)/.test(id))
}

const freqTurn = (v: number, d: number, f: boolean) => logStep(v, d, f, OSC_FREQ_MIN, OSC_FREQ_MAX)
const editOsc = (fn: (o: OscillatorState) => void) => editMon((m) => fn(m.oscillator))

function OscWindow({ tab }: { tab: OscTab }) {
  const o = useStore((s) => s.console.monitor.oscillator)
  const setTab = (t: OscTab) => useStore.getState().editPopup((p) => p.kind === 'MONITOR_WIN' && void (p.oscTab = t))
  const lvl = (id: string, key: 'level' | 'levelR') => (
    <MonKnob id={id} angle={knobAngle(o[key], OSC_LEVEL_MIN, 0)} value={String(o[key])} caption="LEVEL" turn={(d) => editOsc((x) => void (x[key] = stepDb(x[key], d, OSC_LEVEL_MIN, 0)))} />
  )
  const freq = (id: string, key: 'freq' | 'freqR') => (
    <MonKnob id={id} angle={knobAngle(Math.log(o[key]), Math.log(OSC_FREQ_MIN), Math.log(OSC_FREQ_MAX))} value={formatFreq(o[key])} caption="FREQ" turn={(d, f) => editOsc((x) => void (x[key] = freqTurn(x[key], d, f)))} />
  )
  const filt = (key: 'hpf' | 'lpf') => (
    <div className="oscw-filt">
      <MonKnob id={`osc:${key}`} angle={knobAngle(Math.log(o[key].freq), Math.log(20), Math.log(20000))} value={formatFreq(o[key].freq)} caption={key.toUpperCase()} turn={(d, f) => editOsc((x) => void (x[key].freq = logStep(x[key].freq, d, f, 20, 20000)))} />
      <ScreenButton variant="on" on={o[key].on} onPress={() => editOsc((x) => void (x[key].on = !x[key].on))}>
        ON
      </ScreenButton>
    </div>
  )
  const in1 = MONO_INPUT_IDS.slice(0, 48)
  const in2 = [...MONO_INPUT_IDS.slice(48), ...ST_IN_IDS]
  const has = (ids: string[]) => o.assign.some((a) => ids.includes(a))
  const toggle = (id: string) => editOsc((x) => void (x.assign = toggleIn(x.assign, id)))
  return (
    <div className="oscw">
      <div className="mon-box oscw-mode">
        <span>MODE</span>
        {OSC_MODES.map((md) => (
          <ScreenButton key={md} variant="on" on={o.mode === md} onPress={() => editOsc((x) => void (x.mode = md))}>
            {md}
          </ScreenButton>
        ))}
      </div>
      {/* Parameters per mode (RM p117-118 screenshots) */}
      <div className="mon-box oscw-params">
        {o.mode === 'SINE WAVE' && (
          <>
            {lvl('osc:level', 'level')}
            {freq('osc:freq', 'freq')}
          </>
        )}
        {o.mode === 'SINE WAVE 2CH' && (
          <>
            <div className="oscw-side">
              {lvl('osc:level', 'level')}
              {freq('osc:freq', 'freq')}
              <span>ODD(L)</span>
            </div>
            <div className="oscw-side">
              {lvl('osc:levelR', 'levelR')}
              {freq('osc:freqR', 'freqR')}
              <span>EVEN(R)</span>
            </div>
          </>
        )}
        {(o.mode === 'PINK NOISE' || o.mode === 'BURST NOISE') && (
          <>
            {lvl('osc:level', 'level')}
            {filt('hpf')}
            {filt('lpf')}
          </>
        )}
        {o.mode === 'BURST NOISE' && (
          <>
            <MonKnob id="osc:width" angle={knobAngle(o.width, 0.1, 10)} value={o.width.toFixed(1)} caption="WIDTH" turn={(d) => editOsc((x) => void (x.width = clamp(Math.round((x.width + d * 0.1) * 10) / 10, 0.1, 10)))} />
            <MonKnob id="osc:interval" angle={knobAngle(o.interval, 1, 10)} value={o.interval.toFixed(0)} caption="INTERVAL" turn={(d) => editOsc((x) => void (x.interval = clamp(x.interval + d, 1, 10)))} />
          </>
        )}
      </div>
      <div className="oscw-right">
        <ScreenButton variant="on" on={o.output} onPress={() => editOsc((x) => void (x.output = !x.output))}>
          OUTPUT
        </ScreenButton>
        <MonMeters labels={o.mode === 'SINE WAVE 2CH' ? ['L', 'R'] : ['']} ids={['OSC L', 'OSC R']} />
      </div>
      <div className="oscw-assign">
        {tab === 'out' ? (
          <AssignGrid ids={BUS_ASSIGN_IDS} on={(id) => o.assign.includes(id)} press={toggle} />
        ) : (
          <div className="mon-agrid">
            <div className="mon-agrid-title">ASSIGN</div>
            <div className="mon-agrid-rows ch">
              {(tab === 'in1' ? in1 : in2).map((id) => (
                <AssignButton key={id} id={id} on={o.assign.includes(id)} onPress={() => toggle(id)} />
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="oscw-tabs" data-pages="window">
        {(
          [
            ['in1', 'CH1-48', has(in1)],
            ['in2', 'CH49-72/STIN', has(in2)],
            ['out', 'OUTPUT', o.assign.some((a) => BUS_ASSIGN_IDS.includes(a))],
          ] as const
        ).map(([t, label, assigned]) => (
          <ScreenButton key={t} variant="plain" className="oscw-tab" on={tab === t} onPress={() => setTab(t)}>
            {label}
            <small className={assigned ? 'assigned' : ''}>ASSIGNED</small>
          </ScreenButton>
        ))}
        <ScreenButton variant="plain" className="mon-clearall" onPress={() => editOsc((x) => void (x.assign = []))}>
          CLEAR
          <br />
          ALL
        </ScreenButton>
      </div>
    </div>
  )
}

function TalkbackWindow() {
  const c = useStore((s) => s.console)
  const t = c.monitor.talkback
  const ha = headAmpOfPort(c, t.inputPort)
  const { editConsole } = useStore.getState()
  return (
    <div className="tbw">
      <div className="mon-box tbw-in">
        <span>TALKBACK IN</span>
        <ScreenButton variant="red" on={t.phantom} onPress={() => editMon((m) => void (m.talkback.phantom = !m.talkback.phantom))}>
          +48V
        </ScreenButton>
        <MonMeters labels={['']} ids={['TB IN']} />
      </div>
      <div className="mon-box tbw-input">
        <span>INPUT TO TALKBACK</span>
        <button type="button" className="mon-patch big" onClick={() => openPorts({ kind: 'tbIn' })}>
          {t.inputPort ? portButtonText(t.inputPort).join('\n') : '----'}
          <span className="sb-popup" />
        </button>
        {/* +48V and A.GAIN of the selected port's head amp; hidden without a port (RM p116 NOTE) */}
        {ha && (
          <>
            <ScreenButton variant="red" on={ha.phantom} onPress={() => editConsole((x) => void (headAmpOfPort(x, t.inputPort)!.phantom = !ha.phantom))}>
              +48V
            </ScreenButton>
            <MonKnob
              id="tb:gain"
             
              angle={knobAngle(ha.gain, HA_GAIN_MIN, HA_GAIN_MAX)}
              value={String(ha.gain)}
              caption="A.GAIN"
              turn={(d) => editConsole((x) => void (headAmpOfPort(x, t.inputPort)!.gain = clamp(ha.gain + d, HA_GAIN_MIN, HA_GAIN_MAX)))}
            />
          </>
        )}
        <MonMeters labels={['']} ids={['TB INPUT']} />
        {/* GC: shown when an I/O device input is patched (RM p116 7) */}
        {t.inputPort?.startsWith('DANTE') && (
          <>
            <ScreenButton variant="on" on={t.gc} onPress={() => editMon((m) => void (m.talkback.gc = !m.talkback.gc))}>
              GC
            </ScreenButton>
            {/* Level after gain compensation (RM p116 8). TODO(verify): GC changes nothing while the gain stays put */}
            <MonMeters labels={['']} ids={['TB INPUT']} />
          </>
        )}
      </div>
      <ScreenButton variant="on" on={t.on} className="tbw-on" onPress={() => editMon((m) => void (m.talkback.on = !m.talkback.on))}>
        TALKBACK
        <br />
        ON
      </ScreenButton>
      <div className="tbw-assign">
        <AssignGrid
          ids={BUS_ASSIGN_IDS}
          on={(id) => t.assign.includes(id)}
          press={(id) => editMon((m) => void (m.talkback.assign = toggleIn(m.talkback.assign, id)))}
          extra={
            <ScreenButton variant="plain" className="mon-clearall" onPress={() => editMon((m) => void (m.talkback.assign = []))}>
              CLEAR
              <br />
              ALL
            </ScreenButton>
          }
        />
      </div>
    </div>
  )
}

/** PORT SELECT for MONITOR OUT / CUE OUT (several ports allowed) and INPUT TO TALKBACK (RM p106, p113, p115). */
function MonitorPortSelect() {
  const ps = useStore((s) => s.surface.portSelect)
  const c = useStore((s) => s.console)
  const { editSurface, editPatch } = useStore.getState()
  if (!ps || (ps.target.kind !== 'monOut' && ps.target.kind !== 'tbIn')) return null
  const close = () => editSurface((s) => void (s.portSelect = null))
  const setCat = (i: number) => editSurface((s) => void (s.portSelect = { ...s.portSelect!, category: i }))
  if (ps.target.kind === 'tbIn') {
    // Input ports without the racks. TODO(verify): categories of this PORT SELECT
    const cats = INPUT_PORT_CATEGORIES.slice(0, 6)
    const cur = c.monitor.talkback.inputPort
    const cat = ps.category < 0 ? Math.max(0, cats.findIndex((k) => cur && k.ports.includes(cur))) : ps.category
    return (
      <PortSelectFrame current={portName(cur)} currentOn={!!cur} name="TALKBACK" onStep={() => {}} categories={cats.map((k) => k.label)} category={cat} onCategory={setCat} onClose={close}>
        {cats[cat].ports.map((port) => {
          const [a, b] = portButtonText(port)
          return <PortButton key={port} top={a} bottom={b} on={cur === port} onPress={() => editMon((m) => void (m.talkback.inputPort = cur === port ? null : port))} />
        })}
      </PortSelectFrame>
    )
  }
  const source = ps.target.source
  const sources = ['MONIL', 'MONIR', 'MONIC', 'CUEL', 'CUER']
  const ports = portsOfSource(c.patch, source)
  const cat = ps.category < 0 ? Math.max(0, OUTPUT_PORT_CATEGORIES.findIndex((k) => ports.some((p) => k.ports.includes(p)))) : ps.category
  const names: Record<string, string> = { MONIL: 'MONITOR L', MONIR: 'MONITOR R', MONIC: 'MONITOR C', CUEL: 'CUE L', CUER: 'CUE R' }
  const group = source.startsWith('CUE') ? sources.slice(3) : sources.slice(0, 3)
  const step = (d: number) =>
    editSurface((s) => void (s.portSelect = { target: { kind: 'monOut', source: group[(group.indexOf(source) + d + group.length) % group.length] }, category: cat }))
  return (
    <PortSelectFrame current={ports[0] ? portName(ports[0]) : '----'} currentOn={ports.length > 0} name={names[source]} onStep={step} categories={OUTPUT_PORT_CATEGORIES.map((k) => k.label)} category={cat} onCategory={setCat} onClose={close}>
      {OUTPUT_PORT_CATEGORIES[cat].ports.map((port) => {
        const [a, b] = portButtonText(port)
        const feed = c.patch.output[port]
        return (
          <PortButton
            key={port}
            top={a}
            bottom={b}
            on={feed === source}
            info={feed && feed !== source ? (c.channels[feed]?.name ?? feed) : ''}
            onPress={() => editPatch((p) => pressOutputPort(p, source, port))}
          />
        )
      })}
    </PortSelectFrame>
  )
}

const TITLES = { monitor: 'MONITOR', cue: 'CUE', osc: 'OSCILLATOR', talkback: 'TALKBACK' }

export function MonitorWindows() {
  const p = useStore((s) => s.surface.popup)
  if (p?.kind !== 'MONITOR_WIN') return null
  return (
    <Window title={TITLES[p.which]} yellow>
      {p.which === 'monitor' && <MonitorWindow />}
      {p.which === 'cue' && <CueWindow />}
      {p.which === 'osc' && <OscWindow tab={p.oscTab} />}
      {p.which === 'talkback' && <TalkbackWindow />}
      <MonitorPortSelect />
    </Window>
  )
}

