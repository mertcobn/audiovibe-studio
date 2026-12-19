// DM7 top panel (OM p14, RM p34-36). Mert (19 Dec 2026): the console must look exactly like the photo,
// so the panel is the top photo itself (foto-ust.jpg 4000 px, product box x 333…3666, y 849…3150, at
// 2× the 1668 × 1152 canvas; fader caps removed, SEL keys unlit) and only the moving parts are drawn on
// it: fader caps (a sprite of the photo's cap), lit SEL keys, muted ON keys and the centre screen's menus.
// Left bay: CH 1-12; centre bay: CH 13-24; right bay A-D: MIX 1, MON A, ST A, ST B.

import { useState, useSyncExternalStore } from 'react'
import { produce, type Draft } from 'immer'
import { dm7Live } from '../live'
import { DM7_CANVAS as C } from '../layout'
import { createDm7State, OFF_DB, type Dm7State } from '../model/state'
import { CentreScreen } from './Screens'
import capUrl from './img/cap.webp'
import selOnUrl from './img/sel-on.webp'
import topUrl from './img/top.webp'

export interface Dm7FrontProps {
  label: string
  state?: Dm7State
  onStateChange?: (state: Dm7State) => void
}

const PITCH = 43.35
const BAYS = { l: { x0: 134.6, first: 0 }, c: { x0: 777.3, first: 12 } } as const
const RIGHT_X = [1417, 1460.4, 1503.8, 1547.2]

/** The fader scale printed beside every slot: dB → y of the cap's centre line (measured on the photo). */
const SCALE: [number, number][] = [
  [10, 782], [5, 807], [0, 831], [-5, 856], [-10, 880], [-20, 903.5],
  [-30, 927], [-40, 950.5], [-50, 962], [-60, 973.5], [OFF_DB, 983.5],
]

export function faderY(db: number): number {
  if (db >= 10) return 782
  for (let i = 1; i < SCALE.length; i++) {
    const [d1, y1] = SCALE[i]
    const [d0, y0] = SCALE[i - 1]
    if (db >= d1) return y1 + ((db - d1) / (d0 - d1)) * (y0 - y1)
  }
  return 983.5
}

/** One strip's moving parts: SEL (lit when selected), ON (dark when muted), the fader cap. */
function Strip({ x, id, selected, on, db, onSel, onOn }: { x: number; id: string; selected: boolean; on: boolean; db: number; onSel?: () => void; onOn?: () => void }) {
  return (
    <g>
      <g data-key={`sel-${id}`} className={`dm7-key${selected ? ' is-on' : ''}`} role={onSel ? 'button' : undefined} onClick={onSel}>
        {selected && <image href={selOnUrl} x={x - 19.5} y={601.5} width={39} height={25.5} />}
        <rect x={x - 19.5} y={601.5} width={39} height={25.5} className="dm7-hitbox" />
      </g>
      <g data-key={`on-${id}`} className={`dm7-key${on ? ' is-on' : ''}`} role={onOn ? 'button' : undefined} onClick={onOn}>
        <rect x={x - 17.5} y={680.5} width={35} height={20} rx={1.5} className={on ? 'dm7-hitbox' : 'dm7-on-off'} />
      </g>
      <image href={capUrl} x={x - 15} y={faderY(db) - 28} width={30} height={58} className="dm7-cap" />
    </g>
  )
}

export function Dm7Front({ label, state: given, onStateChange }: Dm7FrontProps) {
  const [own, setOwn] = useState(createDm7State)
  const state = given ?? own
  const set = (next: Dm7State) => {
    if (!given) setOwn(next)
    onStateChange?.(next)
  }
  const select = (ch: number) => set({ ...state, ui: { ...state.ui, selected: ch } })
  const edit = (fn: (d: Draft<Dm7State>) => void) => set(produce(state, fn))
  // Rio UNIT IDs on the Dante network, for what the PATCH screen names (DANTE n or OMNI n)
  const units = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().units)

  const strips = (bay: 'l' | 'c') => {
    const { x0, first } = BAYS[bay]
    return Array.from({ length: 12 }, (_, i) => {
      const ch = first + i
      const c = state.channels[ch]
      return (
        <Strip key={`${bay}${i}`} x={x0 + i * PITCH} id={`${bay}-${i + 1}`} selected={state.ui.selected === ch} on={!c.mute} db={c.fader}
          onSel={() => select(ch)} onOn={() => edit((d) => { d.channels[ch].mute = !d.channels[ch].mute })} />
      )
    })
  }
  const bus = [state.mixes[0], state.mixes[0], state.stereo, state.mono]
  return (
    <svg className="dm7-root" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7`}>
      <image href={topUrl} x={0} y={0} width={C.width} height={C.height} preserveAspectRatio="none" />
      {strips('l')}
      {strips('c')}
      {RIGHT_X.map((x, i) => (
        <Strip key={`r${i}`} x={x} id={`r-${i + 1}`} selected={false} on={!bus[i].mute} db={bus[i].fader} />
      ))}
      <CentreScreen photo x={745} y={218} state={state} units={units} edit={edit} />
    </svg>
  )
}
