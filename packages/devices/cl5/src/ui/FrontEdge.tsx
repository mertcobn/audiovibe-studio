// The console's front edge under the armrest (OM p16, Front Panel): PHONES LEVEL knob, PHONES Out
// jack, TALKBACK jack and TALKBACK LEVEL knob, left to right. Both knobs are analog pots with end
// stops. The computer's microphone is the mic plugged into the TALKBACK jack (Mert's decision; the
// browser asks for it the first time talkback is turned on).

import { Encoder } from './panel/controls'
import { useFrontPanel } from './frontPanelStore'
import { PHONES_LEVEL_MAX, TALKBACK_LEVEL_MAX } from '../model/frontPanel'

/** Knob position per detent; Shift turns finer (decision 4). */
const STEP = 0.2
const FINE = 0.05

type Key = 'phonesLevel' | 'talkbackLevel'

/** Reads the store on every detent: several wheel detents can arrive between two renders. */
function turner(key: Key, max: number, set: (v: number) => void) {
  return (d: number, fine: boolean) => set(Math.round(Math.min(max, Math.max(0, useFrontPanel.getState().panel[key] + d * (fine ? FINE : STEP))) * 100) / 100)
}

/** A 1/4" phone jack seen from the front. */
function PhoneJack() {
  return (
    <svg className="fe-jack" viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="17" className="fe-nut" />
      <circle cx="20" cy="20" r="11" className="fe-ring" />
      <circle cx="20" cy="20" r="5.5" className="fe-hole" />
    </svg>
  )
}

/** A female XLR jack seen from the front: three holes and the latch. */
function XlrJack() {
  return (
    <svg className="fe-xlr" viewBox="0 0 56 56" aria-hidden>
      <rect x="1" y="1" width="54" height="54" rx="6" className="fe-nut" />
      <circle cx="28" cy="28" r="21" className="fe-ring" />
      <circle cx="28" cy="28" r="17" className="fe-hole" />
      <circle cx="21" cy="24" r="2.6" className="fe-pin" />
      <circle cx="35" cy="24" r="2.6" className="fe-pin" />
      <circle cx="28" cy="36" r="2.6" className="fe-pin" />
      <rect x="25" y="5" width="6" height="4" rx="1" className="fe-latch" />
    </svg>
  )
}

export function FrontEdge() {
  const phones = useFrontPanel((s) => s.panel.phonesLevel)
  const talkback = useFrontPanel((s) => s.panel.talkbackLevel)
  const { setPhonesLevel, setTalkbackLevel } = useFrontPanel.getState()
  return (
    <div className="front-edge">
      <div className="fe-plate" aria-label="Front Panel">
        <div className="fe-group">
          <div className="fe-item">
            <span>LEVEL</span>
            <Encoder size={30} pot={phones / PHONES_LEVEL_MAX} onTurn={turner('phonesLevel', PHONES_LEVEL_MAX, setPhonesLevel)} className="fe-knob" />
          </div>
          <div className="fe-item">
            <PhoneJack />
          </div>
          <div className="fe-name">PHONES</div>
        </div>
        <div className="fe-group">
          <div className="fe-item">
            <XlrJack />
          </div>
          <div className="fe-item">
            <span>LEVEL</span>
            <Encoder size={30} pot={talkback / TALKBACK_LEVEL_MAX} onTurn={turner('talkbackLevel', TALKBACK_LEVEL_MAX, setTalkbackLevel)} className="fe-knob" />
          </div>
          <div className="fe-name">TALKBACK</div>
        </div>
      </div>
    </div>
  )
}
