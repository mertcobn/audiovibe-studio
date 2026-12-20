// Screens that the bay keys open (Reference Manual, top panel): SENDS ON FADER (MIX bus select buttons; the
// selected bus pressed again cues it; × leaves the mode) and ENCODER MODE (Screen Encoder or Channel Encoder
// with its parameter). Drawn over the bay's 12.1" screen, in its 516 × 324 coordinates.
import type { Draft } from 'immer'
import type { Dm7State } from '../../model/state'
import { cuedOut } from '../../model/cue'
import { closeSendsOnFader, ENCODER_FUNCTIONS, pickSendsBus, type Bay } from '../../model/panel'
import { Btn } from './parts'

type Edit = (fn: (d: Draft<Dm7State>) => void) => void
const W = 516
const H = 324

function Frame({ id, title, onClose, children }: { id: string; title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <g data-panel-screen={id}>
      <rect width={W} height={H} className="dm7-s-bg" />
      <rect width={W} height={28} className="dm7-s-black" />
      <text x={W / 2} y={19} className="dm7-s-title" style={{ fontSize: 14 }}>{title}</text>
      <Btn id={`${id}-close`} x={W - 30} y={3} w={26} h={22} text="×" cls="t14" onClick={onClose} />
      {children}
    </g>
  )
}

export function SendsOnFaderScreen({ s, bay, edit }: { s: Dm7State; bay: Bay; edit: Edit }) {
  return (
    <Frame id="sof" title="SENDS ON FADER" onClose={() => edit(closeSendsOnFader)}>
      <text x={W / 2} y={43} className="dm7-s-t10">{`MIX bus select · BAY ${bay ? 'C' : 'L'}`}</text>
      {Array.from({ length: 48 }, (_, m) => {
        const on = s.ui.sof === m
        const cue = cuedOut(s, `mix ${m + 1}`)
        const x = 10 + (m % 12) * 41.3
        const y = 50 + Math.floor(m / 12) * 62
        return (
          <g key={m}>
            <Btn id={`sof-mix-${m + 1}`} x={x} y={y} w={38} h={46} text={`MIX${m + 1}`} on={on} cls="t10" onClick={() => edit((d) => pickSendsBus(d, m))} />
            <text x={x + 19} y={y + 40} className="dm7-s-t6">{s.mixes[m].name}</text>
            {cue && <rect x={x + 2} y={y + 2} width={34} height={4} className="dm7-s-cue" />}
          </g>
        )
      })}
    </Frame>
  )
}

export function EncoderModeScreen({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const fn = s.ui.encoder
  const set = (v: string) => edit((d) => { d.ui.encoder = v })
  return (
    <Frame id="enc" title="ENCODER MODE" onClose={onClose}>
      <Btn id="enc-screen" x={30} y={60} w={200} h={40} text="Screen Encoder" cls="t14" on={fn === 'screen'} onClick={() => set('screen')} />
      <text x={130} y={118} className="dm7-s-t10">the touched parameter</text>
      <Btn id="enc-channel" x={286} y={60} w={200} h={40} text="Channel Encoder" cls="t14" on={fn !== 'screen'} onClick={() => set(fn === 'screen' ? 'gain' : fn)} />
      {ENCODER_FUNCTIONS.map(([v, label], k) => (
        <Btn key={v} id={`enc-${v}`} x={286 + k * 69} y={130} w={62} h={30} text={label} cls="t10" on={fn === v} onClick={() => set(v)} />
      ))}
    </Frame>
  )
}
