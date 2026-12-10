# @audiovibe/x32 — Behringer X32

Kaynak: Mert'in proje dosyalarındaki X32 kılavuzu ve fotoğraflar (proje dosyaları `Behringer x32/`; kılavuzu herkese açık yere koyma). Tasarım: `docs/superpowers/specs/2026-12-11-x32-design.md`, plan `docs/superpowers/plans/2026-12-11-x32.md`.

- `src/model/` saf: ayarlar (`state.ts`, sürüm 1, bozuk kayıt onarılır), kazanç hesabı (`gains.ts`), banklar, fader yasası (X32 OSC), açılış kanal listesi (`startup.ts`: sitenin sesleriyle line check, CL5'teki gain − 7).
- `src/audio/`: `x32Worklet.ts` (miks), `params.ts` (ayarlar → worklet), `engine.ts` (motora bağlanır), `protocol.ts` (ortak tipler; worklet dosyasını testlerden başka yerde import etme).
- EQ ve dinamik hesapları CL5'ten: `@audiovibe/cl5/dsp/eqDsp`, `dynDsp`. CL5'te değişirse X32 testlerini de çalıştır.
- `src/ui/`: `Front.tsx` (üst yüzey, 2250×1320), `Display.tsx`, `Rear.tsx` (2250×560, jak kimlikleri katalogdakiyle aynı), renkler cihazın kendi `x32.css`'inde.
- Demo: `pnpm dev` (`?side=rear`). Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`.
- Cihaz/jak adları İngilizce; "Behringer" yalnız model adında, logo çizilmez ("X32" yazısı).
