// CASCADE window (RM p220-222): cascade IN/OUT patch of every bus to slot ports, CASCADE LINK MODE
// and CASCADE COMM PORT. No second console is connected (decision 22): the settings are kept only.

import { MATRIX_IDS, MIX_IDS } from './ids'

/** MIX 1-24, MATRIX 1-8, STEREO L/R, MONO, CUE L/R (RM p221 1). */
export const CASCADE_BUSES = [...MIX_IDS, ...MATRIX_IDS, 'STL', 'STR', 'MONO', 'CUEL', 'CUER']

export interface CascadeSetup {
  /** Bus → slot port ("SLOT1-1"), or null. */
  inPatch: Record<string, string | null>
  outPatch: Record<string, string | null>
  linkMode: 'OFF' | 'CUE' | 'ALL'
  commPort: 'NONE' | 'MIDI' | 'SLOT1'
}

/** Factory: nothing patched, OFF, NONE (RM p221 screenshot). */
export function createCascade(): CascadeSetup {
  const none = () => Object.fromEntries(CASCADE_BUSES.map((b) => [b, null]))
  return { inPatch: none(), outPatch: none(), linkMode: 'OFF', commPort: 'NONE' }
}

/** IN patch: one input port may feed several buses (RM p222 NOTE). Pressing the patched port again unpatches. */
export function setCascadeIn(c: CascadeSetup, bus: string, port: string): void {
  c.inPatch[bus] = c.inPatch[bus] === port ? null : port
}

/** OUT patch: one output port carries one bus; a port already in use is taken from its bus (RM p221 NOTE). */
export function setCascadeOut(c: CascadeSetup, bus: string, port: string): void {
  if (c.outPatch[bus] === port) {
    c.outPatch[bus] = null
    return
  }
  for (const b of CASCADE_BUSES) if (c.outPatch[b] === port) c.outPatch[b] = null
  c.outPatch[bus] = port
}

export function cascadeBusName(bus: string): string {
  if (bus.startsWith('MTRX')) return `MATRIX ${bus.slice(4)}`
  if (bus.startsWith('MIX')) return `MIX ${bus.slice(3)}`
  return { STL: 'STEREO L', STR: 'STEREO R', MONO: 'MONO', CUEL: 'CUE L', CUER: 'CUE R' }[bus] ?? bus
}
