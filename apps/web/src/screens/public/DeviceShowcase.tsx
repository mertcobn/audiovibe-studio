import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { catalogByName, shortName, type Category } from '../../domain/catalog'
import { DeviceDrawing } from '../../ui/DeviceIcon'

/** İyiden aşağı (Mert, 26 Aralık 2026). Burada adı geçmeyen yeni cihaz kendi sırasının sonuna eklenir. */
const ORDER = ['pm7', 'dm7', 'cl5', 'x32', 'rio3224d3', 'rpio622', 'rio3224d2', 'rio3224d']
const rank = (type: string) => (ORDER.includes(type) ? ORDER.indexOf(type) : ORDER.length)
const inOrder = (category: Category) => catalogByName(category).sort((a, b) => rank(a.type) - rank(b.type))

const MIXERS = inOrder('mixer')
const RACKS = inOrder('stagebox')

/** Tanıtımdaki örnek panel: sekmeden cihaz seçilir, çizimi gelir. Cihaz çalışmaz. */
export function DeviceShowcase() {
  const { t } = useTranslation()
  const [picked, setPicked] = useState(MIXERS[0])
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div role="group" aria-label={t('equipment.category.mixer')} className="flex flex-wrap gap-1 border-b border-border bg-sidebar px-3 pt-3">
        {MIXERS.map((d) => (
          <button key={d.type} type="button" aria-pressed={d === picked} onClick={() => setPicked(d)}
            className={`-mb-px rounded-t-md border px-4 py-2 text-[13px] ${d === picked ? 'border-border border-b-card bg-card font-semibold text-ink' : 'border-transparent text-ink-soft hover:bg-hover'}`}>
            {shortName(d)}
          </button>
        ))}
      </div>
      <DeviceDrawing type={picked.type} category={picked.category} name={picked.name} className="block h-auto w-full px-6 py-7 phone:px-4 phone:py-5" />
      <div role="group" aria-label={t('equipment.category.stagebox')} className="flex flex-wrap gap-0.5 border-t border-border bg-sidebar px-3 py-2.5">
        {RACKS.map((d) => (
          <button key={d.type} type="button" aria-pressed={d === picked} onClick={() => setPicked(d)}
            className={`rounded-md border px-2 py-1.5 text-xs ${d === picked ? 'border-border-strong bg-card font-semibold text-ink' : 'border-transparent text-ink-soft hover:bg-hover'}`}>
            {shortName(d)}
          </button>
        ))}
      </div>
    </div>
  )
}
