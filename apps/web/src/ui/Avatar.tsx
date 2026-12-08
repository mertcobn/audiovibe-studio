import type { UserProfile } from '../state/profile'

/** Google fotoğrafı varsa onu, yoksa adın baş harfini gösterir. */
export function Avatar({ profile, size = 32 }: { profile: UserProfile; size?: number }) {
  const initial = profile.name.trim().charAt(0).toLocaleUpperCase('tr') || '?'
  return profile.avatarUrl ? (
    <img src={profile.avatarUrl} alt="" width={size} height={size} referrerPolicy="no-referrer" className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid place-items-center rounded-full bg-btn font-semibold text-btn-ink" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </span>
  )
}
