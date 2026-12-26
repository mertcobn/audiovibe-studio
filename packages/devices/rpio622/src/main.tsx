import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createRpio622State, RPIO622_JACKS, Rpio622View } from './device'

import { Rear } from './ui/Rear'

// Test page, not connected to sound: ?side=rear shows the rear panel, ?photo lights everything Yamaha's photo has lit.
const query = new URLSearchParams(location.search)
const photo = query.has('photo')
const levels = photo ? Object.fromEntries(RPIO622_JACKS.map((j) => [j.id, -20])) : {}
function Top() {
  const [state, setState] = useState(() => {
    const s = createRpio622State()
    return photo ? { ...s, ha: s.ha.map((h) => ({ ...h, phantom: true })) } : s
  })
  return <Rpio622View label="RPio622" jacks={{}} state={state} onStateChange={setState} levels={levels} photo={photo} />
}
const rear = query.get('side') === 'rear'
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ width: 'max-content' }}>{rear ? <Rear label="RPio622" photo={photo} /> : <Top />}</div>
  </StrictMode>,
)
