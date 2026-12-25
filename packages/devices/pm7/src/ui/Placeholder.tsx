// Stage 1 stand-in: the bare canvas, so the package runs. Stage 2 replaces it with ui/Front.tsx and ui/Rear.tsx
// (drawn 1:1 from the photos). The type is not in the panel's catalog yet, so nobody sees this on the site.

export function Placeholder({ label, width, height }: { label: string; width: number; height: number }) {
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <rect width={width} height={height} rx={24} fill="none" stroke="currentColor" />
    </svg>
  )
}
