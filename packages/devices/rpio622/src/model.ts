// The RPio622 as the panel's domain sees it (no React): canvas, jack names, saved settings, UNIT ID, head amps.

import type { DeviceModel } from '@audiovibe/device-kit'
import { jackName, RPIO622_CANVAS, RPIO622_REAR_CANVAS } from './layout'
import { createRpio622State, parseRpio622State, type Rpio622State } from './model/state'

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})

export const rpio622Model: DeviceModel<Rpio622State> = {
  type: 'rpio622',
  canvas: { front: { ...RPIO622_CANVAS }, rear: { ...RPIO622_REAR_CANVAS } },
  jackName,
  settings: { create: createRpio622State, parse: parseRpio622State },
  unitId: { get: (raw) => obj(raw).unitId, set: (raw, unit) => ({ ...obj(raw), unitId: unit }) },
  headAmps: true,
}

export { RPIO622_CANVAS, RPIO622_JACKS, RPIO622_REAR_CANVAS } from './layout'
export { createRpio622State, parseRpio622State, type Rpio622State } from './model/state'
