// Function access area on the right of the touch screen (OM p20).

import { statusText } from '../../model/status'
import { ChannelIcon } from './ChannelIcon'
import { clearCue, cueMeterLabel } from '../../model/monitor'
import { useEffect, useState } from 'react'
import { channelLabel } from '../../model/ids'
import type { MainScreen } from '../../model/surface'
import { useStore } from '../store'
import { useOutputDb } from '../meters'
import { barMeterPos, OVER_DB } from '../../model/meter'
import { enterSof, exitSof, sofButtons, toggleSofBank } from '../../model/sendsOnFader'
import { sendDestId } from '../../model/buses'
import { SEND_GROUP_COLORS } from '../labels'
import { consoleNow, formatTime } from '../../model/systemSetup'
import { IoDeviceIcon, MonitorIcon, RackIcon, SofIcon } from './faIcons'

/** Internal clock (DATE/TIME, RM p225). */
function Clock() {
  const clock = useStore((s) => s.console.system.clock)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  return <>{formatTime(consoleNow(clock, now), clock.time24)}</>
}

function FaButton(props: { screen: MainScreen; children: React.ReactNode; className?: string; popup?: boolean; dropdown?: boolean }) {
  const screen = useStore((s) => s.surface.screen)
  return (
    <button
      type="button"
      className={`fa-btn ${screen === props.screen ? 'fa-lit' : ''} ${props.className ?? ''}`}
      onClick={() => useStore.getState().functionButton(props.screen)}
    >
      {props.children}
      {props.popup && <span className="sb-popup" />}
      {props.dropdown && <span className="fa-drop">▼</span>}
    </button>
  )
}

