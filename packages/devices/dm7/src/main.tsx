import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createDm7State, Dm7CtlRearView, Dm7CtlView, Dm7RearView, Dm7View } from './device'

// Test page: ?side=rear shows the rear panel, ?side=ctl the DM7 Control (screenshots). Not connected to sound here.
// the photo's console: every fader at 0 dB
const photo = createDm7State()
for (const f of [...photo.channels, ...photo.mixes, photo.stereo, photo.mono]) f.fader = 0
import { setDm7Control } from './live'
const side = new URLSearchParams(location.search).get('side')
if (side === 'ctl' || side === 'sidecar') setDm7Control(true)
function Top() {
  const [state, setState] = useState(photo)
  // test page only: the screen audit (e2e) sets ui fields directly
  if (import.meta.env.DEV) Object.assign(window, { __dm7: { setUi: (ui: Partial<typeof photo.ui>) => setState((s) => ({ ...s, ui: { ...s.ui, ...ui } })) } })
  return side === 'ctl' ? <Dm7CtlView label="DM7 Control" jacks={{}} state={state} onStateChange={setState} /> : <Dm7View label="DM7" sidecar={side === 'sidecar'} jacks={{}} state={state} onStateChange={setState} />
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ background: '#2b2c30', padding: 0, width: 'max-content' }}>
      {side === 'ctlrear' ? <Dm7CtlRearView label="DM7 Control" /> : side === 'rear' ? <Dm7RearView label="DM7" jacks={{}} /> : <Top />}
    </div>
  </StrictMode>,
)
