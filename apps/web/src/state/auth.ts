import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { LocalRepo } from '../data/repo'
import { logAuth } from './authLog'
import { supabaseRepo, type SupabaseLike } from '../data/supabaseRepo'
import { readPrefs, type Prefs } from './prefs'
import type { UserProfile } from './profile'

/** Giriş sağlayıcısı. Uygulamada Supabase + Google; testlerde sahtesi. */
export interface AuthAdapter {
  current(): Promise<UserProfile | null>
  onChange(cb: (profile: UserProfile | null) => void): () => void
  /** Bu tarayıcıda kayıtlı bir oturum var mı (ağa sormadan, hemen). Oturum okunurken düğmeyi seçmek için. */
  remembered?(): boolean
  /** Google'a gider; dönüşte `next` adresi açılır. */
  signInWithGoogle(next: string): Promise<void>
  signOut(): Promise<void>
  /** Hesabı ve hesaptaki bütün kayıtları siler (Supabase `delete_my_account`). Oturumu kapatmak için ardından signOut. */
  deleteAccount(): Promise<void>
  /** Girişli kullanıcının kayıt yeri. */
  repo(): LocalRepo
  /** Tema ve dili hesaba yazar. */
  savePrefs?(p: Required<Prefs>): Promise<void>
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
    prefs: readPrefs(m),
  }
}

/**
 * Supabase + Google. The SDK (~200 kB) is loaded only when first needed, not with the first page
 * (roadmap B1): `load` gives the client, once.
 */
export function supabaseAuth(load: () => Promise<SupabaseClient>): AuthAdapter {
  let deleted = false
  let loaded: SupabaseClient | null = null
  let loading: Promise<SupabaseClient> | null = null
  const client = () => (loading ??= load().then((c) => (loaded = c), (err: unknown) => { loading = null; throw err }))
  return {
    remembered() {
      try {
        for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) ?? '')) return true
      } catch {
        // Depolama kapalı: kayıtlı oturum yok.
      }
      return false
    },
    async current() {
      const { data } = await (await client()).auth.getSession()
      return data.session ? profileFromUser(data.session.user) : null
    },
    onChange(cb) {
      let stopped = false
      let unsubscribe: (() => void) | null = null
      client().then((c) => {
        if (stopped) return
        const { data } = c.auth.onAuthStateChange((e, session) => { logAuth('auth event', e, session ? 'session' : 'no session'); cb(session ? profileFromUser(session.user) : null) })
        unsubscribe = () => data.subscription.unsubscribe()
      }, () => {})
      return () => {
        stopped = true
        unsubscribe?.()
      }
    },
    async signInWithGoogle(next) {
      await (await client()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${next}` } })
    },
    async signOut() {
      // Silinen kullanıcı sunucuda yok: yalnızca bu tarayıcıdaki oturum silinir.
      await (await client()).auth.signOut(deleted ? { scope: 'local' } : undefined)
    },
    async deleteAccount() {
      const { error } = await (await client()).rpc('delete_my_account')
      if (error) throw new Error(`delete_my_account: ${error.message}`)
      deleted = true
    },
    async savePrefs(p) {
      const { error } = await (await client()).auth.updateUser({ data: { av_theme: p.theme, av_lang: p.lang } })
      if (error) throw new Error(`updateUser: ${error.message}`)
    },
    // Called only once signed in, so after `current()` loaded the client.
    repo: () => {
      if (!loaded) throw new Error('Supabase client not loaded yet')
      return supabaseRepo(loaded as unknown as SupabaseLike)
    },
  }
}
