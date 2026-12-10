// The Rio3224-D as the panel's domain sees it (no React): canvas, jack names, where its UNIT ID lives.
// It keeps no settings of its own: the mixer sets it; the UNIT ID (a rotary switch) is `unitId` in its
// saved data.

import type { DeviceModel } from '@audiovibe/device-kit'
import { CANVAS, jackName } from './layout'

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
const canvas = { width: CANVAS.width, height: CANVAS.height }

export const rio3224dModel: DeviceModel<never> = {
  type: 'rio3224d',
  canvas: { front: canvas, rear: canvas },
  jackName,
  unitId: {
    get: (raw) => obj(raw).unitId,
    set: (raw, unit) => ({ ...obj(raw), unitId: unit }),
  },
}
