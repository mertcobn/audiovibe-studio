import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useSession } from '../state/session'
import { canSaveSignIn } from '../state/storageCheck'
import { Button } from '../ui/Button'
import { LanguageToggle } from '../ui/LanguageToggle'
import { ThemeToggle } from '../ui/ThemeToggle'
import { useTitle } from '../ui/useTitle'

/** Yalnızca kendi sitemizin içindeki bir adrese dönülür. */
function safeNext(v: string | null): string {
  return v && v.startsWith('/') && !v.startsWith('//') ? v : '/panel'
}

/** Giriş sayfası. Panel yalnızca girişten sonra açılır. */
export function Login() {
  const { t } = useTranslation()
  const { status, canPreview, signIn, startPreview } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  useTitle(t('landing.signIn'))
  if (status === 'loading') return null
  if (status !== 'signed-out') return <Navigate to={next} replace />

  return (
    <div className="relative grid min-h-full place-items-center bg-bg p-6">
      <div className="absolute right-5 top-5 flex items-center gap-2"><LanguageToggle /><ThemeToggle /></div>
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-7 text-center shadow-[var(--shadow)]">
        <Link to="/" className="font-mono text-xl font-medium">{t('app.name')}</Link>
        <h1 className="mt-5 text-xl font-semibold">{t('login.title')}</h1>
        <Button variant="primary" disabled={canPreview} onClick={() => void signIn(next)} className="mt-6 w-full">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3zM12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22zM6.4 14a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9zM12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5L6.4 10C7.2 7.7 9.4 5.9 12 5.9z" /></svg>
          {t('login.google')}
        </Button>
        {!canPreview && !canSaveSignIn() && <p role="alert" className="mt-3 text-xs text-[var(--led-warn)]">{t('login.storageBlocked')}</p>}
        {canPreview && (
          <>
            <p className="mt-2 text-xs text-muted">{t('login.googleLater')}</p>
            <div className="my-5 h-px bg-border" />
            <button type="button" onClick={() => { startPreview(); navigate(next) }} className="text-sm font-medium underline underline-offset-4 hover:text-ink-soft">
              {t('login.preview')}
            </button>
          </>
        )}
      </div>
      <Link to="/privacy" className="absolute bottom-5 left-1/2 -translate-x-1/2 text-xs text-muted hover:text-ink hover:underline">{t('login.privacy')}</Link>
    </div>
  )
}
