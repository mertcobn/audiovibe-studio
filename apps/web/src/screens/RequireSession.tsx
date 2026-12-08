import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useSession } from '../state/session'

/** Giriş yapılmamışsa giriş sayfasına gönderir. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { status } = useSession()
  return status === 'signed-out' ? <Navigate to="/login" replace /> : children
}
