import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { RIO3224D2_CANVAS as RIO3224D_CANVAS, Rio3224D2RearView as RioRearView, Rio3224D2View as RioView } from './device'
import { DEMO_STATES } from './demo'
import { createRio3224D2State } from './model/state'
import './demo.css'

// Test page: pick a state, front / rear. ?state=<key>&side=rear opens one directly (screenshots).
// The display and buttons work: ← → are DEC / INC, Enter is the encoder switch, ↑ ↓ turn it.
function Demo() {
  const q = new URLSearchParams(location.search)
  const [key, setKey] = useState(q.get('state') ?? 'empty')
  const [rear, setRear] = useState(q.get('side') === 'rear')
  const [clicked, setClicked] = useState<string | null>(null)
  const st = DEMO_STATES.find((s) => s.key === key) ?? DEMO_STATES[0]
  const [selected, setSelected] = useState<string | null>(st.selected ?? null)
  useEffect(() => setSelected(st.selected ?? null), [st])
  const [dev, setDev] = useState(() => (st.device ?? createRio3224D2State)())
  useEffect(() => setDev((st.device ?? createRio3224D2State)()), [st])

  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const fit = () => box.current && setScale(Math.min(1, box.current.clientWidth / RIO3224D_CANVAS.width))
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])

  return (
    <div className="demo">
      <header className="demo-bar">
        {DEMO_STATES.map((s) => (
          <button key={s.key} className={s.key === key ? 'on' : ''} onClick={() => setKey(s.key)}>
            {s.title}
          </button>
        ))}
        <span className="demo-gap" />
        <button className={rear ? 'on' : ''} onClick={() => setRear(!rear)}>
          {rear ? 'Rear' : 'Front'}
        </button>
        <span className="demo-out">{clicked ? `onJack("${clicked}")` : ''}</span>
      </header>
      <div className="demo-stage" ref={box}>
        <div style={{ width: RIO3224D_CANVAS.width * scale, height: RIO3224D_CANVAS.height * scale }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
            {rear ? (
              <RioRearView label="Sahne Rio" />
            ) : (
              <RioView
                label="Sahne Rio"
                jacks={st.jacks}
                selected={selected}
                levels={st.levels}
                state={dev}
                onStateChange={setDev}
                onJack={(id) => {
                  setClicked(id)
                  setSelected(id)
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
)
