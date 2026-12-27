// SELECTED CHANNEL, SCENE MEMORY/MONITOR, USER DEFINED KEYS/KNOBS and Meter sections (OM p12, p14, p15).

import { resetEqGain, selectedIds } from './eqReset'
import { gainParam, turnUserKnob } from '../userKnobs'
import { keyLamp, userKeyDown, userKeyLong, userKeyPress, userKeyUp } from '../userKeys'
import { activeUser } from '../../model/userSetup'
import { backToCurrentScene, pressIncDec, pressRecallKey, pressStoreKey, pressUndoKey } from '../screen/sceneUi'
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
import { dx, dy, ux } from './geo'
import { Print } from './Print'
import { sendKnobKey } from '../../model/buses'
import { openDynWindow, openEqWindow } from '../screen/popups/procChannels'
import { openSendWindow, openToStereoWindow } from '../screen/popups/sendActions'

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
 * DYNAMICS open their windows. Pressed again, the knob closes its window (RM p6).
 */
function knobPopup(param: ParamKey, dest?: number): void {
  const st = useStore.getState()
  const open = st.surface.popup
  const mine =
    param === 'hpf' || param.startsWith('eq:') ? open?.kind === 'EQ'
    : param === 'dyn1' || param === 'dyn2' ? open?.kind === 'DYNAMICS' && open.d === (param === 'dyn1' ? 0 : 1)
    : param === 'gain' ? open?.kind === 'GAIN_PATCH'
    : param === 'pan' ? open?.kind === 'TO_STEREO'
    : open?.kind === 'SEND' && open.dest === dest
  if (mine) return st.closePopup()
  if (param === 'hpf' || param.startsWith('eq:')) openEqWindow('1ch')
  else if (param === 'dyn1' || param === 'dyn2') openDynWindow(param === 'dyn1' ? 0 : 1, '1ch')
  else if (param === 'gain') st.openPopup({ kind: 'GAIN_PATCH', tab: '1ch', param: gainParam() === 'dgain' ? 'digital' : 'analog' })
  // TODO(verify) the PAN knob's window: TO STEREO/MONO, as the PAN/BAL field leads there (RM p196)
  else if (param === 'pan') openToStereoWindow()
  else if (dest !== undefined) openSendWindow(dest)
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
  if (!again) openSendWindow(dest)
}

