// I/O DEVICE screen: AMP and WIRELESS pages (RM p159-160) and EXTERNAL HA page with its windows
// (RM p162-164).

import { useNetwork } from '../network'
import { useStore } from '../store'
import { ScreenKnob } from './widgets'
import { DeviceFront } from './DeviceIcon'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'
import { openDanteSetup } from './danteSetupUi'
import { deviceKind, isVirtual, slotOf, unitLabel } from '../../model/danteSetup'
import { exHaChannels, exHaRackCount, EXHA_FREQ_MAX, EXHA_FREQ_MIN, EXHA_GAIN_MAX, EXHA_GAIN_MIN, setExHaPort, turnExFreq, turnExGain, type ExternalHa } from '../../model/externalHa'
import type { Popup } from '../../model/surface'

/** AMP or WIRELESS page: the mounted devices of that kind on the left, the selected one on the right. */
export function DeviceKindPage({ kind }: { kind: 'amp' | 'wireless' }) {
  useNetwork((n) => n.online) // redraw when a Rio comes or goes
  const dante = useStore((s) => s.console.dante)
  const setup = useStore((s) => s.console.system.danteSetup)
  const selected = useStore((s) => s.surface.io.device)
  const { editSurface, openPopup } = useStore.getState()
  const devs = dante.devices.filter((d) => deviceKind(d.model) === kind).sort((a, b) => slotOf(dante, a) - slotOf(dante, b))
  const dev = devs.find((d) => d.id === selected) ?? devs[0]
  return (
    <div className="io-kind">
      <div className="io-kindlist">
        {devs.map((d) => (
          <button key={`${d.id}${d.model}`} type="button" className={`io-kindbtn ${d === dev ? 'on' : ''}`} onClick={() => editSurface((s) => void (s.io.device = d.id))}>
            #{slotOf(dante, d) + 1}
            <br />
            {d.model}
            {isVirtual(setup, d) && <span className="io-virtual">VIRTUAL</span>}
          </button>
        ))}
      </div>
      <div className="io-kindmain">
        <div className="io-kindhead">
          <span className="io-kindnum">{dev ? `#${slotOf(dante, dev) + 1}` : ''}</span>
          <div className="io-kindname">
            {dev ? (dev.label ?? unitLabel(dev.id)) : ''}
            <br />
            {dev?.model ?? ''}
          </div>
          <div className="io-kindver">
            VERSION:
            <br />
            DANTE:
          </div>
          <button type="button" className="sb io-side-btn" onClick={openDanteSetup}>
            {'DANTE\nSETUP'}
          </button>
        </div>
        {/* pressing the device opens its OUTPUT PATCH window (RM p159 step 3) */}
        {dev && (
          <button type="button" className={`io-kindpic ${kind}`} onClick={() => openPopup({ kind: 'IO_OUTPUT_PATCH', device: dev.id })}>
            <DeviceFront model={dev.model} className="io-kindpic-svg" />
          </button>
        )}
      </div>
    </div>
  )
}

// scene data: the scene becomes edited
const editExHa = (fn: (x: ExternalHa) => void) => useStore.getState().editConsole((c) => void fn(c.exHa))