/** SENDS ON FADER: ON FADER switch, close button and MIX/MATRIX bus select buttons (OM p30, RM p40). */
function SofPanel() {
  const sof = useStore((s) => s.surface.sof)
  const c = useStore((s) => s.console)
  const { editSurface, sofSelect } = useStore.getState()
  const dest = sendDestId(sof.dest)
  return (
    <div className="sof">
      <div className="sof-to">Send To {dest.replace('MTRX', 'MATRIX')}</div>
      <div className="sof-top">
        <button type="button" className="sof-switch" onClick={() => editSurface(toggleSofBank)}>
          <span className={`sof-knob ${sof.bank ? 'down' : ''}`} />
          <span className={sof.bank === 0 ? 'on' : ''}>MIX1-16</span>
          <span className={sof.bank === 1 ? 'on' : ''}>
            MIX17-24
            <br />
            /MATRIX
          </span>
        </button>
        <button type="button" className="sof-close" onClick={() => editSurface(exitSof)}>
          ✕
        </button>
      </div>
      <div className="sof-grid">
        {sofButtons(c.buses, sof.bank).map((b) => {
          const on = b.dests.includes(sof.dest)
          const color = SEND_GROUP_COLORS[Math.floor((b.dests[0] % 16) / 4)]
          return (
            <button key={b.id} type="button" className={`sof-bus ${on ? `on sof-${color}` : ''} ${b.dests.length > 1 ? 'wide' : ''}`} onClick={() => sofSelect(b.dests[0])}>
              {c.channels[b.id].name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Level of the STEREO L/R or MONO bus at the output metering point (OM p20). TODO(verify) which point the METER field uses. */
function FaBarFill({ id }: { id?: string }) {
  const db = useOutputDb(id ?? '', undefined)
  return (
    <div className="fa-bar-fill">
      <div className={`fa-bar-level ${db >= OVER_DB ? 'over' : ''}`} style={{ height: `${barMeterPos(db) * 100}%` }} />
    </div>
  )
}

const METER_SCALE = ['OVER', '-3', '-6', '-9', '-12', '-15', '-18', '-24', '-30', '-40', '-50', '-60'] // OM p20

export function FunctionAccessArea() {
  const selected = useStore((s) => s.surface.selected)
  const ch = useStore((s) => s.console.channels[selected])
  const scene = useStore((s) => s.surface.scene)
  const preview = useStore((s) => s.preview !== null) // red in PREVIEW mode (OM p20)
  const status = useStore((s) => statusText(s.console, s.surface.userKeys.alt))
  const mem = useStore((s) => s.console.scenes)
  const shown = mem.scenes[scene.selectNumber]
  const screen = useStore((s) => s.surface.screen)
  const sof = useStore((s) => s.surface.sof)
  const popupKind = useStore((s) => s.surface.popup?.kind)
  const cueLabel = useStore((s) => cueMeterLabel(s.console))
  const { stepSelected } = useStore.getState()
  const pad3 = (n: number) => String(n).padStart(3, '0')

  return (
    <div className="faa">
      {/* 1 Selected channel: left half = previous, right half = next (OM p20) */}
      <div className="fa-selch">
        <span className="fa-step" onClick={() => stepSelected(-1)}>
          –
        </span>
        <div className={`fa-ch cn-${ch.color} with-icon`}>
          <ChannelIcon icon={ch.icon} />
          <div className="fa-ch-label">{channelLabel(selected)}</div>
          <div className="fa-ch-name">{ch.name}</div>
          <div className="fa-ch-half left" onClick={() => stepSelected(-1)} />
          <div className="fa-ch-half right" onClick={() => stepSelected(1)} />
        </div>
        <span className="fa-step" onClick={() => stepSelected(1)}>
          +
        </span>
      </div>
      {/* 2 Time, 3 Status indicator, 4 HELP */}
      <div className="fa-row">
        <div className="fa-time">
          <div>
            <Clock />
          </div>
          {/* OSC, TALKBACK, CUE, ALT or the user name (OM p20) */}
          <div className="fa-status">{status}</div>
        </div>
        <FaButton screen="HELP" className="fa-help" popup>
          <span className="fa-q">?</span>
          <span>HELP</span>
        </FaButton>
      </div>
      {sof.active ? (
        <SofPanel />
      ) : (
        <>
      {/* 5 SENDS ON FADER */}
      <button type="button" className="fa-btn fa-sof" onClick={() => useStore.getState().editSurface(enterSof)}>
        <SofIcon />
        <span className="fa-sof-text">
          SENDS
          <br />
          ON FADER
        </span>
        <span className="fa-drop">▼</span>
      </button>
      {/* 6 I/O DEVICE, 7 CH JOB */}
      <div className="fa-row">
        <FaButton screen="IO_DEVICE" popup className="fa-iconbtn">
          <IoDeviceIcon />
          <span className="fa-iconbtn-text">
            I/O
            <br />
            DEVICE
          </span>
        </FaButton>
        <button type="button" className={`fa-btn ${popupKind === 'CH_JOB' ? 'fa-lit' : ''}`} onClick={() => useStore.getState().toggleChJob()}>
          CH JOB
          <span className="fa-drop">▼</span>
        </button>
      </div>
      {/* 8 RACK, 9 MONITOR */}
      <div className="fa-row">
        <FaButton screen="RACK" popup className="fa-iconbtn">
          <RackIcon />
          <span className="fa-iconbtn-text">RACK</span>
        </FaButton>
        <FaButton screen="MONITOR" popup className="fa-iconbtn">
          <MonitorIcon />
          <span className="fa-iconbtn-text">MONITOR</span>
        </FaButton>
      </div>
      {/* 10 METER: STEREO L/R, MONO, CUE (OM p20). While a cue is on it turns blue, shows the cue
          group (RM p111 NOTE), and pressing it clears all cues (RM p112 NOTE). */}
      <button
        type="button"
        className={`fa-meter ${screen === 'METER' ? 'fa-lit' : ''} ${cueLabel ? 'fa-cue' : ''}`}
        onClick={() => (cueLabel ? useStore.getState().editMonitor(clearCue) : useStore.getState().functionButton('METER'))}
      >
        <div className="fa-meter-title">{cueLabel || 'METER'}</div>
        <span className="sb-popup" />
        <div className="fa-meter-body">
          <div className="fa-bars">
            {(cueLabel ? ['L', 'R'] : ['L', 'R', 'M']).map((l) => (
              <div key={l} className="fa-bar">
                <FaBarFill id={cueLabel ? { L: 'CUEL', R: 'CUER' }[l] : { L: 'STL', R: 'STR', M: 'MONO' }[l]} />
                <span>{l}</span>
              </div>
            ))}
          </div>
          <div className="fa-scale">
            <div>Σ</div>
            {METER_SCALE.map((m) => (
              <div key={m}>{m}</div>
            ))}
          </div>
        </div>
      </button>
      {/* 11 SETUP, 12 RECORDER */}
      <div className="fa-row">
        <FaButton screen="SETUP" popup>
          SETUP
        </FaButton>
        <FaButton screen="RECORDER" popup>
          RECORDER
        </FaButton>
      </div>
        </>
      )}
      {/* 13 SCENE: number, title, R for read-only, E when edited (OM p20) */}
      <button type="button" className={`fa-scene ${preview ? 'fa-preview' : ''} ${screen === 'SCENE' ? 'fa-lit' : ''}`} onClick={() => useStore.getState().functionButton('SCENE')}>
        <div className="fa-scene-top">
          <span className="fa-scene-word">SCENE</span>
          <span className={`fa-scene-num ${scene.selectNumber !== mem.current ? 'blink-text' : ''}`}>{pad3(scene.selectNumber)}</span>
          {shown?.readOnly && <span className="fa-scene-r">R</span>}
          {shown?.protect && <span className="fa-scene-r">🔒</span>}
        </div>
        {/* TODO(verify): the title shown while another number is selected (taken as that scene's title) */}
        <div className="fa-scene-title">{shown?.title ?? ''}</div>
        {scene.edited && <span className="fa-scene-e">E</span>}
      </button>
    </div>
  )
}
