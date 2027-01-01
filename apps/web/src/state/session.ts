import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { clearTracks } from '../data/audioStore'
import { clearSticks } from '@audiovibe/device-kit/stick'
import { WORKSPACES_KEY } from '../data/repo'
import { loadSupabase } from '../data/supabase'
import { supabaseAuth, type AuthAdapter } from './auth'
import type { UserProfile } from './profile'

/**
 * Oturum. Panel yalnızca giriş yapınca açılır; misafir kullanıcı yok (Mert, 8 Aralık 2026).
 * Supabase ayarlıysa Google girişi kullanılır. Ayarlı değilse (yerel geliştirme, testler) geçici 'preview' vardır.
 */
export type SessionStatus = 'loading' | 'signed-out' | 'preview' | 'signed-in'

export interface Session {
  status: SessionStatus
  profile: UserProfile | null
  /** Girişli ya da (oturum okunurken) bu tarayıcıda kayıtlı oturum var: tanıtımda "Panele gir" gösterilir. */
  likelyInside: boolean
  /** Önizleme yalnızca giriş sağlayıcısı yokken var. */
  canPreview: boolean
  adapter: AuthAdapter | null
  signIn(next?: string): Promise<void>
  startPreview(): void
  signOut(): Promise<void>
  /** Hesabı siler; önizlemede bu tarayıcıdaki kayıtları siler. İkisinde de bu tarayıcıdaki yüklenmiş sesler gider. Oturumu kapatmaz: ardından signOut. */
  deleteAccount(): Promise<void>
}

async function clearThisBrowser() {
  try {
    localStorage.removeItem(WORKSPACES_KEY)
  } catch {
    // Depolama kapalıysa silinecek bir şey yok.
  }
  await clearTracks().catch(() => {})
  await clearSticks().catch(() => {})
}

// ---- Giriş sağlayıcısı (Supabase) ----

let adapter: AuthAdapter | null = loadSupabase ? supabaseAuth(loadSupabase) : null
let snap: { status: 'loading' | 'signed-out' | 'signed-in'; profile: UserProfile | null } = { status: 'loading', profile: null }
let started: AuthAdapter | null = null
let stop: (() => void) | null = null
const subs = new Set<() => void>()

function publish(profile: UserProfile | null) {
  snap = { status: profile ? 'signed-in' : 'signed-out', profile }
  subs.forEach((s) => s())
}

function start() {
  if (!adapter || started === adapter) return
  started = adapter
  const a = adapter
  stop?.()
  stop = a.onChange((p) => { if (started === a) publish(p) })
  a.current().then((p) => { if (started === a) publish(p) }, () => { if (started === a) publish(null) })
}

/** Testler sahte sağlayıcı verir; null = sağlayıcı yok (önizleme). */
export function setAuthAdapter(next: AuthAdapter | null) {
  stop?.()
  stop = null
  started = null
  adapter = next
  snap = { status: 'loading', profile: null }
  subs.forEach((s) => s())
}

const subscribe = (cb: () => void) => {
  subs.add(cb)
  start()
  return () => subs.delete(cb)
}
const getSnap = () => snap

// ---- Geçici önizleme (sağlayıcı yokken) ----

const KEY = 'av.preview'
const EVENT = 'av-session-change'

function readPreview(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return memoryPreview
  }
}
let memoryPreview = false
function writePreview(on: boolean) {
  memoryPreview = on
  try {
    if (on) sessionStorage.setItem(KEY, '1')
    else sessionStorage.removeItem(KEY)
  } catch {
    // Depolama yoksa önizleme yalnızca bu sayfa açıkken sürer.
  }
  window.dispatchEvent(new Event(EVENT))
}

function usePreview(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(readPreview)
  useEffect(() => {
    const onChange = () => setOn(readPreview())
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [])
  return [on, useCallback((v: boolean) => { writePreview(v); setOn(v) }, [])]
}

export function useSession(): Session {
  const auth = useSyncExternalStore(subscribe, getSnap)
  const [preview, setPreview] = usePreview()
  const a = adapter

  if (a) {
    return {
      status: auth.status,
      profile: auth.profile,
      likelyInside: auth.status === 'signed-in' || (auth.status === 'loading' && (a.remembered?.() ?? false)),
      canPreview: false,
      adapter: a,
      signIn: (next = '/panel') => a.signInWithGoogle(next),
      startPreview: () => {},
      signOut: () => a.signOut(),
      deleteAccount: async () => {
        await a.deleteAccount()
        await clearThisBrowser()
      },
    }
  }
  return {
    status: preview ? 'preview' : 'signed-out',
    profile: null,
    likelyInside: preview,
    canPreview: true,
    adapter: null,
    signIn: async () => {},
    startPreview: () => setPreview(true),
    signOut: async () => setPreview(false),
    deleteAccount: clearThisBrowser,
  }
}
