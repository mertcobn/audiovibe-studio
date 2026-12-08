// Shared helpers of the MONITOR screen and its windows (RM p102-118).

import type { ConsoleState } from '../../model/console'
import { channelLabel } from '../../model/ids'
import { portButtonText, portsOfSource } from '../../model/patch'
import type { MonitorSection, MonitorSource } from '../../model/monitor'
import { clamp, FADER_TOP_STEP } from '../../model/fader'
import { useStore } from '../store'

/** Monitor settings are console memory outside the scene. */
export function editMon(fn: (m: MonitorSection) => void): void {
  useStore.getState().editMonitor((c) => fn(c.monitor))
}

export function openMonitorWindow(which: 'monitor' | 'cue' | 'osc' | 'talkback'): void {
  useStore.getState().openPopup({ kind: 'MONITOR_WIN', which, oscTab: 'out' })
}

/** Two-line text of an ASSIGN button: label and name (RM p105, p115 screenshots). */
export function assignText(c: ConsoleState, id: string): [string, string] {
  const omni = /^OMNI(\d)(\d)$/.exec(id)
  if (omni) return ['OMNI', `${omni[1]}-${omni[2]}`]
  if (id === 'PBOUT') return ['PB OUT', '']
  if (id === 'STEREO') return ['STEREO', c.channels.STL.name]
  if (id === 'MONO') return ['MONO(C)', c.channels.MONO.name]
  if (id === 'STL' || id === 'STR') return [id === 'STL' ? 'ST L' : 'ST R', c.channels[id].name]
  return [channelLabel(id).replace('MATRIX', 'MTRX'), c.channels[id].name]
}

/** A bus that feeds an effect or Premium rack input shows a rack icon (RM p105 screenshot). */
export const feedsRack = (c: ConsoleState, id: string) => portsOfSource(c.patch, id).some((p) => /^(FXIN|PRIN)/.test(p))

/** MONITOR OUT / CUE OUT PATCH button text: the first port, or "----". */
export function outPatchText(c: ConsoleState, source: string): [string, string] {
  const port = portsOfSource(c.patch, source)[0]
  if (!port) return ['----', '']
  const [a, b] = portButtonText(port)
  return [a, b]
}

/** SOURCE SELECT buttons in the order of the RM p104 screenshot. */
export const SOURCE_BUTTONS: [MonitorSource, string][] = [
  ['STEREO', 'STEREO\nL/R'],
  ['MONO', 'MONO\n(C)'],
  ['LCR', 'LCR'],
  ['OMNI12', 'OMNI\n1-2'],
  ['OMNI34', 'OMNI\n3-4'],
  ['PBOUT', 'PB OUT'],
  ['OMNI56', 'OMNI\n5-6'],
  ['OMNI78', 'OMNI\n7-8'],
  ['DEFINE', 'DEFINE'],
]

/** Fader-type levels: 8 steps per detent, 1 fine. TODO(verify) */
export const faderTurn = (v: number, d: number, fine: boolean) => clamp(v + d * (fine ? 1 : 8), 0, FADER_TOP_STEP)

