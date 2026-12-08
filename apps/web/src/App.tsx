import { useTranslation } from 'react-i18next'
import { Button } from './ui/Button'
import { Card } from './ui/Card'
import { Chip } from './ui/Chip'
import { Led } from './ui/Led'
import { ThemeToggle } from './ui/ThemeToggle'

/** Görev 1 önizlemesi: Görev 5'te kabuk ve rotalarla değişecek. */
export default function App() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-full">
      <aside className="flex w-[230px] flex-none flex-col gap-1.5 border-r border-border bg-sidebar px-3.5 py-[18px]">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[17px] font-medium">{t('app.name')}</span>
          <ThemeToggle />
        </div>
      </aside>
      <main className="flex flex-1 flex-col gap-4 p-7">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight">{t('preview.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('preview.subtitle')}</p>
        </div>
        <div className="grid max-w-4xl grid-cols-2 gap-3.5">
          <Card title={t('preview.buttons')}>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary">{t('preview.primary')}</Button>
              <Button>{t('preview.secondary')}</Button>
              <Button variant="ghost">{t('preview.ghost')}</Button>
              <Button disabled>{t('preview.disabled')}</Button>
            </div>
          </Card>
          <Card title={t('preview.leds')}>
            <div className="flex flex-col gap-2 text-sm">
              <Led state="ok" label={t('preview.ledOk')} />
              <Led state="warn" label={t('preview.ledWarn')} />
              <Led state="error" label={t('preview.ledErr')} />
              <Led state="off" label={t('preview.ledOff')} />
            </div>
          </Card>
          <Card title={t('preview.bag')}>
            <div className="flex flex-wrap gap-1.5">
              <Chip>CL5 ×1</Chip>
              <Chip>Rio3224-D ×2</Chip>
              <Chip>IEM ×6</Chip>
              <Chip>Wedge ×4</Chip>
            </div>
          </Card>
        </div>
      </main>
    </div>
  )
}
