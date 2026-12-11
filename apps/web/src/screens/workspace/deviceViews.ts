// The views of the devices with a project of their own (packages/devices/<slug>), by catalog type.
// Their models: domain/deviceModels.ts. Loaded lazily with the device tab.

import type { DeviceViews } from '@audiovibe/device-kit'
import { rio3224dViews } from '@audiovibe/rio3224d'
import { rio3224d2Views } from '@audiovibe/rio3224d2'
import { rio3224d3Views } from '@audiovibe/rio3224d3'
import { splitter32Views } from '@audiovibe/splitter32'
import { x32Views } from '@audiovibe/x32'

// oxlint-disable-next-line no-explicit-any
const VIEWS: Record<string, DeviceViews<any>> = {
  rio3224d: rio3224dViews,
  rio3224d2: rio3224d2Views,
  rio3224d3: rio3224d3Views,
  x32: x32Views,
  splitter32: splitter32Views,
}

export function deviceViews(type: string): DeviceViews<unknown> | undefined {
  return VIEWS[type]
}
