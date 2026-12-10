import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { X32RearView, X32View, loadX32 } from './device'
import { startupState } from './model/startup'

// Test page: ?side=rear shows the rear panel (screenshots). The console is not connected to sound here.
loadX32('x32-1', startupState('lineCheck'))
const rear = new URLSearchParams(location.search).get('side') === 'rear'
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ background: '#e9e9ea', padding: 20, width: 'max-content' }}>
      {rear ? <X32RearView label="X32" jacks={{ IN1: { plugged: true }, OUT15: { plugged: true } }} selected="IN2" onJack={() => {}} /> : <X32View label="X32" jacks={{}} />}
    </div>
  </StrictMode>,
)
