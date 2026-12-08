// RECORDER screen (RM p173-185 screenshots): USB tab (title list, transport, REC RATE, PLAY MODE,
// RECORDER INPUT / PLAYBACK OUT) and Nuendo Live tab. No USB flash drive and no Nuendo Live
// computer are connected (decision 22): the lists are empty and the transport does nothing.

import { useState } from 'react'
import { useStore } from '../store'
import { ScreenKnob } from './widgets'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'
import { PortButton } from './popups/Window'
import { PortSelectFrame } from './popups/DanteWindows'
import { channelLabel } from '../../model/ids'
import type { Popup } from '../../model/surface'
import { PB_OUT_CATEGORIES, REC_GAIN_MAX, REC_GAIN_MIN, REC_IN_CATEGORIES, recSourceText, toggleRecCue, turnRecGain, type RecorderState } from '../../model/recorder'
import { channelsOnPort, pressInputPort, pressPortSource, sourceButtonText } from '../../model/patch'

// console memory, not scene data
const editRec = (fn: (r: RecorderState) => void) => useStore.getState().editMonitor((c) => void fn(c.system.recorder))

function Meter() {
  // nothing reaches the recorder yet (the signal path comes with step 2)
  return (
    <div className="rec-meter">
      <div className="rec-meterhead">L R</div>
      <div className="rec-scale">{['-OVER-', '6', '12', '18', '30', '60'].join('\n')}</div>
      <div className="rec-bars">
        <span />
        <span />
      </div>
    </div>
  )
}

function GainKnob({ k }: { k: 'inGain' | 'outGain' }) {
  const v = useStore((s) => s.console.system.recorder[k])
  const f = knobFocus('rec', `rec@${k}`, undefined, (d, fine) => editRec((r) => void (r[k] = turnRecGain(r[k], d, fine))))
  return <ScreenKnob color="white" size={36} angle={-135 + ((v - REC_GAIN_MIN) / (REC_GAIN_MAX - REC_GAIN_MIN)) * 270} value={v.toFixed(1)} caption="GAIN" selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
}

