// AUTOMIXER window (RM p135-137; layout of the RM p135 screenshot): channel display (1-8 / 9-16),
// master field (OVERRIDE / PRESET / MUTE per group, meters, reset) and the channel control field.
// The weight sliders follow TOUCH AND TURN and the multifunction knobs (RM p136 3). The Dugan
// logo is a trademark and is left out (plan §12 item 3). No automix processing (plan §4.2).

import { useStore } from '../../store'
import {
  automixChannelName,
  automixCount,
  createAutomix,
  effectiveMode,
  pressPreset,
  setMode,
  stepGroup,
  stepMeter,
  stepPreset,
  toggleMute,
  toggleOverride,
  turnWeight,
  AUTOMIX_GROUPS,
  AUTOMIX_MODES,
  WEIGHT_MAX,
  WEIGHT_MIN,
  type AutomixMeter,
  type AutomixState,
} from '../../../model/automix'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { useRackMeterDb } from '../../meters'
import { ConfirmDialog } from './Window'

const editAm = (fn: (s: AutomixState) => void) => useStore.getState().editConsole((x) => void fn(x.racks.automix))
const WEIGHT_ROW = 'am:w'

/** Rack side of Automixer channel k (automix.ts automixPort). */
const amSide = (k: number) => [Math.floor(k / 2) + 1, (k % 2) as 0 | 1] as const

/**
 * meters (RM p136 2): gain, the automix gain, 0 to -15 dB on the scale (green); input and output,
 * the channel's level, 0 to -60 dBFS (yellow, blue).
 */
function AmBar({ k, meter }: { k: number; meter: AutomixMeter }) {
  const [n, side] = amSide(k)
  const db = useRackMeterDb('geq', n, side, meter === 'gain' ? 'gr' : meter === 'input' ? 'in' : 'out')
  const fill = meter === 'gain' ? Math.max(0, 1 + db / 15) : db === -Infinity ? 0 : Math.max(0, Math.min(1, 1 + db / 60))
  return (
    <div className={`am-bar am-bar-${meter}`}>
      <div className="am-fill" style={{ height: `${fill * 100}%` }} />
    </div>
  )
}

/** Level indicator (RM p136 1): green at a good level for Automix, flashing when too low, red when too high. TODO(verify) the limits */
function AmLevel({ k }: { k: number }) {
  const [n, side] = amSide(k)
  const db = useRackMeterDb('geq', n, side, 'in')
  const state = db > -6 ? 'hot' : db > -40 ? 'ok' : db > -70 ? 'low' : ''
  return <span className={`am-level ${state}`} />
}

