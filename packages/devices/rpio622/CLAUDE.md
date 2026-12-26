# @audiovibe/rpio622: Yamaha RPio622

PM7'nin I/O rack'i. Tasarım ve plan PM7 ile ortak: `docs/superpowers/specs/2026-12-25-pm7-rpio622-design.md`, `docs/superpowers/plans/2026-12-25-pm7-rpio622.md` (aşama 9). Kartlar fotoğraftaki gibi sabit: RY 1-4 mic/line, RY 5 çıkış, RY 6 AES/EBU.

- `src/layout.ts`: tuvaller fotoğraf pikselinde, 96 jak ve yerleri. `src/model/state.ts`: güç A/B, +48V MASTER, menü ayarları, 64 head amp (gain, +48V; GC ve Silk PM7'nin kanalında durur, bu panelde karşılığı yok).
- `src/model/menu.ts`: küçük ekranın ve dört tuşun saf reducer'ı (Setup Guide s.36, OM s.8-9).
- `src/ui/FrontPanel.tsx` durağan ön yüz, `Front.tsx` canlı parçalar, `parts.tsx` ortak parçalar; `Rear.tsx` + `rearParts.tsx` arka. Hepsi SVG, depoda fotoğraf yok. `<use>` içindeki parçalara `.rp622 …` seçicisi ulaşmaz: tek sınıflı seçici ya da öznitelik.
- Karşılaştırma: `pnpm dev`, `?photo` (fotoğraftaki bütün ışıklar), `?side=rear&photo`.
- Lambalar: SIG > -40 dBFS, PEAK > -3 dBFS, +48V (MASTER kapalıyken yanıp söner). RY 6'nın alt SIG'i fotoğrafta kırmızı, kılavuzda yeşil: kılavuz.

## PM7 ile bağlantı (TWINLANe)
- Birim numarası Rio'lardan ayrı: 1-16 = M1-M8, S1-S8; PM7 yalnız M1-M8'i görür. Panel: `apps/web/src/domain/units.ts` `networkRacks`, yalnız projede PM7 varken. CL5, DM7, X32 onu görmez.
- Motor portları `M<birim>.1…64` (INPUT), `.65, .67…79` (AES/EBU IN çiftleri); çıkış jakları `M<birim>.OUT1…16`, `M<birim>.AESOUT12…`.
- PM7 tarafı: `RPIO n` (rack başına 80), `patch.twin` (rack başına 24), `state.racks`: `packages/devices/pm7/src/model/patch.ts`.
- Gain ve +48V'yi PM7 yazar (`RioMixerHost.tsx` `pushToRio`); RPio622'nin kendi panelinde head amp ayarı yoktur.

## TODO(verify): kaynağı bulunamayanlar
- Fan Spd seçeneklerinin yazılışı (High/Low), Brightns ve Contrast aralığı (1-10), menünün fabrika değerleri, F/W sürümü (`----`), ▲+▼ kilidinin süresi.
- Fotoğraftaki mavi durum ışığının anlamı (kılavuz: yeşil, sarı, kırmızı).
- PM7 SYSTEM CONFIG'te bir rack'in kaç TWINLANe kanalı saydığı (burada 80 giriş + 32 çıkış = 112).
- AES/EBU jakının iki kanalı sitede tek sinyal. SRC, PM7'nin I/O RACK penceresinden açılır ve lambası yanar.
- Kart ayarları (HPF, Ø, SILK, DELAY, SRC) PM7'nin I/O RACK penceresindedir (OM s. 112-119).

- Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`; tur `apps/web/e2e/rpio622.mjs`.
