// SURROUND SETUP window (RM p187 screenshots): STEREO / 5.1 SURROUND and the surround channel of
// MIX1-6, applied with APPLY and a confirmation.

import { useStore } from '../../store'
import { ConfirmDialog } from './Window'
import type { Popup } from '../../../model/surface'
import { applySurround, SURROUND_CHS } from '../../../model/buses'

type SP = Extract<Popup, { kind: 'SURROUND_SETUP' }>

export function SurroundSetupWindow({ p }: { p: SP }) {
  const { editPopup, closePopup, editConsole } = useStore.getState()
  const set = (fn: (x: SP) => void) => editPopup((x) => x.kind === 'SURROUND_SETUP' && void fn(x))
  return (
    <div className="window lg-win sr-win">
      <div className="win-title">
        <span>SURROUND SETUP</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="sr-mode">
        <button type="button" className={`mg-btn ds-btn ${!p.on ? 'on' : ''}`} onClick={() => set((x) => void (x.on = false))}>
          STEREO
        </button>
        <button type="button" className={`mg-btn ds-btn ${p.on ? 'on' : ''}`} onClick={() => set((x) => void (x.on = true))}>
          5.1 SURROUND
        </button>
      </div>
      <div className="sr-body">
        <div className="sr-label">SURROUND BUS</div>
        <div className="sr-grid">
          {p.assign.map((a, i) => (
            <div key={i} className="sr-row">
              <span className="sr-mix">MIX{i + 1}</span>
              {SURROUND_CHS.map((ch) => (
                // grayed out in Stereo mode (RM p187 E)
                <button key={ch} type="button" className={`mg-btn ds-btn ${a === ch ? 'on' : ''}`} disabled={!p.on} onClick={() => set((x) => void (x.assign[i] = ch))}>
                  {ch}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CLOSE
        </button>
        <button type="button" className="sb scs-btn" onClick={() => set((x) => void (x.confirm = true))}>
          APPLY
        </button>
      </div>
      {p.confirm && (
        // TODO(verify): the dialog text
        <ConfirmDialog
          message={p.on ? 'Change the bus setting to Surround mode?' : 'Change the bus setting to Stereo mode?'}
          onCancel={() => set((x) => void (x.confirm = false))}
          onOk={() => {
            editConsole((c) => applySurround(c, p.on, p.assign))
            set((x) => void (x.confirm = false))
          }}
        />
      )}
    </div>
  )
}
