# Devir notu

**Dal:** `claude/panel-ui` (main'e birleştirildi) · **Plan:** `docs/superpowers/plans/2026-12-08-plan1-panel-arayuzu.md` · **Kararlar:** spec §14 ve §16

## Yapıldı
- Görev 1: monorepo + `apps/web` iskeleti, açık/koyu tema (`tokens.css`, `useTheme`), LED/düğme/kart/etiket/tema düğmesi, Türkçe metin dosyası, Vercel SPA ayarı. Vurgu rengi sade siyah/beyaz.
- Görev 2: katalog (CL5, Rio3224/1608 D/D2/D3, analog splitter, band, hoparlörler, IEM), sınırlar (`limits.ts`), kablo kuralları (jak başına tek kablo), cihaz adlandırma.
- Görev 3: kurulum durumu (yalnızca kablodan bilinenler) ve dosya dışa/içe aktarma. Hazır sahneler kaldırıldı.

- Görev 4: tarayıcıda kayıt (`localRepo`), Zustand mağazası (`panelStore`), 800 ms otomatik kayıt, taslak, kopyala, sil, içe aktar, örnek projeler.
- Görev 5: kabuk + kenar çubuğu (LED'li proje listesi, depolama uyarısı), proje sayfası (ad, ekipman özeti, kurulum durumu, notlar, kopyala/dışa aktar/sil), yeni proje, ekipman düzenleme (sınır açıklamaları, cihaz adı, çıkarırken kablo uyarısı), sağ üstte avatar + menü, `/account` profil sayfası (misafir).
- Mert'in düzeltmesi: örnek projeler kaldırıldı; misafir kullanıcı yok, `/login` giriş sayfası + `RequireSession`. Google bağlanana kadar geçici "Önizlemeyi aç" (Plan 2'de kaldır).
- Görev 6: çalışma alanı (`/w/:id`, `/blank`): cihaz sekmeleri + "+ Cihaz", CL5 sekmesinde `FitFrame` (2546 × 1300 tuval sekmeye sığar, sağ altta tam ekran; CL5 Plan 3'te bu çerçeveye girecek), Rio/splitter jak ızgarası, band/IEM/hoparlör jak listesi, tıkla-tak/çıkar, sekmede yeniden adlandırma, boş sayfa ve kendi çalışmalarım yalnızca "Kaydet" ile (çıkarken uyarı), proje otomatik kayıt.
- Mert'in düzeltmesi (spec §17): Rio ve splitter de CL5 gibi kendi görünümlü cihaz (katalogda `view`), sekme tuvali sığdırır + tam ekran; paneldeki Rio jak ızgarası kaldırıldı. Açıklama metinleri ve gri örnek yazılar kaldırıldı. IEM/hoparlör/kaynak sade jak listesi.

## Sırada
- Görev 7: içe aktarma düğmesi, uçtan uca tur, Vercel.
