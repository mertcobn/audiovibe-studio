import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createDm7State, Dm7RearView, Dm7View } from './device'

// Test page: ?side=rear shows the rear panel (screenshots). Not connected to sound here.
// the photo's console: every fader at 0 dB
const photo = createDm7State()
for (const f of [...photo.channels, ...photo.mixes, photo.stereo, photo.mono]) f.fader = 0
const rear = new URLSearchParams(location.search).get('side') === 'rear'
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ background: '#e9e9ea', padding: 0, width: 'max-content' }}>
      {rear ? <Dm7RearView label="DM7" jacks={{}} /> : <Dm7View label="DM7" jacks={{}} state={photo} />}
    </div>
  </StrictMode>,
)
