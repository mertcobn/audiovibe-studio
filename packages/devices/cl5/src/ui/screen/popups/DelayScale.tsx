// DELAY SCALE button and window (RM p41), shared by the INPUT DELAY and OUTPUT PORT windows.
// The open state lives in the popup (`scale`).

import { produce } from 'immer'
import { DELAY_UNITS, FRAME_RATES, SAMPLE_RATE, SOUND_FT_PER_S, SOUND_M_PER_S, type DelayScale } from '../../../model/delay'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'

function setOpen(open: boolean) {
  useStore.getState().editPopup((p: Popup) => {
    if (p.kind === 'INPUT_DELAY' || p.kind === 'OUTPUT_PORT') p.scale = open
  })
}

function editScale(fn: (s: DelayScale) => void) {
  // A system setting, like +48V MASTER (SetupScreen.tsx): it does not mark the scene as edited
  useStore.setState((st) => ({ console: produce(st.console, (c) => fn(c.setup.delayScale)) }))
}

/** DELAY SCALE button in the title bar: shows the current unit (RM p41 screenshots). */
export function DelayScaleButton() {
  const s = useStore((st) => st.console.setup.delayScale)
  return (
    <button type="button" className="delay-scale" onClick={() => setOpen(true)}>
      <span>
        DELAY
        <br />
        SCALE
      </span>
      <b>{s.unit === 'frame' ? `frame ${s.frameRate}` : s.unit}</b>
      <span className="sb-popup" />
    </button>
  )
}

const CAPTIONS: Partial<Record<(typeof DELAY_UNITS)[number], string>> = {
  meter: `${SOUND_M_PER_S}\nm/s`,
  feet: `${SOUND_FT_PER_S}\nft/s`,
  sample: `Fs=\n${SAMPLE_RATE / 1000}kHz`,
}

export function DelayScaleWindow() {
  const s = useStore((st) => st.console.setup.delayScale)
  return (
    <div className="ga dsw">
      <div className="ga-title">
        <span>DELAY SCALE</span>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Select Delay Scale.
      </div>
      <div className="dsw-body">
        <div className="dsw-units">
          {DELAY_UNITS.map((u) => (
            <div key={u} className="dsw-unit">
              <button type="button" className={`dsw-btn ${s.unit === u ? 'on' : ''}`} onClick={() => editScale((x) => void (x.unit = u))}>
                {u}
              </button>
              <div className="dsw-cap">{CAPTIONS[u] ?? ''}</div>
            </div>
          ))}
        </div>
        {/* Frame rates: active only with the frame scale (RM p41) */}
        <div className="dsw-rates">
          {FRAME_RATES.map((r) => (
            <button
              key={r}
              type="button"
              className={`dsw-rate ${s.frameRate === r ? 'on' : ''}`}
              disabled={s.unit !== 'frame'}
              onClick={() => editScale((x) => void (x.frameRate = r))}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="chs-close ga-close" onClick={() => setOpen(false)}>
        CLOSE
      </button>
    </div>
  )
}
