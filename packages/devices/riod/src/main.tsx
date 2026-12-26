import { createElement, StrictMode, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import type { DeviceViewProps } from '@audiovibe/device-kit'
import { ri8dViews, rio1608dViews, ro8dViews, type RioDState } from './device'

// Test page: every unit, front and rear, at its natural size.
const views = { rio1608d: rio1608dViews, ri8d: ri8dViews, ro8d: ro8dViews }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {Object.entries(views).flatMap(([type, v]) => [
      <div key={type} id={type}>{createElement(v.View as ComponentType<DeviceViewProps<RioDState>>, { label: type, jacks: {} })}</div>,
      <div key={`${type}-rear`} id={`${type}-rear`}>{createElement(v.RearView as ComponentType<DeviceViewProps<RioDState>>, { label: type, jacks: {} })}</div>,
    ])}
  </StrictMode>,
)
