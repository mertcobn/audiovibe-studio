# @audiovibe/pm7: Yamaha RIVAGE PM7 (CSD-R7)

Tasarım `docs/superpowers/specs/2026-12-25-pm7-rpio622-design.md`, plan ve durum `docs/superpowers/plans/2026-12-25-pm7-rpio622.md`. Kılavuz ve fotoğraflar yalnız proje dosyalarında (`50923541.pdf`, `pm7/`, `ekipman/yamaha-pm7/`); depoya koyma.

- `src/layout.ts`: tuvaller fotoğraf pikselinde (köken `PM7_ORIGIN`, `PM7_REAR_ORIGIN`), 24 kablolu jak ve arkadaki yerleri.
- `src/model/state.ts`: saf, sürüm 1; `parsePm7State` bozuk kaydı onarır, aralıkları kırpar. Send'ler sütun dizileri: MIX 1-60, sonra MATRIX 1-24.
- Ön görünüm (`ui/Front.tsx`): `ui/geo.ts` fotoğrafın perspektifi (`X(u, y)`: şeridin yeri yüksekliğe göre), `ui/Body.tsx` değişmeyen çizim, `ui/parts.tsx` tuş, knob, LCD, ışık halkası, `ui/Screens.tsx` iki dokunmatik ekran. Hepsi durumdan (`state`) ve sayaçlardan (`meters.ts`) çizilir.
- Kontroller: çizimde `data-key`, `data-knob`, `data-fader`, pencerelerde `data-btn` adı; `ui/usePanel.ts` tek dinleyici (basılı tutma 2 sn, birlikte basılan iki tuş 400 ms içinde de sayılır, SHIFT tuşu ya da klavye), ne yapacağı `model/panel.ts` (arayüzsüz, saf). Şerit adları `model/strips.ts` (`ch 1`, `mix 3`, `st a`, `mon b`), parametreler `model/params.ts`, cue `model/cue.ts`, sahne `model/scenes.ts` (fabrika ayarından farkı saklar), overlay `model/overlay.ts`, USER DEFINED `model/udk.ts`. Pencereler `ui/Popups.tsx`.
- Dokunmatik ekranlar: dokununca ne olacağı `model/screen.ts` (`data-btn` = `fiil|…`, `data-turn` = ekrandaki knob; saf, testi `ui/screenTouch.test.tsx` her penceredeki her düğmeye basar). Çizim: ana ekranlar `ui/Screens.tsx`, CH PARAMETER `ui/Windows.tsx` (OM s. 193-237), METER `ui/MeterScreen.tsx` (OM s. 190), küçük parçalar `ui/windowParts.tsx` (`kit(y)`: gerçek ekranın 1027x768 pikselleri). `ui.popup` açık pencere, `ui.sub` üstündeki liste ya da diyalog, `ui.popupBay` hangi ekranda.
- Yazı denetimi: `pnpm exec vite --port 5310` açıkken `node e2e/screen-text.mjs <klasör> [shots] [ad regex]`; 72 ekran, 0 sorun olmalı.
- TODO(verify), ekranlar: FOLLOW fabrikada ON (OM s. 219-220 resimleri), RTA BALLISTICS hızları, KEY IN "OTHER PRE EQ"nun noktası, DCA sayacı (üyelerin en yükseği), METER açıkken menü çubuğunun yeri, çıkış EQ'sunda [1-4]/[5-8] sekmeleri, OUTPUT sayaç bloklarının yeri (kılavuz PM10), COMP260 ve GATE dışındaki dynamics renkleri, DE-ESSER düzeni.
- Dokunmatik ekranlarda aşama 6'ya kalan: MONITOR, RACK&REC, SETUP, PATCH, CH JOB, LIBRARY, ad/ikon, RECALL SAFE, giriş patch penceresi, PAIRING, GANG.
- Ses: `host.ts` (panelin girişi), `live.ts` (çalan konsol), `audio/engine.ts` → `pm7Worklet.ts`. Durum → ses: `model/gains.ts` (seviyeler, pan, cue, monitor), `audio/params.ts` (işlemciler, giriş eşlemesi), `model/patch.ts` (portlar, çıkışlar), `model/eq.ts` (ekrandaki eğri = duyulan), `sounding()` (PREVIEW'da `scene.live`). Sıra: SILK (yalnız OMNI IN) → digital gain/Ø → HPF, LPF → EQ → DYN1 → DYN2 → DELAY → fader → ON → PAN. Uçtan uca test `audio/signalFlow.test.ts`.
- Sayaçlar saniyede 30 kez gelir: okuyan parça `useMeter`/`MeterLeds` (`ui/parts.tsx`) ile kendini çizer. `pm7Meters`'ı `Front`'ta ya da ekranda bütün okuma: her raporda bütün masa çizilir, sayfa takılır (`ui/meters.test.tsx`).
- Açılış `model/startup.ts`: DANTE 1-120 → CH, OMNI OUT 1-6 = MIX 1-6, 7/8 = ST A. Gerçek masa fabrikada patch'sizdir (Setup Guide s. 37); PATCH ekranı aşama 6.
- Henüz duyulmaz: INSERT/plug-in (7), TALKBACK (atama ekranı 6), osilatör (6).
- TODO(verify), ses: SILK modeli, EQ türlerinin eğrileri, COMP260 algılayıcısı, POST send noktası, fabrika MONITOR DEFINE'ları, Rio'da GC, DIMMER -20 dB.
- USER DEFINED tuşları fabrikada boş (NO ASSIGN, OM s. 366): 1-12 atanana kadar bir şey yapmaz; atama penceresi aşama 6. Knob'lar fabrikada BRIGHTNESS.
- Katman tablosu OM s. 78: açılışta bay'ler A, B, C katmanında (kanal 1-36). Yamaha'nın fotoğrafında üç bay'de de [A] yanık, o görsel montaj.
- TODO(verify), kılavuzda ve RIVAGE Data List'te aranıp bulunamadı: fabrika sahne adı, fabrika çıkış patch'i, encoder ve katman LCD'lerinin kısaltmaları, LPF/dynamics/çıkış EQ fabrika değerleri.
- Arka (`ui/Rear.tsx`, `ui/rearParts.tsx`, kartlar `ui/RearCards.tsx`): jaklar tıklanır, fiş çizilir.
- Fotoğraf yok; logolar ve SILK imzası `ui/logos.ts` (potrace).
- Karşılaştırma: `pnpm dev` + `?photo` (her ışık fotoğraftaki gibi, `photo.ts`) ya da `?side=rear`; ekran görüntüsü 1:1 fotoğraf kırpıntısıyla aynı tuvaldedir. Görseller `ekipman/yamaha-pm7/karsilastirma-*.png`.
- Bilerek farklı: `?photo`'da INPUT A yanar (bir kanal hep A ya da B'yi çalar); ekrandaki değerler panelin LCD'leriyle aynıdır (Yamaha'nın fotoğrafında ekran ile LCD'ler birbirini tutmuyor); INSERT yuvaları plug-in aşamasına (7) kadar BLANK.
- Demo `pnpm dev` (`?side=rear`). Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`.
