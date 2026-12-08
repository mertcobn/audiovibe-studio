import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase istemcisi; ortam değişkenleri yoksa (yerel geliştirme, testler) null ve panel önizlemeyle açılır.
 * Adresler Vercel'deki ortam değişkenlerinden gelir, kodda adres yazılmaz (spec §15 Adres).
 */
function create(): SupabaseClient | null {
  const env = import.meta.env
  const url = env.VITE_SUPABASE_URL as string | undefined
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY) as string | undefined
  if (!url || !key) return null
  return createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
}

export const supabase = create()
