import type { ReactNode } from 'react'

export function Chip({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded bg-chip px-2 py-1 text-xs">{children}</span>
}
