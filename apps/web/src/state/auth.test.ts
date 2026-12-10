import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseAuth } from './auth'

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
