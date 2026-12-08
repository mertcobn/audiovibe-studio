// Parts of the MONITOR screen and windows: assign buttons, meters, assign indicators, knobs.

import { useStore } from '../store'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'
import { ScreenKnob } from './widgets'
import { assignText, feedsRack } from './monitorUi'
import { MeterBar } from './popups/ProcParts'
import { MATRIX_IDS, MIX_IDS } from '../../model/ids'
import { useMonitorSectionDb } from '../meters'

/** ASSIGN button: label above, name below; rack icon on buses feeding a rack (RM p105 screenshot). */
export function AssignButton({ id, on, onPress, disabled }: { id: string; on: boolean; onPress: () => void; disabled?: boolean }) {
  const c = useStore((s) => s.console)
  const [a, b] = assignText(c, id)
  return (
    <button type="button" className={`mon-assign ${on ? 'on' : ''}`} disabled={disabled} onClick={onPress}>
      <small>{a}</small>
      <span>{b}</span>
      {feedsRack(c, id) && <i className="mm-rack" />}
    </button>
  )
}

/** One meter of the MONITOR screen and windows; `id` as meters.ts useMonitorSectionDb, none: empty. */
function MonMeter({ label, id }: { label: string; id?: string }) {
  const db = useMonitorSectionDb(id ?? '')
  return (
    <div className="mon-meter">
      <span>{label}</span>
      <div className="mon-meter-body">
        <MeterBar db={db} />
        <div className="mon-scale">
          {['-OVER-', '- 6 -', '- 12 -', '- 18 -', '- 30 -', '- 60 -'].map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * Monitor / cue / oscillator / talkback meters, OVER to -60 (RM p104-117 screenshots). `ids` names
 * what each one shows ("MONIL", "CUEL", "OSC L", "TB IN"…); without it the meter stays empty.
 */
export function MonMeters({ labels, ids }: { labels: string[]; ids?: string[] }) {
  return (
    <div className="mon-meters">
      {labels.map((l, k) => (
        <MonMeter key={l} label={l} id={ids?.[k]} />
      ))}
    </div>
  )
}

/** Knob turned by the multifunction knobs or TOUCH AND TURN once pressed (RM p104-117). */
export function MonKnob(props: { id: string; angle: number; value: string; caption?: string; size?: number; color?: 'white' | 'pink'; turn: (d: number, fine: boolean) => void }) {
  useKnobFocusSubscription()
  return <ScreenKnob color={props.color ?? 'white'} size={props.size ?? 34} angle={props.angle} value={props.value} caption={props.caption} {...knobFocus('mon', props.id, undefined, props.turn)} />
}

/** ASSIGN indicator field of the MONITOR screen: dots per bus (RM p104 screenshot). */
export function AssignDots({ assign }: { assign: string[] }) {
  const dots = (ids: string[]) => ids.map((id) => <i key={id} className={`mon-dot ${assign.includes(id) ? 'lit' : ''}`} />)
  return (
    <div className="mon-dots">
      <div className="mon-dots-title">ASSIGN</div>
      <div className="mon-dots-row">
        <b>MIX</b>
        <div>
          {[0, 8, 16].map((s) => (
            <div key={s} className="mon-dots-line">
              <span>{`${s + 1}-${s + 8}`}</span>
              {dots(MIX_IDS.slice(s, s + 8))}
            </div>
          ))}
        </div>
      </div>
      <div className="mon-dots-row">
        <b>MATRIX</b>
        <div className="mon-dots-line">
          <span>1-8</span>
          {dots(MATRIX_IDS)}
        </div>
      </div>
      <div className="mon-dots-row">
        <b>ST/MONO</b>
        <div className="mon-dots-line">
          <span>L/R</span>
          {dots(['STL', 'STR'])}
          <span>M</span>
          {dots(['MONO'])}
        </div>
      </div>
    </div>
  )
}
