import type { SharedHa } from './rioSync'

/**
 * What a DM7 or PM7 channel says of the head amp it takes: gain, +48V and GC. The DM7 keeps the gain GC
 * holds as `gcRef`, the PM7 as `gcGain`; a channel without either says nothing of GC.
 */
export interface Dm7Ha {
  gain: number
  phantom: boolean
  gc?: boolean
  gcRef?: number
  gcGain?: number
}

/** Input n of stage box `box` ('Y1' a Rio, 'M1' an RPio622) behind each DM7 channel (`ports`: @audiovibe/dm7 channelPorts), as [channel, input index]. */
function patched(ports: readonly (string | null)[], box: string): [number, number][] {
  const pre = `${box}.`
  const out: [number, number][] = []
  ports.forEach((p, ch) => {
    if (p?.startsWith(pre)) out.push([ch, Number(p.slice(pre.length)) - 1])
  })
  return out
}

/** The gain GC holds on a channel (DM7 gcRef, PM7 gcGain). */
export const heldGain = (c: Dm7Ha): number | undefined => c.gcGain ?? c.gcRef

/**
 * The Rio's head amps as the DM7 / PM7 sets them over Dante: gain, +48V and GC of the inputs it takes; the
 * HPF stays the Rio's (neither console's manual sets a Rio's HA HPF).
 */
export function dm7ToRio(channels: readonly Dm7Ha[], ports: readonly (string | null)[], box: string, ha: readonly SharedHa[]): SharedHa[] {
  const next = ha.map((h) => ({ ...h }))
  for (const [ch, i] of patched(ports, box)) {
    const c = channels[ch]
    if (!next[i] || !c) continue
    next[i] = { ...next[i], gain: c.gain, phantom: c.phantom }
    if (c.gc !== undefined && next[i].gc !== undefined) next[i] = { ...next[i], gc: c.gc, gcGain: heldGain(c) ?? c.gain }
  }
  return next
}

/** The DM7 / PM7 channels a Rio's own head amps reach (a gain or GC turned on the Rio panel). */
export function rioToDm7(ports: readonly (string | null)[], box: string, ha: readonly SharedHa[]): ({ ch: number } & Dm7Ha)[] {
  return patched(ports, box).flatMap(([ch, i]) => {
    const h = ha[i]
    if (!h) return []
    return [{ ch, gain: h.gain, phantom: h.phantom, ...(h.gc !== undefined && { gc: h.gc, gcGain: h.gcGain ?? h.gain }) }]
  })
}

/** Writes a Rio's head amp into a DM7 (gcRef) or PM7 (gcGain) channel; true when something changed. */
export function putRioHa(c: Dm7Ha, e: Dm7Ha): boolean {
  let changed = false
  const set = <K extends keyof Dm7Ha>(k: K, v: Dm7Ha[K]) => {
    if (c[k] !== v) {
      c[k] = v
      changed = true
    }
  }
  set('gain', e.gain)
  set('phantom', e.phantom)
  if (e.gc !== undefined && c.gc !== undefined) {
    set('gc', e.gc)
    if (e.gc) set('gcRef' in c ? 'gcRef' : 'gcGain', e.gcGain ?? e.gain)
  }
  return changed
}
