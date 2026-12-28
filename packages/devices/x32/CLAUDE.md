# @audiovibe/x32 — Behringer X32

Kaynak: Mert'in proje dosyalarındaki X32 kılavuzu ve fotoğraflar (proje dosyaları `Behringer x32/`; kılavuzu herkese açık yere koyma). Tasarım: `docs/superpowers/specs/2026-12-11-x32-design.md`, plan `docs/superpowers/plans/2026-12-11-x32.md`.

- `src/model/` saf: ayarlar (`state.ts`, sürüm 1, bozuk kayıt onarılır), kazanç hesabı (`gains.ts`), banklar, fader yasası (X32 OSC), açılış kanal listesi (`startup.ts`: sitenin sesleriyle line check, CL5'teki gain − 7).
- `src/audio/`: `x32Worklet.ts` (miks), `params.ts` (ayarlar → worklet), `engine.ts` (motora bağlanır), `protocol.ts` (ortak tipler; worklet dosyasını testlerden başka yerde import etme).
- EQ ve dinamik hesapları CL5'ten: `@audiovibe/cl5/dsp/eqDsp`, `dynDsp`. CL5'te değişirse X32 testlerini de çalıştır.
- `src/ui/`: `Front.tsx` (üst yüzey, üst fotoğrafın koordinatlarında 2000×1030; çalışan parçalar `controls.tsx`, sabit çizim `panel/Body.tsx`, ölçüler `panel/geo.ts`), `Display.tsx` + `screen/` (sayfalar; enkoderlerin ne yaptığı `screen/specs.ts`), `Rear.tsx` (2250×560, jak kimlikleri katalogdakiyle aynı), renkler cihazın kendi `x32.css`'inde.
- Efektler `model/fx.ts` (türler; altıdan çok parametre LAYER ile sayfalanır; FX 5-8 yalnız `fxTypesOf`) → `audio/fxParams.ts` (CL5'in `reverbDsp`/`fxTypes` ayarları) ve `audio/insertFx.ts` (GEQ, de-esser, limiter…), `audio/moreFx.ts` (Fair, Combinator, Enhancer…); bir slotu `audio/fxUnit.ts` çalıştırır, dual türler (`…D`) iki ayrı birimdir (A sol, B sağ). Eski `GEQ2`, `DES2`… stereo olanlardır. Sahneler ve kütüphane `model/scenes.ts`; gerçek konsolun `.scn` dosyası `model/scn.ts` (TODO(verify) konsolda).
- Ekran menüleri kılavuz bölüm 7 ve FW 4.00 ile birebir (`ui/screen/specs.ts`, testler `src/menus.test.ts`); bir menüyü değiştirmeden önce kılavuzdaki enkoder sırasına bak.
- Cue listesi `model/cues.ts`; GO/PREV/NEXT `setup.showControl`'ün listesinde yürür. User in/out ve XLR blokları `model/patch.ts`; gain ve 48V kanalın çaldığı girişin preamp'ıdır (`headAmp`).
- MIDI `model/midi.ts` (bayt mantığı, UM s.72-73) + `audio/midi.ts` (tarayıcının MIDI kapıları; `midiWanted` değilse izin istenmez).
- ASSIGN: `model/assign.ts` + hedef listesi `model/targets.ts` (set A/B/C kullanıcı atar). Kanal adları `model/names.ts` (SETUP › scribble strip; klavyeden de yazılır). Osilatör `model/osc.ts` (worklet'te, bus'lardan önce düğümlere eklenir).
- USB kaydedici: `audio/usb.ts` (dosyalar tarayıcının IndexedDB'sinde `audiovibe-x32-usb`, WAV `model/wav.ts`); çalar aux 7/8'e (kaynak USBL/USBR), kayıt post-fader (USB config'teki kaynaklar). TODO(verify) gerçek konsolun dokunma noktası seçimi yok.
- SOLO (`model/gains.ts`, UM 7.10.1): kanal PFL/AFL (`setup.soloAfl`), bus ve matris AFL (`setup.busAfl`, fabrika açık), DCA solo üyelerini çalar (`dcas[i].solo`, `setup.dcaAfl`); matris solosu worklet'te `matSolo`. CLEAR SOLO ve exclusive solo DCA'ları da kapatır.
- RTA: worklet'in 3. çıkışı (`params.ts` `rtaTap` neyi dinlediğini seçer) → `engine.ts` `rtaBands` → `ui/screen/Rta.tsx`. Kanal/bus link `model/link.ts` (`editX32` uygular). DAW'da gain 0 = olduğu gibi (`portUnity`).
- Ön panel davranışları hızlı başlangıç rehberinden (QSG s.12-19, UM bölüm 1-2; testler `src/quickStart.test.tsx`): SENDS ON FADER açıkken seçili bus'a göre giriş fader'ları, seçili girişe göre sağdaki BUS 1-8 / 9-16 fader'ları send olur (`banks.ts` `sendsOnFader`; `ui.sendsOnFader` -1 kapalı, -2 açık); kısa basış yanıp söner, 1 saniye basılı tutunca sabit yanar. Bus ölçerinin alt ışığı Pre (`busPreFed`). Kanal LCD'si kendi girişi değilse kaynağı yazar ("Aux5"). Ekranın üst çubuğu: A: / B: AES50, L: iç saat ve hız, C: X-USB, yeşil kare bağlantı. Assign hedefi Jump to Page (`jump:<page>:<tab>`, ekran sekmeleri `targets.ts` `SCREEN_TABS`); SET basılıyken Jump tuşuna basmak onu açık ekrana atar. Açılışta UNDO basılıysa fabrika ayarı, sonra UNDO eskisini getirir; Safe Main Levels açılışta main fader'larını -oo yapar (`specs.ts` `finishBoot`). SELECT basılıyken UTILITY ad ekranını açar (`openNaming`). M/C SOLO ölçeri solo varken solo bus'ı gösterir.
- Fare: iki tuşa birlikte basılamaz; **Shift + tıkla** basılınca haber veren tuşu (SELECT, SET A/B/C, TALK, SENDS ON FADER…) basılı bırakır, bir sonraki tıklama bırakır. DCA'ya kanal atamak: DCA SELECT'i Shift + tıkla, kanalların SELECT'ine tıkla, DCA SELECT'e yeniden tıkla.
- Demo: `pnpm dev` (`?side=rear`). Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`.
- Cihaz/jak adları İngilizce. Logolar (Behringer, X32, MIDAS) fotoğraftan çizildi (`ui/logos.ts`); Mert birebir görünüm istiyor.

## Üst ve arka panelin çizimi (26 Aralık 2026, PM7 yöntemi)
- Her parçanın yeri, boyu ve rengi Behringer'in üst ve arka fotoğrafından ölçüldü (proje dosyaları `Behringer x32/`); ışık ve gölge degrade ile çizilir. Depoda fotoğraf yok.
- Üst panel fotoğraf pikselindedir ve operatöre doğru genişler: x'i elle kaydırma, `panel/geo.ts` `px(x, y)` kullan. Kontroller ortalarından yerleşir.
- Arka panel de fotoğraf pikselindedir (2000 geniş), bütünü `scale(1.125)` ile 2250×560 tuvale oturur. Jak yerleri `JACKS` listesinde; sabit çizim `RearBody`.
- Yazılar `panel/T.tsx` ile, yazı tipi Source Sans 3 (`@fontsource`).
- Düzeltirken: fotoğrafla sitenin aynı kırpıntısını yan yana koy, renkleri pikselden oku. Karşılaştırma: proje dosyaları `x32/karsilastirma-pm7-yontemi-on.png`, `-arka.png`.
