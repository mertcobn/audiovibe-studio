// The Rio1608-D, Ri8-D and Ro8-D as the panel's domain sees them (no React). They remember what the Rio3224-D of the
// same generation does (switches, UNIT ID, the head amps the console sets), with their own number of inputs.

import type { DeviceModel } from '@audiovibe/device-kit'
import { rio3224dModel } from '@audiovibe/rio3224d/model'
import { createRio3224DState, parseRio3224DState, type Rio3224DState } from '@audiovibe/rio3224d/state'
import { CANVAS, inputsOf, jackName, REAR_CANVAS, type RioDType } from './layout'

export type RioDState = Rio3224DState

const model = (type: RioDType): DeviceModel<RioDState> => ({
  type,
  canvas: { front: CANVAS[type], rear: REAR_CANVAS[type] },
  jackName: jackName(type),
  settings: { create: () => createRio3224DState(inputsOf(type)), parse: (raw) => parseRio3224DState(raw, inputsOf(type)) },
  unitId: rio3224dModel.unitId,
  ...(inputsOf(type) > 0 && { headAmps: true as const }),
})

export const rio1608dModel = model('rio1608d')
export const ri8dModel = model('ri8d')
export const ro8dModel = model('ro8d')
