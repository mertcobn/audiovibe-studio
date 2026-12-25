// SELECTED CHANNEL, SCENE MEMORY/MONITOR, USER DEFINED KEYS/KNOBS and Meter sections (OM p12, p14, p15).

import { gainParam, turnUserKnob } from '../userKnobs'
import { keyLamp, userKeyDown, userKeyLong, userKeyPress, userKeyUp } from '../userKeys'
import { activeUser } from '../../model/userSetup'
import { pressIncDec, pressRecallKey, pressStoreKey, pressUndoKey } from '../screen/sceneUi'
import { sendKnobIndices } from '../../model/surface'
import { stereoPartner } from '../../model/ids'
import { panTargets } from '../../model/stereo'
import { knobWithHeldKey } from '../userKeys'
import { mixMinusByHeldSel, useStore } from '../store'
import { barLed, useOutputDb } from '../meters'
import { BAR_METER_POINTS } from '../../model/meter'
import { turnChannels, type ParamKey } from '../params'
import { Encoder, Key, type KnobCap } from './controls'
import { useFrontPanel } from '../frontPanelStore'
import { MONITOR_LEVEL_MAX } from '../../model/frontPanel'

/** Cap colours of the 16 send knobs, four per group. */
const SEND_CAPS: KnobCap[] = ['pink', 'blue', 'cyan', 'purple']
import { sendKnobKey } from '../../model/buses'
import { openDynWindow, openEqWindow } from '../screen/popups/procChannels'

/** Channels edited by the SELECTED CHANNEL knobs: both sides of a stereo channel are linked (RM p6). */
function selectedIds(selected: string): string[] {
  const partner = stereoPartner(selected)
  return partner ? [selected, partner] : [selected]
}

/** Alternate mode (RM p198): send knobs switch PRE/POST when turned and ON when pressed; HPF/DYNAMICS knobs switch on/off. */
function altTurn(ids: string[], param: ParamKey, d: number): void {
  const m = /^send(?:pan)?:(\d+)$/.exec(param)
  if (!m) return
  const slot = Number(m[1])
  useStore.getState().editChannels(ids, (ch) => void (ch.sends[slot] && (ch.sends[slot].pre = d < 0)))
}
function altPress(ids: string[], param: ParamKey): void {
  const { editChannels } = useStore.getState()
  const m = /^send(?:pan)?:(\d+)$/.exec(param)
  const first = useStore.getState().console.channels[ids[0]]
  if (m) {
    const on = !first.sends[Number(m[1])]?.on
    return editChannels(ids, (ch) => void (ch.sends[Number(m[1])] && (ch.sends[Number(m[1])].on = on)))
  }
  if (param === 'hpf') return editChannels(ids, (ch) => void (ch.hpf.on = !first.hpf.on))
  if (param === 'dyn1' || param === 'dyn2') {
    const d = param === 'dyn1' ? 0 : 1
    return editChannels(ids, (ch) => void (ch.dynamics[d].on = !first.dynamics[d].on))
  }
}

/**
 * POPUP APPEARS WHEN KNOB(S) PRESSED (RM p196): while SELECTED CHANNEL VIEW is shown, a pressed
 * knob opens its 1ch window (SEND/PAN: 8ch). TODO(verify) the GAIN and PAN windows; HPF/EQ and
 * DYNAMICS open their windows.
 */
function knobPopup(param: ParamKey, dest?: number): void {
  const st = useStore.getState()
  if (param === 'hpf' || param.startsWith('eq:')) openEqWindow('1ch')
  else if (param === 'dyn1' || param === 'dyn2') openDynWindow(param === 'dyn1' ? 0 : 1, '1ch')
  else if (param === 'gain') st.openPopup({ kind: 'GAIN_PATCH', tab: '1ch', param: gainParam() === 'dgain' ? 'digital' : 'analog' })
  // TODO(verify) the PAN knob's window: TO STEREO/MONO, as the PAN/BAL field leads there (RM p196)
  else if (param === 'pan') st.openPopup({ kind: 'TO_STEREO', tab: '8ch' })
  else if (dest !== undefined) st.openPopup({ kind: 'SEND', dest })
}

