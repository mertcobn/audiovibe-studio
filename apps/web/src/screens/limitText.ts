import { useTranslation } from 'react-i18next'
import { deviceType } from '../domain/catalog'
import type { Limit } from '../domain/workspace'

export function useLimitText() {
  const { t } = useTranslation()
  return (type: string, limit: Limit) => {
    const cat = deviceType(type).category
    if (limit.scope === 'category') return t(`equipment.limit.${cat}`, { max: limit.max })
    return t('equipment.limitType', { max: limit.max })
  }
}
