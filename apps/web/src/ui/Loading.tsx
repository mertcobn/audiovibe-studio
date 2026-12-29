import { useTranslation } from 'react-i18next'

/**
 * Bir şey yüklenirken boş ekran yerine küçük dönen halka (yazısız; ekran okuyucuya "Yükleniyor").
 * `page`: sayfanın ortasında; yoksa bulunduğu alanın ortasında. Kısa yüklemede görünmesin diye 300 ms sonra belirir.
 */
export function Loading({ page = false }: { page?: boolean }) {
  const { t } = useTranslation()
  return (
    <div role="status" aria-label={t('common.loading')} data-loading=""
      className={`grid place-items-center ${page ? 'min-h-dvh bg-bg' : 'h-full min-h-40 w-full'}`}>
      <span aria-hidden className="size-6 animate-spin rounded-full border-2 border-border border-t-teal opacity-0 [animation:spin_0.9s_linear_infinite,av-appear_0s_300ms_forwards]" />
    </div>
  )
}
