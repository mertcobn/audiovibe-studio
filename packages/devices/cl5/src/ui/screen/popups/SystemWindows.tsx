// SETUP screen windows without hardware behind them (decision 22): DATE/TIME (RM p225),
// NETWORK (RM p226) and CONSOLE LOCK with its AUTHORIZATION window (RM p188, p210-211).

import { useState } from 'react'
import { useStore } from '../../store'
import { ScreenKnob } from '../widgets'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { KeyboardWindow } from './UserWindows'
import { checkPassword, lock } from '../consoleLock'
import type { Popup } from '../../../model/surface'
import { currentPassword, currentUserName, PASSWORD_MAX } from '../../../model/userSetup'
import { clockStatus, masterFrequency, SLOT_PAIRS, type ClockStatus } from '../../../model/systemSetup'
import { DATE_FORMATS, dateKnobs, offsetFor, turnAddressByte, turnClockField, type ClockFields, type NetworkSetup } from '../../../model/systemSetup'

const angle = (v: number, lo: number, hi: number) => -135 + ((v - lo) / (hi - lo)) * 270

function Knob({ row, i, value, text, lo, hi, turn }: { row: string; i: number; value: number; text: string; lo: number; hi: number; turn: (d: number) => void }) {
  const f = knobFocus(row, `${row}@${i}`, undefined, (d) => turn(d))
  return <ScreenKnob color="white" size={40} angle={angle(value, lo, hi)} value={text} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
}

type DtP = Extract<Popup, { kind: 'DATE_TIME' }>

