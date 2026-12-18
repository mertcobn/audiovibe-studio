/**
 * Geçici tanı kaydı (giriş neden kalmıyor, Aralık 2026). Bu sekmenin sessionStorage'ında tutulur: sayfa
 * yenilense de kalır, localStorage silinse de kalır. Belirteç ya da oturum içeriği yazılmaz; yalnız iletiler,
 * depo anahtarlarının adları ve kayıtlı oturumun bitiş zamanı. `/tani` sayfası gösterir.
 */
const KEY = 'av.authlog'
const MAX = 300

function read(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function part(v: unknown): string {
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean' || v === null || v === undefined) return String(v)
  if (v instanceof Error) return `${v.name}: ${v.message}`
  return '{…}'
}

export function logAuth(...args: unknown[]) {
  const line = `${new Date().toISOString().slice(11, 23)} ${args.map(part).join(' ')}`.slice(0, 300)
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...read(), line].slice(-MAX)))
  } catch {
    // Depolama yoksa kayıt da yok.
  }
}

export const authLogLines = read

const NOISE = /#_useSession|#__loadSession\(\) (begin|end)|_autoRefreshTokenTick|callback id|#_acquireLock|#getSession\(\) session from storage|_notifyAllSubscribers\(.*\) end/

/** Supabase'in `debug` kaydı: önek kısaltılır, her çağrıda tekrarlanan satırlar atlanır. */
export function logSupabase(_prefix: unknown, ...args: unknown[]) {
  const words = args.filter((a) => typeof a === 'string').join(' ')
  if (NOISE.test(words)) return
  logAuth('sb', ...args)
}

export function clearAuthLog() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // yok
  }
}

/** Sayfa açılırken, Supabase'den önce: localStorage'da hangi anahtarlar var. */
export function bootSnapshot(path: string) {
  let keys: string[]
  try {
    keys = Object.keys(localStorage).sort().map((k) => {
      if (!/^sb-.+-auth-token$/.test(k)) return k
      try {
        const exp = (JSON.parse(localStorage.getItem(k) ?? 'null') as { expires_at?: number } | null)?.expires_at
        return `${k}(expires ${exp ? new Date(exp * 1000).toISOString() : '?'})`
      } catch {
        return `${k}(unreadable)`
      }
    })
  } catch (e) {
    logAuth('boot', path, 'localStorage error', e)
    return
  }
  logAuth('boot', path, `keys=[${keys.join(', ')}]`, `ua=${navigator.userAgent.slice(0, 120)}`)
}
