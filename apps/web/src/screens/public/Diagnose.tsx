import { useState } from 'react'
import { Link } from 'react-router'
import { authLogLines, clearAuthLog } from '../../state/authLog'
import { Button } from '../../ui/Button'

/** Geçici tanı sayfası (giriş neden kalmıyor). Teknik kayıt; çevrilmez. */
export function Diagnose() {
  const [lines, setLines] = useState(authLogLines)
  const text = lines.join('\n')
  return (
    <div className="mx-auto grid max-w-5xl gap-4 p-6">
      <div className="flex items-center gap-3">
        <Link to="/" className="font-mono text-lg font-medium">audiovibe</Link>
        <Button variant="primary" onClick={() => void navigator.clipboard?.writeText(text)}>Kopyala</Button>
        <Button onClick={() => { clearAuthLog(); setLines([]) }}>Temizle</Button>
      </div>
      <pre className="overflow-auto whitespace-pre-wrap rounded-md border border-border bg-card p-4 font-mono text-xs">{text}</pre>
    </div>
  )
}
