import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { currentLang, LANGS, setLanguage } from '../i18n'
import { usePanel } from '../state/PanelProvider'
import { useSession } from '../state/session'
import { useTheme, type ThemeChoice } from '../state/theme'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Dialog } from '../ui/Dialog'
import { Led } from '../ui/Led'

export function Account() {
  const { t, i18n } = useTranslation()
  const { profile, deleteAccount } = useSession()
  const { choice, setChoice } = useTheme()
  const workspaces = usePanel((s) => s.workspaces)
  const projects = workspaces.filter((w) => w.kind === 'project').length
  const works = workspaces.filter((w) => w.kind === 'work').length
  const dash = t('account.unknown')
  const navigate = useNavigate()
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const discardDraft = usePanel((s) => s.discardDraft)
  const removeWorkspace = usePanel((s) => s.remove)

  async function remove() {
    setBusy(true)
    setError(false)
    try {
      discardDraft()
      await deleteAccount()
      // Önizlemede kayıtlar bu tarayıcıda; panel de boşalır (yeniden önizleme açılınca eskiler görünmesin).
      if (!profile) for (const w of workspaces) await removeWorkspace(w.id)
    } catch (e) {
      console.warn('[audiovibe] account deletion failed:', e)
      setError(true)
      setAsk(false)
      setBusy(false)
      return
    }
    // Çıkışı ana adrese varınca RequireSession yapar; burada yapılsa panel giriş sayfasına yönlendirirdi.
    navigate('/', { replace: true, state: { signOut: true } })
  }

  const row = (k: string, v: string) => (
    <div className="flex justify-between gap-4 border-b border-border py-2 text-sm last:border-0">
      <span className="text-muted">{k}</span>
      <span>{v}</span>
    </div>
  )

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <h1 className="text-[26px] font-semibold">{t('account.title')}</h1>
      {!profile && (
        <div role="status" className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <Led state="off" label={t('account.preview')} />
        </div>
      )}
      <Card>
        <div className="flex items-center gap-4">
          <Avatar profile={profile} size={64} />
          <div className="flex-1">
            <div className="text-lg font-semibold">{profile?.name ?? dash}</div>
            <div className="text-sm text-muted">{profile?.email ?? dash}</div>
          </div>
          <div className="flex gap-6 text-center">
            <div><div data-testid="count-projects" className="text-2xl font-semibold">{projects}</div><div className="text-xs text-muted">{t('account.projects')}</div></div>
            <div><div data-testid="count-works" className="text-2xl font-semibold">{works}</div><div className="text-xs text-muted">{t('account.works')}</div></div>
          </div>
        </div>
        <div className="mt-4">
          {row(t('account.name'), profile?.name ?? dash)}
          {row(t('account.email'), profile?.email ?? dash)}
          {row(t('account.memberSince'), profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString(currentLang()) : dash)}
        </div>
      </Card>
      <Card title={t('account.preferences')}>
        <div className="flex items-center justify-between gap-4 py-1 text-sm">
          <span className="text-muted">{t('theme.label')}</span>
          <div role="radiogroup" aria-label={t('theme.label')} className="flex gap-1">
            {(['system', 'light', 'dark'] as ThemeChoice[]).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={choice === c} onClick={() => setChoice(c)}
                className={`rounded px-3 py-1.5 text-xs ${choice === c ? 'bg-accent text-accent-ink' : 'border border-border hover:bg-hover'}`}>
                {t(`theme.${c}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 py-2 text-sm">
          <span className="text-muted">{t('language.label')}</span>
          <div role="radiogroup" aria-label={t('language.label')} className="flex gap-1">
            {LANGS.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={i18n.language === l} onClick={() => void setLanguage(l)}
                className={`rounded px-3 py-1.5 text-xs ${i18n.language === l ? 'bg-accent text-accent-ink' : 'border border-border hover:bg-hover'}`}>
                {t(`language.${l}`)}
              </button>
            ))}
          </div>
        </div>
      </Card>
      <Card title={t('account.danger')}>
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm text-muted">{error && <Led state="error" label={t('account.deleteFailed')} />}</span>
          <Button onClick={() => setAsk(true)}>{t('account.deleteAccount')}</Button>
        </div>
      </Card>
      {ask && (
        <Dialog title={t('account.deleteTitle')} onClose={() => setAsk(false)}
          actions={<>
            <Button onClick={() => setAsk(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" disabled={busy} onClick={() => void remove()}>{t('account.deleteAccount')}</Button>
          </>}>
          <p className="text-sm">{t(profile ? 'account.deleteBody' : 'account.deletePreviewBody')}</p>
        </Dialog>
      )}
    </div>
  )
}
