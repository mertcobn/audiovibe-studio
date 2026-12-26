import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useSession } from '../../state/session'
import { canSaveSignIn } from '../../state/storageCheck'
import { DeviceShowcase } from './DeviceShowcase'
import { PublicFrame } from './PublicFrame'
import { useTitle } from '../../ui/useTitle'

const cta = 'inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink hover:opacity-90'

/** Girişsiz ziyaretçinin gördüğü tek sayfalık tanıtım (spec §4.1). */
export function Landing() {
  const { t } = useTranslation()
  const { status, signIn, signOut, canPreview, likelyInside: inside } = useSession()
  useTitle()
  // Doğrudan Google'a gider. Giriş saklanamayacaksa giriş sayfasına: uyarı orada.
  const [savable] = useState(canSaveSignIn)
  const direct = !canPreview && savable
  // Hesap silindikten sonra buraya gelinir; oturum burada kapanır (panelin içinde kapansa giriş sayfasına atardı).
  const signOutHere = (useLocation().state as { signOut?: boolean } | null)?.signOut === true
  useEffect(() => {
    if (signOutHere && status !== 'signed-out') void signOut()
  }, [signOutHere, status, signOut])
  return (
    <PublicFrame>
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-16 pt-10 md:grid-cols-[1fr_1.1fr] md:pt-20">
        <div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">{t('landing.title')}</h1>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {inside ? <Link to="/panel" className={cta}>{t('landing.openPanel')}</Link>
              : direct ? <button type="button" className={cta} onClick={() => void signIn()}>{t('landing.start')}</button>
              : <Link to="/login" className={cta}>{t('landing.start')}</Link>}
            <span className="text-sm text-muted">{t('landing.desktop')}</span>
          </div>
        </div>
        <DeviceShowcase />
      </section>
    </PublicFrame>
  )
}
