/** Yan yana seçenekler; seçili olan vurgulu (aria-pressed). */
export function Segmented<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: { value: T; text: string }[]; onPick: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex overflow-hidden rounded-md border border-border-strong text-sm">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onPick(o.value)}
          className={`px-3 py-1.5 ${value === o.value ? 'bg-accent font-semibold text-accent-ink' : 'bg-card text-ink hover:bg-hover'}`}>
          {o.text}
        </button>
      ))}
    </div>
  )
}
