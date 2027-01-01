// The DM7 as the panel's domain sees it (no React): canvas, jack names and its saved settings.
// Its own head amps are its INPUT 1-32; a Rio over Dante keeps its own (headAmps on the Rio).

import type { DeviceModel } from '@audiovibe/device-kit'
import { CTL_CANVAS, CTL_REAR_CANVAS, DM7_CANVAS, DM7_REAR_CANVAS, jackName } from './layout'
import { createDm7State, parseDm7State, type Dm7State } from './model/state'

export const dm7Model: DeviceModel<Dm7State> = {
  type: 'dm7',
  canvas: { front: { ...DM7_CANVAS }, rear: { ...DM7_REAR_CANVAS } },
  jackName,
  settings: { create: createDm7State, parse: parseDm7State },
}

/** The DM7 Control: a surface of the DM7 (its settings live in the DM7's own state, `ctl`). No audio jacks. */
export const dm7ctlModel: DeviceModel = { type: 'dm7ctl', canvas: { front: { ...CTL_CANVAS }, rear: { ...CTL_REAR_CANVAS } }, jackName: (id) => id }

export { DM7_SIDECAR_WIDTH } from './layout'
export { DM7_JACKS, OUTPUT_JACKS, DM7_CANVAS, DM7_REAR_CANVAS } from './layout'
export { createDm7State, parseDm7State, type Dm7State } from './model/state'
