# Analog splitter 32 (audiovibe studio cihazı)

Markasız, genel bir 32 kanallı pasif 1:2 splitter (Mert model vermedi; verirse o modelin görünümüne geçilir). 4U, 19 inç rack.

## Görünüm
- Ön: INPUT 1-32 (XLR dişi, iki sıra) ve A · DIRECT OUT 1-32 (XLR erkek; girişe doğrudan bağlı).
- Arka: B · ISOLATED OUT 1-32 (XLR erkek; trafolu) ve her B'nin altında GND LIFT anahtarı. Arka panel arkadan görülür: 1 sağda.
- Jak kimlikleri katalogdakilerdir (`apps/web/src/domain/catalog.ts` `splitter32`): `IN1-32`, `A1-32`, `B1-32`.

## Yapı
- `src/layout.ts` tuval (2400 × 880), jak yerleri ve adları; `src/state.ts` kayıt (`lift[32]`; sesi değiştirmez); `src/model.ts` panelin okuduğu saf model; `src/ui/Panel.tsx` ön ve arka; `src/ui/splitter.css` (`.spl-root` altında; rack parçaları `@audiovibe/device-kit/ui`).
- Kablo mantığı panelin işidir: cihaz fişi çizer, tıklamayı bildirir. Ses yolu (IN → A ve B) panelin `domain/` katmanında.

## Komutlar
- `pnpm --filter @audiovibe/splitter32 dev` deneme sayfası (`?side=rear`) · `pnpm --filter @audiovibe/splitter32 test`
