export interface UserProfile {
  id: string
  name: string
  email: string | null
  avatarUrl: string | null
  /** Üyelik tarihi; giriş bağlanana kadar bilinmez. */
  createdAt: string | null
  connected: boolean
}

const GUEST: UserProfile = { id: 'guest', name: 'Misafir', email: null, avatarUrl: null, createdAt: null, connected: false }

/** Plan 1: sabit misafir. Plan 2'de Supabase + Google oturumundan gelir (ad, e-posta, fotoğraf). */
export function useProfile(): UserProfile {
  return GUEST
}
