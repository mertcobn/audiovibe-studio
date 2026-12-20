// Screens that the bay keys open (Reference Manual, top panel): SENDS ON FADER (MIX bus select buttons; the
// selected bus pressed again cues it; × leaves the mode) and ENCODER MODE (Screen Encoder or Channel Encoder
// with its parameter). Drawn over the bay's 12.1" screen, in its 516 × 324 coordinates.
import type { Draft } from 'immer'
import type { Dm7State } from '../../model/state'
import { cuedOut, toggleCueOut } from '../../model/cue'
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

/** What an output or DCA strip's [SEL] selected (ui.selOut), as the SELECTED CHANNEL VIEW shows a bus. */
export function busOf(s: Dm7State, id: string): { title: string; name: string; fader: number; on: boolean; pan?: number; st?: [boolean, boolean]; path?: boolean } | null {
  const m = /^(mix|dca) (\d+)$/.exec(id)
  if (m) {
    const n = Number(m[2]) - 1
    if (m[1] === 'mix') {
      const b = s.mixes[n]
      return b ? { title: `MIX${n + 1}`, name: b.name, fader: b.fader, on: !b.mute, pan: b.pan, st: [b.toStereo, b.toStereoB] } : null
    }
    const b = s.dcas[n]
    return b ? { title: `DCA${n + 1}`, name: b.name, fader: b.fader, on: !b.mute } : null
  }
  if (id === 'st') return { title: 'STEREO A', name: 'ST A', fader: s.stereo.fader, on: !s.stereo.mute }
  if (id === 'mono') return { title: 'STEREO B', name: 'ST B', fader: s.mono.fader, on: !s.mono.mute, path: s.mono.monoSum }
  return null
}

const fmt = (db: number) => (db <= -138 ? '-∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`)

/** SELECTED CHANNEL VIEW of an output or DCA (its [SEL] on an OUT, DCA or main strip): name, fader, ON, CUE, pan and ST A / ST B (MIX), L/R PATH (STEREO B). */
export function BusView({ s, edit }: { s: Dm7State; edit: Edit }) {
  const id = s.ui.selOut
  const b = busOf(s, id)
  if (!b) return null
  const mix = /^mix (\d+)$/.exec(id)
  const n = mix ? Number(mix[1]) - 1 : -1
  const toggleOn = () => edit((d) => {
    const dca = /^dca (\d+)$/.exec(id)
    if (mix) d.mixes[n].mute = !d.mixes[n].mute
    else if (dca) d.dcas[Number(dca[1]) - 1].mute = !d.dcas[Number(dca[1]) - 1].mute
    else if (id === 'st') d.stereo.mute = !d.stereo.mute
    else d.mono.mute = !d.mono.mute
  })
  return (
    <g data-bus-view={id}>
      <rect y={26} width={W} height={254} className="dm7-s-bg" />
      <text x={12} y={48} className="dm7-s-t14 is-left is-bold" textAnchor="start">{b.title}</text>
      <text x={120} y={48} className="dm7-s-t14" textAnchor="start">{b.name}</text>
      <text x={12} y={80} className="dm7-s-t10" textAnchor="start">{`Fader ${fmt(b.fader)} dB`}</text>
      <Btn id="bus-on" x={12} y={92} w={60} h={26} text="ON" cls="t10" on={b.on} onClick={toggleOn} />
      <Btn id="bus-cue" x={80} y={92} w={60} h={26} text="CUE" cls="t10" on={cuedOut(s, id)} onClick={() => edit((d) => toggleCueOut(d, id))} />
      {b.st && (
        <>
          <text x={12} y={140} className="dm7-s-t10" textAnchor="start">{`Pan ${b.pan}`}</text>
          <Btn id="bus-sta" x={12} y={150} w={60} h={22} text="ST A" cls="t10" on={b.st[0]} onClick={() => edit((d) => { d.mixes[n].toStereo = !d.mixes[n].toStereo })} />
          <Btn id="bus-stb" x={80} y={150} w={60} h={22} text="ST B" cls="t10" on={b.st[1]} onClick={() => edit((d) => { d.mixes[n].toStereoB = !d.mixes[n].toStereoB })} />
        </>
      )}
      {b.path !== undefined && (
        <>
          <text x={12} y={140} className="dm7-s-t10" textAnchor="start">L/R PATH</text>
          <Btn id="bus-path-st" x={12} y={150} w={60} h={22} text="ST" cls="t10" on={!b.path} onClick={() => edit((d) => { d.mono.monoSum = false })} />
          <Btn id="bus-path-mono" x={80} y={150} w={60} h={22} text="MONO" cls="t10" on={b.path} onClick={() => edit((d) => { d.mono.monoSum = true })} />
        </>
      )}
    </g>
  )
}
