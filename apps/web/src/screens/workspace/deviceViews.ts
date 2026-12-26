// The views of the devices with a project of their own (packages/devices/<slug>), by catalog type.
// Their models: domain/deviceModels.ts. Loaded lazily with the device tab.

import type { DeviceViews } from '@audiovibe/device-kit'
import { rio3224dViews } from '@audiovibe/rio3224d'
import { rio3224d2Views } from '@audiovibe/rio3224d2'
import { rio3224d3Views } from '@audiovibe/rio3224d3'
import { ri8dViews, rio1608dViews, ro8dViews } from '@audiovibe/riod'
import { splitter32Views } from '@audiovibe/splitter32'
import { x32Views } from '@audiovibe/x32'
import { dm7Views } from '@audiovibe/dm7'
import { pm7Views } from '@audiovibe/pm7'
import { rpio622Views } from '@audiovibe/rpio622'

// oxlint-disable-next-line no-explicit-any
const VIEWS: Record<string, DeviceViews<any>> = {
  rio3224d: rio3224dViews,
  rio3224d2: rio3224d2Views,
  rio3224d3: rio3224d3Views,
  rio1608d: rio1608dViews,
  ri8d: ri8dViews,
  ro8d: ro8dViews,
  x32: x32Views,
  dm7: dm7Views,
  pm7: pm7Views,
  rpio622: rpio622Views,
  splitter32: splitter32Views,
}

export function deviceViews(type: string): DeviceViews<unknown> | undefined {
  return VIEWS[type]
}