/** DATE/TIME window (RM p225 screenshot): DATE and TIME knobs, FORMAT with two MODE buttons. */
export function DateTimeWindow({ p }: { p: DtP }) {
  useKnobFocusSubscription()
  const { editPopup, closePopup, editMonitor } = useStore.getState()
  const set = (fn: (x: DtP) => void) => editPopup((x) => x.kind === 'DATE_TIME' && void fn(x))
  const turn = (k: keyof ClockFields) => (d: number) => set((x) => void (x.f = turnClockField(x.f, k, d)))
  const lim: Record<keyof ClockFields, [number, number]> = { y: [2000, 2099], mo: [1, 12], d: [1, 31], h: [0, 23], mi: [0, 59], s: [0, 59] }
  const text = (k: keyof ClockFields) => (k === 'y' ? String(p.f.y) : k === 'h' ? String(p.f.h) : String(p.f[k]).padStart(2, '0'))
  const knob = (k: keyof ClockFields, i: number) => <Knob row="dt" i={i} value={p.f[k]} text={text(k)} lo={lim[k][0]} hi={lim[k][1]} turn={turn(k)} />
  const ok = () => {
    // console memory, not scene data: the scene does not become edited
    editMonitor((c) => void (c.system.clock = { offsetMs: offsetFor(p.f), dateFormat: p.dateFormat, time24: p.time24 }))
    closePopup()
  }
  return (
    <div className="window window-blue dt-win">
      <div className="win-title">
        <span>DATE / TIME</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="dt-body">
        <div className="dt-group">
          <div className="dt-head">DATE</div>
          <div className="dt-knobs">
            {dateKnobs(p.dateFormat).map((k, i) => (
              <span key={k} className="dt-cell">
                {i > 0 && <span className="dt-sep">/</span>}
                {knob(k, i)}
              </span>
            ))}
          </div>
        </div>
        <div className="dt-group">
          <div className="dt-head">TIME</div>
          <div className="dt-knobs">
            {(['h', 'mi', 's'] as const).map((k, i) => (
              <span key={k} className="dt-cell">
                {i > 0 && <span className="dt-sep">:</span>}
                {knob(k, i + 3)}
              </span>
            ))}
          </div>
        </div>
        <div className="dt-format">
          <div className="dt-head">FORMAT</div>
          <div className="dt-fcols">
            <div>
              {DATE_FORMATS.map((f) => (
                <div key={f} className={`dt-led ${p.dateFormat === f ? 'on' : ''}`}>{f}</div>
              ))}
              <button type="button" className="sb dt-mode" onClick={() => set((x) => void (x.dateFormat = DATE_FORMATS[(DATE_FORMATS.indexOf(x.dateFormat) + 1) % 3]))}>
                ⇕ MODE
              </button>
            </div>
            <div>
              <div className={`dt-led ${p.time24 ? 'on' : ''}`}>24-Hour</div>
              <div className={`dt-led ${!p.time24 ? 'on' : ''}`}>12-Hour</div>
              <button type="button" className="sb dt-mode" onClick={() => set((x) => void (x.time24 = !x.time24))}>
                ⇕ MODE
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

type NetP = Extract<Popup, { kind: 'NETWORK' }>
// order and places as on the RM p226 screenshot: IP ADDRESS and SUBNET MASK above, GATEWAY ADDRESS and MAC ADDRESS below
const NET_ROWS: [keyof NetworkSetup, string][] = [
  ['ip', 'IP ADDRESS'],
  ['mask', 'SUBNET MASK'],
  ['gateway', 'GATEWAY ADDRESS'],
]

/** NETWORK window (RM p226 screenshot). Only the Administrator can change it (RM p225 NOTE). */
export function NetworkWindow({ p }: { p: NetP }) {
  useKnobFocusSubscription()
  const { editPopup, closePopup, editMonitor, permit } = useStore.getState()
  const ok = () => {
    // TODO(verify): what a Guest or User sees on OK
    if (!permit(() => false)) return closePopup()
    editMonitor((c) => void (c.system.network = structuredClone(p.net)))
    closePopup()
  }
  return (
    <div className="window window-blue dt-win net-win">
      <div className="win-title">
        <span>NETWORK</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="net-body">
        {NET_ROWS.map(([k, label]) => (
          <div key={k} className="dt-group net-group">
            <div className="dt-head">{label}</div>
            <div className="dt-knobs">
              {p.net[k].map((v, i) => (
                <Knob key={i} row={`net:${k}`} i={i} value={v} text={String(v)} lo={0} hi={255} turn={(d) => editPopup((x) => x.kind === 'NETWORK' && void (x.net[k][i] = turnAddressByte(x.net[k][i], d)))} />
              ))}
            </div>
          </div>
        ))}
        <div className="dt-group net-group net-mac">
          MAC ADDRESS : <span className="net-macval">00 00 00 00 00 00</span>
        </div>
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

/** AUTHORIZATION window (RM p188). TODO(verify): its look */
export function LockAuthWindow() {
  const users = useStore((s) => s.console.users)
  const { closePopup } = useStore.getState()
  return (
    <KeyboardWindow
      title="AUTHORIZATION"
      fields={[{ label: 'PASSWORD', max: PASSWORD_MAX, masked: true }]}
      info={['USER NAME', currentUserName(users)]}
      onCancel={closePopup}
      onOk={([pw]) => {
        closePopup()
        checkPassword(pw, () => lock(true))
      }}
    />
  )
}

/** CONSOLE LOCK screen (RM p210 screenshot); touching it unlocks, with the password if one is set (RM p211). */
export function ConsoleLockScreen() {
  const users = useStore((s) => s.console.users)
  const [asking, setAsking] = useState(false)
  if (asking)
    return (
      <KeyboardWindow
        title="AUTHORIZATION"
        fields={[{ label: 'PASSWORD', max: PASSWORD_MAX, masked: true }]}
        info={['USER NAME', currentUserName(users)]}
        onCancel={() => setAsking(false)}
        onOk={([pw]) => {
          setAsking(false)
          checkPassword(pw, () => lock(false))
        }}
      />
    )
  return (
    <div className="lock-screen" onClick={() => (currentPassword(users) ? setAsking(true) : lock(false))}>
      <div className="lock-title">== CONSOLE LOCK ==</div>
      <div className="lock-msg">All console operations have been suspended.</div>
      <div className="lock-bar">
        <span className="lock-bar-title">🔒 == CONSOLE LOCK ==</span>
        <span>Touch the screen to Unlock the console.</span>
      </div>
    </div>
  )
}

const STATUS_CLASS: Record<ClockStatus, string> = { LOCKED: 'locked', 'NOT SYNCED': 'notsync', 'SRC ON': 'src', UNLOCKED: 'unlocked', UNKNOWN: 'unknown' }

/** WORD CLOCK/SLOT SETUP window (RM p219 screenshot). No MY cards are installed (decision 22). */
export function WordClockWindow() {
  const sel = useStore((s) => s.console.system.wordClock)
  const { closePopup, editMonitor, permit } = useStore.getState()
  // MIXER SETUP permission (RM p195 7); console memory, not scene data
  const pick = (src: string) => permit((l) => l.system['MIXER SETUP']) && editMonitor((c) => void (c.system.wordClock = src))
  const btn = (src: string, label: string, cls = '') => (
    <div key={src} className={`wc-src ${cls}`}>
      <span className={`wc-led ${STATUS_CLASS[clockStatus(src, sel)]}`} />
      <button type="button" className={`wc-btn ${sel === src ? 'on' : ''}`} onClick={() => pick(src)}>
        {label}
      </button>
    </div>
  )
  const two = (a: string) => a.replace(' ', '\n')
  return (
    <div className="window window-blue wc-win">
      <div className="win-title">
        <span>WORD CLOCK / SLOT</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="wc-master">
        <div className="wc-head">MASTER CLOCK SELECT</div>
        <div className="wc-top">
          <div className="wc-freq">{masterFrequency(sel)}</div>
          <div className="wc-legend">
            <span className="wc-led locked" /> LOCKED <span className="wc-led src" /> SRC ON <span className="wc-led unlocked" /> UNLOCKED
            <br />
            <span className="wc-led notsync" /> LOCKED BUT NOT SYNC&apos;ED <span className="wc-led unknown" /> UNKNOWN
          </div>
        </div>
        <div className="wc-grid">
          <div className="wc-left">
            <div className="wc-pair">
              {btn('INT 48k', two('INT 48k'))}
              {btn('INT 44.1k', two('INT 44.1k'))}
            </div>
            {btn('WORD CLOCK IN', 'WORD CLOCK IN', 'wide')}
            <div className="wc-pair">
              {btn('DANTE 48k', two('DANTE 48k'))}
              {btn('DANTE 44.1k', two('DANTE 44.1k'))}
            </div>
            {/* Clock status of the console on the Dante network (RM p219 3). TODO(verify) */}
            <div className="wc-role">MASTER</div>
          </div>
          <div className="wc-slots">
            {[1, 2, 3].map((n) => (
              <div key={n} className="wc-slotrow">
                <span className="wc-slotname">SLOT {n}</span>
                {SLOT_PAIRS.map((pr) => btn(`SLOT${n} ${pr}`, pr))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="wc-setup">
        <div className="wc-head">SLOT SETUP</div>
        {[1, 2, 3].map((n) => (
          <div key={n} className="wc-card">
            <div className="wc-cardname">
              SLOT {n}
              <div className="wc-cardbox">----</div>
            </div>
            <div className="wc-cardrows">
              {['FREQUENCY', 'SRC', 'EMPHASIS STATUS'].map((r) => (
                <div key={r} className="wc-cardrow">
                  <span className="wc-rowlabel">{r}</span>
                  {SLOT_PAIRS.map((pr) => (r === 'SRC' ? <span key={pr} className="wc-srcbox">----</span> : <span key={pr}>----</span>))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