/**
 * SENDS ON FADER mode: a SEND LEVEL knob pressed in the SELECTED CHANNEL section displays a window
 * from which the send-destination bus is selected (OM p30 NOTE, RM p39 NOTE): the MIX SEND /
 * MATRIX SEND window of that knob's bus, which becomes the destination. TODO(verify) which window
 */
function sofKnobPress(dest: number): void {
  const st = useStore.getState()
  // the knob of the bus already selected: pressed again it cues that bus (OM p12)
  const again = st.surface.sof.dest === dest
  st.sofSelect(dest)
  if (!again) st.openPopup({ kind: 'SEND', dest })
}

function SelKnob(props: { param: ParamKey; label?: string; size?: number; cap?: KnobCap; dest?: number }) {
  const selected = useStore((s) => s.surface.selected)
  useStore((s) => s.surface.userKeys.alt)
  return (
    <Encoder
      size={props.size ?? 34}
      cap={props.cap}
      label={props.label}
      takesSel={props.dest !== undefined}
      onTurn={(d, fine) => {
        const st = useStore.getState()
        const ids = selectedIds(selected)
        if (st.surface.userKeys.alt) {
          // in Alternate mode only GAIN, the send knobs, HPF and DYNAMICS work (RM p198 NOTE)
          if (props.param === 'gain') turnChannels(ids, gainParam(), d, fine)
          else altTurn(ids, props.param, d)
          return
        }
        if (props.param === 'pan') return turnChannels(panTargets(st.console.channels, selected, stereoPartner(selected)), 'pan', d, fine)
        turnChannels(ids, props.param === 'gain' ? gainParam() : props.param, d, fine)
      }}
      onPress={() => {
        if (props.dest !== undefined && mixMinusByHeldSel(props.dest)) return
        const st = useStore.getState()
        if (st.surface.userKeys.alt) return altPress(selectedIds(selected), props.param)
        // SET DEFAULT VALUE / SET NOMINAL VALUE held (RM p202)
        const pressIds = props.param === 'pan' ? panTargets(st.console.channels, selected, stereoPartner(selected)) : selectedIds(selected)
        if (knobWithHeldKey(pressIds, props.param === 'gain' ? gainParam() : props.param)) return
        if (st.surface.sof.active && props.dest !== undefined) return sofKnobPress(props.dest)
        if (st.surface.screen === 'SELECTED_CHANNEL_VIEW' && activeUser(st.console.users).preference.popupOnKnob) return knobPopup(props.param, props.dest)
        // Pressing any knob in this section opens SELECTED CHANNEL VIEW (OM p28)
        st.showMix('SELECTED_CHANNEL_VIEW')
      }}
    />
  )
}

