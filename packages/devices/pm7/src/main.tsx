import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createPm7State, Pm7RearView, Pm7View } from './device'

// Test page: ?side=rear shows the rear panel (screenshots). Not connected to sound here.
function Top() {
  const [state, setState] = useState(createPm7State)
  return <Pm7View label="PM7" jacks={{}} state={state} onStateChange={setState} />
}
const rear = new URLSearchParams(location.search).get('side') === 'rear'
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ width: 'max-content' }}>{rear ? <Pm7RearView label="PM7" jacks={{}} /> : <Top />}</div>
  </StrictMode>,
)