function SelKnob(props: { param: ParamKey; x: number; y: number; cap: KnobCap; dest?: number; chord?: string; onChord?: () => void }) {
  const selected = useStore((s) => s.surface.selected)
  useStore((s) => s.surface.userKeys.alt)
  return (
    <Encoder
      look="panel"
      x={props.x}
      y={props.y}
      cap={props.cap}
      takesSel={props.dest !== undefined}
      chord={props.chord}
      onChord={props.onChord}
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

/** Middles of the knob caps, measured on the front photo (canvas pixels): the 16 send knobs, two by two. */
const SEND_X = [[881, 934.6], [879.6, 934], [878.8, 933.2], [877, 932], [875.6, 930.4], [875, 930.4], [873.6, 928.6], [872.6, 927.2]]
const SEND_Y = [116, 163.6, 212.6, 260, 308.8, 357, 407.4, 456]
/** The EQ knobs of each band: Q, FREQUENCY, GAIN. */
const EQ_AT = [
  [[996.4, 275.4], [1046.8, 289.4], [1096.4, 275.4]],
  [[996, 334.8], [1046.4, 349], [1096, 334.8]],
  [[994.8, 393.6], [1045, 408.4], [1095.2, 394]],
  [[994, 453], [1045, 467.4], [1094.8, 453]],
]
const EQ_PARAMS = ['q', 'freq', 'gain'] as const

export function SelectedChannelSection() {
  const sendBank = useStore((s) => s.surface.sendBank)
  const selected = useStore((s) => s.surface.selected)
  const buses = useStore((s) => s.console.buses)
  const { editSurface } = useStore.getState()
  const sendIdx = sendKnobIndices(sendBank)

  return (
    <div className="section sel-ch">
      <div className="sel-send-key">
        <Key led="bank" x={870} y={86} lit={sendBank === 0} onPress={() => editSurface((s) => void (s.sendBank = 0))} width={33} height={23} />
        <Print x={854.4} y={106.4} s={7.8} w={30} a="start" c="print dark">MIX1-16</Print>
      </div>
      <div className="sel-send-key">
        <Key led="bank" x={911.2} y={86} lit={sendBank === 1} onPress={() => editSurface((s) => void (s.sendBank = 1))} width={33} height={23} />
        <Print x={896} y={106.4} s={7.8} w={70} a="start" c="print dark">MIX17-24/MATRIX</Print>
      </div>
      <div className="sel-send-grid">
        {sendIdx.map((idx, k) => {
          // Level knob; the left knob of a STEREO pair turns the pair's pan; a FIXED bus has no level (RM p37-38)
          const key = sendKnobKey(buses, selected, idx)
          // the four send groups have their own cap colour
          const cap = SEND_CAPS[Math.floor(k / 4)]
          const at = { x: SEND_X[k >> 1][k % 2], y: SEND_Y[k >> 1] }
          return (
            <div key={k} className="sel-send-cell">
              <Print x={at.x + 1.8} y={at.y + 34.8} s={9}>{k + 1}</Print>
              {key === null ? (
                // No send here, but pressing still opens SELECTED CHANNEL VIEW (OM p28)
                <Encoder look="panel" {...at} cap={cap} onPress={() => (useStore.getState().surface.sof.active ? sofKnobPress(idx) : useStore.getState().showMix('SELECTED_CHANNEL_VIEW'))} />
              ) : (
                <SelKnob param={key} {...at} cap={cap} dest={idx} />
              )}
            </div>
          )
        })}
      </div>
      <div className="sel-box"><Print x={979.9} y={106.1} s={8.4} w={20} a="start" c="print dark">GAIN</Print><SelKnob param="gain" x={1011} y={115.6} cap="white" /></div>
      <div className="sel-box"><Print x={1059.3} y={106.1} s={8.4} w={51.5} a="start" c="print dark">DYNAMICS 1</Print><SelKnob param="dyn1" x={1087} y={117} cap="grey" /></div>
      <div className="sel-box"><Print x={979.1} y={160.7} s={8.4} w={16.4} a="start" c="print dark">PAN</Print><SelKnob param="pan" x={1010.6} y={171} cap="red" /></div>
      <div className="sel-box"><Print x={1058.7} y={160.7} s={8.4} w={52.5} a="start" c="print dark">DYNAMICS 2</Print><SelKnob param="dyn2" x={1086.4} y={171.6} cap="grey" /></div>
      <div className="sel-box wide"><Print x={978.1} y={215.3} s={8.4} w={15.4} a="start" c="print dark">HPF</Print><SelKnob param="hpf" x={1047.4} y={226} cap="ice" /></div>
      <div className="sel-box wide eq">
        <Print x={977.1} y={263.9} s={8.4} w={46} a="start" c="print dark">EQUALIZER</Print>
        {EQ_AT.map((at, i) => (
          <div key={i} className="eq-band">
            {EQ_PARAMS.map((p, k) => <SelKnob key={p} cap="green" param={`eq:${i}:${p}`} x={at[k][0]} y={at[k][1]} {...(p === 'freq' ? {} : { chord: `eq${i}`, onChord: () => resetEqGain(i) })} />)}
          </div>
        ))}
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
      {['A', 'B', 'C', 'D'].map((k, i) => (
        <div key={k} className="ud-knob">
          <Print x={1757.4 + i * 1.4} y={232.6 + i * 62.2} s={10}>{k}</Print>
          <Encoder look="panel" x={1760 + i * 1.3} y={198 + i * 62.2} cap="black" steps={() => activeUser(useStore.getState().console.users).knobs[i].fn === 'SCENE'} onTurn={(d, fine) => turnUserKnob(i, d, fine)} />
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
      look="dial"
      x={dx(1350, 651)}
      y={dy(651)}
      pot={level / MONITOR_LEVEL_MAX}
      onTurn={(d, fine) => {
        // reads the store on every detent: several wheel detents can arrive between two renders
        const now = useFrontPanel.getState().panel.monitorLevel
        useFrontPanel.getState().setMonitorLevel(Math.round(Math.min(MONITOR_LEVEL_MAX, Math.max(0, now + d * (fine ? 0.05 : 0.2))) * 100) / 100)
      }}
    />
  )
}

/** The scale printed round MONITOR LEVEL: 0 … 10, a shorter tick between two marks. */
function MonitorScale() {
  const [x, y] = [dx(1349.4, 651.6), dy(651.6)]
  const at = (deg: number, r: number) => `${(x + Math.sin((deg * Math.PI) / 180) * r).toFixed(1)} ${(y - Math.cos((deg * Math.PI) / 180) * r).toFixed(1)}`
  const ticks = Array.from({ length: 19 }, (_, i) => -135 + i * 15)
  return (
    <svg className="print-box" width={1} height={1} aria-hidden="true">
      <path d={ticks.map((a, i) => `M${at(a, i % 2 ? 21.4 : 19.6)}L${at(a, 23)}`).join('')} className="b-thin" />
      <path d={`M${at(-146, 17)}L${at(-146, 24)}h-5M${at(146, 17)}L${at(146, 24)}h5`} className="b-line" strokeWidth={1.6} fill="none" />
      <text textAnchor="middle" x={dx(1334, 667)} y={dy(667) + 3.4} fontSize={9.6} className="print">0</text>
      <text textAnchor="middle" x={dx(1364.4, 667)} y={dy(667) + 3.4} fontSize={9.6} className="print">10</text>
      <text textAnchor="middle" x={dx(1349, 675)} y={dy(675) + 3.4} fontSize={9.6} className="print">MONITOR</text>
      <text textAnchor="middle" x={dx(1349, 681)} y={dy(681) + 3.4} fontSize={9.6} className="print">LEVEL</text>
    </svg>
  )
}

/** A place of the overhead photo, for a key. */
const on = (x: number, y: number) => ({ x: dx(x, y), y: dy(y) })
const SM_KEY = { width: 43, height: 28.4 }

/** SCENE MEMORY keys and MONITOR LEVEL knob (OM p14). */
export function SceneMemorySection() {
  const { togglePreview } = useStore.getState()
  const preview = useStore((s) => s.preview !== null)
  const canUndo = useStore((s) => s.console.scenes.recallUndo !== null)
  return (
    <div className="section scene-mem">
      <div className="sm-store">
        <Print x={dx(1204.8, 608.4)} y={dy(608.4)} s={9.6} w={28}>STORE</Print>
        <Key {...SM_KEY} {...on(1205.5, 624)} onPress={pressStoreKey} />
      </div>
      <div className="sm-incdec">
        <Print x={dx(1244.2, 589.6)} y={dy(589.6)} s={9.6} w={15}>INC</Print>
        {/* held down: the number changes continuously (RM p87 NOTE) */}
        <Key {...SM_KEY} {...on(1244.6, 605.9)} repeat onPress={() => pressIncDec(1)} chord="scene" onChord={backToCurrentScene} />
        <Key {...SM_KEY} {...on(1244.6, 643.3)} repeat onPress={() => pressIncDec(-1)} chord="scene" onChord={backToCurrentScene} />
        <Print x={dx(1244.2, 660.8)} y={dy(660.8)} s={9.6} w={17}>DEC</Print>
      </div>
      <div className="sm-recall">
        <Print x={dx(1283.4, 578)} y={dy(578)} s={9.6} w={25}>UNDO</Print>
        <Key {...on(1283.4, 590.5)} width={33} height={23.4} lit={canUndo} onPress={pressUndoKey} />
        <Print x={dx(1283.2, 608.4)} y={dy(608.4)} s={9.6} w={33}>RECALL</Print>
        <Key {...SM_KEY} {...on(1284, 624)} takesSel onPress={pressRecallKey} />
      </div>
      <div className="sm-right">
        <Print x={dx(1348.8, 573.8)} y={dy(573.8)} s={9.6} w={39}>PREVIEW</Print>
        <Key {...on(1349, 590.4)} width={42} height={28.4} lit={preview} onPress={togglePreview} />
        {/* still works while the console is locked (RM p210) */}
        <div className="monitor-level">
          <MonitorScale />
          <MonitorLevelKnob />
        </div>
      </div>
    </div>
  )
}

/** Rows of the USER DEFINED keys in the overhead photo. */
const UK_Y = [741.4, 774.8, 819, 852.4, 897.4, 930.8, 975, 1008.4]

/** USER DEFINED keys [1]-[16] (OM p14): the functions assigned in USER SETUP (RM p197-203, userKeys.ts). */
export function UserDefinedKeys() {
  const c = useStore((s) => s.console)
  const surface = useStore((s) => s.surface)
  const u = activeUser(c.users)
  return (
    <div className="section user-keys">
        {Array.from({ length: 16 }, (_, i) => {
          const a = u.keys[u.keyBank][i]
          const x = i % 2 ? 1341.8 : 1306.2
          const y = UK_Y[i >> 1]
          const long = (a.fn === 'PAGE CHANGE' && a.p1.startsWith('BOOKMARK')) || a.fn === 'FADER BANK SNAPSHOT'
          return (
            <div key={i} className="uk">
              <Print x={dx(x - 0.4, y - 12)} y={dy(y - 12)} s={10.4}>{i + 1}</Print>
              <Key
                x={dx(x, y)}
                y={dy(y)}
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
  )
}

/** Middles of the meter's LEDs, top to bottom: OVER, -3 … -60 (OM p10). */
const LED_Y = BAR_METER_POINTS.map((_, i) => 104.5 + i * 11.31)
const PITCH = 16.33

/** A column of the output meter (OM p15), leaning as the panel does. `x`: at its top. */
function MeterColumn({ x, label, id }: { x: number; label: string; id: string }) {
  const db = useOutputDb(id, undefined, barLed)
  const lean = ux(x, 200) - x
  return (
    <svg className="mb-col" style={{ left: x - 6, top: 86 }} width={20} height={150} viewBox={`${x - 6} 86 20 150`} aria-hidden="true">
      <text textAnchor="middle" x={x - 0.6} y={95} fontSize={7.6} className="print">{label}</text>
      <g transform={`translate(${x} 104.5) skewX(${((Math.atan(lean / 100) * 180) / Math.PI).toFixed(3)})`}>
        {BAR_METER_POINTS.map((p, i) => (
          <rect key={p} x={-3.5} y={LED_Y[i] - 104.5 - 4.7} width={7} height={9.4} rx={0.6} className={`mb-led ${db >= p ? (i === 0 ? 'mb-red' : 'mb-green') : ''}`} />
        ))}
      </g>
    </svg>
  )
}

const group = (first: number, n: number, id: string, from: number) =>
  Array.from({ length: n }, (_, i) => ({ x: first + i * PITCH, label: String(from + i), id: `${id}${from + i}` }))
/** The meter's columns where the front photo has them. */
const COLUMNS = [
  ...group(1822.8, 8, 'MIX', 1), ...group(1969.6, 8, 'MIX', 9), ...group(2116.6, 8, 'MIX', 17), ...group(2263.4, 8, 'MTRX', 1),
  { x: 2410, label: 'L', id: 'STL' }, { x: 2426.6, label: 'R', id: 'STR' }, { x: 2447.4, label: '', id: 'MONO' },
  { x: 2468.4, label: 'L', id: 'CUEL' }, { x: 2484.8, label: 'R', id: 'CUER' },
]

/** Meter section (CL5 only): MIX 1-24, MATRIX 1-8, STEREO L/R, MONO, CUE L/R (OM p10, p15). */
export function MeterSection() {
  return (
    <div className="section meter-section">
      {COLUMNS.map((c) => <MeterColumn key={c.id} {...c} />)}
    </div>
  )
}
