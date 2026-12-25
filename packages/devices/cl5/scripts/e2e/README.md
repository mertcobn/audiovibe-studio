# Tarayıcı test betikleri (Playwright)

Sanal sahne, kablolar ve PHONES/sahne seçimi Plan 3b'de panele taşındı (`stage.mjs`, `cables.mjs` silindi; `breakaudio`/`reverb` sahneyi motorun `listening` deposundan kurar).

PASS/FAIL betikleri (7. oturumda 13, 8. oturumda 13 tane daha). Her biri sayfayı yeniden açar, fabrika durumundan başlar. 8. oturumun betikleri ortak `lib.mjs`'i kullanır: tıklamalar gerçek arayüzden yapılır, sonuç ekrandan ya da (ekranda görünmeyen değerler için) uygulamanın kendi Zustand store'undan okunur; sayfa hatası ve konsol hatası (React uyarıları) da FAIL sayılır.

Çalıştırma (bulut oturumunda):

```
npx vite --port 5199 &                     # geliştirme sunucusu
mkdir -p /tmp/e2e && cd /tmp/e2e && npm i playwright-core
cp <repo>/scripts/e2e/*.mjs . && node users.mjs /tmp/e2e   # betikleri repo içinden değil, playwright-core'un kurulu olduğu klasörden çalıştır   # ikinci argüman: ekran görüntülerinin / indirilen dosyaların klasörü
for s in panel screens patch chjob proc monmeter rack rack2 scene usersetup saveload edge audio stereo outputs buses monitor fxreturn osc talkback scenekeys customfader uigaps heldkeys resilience pages breakfile breakui breakaudio eq reverb; do echo "$s: $(node $s.mjs /tmp/e2e | grep -E 'FAIL|pass,')"; done
```

`audio.mjs`, `stereo.mjs`, `outputs.mjs`, `buses.mjs`, ve `monitor.mjs` sesi gerçekten çalar. Betik koşarken `src/` altında dosya düzenleme: Vite sayfayı yeniden yükler ve betik yanlış FAIL verir. Playwright'ın Chromium'u AAC çözemediği için önce Opus kopyaları gerekir (yoksa `lib.mjs` ses isteklerini keser):

```
mkdir -p /tmp/e2e/opus && for f in <repo>/public/audio/ch*.m4a; do ffmpeg -loglevel error -y -i $f -c:a libopus -b:a 48k /tmp/e2e/opus/$(basename $f .m4a).opus & done; wait
```

