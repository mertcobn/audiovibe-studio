// Demo states for the test page (not part of the panel's API).
import { createRio3224DState, type RioJack, type Rio3224DState } from './device'

// The panel's band channel names (apps/web/src/domain/catalog.ts BAND_CHANNELS); copied, not
// imported, so that the Rio package does not depend on the panel.
export const BAND_CHANNELS = [
  'Kick In', 'Kick Out', 'Snare Up 1', 'Snare Up 2', 'Snare Down', 'Hi-Hat', 'Ride', 'Overheads L', 'Overheads R',
  'Crash 1', 'Crash 2', 'Tom 1', 'Tom 2', 'Tom 3', 'Bass DI', 'Bass Cab', 'Ac Gtr DI', 'Ac Gtr Mic Hi', 'Ac Gtr Mic Lo',
  'Elec Gtr 1', 'Elec Gtr 2', 'Elec Gtr 3', 'Elec Gtr 4', 'Elec Gtr 5', 'Lead Vox', 'Lead Vox Harm',
]

export interface DemoState {
  key: string
  title: string
  jacks: Record<string, RioJack>
  selected?: string
  levels?: Record<string, number>
  state?: Rio3224DState
}

const band: Record<string, RioJack> = Object.fromEntries(BAND_CHANNELS.map((to, i) => [`IN${i + 1}`, { plugged: true, to }]))
const outs: Record<string, RioJack> = {
  OUT1: { plugged: true, to: 'PA 1' },
  OUT2: { plugged: true, to: 'PA 2' },
  OUT5: { plugged: true, to: 'Wedge 2' },
  OUT9: { plugged: true, to: 'IEM 1 L' },
  OUT10: { plugged: true, to: 'IEM 1 R' },
}
const levels: Record<string, number> = {
  ...Object.fromEntries(BAND_CHANNELS.map((_, i) => [`IN${i + 1}`, [-12, -18, -30, -45, -8, -22][i % 6]])),
  IN25: -2,
  OUT1: -14, OUT2: -15, OUT5: -20, OUT9: -16, OUT10: -16,
  OUT17: -18, OUT18: -18,
}
const phantom: Rio3224DState = createRio3224DState()
for (const n of [8, 9, 17, 18, 19]) phantom.ha[n - 1].phantom = true

export const DEMO_STATES: DemoState[] = [
  { key: 'empty', title: 'Empty', jacks: {} },
  { key: 'inputs', title: 'IN1-26 plugged', jacks: band },
  { key: 'outputs', title: 'Outputs plugged', jacks: outs },
  { key: 'selected', title: 'Selected jack', jacks: { ...band, ...outs }, selected: 'IN5' },
  { key: 'leds', title: 'LEDs lit', jacks: { ...band, ...outs }, levels },
  { key: 'phantom', title: '+48V on', jacks: { ...band, ...outs }, levels, state: phantom },
]
