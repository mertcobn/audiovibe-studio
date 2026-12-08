// ST IN LR-MONO SELECT controls (RM p42-43): the field on SELECTED CHANNEL VIEW and the
// toggle button on OVERVIEW. Button pictures follow the RM p43 screenshots.

import type { CSSProperties } from 'react'
import { nextLrMono, setLrMono, type LrMono } from '../../model/lrMono'
import { useStore } from '../store'
import { Field, ScreenButton } from './widgets'

/** Line picture under the button label: L on the top line, R on the bottom line. */
function LrMonoIcon({ mode }: { mode: LrMono }) {
  const s = { stroke: 'currentColor', strokeWidth: 1.6, fill: 'none' }
  return (
    <svg className="lrm-icon" viewBox="0 0 32 12" width={32} height={12}>
      {mode === 'LR' && <path {...s} d="M2 3H30M2 10H30" />}
      {mode === 'LL' && <path {...s} d="M2 3H30M17 3V10H30" />}
      {mode === 'RR' && <path {...s} d="M2 10H30M17 10V3H30" />}
      {mode === 'MONO' && (
        <>
          <path {...s} d="M2 3H6V10H2M6 6.5H11.5M20.5 6.5H26M30 3H26V10H30" />
          <circle cx={16} cy={6.5} r={4.5} fill="currentColor" />
          <path stroke="#3a3c40" strokeWidth={1.2} d="M16 2V11M11.5 6.5H20.5" />
        </>
      )}
    </svg>
  )
}

function LrMonoFace({ mode }: { mode: LrMono }) {
  return (
    <>
      <span className="lrm-label">{mode}</span>
      <LrMonoIcon mode={mode} />
    </>
  )
}

const edit = (id: string, m: LrMono) => useStore.getState().editConsole((x) => setLrMono(x, id, m))

/** LR-MONO SELECT field (RM p43 ①): four buttons, the selected one lights. */
export function LrMonoField({ id, style }: { id: string; style: CSSProperties }) {
  const mode = useStore((s) => s.console.channels[id].lrMono)
  // Layout of the RM p43 screenshot: LR, MONO on top; LL, RR below
  const order: LrMono[] = ['LR', 'MONO', 'LL', 'RR']
  return (
    <Field title={<>LR-MONO<br />SELECT</>} style={style} className="lrm-field">
      <div className="lrm-grid">
        {order.map((m) => (
          <div key={m} className="lrm-cell">
            <ScreenButton variant="on" on={mode === m} className="lrm-btn" onPress={() => edit(id, m)}>
              <LrMonoFace mode={m} />
            </ScreenButton>
          </div>
        ))}
      </div>
    </Field>
  )
}

/** OVERVIEW LR-MONO SELECT button (RM p43 ②): each press steps through LR → LL → RR → MONO. */
export function LrMonoToggle({ id }: { id: string }) {
  const mode = useStore((s) => s.console.channels[id].lrMono)
  return (
    <ScreenButton variant="plain" className="lrm-btn ov-lrm" onPress={() => edit(id, nextLrMono(mode))}>
      <LrMonoFace mode={mode} />
    </ScreenButton>
  )
}

