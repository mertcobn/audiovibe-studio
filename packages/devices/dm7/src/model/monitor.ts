// MONITOR A / B and the 8 DEFINE sources (Yamaha DM7 Reference Manual, MONITOR screen and MONITOR SOURCE DEFINE
// screen; training video #1: "DM7 series has two Monitor buses"). Factory: DEFINE 1 = STEREO A L/R (the manual's
// figure); the other DEFINEs start empty (the manual does not give their factory contents).

import type { Draft } from 'immer'
import { MONITOR_SOURCE_IDS, type Dm7State } from './state'

export type MonitorId = 'A' | 'B'

export const monitorSel = (s: Dm7State): MonitorId => (s.monitor.sel === 'B' ? 'B' : 'A')

/** The DEFINE (0…7) monitor `m` plays. */
export const monitorSource = (s: Dm7State, m: MonitorId = monitorSel(s)): number => (m === 'B' ? s.monitor.srcB : s.monitor.srcA)

/** The sources (output ids) monitor `m` sums. */
export function monitorSources(s: Dm7State, m: MonitorId = monitorSel(s)): string[] {
  const def = s.monitor.defines[monitorSource(s, m)] ?? []
  return MONITOR_SOURCE_IDS.filter((_, k) => def[k])
}

export const monitorOut = (s: Dm7State, m: MonitorId = monitorSel(s)): boolean => (m === 'B' ? s.monitor.outB : s.monitor.out)
export const monitorLevel = (s: Dm7State, m: MonitorId = monitorSel(s)): number => (m === 'B' ? s.monitor.levelB : s.monitor.level)

export function selectMonitor(d: Draft<Dm7State>, m: MonitorId): void {
  d.monitor.sel = m
}

/** Source Select: monitor (the selected one) plays DEFINE `n`. */
export function selectDefine(d: Draft<Dm7State>, n: number): void {
  if (n < 0 || n > 7) return
  if (d.monitor.sel === 'B') d.monitor.srcB = n
  else d.monitor.srcA = n
}

/** MONITOR SOURCE DEFINE: a source button toggles it in DEFINE `n`. */
export function toggleDefineSource(d: Draft<Dm7State>, n: number, id: string): void {
  const k = MONITOR_SOURCE_IDS.indexOf(id)
  const def = d.monitor.defines[n]
  if (k >= 0 && def) def[k] = !def[k]
}

/** Clear All: DEFINE `n` sums nothing. */
export function clearDefine(d: Draft<Dm7State>, n: number): void {
  const def = d.monitor.defines[n]
  if (def) def.fill(false)
}

/** Out Mode as the screen names it, and the one after it (RM p.227). */
export const OUT_MODES: [string, string][] = [['LCR', 'LCR'], ['DOWNMIX', 'LR + C DOWNMIX'], ['MONO', 'MONO']]

export function toggleMonitorOut(d: Draft<Dm7State>, m: MonitorId = monitorSel(d as Dm7State)): void {
  if (m === 'B') d.monitor.outB = !d.monitor.outB
  else d.monitor.out = !d.monitor.out
}

export function stepMonitorLevel(d: Draft<Dm7State>, n: number, m: MonitorId = monitorSel(d as Dm7State)): void {
  const clamp = (v: number) => Math.min(10, Math.max(-96, v + n))
  if (m === 'B') d.monitor.levelB = clamp(d.monitor.levelB)
  else d.monitor.level = clamp(d.monitor.level)
}

/** Talk Groups (RM p.243): group `g` becomes the one whose assign the screen shows and TALKBACK plays into; the old one keeps its own. */
export function selectTalkGroup(d: Draft<Dm7State>, g: number): void {
  const t = d.monitor.talkback
  if (g < 0 || g >= t.groups.length || g === t.group) return
  t.groups[t.group] = { mixes: [...t.mixes], mtx: [...t.mtx], st: t.st, stb: t.stb }
  const next = t.groups[g]
  Object.assign(t, { group: g, mixes: [...next.mixes], mtx: [...next.mtx], st: next.st, stb: next.stb })
}
export function clearTalkAssign(d: Draft<Dm7State>): void {
  const t = d.monitor.talkback
  t.mixes.fill(false)
  t.mtx.fill(false)
  Object.assign(t, { st: false, stb: false })
}
/** GC on remembers the A.Gain it keeps the level of. */
export function toggleTalkGc(d: Draft<Dm7State>, which: 'talkback' | 'comm'): void {
  const t = d.monitor[which]
  t.gc = !t.gc
  t.gcRef = t.gain
}
export function clearOsc(d: Draft<Dm7State>): void {
  const o = d.monitor.osc
  for (const l of [o.mixes, o.mtx, o.chs]) l.fill(false)
  Object.assign(o, { st: false, stb: false, mon: false })
}
