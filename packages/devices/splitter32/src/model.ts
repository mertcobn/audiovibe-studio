// The Analog splitter 32 as the panel's domain sees it (no React): canvas, jack names, its saved
// settings (GND LIFT of each B output).

import type { DeviceModel } from '@audiovibe/device-kit'
import { CANVAS, jackName } from './layout'
import { createSplitter32State, parseSplitter32State, type Splitter32State } from './state'

const canvas = { width: CANVAS.width, height: CANVAS.height }

export const splitter32Model: DeviceModel<Splitter32State> = {
  type: 'splitter32',
  canvas: { front: canvas, rear: canvas },
  jackName,
  settings: { create: createSplitter32State, parse: parseSplitter32State },
}