Knob tekerleği (9 Aralık 2026'dan beri, `src/ui/panel/turn.ts`): bir detent `deltaY` 50; betikler bir tık için ±50 gönderir. Rio ölçerleri ortak motorda: giriş `rioMeters.inputs["Y1.n"]`, çıkış jakı `rioOutMeters.jacks["Y1.OUTn"]` (betiklerde 32/24 elemanlı diziye çevrilir). Güncelleme: 10 Aralık 2026, bütün betikler geçiyor (`breaklong` 10 dakikalık, ayrıca çalıştırılır).

Dikkat: kaynak dosya değiştikten sonra Vite modülü `?t=…` ile yeniden yükler; `lib.mjs` store'u bu yüzden sayfanın yüklediği adresten alır. Dev sunucusunu kapatırken `pkill -f "[v]ite --port"` komutunu sunucuyu açan komutla aynı satıra yazma (kendi kabuğunu da öldürür).

`talkback.mjs` Chromium'un sahte mikrofonunu kullanır; önce 600 Hz'lik dosyayı yap: `ffmpeg -f lavfi -i "sine=frequency=600:duration=30" -ar 48000 -ac 1 /tmp/e2e/tb600.wav` (başka yerdeyse `E2E_TB_WAV`). `lib.mjs start({ args })` Chromium'a ek bayrak verir.

Chromium yolu betiklerde sabit: `/opt/pw-browsers/chromium`.

| Betik | Konu | Kontrol |
|---|---|---|
| users.mjs | LOGIN, şifre, USER LEVEL kısıtı, CREATE/SAVE KEY | 27 |
| sys.mjs | DATE/TIME, NETWORK, parlaklık, CONSOLE LOCK | 17 |
| wc.mjs | WORD CLOCK/SLOT | 8 |
| cas.mjs | CASCADE | 8 |
| midi.mjs | MIDI SETUP | 11 |
| gpi.mjs | GPI, FADER START | 13 |
| pc.mjs | PROGRAM CHANGE, CONTROL CHANGE | 13 |
| ds.mjs | DANTE SETUP, Dante patch kilidi | 13 |
| rec.mjs | RECORDER | 12 |
| io.mjs | I/O DEVICE AMP/WIRELESS/EXTERNAL HA, HELP | 13 |
| p5.mjs | Patch onayı (STEAL / PATCH CONFIRMATION), Dante kütüphanesi | 9 |
| p5b.mjs | Dante kütüphanesi STORE/RECALL, SURROUND SETUP | 7 |
| sur.mjs | Surround pan: SELECTED CHANNEL VIEW, SEND knob'ları, SURROUND PAN, OVERVIEW | 14 |
| panel.mjs | Test listesi 1-5 ve 11: açılış (line check adları ve ikonları), üst panel, Centralogic, SELECTED CHANNEL, SCV, gezinme | 52 |
| screens.mjs | 6-6f: OVERVIEW, MIX/MATRIX SEND, TO STEREO/MONO, INSERT/DIRECT OUT, SENDS ON FADER, BUS SETUP | 57 |
| patch.mjs | 7-10: PATCH/NAME (HA INFO ve ikon çizimleri dahil), GAIN/PATCH, OUTPUT PORT, I/O DEVICE, Rio çıkışı | 38 |
| chjob.mjs | 6g-6l: DCA/MUTE, DCA CUE, CH LINK, COPY/MOVE/DEFAULT, RECALL SAFE, MIX MINUS, ROLL-OUT | 53 |
| proc.mjs | 6m-6q, 6w: INPUT DELAY, LR-MONO, HPF/EQ, DYNAMICS, LIBRARY, preset'ler | 58 |
| monmeter.mjs | 6r-6s: MONITOR (cue grupları, DEFINE, OSC, TALKBACK), METER | 34 |
| rack.mjs | 6t-6v: VIRTUAL RACK, MOUNTER, rack patch'i, GEQ EDIT + Centralogic, EFFECT EDIT | 42 |
| rack2.mjs | 6v (devamı), 6x PEQ, 6y PREMIUM, 6z AUTOMIXER | 41 |
| scene.mjs | 6aa: SCENE LIST (store/recall/undo, liste işlemleri, recall safe, FOCUS, FADE, PREVIEW, GLOBAL PASTE) | 35 |
| usersetup.mjs | 6ab: USER SETUP (tuşlar, knob'lar, encoder, custom fader, PREFERENCE, FOR GUEST) | 28 |
| saveload.mjs | 6ac: SAVE → yenile → LOAD, yabancı dosya, PREVIEW, Guest LOAD kısıtı | 15 |
| edge.mjs | Uç durumlar: stereo çiftler, link + sahne/DCA, çıkış kanalları, Guest + link, PREVIEW + STORE | 25 |
| audio.mjs | 12 (sesli): source player, GAIN/OVER, metre-patch, fader/ON, çıkış RMS ölçümü | 31 |
| monitor.mjs | 5.1 (sesli): hoparlör = PHONES; MONITOR FADER/PHONES LEVEL LINK/DIMMER, panelden CUE (PFL/AFL), MONITOR OUT portu, METER kutusu/ekranı CUE | 17 |
| buses.mjs | 4. adım (sesli): bitti ölçütü (5 davul → MIX 1 → MATRIX 1 → DANTE 25 → Rio OUT 1), PRE/POST send, ganged ON, MIX/MATRIX metreleri, MIX çifti L/R | 19 |
| fxreturn.mjs | 6. adım (sesli): bitti ölçütü; CH5 → MIX 17 → FX 1 → ST IN 1: rack IN/OUT metreleri, FXIN = MIX 17 seviyesi, tek girişli 2 IN efekt iki çıkışa, ST IN şerit LED'leri, duyulan dönüş, MIX 17 ON kapalı → sessiz, rack ekranından ST IN 3L'ye patch, EFFECT EDIT metreleri, BLANK rack | 20 |
| reverb.mjs | 15. oturum (sesli): efekt rack'inde reverb: duyulur, stereo, FX OUT metreleri; kaynak durunca kuyruk ve sessizliğe inme; REV TIME 0.5 s; BYPASS ve MIX BAL 0 % kuru geçer, 50 %; tip ve REV TIME değişirken kaydedilen ses temiz (NaN, kırpma, kesinti yok); MONO DELAY işlemsiz; dönüş kendi reverb'üne; sahnede PA; 26 kanal + reverb kaydı; EFFECT EDIT BYPASS | 27 |
| osc.mjs | 7.1 (sesli): MONITOR ekranı L/R/C metreleri; OSCILLATOR OUTPUT, OSC metresi = LEVEL, LEVEL knob'u (dokun ve çevir); ST L'ye atama (yalnızca sol, BAL −3 dB, STEREO ON keser), FREQ, SINE WAVE 2CH (sol 1 kHz, sağ 400 Hz, iki metre), PINK NOISE ve LPF, BURST NOISE; CH5'e atama (girişin yerine geçer, digital gain/pan, kanal metresi, patch'siz de çalar), OUTPUT kapalı → sessiz | 26 |
| talkback.mjs | 7 (sesli, sahte mikrofon): açılışta mikrofon istenmez; TALKBACK LEVEL knob'u (6.0 = 0 dB, 2 adım = −10 dB, sonuna kadar → AD 0 dBFS'te kırpar); TALKBACK ON → mikrofon takılır, TALKBACK IN metresi, yalnızca ST L'de 600 Hz; STEREO ON keser; ON kapalı → sessiz, metre okur; INPUT TO TALKBACK DANTE 5 eklenir; TALKBACK DIMMER MONITOR OUT'u kısar; mikrofonsuz tarayıcıda "denied", hata yok | 23 |
| scenekeys.mjs | 7.2: SCENE MEMORY [STORE] iki kez; USER DEFINED key INC/DEC RECALL (boşları atlar, RECALL CONFIRMATION açıkken de onaysız), DIRECT RECALL, RECALL UNDO, STORE UNDO (yalnızca üstüne kaydetmeden sonra), INC/DEC (seçer), RECALL (onaylı), STORE ([STORE] gibi); [UNDO] LED'i ve yalnızca recall'u geri alması; STORE CONFIRMATION kapalıyken [STORE] iki kez; [INC]/[DEC] basılı tutunca sürekli; LIST UP/DOWN (NO., REVERSE, TITLE sırası; SCENE dışında ±1) | 34 |
| customfader.mjs | 7.3: custom fader bank sahnede (kaydet, değiştir, çağır → geri gelir), RECALL UNDO, Recall Safe CUSTOM BANK, Scene 000 boşaltır, FADER BANK SELECT A/B/C (yanıkken bank değişmez, sönükken sahnenin bankı ve MASTER ataması) | 15 |
| uigaps.mjs | 12. oturum: SOF'ta SEND LEVEL knob'una basma (bus seçer, MIX SEND penceresi, okları bus'ı değiştirir), ST IN PAN modunda L/R ayrı, BALANCE'ta birlikte; efekt ikonları (VIRTUAL RACK, EFFECT TYPE 54); YAMAHA logosu; ABOUT açılır/kapanır | 17 |
| heldkeys.mjs | Basılı tutulan USER DEFINED tuşları gerçek fareyle (tut, kaydır, bırak): SET BY SEL (takılmaz, SEL LED'leri), OSCILLATOR/MONITOR/TALKBACK SELECTED CH ASSIGN (saklanır, tekrar basınca gelir), SET DEFAULT VALUE (panel knob'u, OVERVIEW multifunction), SET NOMINAL VALUE (SEL, SCV SEND); DANTE INPUT PATCH LIB, SURROUND PAN tuşları, EXTERNAL HA knob'u | 24 |
| outputs.mjs | 3. adım (sesli): OUTPUT PORT → Dante çıkışı → Rio OUTPUT PATCH → jak (motor ölçümü), port GAIN, direct out noktaları | 20 |
| pages.mjs | PAGE CHANGE PREVIOUS/NEXT PAGE (RM s.201; sayfa = sekme, OM s.19): METER, RACK, SCENE LIST ekran sekmeleri; açık pencerede (EFFECT EDIT, OUTPUT PORT) pencerenin sekmeleri, arkadaki ekran değişmez; uçlarda durur; sekmesiz pencerede bir şey olmaz | 14 |
| resilience.mjs | 8. adım (a) (sesli): osilatör worklet'i yüklenemeyen tarayıcı: kaynak yüklenir, oynatıcı ilerler, grup duyulur, OSC açılınca bir şey bozulmaz; mixer worklet'i yüklenemezse "AUDIO FAILED TO LOAD", konsol yine çalışır (`addModule` test içinde reddedilir; Playwright'ın `route`'u worklet isteklerine ulaşmıyor) | 14 |
| breakfile.mjs | 14. oturum, bozma: 14 bozuk dosya (boş, ikili, yarım JSON, başlığı doğru ama içi bozuk: yanlış tür, eksik liste) konsolu çökertmez ve bir şey yüklemez; eski site sürümlerinin dosyaları (OLD_FILES) yüklenir, içlerindeki sahne recall edilir, Scene 000; aynı dosya ikinci kez yüklenir | 32 (OLD_FILES ile 64) |
| breakui.mjs | 14. oturum, bozma: [ON]/[SEL] hızlı basma, tuştan tuşa kaydırıp bırakma, basılı tutma, [INC] tutup kaydırma, function access ×30, 13 SETUP penceresi açıkken ekran değiştirme, pencere aç/kapa ×30, fader ve knob uçların ötesine; bütün patch'i boşaltıp sahneyle geri getirme, bir port 72 kanala, dönüşsüz insert; MIX 1/2 STEREO/MONO ve FIXED/VARI ×10 + sahne; 72 kanal CH LINK, DCA + mute group üst üste, Recall Safe; STORE/RECALL/UNDO zinciri, FADE sırasında UNDO ve fader, SAVE → LOAD → Scene 000 → UNDO | 40 |
| breakaudio.mjs | 14. oturum, bozma (sesli): source player ses yüklenirken, butonlara 60 hızlı basış, 30 konum atlama + döngü; 26 GAIN +66 dB (NaN yok, OVER, geri dönüş); kablo tak/çıkar ×25 ve taşı ×25; PHONES/STAGE ×40; Rio OUTPUT PATCH 50 kez karıştırılıp geri kurulunca wedge aynı seviyede, eksik halkada susar | 24 |
| breaklong.mjs | 14. oturum, bozma (sesli, uzun): site sesle 10 dk açık, 15 sn'de bir kullanılıyor; GC sonrası JS belleği, DOM düğümü, olay dinleyicisi düzleşir; kaynak takılmadan çalar | 5 |
| fuzz.mjs | 14. oturum, bozma: sabit tohumlu 600 rastgele tıklama (ekran düğmeleri, panel tuşları, knob'lar); konsol ayakta, sayfa/konsol hatası yok | 3 |
| eq.mjs | 14. oturum, EQ denetimi: panel knob'larıyla adımlar (4.00k → 4.25k, Q 0.70 → 0.80, HPF 80.0 → 85.0), Q basılı + sonuna kadar → LPF/H.SHELF/PEAKING, LPF'de GAIN ON/OFF, SCV'de LPF/ON, 1ch grafiğinin bant noktaları ve 20 Hz-20 kHz etiketleri, ikon adın yanında, HA HPF Rio'yu izliyor, 8ch penceresi daha kısa (RM s.9, s.58-60, s.255-256) | 20 |
| panlink.mjs | BUS SETUP PAN LINK (RM s.223): MIX 1/2 STEREO, PAN LINK açıkken send PAN knob'u kanalın TO STEREO PAN'ını gösterir ve çevirir; kapalıyken kendi pan'ı | 8 |
| pictures.mjs | 15. oturum, resimler: PREMIUM RACK MOUNTER'da 7 işlemci resmi ve takılı rack'te resim (RM s.145); DANTE SETUP DEVICE MOUNT, REMOTE HA ASSIGN ve I/O DEVICE listelerinde cihaz resmi + VIRTUAL, satır yükseklikleri değişmedi (RM s.154, s.232-235); AMP/WIRELESS'ta ön panel, basınca OUTPUT PATCH (RM s.159-160); Function Access Area ikonları, düğme boyları değişmedi | 19 |
| stereo.mjs | 2. adım (sesli): bitti ölçütü (CH5 ON → STEREO metresi), pan, STEREO ON/fader, ölçüm noktaları, MONO, patch; sol/sağ hoparlör ayrı ölçülür | 33 |

**`taskgaps.mjs`:** görev kitabının (25 Aralık 2026) bulduğu eksikler gerçek fareyle: AG-DG LINK, basılı [SEL], FADER CUE RELEASE, R scene, OSC yazısı, word clock, PAD.

**Bozma betikleri (14. oturum):** `breakfile.mjs` eski site sürümlerinin dosyalarını da yükler: `OLD_FILES=<klasör> node breakfile.mjs /tmp/e2e` (dosyalar her `main` birleşmesinin `serializeConsole`'uyla üretilir; nasıl üretildiği `docs/handoff.md` §6 madde 127'de). `breaklong.mjs` uzun sürer: `E2E_MINUTES=10` (varsayılan 10 dk). `fuzz.mjs` sabit tohumlu rastgele tıklama: `SEED=1 N=600 node fuzz.mjs`.

Multifunction knob'u çevirmek için `encoder.dispatchEvent('wheel', { deltaY: -100 })` kullanılır (fare tekerleği sayfayı kaydırır).