export function SelectedChannelSection() {
  const sendBank = useStore((s) => s.surface.sendBank)
  const selected = useStore((s) => s.surface.selected)
  const buses = useStore((s) => s.console.buses)
  const { editSurface } = useStore.getState()
  const sendIdx = sendKnobIndices(sendBank)
  const bands = ['HIGH', 'HIGH-MID', 'LOW-MID', 'LOW']

  return (
    <div className="section sel-ch">
      <div className="sel-title">SELECTED CHANNEL</div>
      <div className="sel-body">
        <div className="sel-sends">
          <div className="sel-send-keys">
            <div className="sel-send-key">
              <Key led="bank" lit={sendBank === 0} onPress={() => editSurface((s) => void (s.sendBank = 0))} width={34} height={22} />
              <span>MIX1-16</span>
            </div>
            <div className="sel-send-key">
              <Key led="bank" lit={sendBank === 1} onPress={() => editSurface((s) => void (s.sendBank = 1))} width={34} height={22} />
              <span>MIX17-24/MATRIX</span>
            </div>
          </div>
          <div className="sel-send-grid">
            {sendIdx.map((idx, k) => {
              // Level knob; the left knob of a STEREO pair turns the pair's pan; a FIXED bus has no level (RM p37-38)
              const key = sendKnobKey(buses, selected, idx)
              // the four send groups have their own cap colour
              const cap = SEND_CAPS[Math.floor(k / 4)]
              return (
                <div key={k} className={`sel-send-cell ${k % 4 === 3 ? 'group-end' : ''}`}>
                  {key === null ? (
                    // No send here, but pressing still opens SELECTED CHANNEL VIEW (OM p28)
                    <Encoder size={30} cap={cap} label={k + 1} onPress={() => (useStore.getState().surface.sof.active ? sofKnobPress(idx) : useStore.getState().showMix('SELECTED_CHANNEL_VIEW'))} />
                  ) : (
                    <SelKnob param={key} size={30} label={String(k + 1)} cap={cap} dest={idx} />
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <div className="sel-proc">
          <div className="sel-row2">
            <div className="sel-box">
              <div className="sel-box-title">GAIN</div>
              <SelKnob param="gain" />
            </div>
            <div className="sel-box">
              <div className="sel-box-title">DYNAMICS 1</div>
              <SelKnob param="dyn1" label="THRESHOLD" />
            </div>
          </div>
          <div className="sel-row2">
            <div className="sel-box">
              <div className="sel-box-title">PAN</div>
              <SelKnob param="pan" />
            </div>
            <div className="sel-box">
              <div className="sel-box-title">DYNAMICS 2</div>
              <SelKnob param="dyn2" label="THRESHOLD" />
            </div>
          </div>
          <div className="sel-box wide">
            <div className="sel-box-title">HPF</div>
            <SelKnob param="hpf" label="FREQUENCY" />
          </div>
          <div className="sel-box wide eq">
            <div className="sel-box-title">EQUALIZER</div>
            {bands.map((b, i) => (
              <div key={b} className="eq-band">
                <div className="eq-band-name">{b}</div>
                <div className="eq-band-knobs">
                  <SelKnob cap="green" param={`eq:${i}:q`} label="Q" size={30} />
                  <SelKnob cap="green" param={`eq:${i}:freq`} label="FREQUENCY" size={30} />
                  <SelKnob cap="green" param={`eq:${i}:gain`} label="GAIN" size={30} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * USER DEFINED knobs [A]-[D] (OM p14), [1]-[4] in USER SETUP (RM p204). Assignments are made in
 * USER SETUP (built later). At Initial Data the fourth knob has TOUCH AND TURN (RM p204).
 * TODO(verify): the other three are NO ASSIGN.
 */
export function UserDefinedKnobs() {
  return (
    <div className="section user-knobs">
      <div className="ud-title">USER DEFINED KNOBS</div>
      {['A', 'B', 'C', 'D'].map((k) => (
        <div key={k} className="ud-knob">
          <Encoder size={32} label={k} onTurn={(d, fine) => turnUserKnob('ABCD'.indexOf(k), d, fine)} />
        </div>
      ))}
    </div>
  )
}

/** MONITOR LEVEL: an analog pot with end stops (OM p14, RM p103). */
function MonitorLevelKnob() {
  const level = useFrontPanel((s) => s.panel.monitorLevel)
  return (
    <Encoder
      size={30}
      pot={level / MONITOR_LEVEL_MAX}
      label="MONITOR LEVEL"
      onTurn={(d, fine) => {
        // reads the store on every detent: several wheel detents can arrive between two renders
        const now = useFrontPanel.getState().panel.monitorLevel
        useFrontPanel.getState().setMonitorLevel(Math.round(Math.min(MONITOR_LEVEL_MAX, Math.max(0, now + d * (fine ? 0.05 : 0.2))) * 100) / 100)
      }}
    />
  )
}

/** SCENE MEMORY keys and MONITOR LEVEL knob (OM p14). */
export function SceneMemorySection() {
  const { togglePreview } = useStore.getState()
  const preview = useStore((s) => s.preview !== null)
  const canUndo = useStore((s) => s.console.scenes.recallUndo !== null)
  return (
    <div className="section scene-mem">
      <div className="sm-title">SCENE MEMORY</div>
      <div className="sm-grid">
        <div className="sm-store">
          <span>STORE</span>
          <Key width={36} height={26} onPress={pressStoreKey} />
        </div>
        <div className="sm-incdec">
          <span>INC</span>
          {/* held down: the number changes continuously (RM p87 NOTE) */}
          <Key width={36} height={24} label="▲" repeat onPress={() => pressIncDec(1)} />
          <Key width={36} height={24} label="▼" repeat onPress={() => pressIncDec(-1)} />
          <span>DEC</span>
        </div>
        <div className="sm-recall">
          <span>UNDO</span>
          <Key width={30} height={20} lit={canUndo} onPress={pressUndoKey} />
          <span>RECALL</span>
          <Key width={36} height={26} onPress={pressRecallKey} />
        </div>
        <div className="sm-right">
          <span>PREVIEW</span>
          <Key width={40} height={28} lit={preview} onPress={togglePreview} />
          {/* still works while the console is locked (RM p210) */}
          <div className="monitor-level">
            <MonitorLevelKnob />
          </div>
        </div>
      </div>
    </div>
  )
}

/** USER DEFINED keys [1]-[16] (OM p14): the functions assigned in USER SETUP (RM p197-203, userKeys.ts). */
export function UserDefinedKeys() {
  const c = useStore((s) => s.console)
  const surface = useStore((s) => s.surface)
  const u = activeUser(c.users)
  return (
    <div className="section user-keys">
      <div className="ud-title">USER DEFINED KEYS</div>
      <div className="uk-grid">
        {Array.from({ length: 16 }, (_, i) => {
          const a = u.keys[u.keyBank][i]
          const long = (a.fn === 'PAGE CHANGE' && a.p1.startsWith('BOOKMARK')) || a.fn === 'FADER BANK SNAPSHOT'
          return (
            <div key={i} className={`uk ${i % 4 === 3 ? 'group-end' : ''}`}>
              <span>{i + 1}</span>
              <Key
                width={30}
                height={22}
                lit={keyLamp(c, surface, i, a)}
                onDown={() => userKeyDown(i)}
                onUp={() => userKeyUp(i)}
                onPress={() => userKeyPress(i)}
                onLongPress={long ? () => userKeyLong(i) : undefined}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

const METER_POINTS = ['OVER', '-3', '-6', '-9', '-12', '-15', '-18', '-24', '-30', '-40', '-50', '-60'] // OM p10

/** A column of meter LEDs; with an output channel id it shows its level at the output metering point (OM p15). */
function MeterColumn({ label, id }: { label: string; id?: string }) {
  return (
    <div className="mb-col">
      <div className="mb-num">{label}</div>
      {id ? <MeterLeds id={id} /> : METER_POINTS.map((p) => <div key={p} className="mb-led" />)}
    </div>
  )
}

function MeterLeds({ id }: { id: string }) {
  const db = useOutputDb(id, undefined, barLed)
  return (
    <>
      {BAR_METER_POINTS.map((p, i) => (
        <div key={p} className={`mb-led ${db >= p ? (i === 0 ? 'mb-red' : 'mb-green') : ''}`} />
      ))}
    </>
  )
}

function MeterScale() {
  return (
    <div className="mb-scale">
      <div className="mb-num">&nbsp;</div>
      {METER_POINTS.map((p) => (
        <div key={p} className="mb-scale-pt">
          {p}
        </div>
      ))}
    </div>
  )
}

/** Meter section (CL5 only): MIX 1-24, MATRIX 1-8, STEREO L/R, MONO, CUE L/R (OM p10, p15). */
export function MeterSection() {
  const group = (prefix: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => <MeterColumn key={i} label={String(from + i)} id={`${prefix}${from + i}`} />)
  return (
    <div className="section meter-section">
      <div className="mb-row">
        <MeterScale />
        {group('MIX', 1, 8)}
        <MeterScale />
        {group('MIX', 9, 16)}
        <MeterScale />
        {group('MIX', 17, 24)}
        <MeterScale />
        <div className="mb-gap" />
        {group('MTRX', 1, 8)}
        <MeterScale />
        <MeterColumn label="L" id="STL" />
        <MeterColumn label="R" id="STR" />
        <div className="mb-gap" />
        <MeterColumn label="" id="MONO" />
        <div className="mb-gap" />
        <MeterColumn label="L" id="CUEL" />
        <MeterColumn label="R" id="CUER" />
        <MeterScale />
      </div>
      <div className="mb-captions">
        <span style={{ flex: 30 }}>MIX</span>
        <span style={{ flex: 10 }}>MATRIX</span>
        <span style={{ flex: 3 }}>STEREO</span>
        <span style={{ flex: 1.5 }}>MONO</span>
        <span style={{ flex: 3 }}>CUE</span>
      </div>
    </div>
  )
}

export function UsbConnector() {
  return (
    <div className="usb">
      <div className="usb-port" />
      <span>USB</span>
    </div>
  )
}
