import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { catalogByName, shortName, type Category } from '../../domain/catalog'
import { addDevice, emptyWorkspace, normalizeWorkspace, toggleSource, type Workspace } from '../../domain/workspace'
import { DeviceDrawing } from '../../ui/DeviceIcon'
import { WiringSketch } from '../WiringSketch'

/** İyiden aşağı (Mert, 26 Aralık 2026). Burada adı geçmeyen yeni cihaz kendi sırasının sonuna eklenir. */
const ORDER = ['pm7', 'dm7', 'cl5', 'x32', 'rio3224d3', 'rpio622', 'rio3224d2', 'rio3224d']
const rank = (type: string) => (ORDER.includes(type) ? ORDER.indexOf(type) : ORDER.length)
const inOrder = (category: Category) => catalogByName(category).sort((a, b) => rank(a.type) - rank(b.type))

const MIXERS = inOrder('mixer')
const RACKS = inOrder('stagebox')

/** Seçilen cihazın panelde nasıl kurulduğu: mikserin yanına onun stage box'ı, stage box'ın yanına bir mikser. */
const PARTNER: Record<string, string | null> = { pm7: 'rpio622', x32: null, rpio622: 'pm7' }
const partnerOf = (type: string, category: Category) => (type in PARTNER ? PARTNER[type] : category === 'mixer' ? 'rio3224d3' : 'cl5')

/** Kaydedilmeyen, yalnız çizim için kurulum (örnek proje değil): kaynak, stage box, mikser ve kabloları. */
function sketchSetup(type: string, category: Category): Workspace {
  let w = emptyWorkspace({ id: 'showcase', kind: 'project', name: '', now: '2026-01-01T00:00:00Z' })
  const partner = partnerOf(type, category)
  for (const d of category === 'mixer' ? [type, partner] : [partner, type]) {
    if (!d) continue
    const r = addDevice(w, d)
    if (r.ok) w = r.ws
  }
  return normalizeWorkspace(toggleSource(w, 'builtin'))
}

/** Tanıtımdaki örnek panel: sekmeden cihaz seçilir, çizimi gelir. Cihaz çalışmaz. */
export function DeviceShowcase() {
  const { t } = useTranslation()
  const [picked, setPicked] = useState(MIXERS[0])
  const setup = useMemo(() => sketchSetup(picked.type, picked.category), [picked])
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
      {/* panelde nasıl kurulduğu, yazısız: kaynak → stage box → mikser */}
      <div data-showcase-wiring="" className="flex justify-center border-t border-border px-4 py-3">
        <WiringSketch ws={setup} />
      </div>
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
