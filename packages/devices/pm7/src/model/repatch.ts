// The input patch follows a source that the panel moved to another stage box (an RPio622 added next to a Rio, or taken
// out again): a channel that played input 5 of the Rio plays input 5 of the RPio622. Works on a saved console as it is
// stored too, so the panel can do it for a PM7 that is not on screen. Ports are the engine's: 'Y1.5' a Rio, 'M1.5' a rack.

import type { DanteState } from './dante'
import { RACK_INS } from './patch'
import { CHANNELS, type Pm7State } from './state'

const DANTE_PER_UNIT = 32
const DANTE_INS = 144
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null

interface Net { ins: string[]; off: number[]; mounted: number[] }
/** The Dante part of a saved console; one saved before HY SLOT2 worked has none. */
function netOf(s: Record<string, unknown>): Net {
  const d = (isObj(s.dante) ? s.dante : {}) as Partial<DanteState>
  return { ins: Array.isArray(d.ins) ? d.ins : [], off: Array.isArray(d.off) ? d.off : [], mounted: Array.isArray(d.rack) ? d.rack.filter((x) => x?.model).map((x) => x.unit) : [] }
}
/** A Rio neither mounted nor unmounted on purpose gets its UNIT ID's block when it joins (dante.ts mountOnline). */
const joins = (n: Net, unit: number) => !n.mounted.includes(unit) && !n.off.includes(unit)

function portOf(n: Net, name: string): string {
  const m = /^(DANTE|RPIO) (\d+)$/.exec(name)
  if (!m) return ''
  const k = Number(m[2])
  if (m[1] === 'RPIO') return `M${Math.floor((k - 1) / RACK_INS) + 1}.${((k - 1) % RACK_INS) + 1}`
  const unit = Math.floor((k - 1) / DANTE_PER_UNIT) + 1
  return n.ins[k - 1] || (joins(n, unit) ? `Y${unit}.${((k - 1) % DANTE_PER_UNIT) + 1}` : '')
}
function nameOf(n: Net, port: string): string {
  const m = /^([YM])(\d+)\.(\d+)$/.exec(port)
  if (!m) return ''
  const [unit, k] = [Number(m[2]), Number(m[3])]
  if (m[1] === 'M') return `RPIO ${(unit - 1) * RACK_INS + k}`
  const at = n.ins.indexOf(port)
  if (at >= 0) return `DANTE ${at + 1}`
  const own = (unit - 1) * DANTE_PER_UNIT + k
  return joins(n, unit) && own <= DANTE_INS && !n.ins[own - 1] ? `DANTE ${own}` : ''
}

/** The patch part of a console or of a scene (there the inputs by index), or the same object. */
function movePatch(p: unknown, to: (name: unknown) => unknown): unknown {
  if (!isObj(p)) return p
  let out = p
  for (const k of ['inputs', 'inputsB']) {
    const list = p[k]
    if (!isObj(list)) continue
    const next = Array.isArray(list) ? list.map(to) : Object.fromEntries(Object.entries(list).map(([i, v]) => [i, to(v)]))
    if (Object.entries(next).some(([i, v]) => v !== (list as Record<string, unknown>)[i])) out = { ...out, [k]: next }
  }
  return out
}

/** `moves`: engine port → engine port. INPUT A and B of every channel, in the scenes too; the same object when nothing changes. */
export function repatch<T>(state: T, moves: ReadonlyMap<string, string>): T {
  if (!isObj(state) || !moves.size) return state
  const s: Record<string, unknown> = state
  const net = netOf(s)
  const to = (name: unknown) => {
    const port = typeof name === 'string' ? moves.get(portOf(net, name)) : undefined
    return (port && nameOf(net, port)) || name
  }
  const patch = movePatch(s.patch, to)
  const scenes = Array.isArray(s.scenes) ? s.scenes.map((x: unknown) => {
    if (!isObj(x) || typeof x.data !== 'string') return x
    try {
      const raw = JSON.parse(x.data || '{}')
      const next = movePatch(raw?.patch, to)
      return next === raw?.patch ? x : { ...x, data: JSON.stringify({ ...raw, patch: next }) }
    } catch { return x }
  }) : s.scenes
  const moved = Array.isArray(scenes) && scenes.some((x, i) => x !== (s.scenes as unknown[])[i])
  if (patch === s.patch && !moved) return state
  return { ...state, ...(patch !== s.patch && { patch }), ...(moved && { scenes }) }
}

/**
 * The opening patch hears every track: one whose port (`tracks`, by its number) no channel plays gets the channel of its own
 * number, where that plays none of the tracks (the channels past an RPio622's 64 inputs come over a Rio).
 */
export function patchStrays(s: Pm7State, tracks: readonly (string | null)[]): Pm7State {
  const net = netOf(s as unknown as Record<string, unknown>)
  const inputs = [...s.patch.inputs]
  const played = new Set(inputs.map((n) => portOf(net, n)))
  const fed = new Set(tracks)
  let changed = false
  tracks.slice(0, CHANNELS).forEach((port, i) => {
    if (!port || played.has(port)) return
    const own = portOf(net, inputs[i])
    if (own && fed.has(own)) return
    const name = nameOf(net, port)
    if (!name) return
    inputs[i] = name
    played.add(port)
    changed = true
  })
  return changed ? { ...s, patch: { ...s.patch, inputs } } : s
}
