// What the I/O DEVICE windows share: the 8 columns of a port window, a button with its own lamp colour, and where a port goes.

import type { ReactNode } from 'react'
import { DELAY_UNITS, delayUnitLabel, FRAME_RATES } from '@audiovibe/cl5/model/delay'
import type { Dm7Meters } from '../../meters'
import { activeInputs, patchLabel } from '../../model/patch'
import type { Dm7State } from '../../model/state'
import { Meter } from './Meter'
import { Btn, Check, Dialog, type Edit } from './parts'

export const COL_W = 48
export const colX = (k: number) => 64 + k * 52
/** A question over the screen; `text` '' none. */
export const Ask = ({ id, text, onOk, onClose }: { id: string; text: string; onOk: () => void; onClose: () => void }) => (text ? <Dialog id={id} text={text} onAnswer={(ok) => { if (ok) onOk(); onClose() }} /> : null)

/** A key that lights in `lit`'s colour. */
export function Lamp({ id, x, y, w, h, text, on, lit = 'btnon', cls = 't4', onClick }: { id: string; x: number; y: number; w: number; h: number; text: string; on: boolean; lit?: string; cls?: string; onClick?: () => void }) {
  return (
    <g data-screen-btn={id} role={onClick ? 'button' : undefined} className="dm7-s-hit" onClick={onClick}>
      <rect x={x} y={y} width={w} height={h} rx={1} className={on ? `dm7-s-${lit}` : 'dm7-s-btn'} />
      <text x={x + w / 2} y={y + h / 2} dominantBaseline="central" className={`dm7-s-${cls} is-bold${on && lit === 'btnon' ? ' is-dark' : ''}`}>{text}</text>
    </g>
  )
}

/** Column frame: the port's number over its strip and the line between two. */
export function Columns({ ports, n = 8, x = colX, draw }: { ports: number[]; n?: number; x?: (k: number) => number; draw: (port: number, x: number, k: number) => ReactNode }) {
  return (
    <g>
      {ports.map((p, k) => (
        <g key={p}>
          <rect x={x(k) - 2} y={47} width={0.6} height={194} className="dm7-s-head" />
          <text x={x(k) + COL_W / 2} y={51.5} className="dm7-s-t4 is-bold">{p}</text>
          {draw(p, x(k), k)}
        </g>
      ))}
      <rect x={x(n) - 2} y={47} width={0.6} height={194} className="dm7-s-head" />
    </g>
  )
}
/** Patch display: the channel (small) and its name. */
export function PatchBox({ x, small, name }: { x: number; small: string; name: string }) {
  return (
    <g>
      <rect x={x} y={54} width={COL_W} height={16} rx={1} className="dm7-s-black" />
      <text x={x + 2} y={59.5} className="dm7-s-t2 is-left">{small}</text>
      <text x={x + COL_W / 2} y={67} className="dm7-s-t4 is-bold">{name}</text>
    </g>
  )
}
/** The level meter with its scale. */
export function Scale({ x, y, h, pick }: { x: number; y: number; h: number; pick: (m: Dm7Meters) => number | undefined }) {
  return (
    <g>
      <rect x={x + 8} y={y} width={32} height={h} rx={1} className="dm7-s-black" />
      <Meter x={x + 13} y={y + 4} w={8} h={h - 8} pick={pick} />
      {['OVR', '6', '12', '18', '30', '60'].map((t, k) => <text key={t} x={x + 38} y={y + 7 + (k * (h - 11)) / 5} className="dm7-s-t2 is-end">{t}</text>)}
    </g>
  )
}

/** The first channel on an input port named as `patchLabel` does ('OMNI 5', 'AES 1', 'DANTE 33'), from 0; -1 none. */
export const channelOn = (s: Dm7State, port: string) => activeInputs(s.patch).findIndex((src, ch) => patchLabel(ch, [], src) === port)
/** "CH 1A" and the name of the channel, for its patch display. */
export function channelText(s: Dm7State, ch: number): [string, string] {
  return ch < 0 ? ['---', '---'] : [`CH${ch + 1}${s.patch.useB[ch] ? 'B' : 'A'}`, s.channels[ch].name]
}

/** The Delay Scale button and its popup window. */
export function ScaleButton({ s, edit, open, setOpen }: { s: Dm7State; edit: Edit; open: boolean; setOpen: (on: boolean) => void }) {
  const sc = s.setup.delayScale
  return (
    <g>
      <text x={506} y={38} className="dm7-s-t3 is-bold">Delay Scale</text>
      <Btn id="out-scale" x={484} y={41} w={44} h={13} text={delayUnitLabel(sc)} cls="t4" onClick={() => setOpen(true)} />
      {open && <DelayScale s={s} edit={edit} onClose={() => setOpen(false)} />}
    </g>
  )
}
export function DelayScale({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const sc = s.setup.delayScale
  return (
    <g data-sheet="delay-scale">
      <rect x={120} y={60} width={300} height={130} rx={2} className="dm7-s-win" />
      <text x={270} y={74} className="dm7-s-t6 is-bold">DELAY SCALE</text>
      <Btn id="delay-scale-close" x={404} y={62} w={14} h={10} text="×" cls="t6" onClick={onClose} />
      {DELAY_UNITS.map((u, k) => <Check key={u} id={`delay-scale-${u}`} x={130 + k * 57} y={84} w={53} h={22} text={u} cls="t6" on={sc.unit === u} onClick={() => edit((d) => { d.setup.delayScale.unit = u })} />)}
      {sc.unit === 'frame' && FRAME_RATES.map((r, k) => <Check key={r} id={`delay-rate-${r}`} x={130 + k * 47.5} y={116} w={44} h={20} text={r} cls="t5" on={sc.frameRate === r} onClick={() => edit((d) => { d.setup.delayScale.frameRate = r })} />)}
    </g>
  )
}
