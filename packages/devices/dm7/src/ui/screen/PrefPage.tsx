// USER SETUP › PREFERENCE (RM p.100-102) and GENERAL › DELAY COMPENSATION (p.96-97). The switches' jobs: model/pref.ts,
// model/confirm.ts. 540 × 244 layout (parts.tsx).

import { ROLL_TO } from '../../model/rollOut'
import { useState } from 'react'
import { userName } from '../../model/users'
import type { Dm7State, Pref } from '../../model/state'
import { Btn, Check, Sheet, W, type Edit } from './parts'

type Flag = { [K in keyof Pref]: Pref[K] extends boolean ? K : never }[keyof Pref]
type Box = [x: number, y: number, title: string, rows: [string, Flag][]]
const PAGE1: Box[] = [
  [8, 50, 'Store/Recall Confirmation', [['Store', 'storeAsk'], ['Update', 'updateAsk'], ['Recall', 'recallAsk']]],
  [8, 124, 'Patch Confirmation', [['Change', 'patchAsk'], ['Steal', 'stealAsk']]],
  [8, 181, 'Global Paste Confirmation', [['Paste', 'pasteAsk']]],
  [140, 50, 'Auto Channel Select', [['Input', 'autoIn'], ['Output', 'autoOut'], ['Use Fader Touch', 'autoTouch']]],
  [140, 158, '[FADER BANK] > [SEL] Link', [['Input', 'bankSelIn'], ['Output', 'bankSelOut'], ['Custom', 'bankSelCustom']]],
  [272, 50, 'Panel Assistance', [['', 'assist']]],
  [272, 181, '[SEND SEL] > [CUE] Link', [['', 'sofCue']]],
  [404, 50, '[CUE] > [SEL] Link', [['Input', 'cueSel'], ['Output', 'cueSelOut']]],
  [404, 107, 'Error Messages', [['Digital I/O', 'errDigital'], ['MIDI I/O', 'errMidi'], ['Dante Alert', 'errDante']]],
]
const PAGE2: Box[] = [
  [8, 50, 'Home Key Behavior', [['Selected Ch', 'homeSel'], ['Overview', 'homeOver']]],
  [8, 107, '[FADER BANK] > [Meter] Link', [['', 'bankMeter']]],
]

