// The Rio1608-D, Ri8-D and Ro8-D as devices of audiovibe studio (spec §15): their front and rear panels at their
// natural size. The panel scales them into the tab and owns the cables.

import type { DeviceViews } from '@audiovibe/device-kit'
import { createElement } from 'react'
import { FrontPanel } from './ui/FrontPanel'
import { RearPanel } from './ui/RearPanel'
import type { RioDType } from './layout'
import type { RioDState } from './model'
import '@audiovibe/device-kit/rio.css'

const views = (type: RioDType): DeviceViews<RioDState> => ({
  View: (props) => createElement(FrontPanel, { ...props, type }),
  RearView: ({ label }) => createElement(RearPanel, { label, type }),
})

export const rio1608dViews = views('rio1608d')
export const ri8dViews = views('ri8d')
export const ro8dViews = views('ro8d')

export { ri8dModel, rio1608dModel, ro8dModel, type RioDState } from './model'
