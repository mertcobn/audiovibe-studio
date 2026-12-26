import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SEND_FILES } from '../daw/download'
import { needsBridge } from '../daw/useDaw'
import { currentLang, LANGS, type Lang } from '../i18n'

export type GuideBrowser = 'safari' | 'chrome' | 'firefox'

/** Which connection step this browser needs: Safari the bridge window, Chrome/Edge the local network permission. */
export function guideBrowser(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): GuideBrowser {
  if (needsBridge(ua)) return 'safari'
  return /Firefox\//.test(ua) ? 'firefox' : 'chrome'
}

/**
 * DAW'dan ses gönderme kurulumu (audiovibe Send): indir, insert olarak ekle, kanal seç, tarayıcı izni, çal.
 * Yalnız bu tarayıcının adımı görünür. Kendi TR/EN seçimi var; sitenin dilini değiştirmez.
 */
export function DawGuide({ ua }: { ua?: string }) {
  const { i18n } = useTranslation()
  const [lang, setLang] = useState<Lang>(currentLang)
  const t = i18n.getFixedT(lang)
  const id = useId()
  const browser = guideBrowser(ua)
  const step = 'flex gap-2.5'
  const num = 'grid size-5 flex-none place-items-center rounded-full border border-border-strong text-[11px] text-muted'
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-md border border-border-strong p-3 text-sm text-ink">
      <div className="flex items-center justify-between gap-3">
        <h3 id={id} className="font-semibold">{t('dawGuide.title')}</h3>
        <div role="group" aria-label={t('language.label')} className="flex overflow-hidden rounded-full border border-border-strong bg-card text-xs">
          {LANGS.map((l) => (
            <button key={l} type="button" aria-label={t(`language.${l}`)} aria-pressed={lang === l} onClick={() => setLang(l)}
              className={`px-2.5 py-0.5 ${lang === l ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-hover'}`}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <ol className="flex flex-col gap-2.5">
        <li className={step}>
          <span aria-hidden className={num}>1</span>
          <div className="flex flex-col gap-2">
            <span>{t('dawGuide.install')}</span>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {SEND_FILES.map(({ os, href, label, note }) => (
                <div key={os} className="flex flex-col gap-1">
                  <a href={href} className="inline-flex min-h-8 items-center self-start rounded-md bg-accent px-3 text-sm font-semibold text-accent-ink hover:opacity-90">{t(`plugins.${label}`)}</a>
                  <span className="text-xs text-muted">{t(`plugins.${note}`)}</span>
                </div>
              ))}
            </div>
          </div>
        </li>
        {(['insert', 'channel', browser, 'play'] as const).map((k, i) => (
          <li key={k} className={step}>
            <span aria-hidden className={num}>{i + 2}</span>
            <span>{t(`dawGuide.${k}`)}</span>
          </li>
        ))}
      </ol>
      <ul className="flex flex-col gap-0.5 border-t border-border pt-2 text-xs text-muted">
        {(['noteMaster', 'noteSame', 'noteMono', 'noteFader'] as const).map((k) => <li key={k}>· {t(`dawGuide.${k}`)}</li>)}
      </ul>
    </section>
  )
}
