/**
 * Supabase oturumu localStorage'da saklar. Yazılamıyorsa (site verisi engelli, gizli pencere ayarı, depo dolu)
 * oturum yalnız bellekte kalır ve sayfa yenilenince kapanır.
 */
export function canSaveSignIn(): boolean {
  const key = 'av.storage-test'
  try {
    localStorage.setItem(key, '1')
    localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}
