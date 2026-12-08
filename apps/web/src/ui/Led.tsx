export type LedState = 'ok' | 'warn' | 'error' | 'off'

const color: Record<LedState, string> = {
  ok: 'var(--led-ok)',
  warn: 'var(--led-warn)',
  error: 'var(--led-err)',
  off: 'var(--led-off)',
}

/** Durum ışığı. Renk tek başına anlam taşımasın diye her zaman yanında metin olur. */
export function Led({ state, label }: { state: LedState; label: string }) {
  const c = color[state]
  return (
    <span className="inline-flex items-center gap-2" data-led={state}>
      <span
        aria-hidden
        className="inline-block size-[9px] flex-none rounded-full"
        style={{ background: c, boxShadow: state === 'off' ? undefined : `0 0 7px ${c}` }}
      />
      <span>{label}</span>
    </span>
  )
}
