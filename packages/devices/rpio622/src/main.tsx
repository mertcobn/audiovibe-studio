import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createRpio622State, Rpio622RearView, Rpio622View } from './device'

// Test page: ?side=rear shows the rear panel (screenshots). Not connected to sound here.
function Top() {
  const [state, setState] = useState(createRpio622State)
  return <Rpio622View label="RPio622" jacks={{}} state={state} onStateChange={setState} />
}
const rear = new URLSearchParams(location.search).get('side') === 'rear'
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ width: 'max-content' }}>{rear ? <Rpio622RearView label="RPio622" jacks={{}} /> : <Top />}</div>
  </StrictMode>,
)
