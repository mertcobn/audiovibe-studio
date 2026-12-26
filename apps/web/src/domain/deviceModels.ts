// The devices with a project of their own (packages/devices/<slug>), as the panel's rules see them:
// pure models, no React (spec §15, docs/device-contract.md). Their views: screens/workspace/deviceViews.ts.
// A new device: add its model here and its views there.

import type { DeviceModel } from '@audiovibe/device-kit'
import { rio3224dModel } from '@audiovibe/rio3224d/model'
import { rio3224d2Model } from '@audiovibe/rio3224d2/model'
import { rio3224d3Model } from '@audiovibe/rio3224d3/model'
import { ri8dModel, rio1608dModel, ro8dModel } from '@audiovibe/riod/model'
import { splitter32Model } from '@audiovibe/splitter32/model'
import { X32_JACKS, x32Model } from '@audiovibe/x32/model'
import { DM7_JACKS, dm7Model } from '@audiovibe/dm7/model'
import { RPIO622_JACKS, rpio622Model } from '@audiovibe/rpio622/model'
import { PM7_JACKS, pm7Model } from '@audiovibe/pm7/model'

const MODELS: DeviceModel[] = [rio3224dModel, rio3224d2Model, rio3224d3Model, rio1608dModel, ri8dModel, ro8dModel, x32Model as DeviceModel, dm7Model as DeviceModel, pm7Model as DeviceModel, rpio622Model as DeviceModel, splitter32Model as DeviceModel]

const byType = new Map(MODELS.map((m) => [m.type, m]))

/** The device's model, or undefined for a type without its own project (or an unknown one). */
export function deviceModel(type: string): DeviceModel | undefined {
  return byType.get(type)
}

/** The Rio models by type, for the catalog. */
export const RIO_MODELS = { '': rio3224dModel, '2': rio3224d2Model, '3': rio3224d3Model } as const

/** The smaller racks of the Rio3224-D's generation (packages/devices/riod). */
export const RIOD_MODELS = { rio1608d: rio1608dModel, ri8d: ri8dModel, ro8d: ro8dModel } as const

/** The X32 for the catalog: its drawings and rear-panel jacks. */
export const X32 = { model: x32Model, jacks: X32_JACKS } as const

/** The DM7 for the catalog: its drawings and rear-panel jacks. */
export const DM7 = { model: dm7Model, jacks: DM7_JACKS } as const

/** The PM7 for the catalog: its drawings and rear-panel jacks. */
export const PM7 = { model: pm7Model, jacks: PM7_JACKS } as const

/** The RPio622 (the PM7's I/O rack) for the catalog: its drawings and jacks. */
export const RPIO622 = { model: rpio622Model, jacks: RPIO622_JACKS } as const

/** The Analog splitter 32 for the catalog: its drawings. */
export const SPLITTER32 = splitter32Model
