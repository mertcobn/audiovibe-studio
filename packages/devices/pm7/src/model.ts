// The PM7 as the panel's domain sees it (no React): canvas, jack names and its saved settings.
// Its own head amps are its OMNI IN 1-8; an RPio622 or a Rio keeps its own.

import type { DeviceModel } from '@audiovibe/device-kit'
import { jackName, PM7_CANVAS, PM7_REAR_CANVAS } from './layout'
import { createPm7State, parsePm7State, type Pm7State } from './model/state'

export const pm7Model: DeviceModel<Pm7State> = {
  type: 'pm7',
  canvas: { front: { ...PM7_CANVAS }, rear: { ...PM7_REAR_CANVAS } },
  jackName,
  settings: { create: createPm7State, parse: parsePm7State },
}

export { OUTPUT_JACKS, PM7_CANVAS, PM7_JACKS, PM7_REAR_CANVAS } from './layout'
export { createPm7State, parsePm7State, type Pm7State } from './model/state'
export { repatch } from './model/repatch'
