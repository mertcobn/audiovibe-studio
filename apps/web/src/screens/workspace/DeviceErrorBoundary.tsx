import { Component, type ReactNode } from 'react'
import i18n from '../../i18n'
import { Button } from '../../ui/Button'
import { Led } from '../../ui/Led'

/**
 * Bir cihazın görünümü çökerse (ör. bozuk kayıt) yalnız onun sekmesi uyarı gösterir; proje açık kalır.
 * "Fabrika ayarına dön" cihazın kaydını siler (güvenlik taraması, 13 Aralık 2026).
 */
export class DeviceErrorBoundary extends Component<{ onReset: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-3 rounded-md border border-border bg-card p-4 text-sm">
        <Led state="warn" label={i18n.t('workspace.deviceBroken')} />
        <Button variant="primary" onClick={this.props.onReset}>{i18n.t('workspace.deviceFactory')}</Button>
      </div>
    )
  }
}
