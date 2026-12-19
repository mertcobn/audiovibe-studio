import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Dm7RearView, Dm7View } from './device'

// Test page: ?side=rear shows the rear panel (screenshots). Not connected to sound here.
const rear = new URLSearchParams(location.search).get('side') === 'rear'
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ background: '#e9e9ea', padding: 20, width: 'max-content' }}>
      {rear ? <Dm7RearView label="DM7" jacks={{}} /> : <Dm7View label="DM7" jacks={{}} />}
    </div>
  </StrictMode>,
)
