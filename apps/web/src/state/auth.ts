import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { LocalRepo } from '../data/repo'
import { supabaseRepo, type SupabaseLike } from '../data/supabaseRepo'
import type { UserProfile } from './profile'

/** Giriş sağlayıcısı. Uygulamada Supabase + Google; testlerde sahtesi. */
export interface AuthAdapter {
  current(): Promise<UserProfile | null>
  onChange(cb: (profile: UserProfile | null) => void): () => void
  /** Google'a gider; dönüşte `next` adresi açılır. */
  signInWithGoogle(next: string): Promise<void>
  signOut(): Promise<void>
  /** Girişli kullanıcının kayıt yeri. */
  repo(): LocalRepo
}

export function profileFromUser(u: User): UserProfile {
  const m = (u.user_metadata ?? {}) as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)
  return {
    id: u.id,
    name: str(m.full_name) ?? str(m.name) ?? u.email ?? '',
    email: u.email ?? null,
    avatarUrl: str(m.avatar_url) ?? str(m.picture),
    createdAt: u.created_at ?? null,
  }
}

export function supabaseAuth(client: SupabaseClient): AuthAdapter {
  return {
    async current() {
      const { data } = await client.auth.getSession()
      return data.session ? profileFromUser(data.session.user) : null
    },
    onChange(cb) {
      const { data } = client.auth.onAuthStateChange((_e, session) => cb(session ? profileFromUser(session.user) : null))
      return () => data.subscription.unsubscribe()
    },
    async signInWithGoogle(next) {
      await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${next}` } })
    },
    async signOut() {
      await client.auth.signOut()
    },
    repo: () => supabaseRepo(client as unknown as SupabaseLike),
  }
}
