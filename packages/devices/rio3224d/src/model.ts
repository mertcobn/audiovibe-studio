// The Rio3224-D as the panel's domain sees it (no React): canvas, jack names, its saved settings
// (switches, and the head amps it shares with the mixer) and where its UNIT ID lives (`unitId`).

import type { DeviceModel } from '@audiovibe/device-kit'
import { CANVAS, jackName, REAR_CANVAS } from './layout'
import { createRio3224DState, parseRio3224DState, type Rio3224DState } from './state'

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
const canvas = { width: CANVAS.width, height: CANVAS.height }

export const rio3224dModel: DeviceModel<Rio3224DState> = {
  type: 'rio3224d',
  canvas: { front: canvas, rear: { width: REAR_CANVAS.width, height: REAR_CANVAS.height } },
  jackName,
  settings: { create: () => createRio3224DState(), parse: (raw) => parseRio3224DState(raw) },
  unitId: {
    get: (raw) => obj(raw).unitId,
    set: (raw, unit) => ({ ...obj(raw), unitId: unit }),
  },
  headAmps: true,
}
