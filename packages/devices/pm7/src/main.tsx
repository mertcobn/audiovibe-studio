import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createPm7State, Pm7RearView, Pm7View } from './device'
import { pm7Meters } from './meters'
import { photoMeters, photoState } from './photo'

// Test page, not connected to sound: ?side=rear shows the rear panel, ?photo sets everything as on Yamaha's
// photo (every lamp lit) for the comparison.
const query = new URLSearchParams(location.search)
const photo = query.has('photo')
if (photo) pm7Meters.setState(photoMeters())
function Top() {
  const [state, setState] = useState(photo ? photoState : createPm7State)
  return <Pm7View label="PM7" jacks={{}} state={state} onStateChange={setState} />
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ width: 'max-content' }}>{query.get('side') === 'rear' ? <Pm7RearView label="PM7" jacks={{}} /> : <Top />}</div>
  </StrictMode>,
)
