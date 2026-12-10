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
  await supabaseAuth(c).deleteAccount()
  expect(rpc).toHaveBeenCalledWith('delete_my_account')
})

it('deleteAccount fails loudly when the database refuses', async () => {
  const { c } = client({ message: 'nope' })
  await expect(supabaseAuth(c).deleteAccount()).rejects.toThrow('nope')
})

it('signing out after deletion only clears this browser (the user is gone on the server)', async () => {
  const { c, signOut } = client()
  const a = supabaseAuth(c)
  await a.deleteAccount()
  await a.signOut()
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})
