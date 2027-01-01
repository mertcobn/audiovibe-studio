// The views of the devices with a project of their own (packages/devices/<slug>), by catalog type.
// Their models: domain/deviceModels.ts. Loaded lazily with the device tab.

import type { DeviceViews } from '@audiovibe/device-kit'
import { rio3224dViews } from '@audiovibe/rio3224d'
import { rio3224d2Views } from '@audiovibe/rio3224d2'
import { rio3224d3Views } from '@audiovibe/rio3224d3'
import { splitter32Views } from '@audiovibe/splitter32'
import { x32Views } from '@audiovibe/x32'
import { Dm7CtlRearView, Dm7CtlView, dm7Views } from '@audiovibe/dm7'
import { pm7Views } from '@audiovibe/pm7'
import { rpio622Views } from '@audiovibe/rpio622'

// oxlint-disable-next-line no-explicit-any
const VIEWS: Record<string, DeviceViews<any>> = {
  rio3224d: rio3224dViews,
  rio3224d2: rio3224d2Views,
  rio3224d3: rio3224d3Views,
  x32: x32Views,
  dm7: dm7Views,
  dm7ctl: { View: Dm7CtlView, RearView: Dm7CtlRearView },
  pm7: pm7Views,
  rpio622: rpio622Views,
  splitter32: splitter32Views,
}

export function deviceViews(type: string): DeviceViews<unknown> | undefined {
  return VIEWS[type]
}
