import type { UserProfile } from '../state/profile'

/** Google fotoğrafı; yoksa adın baş harfi; giriş bağlanmamışsa boş bir insan simgesi. */
export function Avatar({ profile, size = 32 }: { profile: UserProfile | null; size?: number }) {
  if (profile?.avatarUrl) {
    return <img src={profile.avatarUrl} alt="" width={size} height={size} referrerPolicy="no-referrer" className="rounded-full object-cover" style={{ width: size, height: size }} />
  }
  const initial = profile?.name.trim().charAt(0).toLocaleUpperCase('tr')
  return (
    <span aria-hidden className="grid place-items-center rounded-full bg-chip font-semibold text-ink-soft ring-1 ring-border" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial || (
        <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="currentColor">
          <circle cx="12" cy="8.5" r="4" />
          <path d="M4 20.5c0-4.1 3.6-6.5 8-6.5s8 2.4 8 6.5z" />
        </svg>
      )}
    </span>
  )
}
