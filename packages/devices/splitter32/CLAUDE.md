# Analog splitter 32 (audiovibe studio cihazı)

Markasız, uydurma bir 32 kanallı pasif 1:2 splitter. 4U, 19 inç rack. Mert (31 Aralık 2026): "marka modeli yok, sadece sesi taşısın"; görünüşü Rio'lar kadar gerçekçi, özellikleri aynı, adı "Analog splitter 32". Fotoğraf ya da model isteme; üstüne hiçbir üreticinin adını koyma (konektörlere de; ortak kitteki Rio XLR'leri bu yüzden kullanılmaz).

## Görünüm
- Ön: INPUT 1-32 (XLR dişi, iki sıra) ve A · DIRECT OUT 1-32 (XLR erkek; girişe doğrudan bağlı).
- Arka: B · ISOLATED OUT 1-32 (XLR erkek; trafolu) ve her B'nin altında GND LIFT anahtarı. Arka panel arkadan görülür: 1 sağda.
- Siyah toz boya çelik; XLR'ler gerçek ölçüde (26 × 31 mm kare taban, yan yana 16); numaralar INPUT'ta beyaz alanda, çıkışlarda çerçevede; önde iki kulp. Arkada kasa ön plakadan dar, vidalı; topraklama vidası yalnız çizim.
- GND LIFT: yukarı GND, aşağı LIFT (kırmızı görünür).
- Jak kimlikleri katalogdakilerdir (`apps/web/src/domain/catalog.ts` `splitter32`): `IN1-32`, `A1-32`, `B1-32`.

## Yapı
- `src/layout.ts` tuval (2400 × 880), jak yerleri ve adları; `src/state.ts` kayıt (`lift[32]`; sesi değiştirmez); `src/model.ts` panelin okuduğu saf model; `src/ui/Panel.tsx` ön ve arka; `src/ui/parts.tsx` kendi parçaları (boya, konektör, vida, kulp, anahtar); `src/ui/splitter.css` (`.spl-root` altında). Fiş `@audiovibe/device-kit/ui`, baskı yazısı `@audiovibe/device-kit/rio` (`P`).
- Kablo mantığı panelin işidir: cihaz fişi çizer, tıklamayı bildirir. Ses yolu (IN → A ve B) panelin `domain/` katmanında.

## Komutlar
- `pnpm --filter @audiovibe/splitter32 dev` deneme sayfası (`?side=rear`) · `pnpm --filter @audiovibe/splitter32 test`
