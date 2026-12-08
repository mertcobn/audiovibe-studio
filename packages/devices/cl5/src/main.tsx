import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './ui/standalone.css'
import { setAudioBase } from './audio/engine'
import { startAudio } from './ui/audioBridge'

// The CL5's own page: the source tracks are its own (public/audio), the speakers play PHONES
setAudioBase(`${import.meta.env.BASE_URL}audio/`)
startAudio()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