/** EXTERNAL HA page (RM p162-163 screenshots). */
export function ExternalHaPage() {
  const x = useStore((s) => s.console.exHa)
  const { openPopup } = useStore.getState()
  const n = exHaRackCount(x.view)
  const chs = exHaChannels(x.view)
  return (
    <div className="exha">
      <div className="exha-top">
        <div className="ds-box">
          <div className="mg-modetitle">VIEW</div>
          <div className="mg-pair">
            {(['SB168-ES', 'AD8HR'] as const).map((v) => (
              <button key={v} type="button" className={`mg-btn ds-btn ${x.view === v ? 'on' : ''}`} onClick={() => editExHa((y) => void (y.view = v))}>
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className="ds-box">
          <div className="mg-modetitle">COMM PORT</div>
          <div className="mg-pair">
            {(['NONE', 'SLOT1'] as const).map((v) => (
              <button key={v} type="button" className={`mg-btn ds-btn ${x.commPort === v ? 'on' : ''}`} onClick={() => editExHa((y) => void (y.commPort = v))}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className={`exha-racks n${n}`}>
        {Array.from({ length: n }, (_, r) => (
          <div key={r} className="exha-rackrow">
            {/* no external HA is detected (decision 22). TODO(verify) the empty indication */}
            <div className="exha-id">
              #{r + 1}
              <br />
              N/A
            </div>
            <button type="button" className="exha-rack" onClick={() => openPopup({ kind: 'EXHA_EDIT', rack: r })}>
              {Array.from({ length: chs }, (_, i) => (
                <span key={i} className={`exha-mini ${x.racks[r][i].phantom ? 'ph' : ''}`} />
              ))}
              <span className="sb-popup" />
            </button>
            <span className="pn-arrow">▶</span>
            <button type="button" className="sb exha-port" onClick={() => openPopup({ kind: 'EXHA_PORT' })}>
              {x.ports[r] ? `SLOT${x.ports[r]}\n${x.view === 'SB168-ES' ? '1-16' : r % 2 ? '9-16' : '1-8'}` : 'NO\nASSIGN'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

/** EXTERNAL HA PORT SELECT window (RM p163). */
export function ExHaPortWindow() {
  const x = useStore((s) => s.console.exHa)
  const { closePopup } = useStore.getState()
  const n = exHaRackCount(x.view)
  return (
    <div className="window lg-win exha-portwin">
      <div className="win-title">
        <span>EXTERNAL HA PORT SELECT</span>
      </div>
      <div className="lg-help">
        <span className="chs-q">?</span> Select port.
      </div>
      <div className="lg-body">
        {Array.from({ length: n }, (_, r) => (
          <div key={r} className="exha-portrow">
            <span>#{r + 1} N/A</span>
            {[null, 1, 2, 3].map((s) => (
              <button key={String(s)} type="button" className={`mg-btn ds-btn ${x.ports[r] === s ? 'on' : ''}`} onClick={() => editExHa((y) => setExHaPort(y, r, s))}>
                {s === null ? 'NO\nASSIGN' : `SLOT${s}\n1-16`}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CLOSE
        </button>
      </div>
    </div>
  )
}

type EP = Extract<Popup, { kind: 'EXHA_EDIT' }>

/** EXTERNAL HA window (RM p164): +48V MASTER, +48V, GAIN, HPF and FREQUENCY per channel, rack tabs. */
export function ExHaEditWindow({ p }: { p: EP }) {
  useKnobFocusSubscription()
  const x = useStore((s) => s.console.exHa)
  const { closePopup, editPopup } = useStore.getState()
  const chs = exHaChannels(x.view)
  const rack = x.racks[p.rack]
  const ang = (v: number, lo: number, hi: number) => -135 + ((v - lo) / (hi - lo)) * 270
  return (
    <div className="window window-blue exha-win">
      <div className="win-title">
        <span>EXTERNAL HA</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="exha-master">
        +48V MASTER <span className="exha-mled" />
      </div>
      <div className={`exha-chs c${chs}`}>
        {rack.slice(0, chs).map((ch, i) => {
          // GAIN: multifunction knobs 1-8 (RM p164 3); 16 channels on two rows of eight
          const g = knobFocus(`exg${Math.floor(i / 8)}`, `exg${Math.floor(i / 8)}@${i % 8}`, undefined, (d) => editExHa((y) => void (y.racks[p.rack][i].gain = turnExGain(y.racks[p.rack][i].gain, d))))
          const f = knobFocus(`exf${Math.floor(i / 8)}`, `exf${Math.floor(i / 8)}@${i % 8}`, undefined, (d) => editExHa((y) => void (y.racks[p.rack][i].freq = turnExFreq(y.racks[p.rack][i].freq, d))))
          return (
            <div key={i} className="exha-ch">
              <div className="exha-num">{i + 1}</div>
              <button type="button" className={`mg-btn ${ch.phantom ? 'on red' : ''}`} onClick={() => editExHa((y) => void (y.racks[p.rack][i].phantom = !y.racks[p.rack][i].phantom))}>
                +48V
              </button>
              <ScreenKnob color="white" size={30} angle={ang(ch.gain, EXHA_GAIN_MIN, EXHA_GAIN_MAX)} value={String(ch.gain)} caption="GAIN" selected={g.selected} assigned={g.assigned} onPress={g.onPress} />
              <button type="button" className={`mg-btn ${ch.hpf ? 'on' : ''}`} onClick={() => editExHa((y) => void (y.racks[p.rack][i].hpf = !y.racks[p.rack][i].hpf))}>
                HPF
              </button>
              <ScreenKnob color="white" size={26} angle={ang(Math.log(ch.freq), Math.log(EXHA_FREQ_MIN), Math.log(EXHA_FREQ_MAX))} value={`${ch.freq}Hz`} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
            </div>
          )
        })}
      </div>
      <div className="win-tabs" data-pages="window">
        {Array.from({ length: exHaRackCount(x.view) }, (_, r) => (
          <button key={r} type="button" className={`win-tab ${p.rack === r ? 'on' : ''}`} onClick={() => editPopup((q) => q.kind === 'EXHA_EDIT' && void (q.rack = r))}>
            #{r + 1}
          </button>
        ))}
      </div>
    </div>
  )
}
