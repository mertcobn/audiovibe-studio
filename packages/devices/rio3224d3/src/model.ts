// The Rio3224-D3 as the panel's domain sees it (no React): canvas, jack names, its saved settings, its
// UNIT ID (SETUP menu: `setup.unitId`) and the head amps it shares with the mixer.

import type { DeviceModel } from '@audiovibe/device-kit'
import { CANVAS, jackName, REAR_CANVAS } from './layout'
import { HPF_FREQS, createRio3224D3State, parseRio3224D3State, type Rio3224D3State } from './model/state'

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
const canvas = { width: CANVAS.width, height: CANVAS.height }

export const rio3224d3Model: DeviceModel<Rio3224D3State> = {
  type: 'rio3224d3',
  canvas: { front: canvas, rear: { width: REAR_CANVAS.width, height: REAR_CANVAS.height } },
  jackName,
  settings: { create: createRio3224D3State, parse: parseRio3224D3State },
  unitId: {
    get: (raw) => obj(obj(raw).setup).unitId,
    set: (raw, unit) => ({ ...obj(raw), setup: { ...obj(obj(raw).setup), unitId: unit } }),
  },
  headAmps: true,
  haHpfHz: (s) => s.ha.map((h) => HPF_FREQS[h.hpfFreq]),
}
