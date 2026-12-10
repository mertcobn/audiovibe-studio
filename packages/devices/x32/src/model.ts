// The X32 as the panel's domain sees it (no React): canvas, jack names and its saved settings.
// No UNIT ID and no shared head amps: its preamps are its own (no stage box, spec 2026-12-11).

import type { DeviceModel } from '@audiovibe/device-kit'
import { X32_CANVAS, X32_REAR_CANVAS, jackName } from './layout'
import { createX32State, parseX32State, type X32State } from './model/state'

export const x32Model: DeviceModel<X32State> = {
  type: 'x32',
  canvas: { front: { ...X32_CANVAS }, rear: { ...X32_REAR_CANVAS } },
  jackName,
  settings: { create: createX32State, parse: parseX32State },
}

export { X32_JACKS, OUTPUT_JACKS, X32_CANVAS, X32_REAR_CANVAS } from './layout'
export { createX32State, parseX32State, type X32State } from './model/state'
