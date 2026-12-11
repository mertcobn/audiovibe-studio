import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SPLITTER32_CANVAS, Splitter32RearView, Splitter32View } from './device'

// Test page: front / rear. ?side=rear opens the rear directly.
function Demo() {
  const [rear, setRear] = useState(new URLSearchParams(location.search).get('side') === 'rear')
  const [selected, setSelected] = useState<string | null>(null)
  const jacks = { IN1: { plugged: true }, IN2: { plugged: true }, A1: { plugged: true }, B1: { plugged: true } }
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const fit = () => box.current && setScale(Math.min(1, box.current.clientWidth / SPLITTER32_CANVAS.width))
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  const View = rear ? Splitter32RearView : Splitter32View
  return (
    <div ref={box} style={{ background: '#2a2a2c', minHeight: '100vh' }}>
      <button onClick={() => setRear(!rear)}>{rear ? 'Rear' : 'Front'}</button>
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        <View label="FOH splitter" jacks={jacks} selected={selected} onJack={setSelected} />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
)
