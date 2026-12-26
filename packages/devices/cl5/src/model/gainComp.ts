// GAIN COMPENSATION and the head amp HPF of the I/O device inputs (RM p31), as gains and filters
// for the audio engine's Rio inputs (@audiovibe/engine setHeadAmpGains / setHeadAmpHpf).
//
// GC on: the level the device sends to the network stays where it was when GC was turned on; the
// analog gain moves on the device but the digital side compensates. TODO(verify): the AD still
// clips at the new analog gain on the real device; here the whole gain stays.
// HPF: -12 dB/oct at the frequency set on the Rio's own panel (Rio3224-D2 OM p.16); 80 Hz where nothing sets it.
// TODO(verify) the HPF frequency of the Rio3224-D head amp.

import type { ConsoleState } from './console'
import { DIGITAL_GAIN_MAX, DIGITAL_GAIN_MIN, headAmpOf } from './headamp'
import { INPUT_IDS } from './ids'
import { omniInKey, portKey } from './sourceBasis'

export const HA_HPF_HZ = 80

/** The engine's port behind an input channel ("Y1.5", "OMNI3"), or null. */
export function channelPort(c: ConsoleState, id: string): string | null {
  const port = c.patch.input[id] ?? ''
  const o = /^OMNI(\d+)$/.exec(port)
  if (o) return omniInKey(Number(o[1]))
  const d = /^DANTE(\d+)$/.exec(port)
  const src = d ? c.dante.inputPatch[Number(d[1]) - 1] : null
  return src ? portKey(src.device, src.ch) : null
}

/** GC of a channel on or off; on keeps its head amp gain of this moment. */
export function setGc(c: ConsoleState, id: string, on: boolean): void {
  const ch = c.channels[id]
  ch.gc = on
  ch.gcGain = on ? headAmpOf(c, id)?.gain : undefined
}

/**
 * AG-DG LINK (RM p30): with GC on, the channel's digital gain follows its analog gain, dB for dB.
 * After an edit (`prev` → `out`, a draft); a new patch or GC switched in the same edit moves nothing.
 */
export function syncAgDg(prev: ConsoleState, out: ConsoleState): void {
  for (const id of INPUT_IDS) {
    const was = prev.channels[id]
    if (!was.agDgLink || !was.gc || !out.channels[id].gc || !out.channels[id].agDgLink) continue
    if (channelPort(prev, id) !== channelPort(out, id)) continue
    const d = (headAmpOf(out, id)?.gain ?? 0) - (headAmpOf(prev, id)?.gain ?? 0)
    if (!d) continue
    const g = Math.min(DIGITAL_GAIN_MAX, Math.max(DIGITAL_GAIN_MIN, was.digitalGain + d))
    out.channels[id].digitalGain = g
  }
}

/** A Rio input's head amp settings and GC belong to the Rio: what a console sets, every console on the network sees. */
export function deviceGc(c: ConsoleState): Map<string, { gc: boolean; gcGain?: number }> {
  const out = new Map<string, { gc: boolean; gcGain?: number }>()
  for (const id of INPUT_IDS) {
    const port = channelPort(c, id)
    if (!port?.startsWith('Y') || out.get(port)?.gc) continue
    out.set(port, { gc: c.channels[id].gc, gcGain: c.channels[id].gcGain })
  }
  return out
}

/**
 * Copies the Rios' head amps (gain, +48V, HPF) and their GC from one console to another on the same
 * network (`to`: a draft); true when anything changed. The digital gains stay each console's own:
 * with AG-DG LINK only the console whose gain is turned moves its digital gain. TODO(verify)
 */
export function copyHeadAmps(from: ConsoleState, to: ConsoleState): boolean {
  let changed = false
  for (const [id, ha] of Object.entries(to.dante.ha)) {
    const src = from.dante.ha[Number(id)]
    if (!src || src.length !== ha.length) continue
    src.forEach(({ gain, phantom, hpf }, i) => {
      const h = ha[i]
      if (h.gain === gain && h.phantom === phantom && h.hpf === hpf) return
      Object.assign(h, { gain, phantom, hpf })
      changed = true
    })
  }
  const gcs = deviceGc(from)
  for (const id of INPUT_IDS) {
    const g = gcs.get(channelPort(to, id) ?? '')
    const ch = to.channels[id]
    if (!g || (ch.gc === g.gc && (!g.gc || ch.gcGain === g.gcGain))) continue
    ch.gc = g.gc
    ch.gcGain = g.gcGain
    changed = true
  }
  return changed
}

/** The head amp gains with GC applied: a port under a channel with GC on keeps its GC gain. */
export function compensatedGains(c: ConsoleState, gains: Record<string, number>): Record<string, number> {
  const out = { ...gains }
  for (const id of INPUT_IDS) {
    const ch = c.channels[id]
    if (!ch.gc || ch.gcGain === undefined) continue
    const port = channelPort(c, id)
    if (port && port in out) out[port] = ch.gcGain
  }
  return out
}

/** GC set on Rio `unit`'s own panel (index 0 = input 1), for the channels patched to it (`c`: a draft). Entries without `gc` are left. */
export function setDeviceGc(c: ConsoleState, unit: number, ha: { gc?: boolean; gcGain?: number }[]): void {
  for (const id of INPUT_IDS) {
    const m = /^Y(\d+)\.(\d+)$/.exec(channelPort(c, id) ?? '')
    const h = m && Number(m[1]) === unit ? ha[Number(m[2]) - 1] : undefined
    const ch = c.channels[id]
    if (!h || h.gc === undefined || (ch.gc === h.gc && (!h.gc || ch.gcGain === h.gcGain))) continue
    ch.gc = h.gc
    ch.gcGain = h.gc ? h.gcGain : undefined
  }
}

/** Head amp HPF cutoff of every port with HPF on: the devices' inputs (`devices`: their ids; `hz`: the cutoffs set on them) and OMNI IN. */
export function headAmpHpf(c: ConsoleState, devices: number[], hz: Record<string, number> = {}): Record<string, number> {
  const out: Record<string, number> = {}
  for (const d of devices) (c.dante.ha[d] ?? []).forEach((h, i) => h.hpf && (out[portKey(d, i + 1)] = hz[portKey(d, i + 1)] ?? HA_HPF_HZ))
  c.omniHa.forEach((h, i) => h.hpf && (out[omniInKey(i + 1)] = HA_HPF_HZ))
  return out
}
