import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase istemcisi; ortam değişkenleri yoksa (yerel geliştirme, testler) null ve panel önizlemeyle açılır.
 * Adresler Vercel'deki ortam değişkenlerinden gelir, kodda adres yazılmaz (spec §15 Adres).
 * SDK ilk pakette değil: ilk gerektiğinde ayrı parça olarak yüklenir (roadmap B1).
 */
function loader(): (() => Promise<SupabaseClient>) | null {
  const env = import.meta.env
  const url = env.VITE_SUPABASE_URL as string | undefined
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY) as string | undefined
  if (!url || !key) return null
  return async () => {
    const [{ createClient }, { logSupabase }] = await Promise.all([import('@supabase/supabase-js'), import('../state/authLog')])
    // debug: geçici tanı kaydı (state/authLog.ts), belirteç yazılmaz.
    return createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, debug: logSupabase } })
  }
}

export const loadSupabase = loader()