function ChannelStrip({ k, col }: { k: number; col: number }) {
  const c = useStore((s) => s.console)
  const s = c.racks.automix
  const ch = s.ch[k]
  const mode = effectiveMode(s, k)
  const f = knobFocus(WEIGHT_ROW, `${WEIGHT_ROW}@${col}`, undefined, (d, fine) => editAm((x) => turnWeight(x, k, d, fine)))
  const pos = (ch.weight - WEIGHT_MIN) / (WEIGHT_MAX - WEIGHT_MIN)
  return (
    <div className={`am-ch am-g-${ch.group}`}>
      <div className="am-ch-top">
        <div className="am-meter-col">
          <span className="am-cap">level</span>
          <AmLevel k={k} />
          <span className="am-cap">auto mix gain</span>
          <div className="am-meter">
            <div className="am-scale">
              {['0', '-3', '-6', '-9', '-12', '-15'].map((v) => (
                <span key={v}>{v}</span>
              ))}
            </div>
            <AmBar k={k} meter={s.meter} />
          </div>
        </div>
        <div className={`am-weight ${f.selected ? 'sel' : f.assigned ? 'asg' : ''}`} onClick={f.onPress}>
          <span className="am-cap">weight</span>
          <div className="am-slider">
            <div className="am-thumb" style={{ bottom: `${pos * 100}%` }} />
          </div>
          <span className="am-weight-val">{ch.weight.toFixed(1)}</span>
        </div>
      </div>
      <div className="am-ch-mid">
        <div className="am-col">
          <span className="am-cap">group</span>
          <button type="button" className="am-small am-group" onClick={() => editAm((x) => stepGroup(x, k))}>
            {ch.group}
          </button>
        </div>
        <div className="am-col">
          <span className="am-cap">override</span>
          <button type="button" className={`am-small ${ch.override ? 'on' : ''}`} onClick={() => editAm((x) => void (x.ch[k].override = !x.ch[k].override))}>
            {ch.override ? 'on' : '-'}
          </button>
        </div>
      </div>
      <div className="am-ch-num">
        <b>{k + 1}</b>
        <button type="button" className={`am-preset ${ch.presetSet ? 'on' : ''}`} onClick={() => editAm((x) => stepPreset(x, k))}>
          preset
        </button>
      </div>
      <div className="am-ch-name">{automixChannelName(c, k)}</div>
      <div className="am-modes">
        <div className="am-mode-btns">
          {AUTOMIX_MODES.map((m) => (
            <button key={m} type="button" className={`am-mode am-mode-${m} ${mode === m ? 'on' : ''}`} onClick={() => editAm((x) => setMode(x, k, m))}>
              {m}
              <span className="am-mode-lamp" />
            </button>
          ))}
        </div>
        <div className="am-preset-dots">
          {AUTOMIX_MODES.map((m) => (
            <span key={m} className={ch.preset === m ? 'on' : ''} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function AutomixerWindow() {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  useKnobFocusSubscription()
  if (p?.kind !== 'AUTOMIXER_EDIT') return null
  const count = automixCount(c)
  if (!count) return null
  const { editPopup, closePopup } = useStore.getState()
  const s = c.racks.automix
  const bank = count === 8 ? 0 : p.bank
  const setBank = (b: 0 | 1) =>
    editPopup((x) => x.kind === 'AUTOMIXER_EDIT' && void (x.bank = b))
  return (
    <div className="window window-yellow am-win">
      <div className="win-title">
        <span>{count}CH AUTOMIXER</span>
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="am-body">
        <div className="am-top">
          <div className="am-display">
            {(count === 16 ? [0, 1] : [0]).map((b) => (
              <div key={b} className={`am-disp ${bank === b ? 'on' : ''}`} onClick={() => setBank(b as 0 | 1)}>
                {Array.from({ length: 8 }, (_, i) => {
                  const k = b * 8 + i
                  const m = effectiveMode(s, k)
                  return (
                    <div key={i} className="am-disp-ch">
                      <span className="am-disp-bar" />
                      <span className={`am-disp-dot am-dot-${m}`} />
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="am-master">
            {AUTOMIX_GROUPS.map((g, gi) => (
              <div key={g} className="am-master-col">
                <b>{g}</b>
                <button type="button" className={`am-mbtn ${s.override[gi] ? 'on' : ''}`} onClick={() => editAm((x) => toggleOverride(x, g))}>
                  OVER-
                  <br />
                  RIDE
                  <span className="am-mlamp am-mlamp-ovr" />
                </button>
                <button type="button" className="am-mbtn" onClick={() => editAm((x) => pressPreset(x, g))}>
                  PRESET
                  <span className="am-mlamp am-mlamp-pre" />
                </button>
                <button type="button" className={`am-mbtn ${s.mute[gi] ? 'on mute' : ''}`} onClick={() => editAm((x) => toggleMute(x, g))}>
                  MUTE
                  <span className="am-mlamp am-mlamp-mute" />
                </button>
              </div>
            ))}
            <div className="am-master-col am-master-side">
              <span className="am-cap">meters</span>
              <button type="button" className={`am-meters am-meters-${s.meter}`} onClick={() => editAm(stepMeter)}>
                {s.meter}
              </button>
            </div>
            <div className="am-master-col am-master-side">
              <span className="am-cap">reset</span>
              <button type="button" className="am-reset" onClick={() => editPopup((x) => x.kind === 'AUTOMIXER_EDIT' && void (x.confirm = true))} />
            </div>
          </div>
          <div className="am-logo" />
        </div>
        <div className="am-channels">
          {Array.from({ length: 8 }, (_, i) => (
            <ChannelStrip key={bank * 8 + i} k={bank * 8 + i} col={i} />
          ))}
        </div>
      </div>
      {p.confirm && (
        // TODO(verify): whether reset asks for confirmation, and its text
        <ConfirmDialog
          message="Initialize Automixer settings?"
          onOk={() => {
            editAm((x) => Object.assign(x, createAutomix()))
            editPopup((x) => x.kind === 'AUTOMIXER_EDIT' && void (x.confirm = false))
          }}
          onCancel={() => editPopup((x) => x.kind === 'AUTOMIXER_EDIT' && void (x.confirm = false))}
        />
      )}
    </div>
  )
}
