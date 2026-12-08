// MIX MINUS window (RM p84-85). The [SEL] keys pick the input channels taken out of the mix
// (store.ts sel); a DESTINATION button picks the bus; OK sets the sends (model/mixMinus.ts).
// Opening it by holding [SEL] and pressing a bus key in the SELECTED CHANNEL section needs two
// hands; with one mouse pointer it is opened from the CH JOB menu, which the manual also provides.

import { MATRIX_COUNT, MIX_COUNT, MONO_INPUT_IDS, ST_IN_COUNT } from '../../../model/ids'
import { applyMixMinus, canMixMinus } from '../../../model/mixMinus'
import { sendDestId } from '../../../model/buses'
import { portsOfSource } from '../../../model/patch'
import type { ConsoleState } from '../../../model/console'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'

type MM = Extract<Popup, { kind: 'MIX_MINUS' }>

const BLOCKS = [
  { label: 'CH 1-16', units: MONO_INPUT_IDS.slice(0, 16), area: 'a' },
  { label: 'CH17-32', units: MONO_INPUT_IDS.slice(16, 32), area: 'b' },
  { label: 'CH33-48', units: MONO_INPUT_IDS.slice(32, 48), area: 'c' },
  { label: 'CH49-64', units: MONO_INPUT_IDS.slice(48, 64), area: 'd' },
  { label: 'CH65-72', units: MONO_INPUT_IDS.slice(64), area: 'e' },
  { label: 'ST IN', units: Array.from({ length: ST_IN_COUNT }, (_, i) => `STIN${i + 1}`), area: 'f' },
]

function set(fn: (p: MM) => void) {
  useStore.getState().editPopup((p) => p.kind === 'MIX_MINUS' && fn(p))
}

/** A bus that feeds an effect or Premium rack input shows a rack icon (RM p85 screenshot). */
const feedsRack = (c: ConsoleState, id: string) => portsOfSource(c.patch, id).some((p) => /^(FXIN|PRIN)/.test(p))

function BusButton({ c, dest, p }: { c: ConsoleState; dest: number; p: MM }) {
  const id = sendDestId(dest)
  const ok = canMixMinus(c, dest)
  return (
    <button type="button" className={`mm-bus ${p.dest === dest ? 'on' : ''}`} disabled={!ok} onClick={() => set((x) => void (x.dest = dest))}>
      <small>{id}</small>
      <span>{c.channels[id].name}</span>
      {feedsRack(c, id) && <i className="mm-rack" />}
    </button>
  )
}

export function MixMinusWindow() {
  const p = useStore((s) => s.surface.popup) as MM
  const c = useStore((s) => s.console)
  const close = () => useStore.getState().closePopup()
  const ok = () => {
    if (p.dest === null) return
    const dest = p.dest
    useStore.getState().editConsole((x) => applyMixMinus(x, p.removed, dest))
    close() // TODO(verify): the manual does not say whether the window closes after OK
  }
  const row = (from: number, n: number) => Array.from({ length: n }, (_, i) => <BusButton key={from + i} c={c} dest={from + i} p={p} />)
  return (
    <div className="ga mm">
      <div className="ga-title">
        <span>MIX MINUS</span>
        <button type="button" className="ga-x" onClick={close}>
          ✕
        </button>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Press &apos;SEL&apos; to select source CHs and touch any bus button to select destination.
        <br />
        Then touch OK to execute MIX MINUS.
      </div>
      <div className="mm-body">
        <div className="mm-map">
          <div className="cs-map cs-map-input">
            {BLOCKS.map((b) => (
              <div key={b.label} className={`cs-block cs-${b.area}`}>
                <div className="cs-block-label">{b.label}</div>
                <div className="cs-faders">
                  {b.units.map((u) => (
                    <span key={u} className={`cs-fader ${p.removed.includes(u) ? 'mm-lit' : ''}`} />
                  ))}
                </div>
              </div>
            ))}
            <div className="cs-block cs-x" />
          </div>
        </div>
        <div className="mm-dest">
          <div className="mm-dest-title">DESTINATION</div>
          <div className="mm-line">MIX</div>
          <div className="mm-grid">{row(0, MIX_COUNT)}</div>
          <div className="mm-line">MATRIX</div>
          <div className="mm-grid">{row(MIX_COUNT, MATRIX_COUNT)}</div>
        </div>
      </div>
      <div className="mm-btns">
        <button type="button" className="chs-close" onClick={close}>
          CANCEL
        </button>
        <button type="button" className="chs-close" disabled={p.dest === null} onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}