function UsbPage() {
  useKnobFocusSubscription()
  const r = useStore((s) => s.console.system.recorder)
  const patch = useStore((s) => s.console.patch)
  const { openPopup } = useStore.getState()
  const pbText = (side: 'L' | 'R') => {
    const chs = channelsOnPort(patch, `PBOUT${side}`)
    return chs.length ? channelLabel(chs[0]) + (chs.length > 1 ? ' …' : '') : '----'
  }
  const sel = (which: 'in' | 'out', side: 'L' | 'R') => openPopup({ kind: 'REC_SELECT', which, side, category: -1 })
  // transport: there is no USB flash drive (decision 22). TODO(verify): the console's message
  const noop = () => {}
  return (
    <div className="rec-usb">
      <div className="rec-pathrow">
        <button type="button" className="rec-up">
          ↑
        </button>
        <div className="rec-path">
          PATH
          <div className="rec-pathval" />
        </div>
        <div className="rec-vol">
          <div>
            VOLUME NAME <span className="rec-volval" />
          </div>
          <div>
            FREE SIZE <span className="rec-volval" />
          </div>
        </div>
      </div>
      <div className="rec-list">
        <div className="rec-listhead">
          <span>NO.</span>
          <span className="rec-title">{r.titleMode}</span>
          <span>ARTIST</span>
          <span>TIME</span>
        </div>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rec-listrow" />
        ))}
      </div>
      <div className="rec-tools">
        <ScreenKnob color="white" size={28} angle={-135} />
        <button type="button" className="sb rec-tool">
          {'MOVE\n↑'}
        </button>
        <button type="button" className="sb rec-tool">
          {'MOVE\n↓'}
        </button>
        <div className="mg-pair">
          {(['SONG TITLE', 'FILE NAME'] as const).map((m) => (
            <button key={m} type="button" className={`mg-btn rec-mode ${r.titleMode === m ? 'on' : ''}`} onClick={() => editRec((x) => void (x.titleMode = m))}>
              {m.replace(' ', '\n')}
            </button>
          ))}
        </div>
        <button type="button" className="sb rec-tool" disabled>
          {'SAVE\nLIST'}
        </button>
        <button type="button" className="sb rec-tool" disabled>
          RELOAD
        </button>
      </div>
      <div className="rec-transport">
        <div className="rec-song">
          <div className="rec-songname" />
          <div className="rec-times">
            <span>00:00:00</span>
            <span className="rec-progress" />
            <span>00:00:00</span>
          </div>
        </div>
        <div className="rec-playmode">
          PLAY MODE
          <div className="mg-pair">
            <button type="button" className={`mg-btn ${r.single ? 'on' : ''}`} onClick={() => editRec((x) => void (x.single = !x.single))}>
              SINGLE
            </button>
            <button type="button" className={`mg-btn ${r.repeat ? 'on' : ''}`} onClick={() => editRec((x) => void (x.repeat = !x.repeat))}>
              ⟲
            </button>
          </div>
        </div>
      </div>
      <div className="rec-buttons">
        {['⏮', '■', '▶❚❚', '⏭', '●'].map((b) => (
          <button key={b} type="button" className="sb rec-tbtn" onClick={noop}>
            {b}
          </button>
        ))}
        <div className="rec-rate">
          REC RATE
          <button type="button" className="sb rec-ratebtn" onClick={() => editRec((x) => void (x.recRate = x.recRate === 96 ? 128 : x.recRate === 128 ? 192 : 96))}>
            {r.recRate}kbps
          </button>
        </div>
        <button type="button" className="sb rec-tbtn" onClick={() => editRec((x) => void (x.showIo = !x.showIo))}>
          ⇩
        </button>
      </div>
      {r.showIo && (
        <div className="rec-io">
          <div className="rec-iobox">
            <div className="rec-iotitle">RECORDER INPUT</div>
            <div className="rec-iobody">
              <div className="rec-patches">
                {(['L', 'R'] as const).map((s) => (
                  <div key={s} className="rec-patchrow">
                    {s}
                    <button type="button" className="rec-patch" onClick={() => sel('in', s)}>
                      {recSourceText(patch.output[`RECIN${s}`])}
                      <span className="sb-popup" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="rec-gain">
                <GainKnob k="inGain" />
                <button type="button" className={`mg-btn ${r.inCue ? 'on' : ''}`} onClick={() => editRec((x) => toggleRecCue(x, 'in'))}>
                  CUE
                </button>
              </div>
              <Meter />
            </div>
          </div>
          <div className="rec-iobox">
            <div className="rec-iotitle right">PLAYBACK OUT</div>
            <div className="rec-iobody">
              <Meter />
              <div className="rec-gain">
                <GainKnob k="outGain" />
                <button type="button" className={`mg-btn ${r.outCue ? 'on' : ''}`} onClick={() => editRec((x) => toggleRecCue(x, 'out'))}>
                  CUE
                </button>
              </div>
              <div className="rec-patches">
                {(['L', 'R'] as const).map((s) => (
                  <div key={s} className="rec-patchrow">
                    <button type="button" className="rec-patch" onClick={() => sel('out', s)}>
                      {pbText(s)}
                      <span className="sb-popup" />
                    </button>
                    {s}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function NuendoPage() {
  const n = useStore((s) => s.console.system.recorder.nuendo)
  const { openPopup } = useStore.getState()
  const lit = (on: boolean, label: string, onPress?: () => void) => (
    <button type="button" className={`sb rec-tbtn ${on ? 'lit' : ''}`} onClick={onPress}>
      {label}
    </button>
  )
  return (
    <div className="rec-nuendo">
      <div className="nl-meters">
        <div className="mg-modetitle">NUENDO</div>
        <div className="nl-grid">
          {Array.from({ length: 64 }, (_, i) => (
            <span key={i} className="nl-meter">
              <i>{i + 1}</i>
            </span>
          ))}
        </div>
      </div>
      <div className="nl-mid">
        <div className="rec-list nl-list">
          <div className="rec-listhead">
            <span>ID</span>
            <span>POSITION</span>
            <span className="rec-title">DESCRIPTION</span>
          </div>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="rec-listrow" />
          ))}
        </div>
        <div className="nl-side">
          <button type="button" className="sb rec-tool">
            {'PEAK\nCLEAR'}
          </button>
          <button type="button" className="sb rec-tool" onClick={() => openPopup({ kind: 'NUENDO_SETUP' })}>
            {'NUENDO\nLive\nSETUP'}
          </button>
          <button type="button" className="sb rec-tool" onClick={() => openPopup({ kind: 'DANTE_INPUT_PATCH' })}>
            {'DANTE\nINPUT\nPATCH'}
          </button>
        </div>
      </div>
      <div className="nl-info">
        <div className="nl-label">
          DEVICE LABEL
          <br />
          {n.mode === 'SPECIFIED IP ADDRESS' ? n.ip.join('.') : ''}
        </div>
        <button type="button" className="sb rec-tool">
          {'ADD\nMARKER'}
        </button>
        {lit(n.recallLink, 'RECALL\nLINK', () => editRec((x) => void (x.nuendo.recallLink = !x.nuendo.recallLink)))}
      </div>
      <div className="nl-time">
        PROJECT TIME <b>0:00:00.000</b> RECORD TIME MAX
      </div>
      <div className="rec-buttons">
        {['⏮', '◀▮', '▮▶', '⏭'].map((b) => (
          <button key={b} type="button" className="sb rec-tbtn">
            {b}
          </button>
        ))}
        {lit(n.cycle, '⟲', () => editRec((x) => void (x.nuendo.cycle = !x.nuendo.cycle)))}
        {['■', '▶', '●'].map((b) => (
          <button key={b} type="button" className="sb rec-tbtn">
            {b}
          </button>
        ))}
        <button type="button" className="sb rec-tbtn">
          {'EASY\nREC'}
        </button>
        {lit(n.recLock, '🔒\nREC', () => editRec((x) => void (x.nuendo.recLock = !x.nuendo.recLock)))}
      </div>
    </div>
  )
}

export function RecorderScreen() {
  const [tab, setTab] = useState<'USB' | 'NUENDO'>('USB')
  return (
    <div className="recorder">
      <div className="rec-head" data-pages="screen">
        <span className="rec-name">RECORDER</span>
        {tab === 'USB' && (
          <>
            <button type="button" className="win-tool gray" disabled>
              DELETE
            </button>
            <button type="button" className="win-tool gray" disabled>
              MAKE DIR
            </button>
          </>
        )}
        <button type="button" className={`rec-tab ${tab === 'USB' ? 'on' : ''}`} onClick={() => setTab('USB')}>
          USB
        </button>
        <button type="button" className={`rec-tab ${tab === 'NUENDO' ? 'on' : ''}`} onClick={() => setTab('NUENDO')}>
          NUENDO Live
        </button>
      </div>
      {tab === 'USB' ? <UsbPage /> : <NuendoPage />}
    </div>
  )
}

type RS = Extract<Popup, { kind: 'REC_SELECT' }>

/** CH SELECT window of the recorder (RM p174). Patching goes through editPatch (patch confirmation). */
export function RecSelectWindow({ p }: { p: RS }) {
  const patch = useStore((s) => s.console.patch)
  const { editPatch, closePopup, editPopup } = useStore.getState()
  const input = p.which === 'in'
  const port = input ? `RECIN${p.side}` : `PBOUT${p.side}`
  const cats = input ? REC_IN_CATEGORIES : PB_OUT_CATEGORIES
  const cur = input ? patch.output[port] : null
  const outChs = input ? [] : channelsOnPort(patch, port)
  const first = input ? cur : outChs[0]
  const cat = p.category >= 0 ? p.category : Math.max(0, cats.findIndex((c) => first && c.ports.includes(first)))
  return (
    <PortSelectFrame
      title="CH SELECT"
      current={input ? recSourceText(cur) : outChs.length ? channelLabel(outChs[0]) : '----'}
      currentOn={input ? !!cur : outChs.length > 0}
      name={input ? `REC IN ${p.side}` : `PB OUT ${p.side}`}
      onStep={() => editPopup((x) => x.kind === 'REC_SELECT' && void (x.side = x.side === 'L' ? 'R' : 'L'))}
      categories={cats.map((c) => c.label)}
      category={cat}
      onCategory={(k) => editPopup((x) => x.kind === 'REC_SELECT' && void (x.category = k))}
      onClose={closePopup}
    >
      {cats[cat].ports.map((src) => {
        if (input) {
          const [a, b] = src.includes('+') ? ['ST', src === 'STL+C' ? 'L+C' : 'R+C'] : sourceButtonText(src)
          return <PortButton key={src} top={a} bottom={b} on={cur === src} onPress={() => editPatch((x) => pressPortSource(x, port, src))} />
        }
        // several channels may take the recorder output (RM p173 NOTE)
        const label = channelLabel(src).split(' ')
        return <PortButton key={src} top={label[0]} bottom={label.slice(1).join(' ')} on={patch.input[src] === port} onPress={() => editPatch((x) => pressInputPort(x, src, port))} />
      })}
    </PortSelectFrame>
  )
}

/** NUENDO LIVE SETUP window (RM p184): NO ASSIGN, DVS (none on the site's network), SPECIFIED IP ADDRESS. */
export function NuendoSetupWindow() {
  useKnobFocusSubscription()
  const n = useStore((s) => s.console.system.recorder.nuendo)
  const [mode, setMode] = useState(n.mode)
  const [ip, setIp] = useState(n.ip)
  const { closePopup } = useStore.getState()
  return (
    <div className="window lg-win ds-sel">
      <div className="win-title">
        <span>NUENDO LIVE SETUP</span>
      </div>
      <div className="ds-modes">
        {(['NO ASSIGN', 'DVS', 'SPECIFIED IP ADDRESS'] as const).map((m) => (
          <button key={m} type="button" className={`mg-btn ds-btn ${mode === m ? 'on' : ''}`} onClick={() => setMode(m)}>
            {m.replace(' ', '\n')}
          </button>
        ))}
      </div>
      <div className="ds-selbody">
        {mode === 'DVS' && (
          <div className="ds-list">
            <div className="ds-listhead">DEVICE LIST</div>
          </div>
        )}
        {mode === 'SPECIFIED IP ADDRESS' && (
          <div className="dt-knobs">
            {ip.map((v, i) => {
              const f = knobFocus('nlip', `nlip@${i}`, undefined, (d) => setIp((cur) => cur.map((x, j) => (j === i ? Math.max(0, Math.min(255, x + d)) : x))))
              return <ScreenKnob key={i} color="white" size={36} angle={-135 + (v / 255) * 270} value={String(v)} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
            })}
            <div className="ck-label">IP ADDRESS</div>
          </div>
        )}
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button
          type="button"
          className="sb scs-btn"
          onClick={() => {
            editRec((r) => void ((r.nuendo.mode = mode), (r.nuendo.ip = ip)))
            closePopup()
          }}
        >
          OK
        </button>
      </div>
    </div>
  )
}
