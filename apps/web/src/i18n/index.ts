import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import tr from './tr.json'

export type Lang = 'tr' | 'en'
export const LANGS: Lang[] = ['tr', 'en']
export const LANG_KEY = 'av.lang'

function saved(): Lang | null {
  try {
    const v = localStorage.getItem(LANG_KEY)
    return v === 'tr' || v === 'en' ? v : null
  } catch {
    return null
  }
}

/** Kullanıcının seçimi; yoksa tarayıcı Türkçeyse Türkçe, değilse İngilizce. */
export function detectLanguage(browser: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]): Lang {
  return saved() ?? (browser.some((l) => l.toLowerCase().startsWith('tr')) ? 'tr' : 'en')
}

/** Dili değiştirir ve bu tarayıcıda hatırlar. */
export async function setLanguage(lng: Lang): Promise<void> {
  try {
    localStorage.setItem(LANG_KEY, lng)
  } catch {
    // Depolama kapalıysa seçim yalnızca bu sayfa açıkken sürer.
  }
  await i18n.changeLanguage(lng)
}

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lng
})

void i18n.use(initReactI18next).init({
  resources: { tr: { translation: tr }, en: { translation: en } },
  lng: detectLanguage(),
  fallbackLng: 'tr',
  interpolation: { escapeValue: false },
})

/** Tarih ve saat biçimleri için o anki dil. */
export const currentLang = (): Lang => (i18n.language === 'en' ? 'en' : 'tr')

export default i18n
