import type { ReactNode } from 'react'

export function Card({ title, children, className = '' }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-border bg-card p-4 ${className}`}>
      {title && <h2 className="mb-2.5 text-[15px] font-semibold">{title}</h2>}
      {children}
    </section>
  )
}
