// The unit's own menu on the LCD of USER DEFINED KNOBS 1 / 2 (DM7 Control owner's manual "Menu screen", RM p.32): [1] and [2] pressed
// together open it, [2] turns through the items and selects, [1] goes back.

import { useRef, useState } from 'react'
import { ctlLights, isRemote } from '../../model/ctl'
import type { Dm7State } from '../../model/state'
import type { Edit } from '../screen/parts'

interface Item { t: string; items?: Item[]; value?: string; turn?: (n: number) => void; act?: string }
interface At { path: number[]; at: number; edit: boolean; msg: string }
/** Two clicks count as pressed together within this time: a mouse has one button. */
const TOGETHER = 1500
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function items(s: Dm7State, edit: Edit): Item[] {
  const c = s.ctl
  const l = ctlLights(s)
  const light = (t: string, key: 'contrast' | 'lcd' | 'bar' | 'panel', max = 15): Item => ({ t, value: `${l[key]}`, turn: (n) => edit((d) => { const x = isRemote(s) ? d.ctl.lights : d.setup.lights; x[key] = clamp(x[key] + n, 0, max) }) })
  const net = c.net.ip.split('.')
  return [
    { t: 'Version', items: [{ t: 'Main', value: 'V1.62' }] }, // TODO(verify) the unit's version text
    { t: 'Connection', items: [{ t: 'Target', value: 'DM7' }, { t: 'Clear Last Target', act: 'Done' }] },
    { t: 'Network', items: [
      { t: 'Mode', value: c.net.dhcp ? 'DHCP' : 'Static IP', turn: () => edit((d) => { d.ctl.net.dhcp = !c.net.dhcp }) },
      { t: 'IP', value: c.net.ip, turn: (n) => edit((d) => { d.ctl.net.ip = [...net.slice(0, 3), clamp((Number(net[3]) || 0) + n, 1, 254)].join('.') }) },
      { t: 'Mask', value: '255.255.255.0' }, { t: 'GW', value: `${net.slice(0, 3).join('.')}.1` },
    ] },
    { t: 'Panel Setting', items: [
      light('Contrast', 'contrast', 10), light('Mini LCD', 'lcd'), light('Color Bar', 'bar'), light('Panel', 'panel'),
      { t: 'Light', value: `${c.lamp}`, turn: (n) => edit((d) => { d.ctl.lamp = clamp(c.lamp + n, 0, 15) }) },
      { t: 'Color Light', value: `${c.lampColor}`, turn: (n) => edit((d) => { d.ctl.lampColor = clamp(c.lampColor + n, 0, 10) }) },
    ] },
    { t: 'Others', items: [{ t: 'FanSpeed', value: c.fan, turn: () => edit((d) => { d.ctl.fan = c.fan === 'LOW' ? 'HIGH' : 'LOW' }) }] },
    { t: 'Maintenance', items: [{ t: 'Fader Calib.', act: 'Done' }, { t: 'Stick Calib.', act: 'Done' }] },
    { t: 'License', items: [{ t: 'Broadcast' }, { t: 'Theatre' }] },
    { t: 'Log', items: [{ t: 'No Log' }] },
  ]
}

export function useMenu(s: Dm7State, edit: Edit) {
  const [m, setM] = useState<At | null>(null)
  const last = useRef<{ k: number; t: number } | null>(null)
  const root = items(s, edit)
  const level = (p: number[]) => p.reduce<Item[]>((l, i) => l[i]?.items ?? [], root)
  const list = m ? level(m.path) : []
  const title = m ? (m.path.length ? level(m.path.slice(0, -1))[m.path.at(-1)!].t : 'Menu') : ''
  const press = (k: number) => {
    if (!m) {
      const was = last.current
      last.current = { k, t: Date.now() }
      if (was && was.k !== k && k < 2 && was.k < 2 && Date.now() - was.t < TOGETHER) { last.current = null; setM({ path: [], at: 0, edit: false, msg: '' }) }
      return
    }
    if (k === 0) {
      if (m.msg || m.edit) setM({ ...m, msg: '', edit: false })
      else setM(m.path.length ? { path: m.path.slice(0, -1), at: m.path.at(-1)!, edit: false, msg: '' } : null)
    } else if (k === 1) {
      const i = list[m.at]
      if (i.items) setM({ path: [...m.path, m.at], at: 0, edit: false, msg: '' })
      else if (i.turn) setM({ ...m, edit: !m.edit })
      else if (i.act) setM({ ...m, msg: m.msg ? '' : i.act })
    }
  }
  /** True when the menu took the turn. */
  const turn = (k: number, n: number): boolean => {
    if (!m || k > 1) return false
    if (k === 1) { if (m.edit) list[m.at].turn?.(n); else setM({ ...m, msg: '', at: clamp(m.at + n, 0, list.length - 1) }) }
    return true
  }
  const top = m ? clamp(m.at - 1, 0, Math.max(0, list.length - 3)) : 0
  const lines = m ? [title, ...list.slice(top, top + 3).map((i, k) => `${top + k === m.at ? (m.edit ? '*' : '>') : ' '}${i.t}${i.value ? ` ${i.value}` : ''}${m.msg && top + k === m.at ? ` ${m.msg}` : ''}`)] : undefined
  return { lines, press, turn }
}
