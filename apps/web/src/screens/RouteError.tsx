import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRouteError } from 'react-router'
import { isChunkLoadError, pageReload, reloadOnce } from '../chunkReload'
import { Button, linkButton } from '../ui/Button'

export function RouteError() {
  const error = useRouteError()
  const { t } = useTranslation()
  const chunk = isChunkLoadError(error)
  // Yenileme kararı ilk çizimde bir kez verilir.
  const [reloading] = useState(() => chunk && reloadOnce())

  useEffect(() => {
    if (!chunk) console.error(error)
  }, [chunk, error])

  if (reloading) return null
  return (
    <div className="grid min-h-dvh place-items-center bg-bg p-6 text-ink">
      <div className="flex flex-col items-center gap-4">
        <h1 className="text-lg font-semibold">{t(chunk ? 'routeError.updated' : 'routeError.failed')}</h1>
        <div className="flex gap-2">
          <Button variant="primary" onClick={() => pageReload.fn()}>
            {t('routeError.reload')}
          </Button>
          {!chunk && <a href="/panel" className={linkButton()}>{t('notFound.toPanel')}</a>}
        </div>
      </div>
    </div>
  )
}
