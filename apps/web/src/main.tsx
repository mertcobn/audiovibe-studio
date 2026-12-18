import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import './i18n'
import App from './App'
import { reloadOnce } from './chunkReload'
import { bootSnapshot } from './state/authLog'

bootSnapshot(window.location.pathname)

// Eski sayfa yeni yayında olmayan bir parçayı önceden yüklemeye çalışırsa bir kez yenile.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnce()) event.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
