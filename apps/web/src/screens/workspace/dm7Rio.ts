import type { SharedHa } from './rioSync'

/** What a DM7 or PM7 channel says of the head amp it takes (its gain and +48V). */
export interface Dm7Ha {
  gain: number
  phantom: boolean
}

/** Input n of Rio `unit` behind each DM7 channel (`ports`: @audiovibe/dm7 channelPorts), as [channel, input index]. */
function patched(ports: readonly (string | null)[], unit: number): [number, number][] {
  const pre = `Y${unit}.`
  const out: [number, number][] = []
  ports.forEach((p, ch) => {
    if (p?.startsWith(pre)) out.push([ch, Number(p.slice(pre.length)) - 1])
  })
  return out
}

/** The Rio's head amps as the DM7 sets them over Dante: gain and +48V of the inputs it takes; HPF and the rest stay the Rio's. */
export function dm7ToRio(channels: readonly Dm7Ha[], ports: readonly (string | null)[], unit: number, ha: readonly SharedHa[]): SharedHa[] {
  const next = ha.map((h) => ({ ...h }))
  for (const [ch, i] of patched(ports, unit)) {
    if (next[i] && channels[ch]) next[i] = { ...next[i], gain: channels[ch].gain, phantom: channels[ch].phantom }
  }
  return next
}

/** The DM7 channels a Rio's own head amps reach (a gain turned on the Rio panel), with their gain and +48V. */
export function rioToDm7(ports: readonly (string | null)[], unit: number, ha: readonly SharedHa[]): ({ ch: number } & Dm7Ha)[] {
  return patched(ports, unit).flatMap(([ch, i]) => (ha[i] ? [{ ch, gain: ha[i].gain, phantom: ha[i].phantom }] : []))
}
