/** Arayüzde gösterilecek bir metin: i18n anahtarı ve değerleri. Domain metin yazmaz, dili arayüz seçer. */
export interface Msg {
  key: string
  params?: Record<string, string | number>
}
