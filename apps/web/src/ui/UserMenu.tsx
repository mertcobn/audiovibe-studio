import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { usePanel, usePanelStore } from '../state/PanelProvider'
import { useSession } from '../state/session'
import { LeaveDialog } from '../screens/LeaveDialog'
import { useTheme, type ThemeChoice } from '../state/theme'
import { Avatar } from './Avatar'
import { moveInMenu } from './Menu'
import { currentLang, LANGS, setLanguage } from '../i18n'

const themes: ThemeChoice[] = ['system', 'light', 'dark']

/** Sağ üstteki hesap düğmesi ve menüsü. */
export function UserMenu() {
  const { t } = useTranslation()
  const { profile, signOut } = useSession()
  const { choice, setChoice } = useTheme()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [confirmOut, setConfirmOut] = useState(false)
  const dirty = usePanel((s) => s.draft !== null && s.draftDirty)
  const isNew = usePanel((s) => !s.workspaces.some((w) => w.id === s.draft?.id))
  const discardDraft = usePanel((s) => s.discardDraft)
  const saveDraft = usePanel((s) => s.saveDraft)
  const store = usePanelStore()
  const leave = async () => {
    setConfirmOut(false)
    discardDraft()
    await signOut()
    navigate('/login', { replace: true })
  }
  const saveAndLeave = async (name: string) => {
    const saved = await saveDraft(name)
    // Yazılamadıysa (depo dolu, bağlantı yok) çıkış çalışmayı silerdi: çalışmanın sayfasında uyarıyla kalır.
    if (store.getState().storageOk) return leave()
    setConfirmOut(false)
    navigate(`/w/${saved.id}`, { replace: true })
  }
  const ref = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus()
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  // Esc kapatır ve odağı düğmeye verir, Tab kapatır, oklar menüde gezer
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      setOpen(false)
      button.current?.focus()
    } else if (e.key === 'Tab') setOpen(false)
    else moveInMenu(e, menu.current)
  }

  const item = 'flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-sm hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent'

  return (
    <div ref={ref} className="relative" onKeyDown={open ? onKey : undefined}>
      <button
        ref={button}
        type="button"
        aria-label={t('user.menu')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full p-0.5 hover:bg-hover"
      >
        <Avatar profile={profile} />
      </button>
      {open && (
        <div ref={menu} role="menu" aria-label={t('user.menu')} className="absolute right-0 top-11 z-40 w-60 rounded-lg border border-border bg-card p-1.5 shadow-[var(--shadow)]">
          <div className="flex items-center gap-2.5 px-2.5 py-2">
            <Avatar profile={profile} size={36} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{profile?.name ?? t('user.preview')}</div>
              <div className="truncate text-xs text-muted">{profile?.email ?? t('user.notConnected')}</div>
            </div>
          </div>
          <div className="my-1 h-px bg-border" />
          <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); navigate('/account') }}>
            {t('user.profile')}
          </button>
          <div className="px-2.5 pb-1 pt-2 text-xs text-muted">{t('theme.label')}</div>
          <div className="flex gap-1 px-1.5 pb-1">
            {themes.map((c) => (
              <button
                key={c}
                type="button"
                role="menuitemradio"
                aria-checked={choice === c}
                onClick={() => setChoice(c)}
                className={`flex-1 rounded px-2 py-1.5 text-xs ${choice === c ? 'bg-accent text-accent-ink' : 'border border-border hover:bg-hover'}`}
              >
                {t(`theme.${c}`)}
              </button>
            ))}
          </div>
          <div className="px-2.5 pb-1 pt-2 text-xs text-muted">{t('language.label')}</div>
          <div className="flex gap-1 px-1.5 pb-1">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                role="menuitemradio"
                aria-checked={currentLang() === l}
                onClick={() => void setLanguage(l)}
                className={`flex-1 rounded px-2 py-1.5 text-xs ${currentLang() === l ? 'bg-accent text-accent-ink' : 'border border-border hover:bg-hover'}`}
              >
                {t(`language.${l}`)}
              </button>
            ))}
          </div>
          <div className="my-1 h-px bg-border" />
          <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); if (dirty) setConfirmOut(true); else void leave() }}>
            {t('user.signOut')}
          </button>
        </div>
      )}
      {confirmOut && (
        <LeaveDialog isNew={isNew} onCancel={() => setConfirmOut(false)} onDiscard={() => void leave()} onSave={saveAndLeave} />
      )}
    </div>
  )
}
