import { useCallback, useEffect, useState } from 'react'
import type { UserProfile } from './profile'

/**
 * Oturum. Panel yalnızca giriş yapınca açılır; misafir kullanıcı yok (Mert, 8 Aralık 2026).
 * Plan 2'de 'signed-in' Supabase + Google oturumundan gelir ve 'preview' kalkar.
 * 'preview': Google girişi bağlanana kadar ekranları denemek için geçici durum (yalnızca bu sekmede).
 */
export type SessionStatus = 'signed-out' | 'preview' | 'signed-in'

const KEY = 'av.preview'
const EVENT = 'av-session-change'

function readStatus(): SessionStatus {
  try {
    return sessionStorage.getItem(KEY) === '1' ? 'preview' : 'signed-out'
  } catch {
    return 'signed-out'
  }
}

function writePreview(on: boolean) {
  try {
    if (on) sessionStorage.setItem(KEY, '1')
    else sessionStorage.removeItem(KEY)
  } catch {
    // Depolama yoksa önizleme yalnızca bu sayfa açıkken sürer.
  }
}

let memoryStatus: SessionStatus | null = null

export function useSession(): { status: SessionStatus; profile: UserProfile | null; startPreview(): void; signOut(): void } {
  const [status, setStatus] = useState<SessionStatus>(() => memoryStatus ?? readStatus())

  useEffect(() => {
    const onChange = () => setStatus(memoryStatus ?? readStatus())
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [])

  const change = useCallback((next: SessionStatus) => {
    writePreview(next === 'preview')
    memoryStatus = readStatus() === next ? null : next
    setStatus(next)
    window.dispatchEvent(new Event(EVENT))
  }, [])

  return {
    status,
    profile: null, // Plan 2: Google'dan ad, e-posta, fotoğraf
    startPreview: () => change('preview'),
    signOut: () => change('signed-out'),
  }
}
