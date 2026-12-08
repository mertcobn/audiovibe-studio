import { useTranslation } from 'react-i18next'
import { CATALOG, deviceType, type Category } from '../domain/catalog'
import { limitFor, type Limit, type Workspace } from '../domain/workspace'
import { Button } from '../ui/Button'

const ORDER: Category[] = ['mixer', 'stagebox', 'splitter', 'source', 'iem', 'speaker']

export function useLimitText() {
  const { t } = useTranslation()
  return (type: string, limit: Limit) => {
    const cat = deviceType(type).category
    if (limit.scope === 'category') return t(`equipment.limit.${cat}`, { max: limit.max })
    return cat === 'source' ? t('equipment.limitBand', { max: limit.max }) : t('equipment.limitType', { max: limit.max })
  }
}

/** Kategorilere göre cihaz kataloğu; sınırda "+" pasif ve sebebi yazılı. */
export function CatalogList({ ws, onAdd, columns = 1 }: { ws: Workspace; onAdd: (type: string) => void; columns?: 1 | 2 | 3 }) {
  const { t } = useTranslation()
  const limitText = useLimitText()
  const grid = columns === 3 ? 'lg:grid-cols-3 md:grid-cols-2' : columns === 2 ? 'md:grid-cols-2' : ''
  return (
    <div className={`grid grid-cols-1 gap-x-8 gap-y-4 ${grid}`}>
      {ORDER.map((cat) => (
        <section key={cat}>
          <h3 className="mb-1.5 text-xs text-muted">{t(`equipment.category.${cat}`)}</h3>
          <ul className="flex flex-col gap-1">
            {CATALOG.filter((d) => d.category === cat).map((d) => {
              const limit = limitFor(ws, d.type)
              return (
                <li key={d.type} className="flex items-center gap-2 py-0.5 text-sm">
                  <span className="flex-1">{d.name}</span>
                  {limit && <span className="text-xs text-muted">{limitText(d.type, limit)}</span>}
                  <Button aria-label={t('equipment.add', { name: d.name })} disabled={!!limit} onClick={() => onAdd(d.type)} size="sm">+</Button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
