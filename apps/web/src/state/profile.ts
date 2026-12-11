import type { Prefs } from './prefs'

export interface UserProfile {
  id: string
  name: string
  email: string | null
  avatarUrl: string | null
  createdAt: string | null
  /** Hesapta saklanan tema ve dil. */
  prefs?: Prefs
}
