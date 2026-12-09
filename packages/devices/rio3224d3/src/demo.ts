// Demo states for the test page (not part of the panel's API).
import type { RioJack } from './device'
import { createRio3224D3State, type Rio3224D3State } from './model/state'

export interface DemoState {
  key: string
  title: string
  jacks: Record<string, RioJack>
  selected?: string
  levels?: Record<string, number>
  /** Starting settings (the view keeps changes made on its front panel). */
  device?: () => Rio3224D3State
}

const band: Record<string, RioJack> = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`IN${i + 1}`, { plugged: true }]))
const outs: Record<string, RioJack> = Object.fromEntries(['OUT1', 'OUT2', 'OUT5', 'OUT9', 'OUT10'].map((id) => [id, { plugged: true }]))
const levels: Record<string, number> = {
  ...Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`IN${i + 1}`, [-12, -18, -30, -45, -8, -22][i % 6]])),
  IN25: -2,
  OUT1: -14, OUT2: -15, OUT5: -20, OUT9: -16, OUT10: -16,
  OUT17: -18, OUT18: -18,
}
const phantom = (): Rio3224D3State => {
  const s = createRio3224D3State()
  s.active48v = true
  for (const i of [7, 8, 16, 17, 18]) s.ha[i].phantom = true
  s.ha.forEach((h, i) => (h.gain = i < 26 ? [30, 24, 38, 18, 44, 12][i % 6] : -6))
  return s
}

export const DEMO_STATES: DemoState[] = [
  { key: 'empty', title: 'Empty', jacks: {} },
  { key: 'inputs', title: 'IN1-26 plugged', jacks: band },
  { key: 'outputs', title: 'Outputs plugged', jacks: outs },
  { key: 'selected', title: 'Selected jack', jacks: { ...band, ...outs }, selected: 'IN5' },
  { key: 'leds', title: 'LEDs lit', jacks: { ...band, ...outs }, levels },
  { key: 'phantom', title: '+48V on', jacks: { ...band, ...outs }, levels, device: phantom },
  { key: 'active-off', title: '+48V ACTIVE off', jacks: { ...band, ...outs }, levels, device: () => ({ ...phantom(), active48v: false }) },
  { key: 'off', title: 'Power off', jacks: { ...band, ...outs }, levels, device: () => ({ ...phantom(), power: false }) },
]
