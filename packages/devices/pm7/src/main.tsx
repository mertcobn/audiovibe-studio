import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createPm7State, Pm7RearView, Pm7View } from './device'
import { pm7Usb } from './recorder'
import * as dante from './model/dante'
import * as rack from './model/rack'
import type { Pm7State } from './model/state'
import { pm7Meters } from './meters'
import { photoMeters, photoState } from './photo'

// Test page, not connected to sound: ?side=rear shows the rear panel, ?photo sets everything as on Yamaha's
// photo (every lamp lit) for the comparison.
const query = new URLSearchParams(location.search)
const photo = query.has('photo')
if (photo) pm7Meters.setState(photoMeters())
function Top() {
  const [state, setState] = useState(photo ? photoState : createPm7State)
  // for e2e/screen-text.mjs: changes the state as a console would be found
  if (import.meta.env.DEV) Object.assign(window, { __pm7: (change: (s: Pm7State) => void) => setState((s) => { const n = structuredClone(s); change(n); return n }), __pm7Meters: pm7Meters, __pm7Rack: rack, __pm7Dante: dante, __pm7Usb: pm7Usb })
  return <Pm7View label="PM7" jacks={{}} state={state} onStateChange={setState} />
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ width: 'max-content' }}>{query.get('side') === 'rear' ? <Pm7RearView label="PM7" jacks={{}} /> : <Top />}</div>
  </StrictMode>,
)
