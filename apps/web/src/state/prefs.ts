// Tema ve dil hesapta da saklanır (yol haritası A4): başka bilgisayarda girişte aynısı açılır.
// Supabase'de kullanıcının kendi verisinde (`user_metadata.av_theme`, `av_lang`); tablo ya da SQL gerekmez.

import i18n, { setLanguage, type Lang } from '../i18n'
import { getThemeChoice, onThemeChoice, setThemeChoice, type ThemeChoice } from './theme'

export interface Prefs {
  theme?: ThemeChoice
  lang?: Lang
}

/** Kullanıcı verisinden okunan tercih; tanınmayan değer yok sayılır. */
export function readPrefs(meta: Record<string, unknown>): Prefs {
  const out: Prefs = {}
  if (meta.av_theme === 'light' || meta.av_theme === 'dark' || meta.av_theme === 'system') out.theme = meta.av_theme
  if (meta.av_lang === 'tr' || meta.av_lang === 'en') out.lang = meta.av_lang
  return out
}

/** Bu tarayıcının teması ve dili (testlerde sahtesi). */
export interface LocalPrefs {
  theme(): ThemeChoice
  lang(): Lang
  setTheme(v: ThemeChoice): void
  setLang(v: Lang): void
  onTheme(cb: () => void): () => void
  onLang(cb: () => void): () => void
}

export const browserPrefs: LocalPrefs = {
  theme: getThemeChoice,
  lang: () => (i18n.language === 'en' ? 'en' : 'tr'),
  setTheme: setThemeChoice,
  setLang: (v) => void setLanguage(v),
  onTheme: onThemeChoice,
  onLang: (cb) => {
    i18n.on('languageChanged', cb)
    return () => i18n.off('languageChanged', cb)
  },
}

/**
 * Girişte hesabın seçimi bu tarayıcıya gelir (hesapta yoksa bu tarayıcınınki hesaba yazılır); girişliyken
 * yapılan her değişiklik hesaba gider. Kaydedilemezse sayfa bozulmaz, seçim bu tarayıcıda kalır.
 */
export function startPrefsSync({ account, save, local }: { account: Prefs | undefined; save: (p: Required<Prefs>) => Promise<void>; local: LocalPrefs }): () => void {
  if (account?.theme && account.theme !== local.theme()) local.setTheme(account.theme)
  if (account?.lang && account.lang !== local.lang()) local.setLang(account.lang)
  let last = `${account?.theme ?? ''}/${account?.lang ?? ''}`
  const push = () => {
    const p = { theme: local.theme(), lang: local.lang() }
    const key = `${p.theme}/${p.lang}`
    if (key === last) return
    last = key
    save(p).catch(() => {})
  }
  push()
  const offT = local.onTheme(push)
  const offL = local.onLang(push)
  return () => {
    offT()
    offL()
  }
}
