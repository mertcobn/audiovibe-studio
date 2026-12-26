// What a channel plays and what a rear output carries once the User In / User Out patches (firmware 4)
// and the XLR out blocks are followed.

import { AUXES, CHANNELS, type X32State } from './state'

/** The input strip k plays: 'IN5', 'AUXIN2', 'USBL'… ('off' and inputs the site has no plug for: silent). */
export function inputOf(s: X32State, k: number): string {
  const v = s.strips[k].source
  const u = /^UIN(\d+)$/.exec(v)
  return u ? s.routing.userIn[Number(u[1]) - 1] ?? 'off' : v
}

/** The strip that keeps the head amp (gain, 48V) of what strip k plays: IN n is ch n's, AUX IN n aux n's. */
export function headAmp(s: X32State, k: number): number {
  const m = /^(IN|AUXIN)(\d+)$/.exec(inputOf(s, k))
  if (!m) return k
  const n = Number(m[2])
  return m[1] === 'IN' ? Math.min(CHANNELS, n) - 1 : CHANNELS + Math.min(AUXES, n) - 1
}

/** What rear jack j (0-15 OUT 1-16, 16-21 AUX OUT, 22-23 MONITOR) carries: another output's signal, an
 * input straight through, a P16 output's source, or nothing. */
export type JackPatch = { out: number } | { input: string } | { src: string; tap: string } | null

export function jackPatch(s: X32State, j: number): JackPatch {
  if (j >= 16) return { out: j }
  const block = s.routing.xlr[j >> 2]
  if (block.startsWith('Local')) return { out: j }
  const u = /^User (\d+)-/.exec(block)
  if (!u) return null
  const v = s.routing.userOut[Number(u[1]) - 1 + (j % 4)] ?? 'off'
  const out = /^(OUT|AUXOUT)(\d+)$/.exec(v)
  if (out) return { out: Number(out[2]) - 1 + (out[1] === 'OUT' ? 0 : 16) }
  const p16 = /^P16-(\d+)$/.exec(v)
  if (p16) return { src: s.routing.p16[Number(p16[1]) - 1], tap: s.routing.p16Tap[Number(p16[1]) - 1] }
  if (v === 'monL' || v === 'monR') return { out: v === 'monL' ? 22 : 23 }
  return /^(IN|AUXIN)\d+$/.test(v) ? { input: v } : null
}
