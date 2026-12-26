// CH JOB (RM p.214-224): CH COPY, CH DEFAULT, CH MOVE and CH LINK. DCA GROUP ASSIGN and MUTE GROUP
// ASSIGN edit channels[].dca / muteGroups directly (ui/screen/JobPages.tsx).

import { produce, type Draft } from 'immer'
import { createDm7State, type Channel, type Dm7State } from './state'

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** CH COPY: every parameter of channel `src` onto `dsts` (name included, patch not). */
export function copyChannel(d: Draft<Dm7State>, src: number, dsts: number[]): void {
  const c = copy(d.channels[src] as Channel)
  for (const t of dsts) if (t !== src && d.channels[t]) d.channels[t] = { ...copy(c), link: d.channels[t].link }
}

/** CH DEFAULT: channels back to factory settings; names and links stay. */
export function defaultChannels(d: Draft<Dm7State>, list: number[]): void {
  const f = createDm7State()
  for (const i of list) {
    if (!d.channels[i]) continue
    const { name, link } = d.channels[i]
    d.channels[i] = { ...f.channels[i], name, link }
  }
}

/** CH MOVE: channel `src` (with its Input A patch) to position `dst`; the channels between move one along. */
export function moveChannel(d: Draft<Dm7State>, src: number, dst: number): void {
  if (src === dst || !d.channels[src] || !d.channels[dst]) return
  const [c] = d.channels.splice(src, 1)
  d.channels.splice(dst, 0, c)
  const [p] = d.patch.inputs.splice(src, 1)
  d.patch.inputs.splice(dst, 0, p)
}

/** What CH LINK shares between the channels of a group (RM p.218: HA, EQ, dynamics, fader, ON, sends). */
const LINKED: (keyof Channel)[] = ['gain', 'dgain', 'phantom', 'hpf', 'lpf', 'eq', 'dyn1', 'dyn2', 'fader', 'mute', 'sends', 'mtx', 'delay', 'insOn']

/** After an edit (prev → next): a linked channel's changed parameters copied to its group. */
export function syncLinks(prev: Dm7State, next: Dm7State): Dm7State {
  if (prev.channels === next.channels) return next
  const changes: [number, keyof Channel][] = []
  next.channels.forEach((c, i) => {
    const o = prev.channels[i]
    if (!c.link || c === o) return
    for (const k of LINKED) if (c[k] !== o[k] && JSON.stringify(c[k]) !== JSON.stringify(o[k])) changes.push([i, k])
  })
  if (!changes.length) return next
  return produce(next, (d) => {
    for (const [i, k] of changes) {
      const g = next.channels[i].link
      d.channels.forEach((t, j) => {
        if (j !== i && t.link === g) (t as unknown as Record<string, unknown>)[k] = copy(next.channels[i][k])
      })
    }
  })
}

/** Temporary link (RM p.342): a temporarily linked channel's fader move goes to the others by the same dB (relative),
 * its [ON] to the others as it is. */
export function syncTempLink(prev: Dm7State, next: Dm7State): Dm7State {
  const on = next.ui.tempLink
  if (prev.channels === next.channels || !on.some(Boolean)) return next
  const i = next.channels.findIndex((c, k) => on[k] && (c.fader !== prev.channels[k].fader || c.mute !== prev.channels[k].mute))
  if (i < 0) return next
  const delta = next.channels[i].fader - prev.channels[i].fader
  const mute = next.channels[i].mute !== prev.channels[i].mute ? next.channels[i].mute : null
  return produce(next, (d) => {
    d.channels.forEach((c, k) => {
      if (k === i || !on[k]) return
      if (delta) c.fader = c.fader <= -138 && delta < 0 ? c.fader : Math.max(-138, Math.min(10, c.fader + delta))
      if (mute !== null) c.mute = mute
    })
  })
}

/** [SEL] pressed: with [SHIFT] held the channel (and the selected one) join the temporary link; without, the link ends. */
export function selTempLink(d: Draft<Dm7State>, ch: number, shift: boolean): boolean {
  if (!shift) {
    d.ui.tempLink.fill(false)
    return false
  }
  d.ui.tempLink[d.ui.selected] = true
  d.ui.tempLink[ch] = true
  return true
}

/** What a channel stereo pair shares: the CH LINK parameters and the STEREO A / B assignments (pan stays each side's own). */
const PAIRED: (keyof Channel)[] = [...LINKED, 'toStereo', 'toStereoB', 'dca', 'muteGroups']

/** SEL held on one channel, SEL pressed on its neighbour: the pair is made or undone (2k+1 / 2k+2 only). */
export function togglePair(d: Draft<Dm7State>, a: number, b: number): boolean {
  const lo = Math.min(a, b)
  if (Math.abs(a - b) !== 1 || lo % 2 || !d.chPair) return false
  const k = lo / 2
  d.chPair[k] = !d.chPair[k]
  // a new pair takes the held channel's settings on both sides
  if (d.chPair[k]) for (const key of PAIRED) (d.channels[b] as unknown as Record<string, unknown>)[key] = copy(d.channels[a][key])
  return true
}

/** After an edit (prev → next): a paired channel's changed parameters copied to its other side. */
export function syncChPairs(prev: Dm7State, next: Dm7State): Dm7State {
  if (prev.channels === next.channels || !next.chPair?.some(Boolean)) return next
  const changes: [number, keyof Channel][] = []
  next.channels.forEach((c, i) => {
    const o = prev.channels[i]
    if (c === o || !next.chPair[i >> 1]) return
    for (const k of PAIRED) if (c[k] !== o[k] && JSON.stringify(c[k]) !== JSON.stringify(o[k])) changes.push([i, k])
  })
  if (!changes.length) return next
  return produce(next, (d) => {
    for (const [i, k] of changes) (d.channels[i ^ 1] as unknown as Record<string, unknown>)[k] = copy(next.channels[i][k])
  })
}
