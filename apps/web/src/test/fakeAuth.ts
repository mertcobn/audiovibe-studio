import { vi } from 'vitest'
import { supabaseRepo, type SupabaseLike } from '../data/supabaseRepo'
import type { AuthAdapter } from '../state/auth'
import type { UserProfile } from '../state/profile'
import { fakeSupabase } from './fakeSupabase'

export const MERT: UserProfile = {
  id: 'u1', name: 'Deneme Kullanıcı', email: 'deneme@example.com',
  avatarUrl: 'https://example.com/a.png', createdAt: '2026-12-01T00:00:00.000Z',
}

/** Sahte giriş sağlayıcısı; kayıtlar sahte Supabase tablosunda. `pending` ile oturum okuması bekletilir. */
export function fakeAuth(initial: UserProfile | null, opts: { pending?: boolean; remembered?: boolean } = {}) {
  let current = initial
  const subs = new Set<(p: UserProfile | null) => void>()
  const db = fakeSupabase()
  const repo = supabaseRepo(db.client as unknown as SupabaseLike)
  let release: () => void = () => {}
  const gate = opts.pending ? new Promise<void>((r) => { release = r }) : Promise.resolve()
  const adapter: AuthAdapter = {
    remembered: () => opts.remembered ?? false,
    current: async () => { await gate; return current },
    onChange: (cb) => { subs.add(cb); return () => subs.delete(cb) },
    signInWithGoogle: vi.fn(async () => {}),
    signOut: vi.fn(async () => { current = null; subs.forEach((s) => s(null)) }),
    deleteAccount: vi.fn(async () => { db.rows.clear() }),
    repo: () => repo,
  }
  return { adapter, db, release }
}
