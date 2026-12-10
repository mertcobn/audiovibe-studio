// Yeni sürüm yayınlanınca parça (chunk) adları değişir; açık kalan eski sayfa
// artık olmayan parçayı ister. Böyle bir hatada sayfayı bir kez yenileriz.
const KEY = 'av.chunkReload'
const WINDOW_MS = 30_000

const PATTERNS = [
  /Failed to fetch dynamically imported module/i, // Chrome
  /error loading dynamically imported module/i, // Firefox
  /Importing a module script failed/i, // Safari
  /Unable to preload CSS/i, // Vite
]

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return PATTERNS.some((p) => p.test(message))
}

/** Testlerde değiştirilebilir. */
export const pageReload = { fn: () => window.location.reload() }

/** 30 saniyede en çok bir kez yeniler; yenilediyse true. Depo yoksa yenilemez (döngü olmasın). */
export function reloadOnce({
  storage = sessionStorage,
  reload = pageReload.fn,
  now = Date.now(),
}: { storage?: Storage; reload?: () => void; now?: number } = {}): boolean {
  try {
    const last = Number(storage.getItem(KEY))
    if (last && now - last < WINDOW_MS) return false
    storage.setItem(KEY, String(now))
  } catch {
    return false
  }
  reload()
  return true
}
