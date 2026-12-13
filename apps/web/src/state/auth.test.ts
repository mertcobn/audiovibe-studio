import type { SupabaseClient } from '@supabase/supabase-js'
import { vi } from 'vitest'
import { supabaseAuth } from './auth'

function client(rpcError: unknown = null) {
  const rpc = vi.fn(async () => ({ data: null, error: rpcError }))
  const signOut = vi.fn(async () => ({ error: null }))
  return { c: { rpc, auth: { signOut } } as unknown as SupabaseClient, rpc, signOut }
}

it('deleteAccount asks the database to delete the account', async () => {
  const { c, rpc } = client()
  await supabaseAuth(async () => c).deleteAccount()
  expect(rpc).toHaveBeenCalledWith('delete_my_account')
})

it('deleteAccount fails loudly when the database refuses', async () => {
  const { c } = client({ message: 'nope' })
  await expect(supabaseAuth(async () => c).deleteAccount()).rejects.toThrow('nope')
})

it('signing out after deletion only clears this browser (the user is gone on the server)', async () => {
  const { c, signOut } = client()
  const a = supabaseAuth(async () => c)
  await a.deleteAccount()
  await a.signOut()
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})

function fakeClient() {
  const listeners: ((e: string, s: unknown) => void)[] = []
  let unsubscribed = 0
  const user = { id: 'u1', email: 'a@b.c', user_metadata: { full_name: 'Ada' }, created_at: '2026-01-01' }
  const client = {
    auth: {
      getSession: async () => ({ data: { session: { user } } }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        listeners.push(cb)
        return { data: { subscription: { unsubscribe: () => { unsubscribed++ } } } }
      },
    },
    from: () => ({}),
  }
  return { client: client as unknown as SupabaseClient, listeners, user, unsubscribed: () => unsubscribed }
}

test('the Supabase client loads only when first needed', async () => {
  const f = fakeClient()
  let loads = 0
  const auth = supabaseAuth(async () => { loads++; return f.client })
  expect(loads).toBe(0)
  expect((await auth.current())?.name).toBe('Ada')
  expect(loads).toBe(1)
  await auth.current()
  expect(loads).toBe(1)
  expect(auth.repo()).toBeTruthy()
})

test('onChange subscribes once the client is there; stopping before that never subscribes', async () => {
  const f = fakeClient()
  const auth = supabaseAuth(async () => f.client)
  const seen: (string | null)[] = []
  const stop = auth.onChange((p) => seen.push(p?.id ?? null))
  await new Promise((r) => setTimeout(r))
  f.listeners[0]('SIGNED_IN', { user: f.user })
  expect(seen).toEqual(['u1'])
  stop()
  expect(f.unsubscribed()).toBe(1)

  const g = fakeClient()
  const auth2 = supabaseAuth(async () => g.client)
  auth2.onChange(() => {})()
  await new Promise((r) => setTimeout(r))
  expect(g.listeners).toHaveLength(0)
})

test('repo() before the client loaded is an error', () => {
  const auth = supabaseAuth(() => new Promise<SupabaseClient>(() => {}))
  expect(() => auth.repo()).toThrow()
})

it('the account keeps the theme and language: read from the user data, saved with updateUser', async () => {
  const { profileFromUser } = await import('./auth')
  const base = { id: 'u1', email: 'a@b.c', created_at: '2026-01-01', app_metadata: {}, aud: '' }
  expect(profileFromUser({ ...base, user_metadata: { av_theme: 'dark', av_lang: 'en' } } as never).prefs).toEqual({ theme: 'dark', lang: 'en' })
  expect(profileFromUser({ ...base, user_metadata: { av_theme: 'pink', av_lang: 'de' } } as never).prefs).toEqual({})
  const updateUser = vi.fn(async () => ({ data: {}, error: null }))
  const c = { auth: { updateUser } } as unknown as SupabaseClient
  await supabaseAuth(async () => c).savePrefs!({ theme: 'light', lang: 'tr' })
  expect(updateUser).toHaveBeenCalledWith({ data: { av_theme: 'light', av_lang: 'tr' } })
})

it('remembered: true only when this browser holds a saved Supabase session, without loading the SDK', () => {
  const load = vi.fn()
  const a = supabaseAuth(load)
  localStorage.clear()
  expect(a.remembered?.()).toBe(false)
  localStorage.setItem('sb-abcdefgh-auth-token', '{}')
  expect(a.remembered?.()).toBe(true)
  expect(load).not.toHaveBeenCalled()
  localStorage.clear()
})
