// STEREO PAIR (SETUP › BUS SETUP, RM p.257): the two MIX buses of a pair move together. Whichever side
// was edited sets the other: the bus's fader, mute, STEREO assign and matrix sends, and every channel's
// send to it (level, on, pre/post). Pan stays per bus (the odd bus's pan is the pair's balance). When a
// pair is switched on, the odd bus's settings are copied to the even one.

import { produce } from 'immer'
import type { Dm7State, MixBus, Send } from './state'

const BUS_KEYS = ['fader', 'mute', 'toStereo', 'toStereoB', 'matrix'] as const
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
const busChanged = (a: MixBus, b: MixBus) => BUS_KEYS.some((k) => !same(a[k], b[k]))
const sendChanged = (a: Send | undefined, b: Send | undefined) => !same(a, b)

export function syncPairs(prev: Dm7State, next: Dm7State): Dm7State {
  const pairs = next.setup.pair
  if (!pairs.some(Boolean)) return next
  const jobs: { k: number; from: number; to: number; bus: boolean; sends: number[] }[] = []
  pairs.forEach((on, k) => {
    if (!on) return
    const l = 2 * k
    const r = l + 1
    const fresh = !prev.setup.pair[k]
    const busFrom = fresh || busChanged(prev.mixes[l], next.mixes[l]) ? l : busChanged(prev.mixes[r], next.mixes[r]) ? r : -1
    const sends: number[] = []
    let sendFrom = -1
    if (prev.channels !== next.channels || fresh) {
      next.channels.forEach((c, i) => {
        const o = prev.channels[i]
        if (fresh || sendChanged(o?.sends[l], c.sends[l])) {
          sends.push(i)
          sendFrom = l
        } else if (sendChanged(o?.sends[r], c.sends[r])) {
          sends.push(i)
          sendFrom = r
        }
      })
    }
    if (busFrom >= 0) jobs.push({ k, from: busFrom, to: busFrom === l ? r : l, bus: true, sends: [] })
    if (sends.length) jobs.push({ k, from: sendFrom, to: sendFrom === l ? r : l, bus: false, sends })
  })
  if (!jobs.length) return next
  return produce(next, (d) => {
    for (const j of jobs) {
      if (j.bus) for (const key of BUS_KEYS) (d.mixes[j.to] as unknown as Record<string, unknown>)[key] = structuredClone(next.mixes[j.from][key])
      for (const i of j.sends) {
        // a channel edited on one side: copy that side's send to the other
        const c = next.channels[i]
        const fromSide = sendChanged(prev.channels[i]?.sends[j.from], c.sends[j.from]) || !prev.setup.pair[j.k] ? j.from : j.to
        const toSide = fromSide === j.from ? j.to : j.from
        d.channels[i].sends[toSide] = { ...c.sends[fromSide] }
      }
    }
  })
}