export function Preference({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const [page, setPage] = useState(0)
  const p = s.pref
  const box = ([x, y, title, rows]: Box) => (
    <g key={title}>
      <rect x={x} y={y} width={128} height={14 + rows.length * 17} rx={1.5} className="dm7-s-group" />
      <text x={x + 64} y={y + 9} className="dm7-s-t4 is-bold">{title}</text>
      {rows.map(([t, key], k) => (
        <g key={key}>
          <text x={x + 76} y={y + 23 + k * 17} className="dm7-s-t4 is-bold is-end">{t}</text>
          <Check id={`pref-${key}`} x={x + 82} y={y + 13 + k * 17} w={40} h={15} text="ON" on={p[key]} cls="t5" onClick={() => edit((d) => { d.pref[key] = !p[key] })} />
        </g>
      ))}
    </g>
  )
  const choice = (id: string, x: number, y: number, label: string, value: string, next: () => void) => (
    <g key={id}>
      <text x={x + 76} y={y + 10} className="dm7-s-t4 is-bold is-end">{label}</text>
      <Btn id={`pref-${id}`} x={x + 82} y={y} w={40} h={15} text={value} cls="t4" onClick={next} />
    </g>
  )
  return (
    <Sheet id="pref" title="PREFERENCE" onClose={onClose}>
      <rect x={6} y={20.5} width={90} height={9} rx={1} className="dm7-s-black" />
      <text x={51} y={27.4} className="dm7-s-t4 is-bold">{userName(s)}</text>
      {['Preference 1', 'Preference 2'].map((t, k) => <Check key={t} id={`pref-tab-${k + 1}`} x={W / 2 - 66 + k * 67} y={33} w={65} h={13} text={t} on={page === k} cls="t4" onClick={() => setPage(k)} />)}
      {(page ? PAGE2 : PAGE1).map(box)}
      {page === 0 && (
        <g>
          <rect x={140} y={124} width={128} height={31} rx={1.5} className="dm7-s-group" />
          <text x={204} y={133} className="dm7-s-t4 is-bold">Fader Touch Sensitivity</text>
          {choice('touchSense', 140, 137, '', `${p.touchSense}`, () => edit((d) => { d.pref.touchSense = (p.touchSense % 5) + 1 }))}
          <rect x={272} y={85} width={128} height={19} rx={1.5} className="dm7-s-group" />
          <text x={276} y={97} className="dm7-s-t3 is-bold is-left">DCA Roll-out</text>
          <text x={348} y={97} className="dm7-s-t3 is-bold is-end">Roll-out to</text>
          <Btn id="pref-rollTo" x={354} y={87} w={40} h={15} text={p.rollTo} cls="t4" onClick={() => edit((d) => { d.pref.rollTo = ROLL_TO[(ROLL_TO.indexOf(p.rollTo) + 1) % ROLL_TO.length]; d.ui.roll.dca = -1 })} />
          <rect x={272} y={107} width={128} height={48} rx={1.5} className="dm7-s-group" />
          <text x={336} y={116} className="dm7-s-t4 is-bold">[ON] Keys</text>
          {choice('sofOn', 272, 120, 'During SOF', p.sofOn, () => edit((d) => { d.pref.sofOn = p.sofOn === 'Send' ? 'Channel' : 'Send' }))}
          {choice('muteOn', 272, 137, 'During MUTE', p.muteOn, () => edit((d) => { d.pref.muteOn = p.muteOn === 'Override' ? 'Channel Off' : 'Override' }))}
        </g>
      )}
    </Sheet>
  )
}

/** Samples each switch adds to MIX, STEREO and MATRIX (RM p.96). TODO(verify) the latency with everything off is not printed; the
 * manual's figure (157 / 164 / 171 at 96 kHz with Input Inserts on) minus the 44 samples of that switch. */
const BASE = [113, 120, 127]
function latency(comp: boolean[]): number[] {
  const [input, buses, inserts] = comp
  const bus = buses ? (inserts ? [150, 141, 132] : [18, 9, 0]) : inserts ? [44, 88, 132] : [0, 0, 0]
  return BASE.map((b, k) => b + (input ? 44 : 0) + bus[k])
}

export function DelayCompensation({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const fs = s.setup.clock === 'INT 96k' ? 96 : 48
  const n = latency(s.setup.comp)
  return (
    <Sheet id="comp" title="DELAY COMPENSATION" onClose={onClose}>
      <text x={196} y={44} className="dm7-s-t4 is-bold is-end">Current DSP Latency:</text>
      <text x={196} y={52} className="dm7-s-t4 is-bold is-end">{`(Sampling Rate = ${fs} kHz)`}</text>
      <rect x={204} y={36} width={300} height={24} rx={1} className="dm7-s-black" />
      {['MIX', 'STEREO', 'MATRIX'].map((t, k) => (
        <g key={t} data-latency={t}>
          <text x={254 + k * 100} y={42.4} className="dm7-s-t4 is-bold">{t}</text>
          <text x={254 + k * 100} y={49.6} className="dm7-s-t4 is-bold">{`${n[k]} samples`}</text>
          <text x={254 + k * 100} y={56.6} className="dm7-s-t4 is-bold">{`(${(n[k] / fs).toFixed(2)} ms)`}</text>
        </g>
      ))}
      {['Input Inserts', 'Output Buses', 'Output Inserts'].map((t, k) => {
        const x = 24 + k * 168
        return (
          <g key={t}>
            <rect x={x} y={70} width={156} height={160} rx={1.5} className="dm7-s-group" />
            <text x={x + 78} y={82} className="dm7-s-t5 is-bold">{t}</text>
            <Check id={`comp-${k + 1}`} x={x + 42} y={90} w={72} h={18} text="Compensate" on={s.setup.comp[k]} cls="t5" onClick={() => edit((d) => { d.setup.comp[k] = !d.setup.comp[k] })} />
            {k === 1
              ? <g>
                {['MX', 'ST', 'MT'].map((b, j) => <g key={b}><text x={x + 50 + j * 30} y={124} className="dm7-s-t4 is-bold">{b}</text><path d={`M${x + 50 + j * 30} 128V222`} className="dm7-s-line" /></g>)}
                <path d={`M${x + 24} 138H${x + 50}M${x + 24} 154H${x + 80}M${x + 24} 170H${x + 110}M${x + 50} 186H${x + 80}M${x + 50} 200H${x + 110}M${x + 80} 214H${x + 110}`} className="dm7-s-line" />
              </g>
              : (k ? ['MX', 'ST', 'MT'] : ['CH', '', '']).map((b, j) => (
                <g key={j}>
                  <text x={x + 78} y={128 + j * 34} className="dm7-s-t4 is-bold">{b}</text>
                  <path d={`M${x + 20} ${140 + j * 34}H${x + 60}M${x + 96} ${140 + j * 34}H${x + 136}`} className="dm7-s-line" />
                  <rect x={x + 60} y={132 + j * 34} width={36} height={16} rx={1} className="dm7-s-field" />
                  <text x={x + 78} y={142.5 + j * 34} className="dm7-s-t4 is-bold">INS</text>
                </g>
              ))}
          </g>
        )
      })}
    </Sheet>
  )
}
