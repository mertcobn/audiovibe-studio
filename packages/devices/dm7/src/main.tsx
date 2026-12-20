import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createDm7State, Dm7RearView, Dm7View } from './device'

// Test page: ?side=rear shows the rear panel (screenshots). Not connected to sound here.
// the photo's console: every fader at 0 dB
const photo = createDm7State()
for (const f of [...photo.channels, ...photo.mixes, photo.stereo, photo.mono]) f.fader = 0
function Top() {
  const [state, setState] = useState(photo)
  // test page only: the screen audit (e2e) sets ui fields directly
  if (import.meta.env.DEV) Object.assign(window, { __dm7: { setUi: (ui: Partial<typeof photo.ui>) => setState((s) => ({ ...s, ui: { ...s.ui, ...ui } })) } })
  return <Dm7View label="DM7" jacks={{}} state={state} onStateChange={setState} />
}
const rear = new URLSearchParams(location.search).get('side') === 'rear'
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ background: '#2b2c30', padding: 0, width: 'max-content' }}>
      {rear ? <Dm7RearView label="DM7" jacks={{}} /> : <Top />}
    </div>
  </StrictMode>,
)
