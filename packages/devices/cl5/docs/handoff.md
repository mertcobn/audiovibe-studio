# Devir notu (oturumlar arası)

Bu dosya, bir oturumun bıraktığı yeri bir sonraki oturuma eksiksiz aktarmak için var. **Her oturumun başında `CLAUDE.md` ve `docs/plan.md`'den sonra bu dosyayı oku.** Oturum sonunda güncelle: yapılanları "Yapılanlar"a ekle, "Sıradaki işler"i yeniden sırala, yeni kararları "Kararlar"a yaz. Emin olmadığın bir şeyi karar diye yazma, "Açık sorular"a koy.

Oturum sonu ve oturum başı için hazır promptlar `docs/prompts.md`'de.

Ek (8 Ekim 2026, audiovibe.dev oturumundan): Mert'in isteğiyle sekme başlığı "CL5 Demo Learning" → **"CL5 | audiovibe"**, sekme simgesi audiovibe.dev logosu (`public/favicon.svg`, audiovibe.dev'in `app/icon.svg`'sinin kopyası). Kayıt dosyası hata metnindeki "CL5 Demo Learning" bilerek değişmedi. Kod/ses davranışı değişmedi.

Son güncelleme: 6 Aralık 2026, 16. oturum. **EQ ve HPF sesi işler** (karar 65, §6 madde 140): bütün giriş kanallarında HPF + ATT + 4 bant, bütün çıkış kanallarında ATT + 4 bant; her kanal ve bus mikserde bir düğüm (`nodeGraph.ts`, `eqDsp.ts`). Dal `claude/gifted-heisenberg-w5xy90` (15. oturumun handoff commit'i üstünde; `main` = PR #21). PR açılmadı, Mert'in onayını bekliyor (§7).

Önceki: 6 Aralık 2026, 15. oturumun sonu. **Efekt rack'lerinde reverb sesi işler** (karar 64, §6 madde 138-139); PR [mertcobn/CL5_Web#21](https://github.com/mertcobn/CL5_Web/pull/21) Mert'in izniyle `main`'e birleşti, Vercel'de yayında (audiovibe.dev/cl5). Mert yayında denedi: "oluyor". **Sıradaki oturum: EQ** (Mert: "yeni oturumda eq ile devam edeceğim", §7). Aynı oturumda önce: Premium Rack ve Dante cihaz resimleri (§6 madde 136, PR #18), Function Access Area ikonları (madde 137, PR #20). Mert: proje bitti sayılır, bundan sonrası "geliştirme".

Önceki: 8 Ekim 2026, 14. oturumun sonu. Bozma turundan sonra Mert EQ'nun kılavuza tam uyup uymadığını sordu: **EQ denetimi, 7 fark bulundu, 7'si düzeltildi** (§6 madde 133). Mert: "düzelt öyle geç", "maine geçir de artık yayına geçelim komple" (karar 63): dal PR ile `main`'e birleşir, Vercel `main`'i yayına alır.

Önceki: 7 Ekim 2026, 14. oturum. **Yeni özellik yok: konsolu bozmaya çalışma turu** (Mert'in isteği). Dal `claude/affectionate-feynman-hpsw1u` (`main`'den, PR #13 birleştikten sonra). Temel tur: `npm test` (548) ve 42 Playwright betiğinin hepsi geçti. Bozma turunda **4 hata bulundu, 4'ü düzeltildi** (§6 madde 127-132): bozuk kayıt dosyası sayfayı çökertiyordu, tuştan tuşa kaydırınca ikinci tuş basılıyordu, FADE sırasında [UNDO] fade'i durdurmuyordu, aynı dosya ikinci kez yüklenemiyordu. 5 yeni betik (`breakfile`, `breakui`, `breakaudio`, `breaklong`, `fuzz`). PR açılmadı (Mert isteyince).

Önceki: 7 Ekim 2026, 13. oturum. **8. adım (cila ve yayın) başladı.** İlk iş (a) yapıldı: osilatör worklet'i yüklenemeyen bir tarayıcıda artık bütün ses durmuyor, yalnızca osilatör susuyor (§6 madde 124). Dal `claude/eloquent-gates-d6pog8` (`main`'den, PR #12 birleştikten sonra). Mert'in kararları 57-58: iki el işlemleri genişletilmez; PAGE CHANGE PREVIOUS/NEXT PAGE kılavuza göre yapıldı (sekmeler, §6 madde 125). (b) performans yapıldı: sesler 4'er 4'er çözülüyor (açılışta ses 25 → 10 sn, bu makinede), kütüphaneler ayrı dosya (§6 madde 126). Mert'in kararları 59-62: sesler 80 kbps (66 → 40 MB), lisans riski Mert'te, yasal not yalnızca ABOUT'ta, dal `main`'e birleşir; logo yerinde kaldı.

Önceki: 7 Ekim 2026, 12. oturumun sonu. **1-7. adımlar bitti** (7. adım: 7.1 oscillator, talkback, 7.2 sahne tuşları, 7.3 custom fader bank sahnede; basılı tutulan USER DEFINED tuşlarının eksikleri ve takılı kalan tuş hatası düzeltildi, §6 madde 112-123). Mert'in bu oturumdaki kararları 47-56: Yamaha logosu, repo özel, işlemciler şimdilik işlemiyor, şarkı adı yok, fabrika patch'i plana yazıldı, ABOUT, **delay sesi geciktirmez, surround ses yolu yapılmaz**. **Sıradaki: 8. adım, cila ve yayın** (§7). Dal `claude/charming-fermi-ss7xi7`: ilk yarı PR [mertcobn/cl5-demo-learning#11](https://github.com/mertcobn/cl5-demo-learning/pull/11), ikinci yarı PR [mertcobn/cl5-demo-learning#12](https://github.com/mertcobn/cl5-demo-learning/pull/12), ikisi de Mert'in isteğiyle `main`'e birleştirildi; yeni oturum `main`'den yeni dal açar.
- 1. oturum: iskelet, üst panel, ana ekranlar, patch ve Dante ekranları (PR #1, birleşti).
- 2. oturum: ses kaynağı ve source player, Rio gain'i, line check, giriş metreleri, gölge ve cam görünümü, fader/ON/DCA/mute'un dinleme yoluna bağlanması, SEND, TO STEREO/MONO, INSERT/DIRECT OUT, SENDS ON FADER, BUS SETUP, CH JOB (DCA/MUTE GROUP, CH LINK) (PR #2, birleşti).
- 3. oturum: CH JOB → COPY / MOVE / DEFAULT, RECALL SAFE, MIX MINUS, DCA ROLL-OUT (CH JOB menüsü tamam); INPUT DELAY ve DELAY SCALE (PR #3, birleşti).
- 4. oturum: ST IN LR-MONO SELECT; HPF/EQ ve DYNAMICS 1/2 pencereleri (araç düğmeleri, KEY IN SOURCE SELECT); TOUCH AND TURN (USER DEFINED knob D); LIBRARY (EQ, dinamik, kanal); MONITOR ekranı (MONITOR, CUE, OSCILLATOR, TALKBACK pencereleri, cue grupları); METER ekranı (INPUT, OUTPUT, RTA); kapsamlı test turu ve 3 hata düzeltmesi (`claude/vibrant-mccarthy-u8fyoi`, PR açılmadı).
- 5. oturum: DCA CUE; VIRTUAL RACK ekranı, RACK MOUNTER, rack giriş/çıkış patch'i ve GEQ/PEQ/Premium insert eşleşmesi; GEQ EDIT (Centralogic FADER ASSIGN, RACK LINK, GEQ LIBRARY); EQ/dinamik preset'leri (Data List); EFFECT EDIT ve EFFECT TYPE (54 tip, tempo senkronu, efekt kütüphanesi); PEQ EDIT ve PEQ kütüphanesi (`claude/gracious-ride-zi9gk5`, 4. oturumun commit'leri de bu dalda; PR #4 ile `main`'e birleşti).
- 6. oturum: PREMIUM RACK pencereleri (7 işlemci, ASSIST, multifunction knob erişim alanı, Premium Rack kütüphanesi); AUTOMIXER penceresi; SCENE LIST (sahne hafızası, store/recall, Recall Safe ve Focus etkisi, liste işlemleri, FADE, GPI OUT, PLAYBACK LINK, PREVIEW, GLOBAL PASTE); USER SETUP (PREFERENCE, USER DEFINED KEYS/KNOBS, ASSIGNABLE ENCODER, CUSTOM FADER/MASTER FADER, USER LEVEL); SAVE/LOAD (JSON) (`claude/charming-gates-7e5e70`, `main`'e birleşti).
- 8. oturum: `docs/test-checklist.md`'nin bütün maddeleri Playwright ile denendi (13 yeni betik + 7. oturumun 13 betiği), 3 hata düzeltildi; Mert'in isteğiyle kanal ikonu çizimleri (PATCH/NAME ve dokunmatik ekrandaki kanal göstergeleri) ve line check ikonları; **Mert 1. adımı onayladı** (`claude/jolly-wozniak-6mkemm`, `main`'den açıldı).
- 9. oturum: **2-4. adım (Mert onayladı)**; **5.1:** CUE/MONITOR/PHONES sinyalleri, hoparlör artık konsolun PHONES çıkışını çalıyor, CUE/MONITOR metreleri. **4. adım:** MIX/MATRIX send'leri, MIX/MATRIX master'ları, MIX → STEREO/MONO, MIX/ST/MONO → MATRIX, MIX/MATRIX metreleri. **3. adım:** çıkış portları (ST/MONO, direct out, insert out, port GAIN/Ø) ve Rio OUTPUT PATCH → Rio jakları, jak seviyeleri motorda ölçülüyor. **2. adım:** gerçek sinyal yolu modeli (kanal → TO ST/MONO/LCR → STEREO L/R ve MONO → master), mixer worklet'i, STEREO/MONO çıkış metreleri (panel metre bölümü, METER kutusu, master şeridi, METER ekranı), geçici dinleme yolu silindi, STEREO çıkışı hoparlöre (`claude/friendly-edison-wzyi1f`, `main`'den açıldı).
- 10. oturum (5-6 Ekim): **5. adımın kalanı ve 6. adım.** 5.2 sanal sahne (CONSOLE/STAGE, PA/SUB/SIDE FILL/WEDGE/IEM, Rio OUTPUT 1-16 + FOH'ta OMNI OUT 1-8, kablolar: tıkla-tıkla ve sürükle-bırak, dinle anahtarları, SIGNAL lambaları, PHONES/STAGE, PHONES LEVEL, sub'lar 100 Hz alçak geçiren, site kutusu + info, sahne SAVE/LOAD'a girdi); 5.3 dinle butonu; 5.4 bitti ölçütü geçti; **6. adım** rack ses yolu (efekt send/return, GEQ/PEQ/Premium geçişi), rack metreleri ve dönüş kanalı metreleri; klavyedeki BS tuşu hatası düzeltildi (`claude/hopeful-lovelace-6seih2`, `main`'den açıldı, Mert'in isteğiyle PR açılıp `main`'e birleştirildi).
- 11. oturum (6 Eki): Mert 5. ve 6. adımı onayladı; **7.1 oscillator** (sinüs, 2CH, pembe gürültü, burst; kanala girişin yerine, bus'a eklenerek; OSC metreleri, kanal metresi), MONITOR ekranı/pencereleri metrelerinin bağlanması; **talkback** (bilgisayarın mikrofonu TALKBACK jakında, TALKBACK LEVEL knob'u site kutusunda, INPUT TO TALKBACK, TALKBACK DIMMER) (`claude/admiring-thompson-kundrs`, `main`'den açıldı).
- 12. oturum (7 Eki): **7.2 sahne tuşları** (SCENE MEMORY [UNDO] yalnızca recall'u geri alır ve LED'i, [INC]/[DEC] basılı tutunca sürekli, LIST UP/DOWN, USER DEFINED key STORE = [STORE] tuşu, STORE UNDO yalnızca üstüne kaydetmeden sonra) (PR #11 ile `main`'e birleşti); **7.3 custom fader bank, MASTER ataması ve bank seçimi sahnede**; SOF'ta SEND LEVEL knob'u, ST IN PAN L/R, efekt ikonları; **YAMAHA logosu**, **ABOUT** sayfası; 7. adımın bitti kontrolü (`claude/charming-fermi-ss7xi7`).
- 14. oturum (7 Eki): **bozma turu** (yeni özellik yok): bozuk/eski kayıt dosyaları, panel tuşu kaydırma, FADE + UNDO, aynı dosyayı iki kez yükleme düzeltildi; 5 bozma betiği (`claude/affectionate-feynman-hpsw1u`).
- 13. oturum (7 Eki): **8. adım başladı**: (a) osilatör worklet'i yüklenemezse ses yine çalar (`engine.ts startOscillator`), yeni `resilience.mjs` (`claude/eloquent-gates-d6pog8`).
- 7. oturum: LOGIN, PASSWORD CHANGE, COMMENT EDIT, CREATE USER KEY, SAVE KEY, USER LEVEL kısıtlarının uygulanması; DATE/TIME, NETWORK, CONSOLE LOCK, BANK A/B parlaklık, WORD CLOCK/SLOT, CASCADE, MIDI/GPI (5 sekme), DANTE SETUP, RECORDER, HELP, I/O DEVICE AMP/WIRELESS/EXTERNAL HA, patch onayı, DANTE INPUT PATCH LIBRARY, SURROUND SETUP (`claude/determined-rubin-pc4adr`, `main`'den açıldı, PR açılmadı).

---

## 1. Kısa durum

- **16. oturum (6 Aralık): EQ.** Mert'in kapsam kararı: "normalde CL5 nasıl çalışıyorsa birebir öyle, test edilip bozmadan ve aynı olduğundan emin olarak. performansı da optimize olacak" (karar 65). Giriş HPF'si, ATT, 4 bant (TYPE I/II, shelf, LPF/HPF bantları) giriş ve çıkış kanallarında sesi işler. Metreler (PRE FADER, POST ON, bus PRE FADER, EQ penceresi IN/OUT) EQ sonrasını gösterir; EQ eğrileri DSP'nin kendi yanıtı.
- **Testler (16. oturum):** 619 Vitest testi (yeni `eqDsp.test.ts` 13, `nodeGraph.test.ts` 10, `mixWorklet.test.ts` 7 → 15, `meter.test.ts` +2). Yeni `eqaudio.mjs` 26 kontrol (gerçek sesle). Regresyon §6 madde 140. `npm test`, `npm run build`, `npm run lint` temiz.

- **15. oturum (5-6 Aralık): geliştirmeler.** Resimler ve FA ikonları (madde 136-137), sonra **reverb** (karar 64, madde 138-139). Hepsi `main`'de ve yayında. Dal `claude/practical-goodall-7x3dak`; yeni oturum `main`'den yeni dal açar.
- **Testler (15. oturum, reverb):** 586 Vitest testi (yeni `reverbDsp.test.ts` 11, `mixWorklet.test.ts` 7, `rackPath.test.ts` reverb bölümü). Yeni `reverb.mjs` 27, `pictures.mjs` 19. **Tam regresyon: 48 betiğin hepsi geçti.** `npm test`, `npm run build`, `npm run lint` temiz.
- **Sesi işleyen tek işlemci reverb.** EQ, HPF, dinamikler, reverb dışındaki efektler, GEQ/PEQ, Premium Rack hâlâ işlemiyor (karar 49; karar 64 yalnızca reverb'ü değiştirdi). Mert bir sonraki oturumda EQ'yu işletmek istiyor (§7).

- **14. oturum (7 Eki): bozma turu.** Mert'in isteği: yeni özellik yok, konsolu bozmaya çalışıp hata bul; her bulgu önce Playwright ya da Vitest ile yeniden üretilir, kılavuzla doğrulanır, küçükse düzeltilir. Sonuç §6 madde 127-132. 8. adımda kalan iş değişmedi (Mert'in Firefox/Safari denemesi ve onayı, §7).
- **Testler (14. oturum, EQ denetiminden sonra):** 556 Vitest testi (57 dosya; `eq.test.ts` +4). Yeni `eq.mjs` 20 kontrol. Regresyon §6 madde 133.
- **Testler (14. oturum, bozma turu):** 552 Vitest testi (57 dosya; `saveLoad.test.ts` +2, yeni `src/ui/store.test.ts` 2). Yeni betikler: `breakfile.mjs` 32 (+32 eski dosyalarla), `breakui.mjs` 40, `breakaudio.mjs` 24, `breaklong.mjs` 5 (10 dk), `fuzz.mjs` 3 (600 rastgele hamle; tohum 1 ve 2). Tam regresyon: 42 eski betiğin hepsi geçti (madde 132). `npm test`, `npm run build`, `npm run lint` temiz.
- **Yapım sırasında neredeyiz (13. oturum, 7 Eki):** **8. adım başladı.** (a) tarayıcı dayanıklılığı: kod tarafı yapıldı (§6 madde 124); bu ortamda yalnızca Chromium var, Firefox/Safari'yi Mert deneyecek (test listesi "Adım 8 (a)"). Mert'e sorulan ama cevabı gelmeyen: 7. adımın onayı. §9 madde 2b ve 2c kapandı (karar 57, 58).
- **Testler (13. oturum, son):** 548 Vitest testi (56 dosya; yeni `pageTabs.test.ts` 4). Yeni `pages.mjs` 14 kontrol. Regresyon: monmeter 34, heldkeys 24, usersetup 28, rack 42, rack2 41, scene 35, patch 38, screens 57.
- **Testler (13. oturum, (a)):** 544 Vitest testi (55 dosya, değişmedi). Yeni `resilience.mjs` 14 kontrol; eski kodla 7 FAIL veriyor (hata yeniden üretildi). Regresyon: osc 26, talkback 20+3, audio 31, stereo 33. `npm test`, `npm run build`, `npm run lint` temiz.
- **Yapım sırasında neredeyiz (12. oturum sonu, 7 Eki):** **7. adım bitti** (7.1, talkback, 7.2, 7.3; plan §9 listesindeki her madde bir betikle doğrulandı, §6 madde 120). **Mert'in onayı bekleniyor**; sonra **8. adım: cila ve yayın** (§7). Mert "7. adımı tamamen bitir … küçük arayüz eksikliklerini de tamamla … komple bitir" dedi.
- **Yapım sırasında neredeyiz (12. oturum ortası):** 7.1, talkback ve **7.2 yapıldı** (§6 madde 112-115). Sıradaki **7.3 CUSTOM FADER BANK'ın sahnede saklanması** (RM s.210). Sonra 7. adımın bitti kontrolü (plan §9 Adım 7 listesi) ve Mert'in onayı.
- **Dal (12. oturum):** `claude/charming-fermi-ss7xi7`. İlk yarı (11. oturumun 10 commit'i + 7.2) Mert'in isteğiyle PR [mertcobn/cl5-demo-learning#11](https://github.com/mertcobn/cl5-demo-learning/pull/11) ile `main`'e birleşti. Sonra dal `origin/main`'den yeniden kuruldu; 7.3, küçük eksikler, logo, ABOUT ve belgeler bu dalda.
- **Testler (12. oturum, son):** 544 Vitest testi (55 dosya; yeni `factoryPatch.test.ts` 5, `heldKeys.test.ts` 5, `surroundPan.test.ts` +1). Yeni `heldkeys.mjs` 24 kontrol. Regresyon §6 madde 123.
- **Testler (12. oturum sonu):** 533 Vitest testi (53 dosya; `scene.test.ts` +7 custom fader/FADER BANK SELECT, `globalPaste.test.ts` +1, `stereo.test.ts` +1). Yeni `customfader.mjs` 15 ve `uigaps.mjs` 17 kontrol. `fxreturn.mjs` düzeltildi (seviyeler aynı pencerede). Tam regresyon §6 madde 120. `npm test`, `npm run build`, `npm run lint` temiz.
- **Testler (12. oturum ortası):** 524 Vitest testi (53 dosya; `scene.test.ts` +4). Yeni `scenekeys.mjs` 34 kontrol. Regresyon: scene 35, usersetup 28, panel 52, saveload 15, hepsi geçti. `npm test`, `npm run build`, `npm run lint` temiz.
- **11. oturum, son iş:** Mert'in isteğiyle bas-dinle butonu kaldırıldı, yerine sahnede FOH'ta TONMEISTER IEM (karar 46, §6 madde 109-111).
- **Yapım sırasında neredeyiz (11. oturum, 6 Eki):** **5. ve 6. adım onaylandı** (karar 43). **7. adım başladı**: 7.1 oscillator ve talkback yapıldı (§6 madde 101-108). Sıradaki **7.2 USER DEFINED key ile sahne işleri**, sonra 7.3 CUSTOM FADER BANK'ın sahnede saklanması.
- **Yapım sırasında neredeyiz (10. oturum sonu, 6 Eki, son):** 5.3 dinle butonu yapıldı (§6 madde 99), 5.4 bitti ölçütü `stage.mjs` (wedge zinciri ve her halka) + `listen.mjs` (yalnızca basılıyken, bırakınca eski kaynak) ile geçti. **5. ve 6. adım Mert'in onayını bekliyor**; sonra 7. adım.
- **Yapım sırasında neredeyiz (10. oturum sonu, 6 Eki):** **6. adım (Rack'ler)**: efekt send/return ve bütün rack'lerden sinyal geçişi, rack metreleri, dönüş kanalı metreleri yapıldı; bitti ölçütü `fxreturn.mjs` ile geçti (§6 madde 94-97). Mert'in onayı bekleniyor. **5.3 ve 5.4 hâlâ yapılmadı** (Mert 6'ya geçmeyi seçti, karar 42).
- **Yapım sırasında neredeyiz (10. oturum sonu, 5 Eki):** 5.2 bitti (§6 madde 87-91). Sıradaki **5.3 dinle butonu**, sonra **5.4 bitti ölçütü testi** (§7). Mert 5.2'yi henüz denemedi (test listesi §5b). 5.1'i (§5a) kulakla denediğini sorduk; "sorun yok" dedi.
- **Yapım sırasında neredeyiz (9. oturum sonu):** **2. adım bitti, Mert onayladı** (karar 30). **3. adım bitti, Mert onayladı** (karar 31). **4. adım bitti, Mert onayladı** (karar 33). **5. adım sürüyor:** 5.1 yapıldı (§6 madde 84-86); sıradaki 5.2 sanal sahne ve bağlantı paneli, 5.3 dinle butonu, 5.4 bitti ölçütü testi (§7). Önceki durum: **1. adım bitti; Mert 8. oturumun sonunda onayladı** ("tamamdır bitti diye onay veriyorum"). Tam test turu yapıldı (test listesinin bütün bölümleri, 26 betik), bulunan 3 hata düzeltildi (§6, 8. oturum). **Sıradaki iş: 2. adım (ses motoru)**, ayrıntı §7. Test listesindeki **Gözle bak** / **kulakla** satırları Mert'e kaldı; denediğini bildirmedi.
- **Sinyal yolu (10. oturum sonu):** Rio jakları ve OMNI OUT jakları sanal sahnedeki hoparlörlere kabloyla bağlanıyor. Bilgisayarın hoparlörü SPEAKERS PLAY anahtarına göre PHONES'u (× PHONES LEVEL) ya da dinle anahtarı açık hoparlörlerin toplamını çalıyor (karar 34). Dinle butonu (5.3) henüz yok.
- **Sinyal yolu (9. oturum sonu):** Rio → DANTE INPUT PATCH → kanal → TO ST/MONO ve MIX/MATRIX send'leri → bütün bus'lar → çıkış portları → Rio jakları gerçek; CUE ve MONITOR gerçek; bilgisayarın hoparlörü konsolun PHONES çıkışını çalıyor (karar 34). Eski not (2. adım): STEREO L/R (POST ON) doğrudan bilgisayarın sol/sağ hoparlörüne gidiyor (karar 28). MIX/MATRIX bus'ları (4. adım), çıkış patch'i (3. adım) ve hoparlörler (5. adım) yok. Geçici dinleme yolu silindi (bkz. §5 Ses).
- **Dal ve PR:**
  - 1. oturum: PR [mertcobn/cl5-demo-learning#1](https://github.com/mertcobn/cl5-demo-learning/pull/1), `main`'e birleşti.
  - 2. oturum: PR [mertcobn/cl5-demo-learning#2](https://github.com/mertcobn/cl5-demo-learning/pull/2), `main`'e birleşti.
  - 3. oturum: PR [mertcobn/cl5-demo-learning#3](https://github.com/mertcobn/cl5-demo-learning/pull/3), `main`'e birleşti.
  - 4. ve 5. oturum: `claude/gracious-ride-zi9gk5` dalı (4. oturumun `claude/vibrant-mccarthy-u8fyoi` commit'leri dahil), PR [mertcobn/cl5-demo-learning#4](https://github.com/mertcobn/cl5-demo-learning/pull/4), `main`'e birleşti.
  - 6. oturum: `claude/charming-gates-7e5e70`, `main`'e birleşti.
  - 7. oturum: `claude/determined-rubin-pc4adr`, PR [mertcobn/cl5-demo-learning#6](https://github.com/mertcobn/cl5-demo-learning/pull/6) ile `main`'e birleşti.
  - 8. oturum: `claude/jolly-wozniak-6mkemm` dalı, PR [mertcobn/cl5-demo-learning#7](https://github.com/mertcobn/cl5-demo-learning/pull/7) ile `main`'e birleşti.
  - 12. oturum: `claude/charming-fermi-ss7xi7` dalı (11. oturumun birleşmemiş dalının üstüne kuruldu). PR [mertcobn/cl5-demo-learning#11](https://github.com/mertcobn/cl5-demo-learning/pull/11) (11. oturum + 7.2) ve PR [mertcobn/cl5-demo-learning#12](https://github.com/mertcobn/cl5-demo-learning/pull/12) (7.3 ve sonrası) `main`'e birleşti. Yeni oturum `main`'den yeni bir dal açar.
  - 11. oturum: `claude/admiring-thompson-kundrs` dalı (`main`'den, PR #9 birleştikten sonra açıldı). Handoff birleştirildiğini yazıyordu ama birleşmemişti; 12. oturumda PR #11 ile `main`'e girdi. Yeni oturum `main`'den yeni bir dal açar.
  - 10. oturum: `claude/hopeful-lovelace-6seih2` dalı (`main`'den açıldı). Oturum sonunda Mert'in isteğiyle PR açıldı ve `main`'e birleştirildi (PR [mertcobn/cl5-demo-learning#9](https://github.com/mertcobn/cl5-demo-learning/pull/9)). Yeni oturum `main`'den yeni bir dal açar.
  - 9. oturum: `claude/friendly-edison-wzyi1f` dalı (`main`'den açıldı), Mert'in isteğiyle PR [mertcobn/cl5-demo-learning#8](https://github.com/mertcobn/cl5-demo-learning/pull/8) açıldı ve `main`'e birleştirildi. Yeni oturum `main`'den yeni bir dal açar.
- **Testler (11. oturum, son):** 520 Vitest testi (53 dosya; yeni `oscillator.test.ts` 10, `oscillatorDsp.test.ts` 5, `talkback.test.ts` 7, stage +1; dinle butonunun 5 testi silindi). `listen.mjs` silindi. Yeni `osc.mjs` 26 ve `talkback.mjs` 23 kontrol (sesli; talkback Chromium'un sahte mikrofonuyla). Regresyon §6 madde 104 ve 108. `npm test`, `npm run build`, `npm run lint` temiz.
- **Testler (10. oturum sonu, son):** 502 Vitest testi (50 dosya; yeni `stage.test.ts`, `rackPath.test.ts`). 35 Playwright betiği; bu oturumda yeni: `stage.mjs` 57, `cables.mjs` 15, `fxreturn.mjs` 20, `listen.mjs` 20 (README tablosunda). Son tam regresyon 17 betik hepsi geçti (§6 madde 100). `npm test`, `npm run build`, `npm run lint` temiz.
- **Testler (10. oturum ortası, 5.2):** 477 Vitest testi (49 dosya; `stage.test.ts` eklendi, `saveLoad.test.ts` +2). Yeni `stage.mjs` 48 kontrol. Regresyon: monitor, outputs, saveload, stereo, audio, buses (sonuçlar §6 madde 91).
- **Testler (9. oturum sonu, 5.1):** 461 Vitest testi (48 dosya; `monitorPath.test.ts` eklendi). Yeni `monitor.mjs` 17 kontrol.
- **Testler (4. adım sonu):** 448 Vitest testi geçiyor (47 dosya). Yeni `buses.mjs` 19 kontrol. 3. adımın sonunda: 432 Vitest testi (47 dosya; `listenMix.test.ts` silindi, `signalPath.test.ts` ve `outputPorts.test.ts` eklendi). Yeni `outputs.mjs` 20 kontrol. 2. adımın sonunda: 413 test. Yeni `stereo.mjs` 33 kontrol; etkilenen betikler yeniden koşuldu, hepsi geçti: audio 31, chjob 53, monmeter 34, panel 52, scene 35, saveload 15, proc 58 (toplam 311 kontrol, glide düzeltmesinden sonra). `npm test`, `npm run build`, `npm run lint` temiz.
- **Testler (8. oturum sonu):** 394 Vitest testi geçiyor (46 dosya). 26 Playwright betiği (`scripts/e2e/`, README'de tablo ve çalıştırma): 7. oturumun 13 betiği 159 kontrol + 8. oturumun 13 betiği 508 kontrol, hepsi geçti (toplam 667; son tam koşu temiz sunucuda, bütün düzeltmelerden sonra). Yeni betikler ortak `lib.mjs`'i kullanır (bkz. §5 "8. oturumun test altyapısı"). `npm test`, `npm run build`, `npm run lint` temiz.
- **Testler (7. oturum sonu):** 387 Vitest testi geçiyor (45 dosya). 12 Playwright betiği, 151 tarayıcı kontrolü geçti; betikler artık repoda: `scripts/e2e/` (README'de nasıl çalıştırılacağı ve tablo). `npm test`, `npm run build`, `npm run lint` temiz. Ara durum: 352 Vitest testi (39 dosya). 2 Playwright betiği: oturum açma/anahtar/kısıt 27 kontrol, DATE/TIME/NETWORK/parlaklık/CONSOLE LOCK 17 kontrol. Betikte multifunction knob'u çevirmek için `encoder.dispatchEvent('wheel', {deltaY:-100})` kullan (fare tekerleği sayfayı kaydırınca imleç kayıyor). **Önceki:** 330 Vitest testi geçiyordu (38 dosya). SAVE/LOAD için 1 Playwright betiği (8 kontrol: kaydet → sayfayı yenile → yükle). USER SETUP için 1 Playwright betiği (31 kontrol) eklendi; RECALL CONFIRMATION fabrikada kapalı olduğu için sahne betikleri onay penceresine bağımlı olmayacak şekilde güncellendi ve hepsi yeniden geçti. 6. oturumda 9 Playwright betiği, 218 tarayıcı kontrolü geçti: PREMIUM 87, AUTOMIXER 31, SCENE LIST 39 + FOCUS/FADE/GPI/PLAYBACK 27 + PREVIEW 14 (+3 sesli) + GLOBAL PASTE 14; oturum sonunda hepsi yeniden çalıştırıldı, ayrıca ekran/CH JOB duman testi. Önceki durum: 271 Vitest testi (31 dosya). `npm test`, `npm run build` ve `npm run lint` temiz (build yalnızca 500 kB paket uyarısı verir, eskiden beri). 5. oturumda 6 Playwright betiği, 128 tarayıcı kontrolü geçti (DCA CUE 12, VIRTUAL RACK 34, GEQ EDIT 34, GEQ LIBRARY 8, preset'ler 5, EFFECT EDIT 35); oturum sonunda hepsi yeniden çalıştırıldı.
- **Vercel (11. oturum):** Mert 7.1/talkback/TONMEISTER IEM'i denediğini söylemedi; oturum sonunda "sesler çalmıyor" dedi (§7 ilk iş 0).
- **Vercel:** Her push'ta dal için önizleme kuruluyor. 10. oturumda Mert sahneyi Vercel'de denedi (ekran görüntüsüyle site kutusunun yerini, sonra kablo sürükleme ve klavye BS hatasını bildirdi; hepsi düzeltildi). 5.3 dinle butonunu ve 6. adımı denediğini henüz bildirmedi. Mert 2. oturumdaki her özelliği orada test etti. **3.-6. oturumların özelliklerini (test listesi 6i-6y) henüz test ettiğini bildirmedi**; 5. ve 6. oturumların başında sorulunca cevap vermeden "başla" dedi. Yeni oturumda yine sor.
- **Eski dal:** `claude/dazzling-rubin-fsaq2v` (1. oturum, birleşti) üzerinde birleşmemiş tek bir commit var (`docs/prompts.md` ve AAC notu). `prompts.md` bu dala alındı; AAC notu karar 10 ile aşıldı (dosyalar 44.1 kHz, 26 kanal). O dal artık kullanılmamalı.
- **Mert'in test listesi:** `docs/test-checklist.md`. Yeni bir özellik ekleyince listeye madde ekle, yapılmayanları "Henüz yapılmayanlar"da tut.

- **Token (6. oturum sonu, Mert'in sözü):** "tokenim çok kalmadı, büyük büyük işler yapma tek seferde". **Her oturumda tek, küçük bir iş yap**, bitir, test et, commit'le, handoff'u güncelle. Uzun Playwright turlarını yalnızca değişen özellik için çalıştır.
- **Tahminler ve web araştırması (6. oturum):** Mert tahminler yerine web araştırmasının daha iyi olup olmadığını sordu; sonra "o kadar da önemli değil, işine devam et" dedi. Yeni bir kılavuz dışı değer gerekince kısa bir web araması yapılabilir (Yamaha belgeleri önce), ama büyük bir araştırma turu başlatma. Not: bu ortamda Google'a giden bağlantılar proxy tarafından reddedildi (Playwright çalışırken görüldü); web araması deneyince bunu kontrol et.
- **Token (eski not):** Mert'in kullanım hakkı sınırlı. 3. oturumda çok ajanlı bir denetim (Workflow, 13 ajan + doğrulayıcılar) başlatıldı ama makinede 4 işlemci olduğu için aynı anda yalnızca 2 ajan çalıştı; sonuç vermeden durduruldu ve Mert "unutalım" dedi. **Mert açıkça istemedikçe büyük çok ajanlı iş akışı başlatma**; kontrolü kendin, odaklı yap (model testleri + Playwright betiği).

## 2. Mert hakkında ve çalışma şekli

- **Tamamen web üzerinden çalışıyor.** Kod yazmayı yeni öğreniyor. Araçları: Claude Code web, GitHub web arayüzü ve Vercel.
  - Kendi bilgisayarında komut çalıştırmıyor. Ona asla "npm ... çalıştır" deme.
  - Test talimatını her zaman "Vercel önizlemesinde şunu yap → şunu gör" biçiminde ver.
- **Dil:** Konuşma Türkçe, sade; teknik terimleri açıkla. Arayüz metinleri İngilizce, konsoldaki gibi.
- **Dosya yükleme:** GitHub web arayüzünden yapıyor.
  - Bir dosya 25 MB'ı geçerse web'den yüklenemiyor; ses dosyalarını parça parça yükledi.
  - Bir şey yüklemesini istersen adım adım tarif et.
- **Ekran görüntüsü istemiyor.** Mert'in sözü: "ekran görüntüsü göndermene gerek yok, kendin test et".
  - Her özelliği Playwright betiğiyle PASS/FAIL olarak kendin test et. Ses seviyesi ölçümü dahil.
  - Mert'e yalnızca insan gözüyle ya da kulağıyla bakılması gerekenleri söyle.
  - Her özellik için ne işe yaradığını "hap bilgi" olarak kısaca anlat.
- **Hata bildirince önce yeniden üret.** Bildirdiği şeyi düzeltmeden önce tarayıcıda (Playwright) yeniden üret. Üretemiyorsan bunu söyle; hangi ekranda ve hangi kanalda denediğini sor.
- **Test beklentisi (4. oturum):** Mert'in sözü: "parça parça test et, farklı senaryolarda çalışmayan kısım istemiyorum, her şey bittikten sonra bana küçük bir rapor hazırla". Bir özellik bitince yalnızca mutlu yolu değil, uç durumları da dene (stereo çiftler, link'li kanallar, çıkış kanalları, aralık seçimi, farklı ekrandan açma). Sonunda kısa bir tablo halinde rapor ver: ne test edildi, kaç kontrol, bulunan ve düzeltilen hatalar, Mert'in gözle/kulakla bakması gerekenler.
- **Test tarifi formatı:** Mert "nereye tıklamalıyım, ne beklemeliyim" diye adım adım tarif istiyor. Panelde/ekranda yerini de söyle (ör. "ekranın sağındaki dikey düğmelerden CH JOB", "ekranın altındaki 8 fader'ın en üstündeki knob'lar = multifunction").
- **Davranış sorusu sorarsa** (ör. "bu olması gereken bir şey mi?"): kılavuza bak, sayfa numarasıyla cevapla. Hata ise düzelt, doğruysa nedenini açıkla.

## 3. Kararlar (Mert'in onayladıkları, bağlayıcı)

### Genel
0. **Her şey kılavuzda ve gerçek konsolda nasılsa birebir öyle** (2. oturum). Mert'in sözü: "mantığı boşver, kılavuzda ve gerçekte ne diyorsa birebir olması gerekiyor, onu hiç unutma".
   - Mert'e bir davranışın mantıklı gelip gelmediğini **sorma**; kılavuzdan doğrula.
   - Kılavuzda yoksa `TODO(verify)` ile tahmin et ve bildir.
1. **Fiziksel konsolda olmayan kolaylık yok.** İzin verilen ekstralar yalnızca şunlar (konsolun dışında):
   - ~~Dinle butonu~~ (karar 46 ile kaldırıldı).
   - Hoparlör dinle anahtarı.
   - Source player ve site kutusu.

   Mert kendisi istese bile önce "gerçek konsolda bu yapılamıyor" de. (`CLAUDE.md` ilke 3.)
2. **Kılavuz plana üstün gelir** (1. oturum, Mert'e bildirildi). Örnek: fabrika patch'i RM s.16 tablosuna göre yapıldı. Plan §7'deki Öneri'yi değiştirmek açık soru (bkz. §9).

### Arayüz
3. **Ekran knob'ları sürüklenmez; dokun ve çevir.** Ekrandaki knob'a dokunulur, sonra Centralogic'in 8 multifunction knob'uyla çevrilir (OM s.18).
   - Dokunulan knob pembe çerçeve alır, aynı satırdakiler beyaz (OM s.20, RM s.13, 19, 30).
   - Aynı satırın knob'una tekrar basınca o satırın penceresi açılır (RM s.13, 15).
4. **Panel knob'ları (encoder'lar):** Fareyle yukarı/aşağı sürüklenir ya da tekerlekle çevrilir.
   - Shift basılıyken ince adım.
   - Değer ibresi olmayan knob kapağı her adımda 12° döner.
5. **Boyutlandırma:** Konsol 2546×1300 px'lik sabit bir tuvalde çizilip pencereye ölçekleniyor (`src/ui/Console.tsx`). Mert: "şimdilik böyle kalsın". **8. adıma kadar dokunma.**
6. **Panelde bölüm adları yazılmaz** (ör. "Centralogic"). Soldaki ızgarada soluk "CL5" yazısı var. Yamaha logosu hâlâ açık konu; ekleme.
7. **Üst panelde eğim yok, yalnızca gölge** (2. oturum). Gerçekte üst bölüm kullanıcıya doğru eğiktir; site bunu yalnızca ışık ve gölgeyle hissettirir (`console.css`):
   - Üst kenarda ince parlama.
   - Menteşede kalınlık şeridi (`.row-top::after`).
   - Fader bölümüne düşen gölge.

   CSS 3D eğim iki kez denendi: geriye 12° ("çok yatmış"), sonra öne 4° ("olmadı"). Mert "eski haline döndür, sadece gölge" dedi. **Transform ile eğim ekleme.**
8. **Dokunmatik ekranda çok hafif cam hissi** (2. oturum). `.display-frame::after` şunları ekler:
   - Çapraz yansıma.
   - Aydınlık üst kenar.
   - İç gölge.

   Katman `pointer-events: none`, tıklamayı engellemez. Hafif kalmalı.
9. **GAIN/PAN/ASSIGN LED'i ve şerit LED'leri büyütüldü** (2. oturum; Mert GAIN ışığını göremedi). Ölçek kuralına dokunulmadı, yalnızca LED boyutu değişti.

### Ses kaynağı
10. **26 kanal, Cambridge MT, m4a** (2. oturum).
    - Mert 25 parça yükledi; overhead'ler L/R ayrı olduğu için 26 dosya oldu.
    - Dosyalar sırayla Rio3224-D giriş 1-26'ya bağlı. Fabrikada DANTE 1-26 → CH 1-26.
    - Liste `public/audio/channels.json`'da.
11. **Ses sürekli akar** (Mert: "rioya takılmış gibi … sinyal kanallara sürekli gelecek"). Konsol fabrika durumunda açılır; sonrasını kullanıcı yönetir.
12. **Source player** (Mert: "olmazsa olmaz"). Konsolun parçası değil, sahnedeki grubun yerini tutar. Soldaki ızgaranın altında durur.
    - Kontroller: başa al, 10 sn geri, oynat/duraklat, durdur (duraklat ve başa al), 10 sn ileri, LOOP, konum çubuğu, info.
    - Açılışta çalar; loop açık.
    - Info kutusu İngilizce. Konsolun parçası olmadığını, seslerin Rio 1-26'ya sürekli geldiğini, GAIN'in çalıştığını söyler; giriş listesini ve kaynağı gösterir.
    - Mert sormadan yeni özellik ekleme.
13. **Rio head amp GAIN'i gerçekten çalışır.**
    - Dosya, `refGain` ayarında kaydedildiği seviyede çalar; her dB gain bir dB seviye ekler.
    - 0 dBFS üstü AD'de sert kırpılır.
    - Fabrika −6 dB'de sinyal çok düşüktür; kullanıcı gain yapmayı öğrenir.
14. **Açılışta line check** (Mert: "kanalları isimlendir, hafif gain ile başlat ki 0 ses olmasın"). Kod: `src/model/lineCheck.ts`.
    - Scene 000'ın üstüne uygulanır: CH1-26 adları, Rio gain'i (refGain − 12 dB) ve CH1-26 fader'ları 0 dB.
    - `createInitialConsole()` saf Scene 000 kalır. Store `applyLineCheck` uygular; sahne "E" gösterir.
    - Scene 000 recall yapılınca fabrika adları ve −6 dB geri gelmeli.
15. **Giriş metreleri şimdiden çalışır** (Mert'in isteği). Seviye patch zincirini izler. Ölçüm noktası artık METER ekranından seçilir (`ConsoleState.meter`); başlangıç değeri 4. oturumda PRE FADER'dan **PRE D.GAIN**'e çevrildi: RM s.119 ekran görüntüsü fabrika durumunda çekilmiş ve orada PRE D.GAIN yanık (TODO(verify)).
16. **Fader'lar sesi değiştirir** (Mert: "faderlar da artık çalışsın"). Her kanalın fader'ı, patch'ini izleyerek kendi kaynağının seviyesini belirler.
17. **ON, DCA ve mute group da sesi etkiler** (2. oturum, Mert "devam et" dedi). Kılavuzda DCA ve mute group kanal ON'una bağlıdır (temporary unmute, RM s.69). Bu yüzden dinleme yolu post-ON seviyeyi çalar.
    - Pan, bus'lar ve STEREO master henüz etkisiz; 2. adımda gelecek.

### 16. oturumda Mert'in kararları
65. **EQ ve HPF sesi işler** (Mert, 6 Aralık 2026, kapsam sorusuna cevap: "normalde CL5 nasıl çalışıyorsa birebir öyle, test edilip bozmadan ve aynı olduğundan emin olarak. performansı da optimize olacak"). Karar 49'u EQ ve HPF için değiştirir: giriş kanallarının HPF'si, ATT ve 4 bant EQ'su, çıkış kanallarının (MIX, MATRIX, STEREO, MONO) ATT ve 4 bant EQ'su (LOW'da HPF, HIGH'da LPF). Dinamikler, reverb dışındaki efektler, GEQ/PEQ, Premium Rack yine işlemez. Filtre şekilleri kılavuzda yok: standart biquad tasarımları, `eqDsp.ts` başındaki `TODO(verify)` listesi (§10).

### 15. oturumda Mert'in kararları
64. **Efekt rack'lerinde reverb çalışır** (Mert, 5 Aralık 2026: "şu an reverb çalışsın sadece … birebir aynısını istiyorum … ses işlenemez şeyini de kaldır, sadece belirli konularda olarak değiştir … sesin bozulmasını ve kesilmesini hiç istemiyoruz … plate biraz daha tiz olsun … 2 tane reverb tonumuz olsa yeter … basit olsun, performanslı olsun"). Karar 49'u yalnızca reverb için değiştirir: diğer efektler, EQ, dinamikler, GEQ/PEQ, Premium Rack yine işlemez. Reverb tipleri (REV-X HALL/ROOM/PLATE, REVERB HALL/ROOM/STAGE/PLATE, ST REVERB'ün REV TYPE'ı) üç tondan birini kullanır: HALL (büyük, koyu), ROOM (küçük), PLATE (yoğun, parlak); STAGE hall gibi. Kullanılan parametreler: REV TIME, INI. DLY, MIX BAL, BYPASS. Kendi DSP'miz (Freeverb türü, kütüphane yok). Sahnedeki kablolar ve dinleme değişmedi: reverb dönüşü her sinyal gibi patch'i izler.

### 14. oturumda Mert'in kararları
63. **EQ farkları düzeltilir, dal `main`'e birleşir ve site yayına alınır** (Mert: "düzelt öyle geç", "maine geçir de artık yayına geçelim komple", 8 Ekim 2026). EQ denetiminin 7 farkı düzeltildi (§6 madde 133). Firefox/Safari denemesi (test listesi "Adım 8 (a)") hâlâ Mert'te.

### 13. oturumda Mert'in kararları
59. **Ses dosyaları 80 kbps** (Mert, önerilen seçenek). 26 m4a ffmpeg'in AAC kodlayıcısıyla mono 44.1 kHz 80 kbps'e yeniden kodlandı: 66 → 40 MB. Kontrol: hepsi yine aynı uzunlukta (224.419 sn), ch01/ch14 örnek örnek hizalı (fark sinyalin 31-37 dB altında), RMS farkı 0.03 dB; `refGain`'ler değişmedi. Eski dosyalar git geçmişinde.
60. **Cambridge MT lisansı: olduğu gibi yayınla** (Mert: "Olduğu gibi yayınla"; riski Mert üstlendi, §9 madde 4 kapandı). Yeniden önerme.
61. **Yasal not yalnızca ABOUT'ta** (Mert, önerilen). Sayfaya satır eklenmez.
62. **13. oturumun dalı `main`'e birleşir** (Mert: "Evet, PR aç ve birleştir"). Logo yerinde kaldı (karar 47; Mert'e söylendi, itiraz etmedi).
57. **İki el gerektiren işlemler genişletilmez** (Mert: "iki eli boşver"; §9 madde 2b kapandı). [SEL]+[SEL], [SEL]+RECALL, INC+DEC fareyle yapılamaz; ABOUT'taki "Two at once" ve test listesindeki "Henüz yapılmayanlar" bunu söylüyor. "Tut-kaydır-bırak" yalnızca USER DEFINED tuşlarında kalır (madde 123). Yeniden önerme.
58. **PAGE CHANGE PREVIOUS/NEXT PAGE kılavuz ne derse o** (Mert: "klavuz ne derse o"; §9 madde 2c kapandı). Kılavuz: "Display the previous/next page." (RM s.201); sayfa = sekme ("Tabs enable you to switch between multiple pages", OM s.19). Uygulama §6 madde 125.

### 12. oturumda Mert'in kararları
47. **Yamaha logosu kullanılır** (Mert: "Yamaha logosu kullan"; plan §12 madde 3 kapandı). Kendi çizimimiz: diyapazonlu amblem + YAMAHA yazısı, yanında "DIGITAL MIXING CONSOLE" ve CL5 harfleri, çıkış metrelerinin altında (`Console.tsx MakerLogo/ModelName`). Gerçekte logo dokunmatik ekranın üstündedir (OM s.9 çizimi); sabit tuvalde orada yer yok (karar 5), 8. adımda yeniden bakılabilir.
48. **Repo özel kalır** (plan §12 madde 4 kapandı).
49. **İşlemciler şimdilik sesi işlemez** (15. oturumda reverb için değişti, karar 64; "şimdilik hayır işlemesin ileride belki ekleriz"; plan §12 madde 5 kapandı).
50. **Şarkı adı info kutusuna yazılmaz** ("gerek yok"; §9 madde 4'ün ikinci yarısı kapandı).
51. **Fabrika patch'i plana yazıldı** (Mert "tamamdır sorun yok"; §9 madde 1 kapandı): plan §7 artık RM s.16 tablosu.
52. **ABOUT sayfası** (Mert: "bir info tuşu ekle uygun bir yere … projenin ne olduğunu, neleri barındırdığını, nelerin tasarım açısından bilerek çalışmıyor hale getirdiğimizi … iki parmaklı işlem … dokunmatik … bilgisini"): site kutusunun ikinci satırında **ABOUT** düğmesi; sayfa ölçeklenen tuvalin dışında (portal), İngilizce (arayüz dili). `About.tsx`. Bölümler: What it is for, Left out on purpose, The sound, Playing a console with a mouse, Not on a real CL5, Good to know, marka notu. CLAUDE.md ilke 3'e eklendi.
53. **7. adımı bitir, küçük arayüz eksiklerini tamamla** (Mert: "Bunların hepsini yap … komple bitir").
54. **INPUT DELAY ve OUTPUT PORT DELAY sesi geciktirmez** (Mert: "HAYIR"). Ayarlar tutulur, ekranda görünür; ABOUT'ta "Left out on purpose" altında yazıyor. Kapsam dışı, yeniden önerme.
55. **Surround ses yolu yapılmaz** (Mert: "HAYIR"). BUS SETUP'taki Surround modu, surround pan ekranları ve tuşları ayar olarak çalışır; ses stereo kalır, surround monitör yok. Kapsam dışı, yeniden önerme.
56. **12. oturumun dalı `main`'e birleştirilir** (Mert: "EVET").

### 11. oturumda Mert'in kararları
43. **5. ve 6. adım bitti** (Mert, durum özeti ve "onaylar mısın, onaylarsan 7.1'den başlarım" sorusundan sonra: "devam!"). Vercel'de denediğini ayrıca söylemedi.
44. **7. adımın parçaları** (Claude önerdi, Mert "devam!" dedi): 7.1 oscillator'ın gerçek sinyali, 7.2 USER DEFINED key ile sahne işleri (INC/DEC/DIRECT RECALL, STORE/RECALL UNDO), 7.3 CUSTOM FADER BANK'ın sahnede saklanması (RM s.210).
45. **Talkback = bilgisayarın mikrofonu** (Mert, iki seçenekten "b"): bilgisayarın mikrofonu ön paneldeki TALKBACK jakına takılı mikrofon sayılır. Claude'un uygulama seçimleri (Mert'e bildirildi; itiraz ederse değişir): izin **TALKBACK ON ilk açıldığında** istenir (açılışta değil); izin verilince mikrofon "takılı" kalır (ON kapalıyken de TALKBACK IN metresi okur); ön paneldeki **TALKBACK LEVEL** knob'u (OM s.16) PHONES LEVEL'ın yanında, site kutusunun ikinci satırında (0-10, 6 = 0 dB, adım başına 5 dB, TODO(verify)); AD 0 dBFS'te kırpar; tarayıcının yankı giderici açık, otomatik kazanç kapalı; +48V ve GC sese etki etmez.

46. **Bas-dinle butonu kaldırıldı, yerine TONMEISTER IEM** (Mert, 6 Eki: "kanalların üstünde dinleme butonu ... tamamen kaldırıyorum, onun yerine stage'e alt kısma bir de tonmeister IEM'i ekle, kim ne dinlemek istiyorsa oraya gönderir patchler; geliştirmeyi bozmadan dikkatli şekilde kaldıralım"). Kararlar 36-37'nin yerini aldı. Konsola hiçbir ekstra yok; dinleme yalnızca PHONES (cue dahil) ve sahne hoparlörleri. TONMEISTER IEM: FOH'ta CL5'in sağında stereo IEM (girişler TML/TMR, dinle anahtarı açılışta kapalı, kablosuz); diğer IEM'ler gibi çalışır. Ad "TONMEISTER IEM" (Claude'un seçimi, Mert değiştirebilir).

### 10. oturumda Mert'in kararları
42. **6. adıma 5.3/5.4'ten önce geçildi** (Mert: "6. Rack'ler: başla"). 5.3 dinle butonu ve 5.4 bitti testi sırada bekliyor; 5. adım onaylanmış sayılmaz.
39. **Sahne SAVE/LOAD'a girer** (açık soru 0c'nin cevabı; Mert: "evet gelsin"). Kablolar, dinle anahtarları, PHONES/STAGE ve PHONES LEVEL dosyanın `stage` alanında (`saveLoad.ts`). Sahne konsol hafızası değil: scene recall ona dokunmaz, değiştirmek sahneye "E" koymaz.
40. **5.2'nin tasarım ayrıntıları** (Claude'un seçimi, Mert'e bildirildi; itiraz ederse değişir):
    - ~~Site kutusu ızgaranın üstünde~~ (karar 41 ile değişti).
    - PHONES LEVEL knob'u konsolun ön panelinde (OM s.16), üstten görünmediği için bu kutuda. 0-10, ses yasası 40·log10(pos/10) dB (TODO(verify)), açılışta 10 (eski ses yüksekliği).
    - Açılışta hiç kablo yok; dinle anahtarlarından yalnızca PA L/R ve SUB L/R açık.
    - Bir jaka tek kablo girer; dolu jaka takılan kablo eskisini çıkarır. Fişe basınca kablo çıkar. Önce hoparlör girişine, sonra jaka basılır; Esc ya da boş zemin vazgeçer.
    - Hoparlörlerde SIGNAL lambası (aktif hoparlörlerde bulunur), eşiği −60 dBFS (TODO(verify)).
    - Wedge'ler bilgisayarda ortadan −3 dB her iki yana.
41. **5.2 düzeltmeleri** (Mert, 6 Ekim 2026, ekran görüntüsüyle: "mükemmel olmuş, sadece şunlar"):
    - Site kutusu **source player'ın altında**, iki görünümde de aynı yerde (sahne görünümü kendi sol sütununda source player'ı ve kutuyu çizer). Source player gibi bir **i** düğmesi var: info kutusu kutunun ve sahnenin ne için olduğunu, CL5'te olmadığını anlatır (`SiteBar.tsx Info`).
    - Kablo **fareyi izler**: girişe basınca kablo elde, ucunda fiş, fareyle gezer; jaka basınca takılır.
    - Sahne gerçeğe yakın: PA tepeleri ve **SUB L/R** sahnenin ön köşelerinde (sahne dışında, ground stack), **SIDE FILL L/R** sahnenin iki yanında, Rio sahnenin arkasında, FOH seyirci alanında (CL5 ve OMNI OUT). Mert "PA'lar FOH'ta olmalı mı?" diye sordu: hayır, PA sahnenin iki yanında durur ya da asılır; FOH miksaj masasının seyirci içindeki yeridir. Sub'lar yalnızca bası çalar: motorda 100 Hz, 24 dB/oktav alçak geçiren filtre (aktif sub'ın kendi crossover'ı, site tahmini).

### 9. oturumda Mert'in kararları
28. **2. adımda dinleme (açık soru 0'ın cevabı):** Hoparlörler (5. adım) gelene kadar STEREO L/R çıkışı (POST ON: fader, BAL ve ON'dan sonra) doğrudan bilgisayarın sol/sağ hoparlörüne gider. MONO duyulmaz, yalnızca metrede. Hoparlör trimi ×0.2 (`engine.ts SPEAKER_TRIM`, eski geçici yolla aynı ses yüksekliği; metreler gerçek bus seviyesini gösterir). 5. adımda bu bağlantı gerçek hoparlör zinciriyle değiştirilecek.
29. **Line check STEREO'yu da 0 dB yapar** (Mert "Evet, ST 0 dB" dedi). Scene 000'da STEREO fader'ı −∞; line check olmadan açılışta ses gelmezdi. Scene 000 recall'u −∞'u geri getirir.
30. **2. adım bitti** (Mert: "tamamdır her şey çalışıyor devam edebilirsin"). Sıradaki 3. adım.
31. **3. adım bitti** (Mert: "evet devam lütfen"). Sıradaki 4. adım.
32. **MIX'lerin fabrika TO ST'si kapalı** (kılavuzla düzeltildi, Mert'e bildirildi): RM s.51 TO STEREO/MONO ekran görüntülerinde (8ch ve OUTPUT) MIX'lerin ST ve MONO düğmeleri sönük. Eski tahmin (açık) `scene000.ts`'ten kaldırıldı.
33. **4. adım bitti** (Mert: "devam edelim").
34. **5. adım dinleme kaynağı** (Mert, önerilen seçenek): bilgisayarın hoparlörü bir anahtarla **PHONES** (konsolun kulaklık çıkışı; açılışta seçili) ya da **SAHNE** (dinle anahtarı açık hoparlörler) çalar, ikisi karışmaz. Karar 28'in yerini aldı: 5.1'den beri hoparlör PHONES'u çalıyor (fabrikada MONITOR kaynağı STEREO olduğu için açılışta yine STEREO duyulur).
35. **Sanal sahne ayrı görünümde** (Mert): sayfanın üstünde CONSOLE / STAGE geçişi; STAGE'de sahne ve bağlantı paneli tam ekran, ses akmaya devam eder. Konsolun ölçeğine dokunulmaz (karar 5).
36. ~~**Dinle butonu panel şeritlerinde** (Mert): Block A, Centralogic ve Block C'deki her şeritte, kanal adı ekranının hemen üstünde, konsoldan farklı renkte küçük düğme; şeritte ne varsa onu dinletir.
37. **Dinle noktası** (Mert): giriş kanalında fader öncesi (patch, gain, digital gain, insert; fader inik ya da ON kapalıyken de duyulur), MIX/MATRIX'te çıkış (POST ON).~~ **36 ve 37 karar 46 ile kaldırıldı.**
38. **5.1 kabul** (Mert durum listesinden sonra: "Tamam güncelle, şimdiye kadar birleştirip yeni sessiona hazırla"). 5.1'i kulakla denediğini ayrıca söylemedi; yeni oturumda §5a'yı sor.

### 8. oturumda Mert'in onayladıkları
25. **1. adım bitti** (Mert: "tamamdır bitti diye onay veriyorum"). Sıradaki 2. adım.
26. **Kanal ikonları çizilir** (Mert istedi): PATCH/NAME ICON düğmeleri ve dokunmatik ekranda kanal numarası/adının gösterildiği yerler (kılavuzun saydığı yerler, §6 madde 68c). Fader üstündeki panel ad ekranlarında ikon yok (kılavuz ve web kontrolü; Mert sordu). Yamaha'nın bitmap'leri kopyalanmaz, kendi SVG çizimlerimiz kullanılır.
27. **Line check ikonları** (Mert istedi): CH1-26 kaynağın ikonunu alır (`lineCheck.ts` `LINE_CHECK[].icon`): Kick, Snare, Hi-Hat (ride/crash için de, zil ikonu yok), DrumKit (overhead'ler), Tom, E.Bass, BassAmp, A.Guitar, E.Guitar, vokaller fabrikadaki Dynamic. Scene 000 recall fabrika ikonuna (Dynamic) döndürür.

### 5. oturumda Mert'in onayladıkları
22. **1. adımı hızlandırma kararı** (Mert: "hızlandırma kararını onaylıyorum"): Donanıma bağlı ekranlar (MIDI/GPI, WORD CLOCK/SLOT, NETWORK, CASCADE, DATE/TIME, CONSOLE LOCK, RECORDER/USB, NUENDO LIVE vb.) birebir çizilir, düğmeler basılır ve ayarlar tutulur, ama arkalarında cihaz yoktur; davranış tasarlanmaz. İstisna: **SAVE/LOAD** gerçekten çalışır (JSON indir/yükle, CLAUDE.md ilke 6). Plan §4.3 / §12 madde 2 açık sorusu bu yolla geçici olarak kapanmış sayılır.
23. **Startup Menu yapılmayacak** (RM s.245-248: fabrika sıfırlama, dokunmatik ekran/fader/LED kalibrasyonu, port trim). Mert'in sözü: "kolaysa yap, kolay değilse yapma; projenin amacı belli, gerçekten gerekli olursa, gerçek dünyada sık kullanılırsa yapılsın". Bakım menüsü, routing öğretimiyle ilgisi yok; 1. adımın "bitti" kontrolünde kapsam dışı sayılır. İleride gerekirse yeniden ele alınır.
24. **1. adımın kalanı ve sırası** (Mert'e bildirildi, "devam" dedi): PREMIUM RACK + AUTOMIXER → SCENE LIST → USER SETUP (keys/knobs, custom fader, preference, user level) → kalan SETUP + RECORDER + HELP + I/O AMP/WIRELESS/EXTERNAL HA + SURROUND + DANTE INPUT PATCH LIBRARY + patch onayı → Function Tree son kontrolü (Startup Menu kapsam dışı, karar 23). Tahmin 4-6 oturum.

### 4. oturumda Mert'in onayladıkları
20. **Sıra:** Mert önce LR-MONO + HPF/EQ + DYNAMICS'i, sonra "LIBRARY, MONITOR ekranı, METER ekranı"nı istedi; ardından yeni özellik yerine "kontrol et ve test et" dedi. Sıradaki iş için açık onay yok; yeni oturumda §7'deki sırayı önerip Mert'e sor.
21. **Kılavuzda olmayan preset içerikleri** tahmini adlarla ve fabrika değerleriyle konuldu (`libraryPresets.ts`, TODO(verify)); Mert'e bildirildi, itiraz etmedi. CL Data List PDF'i istenecek (§9).

### Davranış (Mert sordu, kılavuzla doğrulandı, "tamam" dedi)
18. **Çoklu DCA'da seviyeler dB olarak toplanır** (RM s.65). DCA 1 açık, DCA 2 −∞ iken kanal susar; bu doğru davranış.
    - Mert DCA'ya giden sinyalin görünmesini istedi. Eklenenler:
      - DCA şerit metresi: üyelerin en yüksek seviyesini gösterir (TODO(verify)).
      - OVERVIEW'da DCA üye listesi.
19. **CH LINK, CH LINK SET penceresinden kurulur.** İki SEL'e aynı anda basmak fareyle mümkün değil (tek işaretçi); kılavuzdaki ikinci yol kullanılıyor (RM s.77, s.80). Mert link'i bu yolla kurup test etti.
    - Mert'in bulduğu hata düzeltildi: önceden yalnızca ilk kanal grubu yönetiyordu. Artık gruptaki her kanal lider olabiliyor.

## 4. Kaynaklar ve gerçekler

### Kılavuzlar
- `docs/manuals/cl5_en_om_e0.pdf`: Owner's Manual e0, 67 sayfa.
- `docs/manuals/cl5_3_1_en_rm_d1.pdf`: Reference Manual d1 (V3.1), 302 sayfa.
- İkisinde de PDF sayfa numarası basılı sayfa numarasıyla aynı.
- Repo özel. Yine de PDF'leri herkese açık bir yere kopyalama.
- **RM s.2-5:** İçindekiler ve **Function Tree**. 1. adımın "bitti" kontrolü bu listeye göre yapılır.
- **RM s.299:** Parametre aralıkları.

### Kılavuzdan metin ve görüntü çıkarma (sandbox'ta)
```
pdftotext -f N -l N docs/manuals/<pdf> -          # tek sayfa metin
pdfimages -list -f N -l N docs/manuals/<pdf>     # sayfadaki gömülü ekran görüntüleri
pdfimages -png -f N -l N docs/manuals/<pdf> out/p # görüntüleri çıkar (asıl ekran görüntüleri bunlar)
pdftoppm -f N -l N -r 400 -png docs/manuals/<pdf> out/hi  # çizimleri yüksek çözünürlükte render et
convert in.png -crop WxH+X+Y -resize 150% out.png         # ImageMagick ile kırp/büyüt
```
- PIL yok; ImageMagick (`convert`) var.
- Ekranın gerçek çözünürlüğü 800×600. Popup görüntüleri 646×591 civarı.

### Kılavuzdan doğrulanmış bilgiler (1. oturum)
- **Kanal sayıları:** 72 mono, 8 ST IN (her biri L/R ayrı kanal), 24 MIX, 8 MATRIX, STEREO L/R, MONO, 16 DCA, 8 mute group (OM s.9, RM s.26, s.299).
- **Fabrika patch'i (RM s.16).**
  - Girişler: CH1-64 ← DANTE1-64, CH65-72 ← OMNI1-8, ST IN 1L-8R ← FX1L(A)-FX8R(B).
  - DANTE çıkışları:
    - 1-24 ← MIX1-24, 25-32 ← MATRIX1-8.
    - 33/34 ← ST L/R, 35 ← MONO.
    - 36/37 ← MONITOR L/R, 38 ← MONITOR C, 39/40 ← CUE L/R.
  - SLOT çıkışları:
    - SLOT1 1-16 ← MIX1-16.
    - SLOT2 1-8 ← MIX17-24, SLOT2 9-16 ← MATRIX1-8.
    - SLOT3 1-8 ← ST L/R, MONO, MONI L/R/C, CUE L/R.
  - Diğer çıkışlar:
    - OMNI OUT 1-6 ← MIX1-6, OMNI OUT 7/8 ← ST L/R.
    - FX1L(A)-FX8L(A) ← MIX17-24.
    - DIGITAL OUT ve RECORDER IN ← ST L/R.
- **Dante:** DANTE1 = `Y001-001` (RM s.28). Rio3224-D: 32 giriş, 16 analog ve 8 AES/EBU çıkış.
- **Head amp:** Varsayılan −6 dB, aralık −6…+66 dB, +48V kapalı (OM s.11, RM s.31).
- **Fabrika adları:** "ch 1", "MX 1", "Rt1L" (RM s.13, 18, 32). Girişler mavi ve "Dynamic", MIX turuncu ve "Blank".
- **Aralıklar (RM s.299):**
  - Fader: 1024 adım, −∞ ve −138…+10 dB.
  - Pan: L63-R63.
  - Dijital gain: −96…+24 dB.
- **Bank tuşları ve ekran davranışları:** OM s.10-15, 20-21, 28-29; RM s.12-13, 17, 19, 27, 209.

### 2. oturumda öğrenilen kılavuz bilgileri
- **Send'ler.**
  - RM s.15: OVERVIEW'da FIXED bus'ın send yerinde **SEND ON/OFF butonu** çıkar. STEREO çiftte sol knob PAN olur.
  - RM s.37-39: MIX SEND / MATRIX SEND penceresi. FIXED bus SELECTED CHANNEL VIEW'da gri daire olarak görünür. RM s.38 görüntüsünde MATRIX send'leri POST.
  - RM s.223: BUS SETUP fabrika durumu; bütün çiftler MONO×2, VARI [PRE FADER].
  - OM s.30, RM s.40: SENDS ON FADER. Send açıkken kanal ekranı ters renk olur, altında ⊙hedef yazar.
- **TO STEREO/MONO.**
  - RM s.33-36: LCR modu ve CSR.
  - RM s.34 ve s.39 görüntüleri: ST IN'de iki MODE butonu var (ST/MONO↔LCR ve PAN↔BALANCE).
- **INSERT / DIRECT OUT.**
  - RM s.20: Insert kaynak tablosu:
    - CH1-16, 17-32, 33-48, 49-64: her biri 16.
    - CH65-72: 8.
    - MIX/ST/MONO: 30 (surround'da 24).
    - MATRIX: 8.
  - RM s.21-24: Fabrika insert noktası PRE EQ, direct out noktası PRE HPF; 1ch akış düzeni.
  - RM s.23: Insert port kategorileri. RM s.25: Direct out kategorileri.
- **DCA ve mute.**
  - RM s.65: CH JOB menüsü. DCA seviyeleri dB olarak toplanır.
  - RM s.66 ve s.71 görüntüleri: Adlar "DCA 1"…"DCA10", "MUTE1". POST ONLY; dimmer −∞.
  - RM s.67: DCA üye listesi 15 ve daha fazla kanalda kayar.
  - RM s.69: Temporary unmute için iki örnek; testlerde birebir var.
  - RM s.70-73: Mute dimmer ve mute safe.
  - RM s.14: OVERVIEW mute satırında S (mute safe) ve turuncu (dimmer). DCA alanına basınca atama penceresi açılır.
- **CH LINK.**
  - RM s.76-80: Bağlanan parametreler.
  - RM s.77 görüntüsü: Yeni grupta CH ON ve MUTE dışında her şey açık.
  - CH LINK SET ile bağlama.
- **Metre:** RM s.119, giriş ölçüm noktaları.

### 4. oturumda öğrenilen kılavuz bilgileri
- **ST IN LR-MONO SELECT** (RM s.42-43, s.299): LR / LL (L-MONO) / RR (R-MONO) / MONO (LR-MONO). SELECTED CHANNEL VIEW'da INSERT/DIRECT OUT yerinde 2×2 alan (LR, MONO üstte; LL, RR altta). OVERVIEW düğmesi LR → LL → RR → MONO → LR döner.
- **HPF/EQ** (RM s.58-60): 1ch'de ATT (−96…0 dB), TYPE I/II, LOW SHELVING, HPF (yalnızca çıkış), HIGH SHELVING, LPF, FLAT, RTA ON/HOLD, EQ IN/OUT metreleri, HPF ON + FREQUENCY + −6/−12 dB/oct, HA HPF göstergesi (harici head amp). 8ch: kanal düğmesi, grafik + TYPE, ON + Σ, HPF knob + ON. Izgara sekmeleri yalnızca gösterir. Fabrika: HPF 80 Hz kapalı, −12 dB/oct, TYPE I, ATT 0.
- **DYNAMICS** (RM s.61-64, s.299): giriş Dyn1 GATE/DUCKING/COMPRESSOR/EXPANDER, Dyn2 COMPRESSOR/COMPANDER-H/COMPANDER-S/DE-ESSER, çıkış Dyn1 COMPRESSOR/EXPANDER/COMPANDER-H/-S. Tip başına parametreler ve fabrika değerleri RM s.62 görüntülerinde (gate −26/−56/0/2.33m/304m; comp −8/2.5:1/30/229m/0.0/2; compander −10/3.5:1/1/229m/0.0/6; de-esser −8/2.000k/HPF/1.6). KEY IN SOURCE: SELF PRE/POST EQ, MIX OUT 21-24, 8'li bloktaki kanalların POST EQ'su (RM s.63). 8ch'de grafiğe basınca 1ch açılır.
- **Araç düğmeleri** (OM s.22, s.26-27): DEFAULT onay sorar; COPY tek kanal ister; PASTE/COMPARE tampon boşsa basılamaz; EQ girişten girişe/çıkıştan çıkışa, dinamik yalnızca aynı tipe yapıştırılır; 8ch ve ızgarada kanal düğmelerinde sürükleyerek aralık seçilir (OM s.24), PASTE ve DEFAULT hepsine uygulanır.
- **TOUCH AND TURN** (RM s.204): Fabrikada USER DEFINED knob [4]'e (panelde D) atanmış. Pembe çerçeve, bu knob'un çevireceği knob'dur.

- **LIBRARY** (OM s.23-26, RM s.48, s.57, s.64, s.299): Sarı başlıklı pencere; 11 satır, vurgu 6. satırda; R = salt okunur; altta knob, STORE, RECALL, CLEAR. STORE → LIBRARY STORE (klavye) → onay. Başlığa basınca LIBRARY TITLE EDIT. Herhangi bir multifunction knob vurguyu kaydırır. Çıkış kanal kütüphanesinde CURRENT TYPE ve CONFLICT. Dinamik kaydı uygun olmayan işlemciye çağrılamaz. Kanal kaydı çağrılınca kanal link grubundan çıkar. Preset ad ve değerleri kılavuzda **yok** (ayrı "CL Data List" belgesi).
- **MONITOR** (RM s.102-118): Ekranda 4 alan; MONITOR/CUE/OSCILLATOR/TALKBACK pencereleri sarı başlıklı. Fabrika: STEREO, OUTPUT açık, PHONES LEVEL LINK açık, CUE INTERRUPTION açık, MIX CUE, PFL/PRE PAN/PFL, oscillator PINK NOISE −40, ODD 1 kHz / EVEN 400 Hz. MONITOR OUT L/R/C fabrikada DANTE 36/37/38, CUE OUT L/R DANTE 39/40 (çıkış patch'i). Cue grupları: OUTPUT < DCA < INPUT < OTHER; yukarı geçince alttaki saklanır, üstteki kapanınca geri gelir (RM s.110). CUE MODE değişince bütün cue'lar silinir. Function access area'daki CUE metresi maviye döner, grup kısaltmasını gösterir; basınca cue'lar silinir (RM s.111-112).
- **METER** (RM s.119-122): INPUT (CH1-72 + ST IN), OUTPUT (MIX, MATRIX, ST/MONO, CUE, MONITOR), RTA (61 bant 1/6 oktav, CURSOR, CUE OVERRIDE, BALLISTICS FAST/SLOW, HOLD, kaynak düğmeleri). Metre grubuna basınca o bank Centralogic'e gelir. Altta Centralogic fader göstergesi (resim 546 px, kalan 54 px bu şerit).

### 5. oturumda öğrenilen kılavuz bilgileri
- **DCA CUE** (RM s.67): DCA'nın CUE'su açıkken üye kanalların CUE tuşları yanıp söner.
- **VIRTUAL RACK** (RM s.124-128, s.145): GEQ rack 1-16 (31BandGEQ, Flex15GEQ, 8BandPEQ; rack 1'de 16ch/8ch Automixer: 1-8 / 1-4. rack'leri kaplar), EFFECT rack 1-8 (+EFFECT), PREMIUM rack 1-8 (7 işlemci, DUAL/STEREO; U76 2 birim, çift numaralı rack'e takılamaz). Rack başına 2 SAFE (A/B). Modül değişince patch silinir. RACK MOUNTER'da seçim OK ile uygulanır.
- **Fabrika rack'leri** (RM s.125 ve s.145 ekran görüntüleri): GEQ 1-8 31BandGEQ (ON yanık); FX1-8 REV-X Hall, REV-X Room, REV-X Plate, Reverb Hall, Reverb Room, Reverb Plate, Echo, Mono Delay; MIX17-24 → FX1-8 L, FX → ST IN 1-8 (RM s.137); Premium boş.
- **Rack CH SELECT** (RM s.126): giriş kategorileri OUT CH, ST/MONO, INSERT1/2 OUT (CH1-32, 33-64, 65-72, MIX/MATRIX, ST/MONO); çıkış CH1-32, 33-64, 65-72, INSERT1/2 IN aynı gruplar. GEQ 9-16'da yalnızca çıkış kanalı insert'leri. Çıkışın birden fazla hedefi olabilir (RM s.138).
- **Insert eşleşmesi** (RM s.23 ve s.126 NOTE): GEQ/PEQ/Premium'a insert out ya da in patch'lenince karşı nokta aynı rack'e atanır ve INSERT açılır; biri kaldırılınca ikisi de kalkar ve INSERT kapanır. EFFECT'te bu yok.
- **GEQ EDIT** (RM s.129-131): ±15 dB, FADER ASSIGN grupları 20-100, 63-315, 200-1k, 630-3.15k, 2k-10k, 4k-20k (8'er bant); Centralogic ON tuşu bant düz değilse yanar, basınca düzler, tekrar basınca geri getirir (V2.0); başka rack/ekrana geçince atama kalkar, aynı rack'e dönünce geri gelir; pencere kapanınca kalkar. Flex15GEQ en fazla 15 bant; sekmeler xA/xB; AVAILABLE BANDS. RACK LINK: 31Band'de tek/çift rack, Flex'te A/B.
- **Kütüphaneler** (RM s.153, s.299): GEQ 000 preset + 199; Effect 27 preset (efekt tipleri 1-27) + 172; Premium 000 preset + 100.
- **54 efekt tipi** RM s.260-261 (Data List), parametreleri s.261-272; Premium parametreleri s.273-274; Automixer s.275.
- **ÖNEMLİ, açık soru 7'yi çözer:** Reference Manual'ın sonundaki **Data List** (RM s.254-257) EQ Library List ve DYNAMICS Library List'i içeriyor: preset adları ve değerleri burada. Ayrı bir "CL Data List" PDF'ine gerek yok. `libraryPresets.ts` bu sayfalardan birebir yapılabilir (§7).

### 6. oturumda öğrenilen kılavuz bilgileri
- **Sahne hafızası** (RM s.86-101): 000-300; 000 salt okunur (R), "Initial Data" / yorumu "Initial Setting Data" (RM s.88 görüntüsü). Sahne içeriği RM s.86 listesi (patch, bus, HA, EQ, dinamik, rack, pan, insert/direct out, send'ler, DCA, mute group, channel link + fader ve [ON]). Başlık 16, yorum 32 karakter. STORE çoklu hedefe yazabilir (MULTI SELECT ya da knob basılıyken çevirme). STORE UNDO yalnızca üzerine yazmadan hemen sonra. Recall Safe ve Focus birlikte: biri hariç tutuyorsa çağrılmaz (RM s.73, s.95). Channel link ve bus ayarları Recall Safe'e tabi değil (RM s.73 NOTE). CUT/INSERT numara sırasındayken; INSERT 300'ü aşacaksa kullanılamaz. FADE 0-60 s, [SEL] ile kanal/DCA seçilir; fade sürerken aynı sahne tekrar çağrılırsa fader'lar hedefe atlar (RM s.96-97). GPI OUT ----/TRIGGER/TALLY. PLAYBACK LINK OFFSET 0-99 s, 0.5 s adım, knob 8. PREVIEW: panel ve ekran önizlenen sahneyi gösterir, ses ve metreler mevcut sahnede kalır; cue, monitor, USER DEFINED key/knob, FADE, Dante patch vb. çalışmaz (RM s.100-101). GLOBAL PASTE sekmeleri ve parametreleri RM s.93-94 tablolarında; FROM/TO knob 7 ve 8.
- **PREMIUM RACK pencereleri** (RM s.146-152): ortak üst kısım ASSIST (multifunction knob numaralarını gösterir), LIBRARY, DEFAULT, COPY/PASTE/COMPARE, INPUT/OUTPUT patch, ad kutusu ("Portico5043 / Portico5043 Dual"), BYPASS, CUE; başlık STEREO'da "PREMIUM 1", DUAL'da "PREMIUM 1B". Pencerede bir knob'a basınca o knob'un grubu multifunction knob'lara atanır (RM s.146 4); ince ayar: multifunction knob'u basılı tutup çevir (sitede Shift).
- **ASSIST numaraları** (ekran görüntüleri): 5033 TRIM 1, LF FREQ 2, LF GAIN 3, LMF Q 4, LMF GAIN 5, LMF FREQ 6; 5043 THRESHOLD 2 … GAIN 6; U76 INPUT 1, ATTACK 2, RELEASE 3, RATIO 4, METER 6, OUTPUT 8; Opt-2A GAIN 1, PEAK REDUCTION 3, RATIO 6, METER SELECT 8; EQ-1A LOW BOOST 1, LOW FREQ 2, LOW ATTEN 3, BAND WIDTH 4, HIGH BOOST 5, HIGH FREQ 6, HIGH ATTEN 7, ATTEN SEL 8; Dynamic EQ bant 1 Q/FREQ/RATIO/THRESH 1-4, bant 2 5-8; Buss Comp 369 input adjust 1, comp threshold 3, recovery 4, gain 5, ratio 6, limit threshold 7, recovery 8 (2 boş). Seçili knob'un numarası kırmızı.
- **Parametre aralıkları** RM s.273-274 Data List'te (Premium Rack Processor Parameters). Dynamic EQ başlangıç değerleri RM s.150 görüntüsünde. Buss Comp 369: LINK/METER yalnızca STEREO, VU yalnızca DUAL; threshold'ların gösterilen değeri INPUT ADJUST'a bağlı (RM s.151 1).
- **Premium Rack kütüphanesi** (RM s.153): 101 kayıt (000-100), 000 preset.
- **USER SETUP** (RM s.189-210): kullanıcılar Administrator, Guest ve User (anahtar). Kullanıcıya ait: PREFERENCE, USER DEFINED keys (4 bank × 16) ve knobs (4), assignable encoder, custom fader bank ve MASTER fader, (Guest/User için) USER LEVEL. Administrator FOR GUEST ile Guest'in ayarlarını düzenler; kendi user level'ı yoktur. Atanabilir işlev tabloları: tuşlar RM s.199-203, knob'lar s.204-205, encoder s.207 (liste *1-*14 aynı sayfalarda). TOUCH AND TURN fabrikada knob [4]'te (s.204), encoder fabrikada SELECTED SEND (s.206). ALTERNATE modda SELECTED CHANNEL'da GAIN digital gain'i, send knob'ları PRE/POST'u (basınca ON), HPF/DYN knob'ları basınca on/off yapar; diğer knob'lar çalışmaz (s.198). PREFERENCE maddeleri s.195-196. Custom fader bankları CL5'te A1, A2, B1, C1-C6; MASTER fader A/B (s.209).
- **AUTOMIXER** (RM s.135-137, parametreler s.275): kanal başına group a/b/c, override, man/auto/mute, preset (man/auto/mute), weight -100…15 (TOUCH AND TURN ile); master'da a/b/c için OVERRIDE (override'lı kanal man, diğerleri mute; kapatınca eski mod), PRESET (preset modlarına geçer), MUTE (0.5 sn'de fade out); meters gain/input/output; reset. Kanal göstergesi 1-8 / 9-16 seçer. 16ch rack 1-8'i, 8ch rack 1-4'ü kaplar (RM s.128 NOTE).

## 5. Kod mimarisi (ne nerede, neden)

```
src/model/            Saf TypeScript, UI ve sesten bağımsız. Mutasyonlar immer draft'ı üzerinde.
  ids.ts              Kanal kimlikleri: CH1-72, STIN1L-8R, MIX1-24, MTRX1-8, STL/STR, MONO. channelKind().
  fader.ts            Fader yasası (adım ↔ dB). Ölçek işaretleri tam değerine oturur (0 dB = 0.00).
  scene000.ts         Fabrika değerleri. Kılavuzda olmayan TÜM tahminler burada (TODO(verify)).
  console.ts          ConsoleState: channels, patch, dante, setup, omniHa, buses, links, dcas, muteGroups.
                      Kanalda (2. oturum): lcr, lcrOn, csr, panMode, insertPoint, insertIn, directOutPoint,
                      directOutLevel, muteSafe, tempUnmute.
  patch.ts            Konsol içi patch (input/output/outPort), port kategorileri, FXIN/GEQ/PR portları,
                      INS/DO kaynak metni.
  dante.ts            Dante ağı, DANTE INPUT PATCH, Rio OUTPUT PATCH, cihaz head amp'ları, AUTO SETUP.
  headamp.ts          Head amp porta aittir; headAmpOf(), danteSourceOf().
  banks.ts            Blok bank tanımları, StripTarget.
  surface.ts          Operatör durumu: seçim, banklar, ekran, popup (SEND, TO_STEREO, INSERT_DO, BUS_SETUP,
                      CH_JOB, GROUP_ASSIGN, CH_LINK…), knob odağı, sof, insertApplyAll.
  icons.ts            Kanal ikonları, sample name'ler.
  lineCheck.ts        (2.) Açılıştaki line check: adlar, Rio gain'leri, CH1-26 fader 0 dB.
  meter.ts            (2.) inputChannelLevel: patch zinciri + digital gain + insert kuralı, ölçüm noktası.
                      (9.) outputChannelLevel (motorun ölçtüğü bus seviyesi, OUTPUT_METER_POINTS sırası), barMeterPos
                      (BAR_METER_POINTS ölçeğinde çubuk yüksekliği).
  monitorPath.ts      (9., 5.1) CUE ve MONITOR (OM s.64): cueFeeds (etkin cue grubu: giriş PFL/AFL/POST PAN + PFL TRIM,
                      DCA PRE/POST PAN + DCA TRIM + UNITY, çıkış PFL/AFL + PFL TRIM; stereo taraflar kendi tarafına, mono
                      iki tarafa), monitorSourceFeeds (STEREO, MONO, LCR, DEFINE; MONO MONITOR), monitorFeeds (CUE OUT, PHONES:
                      cue açıkken cue, PHONES LEVEL LINK; MONITOR OUT: CUE INTERRUPTION, DIMMER, ON), monitorSourceRow
                      (MONIL/R/C, CUEL/R port kaynakları). OMNI/PLAYBACK kaynakları ve KEY IN/EFFECT cue'ları sessiz.
  stage.ts            (10., 5.2) Sanal sahne, konsolun parçası değil: SPEAKERS (PA L/R, W1-4, IEM1-2 L/R girişleri, bilgisayardaki
                      yeri L/R/C/ST), STAGE_JACKS (RIO1-16 = Rio OUTPUT 1-16 analog, OMNIOUT1-8), StageState (cables: giriş → jak,
                      listen, hear PHONES|STAGE, phonesLevel 0-10), plug (jak başına tek kablo), unplug, inputAt, phonesLevelGain,
                      stageJacks/jackFeeds (Rio jakı = deviceOutputFeeds, OMNI OUT = portFeeds), stageMix, computerOut (hoparlöre giden
                      { main: L/R, sub: L/R }). (6 Eki) SUB L/R (sub: true) ve SIDE FILL L/R eklendi. Motor: worklet'in 2. çıkışı sub'lar,
                      engine.ts'te 2 × BiquadFilter lowpass 100 Hz → aynı SPEAKER_TRIM düğümü.
  rackPath.ts         (10., 6. adım) Rack'lerden geçen sinyal (işlem yok): rackThrough (rack çıkışı ← hangi rack girişleri; RM s.138:
                      2 IN efekt iki girişi bağlıysa L→L R→R, tek girişi bağlıysa o giriş iki çıkışa; 1 IN efekt L+R iki çıkışa,
                      TODO(verify); GEQ/PEQ/Premium taraf tarafa; 31BandGEQ yalnızca L; BLANK/Automixer sessiz), rackReturns,
                      consoleFeeds (bus → rack girişi (portFeeds) → rack çıkışı → kanal → bus döngüsünü RACK_PASSES=3 kez döner;
                      kendi efektine geri dönen dönüş sonlu kalır), RACK_METER_PORTS + rackPortRows (rack giriş/çıkış metreleri).
                      **Ses yolunda `busFeeds` yerine `consoleFeeds` kullan** (audioBridge böyle). (15.) Reverb'lü rack'in çıkışı =
                      kuru × (1 − MIX BAL) + reverb sütunu × MIX BAL (rackOutputRow); reverbFeeds = reverb girişleri, mixer'a gider.
  oscillator.ts       (11., 7.1) Oscillator'ın konsoldaki yeri (RM s.114-118, OM s.63): **her sinyal satırı = cihaz girişleri +
                      2 oscillator sütunu** (ODD(L), EVEN(R)); `zeroRow(inputs)` / `rowWidth` kullan, `Array(inputs)` yazma. Giriş
                      kanalında kanalın girişinin YERİNE geçer (lrMono.channelInputRow, PRE D.GAIN'den önce), bus'a EKLENİR
                      (signalPath.busFeeds, MIX→ST'den önce); yalnızca OUTPUT açıkken. LEVEL = sütun kazancı; oscSide (2CH'de tek
                      numara/L → ODD, çift/R → EVEN; diğer modlarda hep ODD). OSC_PORTS ("OSC L", "OSC R") + oscPortRows: motor
                      ölçer, rioMeters.ports'a düşer; meter.sourceLevel atanmış kanalda onu okur.
  consoleSources.ts   (11.) Satırlardaki ek kaynaklar tek yerde: CONSOLE_SOURCES (OSC L, OSC R, TB IN), rowWidth, zeroRow,
                      sourceColumn. (15.) FX_WET_SOURCES + fxWetColumn: efekt rack'i 1-8'in reverb sesi L/R, konsol kaynaklarından sonra.
  nodeGraph.ts        (16.) Mikserin düğümleri: consoleGraph(c, dev, n) → {feeds (graph modu), rows (her düğümün giriş
                      satırı), eq (EqParams), order (bir düğüm okuduklarından sonra; döngüde bir kuantum gecikme)}.
                      consoleSources.ts: NODE_IDS = INPUT_IDS + BUS_IDS, nodeColumn(n, id, 'PRE EQ'|'POST EQ'),
                      rowWidth = 51 + 2×123 = 297. signalPath.ts: busFeeds(…, graph): graph modunda satırlar düğüm
                      kolonlarını okur (channelRow/busRow: PRE HPF = patch'li sinyal, PRE EQ, POST EQ); flat mod (testler)
                      eskisi gibi giriş kolonlarına açılır. nodeGraph.test.ts iki modun EQ düzken aynı olduğunu kanıtlar.
  reverb.ts           (15.) Reverb tipleri → ton (hall/room/plate), rackReverb (ayarlar ya da null), rackMixBal. DSP audio/reverbDsp.ts. Yeni bir konsol kaynağı eklerken buraya ekle; engine.ts mixer girişlerini aynı sırayla bağlar.
  talkback.ts         (11.) Talkback (RM s.114-116): talkbackRow (jak sütunu + INPUT TO TALKBACK'in Dante girişi), talkbackTo
                      (ON + ASSIGN), TB_PORT ölçümü. Mikrofon motorda (engine.connectMic, ilk TALKBACK ON'da; karar 45).
  outputPorts.ts      (9.) Çıkış portlarının taşıdığı sinyal: portFeeds (port ← kaynak: STL/STR/MONO POST ON, DO:<ch>
                      direct out noktasında + DIRECT ON + LEVEL, INS1/2:<ch> insert noktasında; port GAIN ve Ø),
                      directOutGain, insertOutGain, portGain, deviceOutputFeeds (Rio OUTPUT PATCH: jak ← konsolun
                      Dante çıkışı). MIX/MATRIX/MONI/CUE kaynakları şimdilik sessiz (4. ve 5. adım).
  signalPath.ts       (9., 4. adım) BUS_IDS = STL, STR, MONO, MIX1-24, MTRX1-8 (motorun sırası; STL/STR ilk ikisi =
                      hoparlör çıkışı). inputSendGain (FIXED POST ON / STEREO'da POST PAN; VARI PRE EQ|PRE FADER|POST ON,
                      LEVEL, stereo çiftte send pan ya da PAN LINK'te TO ST pan), preSendMute (kanal ON'u PRE send'leri de
                      keser; DCA mute'u yalnızca PRE&POST'ta), outputSendGain (MIX/ST/MONO → MATRIX, PRE FADER/POST ON,
                      PAN/BAL), stereoSide (ST IN, STEREO, STEREO MIX/MATRIX çifti), busFeeds sırası: girişler → MIX →
                      STEREO/MONO (MIX TO ST) → MATRIX. stereo.ts toStereoGains/pairPan.
  signalPath.ts       (9.) GERÇEK sinyal yolu, OM s.63 Block Diagram: inputChannelGain (digital gain, Ø, fader+DCA, ON,
                      mute group, insert), busFeeds (her cihaz girişinden STL/STR/MONO bus'larına doğrusal kazanç; aynı
                      girişi duyan kanallar toplanır, Ø ile sıfırlanır), outputStage (PRE EQ / PRE FADER / POST ON
                      çarpanları: insert, LEVEL, BAL, ON, mute group), BUS_IDS (motorun bus sırası). İşlemciler ses
                      işlemediği için bütün yol doğrusal kazançlardan oluşur. 4. adımda MIX/MATRIX buraya eklenecek.
                      postDigitalGain (Ø + digital gain = PRE HPF), postOnGain ve outputLevel insert kuralı olmadan
                      seviye verir (direct out ve insert out bunları kullanır).
  buses.ts            (2.) BUS SETUP (MONOx2/STEREO, VARI/FIXED, PRE EQ/PRE FADER, PAN LINK), send slotları,
                      ALL PRE/POST, hedef adımlama, stereo çift kuralları (linkedDests, sendRole,
                      editLinkedSends, sendKnobKey).
  stereo.ts           (2.) TO STEREO/MONO: ST/MONO ve LCR seviyeleri (monoBusGains), MODE butonları, CSR.
                      (9.) inputBusGains (ST IN BALANCE: L tarafı yalnızca ST L'ye, R tarafı yalnızca ST R'ye, RM s.36
                      eğrileri; PAN modunda her taraf kendi pan'ıyla), balanceGain (STEREO BAL, TODO(verify)).
  insert.ts           (2.) Insert/direct out noktaları, port kategorileri, kaynak sınırları (INSERT_GROUPS),
                      insertPasses (aynı rack döngüsü geçer, gerisi sinyali keser).
  sendsOnFader.ts     (2.) SOF durumu, bus seçimi (aynı bus'a tekrar basınca CUE), sofSlot, Centralogic eşlemesi.
  groups.ts           (2.) DCA/mute atama, mute safe, dcaLevelDb (toplama), groupMuted, dimmer, onLamp,
                      pressChannelOn (temporary unmute), setDcaOn, setMuteMaster.
  chlink.ts           (2.) Link grupları, bağlı parametreler, syncLinks(prev, next, out).
  chsort.ts           (3.) CH COPY/MOVE/DEFAULT: SEL ile seçim (pressSortSel), copyChannels, moveMap/moveChannel,
                      defaultChannels. Kapsam tahminleri dosya başında TODO(verify).
  recallSafe.ts       (3.) Recall Safe: ConsoleState.recallSafe (sahnenin dışında; kanal başına SEL birimiyle
                      anahtarlı: CH5, STIN2, MIX1, ST, MONO), DCA'lar, GLOBAL, rack'ler, FADER BANK SELECT.
                      isRecallSafe(r, id, param): SCENE LIST recall'u bunu soracak.
  mixMinus.ts         (3.) MIX MINUS: applyMixMinus (seçilenler -∞, diğer girişler 0 dB, ON, POST), FIXED hedef olmaz.
  rollOut.ts          (3.) DCA Roll-out: SurfaceState.rollOut (blok, hizalama, açık DCA), dcaMemberStrips, rolledStrips.
  lrMono.ts           (10.) channelInputRow: kanalın patch'li sinyali, cihaz girişlerinden kazanç satırı olarak (DANTE portu = tek giriş,
                      rack çıkışı = rackPath'in verdiği satır). signalPath.busFeeds(c, d, n, returns) bunu kullanır ve satırları
                      sonucuna iliştirir (WeakMap); portFeeds (DO/INS) ve cueFeeds aynı satırları `inputRow(c, feeds, id, …)` ile okur.
  lrMono.ts           (4.) ST IN LR-MONO SELECT: LrMono, nextLrMono, setLrMono, signalSides/channelSources
                      (metre ve dinleme yolu bunu kullanır; MONO'da iki girişin genlikleri toplanır).
  eq.ts               (4.) EQ: ATT, TYPE, band filtreleri (toggleBandFilter), FLAT, logStep (1/12 oktav ızgarası),
                      dbStep, eqSettings/canPasteEq/applyEq/defaultEq (araç düğmeleri).
  dynamics.ts         (4.) DynamicsState (tip + tüm parametreler + KEY IN), TYPE_DEFAULTS, dynTypes, dynParams,
                      turnDynParam, formatDynParam, dynParamPos, dynResponse (grafik), keyInBlock, canPasteDyn, defaultDyn.
  library.ts          (4.) Kütüphaneler: LibKind, createLibraries (presetler libraryPresets.ts'te, TODO(verify)), storeEntry,
                      clearEntry, renameEntry, canRecall, isConflict, dynSlots, recallEq/recallDyn/recallChannel, snapshotChannel.
  monitor.ts          (4.) MonitorSection (monitor, cue, oscillator, talkback), pressCue (gruplar, MIX/LAST, öncelik yığını),
                      clearCue, setCueMode, cancelOtherCue, cueMeterLabel, toggleDefine.
  clone.ts            (4.) deepCopy: immer taslaklarını da kopyalar (structuredClone taslakta hata verir, JSON −∞'u bozar).
  rack.ts             (5.) VIRTUAL RACK: RackState (geq/fx/premium), createRacks (fabrika), EFFECT_TYPES (54), port adları
                      (GEQIN1L girişi, GEQ1L çıkışı), coveredBy (otomikser/U76), rackSides, mountRack/mountPremium (patch'i
                      siler), rack CH SELECT kategorileri, pressRackInput/pressRackOutput, pressInsertRackPort (INSERT penceresi).
                      Insert eşleşmesi pairInsert'te.
  geq.ts              (5.) GEQ EDIT: bantlar, FADER_GROUPS, setBand (Flex 15 sınırı, link), flatGeq, toggleGeqOn, linkPair/linkGeq/
                      unlinkGeq, Centralogic eşlemesi (gainToStep/stepToGain), pressBandOn (V2.0 geri getirme), copy/paste.
  premium.ts          (6.) PREMIUM RACK: PREMIUM_PARAMS (Data List aralıkları + başlangıç değerleri), PREMIUM_KNOBS (ASSIST
                      grupları, 8'erli), knobOf, turnPremium/pressPremium, formatPremium, PremiumRef/premiumName/premiumUnitList,
                      snapshot/canRecall/recallPremium, defaultPremium, grafik yardımcıları, paramPos. Rack'te PremiumRack.units/bypass/title.
  automix.ts          (6.) AUTOMIXER: AutomixState (ConsoleState.racks.automix; GEQ rack 1 yeniden takılınca sıfırlanır),
                      effectiveMode (master OVERRIDE), PRESET/MUTE/meters, turnWeight, automixPort (kanal k → GEQ rack L/R),
                      automixChannelName. UI: screen/popups/AutomixerWindow.tsx (weight satırı 'am:w', sütun = multifunction).
  scene.ts            (6.) Sahne hafızası (ConsoleState.scenes, sahneye ait değil): SceneData (snapshotScene), Scene (title, comment,
                      time, protect, focus, fade, gpi, playback), storeScenes, recallScene (Recall Safe + Focus; FIELDS: hangi parametre
                      hangi alanları kapsar), recallUndo/storeUndo, copy/paste/clear/cut/insert/listUndo, sceneRows (sıralama),
                      focusIndicators, fadeMoves, turnFadeTime/turnOffset/nextGpi. createSceneMemory Scene 000'ı createInitialConsole'dan alır.
  globalPaste.ts      (6.) GLOBAL PASTE: GlobalPasteSel, pasteInto/globalPaste (mevcut konsoldan sahne aralığına).
  userSetup.ts        (6.) Kullanıcılar (ConsoleState.users: current, admin, guest): Preference, keys/keyBank, knobs, encoder,
                      custom/master, UserLevel; createUsers (ekran görüntüsü fabrika değerleri), columns/pick/stepAssign (atama
                      pencereleri), setAllLevel. userSetupData.ts: KEY_FUNCTIONS, KNOB_FUNCTIONS, ENCODER_FUNCTIONS, LIST (*1-*5).
                      banks.ts setCustomBanks/bankStrips/masterStripTargets: custom bankları ve master fader'ları store aboneliği doldurur.
  saveLoad.ts         (6.) SAVE/LOAD: serializeConsole/parseConsole (app + version kontrolü, −∞ etiketi, mergeDefaults), saveFileName.
                      (10.) Dosyada `stage` alanı (StageState); sahnesiz eski dosyalar boş sahneyle açılır. SAVE_VERSION hâlâ 1.
                      UI: screen/popups/SaveLoadWindow.tsx (SETUP → SAVE/LOAD); store.loadConsole.
  delay.ts            (3.) INPUT DELAY: 0-1000 ms, DELAY SCALE birimleri (RM s.41 değerleri), formatDelay, turnDelay.
                      DELAY SCALE ConsoleState.setup.delayScale'de (sistem ayarı; sahneyi "E" yapmaz), OUTPUT PORT ile ortak.
  *.test.ts           Model testleri (168).
src/audio/
  source.ts           (2.) 16 bit blok saklama, headAmpFactor, seekPosition, formatTime, metre balistiği.
  rioWorklet.ts       (2.) AudioWorklet "rio-input": 26 parçayı senkron çalar, gain uygular, 0 dBFS'te kırpar,
                      tepe seviyeleri saniyede 30 kez. Her Rio girişi için bir mono çıkış.
  engine.ts           (2.) AudioContext 44.1 kHz, yükleme, transport, setRioGains. (9.) setMix (bus kazançları),
                      busMeters store'u (levels[bus][nokta] dBFS), MeterPoint (balistik + OVER tutma, Rio ve bus ortak),
                      SPEAKER_TRIM. Geçici dinleme yolu silindi.
  oscWorklet.ts       (11.) AudioWorklet "console-oscillator": 2 çıkış (ODD(L), EVEN(R)) tam seviyede; dalga biçimi saf
  oscillatorDsp.ts    modülde (OscGenerator: sinüs, 2CH, Kellet pembe gürültüsü RMS = aynı seviyedeki sinüs, 12 dB/okt HPF/LPF,
                      burst). Mixer'ın girişleri: 26 parça + 2 oscillator (engine.ts byTrack sütunları buna göre sıralar).
                      engine.setOscillator(params) ← audioBridge.pushOsc (mod/frekans/filtre/burst; seviye mixer kazancında).
  eqDsp.ts            (16.) EQ/HPF DSP: cookbook biquad'lar (peaking, shelf S=1, Butterworth LPF/HPF, 1. derece HPF),
                      designEq(fs, EqParams) → {hpf, gain (ATT), bands}; TYPE II tepe bantlarını düzeltir; eqResponseDb
                      (ekrandaki eğriler bunu çizer); FilterStage: TDF2, katsayılar kuantum başına yarı yolda kayar
                      (kararlılık üçgeni dışbükey → ara filtreler kararlı), sessizlikte durur, NaN'da sıfırlanır.
  mixWorklet.ts       (16. oturumda yeniden yazıldı) Kolonlar: parçalar, konsol kaynakları, reverb'ler, sonra her düğümün
                      PRE EQ ve POST EQ kolonu (123 düğüm: 88 giriş kanalı + 35 bus). Satırlar seyrek (SparseRow: kolon,
                      kazanç, …; GainRow yalnızca kullanılan kolonları gezer). 'nodes' (satırlar + sıra), 'eq' (yalnızca
                      değişen tasarımlar), 'stages', 'taps', 'reverbs'. Bus metreleri düğümden: PRE EQ = toplam, PRE FADER /
                      POST ON = EQ sonrası. 'peak' mesajı `nodes` (her düğümün PRE/POST EQ tepesi) taşır → engine nodeMeters.
                      Aşağıdaki 9. oturum notu eski yapıyı anlatır (feeds artık yok).
  mixWorklet.ts       (9.) AudioWorklet "console-mix": 26 girişi (Rio worklet'inin çıkışları) bus'larda toplar
                      (feeds[bus][giriş]), her bus'a çıkış aşamasını uygular, 3 ölçüm noktasında tepe ölçer (saniyede 30),
                      (9., 3. adım) "taps": ölçülen ek karışımlar. (5.1) Çıkış 0 artık bus değil, `play` ile adı
                      verilen iki tap: hoparlör. engine.ts setMix(feeds, stages, {rioOut, omniOut, cue, monitor, speakers});
                      tap sırası rioOut, omniOut (10.), cue, monitor, speakers; rioOutMeters, omniOutMeters, monitorMeters. audioBridge speakers =
                      PHONES ya da SAHNE (5.3'teki dinle butonu 11. oturumda kaldırıldı). meters.ts useOutputDb sanal
                      kimlikler: CUEL, CUER, MONIL, MONIR, MONIC. Kazançlar glide() ile kayar ve hedefe tam oturur
                      (kapalı yol gerçekten sessiz; yoksa −70 dB artık kalıyordu).
src/ui/
  store.ts            Zustand + immer. editChannels/editConsole/editPatch scene'e "E" koyar. withLinks her
                      düzenlemeden sonra syncLinks çalıştırır. SOF'a ve gruplara duyarlı fader/ON/SEL eylemleri.
  params.ts           Knob çevirme (gain, dgain, pan, send, sendpan, csr, dolevel…); bağlı send'ler.
  labels.ts, textEdit.ts
  audioBridge.ts      (2.) Model → motor: Rio gain'leri; (9.) busFeeds + outputStage → setMix. İlk tıklamada sesi başlatır.
  meters.ts           (2.) useStripLed (DCA üyeleri dahil), useOver. (9.) Çıkış kanalları da: useOutputDb (seçili çıkış
                      ölçüm noktası ya da verilen nokta, quantize ile yeniden çizim azaltılır), useOutputOver, barLed;
                      useChannelDb çıkışta PRE EQ seviyesini verir.
  SourcePlayer.tsx    (2.) Source player ve info (sourcePlayer.css).
  screen/RackScreen.tsx (5.) VIRTUAL RACK ekranı (grid: MOUNT+SAFE, giriş, kutu, çıkış), RackContainer (modüle göre kutu; RACK
                      MOUNTER önizlemesi state prop'uyla çizer), RackChSelect (rack patch'i). rackUi.ts: rackTitle, SAFE listesi,
                      geqTabs, openGeqUnit. popups/RackMounterWindow.tsx, popups/GeqEditWindow.tsx (+ RACK LINK, GEQ LIBRARY).
  screen/popups/PremiumEditWindow.tsx (6.) PREMIUM RACK penceresi: ortak üst kısım, 7 işlemci paneli (PrKnob, Lamp, Toggle,
                      Choice, Vu), multifunction knob erişim alanı. rackUi.ts openPremiumUnit/premiumRow (knob satırı 'pr:<grup>').
  screen/SceneListScreen.tsx (6.) SCENE LIST ekranı (sekmeler: COMMENT, FOCUS, FADE TIME, GPI OUT, PLAYBACK LINK; CURRENT SETTING),
                      SCENE STORE, SCENE TITLE/COMMENT EDIT, onay, FADE TIME, SONG SELECT pencereleri. sceneUi.ts: askScene/runScene,
                      panel STORE/RECALL/UNDO tuşları. popups/GlobalPasteWindow.tsx. FOCUS RECALL = RecallSafeWindow (popup.focus).
  store.ts (6.)       recallScene/storeScene/recallUndo, editScenes ("E" koymaz), FADE zamanlayıcısı (startFade/finishFade),
                      preview + processing(): PREVIEW'da ses ve metreler preview.console'u okur (audioBridge, meters.ts, MeterScreen).
  userKeys.ts (6.)    USER DEFINED tuşları: userKeyDown/Up/Press/Long, keyLamp, listTarget (liste adı → strip), selWithHeldKey
                      (SET BY SEL / SET NOMINAL VALUE basılıyken [SEL]). userKnobs.ts: turnAssigned/turnUserKnob, turnEncoder (ASSIGN),
                      gainParam (GAIN KNOB FUNCTION + ALT). screen/popups/UserSetupWindow.tsx. Panel tuşu (controls.tsx Key) onDown/onUp aldı.
  panel/GeqStrips.tsx (5.) FADER ASSIGN açıkken Centralogic'in 8 şeridi (Blocks.tsx CentralogicStrips bunu çizer).
  stageStore.ts       (10.) useStage (ayrı Zustand store): stage, view CONSOLE|STAGE, picked (eldeki giriş), pickInput, pressJack,
                      toggleListen, setHear, setPhonesLevel, loadStage. audioBridge ona da abone; konsol store'una dokunmaz ("E" yok).
  screen/RackMeters.tsx (10., 6.) Rack IN/OUT metre sütunları (her sütun bir ya da iki port, en yüksek seviye); VIRTUAL RACK
                      kutuları ve EFFECT EDIT kullanır. Seviyeler engine.ts `rioMeters.ports` (motor rack portlarını tap olarak
                      ölçer, play tap'lerinden sonra). meter.ts inputChannelLevel(…, ports): rack çıkışına patch'li kanal o portun
                      ölçülen seviyesini gösterir.
  SiteBar.tsx         (10.) Source player'ın altındaki site kutusu: VIEW, SPEAKERS PLAY, PHONES LEVEL (panel Encoder'ı, angle ile),
                      i düğmesi + Info (.bar-info, sol sütunu kaplar, z-index 30). Konsolda left-col içinde yalnızca CONSOLE
                      görünümünde, sahnede StageView'in .stage-left sütununda çizilir (aynı anda tek kopya: betiklerdeki seçiciler
                      çift eşleşmesin).
  StageView.tsx       (10.) Sahne görünümü, stage.css. Konsolla aynı 2546×1300 tuval; her konum sabit piksel (PLACE, inputPoint,
                      jackPoint, RIO_PLATE sahne arkası, OMNI_PLATE FOH), kablolar SVG ve kartların altında; LooseCable eldeki
                      kabloyu fareye çizer (picked iken pointermove, ekran pikseli → tuval pikseli). Seçiciler: [data-speaker], [data-input], [data-jack], .spk-listen, .spk-led, .cable.
  Console.tsx         Tuval ve ölçek. (10.) `.canvas-stack` ölçeği taşır; içinde konsol (STAGE'de display:none, durumu korunur),
                      StageView ve SiteBar. console.css: gölge (.row-top::after), cam (.display-frame::after).
  panel/              ChannelStrip (SOF görünümü, ON yanıp sönme, SEL atama/link yanıp sönme), Blocks, Sections,
                      controls.
  screen/             TouchScreen, FunctionAccessArea (SofPanel, CH JOB), SelectedChannelView, Overview,
                      SetupScreen, IoDeviceScreen, multifunction.ts, knobFocus.ts, widgets, SendKnob.tsx,
                      OverIndicator.tsx.
  screen/popups/      Window, PatchNameWindow, Keyboard, OutputPortWindow, DanteWindows, GainPatchWindow;
                      (2.) SendWindow + sendActions.ts, ToStereoWindow + toStereoChannels.ts,
                      InsertWindow + insertChannels.ts, BusSetupWindow, ChJobMenu, GroupAssignWindow,
                      ChLinkWindow; (4.) EqWindow, DynamicsWindow (+ KEY IN SOURCE SELECT), ProcParts (araç düğmeleri,
                      kanal düğmesi + sürükleyerek aralık seçimi, metreler, DynGraph), procChannels.ts (proc8, procGrid,
                      procTargets, withPartner, openEqWindow/openDynWindow, procTabs), LibraryWindow + libraryActions.ts,
                      ChannelLibraryWindow, MonitorWindows (MONITOR/CUE/OSCILLATOR/TALKBACK + port seçimi); (3.) ChSortWindow (COPY/MOVE/DEFAULT), RecallSafeWindow (+ GLOBAL RECALL SAFE), MixMinusWindow, RollOutWindow, InputDelayWindow, DelayScale (buton + pencere).
                      Panel SEL ışığı: ChannelStrip.tsx selKey() açık CH JOB penceresine göre karar verir.
public/audio/         ch01-ch26.m4a ve channels.json (Rio girişi, dosya, ad, refGain).
```

### Önemli tasarım seçimleri ve nedenleri
- **Head amp porta aittir, kanala değil** (RM s.29-31). Kanal yeniden patchlenince GAIN yeni portun head amp'ını değiştirir.
- **ST IN ve STEREO'nun L ve R'si ayrı kanal.** Tek şeride atanınca ikisi birlikte düzenlenir (RM s.6).
- **Tek popup.** `surface.popup` tek açık pencereyi tutar. Alt pencereler ayrı alanlarda: `chSelect`, `portSelect`.
  - Çizilmemiş pencereler `{kind:'STUB', title}` olarak yalnızca başlıkla açılır.
- **Knob odağı:**
  - `surface.overviewFocus` satır anahtarını, `surface.focusKnob` dokunulan knob'u tutar.
  - `multifunction.ts` açık ekrana ya da popup'a göre davranır.
  - Sekmesi olan pencerelerde satır anahtarına sekme de girer (eski odak sekmeler arasında kalmasın diye).
- **Stereo bus çiftleri:** Send düzenlemeleri `editLinkedSends` üzerinden geçer; çiftin iki tarafı birlikte değişir.
  - `sendRole` her send knob'unun rolünü verir: level, pan ya da fixed.
  - Panel, SELECTED CHANNEL VIEW, OVERVIEW ve multifunction aynı kuralı kullanır.
- **CH LINK:** Store her düzenlemeden sonra `syncLinks(prev, next, out)` çalıştırır. Düz önceki ve sonraki durumu karşılaştırır, taslağa yazar.
  - Fader ve HA gain göreli dB ile izler; diğer parametreler kopyalanır.
  - Bir taslağı önceki durumla karşılaştırmak yanlış sonuç veriyordu (Mert'in bulduğu hata).
- **Insert'ler:** Insert out ve direct out, çıkış patch'inde kaynaktır (`INS1:CH3`, `DO:CH3`). Insert in kanalda tutulur (`insertIn`).
- **TOUCH AND TURN ve knob kaydı (4. oturum):** `knobFocus(row, knob, onAgain, turn)` dördüncü argümanla knob'un kendi çevirme işlevini kaydeder. `touchAndTurn` (multifunction.ts) pembe knob'u önce kayıttan, yoksa knob id'sindeki `@n` sütunundan çevirir. EQ/DYNAMICS pencerelerinde multifunction knob n, `row@n` kimlikli kaydı çevirir (`turnRegistered`). Yeni pencerelerde bu yolu kullan; eski pencereleri de zamanla kayda geçir.
- **EQ/dinamik tamponu operatör durumudur** (`surface.eqBuffer`, `dynBuffer`), sahneye girmez.
- **Sahne dışı konsol belleği:** `ConsoleState.libraries`, `.monitor`, `.meter` sahneye ait değildir; değiştirmek sahneyi "E" yapmaz. Store'da `editLibraries` ve `editMonitor` bu yüzden ayrı (editConsole "E" koyar). Scene recall yapılırken bunlara dokunulmamalı.
- **Cue:** Kanal/DCA cue'ları `channels[id].cue`, `dcas[i].cue`; KEY IN CUE `monitor.cue.other`. Store'un openPopup/closePopup/functionButton eylemleri `cancelOtherCue` çağırır (RM s.62, s.110).
- **Rack portları:** Rack girişi bir çıkış portudur (`patch.output['FXIN1L']` = kaynak), rack çıkışı bir giriş portudur (`patch.input[kanal]` ya da `insertIn` = `'FX1L'`). Insert döngüsü `insert.ts insertPasses` ile zaten geçiyor (işlemsiz rack sinyali aynen geçirir).
- **Rack CH SELECT** `surface.rackSelect`'te. Rack ekranı onu yalnızca popup yokken çizer; GEQ EDIT kendi içinde çizer (iki kez çizilme hatası 5. oturumda bulundu).
- **Ekran ana ekranları:** `screen/MonitorScreen.tsx`, `screen/MeterScreen.tsx`, `screen/RackScreen.tsx`. Bu ekranlarda ve MONITOR pencerelerinde dokunulan knob ('mon' satırı) herhangi bir multifunction knob'la çevrilir (TODO(verify) sütun eşlemesi).
- **ST IN ve STEREO L/R tek EQ/dinamik paylaşır:** pencereler `withPartner(id)` ile iki tarafı birlikte düzenler. SELECTED CHANNEL VIEW düğmeleri de artık iki tarafı birlikte değiştirir (eski TODO kapandı).
- **Onay için `window.confirm` kullanma.** Ekran içi `ConfirmDialog` var (OM s.19).
- **Lint kuralı:** React bileşen dosyaları bileşen dışı export yapamaz (only-export-components). Yardımcıları `.ts` dosyasına koy.

### Ses
- **Bellek:** 26 parça float32 olarak ~1 GB tutardı.
  - Bu yüzden ses 16 bit bloklara (4096 örnek) çevrilir.
  - Tamamen sessiz bloklar saklanmaz.
  - Toplam ~400-500 MB.
- **Senkron:** Tek worklet, tek örnek sayacı; sarma ve loop örnek hassasiyetinde.
- **Ses grafiği (9. oturum):** `rio-input` worklet'i (26 mono çıkış) → `console-mix` worklet'i (26 giriş; çıkış i → giriş i) → SPEAKER_TRIM GainNode (×0.2) → hoparlör. Rio worklet çıkışı `i` = `transport.channels[i].input` numaralı Rio girişi; `engine.ts pushMix` modelin giriş numarasıyla verdiği kazançları worklet giriş sırasına çevirir.
- **Model → ses:** `audioBridge.ts` her durum değişikliğinde `busFeeds` ve `outputStage`'i hesaplayıp `setMix`'e verir. Ses işlemeyen her şey doğrusal kazanç olduğu için bütün konsol bir kazanç matrisi; MIX/MATRIX (4. adım) aynı yolla bus satırı olarak eklenecek. Gecikme (INPUT DELAY, OUTPUT PORT DELAY) matrise sığmaz: eklenince kanal başına gecikme hattı gerekir.
- **Çıkış metreleri motorun gerçek ölçümüdür** (giriş metreleri gibi modelden hesaplanmaz): toplanan sinyalin tepe değeri kanal tepelerinden hesaplanamaz.
- **Codec:**
  - m4a (AAC) Chrome, Edge ve Safari'de çözülür. Firefox denenmedi.
  - Playwright'ın Chromium'u AAC çözemiyor. Scratchpad'de `ffmpeg -c:a libopus` ile Opus kopyaları yap ve istekleri onlara yönlendir: `page.route(/\/audio\/ch\d+\.m4a/, ...)`.
  - Regex yalnızca ses dosyalarını yakalamalı; `src/audio` modüllerini engellememeli.

### Geliştirme ortamında doğrulama
- **Dev sunucu:** `npx vite --port 5173 --strictPort` (arka planda).
  - Kapatırken `pkill -f "[v]ite --port"` kullan. Düz `vite --port` kalıbı kendi kabuğunu da öldürür.
- **Playwright:**
  - Global kurulu: `$(npm root -g)/playwright`, Chromium `/opt/pw-browsers`.
  - Betikleri scratchpad'de yaz (oturumlar arası kalmıyor). `.mjs` içinde: `createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright')`. Viewport 2546×1300.
  - Ses gerekmiyorsa ses isteklerini kes: `page.route(/\/audio\/ch\d+\.m4a$/, r => r.abort())` (source player "AUDIO FAILED TO LOAD" der, normal).
  - Ses gerekiyorsa Opus kopyaları: `for f in public/audio/ch*.m4a; do ffmpeg -loglevel error -i $f -c:a libopus -b:a 64k <scratch>/opus/$(basename $f .m4a).opus; done` (~1 dk), sonra route ile `audio/ogg` olarak ver.
  - İşe yarayan seçiciler: Block A şeritleri `.section.block` (ilk) `.strip`; tuşlar `.key-sel/.key-cue/.key-on`, yanan tuş ` lit` sınıfı; ad `.nd-name`; Centralogic `.centralogic .strip`, multifunction knob `.centralogic .strip .encoder` (`dispatchEvent('wheel', {deltaY:-100})` = +1 tık); bank tuşları `.cl-bank-row .key`, INPUT/OUTPUT `.cl-io-key .key`; function access `.fa-btn`; CH JOB menüsü `.cj-btn`; ekran düğmeleri (`ScreenButton`) açıkken `sb-lit` sınıfı alır.
  - Açılışta Block C bankı DCA 1-8, Centralogic CH17-24; MIX şeritleri için Centralogic'i OUTPUT + 3. bank tuşuna al.
- **4. oturumda öğrenilen seçiciler ve tuzaklar:**
  - `.section.block` sırası: 0 Block A, 1 Centralogic, 2 Block C (DCA), 3 master (ST, MONO). Block A bank tuşları `.section.block >> .bank-key` (etiket metniyle, ör. `ST IN`) `.key`.
  - Function access düğmeleri adıyla: `.fa-btn` hasText `I/O`, `CH JOB`, `RACK`, `MONITOR`, `SETUP`, `RECORDER`; METER kutusu `.fa-meter`, SCENE `.fa-scene`, SENDS ON FADER `.fa-sof`, SOF bus'ları `.sof-bus`. SOF açıkken function access içeriği değişir, sırayla gezme.
  - SELECTED CHANNEL VIEW'a geçmek için `.sel-ch .encoder`'lardan birine tıkla; seçili kanala göre bazı knob'lar işlevsiz olabilir, gerekirse sırayla dene. OVERVIEW için `.centralogic .strip .encoder` (ilk) tıkla.
  - Yeni pencereler: EQ `.eqg-field` (SCV), DYNAMICS `.field` hasText `DYNAMICS 1` (boş bir yerine tıkla, `position:{x:150,y:40}`); araç düğmeleri `.proc-tool`; 8ch kanal düğmeleri `.eq8-col .proc-head`; ızgara `.proc-cell`; kütüphane `.lib-row.hi`, `.lib-btn`, klavye `.lib-kb .kb-key`; CH COPY/MOVE/DEFAULT çalıştır `.cs-exec`, kapat `.ga-x`; CH LINK SET `.chl-map` → `.chl-ch` → `.chl-act` LINK/CLOSE; PORT SELECT düğmeleri `.port-grid .port-btn` (üstteki "mevcut" düğmesi de `.port-btn`), kategori `.cat-row`, kapat `.chs-close`.
  - Fareyle sürükleyerek aralık seçimi: `page.mouse.down/move/up` (dispatchEvent('pointerenter') React'te çalışmaz).
  - Ses yüklüyken `page.goto` 'load' olayında takılabilir: `waitUntil: 'domcontentloaded'` kullan. Ses yüklenmesi 20-60 sn sürebilir; metreyi döngüyle bekle.
  - Opus kopyaları paralel yapılırsa ~10 sn: `for f in public/audio/ch*.m4a; do ffmpeg -loglevel error -y -i $f -c:a libopus -b:a 48k <scratch>/opus/$(basename $f .m4a).opus & done; wait`.
- **Test turu (4. oturum sonu):** Betikler scratchpad'deydi, yeni oturumda yok. Kapsamı: lrm (13), eq (53), lib (27), mon (33), met sesli (17), ttall = TOUCH AND TURN + multifunction her pencerede yalnızca dokunulan knob'u çeviriyor mu (32), sc1 = stereo çiftler/CH LINK/araç düğmeleri/DCA bankında 8ch/DYNAMICS 2'de çıkış kanalı/CH COPY-DEFAULT ile LR-MONO (24), sc2 = kütüphane uç durumları/cue grupları/SOF cue/talkback OMNI/osc/sesli metre ve panel LED (26), reg3 = 3. oturum özellikleri (16), smoke = bütün ekran ve pencereler hatasız açılıyor (19). Yeni özellik ekleyince benzer betikle yeniden doğrula.
- **Panel tuşları** `pointerdown`/`pointerup` ile çalışır. Playwright'ta `dispatchEvent('pointerdown')` + `dispatchEvent('pointerup')` kullan.
- **Ses ölçümü:**
  1. `AudioNode.prototype.connect`'i yamalayıp araya AnalyserNode koy.
  2. RMS ölç.
  3. Seviyeyi karşılaştır (ör. DCA mute öncesi ve sonrası).
- **8. oturumun test altyapısı (`scripts/e2e/lib.mjs`):**
  - `start({ audio, init })`: Chromium'u açar, ses isteklerini keser ya da `/tmp/e2e/opus` kopyalarına yönlendirir; `init` sayfa yüklenmeden çalışacak betik (ör. `AudioNode.connect`'e analyser takmak).
  - `st('ifade')`: uygulamanın store durumunu (`s`) okur; `run('kod')` store üzerinde kod çalıştırır (yalnızca test kurulumu için, ölçüm için değil). Store adresi sayfanın yüklediği modülden alınır: kaynak dosya değişince Vite `store.ts?t=…` yükler, düz `/src/ui/store.ts` ikinci bir kopya verir ve eski durumu okursun (8. oturumda bu yüzden yanlış FAIL'ler görüldü).
  - `listen(n)`: geçici dinleme yolunda Rio girişi n'in kazancı (`listenMix.ts`). `pickCat(regex)`: CATEGORY listesinde ▲/▼ ile kaydırır (satır metnindeki satır sonları boşluğa çevrilir). `mf(n, tık)`: multifunction knob.
  - Her betik sonunda "no page errors" ve "no console errors" (React uyarıları) kontrol edilir.
  - Tuzaklar: Encoder'a `dispatchEvent('pointerdown')` gönderme (setPointerCapture hatası), `.click()` kullan. 0 dB'deki fader kapağına tıklamak fader'ı oynatmaz; `dragFader` kullan. Aynı function access düğmesine iki kez basmak önceki ekrana döner (betikte önce `s.surface.screen`'e bak). Kırık satırlı düğme metinleri (`PEAK<br>HOLD`) `hasText` ile eşleşmez; kutunun (`.mon-box`) metniyle bul.
- **Commit öncesi:** `npm test`, `npm run build`, `npm run lint`.

## 6. Yapılanlar

**1. oturum** (PR #1, birleşti)
1. Vite + React + TS + Zustand + Vitest + oxlint iskeleti; kılavuzlar `docs/manuals/`'a.
2. Model: kanallar, banklar, fader yasası, Scene 000, yüzey kuralları.
3. Üst panel: bütün bölümler, SEL/CUE/ON, faderler, encoder'lar, bank tuşları, retain, SCENE INC/DEC.
4. Dokunmatik ekran: function access area, SELECTED CHANNEL VIEW, OVERVIEW.
5. Patch ve Dante pencereleri:
   - PATCH/NAME, SETUP (+48V MASTER), OUTPUT PORT, CH SELECT.
   - I/O DEVICE, DANTE INPUT PATCH, AUTO SETUP, I/O OUTPUT PATCH, PORT SELECT.
   - GAIN/PATCH.
6. Head amp porta taşındı. Fiziksel konsol dışı kolaylık yasağı `CLAUDE.md`'ye yazıldı.

**2. oturum** (`claude/youthful-rubin-s1npcw`, commit sırasıyla)
7. **Ses dosyaları.** Mert dosyaları yükledi. `ch01-ch26.m4a` olarak adlandırıldı; `channels.json` yazıldı.
8. **Ses motoru temeli:**
   - Rio giriş worklet'i.
   - Yükleme ve transport.
   - Head amp gain'i.
   - Geçici dinleme yolu.

   Neden: Mert sesle test etmek istedi; kaynak tarafı zaten 2. adımda lazım.
9. **Source player ve info kutusu.** Neden: Mert her seferinde şarkıyı baştan dinlemek zorunda kalmak istemedi.
10. **Line check ve giriş metreleri.**
    - Kanal adları ve düşük başlangıç gain'i.
    - Giriş metreleri ve OVER lambaları.

    Neden: açılışta sessizlik olmasın; Mert sinyali görmek istedi.
11. **LED'ler büyüdü.** GAIN/PAN/ASSIGN ve şerit LED'leri büyütüldü. 8 karakterlik adlar şeride sığdırıldı.
12. **BUS SETUP modeli ve MIX SEND / MATRIX SEND penceresi** (RM s.37-39).
    - OVERVIEW'da send knob'una ikinci basışta açılır.
    - ALL PRE/POST ve ←/→ hedef adımlama.
13. **Eğim denemeleri.** Üst panel eğimi iki kez denendi ve geri alındı; yalnızca gölge kaldı (karar 7). Dokunmatik ekrana cam efekti (karar 8).
14. **TO STEREO/MONO** (RM s.33-36): model ve pencere.
    - Sekmeler: 8ch, CH 1-48, CH 49-72/ST IN, OUTPUT.
    - LCR ve CSR. ST IN'de iki MODE butonu.
    - SELECTED CHANNEL VIEW ve OVERVIEW LCR'ı gösterir.
15. **INSERT/DIRECT OUT** (RM s.20-25): model ve pencere.
    - 1ch akış çizgisi, nokta seçimi, PORT SELECT, INSERT IN HA, APPLY TO ALL, kaynak sayacı.
    - Insert döngü kuralı metrelerde ve seste.
    - Fader ölçek işaretleri tam değeri gösterir.
16. **Fader'lar dinleme yolunda sesi kontrol ediyor.** Line check CH1-26'yı 0 dB'ye kaldırır.
17. **SENDS ON FADER** (OM s.30, RM s.40):
    - Function access area paneli (Send To, anahtar, ✕, 16 bus).
    - Şerit fader/ON/ekran send'i kontrol eder.
    - Centralogic bus master'larına geçer. Aynı bus'a tekrar basınca CUE.
18. **BUS SETUP penceresi** (RM s.223). Stereo/FIXED kuralları bütün send kontrollerinde:
    - STEREO çiftte sol knob PAN olur.
    - FIXED bus'ta gri daire görünür; OVERVIEW'da ON butonu çıkar.
    - FIXED bus'ta SOF fader'ı seviyeyi değiştirmez.
19. **DCA ve mute group modeli.** ON, DCA ve mute group dinleme yoluna bağlandı.
20. **CH JOB menüsü ve DCA/MUTE GROUP ASSIGN MODE** (RM s.65-73):
    - SEL ile atama, NAME EDIT, CLEAR ALL, DCA MUTE TARGET.
    - MUTE MASTER, DIMMER, MUTE SAFE.
    - ON lambası yanıp söner; temporary unmute.
21. **OVERVIEW eklemeleri.**
    - FIXED bus'ta SEND ON/OFF butonu.
    - Mute safe S ve dimmer rengi.
    - DCA üye listesi.
    - DCA şerit metresi (Mert'in DCA sorusu üzerine).
22. **Channel Link** (RM s.76-80): link grupları, CH LINK MODE ve CH LINK SET.
23. **Hata düzeltmesi (Mert buldu):** Yalnızca ilk link üyesi lider oluyordu. `syncLinks(prev, next, out)` ile düzeltildi; testli.
24. **Belgeler.** Bu dosya, `CLAUDE.md`, `docs/plan.md` ve `docs/test-checklist.md` güncellendi.

**3. oturum** (`claude/eloquent-bell-h84zuv`)
25. **CH COPY / CH MOVE / CH DEFAULT MODE** (RM s.81-84). Model `chsort.ts` (12 test), pencere `ChSortWindow.tsx`.
    - Pencere açıkken SEL tuşları seçim yapar, üst paneldeki seçili kanalı değiştirmez; seçilenlerin SEL'i yanar.
    - COPY: ilk SEL kaynak, sonrakiler hedef (çoklu, tekrar basınca çıkar). Yalnızca aynı tür: giriş↔giriş (ST IN dahil), STEREO↔MONO, MIX↔MIX, MATRIX↔MATRIX (RM s.81). MIX/MATRIX kaynağında COPY TARGET: MODULE PARAMETERS ve WITH MIX/MATRIX SEND (o bus'a giden bütün send'ler).
    - MOVE: yalnızca mono giriş↔mono giriş ya da ST IN↔ST IN, tek hedef. Aradakiler kaynağa doğru birer kayar (RM s.82 örneği testte).
    - DEFAULT: her kanal; SEL'ler aç/kapa; çalıştırınca TARGET CHs boşalır (RM s.84 NOTE).
    - Alanlara basmak seçimi temizler (SOURCE CH: hepsi, DESTINATION: hedefler). Haritada ilgisiz bloklar boş koyu kutu (RM s.82-83 görüntüleri).
    - Playwright ile denendi: COPY (ad ve ayar), alan temizleme, MOVE kaydırması, DEFAULT, kapatınca SEL'in normale dönmesi; MIX kaynağında COPY TARGET görünümü.
26. **RECALL SAFE** (RM s.73-76, SELECTED CHANNEL VIEW alanı RM s.10). Model `recallSafe.ts` (10 test), pencere `RecallSafeWindow.tsx`.
    - `ChannelState.recallSafe` kaldırıldı; recall safe bütün sahnelere uygulandığı için `ConsoleState.recallSafe`'e taşındı. MOVE kanalın recall safe ayarını da taşır; COPY ve DEFAULT dokunmaz.
    - Kanal türüne göre butonlar RM s.75 görüntülerinden (giriş, ST IN, MIX + WITH MIX SEND, MATRIX + WITH MATRIX SEND, STEREO (BAL), MONO, DCA: ALL/LEVEL ON/NAME).
    - ALL ile tekli parametreler birbirini dışlar. SAFE kapalıyken hiçbir şey safe değildir (RM s.73 NOTE). Durum renkleri: yeşil hepsi, mavi bazısı, gri değil.
    - SET BY SEL: SEL kanalı safe yapar/kaldırır, safe kanalların SEL'i yanar. Kapalıyken SEL yalnızca gösterilen kanalı (ya da DCA'yı) seçer. −/+ panel seçimini değiştirmez.
    - APPLY TO ALL INPUT/OUTPUT parametre seçimini o taraftaki bütün kanallara uygular (SAFE düğmesini değil).
    - GLOBAL: INPUT PATCH girişlerde INPUT PATCH, INSERT PATCH, DIRECT OUT'u yeşil yakar (RM s.75); INPUT NAME → NAME; OUTPUT PATCH → çıkışlarda OUTPUT PATCH, INSERT PATCH; OUTPUT NAME → NAME.
    - SET ALL / CLEAR ALL: bütün kanalların SAFE'i ve bütün global ayarlar; parametre seçimi kalır.
    - SELECTED CHANNEL VIEW: popup butonu pencereyi o kanalla açar, ON = SAFE, PARTIAL mavi yanar.
    - Scene recall henüz yok; SCENE LIST yapılırken her parametreyi `isRecallSafe` ile kontrol et. Ayrıca RM s.73 NOTE: SEL basılıyken recall o kanal için geçici safe; CH LINK ve bus ayarları safe olmaz; link'li/stereo kanallarda farklılaşan parametre bir sonraki işlemde yeniden bağlanır.
    - Playwright ile denendi (17 kontrol + SELECTED CHANNEL VIEW alanı).
27. **MIX MINUS** (RM s.84-85). Model `mixMinus.ts` (4 test), pencere `MixMinusWindow.tsx`.
    - CH JOB → MIX MINUS ile açılır; seçili giriş kanalı baştan çıkarılmış gelir (SEL basılı tutularak açılma yoluna benzesin diye, TODO(verify)). SEL+bus tuşu yolu iki el ister, fareyle yok (CH LINK gibi).
    - SEL yalnızca giriş kanallarını (ST IN dahil, iki tarafıyla) ekler/çıkarır. DESTINATION'da tek bus; FIXED bus soluk ve seçilemez. Efekt/Premium rack girişine bağlı bus'ta rack ikonu.
    - OK: hedefe giden bütün giriş send'leri ON ve POST; seçilenler -∞, diğerleri 0 dB. STEREO bus çiftinde iki taraf birlikte (editLinkedSends). MIX/STEREO/MONO'nun MATRIX send'lerine dokunulmaz. OK pencereyi kapatır (TODO(verify)).
    - SEL ışığı mantığı `selKey()` fonksiyonuna toplandı; COPY ve RECALL SAFE Playwright betikleri yeniden geçti.
28. **DCA ROLL-OUT** (RM s.68-69). Model `rollOut.ts` (5 test), pencere `RollOutWindow.tsx` (DCA ASSIGN'daki DCA ROLL-OUT butonundan).
    - DCA şeridinin SEL'i grubu roll-out yapar; aynı SEL tekrar basınca biter, başka DCA'nın SEL'i grubu değiştirir. Pencerede DCA butonları aynı işi yapar.
    - Üyeler kanal sırasıyla (ST IN ve STEREO çifti tek şerit) seçilen bloğa (A 16, B 8, C 8 fader) LEFT ya da RIGHT dizilir; fazlası erişilemez, boşlar boş şerit.
    - O bloğun bütün bank tuşları yanar ve bank değiştirmez; B'ye açıldıysa Centralogic INPUT/OUTPUT çalışmaz (RM s.68 NOTE).
    - DCA/MUTE GROUP ASSIGN ya da RECALL SAFE penceresi açılınca roll-out kapanır (`openPopup`, RM s.68 NOTE).
    - Playwright ile denendi (10 kontrol).
29. **INPUT DELAY ve DELAY SCALE** (RM s.40-42, s.299). Model `delay.ts` (3 test), pencereler `InputDelayWindow.tsx`, `DelayScale.tsx`.
    - SELECTED CHANNEL VIEW DELAY alanı pencereyi 8ch'te açar. Hata düzeltildi: alan ms değerini "meter" etiketiyle gösteriyordu; artık seçili ölçekte gösterir.
    - 8ch: Centralogic bankının 8 kanalı (gainPatch8, RM s.41 NOTE), knob'a dokun → multifunction n, n. sütunu çevirir. CH 1-48 / CH 49-72 ST IN: dokunulan knob'u herhangi bir multifunction çevirir (RM s.42).
    - DELAY SCALE penceresi: meter 343.59 m/s, feet 1127.26 ft/s, sample 48 kHz (RM s.41 görüntüsünden; OUTPUT PORT'taki 0.343 TODO(verify) tahmini bununla değişti), ms, frame (30, 29.97, 25, 30D, 29.97D, 24; yalnızca frame'de etkin). OUTPUT PORT da aynı ölçeği kullanır.
    - Gecikme henüz sesi geciktirmez (ses yolu 2. adımda).
    - RM s.42-43'teki ST IN LR-MONO SELECT (L-MONO, R-MONO, LR-MONO) bu işe dahil değil; ayrı madde olarak sıradaki işlere eklendi.
    - Playwright ile denendi (16 kontrol).

**4. oturum** (`claude/vibrant-mccarthy-u8fyoi`)
30. **ST IN LR-MONO SELECT** (RM s.42-43). Model `lrMono.ts` (9 test). SELECTED CHANNEL VIEW alanı ve OVERVIEW düğmesi (`LrMono.tsx`). Metre ve geçici dinleme yolu ayarı izler. Playwright: 13 kontrol.
31. **EQ ve dinamik modeli** (RM s.58-64, s.299). `eq.ts` (9 test), `dynamics.ts` (14 test). ChannelState'e `eq.type`, `eq.att`, `hpf.slope`; `dynamics` artık tam DynamicsState. SELECTED CHANNEL VIEW dinamik alanı gerçek tip ve değerleri gösterir.
32. **TOUCH AND TURN** (RM s.204): USER DEFINED knob D pembe çerçeveli knob'u çevirir.
33. **HPF/EQ ve DYNAMICS 1/2 pencereleri**: 5 sekme, araç düğmeleri (LIBRARY 34. maddede bağlandı), aralık seçimi, KEY IN SOURCE SELECT, IN/OUT metreleri. SELECTED CHANNEL VIEW'daki HPF/EQ/DYNAMICS alanlarından 1ch'de, OVERVIEW'dan 8ch'de açılır. Playwright: 53 kontrol.
34. **LIBRARY** (OM s.23-26): `library.ts` (8 test), `LibraryWindow.tsx`. EQ/DYNAMICS pencerelerindeki LIBRARY düğmesi ve SELECTED CHANNEL VIEW'daki LIBRARY sekmesi (kanal kütüphanesi). Playwright: 27 kontrol. Ayrıca hata düzeltmesi: SELECTED CHANNEL bölümünde işlevi olmayan send knob'larına basınca da SELECTED CHANNEL VIEW açılıyor (OM s.28).
35. **MONITOR ekranı** (RM s.102-118): `monitor.ts` (9 test), `MonitorScreen.tsx`, `MonitorWindows.tsx`. Cue tuşları artık cue gruplarına uyuyor; CUE metresi function access area'da. `headAmpOfPort` (talkback giriş portu). Playwright: 33 kontrol.
36. **METER ekranı** (RM s.119-122): `MeterScreen.tsx`, metre ayarları `meter.ts`'te (`createMeterSettings`, RTA_BANDS). Playwright sesli (Opus kopyaları): 17 kontrol.
37. **Kapsamlı test turu** (Mert'in isteği): 10 Playwright betiği, 260 kontrol (TOUCH AND TURN bütün pencerelerde, stereo çiftler, CH LINK, araç düğmeleri, kütüphane, cue grupları, sesli metre, 3. oturum özellikleri, bütün ekranların duman testi). Bulunan ve düzeltilen hatalar:
    - TOUCH AND TURN OUTPUT PORT'ta, TO STEREO ızgarasında ve I/O DEVICE Rio sayfasında yanlış knob'u çeviriyordu (knob kimliği sütunu taşımıyordu).
    - ST IN'den kaydedilen kanal kütüphanesi kaydı mono kanala LR-MONO ayarını taşıyordu.
    - MIX seçiliyken SELECTED CHANNEL bölümündeki işlevsiz send knob'una basınca SELECTED CHANNEL VIEW açılmıyordu (OM s.28).

**5. oturum** (`claude/gracious-ride-zi9gk5`)
38. **DCA CUE** (RM s.67): `monitor.ts cueLamp`, panel CUE tuşu yanıp söner. 2 model testi, 12 tarayıcı kontrolü.
39. **VIRTUAL RACK, RACK MOUNTER, rack patch'i** (RM s.124-128, s.145): `rack.ts` (16 test), `RackScreen.tsx`, `RackMounterWindow.tsx`. INSERT penceresi GEQ/PEQ/Premium portunda karşı noktayı eşler (eski bilinen eksik kapandı). 34 tarayıcı kontrolü.
40. **GEQ EDIT** (RM s.129-131): `geq.ts` (10 test), `GeqEditWindow.tsx`, `GeqStrips.tsx`. Centralogic FADER ASSIGN, bant ON tuşları, RACK LINK, COPY/PASTE/COMPARE. 34 tarayıcı kontrolü.
41. **GEQ LIBRARY** (RM s.153): `library.ts`'e `geq` türü; LibraryWindow'a `canRecall` seçeneği. 8 tarayıcı kontrolü.
    - Test sırasında bulunan ve düzeltilen hata: GEQ EDIT'ten açılan CH SELECT, arkadaki rack ekranında da çiziliyordu.
42. **EQ ve dinamik preset'leri** (RM s.255-257, Mert "uygun" dedi): `libraryPresets.ts` artık Data List'ten birebir: 40 giriş EQ (bant tipi, kazanç, frekans, Q), 41 dinamik (sıra ve değerler). Tablo kelime koordinatlarıyla ayrıştırıldı, iki şüpheli kayıt (24 ve 29 aynı) sayfa görüntüsüyle doğrulandı. Çıkış EQ'nun 3 preset'i Data List'te yok (hâlâ düz).
44. **PEQ EDIT ve PEQ LIBRARY** (RM s.132-134): `peq.ts` (5 test), `PeqEditWindow.tsx`. 8PEQ sayfası (8 bant Q/FREQ/GAIN/BYPASS), HPF/LPF NOTCH sayfası (4 eğim, 3 notch), FLAT, ON, RACK LINK (A/B; `linkGeq` artık PEQ'yu da kopyalıyor), araç düğmeleri, kütüphane. GEQ/PEQ sekmeleri ve −/+ birbirine geçer (`rackUi.ts openEqUnit`, `eqUnits`). 24 tarayıcı kontrolü.
43. **EFFECT EDIT, EFFECT TYPE, efekt kütüphanesi** (RM s.137-144, s.153, s.261-273): `effectData.ts` (54 tipin parametre adları ve aralıkları, Data List'ten betikle üretildi; dipnotlar yazıldı), `effect.ts` (aralık → knob adımı, biçim, varsayılanlar, tempo senkronu, yerleşim), `EffectEditWindow.tsx`. Efekt CUE "Other" grubunda, CUE metresi "EFFECT". 14 model + 2 rack testi, 35 tarayıcı kontrolü. RM s.143'teki iki tempo örneği test.

**6. oturum** (`claude/charming-gates-7e5e70`)
45. **PREMIUM RACK pencereleri** (RM s.146-152, s.273-274): `premium.ts` (14 test), `PremiumEditWindow.tsx`, CSS `screen.css` sonunda (`.pr-*`). 7 işlemcinin paneli, ASSIST numaraları, knob grupları (5033'te iki grup), multifunction knob erişim alanı, TOUCH AND TURN, − / + (DUAL'da A/B), COPY/PASTE/COMPARE (yalnızca aynı tip), DEFAULT onayı, BYPASS (rack kutusunda da yanar), CUE (Other grubu, "EFFECT"), pencereden patch ve insert eşleşmesi, Premium Rack kütüphanesi (000 her tipe, diğerleri yalnızca kendi tipine). `PremiumRack.on` kaldırıldı; yerine `bypass`, `units`, `title`. 87 tarayıcı kontrolü.
46. **AUTOMIXER** (RM s.135-137, s.275): `automix.ts` (6 test), `AutomixerWindow.tsx`, CSS `.am-*`. 31 tarayıcı kontrolü; test sırasında bulunan ve düzeltilen hata: reset onayındaki OK immer hatası verip çalışmıyordu.
47. **SCENE LIST: sahne hafızası, store/recall, liste işlemleri** (RM s.86-92): `scene.ts`, `SceneListScreen.tsx`, `sceneUi.ts`. Panel STORE/RECALL/UNDO/INC/DEC tuşları, SCENE alanı (seçili numara yanıp söner, R/kilit, E). Recall line check'i siler (Scene 000).
48. **FOCUS, FADE TIME, GPI OUT, PLAYBACK LINK** (RM s.94-100): FOCUS RECALL penceresi RECALL SAFE penceresinin sahneye bağlı hali; fade fader'ları gerçekten yürütür.
49. **PREVIEW** (RM s.100-101): store'da `preview`; sesli testle doğrulandı (önizlemede Scene 000 çağrılınca ses sürer, gerçek recall'da kesilir).
50. **GLOBAL PASTE** (RM s.93-94): `globalPaste.ts` (5 test), `GlobalPasteWindow.tsx`. Test sırasında bulunan ve düzeltilen hata: Recall Safe/Focus'ta DYNA1/DYNA2 seçilince dinamikler korunmuyordu.
51. **USER SETUP** (RM s.189-210): `userSetup.ts`, `userSetupData.ts` (6 test), `UserSetupWindow.tsx`, `userKeys.ts`, `userKnobs.ts`. Panelde 16 tuş, 4 knob, ASSIGN encoder, CUSTOM bankları ve MASTER fader'lar çalışıyor; PREFERENCE'ın store/recall onayı, otomatik kanal seçimi, [CUE]/[FADER BANK]▶[SEL] bağı, knob'a basınca pencere, gain knob işlevi, liste sırası uygulanıyor. 31 tarayıcı kontrolü.
52. **SAVE/LOAD** (CLAUDE.md ilke 6): `saveLoad.ts` (4 test), `SaveLoadWindow.tsx`. Bütün konsol (sahne listesi, kütüphaneler, USER SETUP, Recall Safe, monitor, setup) `CL5_yyyymmdd_hhmm.json` olarak iner; −∞ etiketli metinle saklanır; UNDO hafızaları dosyaya girmez; PREVIEW'da kapalı. 8 tarayıcı kontrolü.

**7. oturum** (`claude/determined-rubin-pc4adr`)
53. **Oturum açma, şifre, kullanıcı anahtarı** (RM s.189-193): `userSetup.ts` (`Users`: `current` 'admin'|'guest'|'user', `adminPassword`, `user` = giriş yapılan anahtarın çalışma kopyası, `userSlot`, `keys` = 10 iç hafıza yeri; `login`, `changePassword`, `createKey`, `saveKey`, `levelEditable`, `canCreateKey`, `currentLevel`, `settingsOf`), `UserWindows.tsx` (LOGIN, PASSWORD CHANGE, COMMENT EDIT, CREATE USER KEY + CREATE KEY, SAVE KEY, genel `KeyboardWindow`, ekran altı mesajı `ScreenNotice`). USER LEVEL sayfası (`LevelPage`) CREATE USER KEY'de de kullanılıyor; Administrator yalnızca Guest'inkini, Power User kendi seviyesini değiştirir. USB yok: (LOAD .CLU FILE) soluk. 27 tarayıcı kontrolü; test sırasında bulunan ve düzeltilen hata: anahtar oluştururken immer taslağı `structuredClone` ile kopyalanamıyordu (`deepCopy`'ye geçildi).
54. **USER LEVEL kısıtları** (RM s.193-195): `userLevel.ts` (`editAllowed(level, önce, sonra)`, 11 test). Store'daki `editChannels`, `editStrip` (DCA), `editConsole`, `editPatch`, `editMonitor` ve **dışarıdan gelen her `useStore.setState`** (Dante, Rio HA, multifunction) önce/sonra karşılaştırmasıyla denetlenir; izin yoksa değişiklik uygulanmaz, ekranın altında "This operation is not allowed." çıkar. Ayrı denetimler (`store.permit`): sahne recall/store/undo, `editScenes` (sahne listesi değişince STORE/SORT), kütüphane STORE/CLEAR (`editLibraries`) ve RECALL (`LibraryWindow`), SAVE/LOAD'daki LOAD (FILE LOAD'un hepsi), SETUP'taki MIXER SETUP/MIDI/GPI/DANTE SETUP düğmeleri. Sınıflandırma: on/fader → FADER/ON; send level/on → FADER/ON + hedef bus'ın WITH SEND; ad/renk/ikon → INPUT/OUTPUT NAME; dca[] → o DCA'nın GROUP ASSIGN; mute[]/muteSafe → MUTE GROUP ASSIGN; cue/tempUnmute serbest; geri kalan kanal alanları → PROCESSING; Rio/OMNI HA → o porta patchli kanalların HA'sı. LOAD giriş yapan kullanıcıyı değiştirmez.
55. **DATE/TIME, NETWORK, CONSOLE LOCK, parlaklık** (RM s.188, s.210-211, s.224-226): `systemSetup.ts` (7 test; `ConsoleState.system`: saat ofseti + biçimler, ağ adresi, iki parlaklık bankı), `SystemWindows.tsx`, `consoleLock.ts`, `surface.locked`. Saat bilgisayarın saati + ofset; sağ üst saat, sahne zaman damgası ve SAVE dosya adı bunu kullanır. BANK A/B, USER DEFINED key BRIGHTNESS ile aynı durum (`surface.userKeys.brightnessB`); USER DEFINED knob BRIGHTNESS artık bu değerleri çevirir. Kilitliyken `.lock-cover` paneli örter; ekran, MONITOR LEVEL ve source player üstte kalır. 17 tarayıcı kontrolü.
56. **WORD CLOCK/SLOT SETUP** (RM s.218-220): `systemSetup.ts` (`wordClock`, fabrikada DANTE 48k; `clockStatus`, `masterFrequency`), `SystemWindows.tsx WordClockWindow`. Durum ışıkları RM s.219 görüntüsünden: INT'ler sarı, seçili kaynak mavi, WORD CLOCK IN ve DANTE 44.1k kırmızı, slotlar siyah (kart yok); WORD CLOCK IN ya da slot seçilince "UNLOCK". 8 tarayıcı kontrolü.
57. **CASCADE** (RM s.220-222): `cascade.ts` (3 test; 37 bus, IN patch'te bir port birden çok bus'a, OUT patch'te bir port tek bus'a — eskisi kalkar), `CascadeWindow.tsx` (IN/OUT sekmeleri, PORT SELECT `PortSelectFrame` ile, LINK MODE, COMM PORT). Ayarlar `system.cascade`'de. 8 tarayıcı kontrolü.
58. **MIDI/GPI: MIDI SETUP, GPI, FADER START sekmeleri** (RM s.165-167, s.237-242): `midi.ts` (2 test), `gpi.ts` (4 test), `MidiGpiWindow.tsx` (MIDI SETUP sayfası + port/kanal pencereleri; GPI sayfası: 5 IN/5 OUT, GPI IN SETUP = USER DEFINED key listesi, GPI OUT SETUP = RM s.240 tablosu, LATCH/UNLATCH, polarite, TEST, H/L göstergesi; FADER START: GPI OUT 1-5, panel [SEL] kanal seçer (tekrar basınca kalkar), MODE, UPSTROKE/DOWNSTROKE multifunction knob 1-2 ile, CLEAR ALL). Ayarlar `system.midi` ve `system.gpi`'de; düzenleme MIDI/GPI iznine bağlı. Kanal blokları `channelBlocks.ts`'e taşındı (USER LEVEL ile ortak). 24 tarayıcı kontrolü. **Kalan:** PROGRAM CHANGE ve CONTROL CHANGE sekmeleri (RM s.168-172, Data List tabloları) boş.
59. **MIDI/GPI: PROGRAM CHANGE ve CONTROL CHANGE** (RM s.168-172, Data List s.22-25 = RM s.275-278): `midiTables.ts` (CC_FUNCTIONS: Data List tablosu MODE/PARAMETER1/PARAMETER2; listeler, varsayılanlar), `midi.ts` (`pc`/`cc` listeleri: taban 'default' ya da 'clear' + değişen satırlar; `pcEvent`, `ccEvent`, `resetList`), `MidiGpiWindow.tsx` (ProgramChangePage, ControlChangePage, düzenleme pencereleri, kaydırma knob'u). Başlangıç listeleri ekran görüntülerinden (BANK1 #1 = SCENE 001…, CC 1-5 = FADER H INPUT CH1-5), kılavuzda tablo yok. 13 tarayıcı kontrolü.
60. **DANTE SETUP** (RM s.226-234): `danteSetup.ts` (6 test; `system.danteSetup`; SUPPORTED_DEVICES, ONLINE_DEVICES = sahnedeki Rio Y001; `mountDevice`, `isVirtual`, `dantePatchEditable`, `freeUnitId`), `DanteSetupWindow.tsx`, `danteSetupUi.ts`. `IoDevice`'a `slot` ve `label` eklendi; cihaz listesi yuvaya göre (`deviceAt`). **Gerçek etki:** DANTE PATCH BY = DANTE CONTROLLER ya da CONSOLE ID OFF iken Dante giriş/çıkış patch'i store'daki `guarded` tarafından reddedilir. I/O DEVICE Rio sayfasının HA listesi REMOTE HA ASSIGN'ı izler. Aynı UNIT ID'yi başka modelle takmak reddedilir (çıkış patch'i ve HA'lar UNIT ID ile tutulduğu için; testte bulunan hata). 13 tarayıcı kontrolü.
61. **RECORDER** (RM s.173-185): `recorder.ts` (4 test, `system.recorder`), `RecorderScreen.tsx` (USB ve Nuendo Live sekmeleri, CH SELECT, NUENDO LIVE SETUP). Kayıt girişleri = çıkış patch'inin REC IN L/R portları (fabrikada ST L/R), çıkışlar = giriş patch'inin PB OUT L/R portları; patch `editPatch` üzerinden (onay dahil). ST L+C / ST R+C kaynak adı `STL+C`/`STR+C` (yalnızca REC IN; ses yolu 2. adımda bağlanacak). USB ve Nuendo yok: liste boş, transport bir şey yapmaz. 12 tarayıcı kontrolü.
62. **HELP** (RM s.243): `HelpScreen.tsx`. Pencere çizildi ama içi boş: yardım dosyası yüklenmemiş konsol gibi (CLAUDE.md ilke 2, yardım metni yok). Kılavuzda ekran görüntüsü yok.
63. **I/O DEVICE AMP, WIRELESS, EXTERNAL HA** (RM s.159-164): `IoExtraPages.tsx`, `externalHa.ts` (4 test). AMP/WIRELESS takılı XMV/ULXD cihazlarını listeler, resme basınca OUTPUT PATCH açılır. EXTERNAL HA: VIEW, COMM PORT, PORT SELECT, EXTERNAL HA penceresi; `console.exHa` **sahne verisi** (snapshot/recall/undo, global HA recall safe'e uyar; eski sahnelerde yok = dokunulmaz). 13 tarayıcı kontrolü (HELP dahil).
64. **Patch onayı, DANTE INPUT PATCH LIBRARY, SURROUND SETUP** (RM s.196, s.155, s.187-188): `patch.ts patchChange` (3 test), store `editPatch` → `patchConfirm` + `answerPatch`, onay penceresi TouchScreen'de. LibKind'a `danteIn` eklendi (0-10, 000 salt okunur fabrika patch'i); kütüphane DANTE iznine de bağlı. `buses.ts` `surround`, `applySurround` (2 test), `SurroundSetupWindow.tsx`, BUS SETUP'ta SURROUND MODE tablosu. 16 tarayıcı kontrolü. **Testte bulunan ve düzeltilen hata:** sabahki USER LEVEL değişikliğinden beri `editLibraries` immer hatası veriyordu; bütün kütüphanelerde STORE/CLEAR/başlık düzenleme çalışmıyordu.
65. **Function Tree kontrolü ve SURROUND kanal parametreleri** (RM s.4-5, s.44-46): `docs/function-tree.md` (bütün satırlar ✅). `surroundPan.ts` (2 test; `ChannelState.surround?`: L/R, F/R ±63, DIV 0-100, LFE seviyesi, 6 atama), `SurroundParts.tsx` (grafik, SELECTED CHANNEL VIEW bloğu, OVERVIEW hücresi, SURROUND PAN penceresi 1ch / CH1-48 / CH49-72 ST IN, DEFAULT/COPY/PASTE), `surroundUi.ts`. Surround modunda paneldeki SEND knob'ları MIX1/3/5/6 → L/R, F/R, DIV, LFE (`params.ts turnChannels`). 14 tarayıcı kontrolü; 13 betiğin hepsi (165 kontrol) yeniden geçti.

**8. oturum** (`claude/jolly-wozniak-6mkemm`): tam test turu, yeni özellik yok
66. **Test turu:** 13 yeni Playwright betiği (`panel, screens, patch, chjob, proc, monmeter, rack, rack2, scene, usersetup, saveload, edge, audio`) + ortak `lib.mjs`; test listesinin 1-12 ve 6b-6ac bölümlerini kapsar, 6ad-6ak 7. oturumun betikleriyle. Uç durumlar `edge.mjs`'de: Block A'da ST IN L/R ayrı şerit (OM s.11 [SEL] notu), Centralogic'te tek şerit (L+R birlikte), stereo MIX çiftinde SOF fader/ON iki send'i birlikte, mono → ST IN COPY, link + sahne recall (çift ofset yok, link sahneye ait RM s.76 NOTE), link + DCA, çıkış kanalı COPY/DYNAMICS, Guest + link (kısıtlı CH8'in partneri CH9 da oynatılamaz: düzenlemenin tamamı reddedilir), PREVIEW'da STORE. `audio.mjs` gerçek sesi AnalyserNode ile ölçer (26 kanal kapalıyken sessizlik, GAIN +12 → Rio 1 ≈ +12 dB).
67. **Hata 1 (düzeltildi): OUTPUT PORT DELAY/ø/delay/GAIN ve PATCH/NAME HA INFO hiçbir şey yapmıyordu.** 7. oturumdaki patch onayı (`editPatch`) yalnızca input/output patch değişikliğine bakıp "değişiklik yok" diyerek bu düzenlemeleri atıyordu. RM s.196: onay yalnızca input/output patch düzenlemesinde sorulur. `patch.ts patchEditPlan` (4 yeni test): patch değişikliği → onay kuralı; diğer patch-durumu değişiklikleri → doğrudan uygula. Multifunction ve USER DEFINED knob'la OUTPUT PORT çevirme de bu yoldan geçtiği için onlar da düzeldi.
68. **Hata 2 (düzeltildi): SCENE LIST'te React anahtar çakışması.** Boş satırlar `c0`, `x0`… ile sahne satırları da `c${n}`, `x${n}` ile anahtarlanıyordu; boş satır numarası bir sahne numarasıyla çakışınca React "two children with the same key" uyarısı veriyordu (satırların tekrarlanması ya da kaybolması riski). Boş satırlar artık `ce`/`xe` önekli. UI düzeltmesi, model kuralı yok; `lib.mjs`'in konsol hatası kontrolü yakalar.
68b. **Hata 3 (düzeltildi): USER SETUP'ta anahtarsız listeler.** PREFERENCE'taki `[FADER BANK] ▶ [SEL] LINK` satırları ve USER LEVEL düğmeleri React "unique key" uyarısı veriyordu (`UserSetupWindow.tsx`, satır ve düğmeye `key`). Yine konsol hatası kontrolüyle bulundu.
68c. **Kanal ikonu çizimleri** (Mert istedi; RM s.28): `screen/channelIconArt.tsx` (40 ikonun 48×30 SVG çizimi, currentColor), `screen/ChannelIcon.tsx`; PATCH/NAME'de ICON düğmeleri, üstteki ikon kutusu, kanal rozeti ve SAMPLE NAME düğmeleri. Kılavuzdaki bitmap'ler kopyalanmadı (Yamaha'nın çizimi, site herkese açık yayınlanacak); aynı konular yeniden çizildi. Mert sordu, kılavuzla kontrol edildi: ikon dokunmatik ekranda kanal numarası/adının gösterildiği yerlerde de var (RM s.13 CHANNEL NAME alanı, s.29-31 GAIN/PATCH, s.39 SEND, s.58-64 EQ/DYNAMICS kanal düğmeleri, s.74 RECALL SAFE, s.96 FOCUS; OM s.20 function access seçili kanal kutusu); fader üstündeki panel ad ekranlarında yok (OM: ad, değer ve renk şeridi). Eklendi: `with-icon` sınıfı (`screen.css`) ile fa-ch, ChannelNameCell, ChannelHead (gp-head), ProcHead, eq1-name, rs-ch.
68d. **Line check ikonları** (karar 27): `lineCheck.ts` (+1 test), betiklerde panel.mjs ve scene.mjs kontrolleri.
69. **Test listesi güncellendi:** eskimiş notlar (SAVE/LOAD, oturum açma, sahne recall'u "henüz yok"), `ch17…ch32` (line check adları), 041 De-Esser (preset'ler gelince numarası değişti), SCENE STORE başlığının hazır gelmesi; yeni 6al bölümü (düzeltilenleri yeniden dene).

**9. oturum** (`claude/friendly-edison-wzyi1f`): 2. adım, ses motoru temeli
70. **Plan:** OM s.63 Block Diagram okundu (CH 1-72, ST IN ve STEREO L,R,MONO(C) blokları). 2. adım 4 parçaya bölündü: 2.1 model, 2.2 motor (mixer worklet), 2.3 çıkış metreleri, 2.4 geçici yolun silinmesi. MIX/MATRIX (plan §9 adım 4) ve çıkış patch'i (adım 3) kapsam dışı.
71. **2.1 Model** (`signalPath.ts`, `stereo.ts inputBusGains/balanceGain`, 22 test): kanal → STEREO L/R ve MONO kazançları (fader, DCA, ON, mute group/dimmer, digital gain, Ø, insert, pan, TO ST/MONO, LCR+CSR, ST IN BALANCE/PAN, LR-MONO), STEREO/MONO çıkış aşaması (LEVEL, BAL, ON, insert; PRE EQ/PRE FADER/POST ON). Line check STEREO'yu 0 dB yapar (karar 29, +1 test).
72. **2.2 Motor** (`mixWorklet.ts`, `engine.ts`, `audioBridge.ts`): Rio worklet'inin 26 çıkışı yeni "console-mix" worklet'ine girer; bus'lar toplanır, ölçülür, STEREO L/R hoparlöre (karar 28). Kazanç kaymasının hedefe hiç oturmaması bulundu ve düzeltildi (kapalı kanal −73 dB sızıyordu).
73. **2.3 Çıkış metreleri:** panelin sağ üstündeki metre bölümünde STEREO L/R ve MONO sütunları (yeşil, OVER kırmızı), function access METER kutusunun L/R/M çubukları, master bölümündeki STEREO/MONO şerit LED'leri, METER ekranı OUTPUT sekmesinin STEREO/MONO grubu ve OVER lambası, çıkış kanallarının EQ/DYNAMICS IN/OUT metreleri. Hepsi METER ekranındaki çıkış ölçüm noktasını izler (OM s.15: metre bölümünde PRE EQ/PRE FADER/POST ON seçilir).
74. **2.4 Temizlik:** `listenMix.ts` ve testi silindi; `lrMono.test.ts`'teki dinleme testi gerçek yola taşındı (eski test fader'lar −∞ olduğu için 0 ≈ 0×2 ile boşuna geçiyordu). `lib.mjs listen(n)` artık Rio girişi n'in STEREO çıkışındaki (POST ON) kazancını verir; `audio.mjs` kontrol adları güncellendi.
75. **Yeni e2e betiği `stereo.mjs`** (33 kontrol, sol/sağ hoparlör ayrı AnalyserNode ile ölçülür): açılışta iki hoparlör ve STEREO metreleri; **bitti ölçütü** (yalnızca CH5 açık → motor, metre bölümü, METER kutusu ve master LED'leri oynar; panelden ON kapatılınca hepsi −∞'a iner ve ses kesilir; açınca geri gelir); STEREO L ≈ CH5 −6 dB (pan −3, BAL −3); pan L63 → yalnızca sol; STEREO ON kapalı → POST ON durur, PRE FADER oynar (METER ekranında ölçüm noktası değiştirilerek); STEREO fader −∞; MONO metresi CH5 seviyesinde, hoparlörde yok; patch'siz kanal sessiz, DANTE 1'e patchlenen CH5 kick'i taşır.
76. **Belgeler:** `CLAUDE.md` sinyal zinciri maddesi 6 ve line check cümlesi, `plan.md` iki yeni karar, test listesi (yeni §2a, eskimiş "geçici yol" notları), e2e README.
77. **3. adım, model** (`outputPorts.ts`, 19 test): çıkış portu ← kaynak; direct out noktaları Block Diagram'a göre (PRE HPF = Ø + digital gain sonrası, insert'ten etkilenmez; PRE EQ/PRE FADER/POST ON kendi noktasından önceki insert dönmüyorsa kesilir; POST ON fader/ON/DCA/mute izler); insert out kendi insert'inden önce alınır (insert açıkken bile sinyal verir); STEREO/MONO insert out PRE EQ'da bus toplamı, POST ON'da LEVEL+BAL; port GAIN/Ø; Rio OUTPUT PATCH (fabrikada boş). `signalPath.ts` insert kuralını seviye fonksiyonlarından ayırdı.
78. **3. adım, motor:** mixer worklet'ine ölçülen "tap" satırları; Rio'nun 24 jakı ölçülüyor (`rioOutMeters`). Konsolda Rio çıkış metresi yok (RM s.156-157), bu yüzden arayüz değişmedi; jaklar 5. adımda hoparlöre bağlanacak.
79. **3. adım, test** (`outputs.mjs`, 20 kontrol): fabrikada bütün jaklar sessiz; I/O DEVICE → OUTPUT PATCH'ten OUT1/2 ← DANTE 33/34 (arayüzden) → jak ST L ile aynı seviyede; DANTE 33 NO ASSIGN, Rio patch'i silme, STEREO ON kapalı → jak susar; port GAIN −20 → jak ≈ −20 dB; CH5 direct out → DANTE 41 → OUT 3: PRE FADER'da ON kapalıyken de gönderir, POST ON'da susar, DIRECT ON kapalı → susar. Regresyon: stereo 33, audio 31, patch 37, hepsi geçti. **Tuzak:** betik koşarken kaynak dosya düzenlenirse Vite sayfayı yeniden yükler, durum sıfırlanır ve betik yanlış FAIL'ler verir (stereo.mjs 14 FAIL verdi, dokunmadan yeniden koşunca 33/33). Betikler bitene kadar dosyalara dokunma.
80. **4. adım, plan:** Block Diagram'ın MIX 1-24 ve MATRIX blokları okundu. Önemli: kanal bloğunda send satırlarının ilk ON anahtarı kanal ON'una kesik çizgiyle bağlı (kanal ON'u PRE send'leri de keser); MIX/STEREO bloklarındaki TO MATRIX satırlarında böyle bir bağ yok (çıkış ON'u PRE FADER matrix send'ini kesmez).
81. **4. adım, model** (`signalPath.ts` +16 test, `outputPorts.test.ts` güncellendi): girişlerden MIX/MATRIX'e send'ler, MIX/MATRIX çıkış kanalları, MIX → STEREO/MONO, MIX/ST/MONO → MATRIX; çıkış portları MIX/MATRIX'i taşır. DCA MUTE TARGET (RM s.66) PRE send'lerde uygulanır. MIX'lerin fabrika TO ST'si kapalıya çevrildi (karar 32).
82. **4. adım, motor ve metreler:** mixer 35 bus'ı topluyor (sıfır kazançlar atlanır); panel metre bölümünün MIX 1-24 ve MATRIX 1-8 sütunları, METER ekranının OUTPUT sekmesi, MIX/MATRIX şerit LED'leri ölçülen seviyeyi gösteriyor.
83. **4. adım, test** (`buses.mjs`, 19 kontrol): 35 bus; fabrikada MIX 1 sessiz ve TO ST kapalı; CH1-5 → MIX 1 (PRE): fader'lar inince de gider, kanal ON'ları kapanınca durur; MIX 1 → MATRIX 1 → DANTE 25 → Rio OUT 1 (jak MATRIX 1 seviyesinde, MATRIX 1 = MIX 1); MIX 1 ON kapalı → POST send durur, PRE FADER metresi oynar; METER ekranında MIX 1 çubuğu; MIX 1/2 STEREO, send pan L63 → yalnızca MIX 1, ortada eşit. Regresyon (hepsi geçti): stereo 33, outputs 20, audio 31, screens 57, chjob 53, scene 35, panel 52, monmeter 34, saveload 15, edge 25, proc 58.
84. **5. adım, plan ve kararlar:** OM s.64 CUE / STEREO MONITOR bloğu okundu. Mert'e 4 soru soruldu, hepsinde önerilen seçenek (karar 34-37). Plan: 5.1 cue/monitor, 5.2 sanal sahne + bağlantı paneli + dinle anahtarları + PHONES/SAHNE anahtarı (+ konsolun ön panelindeki PHONES LEVEL knob'u, kılavuzda var, sitede yok), 5.3 dinle butonu, 5.4 bitti ölçütü testi.
85. **5.1 model** (`monitorPath.ts`, 13 test): cue grupları, trim'ler, DCA UNITY (RM s.112), MONITOR SELECT, PHONES, MONITOR OUT, CUE OUT; çıkış portları MONITOR OUT ve CUE OUT taşıyor (fabrikada DANTE 36-40).
86. **5.1 motor ve arayüz:** hoparlör PHONES'u çalıyor (worklet `play` tap'leri); CUE L/R ve MONITOR L/R/C ölçülüyor: panel metre bölümünün CUE sütunları, cue açıkken function access METER kutusu, METER ekranının CUE ve MONITOR grupları. `monitor.mjs` (17 kontrol): açılışta PHONES = STEREO; MONITOR FADER/PHONES LEVEL LINK/DIMMER; panelden CH5 CUE → METER kutusu IN, PFL fader −∞ ve ON kapalıyken giriş seviyesinde (hoparlör trimiyle birlikte), AFL'de susar; MONITOR OUT L → Rio OUT 1 cue'yu taşır; METER kutusuna basınca cue kalkar ve STEREO geri gelir; MIX 1 PFL cue; METER ekranında CUE çubuğu. Regresyon (hepsi geçti): stereo 33, audio 31, monmeter 34, buses 19, outputs 20, chjob 53.

**10. oturum** (`claude/hopeful-lovelace-6seih2`): 5.2 sanal sahne
87. **Model** (`stage.ts`, 14 test; `saveLoad.ts` +2 test): hoparlörler, jaklar, kablolar (jak başına tek kablo, taşıma, çıkarma, AES/EBU ve bilinmeyen girişler reddedilir), STAGE karışımı (PA L sola, PA R sağa, wedge ortada −3 dB, IEM L/R), PHONES × PHONES LEVEL, zincirin her halkası (MIX ON, DANTE NO ASSIGN, Rio OUTPUT PATCH, kablo, dinle anahtarı). `deviceOutputFeeds` artık hesaplanmış bus'ları alabiliyor (aynı hesap üç kez yapılmasın).
88. **Motor:** OMNI OUT 1-8 jakları da ölçülüyor (`omniOutMeters`); hoparlöre `computerOut` gidiyor. `audioBridge` sahne store'una da abone.
89. **Arayüz:** `SiteBar` (VIEW, SPEAKERS PLAY, PHONES LEVEL), `StageView` (sahne zemini, FOH alanı, 8 hoparlör kartı: ad, simge, SIGNAL lambası, turkuaz dinle anahtarı, giriş soketleri; CL5 OMNI OUT ve Rio3224-D OUTPUT plakaları; SVG kablolar: PA kırmızı, wedge sarı, IEM mavi). Konsol STAGE'de gizlenir ama bağlı kalır.
90. **SAVE/LOAD:** dosyada sahne (karar 39); pencere metni "The stage cables and listen switches are saved too." eklendi.
92. **Mert'in düzeltmeleri (karar 41):** site kutusu source player'ın altına ve info kutusu; fareyi izleyen kablo; side fill ve sub (model +4 test, worklet 2 çıkış, sub filtresi); yeni sahne düzeni (PA/sub ön köşelerde, Rio sahne arkasında, FOH seyircide). `stage.mjs` 57 kontrol: + kutunun yeri, info, kablo fareyi izler, side fill yalnızca kendi tarafı, sub'da 1 kHz üstü 40 dB'den fazla bastırılmış, sub kapalıyken −100 dB altı (filtre kuyruğu tam sıfıra inmeyebilir). Regresyon (hepsi geçti): audio 31, monitor 17, outputs 20, saveload 15, stereo 33, buses 19.
93. **Hata (Mert bildirdi, düzeltildi): klavyedeki BS tuşu yerinden fırlıyordu.** Bütün klavye pencerelerinde (PATCH/NAME, SCENE STORE, kütüphane, oturum açma…) BS tuşu INS/DEL'in sağı yerine pencerenin sol üstüne, isim kutusunun altına yapışıyordu. Neden: BUS SETUP penceresinin `.bs` sınıfı (`position: absolute; inset: 0`) klavyenin `bs` sınıfıyla çakışıyordu. Klavye sınıfı `kb-bs` yapıldı. Yeniden üretildi ve düzeltme doğrulandı (PATCH/NAME + SCENE STORE, BS'nin yeri ve sildiği karakter); `patch.mjs`'e kalıcı kontrol (38). patch, scene, users, p5b, ds, sys yeniden geçti. **Ders:** yeni bir bileşende kısa, genel sınıf adı (`bs`, `on`, `tab`) kullanma; dosyaya özgü önek kullan.
99. **5.3 Dinle butonu** (11. oturumda kaldırıldı, madde 109) (karar 36-37): `stage.ts listenable/listenButtonOut` (5 test), `stageStore.held/holdListen/releaseListen`, `audioBridge` (basılıyken hoparlör = listenButtonOut, SPEAKERS PLAY ne olursa olsun), `panel/ListenButton.tsx` (pointer capture: bırakma her yerde sayılır), `ChannelStrip.tsx` (ON ile ad ekranı arasında `.listen-slot`, 16 px; DCA/STEREO/MONO şeritlerinde boş satır, fader'lar hizalı; şeritlerin altında 25 px boş yer vardı). Giriş kanalı: fader öncesi (patch, gain, digital gain, PRE FADER'dan önceki insert), mono ortada iki yana tam seviye, ST IN çifti stereo; MIX/MATRIX: POST ON. DCA/STEREO/MONO'da düğme yok (kararlar "kanal, aux ve matrix" diyor; Mert'e bildirildi). `listen.mjs` 20 kontrol (sesli). İlk koşuda 1 FAIL betikteydi (Centralogic ST IN bankı OUTPUT tarafında, 8. tuş).
100. **5.4 Bitti ölçütü** (plan §9): zincir tamamken wedge ses verir, her halka eksikken susar (`stage.mjs` 57) ve dinle butonu yalnızca basılıyken çalışır, bırakınca eski duruma döner (`listen.mjs` 20). Regresyon (17 betik, hepsi geçti): panel 52, chjob 53, edge 25, screens 57, scene 35, usersetup 28, proc 58, monmeter 34, audio 31, stereo 33, buses 19, monitor 17, outputs 20, stage 57, cables 15, fxreturn 20, saveload 15.
98. **Sahne kabloları (Mert bildirdi, düzeltildi):** (a) Kablo yalnızca tıkla-tıkla ile ele geliyordu; basılı tutup sürükleyince hiç gelmiyordu (Mert "üstten alta çekerken gelmiyor" dedi). Artık girişte basılı tutup jaka sürükleyip bırakmak da takıyor; boş yere bırakınca kablo bırakılır; tıkla-tıkla da çalışmaya devam ediyor (`StageView.tsx` drag + onPointerUp). (b) Takılı kablolar kartların ve plakaların altında kalıyordu, fişin girdiği yer görünmüyordu: kablolar artık her şeyin üstünde (`.cables` z-index 4, pointer-events yok) ve iki ucunda renkli fiş var. Playwright ile önce yeniden üretildi, ekran görüntüleriyle doğrulandı; yeni `cables.mjs` 15 kontrol; `stage.mjs` 57 yeniden geçti.
94. **6.1 Model** (`rackPath.ts`, `lrMono.ts channelInputRow`, `signalPath.ts busFeeds(…, returns)` + `inputRow`; 16 test): kanalın girişi artık bir kazanç satırı; rack çıkışları girişlerini işlemeden taşır (kurallar §5 rackPath). Fabrika yolu MIX 17 → FX 1 → ST IN 1 → STEREO çalışıyor; efekt dönüşü başka bir efekte gidebiliyor; kendi efektine dönen döngü sonlu. Cue ve direct out/insert out da rack dönüşünü görür.
95. **6.2 Metreler:** motor her rack giriş/çıkışını ölçer (`RACK_METER_PORTS`, tap'ler play tap'lerinden sonra); `rioMeters.ports`; rack dönüşü alan kanalın metresi (panel LED'leri, METER ekranı) o portu okur; VIRTUAL RACK ve EFFECT EDIT'teki IN/OUT metreleri gerçek seviyeyi gösterir (`RackMeters.tsx`, RM s.139).
96. **6.3 Bitti ölçütü** (`fxreturn.mjs`, 20 kontrol, sesli): fabrikada FX 1 metreleri boş; CH5 → MIX 17 → FX 1 IN/OUT metreleri oynar, FXIN1L = MIX 17 seviyesi, tek girişli 2 IN efekt iki çıkışa; ST IN 1L/1R şerit LED'leri dönüşü gösterir, dönüş iki hoparlörden duyulur; MIX 17 ON kapalı → susar; rack ekranından FX 1 OUT L → ST IN 3L eklenir, ST IN 3L metrede ve yalnızca solda; EFFECT EDIT metreleri; FX 1 BLANK → dönüş yok. İlk koşuda 20/20.
97. **Regresyon (hepsi geçti):** rack 42, rack2 41, monmeter 34, audio 31, stereo 33, monitor 17, buses 19, outputs 20, stage 57, edge 25.
91. **Test:** `stage.mjs` 48 kontrol (README tablosunda). İlk koşuda 2 FAIL, ikisi de betikteydi: anahtardan hemen sonra ölçüm (analizör tamponunda eski ses) ve Scene 000'dan sonra Rio gain'i −6 dB'ye döndüğü için sabit −40 dB eşiği; düzeltildi, 48/48. Regresyon (hepsi geçti): monitor 17, outputs 20, saveload 15, stereo 33, buses 19, audio 31. **Regresyonda bulunan ve düzeltilen hata:** source player'ın info kutusu açılınca ✕ düğmesi site kutusunun altında kalıyordu (audio.mjs kapatamadı); `.sp-info` z-index 30 yapıldı. Izgaranın üstüne yeni bir şey koyarken info kutusunu unutma.

**11. oturum** (`claude/admiring-thompson-kundrs`): 7. adım başladı (madde 101-104 oscillator, 105-108 talkback, 109-111 dinle butonunun kaldırılması ve TONMEISTER IEM)
101. **7.1 Plan:** RM s.114 sinyal akışı diyagramı ve OM s.63 Block Diagram okundu. Oscillator giriş kanalında kanalın başında bir **anahtar** (PRE D.GAIN metresinden önce, patch'li sinyalin yerine geçer); MIX/MATRIX/ST L,R/MONO hatlarına ise **eklenir** (CUE hattına gitmez). RM s.117-118: 4 mod, 2CH'de ODD(L) tek numaralı kanala/bus'a, EVEN(R) çift numaralıya; OUTPUT açılınca gönderilir.
102. **7.1 Model** (`oscillator.ts`, `lrMono.ts`, `signalPath.ts`, `meter.ts`; `oscillator.test.ts` 10 test): sinyal satırlarına 2 oscillator sütunu (bütün `Array(inputs)` yerleri `zeroRow`'a çevrildi: outputPorts, stage, rackPath, monitorPath); kanala girişin yerine, bus'a eklenerek; LEVEL kazancı; 2CH tarafları; kanal metresi oscillator seviyesini okur. Cue, dinle butonu, direct out ve rack yolu satırlardan geçtiği için oscillator'ı kendiliğinden taşır.
103. **7.1 Motor ve arayüz:** `oscillatorDsp.ts` (5 test: sinüs tepe/frekans, 2CH 1 kHz/400 Hz, pembe RMS, HPF/LPF, burst zamanlaması), `oscWorklet.ts`, `engine.ts setOscillator`, `audioBridge.pushOsc`; OSC L/R ölçülüyor. `MonitorParts.MonMeters` artık gerçek seviye gösteriyor: OSCILLATOR metreleri (ekran ve pencere), **MONITOR ekranı ve penceresindeki L/R/C ile CUE penceresindeki L/R metreleri de** (5.1'den beri boş kalmışlardı; TALKBACK metreleri boş, mikrofon yok).
104. **7.1 Test** (`osc.mjs`, 26 kontrol, sesli): MONITOR L metresi; OUTPUT kapalı/açık OSC metresi = LEVEL (−40 sinüs tepe); LEVEL knob'u dokun-çevir ile −30; ST L'ye atama → yalnızca solda 1 kHz, seviye LEVEL −3 dB (BAL) + hoparlör trimi; STEREO ON kapalı → susar; FREQ 250 Hz; 2CH sol 1 kHz sağ 400 Hz, iki metre, EVEN(R) metresi kendi LEVEL'ında; PINK NOISE iki tarafta, LPF 100 Hz sıfır geçişlerini azaltır; BURST açık/kapalı; CH5'e atama → snare yerine sinüs, digital gain + pan + BAL, kanal metresi PRE D.GAIN −30 / POST D.GAIN −24, patch'siz de çalar; OUTPUT kapalı → sessiz, metre düşer. İlk koşularda 3 FAIL, üçü de betikteydi (iki seçici, metrenin 30 dB/sn düşüşünü beklemeden bakmak). Regresyon (hepsi geçti): audio 31, stereo 33, buses 19, monitor 17, monmeter 34, stage 57, fxreturn 20, listen 20, outputs 20. outputs ilk koşuda 1 FAIL verdi (port GAIN −20 → jak −23.4 dB; tolerans 3 dB): kontrol canlı müziğin iki farklı anındaki tepe değerini karşılaştırıyor; model jak satırını tam ×0.1 yapıyor (34 sütunlu satırla doğrulandı), tek başına yeniden koşunca 20/20. Kontrol müziğe göre oynak; sık tekrarlarsa RMS ya da sabit sinyal (oscillator!) ile ölçecek şekilde değiştir. **Not:** 9 betiği tek bir arka plan komutunda koşmak 10 dakikayı aşıyor; zaman sınırını uzun ver.

105. **Talkback, kılavuz:** RM s.114 diyagramı: TALKBACK jakı → TALKBACK LEVEL → AD → (HA METER) → ⊕ INPUT SELECT (DANTE IN 1-64 / OMNI IN 1-8) → ON → MIX/MATRIX/ST/MONO hatları. OM s.64: DIMMER kutusu TALKBACK ON ve MONITOR DIMM ON ile çalışır, yalnızca MONITOR OUT'ta (PHONES'ta değil); TALKBACK DIMMER knob'u RM s.105.
106. **Talkback, model** (`consoleSources.ts`, `talkback.ts`, `signalPath.ts`, `monitorPath.ts`, `stage.ts`; `talkback.test.ts` 7 test): satırların ek kaynakları artık tek yerde (`CONSOLE_SOURCES` = OSC L, OSC R, TB IN; `zeroRow`, `sourceColumn`); talkback ON iken jak + INPUT TO TALKBACK portu atanmış bus'lara eklenir; DIMMER ikisi açıkken derin olan (TODO(verify)); `StageState.talkbackLevel` + `talkbackLevelGain` (SAVE/LOAD'a sahneyle girer, eski dosyalar 6.0 ile açılır).
107. **Talkback, motor ve arayüz:** `engine.ts connectMic` (getUserMedia → GainNode TALKBACK LEVEL → WaveShaper AD → mixer'ın "TB IN" girişi; `talkbackMic` durum store'u: none/asking/on/denied), `setTalkbackGain`; `audioBridge` ilk TALKBACK ON'da mikrofonu bağlar; "TB IN" ölçülür. Metreler: `meters.ts useMonitorSectionDb` (MONITOR/CUE, OSC, TB IN, "TB INPUT" = INPUT TO TALKBACK portunun Rio seviyesi); TALKBACK penceresi ve MONITOR ekranının TALKBACK IN metresi, INPUT TO TALKBACK ve GC metreleri. Site kutusu iki satır oldu (dört grup bir satıra sığmıyordu: i düğmesi kutudan taşıyordu; ekran görüntüsüyle bulundu ve doğrulandı), info kutusuna TALKBACK LEVEL ve mikrofon notu.
108. **Talkback, test** (`talkback.mjs`, 20 + 3 kontrol, Chromium sahte mikrofonu 600 Hz −18 dBFS): ilk koşuda hepsi geçti. `lib.mjs start({ args })` eklendi. Regresyon (hepsi geçti): stage 57, monitor 17, monmeter 34, osc 26, saveload 15, audio 31, listen 20, stereo 33. stereo ilk koşuda 1 FAIL verdi (STEREO L ≈ CH5 −6 dB; −10 ölçtü): kontrol STEREO L'yi bir 2.5 sn'lik pencerede, CH5'i ~10 sn sonraki başka bir pencerede ölçüyordu, şarkının bölümü değişince snare'in seviyesi oynuyor. Betik düzeltildi: ikisi aynı pencerede ölçülüyor (`withRio5`, aynı kusurlu MONO kontrolü de); iki koşuda 33/33. Model kazancı birim testinde zaten doğrulanıyor. **Ders:** iki seviyeyi karşılaştıran sesli kontrolleri aynı pencerede ölç (outputs.mjs'teki port GAIN kontrolü de aynı türden, madde 104).

109. **Bas-dinle butonu kaldırıldı** (karar 46; 5f59821'in tersi, sonraki değişiklikler korunarak): `ListenButton.tsx` ve `scripts/e2e/listen.mjs` silindi; `ChannelStrip.tsx`'teki `.listen-slot` satırı ve `console.css`'teki stiller, `stage.ts listenable/listenButtonOut` (+ yalnızca onların kullandığı importlar), `stageStore.held/holdListen/releaseListen`, `audioBridge`'deki `held` dalı, `stage.test.ts`'teki 5 test kaldırıldı. Şeritler 5.3 öncesi haline döndü: bütün fader rayları aynı yükseklikte (ölçüldü, ekran görüntüsüyle bakıldı). Kodda iz kalmadı (`grep`).
110. **TONMEISTER IEM** (karar 46): `stage.ts` SPEAKERS'a `TM` (girişler TML/TMR, stereo), `createStage` dinle anahtarı kapalı; `StageView` FOH alanında CL5'in sağında (FOH kutusu 880 px'e genişledi, CL5 aynı boyda kaldı); site kutusu info metni. Eski SAVE dosyaları `mergeDefaults` ile TM kapalı/kablosuz açılır. Model testi (+1): açılışta kapalı ve kablosuz, OMNI OUT 7/8'de stereo, dinle anahtarı kapalıyken sessiz.
111. **Test:** `stage.mjs` (+8 kontrol): 13 hoparlör/16 giriş, kart FOH alanının içinde, açılışta kapalı, arayüzden OMNI OUT 3/4'e takma, kapalıyken sessiz, açınca iki taraf, STEREO R kapalı → yalnızca sol (stereo), fişe basınca çıkar. Regresyon (hepsi geçti, ilk koşuda): stage 64, cables 15, panel 52, saveload 15, monitor 17, edge 25.

**13. oturum** (`claude/eloquent-gates-d6pog8`): 8. adım
124. **(a) Bir worklet'in yüklenememesi bütün sesi kesmesin** (§7 eski madde 0). `initAudio` üç worklet'i sırayla yüklüyordu; osilatörünki (`oscWorklet`) reddedilirse `catch` bütün kaynağı "AUDIO FAILED TO LOAD" yapıyordu. Artık `startOscillator` kendi hatasını yakalar: konsol çalar, osilatör susar (`pushOsc` zaten `osc` boşken bir şey yapmıyordu). `rioWorklet` ve `mixWorklet` olmadan ses mümkün değil; onların hatası eskisi gibi oynatıcıda görünür. Kod kontrolü: worklet'ler tek dosyalık IIFE olarak paketleniyor (import yok), içlerinde `setTimeout`/`performance`/`TextDecoder` gibi worklet kapsamında olmayan bir şey yok; ilk tıklamada `resumeAudio` `pointerdown`'da çalışıyor (fare ile pointerdown tarayıcılarda kullanıcı etkinleştirmesi sayılır). Firefox ve Safari bu ortamda yok (yalnızca Chromium); m4a'nın (AAC) çözülmesi işletim sistemine bağlı (Firefox Linux'ta sistemde ffmpeg ister), Mert deneyecek. Test: yeni `resilience.mjs` 14 kontrol (`AudioWorklet.prototype.addModule` test içinde osilatör/mixer için reddedilir; Playwright'ın `route`'u worklet isteklerini yakalamıyor), eski `engine.ts` ile 7 FAIL. `lib.mjs start({ allowErrors })`: betiğin bilerek ürettiği konsol hataları.

125. **PAGE CHANGE PREVIOUS/NEXT PAGE** (karar 58): `screen/pageTabs.ts`. Pencere açıksa pencerenin, değilse ekranın sekme çubuğu (`data-pages="window"`/`"screen"`; 19 çubuk işaretlendi: bütün `win-tabs`, OUTPUT PORT `op-tabs`, GROUP ASSIGN `ga-tabs`, OSCILLATOR `oscw-tabs`; METER/RACK `mt-head`, I/O DEVICE, RECORDER, SCENE LIST). Yanık sekmenin bir yanındaki sekmeye basılır; devre dışı sekmeler atlanır; uçlarda durur, başa dönmez (TODO(verify): kılavuz söylemiyor). OUTPUT PORT'ta "SLOT ▸"/"◂ DANTE" düğmeleri sekme sayılmaz. Sekmesiz pencere açıkken bir şey olmaz. SELECTED CHANNEL VIEW'daki SEND/DCA-MUTE sekmeleri ekranın sayfası değil, alan içi seçim sayıldı (TODO(verify)). Test: `pageTabs.test.ts` 4, `pages.mjs` 14.

126. **(b) Performans.** Ölçüm (production build, `vite preview`, Chromium, bu makinede 4 çekirdek): konsol 0.4-0.8 sn'de görünüyor; ses 25 sn'de hazırdı. Neden: 26 parça sırayla çözülüyordu (`decodeAudioData` parça başına ~0.9 sn; 3'ü aynı anda ~1.2 sn). `initAudio` artık 4 parçayı aynı anda çözüyor (`DECODE_AT_ONCE`; aynı anda en çok 4 tam boy float tampon, ~160 MB; parça sonra 16 bit bloklar olarak tutulur): **10.4 sn**. Paket: kütüphaneler `vendor` dosyasında (229 kB, gzip 72), sitenin kodu 630 kB (gzip 166); kod bölme (ekranları gecikmeli yükleme) yapılmadı, çünkü her pencere gerçekteki gibi beklemeden açılmalı ve 40 betik anında açılmayı varsayıyor; uyarı sınırı 800 kB (`vite.config.ts`). **Asıl yük ses:** 26 m4a = 66 MB (mono AAC 123 kbps, 3:44); ziyaretçi sesi ancak hepsi inince duyar. Mert'in kararıyla 80 kbps'e indirildi: 40 MB (karar 59). Regresyon: audio 31, stereo 33, resilience 14, osc 26, buses 19; production build'de ses ve METER ekranı (scratchpad betiği `prodcheck.mjs`).

**14. oturum** (`claude/affectionate-feynman-hpsw1u`): bozma turu (Mert: "yeni özellik değil, CL5'i bozmaya çalışarak hata bulmak")
127. **Yöntem ve kapsam.** Önce temel tur (`npm test` 548, 42 betik; bkz. madde 132), sonra bozma betikleri (`scripts/e2e/README.md` tablosu): (A) hızlı tıklama, basılı tutma, tuştan tuşa kaydırma, function access ×30, 13 SETUP penceresi açıkken ekran değiştirme, pencere aç/kapa ×30, fader/knob uçların ötesine; (B) bütün giriş/çıkış patch'ini boşaltıp sahneyle geri getirme + UNDO, DANTE 5 → 72 kanal (STEAL onayı RM s.196 gereği çıkar), dönüşsüz insert (sessiz); (C) MIX 1/2 STEREO/MONO ve FIXED/VARI ×10, sahne recall'u send'leri geri getirir; (D) 72 kanal tek CH LINK grubunda (fader dB farkıyla izler; −∞'daki kanal −∞'da kalır), DCA + MUTE GROUP üst üste (her birleşim sessiz, `groups.test.ts` RM s.65-69 ile zaten kapsıyor), Recall Safe CH + DCA; (E) STORE/RECALL/UNDO zinciri, 40 recall arka arkaya, FADE sırasında fader (RM s.96 NOTE: durdurmak için [SEL] basılı tutulur, fareyle iki el yok, karar 57; motor kazanır) ve UNDO, SAVE → LOAD → Scene 000 → UNDO; (F) ses yüklenirken source player, butonlara 60 hızlı basış, 30 konum atlama, 26 GAIN +66 dB (NaN yok, AD 0 dBFS'te kırpar), kablo tak/çıkar ×25, PHONES/STAGE ×40, Rio OUTPUT PATCH 50 kez karıştırma; (G) 10 dk açık + 15 sn'de bir kullanım: JS belleği GC sonrası 22.5 → 23.7 MB, DOM düğümü 4769 → 4774, dinleyici 256 → 253, 519 sn'de 0 takılma; (H) `fuzz.mjs` 2 × 600 rastgele hamle, hata yok. **Eski kayıt dosyaları:** her `main` birleşmesinden (PR #5 6934976 … PR #12 adfe185) `git archive <commit> src …` ile kaynak çıkarıldı, `node_modules` bağlandı, her birinde küçük bir Vitest dosyası `createInitialConsole` + `applyLineCheck` + CH5 fader 500 + `storeScenes([1,2])` + `serializeConsole` ile dosya yazdı; şimdiki sürümün şekil karşılaştırması: eski sahnelerde `custom/master/banks` (7.3) ve en eskide `exHa`, `devices[].slot` eksik, kod bunları zaten koşullu okuyor. Hepsi yükleniyor, sahne 1 recall ediliyor (`breakfile.mjs`, `OLD_FILES`).
128. **Hata 1: bozuk kayıt dosyası sayfayı çökertiyordu.** Başlığı doğru (`app`, `version`) ama içi bozuk bir dosya (ör. `channels: null`, `dcas: []`, `patch: "none"`, sayı yerine yazı) yükleniyor, sonraki çizimde sayfa beyaza dönüyor, o ana kadarki bütün çalışma kayboluyordu (Playwright: 7 bozuk dosyadan 5'i çökertti, 2'si NaN değerlerle yüklendi). `saveLoad.ts mergeDefaults` artık her parçanın türünü fabrika konsoluyla karşılaştırıyor: nesne/liste/değer türü uymazsa ya da sabit boylu bir listenin boyu farklıysa "Not a valid file.", hiçbir şey değişmez. İzin verilenler: değer yerine boş (`null`: boş patch), Dante cihaz listesi ve cihaz başına listeler (`.dante.`, DEVICE MOUNT RM s.231), efekt/Premium parametreleri (aynı ad bir tipte sayı, ötekinde yazı: COMP260S RATIO 2.5, COMP276S "4"; `.params.`, `.units[`), liste içinde boş öğe (REMOTE HA, anahtarlar). Test: `saveLoad.test.ts` +2 (12 bozuk dosya reddedilir; boş patch, takılmamış Rio, boş REMOTE HA, CH LINK, yazı RATIO yüklenir), `breakfile.mjs`.
129. **Hata 2: tuştan tuşa kaydırınca ikinci tuş basılıyordu.** Bir panel tuşuna basıp fareyi başka bir tuşa götürüp orada bırakınca ikinci tuş basılmış sayılıyordu (CH4 [ON] kapandı, CH8 [SEL] seçildi; gerçek fareyle `breakui.mjs`). Gerçek konsolda kayan parmak tuşa basmaz. `controls.tsx Key`: tuş, fare tuşu üstünde inmişse ya da basılı bir USER DEFINED tuşu onu bekliyorsa (`keyHold.active`, madde 123, karar 57) basılır. Regresyon: heldkeys 24, scenekeys 34, panel 52, usersetup 28, chjob 53, customfader 15, scene 35, edge 25, uigaps 17, pages 14, gpi 13, monmeter 34.
130. **Hata 3: FADE sırasında [UNDO] fade'i durdurmuyordu.** FADE'li bir sahne recall edilirken [UNDO]'ya basılınca karışım geri geliyor, ama fade zamanlayıcısı fader'ları kaydırmaya devam edip geri alınmış sahnenin değerinde bırakıyordu (CH1 1000 olmalıyken 0). `store.ts recallUndo` önce fade'i olduğu yerde durdurur (`cancelFade`), sonra UNDO'nun değerleri kalır (RM s.89, s.96-97). Test: yeni `src/ui/store.test.ts` (düzeltmesiz FAIL, düzeltmeyle geçer; ikinci test: aynı sahneyi fade sırasında yeniden recall → hedefe atlar, RM s.96 NOTE), `breakui.mjs`.
131. **Hata 4: aynı kayıt dosyası ikinci kez yüklenemiyordu.** Dosya kutusu seçilen dosyayı tutuyordu; tarayıcı seçim değişmedikçe haber vermediği için aynı dosyayı yeniden seçmek (geri dönmek için) hiçbir şey yapmıyordu, mesaj bile yok (Playwright'ta yeniden üretildi). `SaveLoadWindow.tsx`: her seçimden sonra kutu boşaltılıyor. Test: `breakfile.mjs` (+2).
132. **Bulunamayanlar ve şüpheliler.** Temel turda 42 betik geçti; `resilience.mjs` bir kez `page.reload` 30 sn zaman aşımıyla yarıda kaldı (aynı anda başka bir tarayıcı betiği koşuyordu, makine yüklüydü), tek başına 14/14 geçti. Şüpheli (yeniden üretilemedi, düzeltilmedi): (a) SAVE'de indirme bağlantısı `a.click()`'ten hemen sonra `URL.revokeObjectURL` ile kapatılıyor; Chromium'da sorun yok, bazı eski Safari/Firefox sürümlerinde indirmeyi kesebildiği biliniyor; bu ortamda yalnızca Chromium var, Mert Safari/Firefox'ta SAVE'i denerse görülür. (b) 10 dk'da JS belleği 1.2 MB arttı (eşiğin içinde, düzleşiyor gibi); daha uzun bir koşuda (`E2E_MINUTES=60`) izlenebilir. Hata sayılmayanlar (kılavuz): FADE sırasında oynatılan fader sahnenin değerine gider (RM s.96: durdurmak [SEL] basılı tutarak); STEAL PATCH CONFIRMATION input patch'te de çıkar (RM s.196: "an input or output patch item that is already patched"); CH LINK'te −∞'daki kanal −∞'da kalır (dB farkıyla izleme).

133. **EQ denetimi** (Mert sordu: "eq tamamen doğru mu… menüyü hem kılavuz hem de webde tarayıp"). Karşılaştırılan: RM s.8-10 (SCV), s.58-60 (HPF/EQ 1ch, 8ch, grid), s.255-256 (EQ Library List), s.299 (aralıklar); OM s.20 ekran görüntüsü; kılavuzdaki ekran görüntüleri `pdfimages` ile çıkarıldı, sitenin pencereleriyle yan yana konuldu; web: Yamaha Rio3224-D2 kılavuzu (HPF 20-600 Hz), ilk nesil Rio3224-D'nin HPF frekansı bulunamadı. **Doğru olanlar:** aralıklar (s.299), açılış değerleri (OM s.20, RM s.58), **40 giriş EQ preset'inin 480 değerinin hepsi** (s.255-256, tek tek), 1ch pencere düzeni, Q'nun shelving/LPF/HPF'de gizlenmesi, HPF tuşunun yalnızca çıkışlarda olması, SCV EQ alanı, CH 1-48 grid'i. **Düzeltilen 7 fark:** (1) **Adımlar:** frekans ve HPF kendi geometrik ızgarasındaydı (1.00k → 1.08k → 1.14k); preset'lerdeki 70 frekansın hepsi 1/12 oktav tercihli sayılarda (ISO R40: 1.00, 1.06, 1.12 …). `eq.ts EQ_FREQ_STEPS` (20 Hz-20 kHz, 121 adım), `HPF_FREQ_STEPS` (20-600), `EQ_Q_STEPS` (0.10-10.0, 41 adım; preset'lerdeki 33 Q değeri içinde, kalan 8'i TODO(verify)), `tableStep` (dosyadan gelen ara değer en yakın adımdan yürür). Yalnızca kanal EQ'su ve HPF; PEQ, de-esser, osilatör ve key-in filtresi eski `logStep`'te kaldı. (2) **LPF/HPF'nin GAIN ile açılıp kapanması** (RM s.9 NOTE; s.255 preset 02'de LPF "ON"): `EqBand.filterOff` (yoksa açık; eski dosyalar açık açılır), `turnBandGain` (saat yönü ON, ters OFF, TODO(verify) yön), `bandGainText` (SCV ve 1ch'te ON/OFF), grafikte kapalı filtre düz. Düğmeyle seçilen LPF/HPF açık başlar (TODO(verify)). (3) **Q'ya basılı tutup sonuna kadar çevirme** (RM s.9 NOTE; sitede basılı = Shift): HIGH saat yönünün tersi → LPF, saat yönü → H.SHELF; LOW saat yönü → L.SHELF, çıkışta ters → HPF; geri (basılı) çevrilince o uçta PEAKING (dönüş TODO(verify)); tip seçiliyken Q gizli, basmadan çevirmek bir şey yapmaz (`turnBandQ`). (4) **1ch grafiği** (RM s.58): sarı bant noktaları (HIGH, H-MID, L-MID, LOW), 20-50-100-200-500-1k-2k-5k-10k-20k ızgara ve etiketler, dB ve Hz etiketleri çizim alanının dışında (`EqGraph full`). SCV ve küçük grafikler eskisi gibi (OM s.20: 100/1k/10k). (5) **Ad kutusu:** renk şeridi (62 px) üstüne 70 px iç boşluk vardı, yazı kutunun sağ ucundaydı ve ikon adın üstüne biniyordu; yazı renk kutusunun hemen yanına alındı, ikona yer ayrıldı. (6) **HA HPF göstergesi** sabit yazılmıştı; artık kanalın patch'li olduğu head amp'ın (Rio) HPF'sini gösteriyor (SCV'deki HA alanı gibi, RM s.8, s.59 N/O, s.156); head amp yoksa görünmüyor; 80.0 TODO(verify). (7) **8ch penceresi** 1ch boyundaydı, ON ile HPF arasında boşluk vardı; pencere kılavuzdaki oranda kısaldı (392/494), HPF ON'un altında (`Window className`). **Hata sayılmayan:** grafik "yaklaşık" (RM s.10), TYPE I/II aynı eğri (EQ ses işlemiyor, plan §4.2). Test: `eq.test.ts` +4 (adımlar ve preset değerlerinin tabloda olması, Q adımları, Q ile tip, LPF ON/OFF), yeni `eq.mjs` 20 kontrol (panel knob'larıyla 4.00k → 4.25k, 0.70 → 0.80, 80.0 → 85.0; H.SHELF → PEAKING → LPF; GAIN ON/OFF; SCV'de LPF/ON; bant noktaları ve etiketler; ikon adın yanında; HA HPF Rio'yu izliyor; 8ch yüksekliği). `breaklong.mjs`'teki `use` yardımcısının adı `operate` oldu (oxlint onu React hook'u sanıp hata veriyordu).

134. **audiovibe.dev/cl5 için `/cl5/` altında yayın** (Mert: "adı yamaha cl5 olsun", "ya b ya da c", 8 Ekim 2026; planın bütün sorularına "evet"). Mert Vercel depolama kotası dolunca (9.6/10 GB, her push'ta ~40 MB'lık kopya) eski CL5 projesini silip yeniden ekledi. Kod: `vite.config.ts` build ve `vite preview` için `base: '/cl5/'` (geliştirme sunucusu ve test betikleri `/`'da kaldı); `engine.ts` ses adresleri `import.meta.env.BASE_URL` ile; `vercel.json`: `/cl5/:path*` → `/:path*` (aynı dosyalar hem `/` hem `/cl5/` altında) ve `claude/**` dallarında önizleme kurulmaz (depolama; Mert "evet"). Doğrulama: derlenmiş site `vite preview` ile `/cl5/` altında sesli açıldı (scratchpad `basecheck.mjs`: yükleme, oynatıcı, hoparlör), panel 52, audio 31, `npm test` 556. Sıradaki: audiovibe.dev reposunda `/cl5` rewrite'ı ve menüye "Yamaha CL5" (masaüstü ve mobil, aynı sekme); Mert'ten CL5 projesinin yeni Vercel adresi bekleniyor.

135. **PAN LINK** (Mert, 8 Ekim 2026: "mx 1 mx 2 linkledikten sonra bağlı çalışmıyor… pan linkmiş o bus setup'daki"). Ses yolu doğruydu (`signalPath.ts` PAN LINK'te kanalın TO STEREO pan'ını kullanıyor; model testiyle ölçüldü: CH5 hard L → yalnız MIX 1). Hata knob'lardaydı: send PAN knob'ları (panel, SCV, OVERVIEW, MIX SEND penceresi) send'in kendi pan'ını gösterip çeviriyordu; kanal PAN'ı çevrilince kıpırdamıyor, çevrilince ses değişmiyordu. RM s.223: "the pan setting of signals sent from input channels to the corresponding two buses will link with the STEREO bus pan setting". Artık PAN LINK'li STEREO çiftte send PAN knob'u kanalın PAN'ını gösterir ve çevirir (`buses.ts isPanLinked`, `sendPan`; bütün çevirmeler `params.ts turnChannels`'tan geçer). Test: `buses.test.ts` +3, yeni `panlink.mjs` 8 (eski kodla FAIL). Regresyon: screens 57, panel 52, heldkeys 24, uigaps 17, buses 19, edge 25, usersetup 28.

136. **İşlemci ve cihaz resimleri** (15. oturum, Mert: "rack'de vs efektlerin görselleri … dante rioda da", "orjinaline yakın olmasına dikkat et, ui bozulmasın"). Kılavuzda üç yerde küçük resim var: efekt rack'i (RM s.125, s.140; 12. oturumda `EffectIcon.tsx` ile yapılmıştı), **Premium Rack** (RM s.145: MOUNTER düğmelerinde ve takılı rack'te) ve **Dante cihaz listeleri** (RM s.154 I/O DEVICE, s.232-235 DEVICE MOUNT ve REMOTE HA ASSIGN), ayrıca AMP/WIRELESS sayfasında ön panel (RM s.159-160). Kendi SVG çizimlerimiz (karar 26), kılavuzdaki resimlere bakılarak: renk, knob dizilişi, VU metreler; Yamaha dışında marka logosu yok. Yeni `PremiumIcon.tsx` (7 işlemci, 64×38) ve `DeviceIcon.tsx` (`DeviceThumb` 50×34: üstte model adı bandı, altında cihaz yüzü; `DeviceEntry`: resim + altında VIRTUAL + sağda etiket ve model satırı, üç listede ortak; `DeviceFront`: XMV ve ULXD ön paneli). Kılavuzda yalnızca Rio3224-D, DVS, XMV4280-D ve ULXD4Q'nun resmi var; Rio1608-D, Ri8-D, Ro8-D, RMio64-D, CL/QL ve MANUAL aynı tarzda tahmin (TODO(verify)). Düzen: `.dev-entry` düğmenin içine mutlak yerleşir (ilk denemede SVG satırları büyütüyordu, düzeltildi); AMP/WIRELESS sayfası artık ekranın kalanını doldurur, resim ortada ve kılavuzdaki oranda (372×74, 450×45). Betiklerdeki Chromium yolu `/opt/pw-browsers/chromium` oldu (eski `chromium-1194` bu ortamda yoktu). Test: yeni `pictures.mjs` 17; regresyon rack 42, rack2 41, io 13, ds 13, patch 38, uigaps 17, screens 57, proc 58; `npm test` 559, build, lint temiz.

137. **Function Access Area ikonları** (15. oturum, Mert: "o küçük ikonları da yap, UI'yi bozma, taşmasın, orijinal gibi olsun"). RM s.145 ekran görüntüsünde SENDS ON FADER (solda kutu içinde fader'lar), I/O DEVICE (rack cihazı), RACK (üst üste iki rack) ve MONITOR (kulaklık) düğmelerinde ikon var; HELP'teki "?" zaten vardı. Yeni `faIcons.tsx` (kendi SVG'lerimiz, yazının rengini alır; delikler oyuk, basılıyken de görünür). Düğmelerin konumu ve boyu değişiklikten önceyle birebir aynı (ölçüldü). Test: `pictures.mjs` +2 (19), panel 52, screens 57, chjob 53, rack 42, io 13; `npm test` 559, build, lint temiz. Mert'in isteğiyle test beklemeden PR ile `main`'e birleştirildi.

138. **Efekt rack'lerinde reverb** (15. oturum, karar 64). Önce araştırma: RM s.137 fabrika send/return (MIX 17-24 → FX 1-8 → ST IN 1-8 L/R), s.138 (2 IN efektte tek giriş mono giriş/stereo çıkış; kendi efektine dönen dönüş salınabilir), s.141 (MIX BAL: send/return'de %100), Data List s.8 (REV-X/REVERB parametreleri ve aralıkları). **Model:** yeni `reverb.ts` (`rackReverb`: tip → ton, REV TIME/INI. DLY ms → sn; BLANK, başka modül, reverb olmayan tip ya da BYPASS → null; `rackMixBal`). `consoleSources.ts`'e `FX_WET_SOURCES` (FX1-8 WET L/R) eklendi: her sinyal satırı artık 32 giriş + 3 konsol kaynağı + 16 reverb sütunu (`rowWidth` 51, `fxWetColumn`). `rackPath.ts`: rack çıkış satırı = kuru × (1 − MIX BAL) + reverb sütunu × MIX BAL (`rackOutputRow`, dönüşler ve rack metreleri bunu kullanır); `reverbFeeds` her rack'in reverb girişini (rackThrough portlarının birleşimi; iki girişi bağlı 2 IN efektte ×0.5) ve ayarlarını verir. **DSP:** yeni `audio/reverbDsp.ts` (Freeverb ayarları: 8 comb + 4 gerçek Schroeder all-pass her tarafta, sağ taraf 23 örnek kaydırılmış; comb geri beslemesi REV TIME'dan, en fazla 0.9995; tona göre seviye düzeltmesi, gürültü girişte çıkış −3…+2 dB; INI. DLY kayan, ara değerli okuma; LIMIT 4 kırpma, NaN'da sıfırdan başlar; giriş ve kuyruk sessizse hesap yapmaz). **Mixer:** `mixWorklet.ts` reverb'leri kendi içinde çalıştırır: her rack'in giriş satırı kayan kazançlarla toplanır, reverb sesi bir sonraki 128 örneklik blokta kaynak sütunu olur (3 ms; kendi efektine dönen döngü kilitlenmez, sınırlı kalır). Ton değişince eski reverb çalarken yenisi 32 blokta (~90 ms) üst üste geçişle gelir (ilk denemede söndür-yeniden başlat 18 ms boşluk bırakıyordu, `reverb.mjs` yakaladı). Bozuk kazanç (NaN/∞) 0 olur. `engine.ts` worklet'e `reverbs: 8` verir, `byTrack` reverb sütunlarını ekler; `audioBridge.ts` `reverbFeeds`'i gönderir. Performans (Node, bu makine): 8 reverb DSP'si gerçek zamanın ~%3.5'i; mixer'ın tamamı 8 meşgul reverb'le %19 (reverb'süz %9; fark çoğunlukla reverb sütunlarını okuyan satırlar). Fabrika durumunda hiçbir reverb'e sinyal gitmediği için ek yük yok denecek kadar az. Test: yeni `reverbDsp.test.ts` 11, yeni `mixWorklet.test.ts` 7 (worklet Node'da sahte AudioWorkletProcessor ile), `rackPath.test.ts` reverb bölümü +9 ve eski yönlendirme testleri BYPASS'lı rack'le; yeni `reverb.mjs` 27 (duyulur, stereo, metreler, kuyruk ve sessizliğe inme, REV TIME, BYPASS, MIX BAL 0/50, tip değişimi sırasında kayıt temiz, MONO DELAY işlemsiz, kendi efektine geri besleme, sahnede PA, 26 kanal + reverb kaydı temiz, EFFECT EDIT BYPASS); `fxreturn.mjs` artık FX 1'i BYPASS'a alarak yalnızca yönlendirmeyi dener. ABOUT metni güncellendi.

139. **Reverb: kullanım ve yönlendirme denetimi** (15. oturum, 6 Aralık). Mert reverb'ü açamadı; adımlar gerçek arayüzde Playwright ile denendi (Centralogic OUTPUT → ST IN bankı → 1. fader 0 dB; MIX 17-24 bankı → MX17 0 dB; SENDS ON FADER → MIX17-32 → MX17 → CH16 fader 0 dB → ✕) ve çalıştı. Takılma nedeni büyük olasılıkla: **CH16 BassCab şarkının başında çalmıyor** (konum 6 sn'de Rio 16 −∞; 1:30'da −25 dBFS). Kullanıcıya anlatırken ses olan bir yere sarmasını ve vokal/trampetle denemesini söyle. Fabrikada ST IN ve MIX fader'ları −∞ (line check yalnızca CH1-26 ve STEREO'yu 0 dB yapar). Mert sordu: yönlendirme değiştirilebilir mi → evet: model testiyle denendi (FXIN1L = MIX 1, FX 1 → ST IN 4: CH16'nın reverb'ü STEREO'da). Gözlem (düzeltilmedi): basta FX 1 OUT tepe seviyesi girişten ~10 dB yüksek (−17 / −27 dBFS); gürültü testinde RMS −3…+2 dB, tepe ölçer ve düşük frekans farkı. `reverb.mjs` ±10 dB toleransla geçiyor. Mert bir şikâyette bulunmadı; gerekirse `reverbDsp.ts TONES makeUp`.

140. **EQ ve HPF sesi işler** (16. oturum, karar 65). Kılavuz: OM s.63 blok diyagramı (giriş: POST DG → PRE HPF → HPF → PRE EQ → EQ OUT → DYNA1/2 → PRE FADER → POST ON; çıkış: PRE EQ → EQ OUT → DYNA → PRE FADER), RM s.57-60 (ATT EQ'dan hemen önce; HPF giriş kanallarında EQ'dan bağımsız, −12/−6 dB/oct; çıkışta LOW bandı HPF, HIGH bandı LPF; TYPE I/II; IN/OUT metreleri EQ'dan önce/sonra), RM s.299 aralıklar. **DSP:** yeni `audio/eqDsp.ts` (yukarıda §5). **Model:** her giriş kanalı ve bus bir düğüm (`nodeGraph.ts`); send'ler, TO ST, bus → bus, direct/insert out, cue, monitor ve portlar doğru noktadan okur: VARI [PRE EQ] pre send ve PRE EQ direct/insert out → PRE EQ (HPF sonrası); PRE HPF direct out → patch'li sinyal; diğerleri → POST EQ; çıkış kanalının insert out'u PRE EQ'da bus toplamı, sonra EQ sonrası. **Worklet:** yeniden yazıldı (§5), düğümler modelin sırasıyla aynı kuantumda (gecikmesiz) çalışır, döngüde bir kuantum gecikme. **Engine:** `setMix(graph, stages, taps, reverbs)`, satırlar seyrek gönderilir, EQ tasarımı yalnızca değişince (JSON karşılaştırması), `nodeMeters` deposu. **Metreler:** `meter.ts inputChannelLevel(…, nodes)` PRE FADER/POST ON'u düğümün POST EQ ölçümünden alır (ölçüm yoksa eski yol), `inputNodeLevel` EQ/dinamik penceresinin IN/OUT'u; çıkış kanalında IN = PRE EQ, OUT = PRE FADER. **Ekran:** `EqGraph` artık `eq` (ch.eq) ve `hpf` (eğimle) alır, eğri `eqResponseDb`. **Performans:** worklet yoğun sahnede (26 kanal EQ+HPF, 35 bus, 170 tap, 8 reverb; Node) gerçek zamanın %22'si, EQ'suz %15; fabrika durumunda çok daha az. Model: `consoleFeeds` dönüşler değişmeyince turları bırakır, −∞ VARI send'ler erken çıkar: bir konsol düzenlemesi tarayıcıda medyan 5 ms (EQ işinden önce 10,6 ms). **Test:** Vitest 619 (yukarıda §1); `eqaudio.mjs` 26 (panel GAIN knob'u +12 dB → sinüs 12 dB yüksek, düğüm ve PRE FADER metresi, EQ penceresi IN/OUT, EQ ON düğmesi, ATT, TYPE I/II, HPF −3 dB/−31/−16 dB ve EQ OFF'ta da, STEREO EQ ve PRE EQ/PRE FADER bus metreleri, MIX EQ'su STEREO'ya giderken, VARI [PRE EQ] send EQ'yu duymaz, 26 kanalın EQ'su oynarken 5 sn kayıt temiz). `reverb.mjs` düzeltildi: STAGE→PHONES geçişinden sonra 500 ms bekler (sessiz sahneden hemen kayıt başlayınca baştaki gecikme kesinti sanılıyordu; 3 denemenin 1'inde). `dropout.mjs` benzeri bir deneme (15 sn kayıt + 100 fader hareketi) eski ve yeni kodda kesinti göstermedi. Regresyon sonucu: aşağıda madde 141.
141. **16. oturum regresyonu.** `scripts/e2e/` altındaki 51 betiğin 50'si yeni kodda tam geçti (audio 31, breakfile 32, breakui 40, buses 19, chjob 53, eq 20, eqaudio 26, panel 52, proc 58, rack 42, rack2 41, reverb 27, stage 64, screens 57 …). `breakaudio.mjs`'de iki kontrol düştü, ikisi de EQ'dan önceki kodda (ayrı bir worktree, aynı şarkı konumu) da aynı: (a) "Rio input meters show OVER" eski ve yeni kodda düşüyor: şarkının o anında yalnızca bir Rio girişinde ses var, kontrol en az 5 OVER bekliyor (önceden var olan, konuma bağlı test sorunu, dokunulmadı). (b) "+66 dB: no NaN, sound" eşiği `> −20` tam beklenen değerdi: eski kod −19,9999999 dB, yeni kod −20,0000005 dB (float32 yuvarlaması, 6e-7 dB). Eşik `> −20.01` yapıldı; davranış aynı.

## 7. Sıradaki işler (sırayla, nedenleriyle)

**Yeni oturumun ilk işi (16. oturum sonu): EQ'yu Mert'e denet ve PR.**
1. Mert'e EQ'yu önizlemede/yayında denemesini sor (test listesi "16. oturum: EQ ve HPF"). Onaylarsa PR açıp `main`'e birleştir (Mert istemeden PR açma).
2. `TODO(verify)` EQ tahminlerini Mert'e bildir (§10 "EQ DSP"); gerçek konsolu olan biri dinleyip karşılaştırabilir.
3. İstenirse sıradaki işlemci: EQ penceresindeki **RTA** (RM s.59: EQ sonrası sinyalin spektrumu; artık düğümün POST EQ kolonu var, worklet'te bir analiz tap'i yeterli) ya da dinamikler. İkisi de Mert'in kararı (karar 49).

**Önceki (15. oturum sonu, 6 Aralık): EQ'nun sesi işlemesi** — 16. oturumda yapıldı (madde 140).

1. `main`'den yeni dal aç (PR #21 birleşti; `git log origin/main` ile doğrula). Önce Mert'e kısaca neyi kapsayacağını doğrulat: yalnızca kanal EQ'su mu (4 bant + ATT + TYPE I/II), HPF de mi, çıkış kanallarının EQ'su da mı. Karar 49 ve 64 gereği bu Mert'in kararı; reverb'de olduğu gibi "basit, performanslı, sesi hiç bozmasın, testleri yapılsın" beklentisini varsay. EQ'nun kılavuz değerleri 14. oturumda denetlendi (§6 madde 133, `eq.ts`; RM s.58-60).
2. **Mimari notu (reverb'den öğrenilen):** Mixer doğrusal bir kazanç matrisi: her satır = sütunlardan (32 Rio girişi, OSC L/R, TB IN, 16 reverb sütunu; `consoleSources.ts rowWidth` 51) kazanç. Reverb yeni bir *kaynak sütunu* olarak sığdı (`mixWorklet.ts` içinde hesaplanıp bir sonraki blokta okunuyor). EQ kanal başına bir filtre olduğu için aynı hileyle yapılabilir: EQ'su düz olmayan (ya da açık) her kanal için worklet kanalın EQ öncesi sinyalini (kanalın giriş satırı, `lrMono.channelInputRow` + digital gain) toplar, biquad'lardan geçirir ve **"kanal sütunu"** olarak verir; model o kanalın bus'lara, send'lere, direct out'a giden katkısını kaynak sütunları yerine bu sütundan yazar (PRE EQ send'ler ve PRE EQ metre noktası eski sütunlardan kalır). Reverb'den farkı: kanal sütunları bus'lardan **önce**, aynı blokta hesaplanmalı (gecikme yok); rack dönüşünden beslenen kanal EQ'su reverb sütununu okur, sorun değil. 72 kanal × (HPF + 4 bant) en kötü durumda pahalı: EQ'su düz ya da sinyali olmayan kanalı hesaplama (reverb'deki `live`/sessiz atlama gibi), katsayıları yalnızca parametre değişince hesapla, değişimde katsayıları kaydırarak (tıkırtısız) geç. Çıkış kanallarının EQ'su (MIX/MATRIX/ST) bus'tan sonra: `outputStage` doğrusal kazançtan filtreye dönüşür, ayrı ele al.
3. **Test düzeni (reverb'de işe yaradı):** saf DSP testi (`*Dsp.test.ts`: frekans yanıtı kılavuz/ekran eğrisiyle, kararlılık, NaN, sessizlikte sıfır, hız); worklet'i Node'da sahte `AudioWorkletProcessor` ile süren test (`mixWorklet.test.ts` kalıbı, performans dahil); model testleri; tarayıcıda sesi kaydedip NaN/kırpma/kesinti arayan betik (`reverb.mjs`'teki `record()` ve `clean()`); sonra 48 betiklik tam regresyon. `fxreturn.mjs` gibi yönlendirme testleri EQ düz/kapalıyken eski seviyeleri ölçmeye devam etmeli.
4. Ekrandaki EQ eğrisi `widgets.tsx` (satır ~94-112, "approximate", yalnızca gösterim); DSP'nin yanıtı buna yakın olmalı. Belgeler: CLAUDE.md ilke 1 ve plan §4.2'de "EQ işlemez" yazıyor, iş bitince değiştir; ABOUT (`About.tsx` "Left out on purpose"); test listesi.
5. Mert'e reverb'ü nasıl açacağını anlatırken kullanılan adımlar §6 madde 139'da.

**Önceki (15. oturum, resimler):**
1. Mert'e resimleri yayında (ya da birleştirilince) denemesini sor: test listesi "15. oturum: işlemci ve cihaz resimleri". Dal PR #18 ile `main`'e birleşti (yayında); yeni oturum `main`'den yeni dal açar.
2. ~~Function Access Area ikonları~~ yapıldı (§6 madde 137). Mert resimleri yayında denedi: "çalışıyor".

**Eski (14. oturum, en son) ilk işler:**
1. Bu dal (`claude/affectionate-feynman-hpsw1u`) Mert'in isteğiyle PR açılıp `main`'e birleştirildi (karar 63; `git log origin/main` ile doğrula); `main`'den yeni dal aç. Mert'e yayındaki sitede test listesinin "14. oturum: bozma turunda düzeltilenler" ve "14. oturum: EQ denetimi" bölümlerini denemesini sor.
2. 8. adımda kalan iş değişmedi: Mert'in Firefox/Safari denemesi (test listesi "Adım 8 (a)"; SAVE indirmesi de, madde 132 şüpheli a) ve 8. adımın onayı. Cevap bekleyen: 7. adımın onayı.
3. İstenirse bozma turunun devamı: `fuzz.mjs`'i başka tohumlarla (`SEED=3..`), `breaklong.mjs`'i 60 dk ile koş.

**Yeni oturumun ilk işi (13. oturum, en son):**
1. Bu dal (`claude/eloquent-gates-d6pog8`) `main`'e birleşti mi bak. Mert'e Vercel önizlemesinde test listesinin "Adım 8 (a)" bölümünü (Firefox/Safari'de ses) denemesini sor; "AUDIO FAILED TO LOAD" görürse tarayıcı/sürüm/işletim sistemi iste. Cevap bekleyen hâlâ: 7. adımın onayı.
2. ~~(b) performans~~ yapıldı (§6 madde 126).
3. ~~(c)-(f)~~ karar 59-62 ile kapandı. 8. adımda kalan tek iş: Mert'in Firefox/Safari denemesi (test listesi "Adım 8 (a)") ve yayındaki sitenin son kontrolü; sonra 8. adımın onayı.

**Eski (12. oturum, en son) ilk işler:**
1. 12. oturumun PR'ı `main`'e birleşti (`git log origin/main` ile doğrula); `main`'den yeni dal aç. Mert'e 7. adımın eklerini Vercel'de denemesini sor (test listesi "Adım 7.2", "Adım 7.3", "12. oturum: küçük arayüz eksikleri, ABOUT ve logo", "12. oturum: basılı tutulan USER DEFINED tuşları"); bildirdiği hatayı önce Playwright ile üret. Mert 7. adımı açıkça "onaylıyorum" demedi; delay/surround/birleştirme sorularına cevap verdi ve 8. adıma geçmek istiyor gibi: sor.
2. Mert'in cevabını bekleyen iki soru (§9 madde 2b, 2c): iki parmaklı işlemler ([SEL]+[SEL], [SEL]+RECALL, INC+DEC) için "tut-kaydır-bırak" genişletilsin mi; PAGE CHANGE PREVIOUS/NEXT PAGE ne yapar.
3. **8. adım: cila ve yayın** (plan §9). Başlarken Mert'e kısa plan göster, her oturumda tek küçük iş (Mert'in token'ı sınırlı, §1). Önerilen sıra: (a) tarayıcı testleri: Firefox ve Safari'de ses (hiç denenmedi; AAC/m4a Firefox'ta çalışır mı, AudioWorklet'ler yüklenemezse bütün ses durur, `initAudio`); bir worklet'in yüklenememesi bütün sesi kesmesin. (b) performans: 500 kB paket uyarısı, kod bölme (`build.rolldownOptions`), ilk açılış süresi. (c) ölçek (karar 5: sabit 2546×1300 tuval; logoyu ekranın üstüne taşıyacak yer, karar 47). (d) yasal metin: ABOUT'ta marka notu var; sayfanın altına da gerekip gerekmediğini Mert'e sor. (e) ses lisansı (§9 madde 4): Cambridge MT parçaları herkese açık yayında; Mert'e sor, gerekirse izin ya da kendi kayıtları. (f) Vercel'de asıl yayın (repo özel kalır, karar 48).

**Eski (12. oturum sonu, 7 Eki, son) ilk işler:**
1. Dal `claude/charming-fermi-ss7xi7` `main`'e birleşti mi bak (`git log origin/main`). Mert'e **7. adımı onaylamasını** sor; Vercel'de denemesi için test listesi "Adım 7.2", "Adım 7.3", "12. oturum: küçük arayüz eksikleri, ABOUT ve logo". Bildirdiği hatayı önce Playwright ile üret.
2. **İki parmaklı işlemler (öneri, Mert'e sor):** "USER DEFINED tuşu tut + [SEL]/knob" artık fareyle yapılıyor (madde 123: tut, kaydır, bırak). Hâlâ yapılamayanlar: [SEL] basılıyken recall (geçici recall safe), INC+DEC, iki SEL ile CH LINK, SEL basılıyken link'i geçici kaldırma, SEL + bus tuşu ile MIX MINUS (bunlarda basılı tutulan tuş [SEL] ya da INC; kaydırma yöntemi onlara da genişletilebilir, Mert'e sor). Bir giriş yöntemi önerisi: Ctrl (Mac'te Cmd) ile tıklanan tuş basılı kalır, tekrar tıklayınca bırakılır; böylece ikinci tuşa basılabilir. Bu bir "kolaylık" değil, gerçek iki el hareketinin fareyle karşılığı; ama yeni bir kullanım kuralı olduğu için Mert onaylamadan yapma. Onaylarsa ABOUT'taki "Two at once" bölümünü güncelle.
3. **8. adım: cila ve yayın** (plan §9): performans (500 kB paket uyarısı, kod bölme), tarayıcı testleri (Firefox ve Safari'de ses hiç denenmedi; `oscWorklet`/mixer worklet yüklenemezse bütün ses durur, §7 eski madde 0), ölçek (karar 5: konsol sabit tuvalde; logoyu ekranın üstüne taşımak için yer), yasal metin (ABOUT'ta marka notu var; site altına da konulsun mu Mert'e sor), ses lisansı (§9 madde 4: Cambridge MT, herkese açık yayından önce), Vercel'de asıl yayın. Başlarken Mert'e kısa plan göster.
4. §11'deki eski notlar bu oturumda kısmen temizlendi; kalan maddeler gerçek eksikler.

**Eski (12. oturum ortası) ilk işler:**
1. 12. oturumun PR'ı `main`'e birleşti mi bak (`git log origin/main`; birleştiyse `main`'den yeni dal aç, birleşmediyse bu daldan devam et). Mert'e 7.1, talkback, TONMEISTER IEM ve 7.2'yi Vercel'de denemesini sor (test listesi "Adım 7.1", "Adım 7, talkback", §5c, "Adım 7.2"); bildirdiği hatayı önce Playwright ile üret.
2. **7.3 CUSTOM FADER BANK'ın sahnede saklanması** (karar 44; V2.0, RM s.210) ve FADER BANK SELECT recall'u. Önce RM s.210'u ve `userSetup.ts` custom fader bölümünü oku; sahneye ne girdiği (`snapshotScene`) ve FOCUS/RECALL SAFE etkisi kılavuzdan.
3. 7.3'ten sonra 7. adımın bitti kontrolü: plan §9 Adım 7 listesindeki her madde (scene store/recall, library, custom fader bank, user defined keys, oscillator, talkback, SAVE/LOAD, Scene 000) için çalışan Playwright betiği var mı bak; Mert'e onay için sor.

1. adımın bitti ölçütü (plan §9): Bölüm 6'daki ekran listesinin hepsi Reference Manual ile karşılaştırılmış ve eksiksiz. Her pencere RM s.4-5 Function Tree'ye göre tamamlanır. Sıra: CH JOB, işlemci pencereleri, LIBRARY, MONITOR ve METER bitti; kalanlar sonraki adımlara en çok lazım olana göre sıralı.

**Eski (11. oturum sonu, 7 Eki) ilk işler** (madde 0 kapandı: ses çalıyormuş; madde 2 yapıldı, 12. oturum):
0. **"Sesler çalmıyor" (Mert, 11. oturumun sonu, ayrıntı vermeden).** Önce Mert'e sor: hangi adres (Vercel'de `main` mi, dal önizlemesi mi), hangi tarayıcı, source player'ın başlığında ne yazıyor (LOADING… / AUDIO FAILED TO LOAD / süre ilerliyor mu), sayfaya bir kez tıkladı mı (tarayıcı sesi ilk tıklamaya kadar başlatmaz), SPEAKERS PLAY PHONES mu (STAGE'de kablo yoksa sessizlik doğrudur), PHONES LEVEL 0 mı. Claude'un kontrolü (11. oturum sonu): production build (`npm run build` + `vite preview`) Chromium'da çalıyor: oynatıcı ilerliyor, AudioContext running, hoparlör tepe seviyesi −33.6 dBFS, konsol hatası yok (betik `scratchpad`'deydi: `prodsound.mjs`, sayfa çıkışını AudioNode.connect'e analizör takarak ölçer). Bu oturumda ses motoruna eklenenler (oscillator worklet'i, talkback mikrofonu, satırlara 3 ek sütun) şüpheli olabilir; Safari/Firefox'ta `oscWorklet` yüklenemezse `initAudio` bütün sesi durdurur ("AUDIO FAILED TO LOAD"). Yeniden üretince düzelt; ayrıca bir worklet'in yüklenememesinin bütün sesi kesmemesi düşünülebilir.
1. Bu oturumun dalı `main`'e birleşti (PR'ı `git log origin/main` ile doğrula); `main`'den yeni dal aç. Mert'e 7.1, talkback ve TONMEISTER IEM'i Vercel'de denemesini sor (test listesi "Adım 7.1", "Adım 7, talkback", §5c); bildirdiği hatayı önce Playwright ile üret.
2. **7.2 USER DEFINED key ile sahne işleri** (karar 44): INC/DEC/DIRECT RECALL, STORE/RECALL UNDO (RM s.197-200 atama listesi, s.92-101 sahne). §7 eski madde 12'deki kalanlarla birlikte bak; fareyle yapılamayan iki tuş aynı anda işlerini (SEL basılıyken recall, INC+DEC) "Henüz yapılmayanlar"da tut.
3. **7.3 CUSTOM FADER BANK'ın sahnede saklanması** (V2.0, RM s.210) ve FADER BANK SELECT recall'u.
4. ~~Talkback~~ (11. oturumda yapıldı, karar 45). Mert'e talkback'i Vercel'de (gerçek mikrofonla, kulaklıkla) denemesini sor: test listesi "Adım 7, talkback".

**Eski (10. oturum sonu, 6 Eki, son) ilk işler:**
1. 10. oturumun dalı `main`'e birleşti (PR [mertcobn/cl5-demo-learning#9](https://github.com/mertcobn/cl5-demo-learning/pull/9)); `git log origin/main` ile doğrula ve `main`'den yeni bir dal aç. Mert'e **5. ve 6. adımı** Vercel'de denemesini (test listesi §5b, §5c, "Adım 6") ve onaylamasını sor. Bildirdiği hatayı önce Playwright ile üret.
2. Onaylarsa **7. adım: kalan fonksiyonlar** (plan §9): oscillator ve talkback'in gerçek sinyali (OSCILLATOR ASSIGN, RM s.113-118), USER DEFINED key ile sahne çağırma, CUSTOM FADER BANK'ın sahnede saklanması vb. (§7 eski madde 12-13 ve §11). Başlarken Mert'e kısa plan göster, parçalara böl.

**Eski (10. oturum, 6. adım sonu) ilk işler:**
1. Dal `claude/hopeful-lovelace-6seih2` `main`'e birleşti mi bak. Mert'e **6. adımı** Vercel'de denemesini (test listesi "Adım 6") ve onaylamasını sor. Onaylarsa: kalan iş **5.3 dinle butonu** ve **5.4** (aşağıdaki eski liste, madde 2-3), sonra 7. adım. Onaylamazsa önce bildirdiğini Playwright ile üret.
2. 6. adımın açık kalanları (Mert isterse): Automixer'ın ses yolu (şu an sessiz); bir kanalın insert out'u rack'ten başka bir kanalın insert in'ine dönerse (şu an kesilir, `insert.ts insertPasses` yalnızca aynı kanalın döngüsünü geçirir); MIX tipi efektlerin (RM s.138: L+R karışıp iki çıkışa) hangi tipler olduğu kılavuzda listelenmiyor, hepsi STEREO tipi sayıldı (TODO(verify)).

**Eski (10. oturum sonu, 5 Eki) ilk işler:**
1. 10. oturumun dalı `claude/hopeful-lovelace-6seih2` `main`'e birleşti mi bak (`git log origin/main`). Birleşmediyse Mert'e PR açmayı öner; yeni işi o daldan ya da birleştikten sonra `main`'den yap. Mert'e test listesi §5b'yi (sahne) denediğini sor; hata bildirirse önce Playwright ile yeniden üret.
2. **5.3 Dinle butonu** (karar 36-37, yeniden sorma): Block A, Centralogic ve Block C'deki her şeritte, ad ekranının hemen üstünde, konsoldan farklı renkte (sahnedeki dinle anahtarlarıyla aynı turkuaz) küçük düğme. Basılı tutulduğu sürece bilgisayarın hoparlörü yalnızca o şeridi çalar: giriş kanalı fader öncesi (patch, gain, digital gain, insert; `postDigitalGain` + insert kuralı, `monitorPath.ts inputCue` PFL'deki gibi; tek kanal ortada, ST IN çifti stereo), MIX/MATRIX POST ON (`outputStage(...).postOn` × `busFeeds`). Bırakınca SPEAKERS PLAY neyse ona döner. Model: `stage.ts`'e `listenButtonOut(c, id, feeds)` + `computerOut`'a "basılı" argümanı; store: `useStage.held`. DCA ve STEREO/MONO şeritlerinde ne olacağı kararlarda yok: kararlar "kanal, aux ve matrix" diyor; STEREO/MONO/DCA şeritlerine düğme koyma ya da Mert'e sor.
3. **5.4 Bitti ölçütü testi** (plan §9): zincir tamamken wedge ses verir, bir halka eksikse susar (stage.mjs bunu zaten yapıyor); dinle butonu yalnızca basılıyken çalışır, bırakınca eski duruma döner. Sonra Mert'e 5. adımın onayını sor.

**Eski (9. oturum sonu) ilk işler:**
1. 9. oturumun dalı `main`'e birleşti; `git log origin/main` ile doğrula ve `main`'den yeni bir dal aç. Mert'e test listesi §5a'yı (CUE, PHONES) kulakla denediğini sor; hata bildirirse önce Playwright ile yeniden üret. Ardından 0c açık sorusunu (sahne kabloları SAVE/LOAD'a girsin mi) sor.
2. **5. adımın kalanı** (kararlar 34-37 alındı, Mert'e yeniden sorma):
   - **5.2 Sanal sahne + bağlantı paneli:** CONSOLE / STAGE geçişi (karar 35); hoparlörler PA L, PA R, wedge 1-4, IEM 1-2 (stereo, iki kablo); jaklar Rio OUT 1-16 (analog) ve OMNI OUT 1-8 (plan §3.4 öneri; OMNI OUT'un sinyali `portFeeds(... 'OMNIOUT n')`, Rio jakları `deviceOutputFeeds`); kablo takma: hoparlör girişine bas → jaka bas (kılavuzda yok, sitenin eklentisi); her hoparlörde dinle anahtarı; PHONES/SAHNE anahtarı (karar 34) ve PHONES LEVEL knob'u; SAHNE'de hoparlör sesi = açık anahtarların toplamı (PA L sola, PA R sağa, wedge ortaya, IEM stereo; CLAUDE.md sinyal zinciri 5). Kablolar ve anahtarlar konsol durumu değil (sahne recall'u etkilemez) ama SAVE/LOAD'a girmeli mi? Mert'e sor.
   - **5.3 Dinle butonu** (karar 36-37): basılıyken speakers = o şeridin sinyali (giriş: PRE FADER tek kanal, ST IN çifti stereo; MIX/MATRIX: POST ON); bırakınca önceki kaynak. Fiziksel konsolda olmayan tek ekstra (CLAUDE.md ilke 3).
   - **5.4 Bitti ölçütü testi** (plan §9): zincir tamamken wedge ses verir, bir halka eksikse susar; dinle butonu yalnızca basılıyken çalışır.
3. Eski not (4. adım sonu): Mert'e test listesi §4a'yı denediğini ve 4. adımı onaylayıp onaylamadığını sor. Onaylarsa **5. adım: dinleme ve sanal sahne** (plan §9): cue (PFL/AFL, `monitor.ts`), MONITOR çıkışı, kulaklık, dinle butonu (CLAUDE.md ilke 3), sanal sahne, bağlantı paneli (hoparlörler Rio jaklarına bağlanır; `engine.ts rioOutMeters` ve `outputPorts.ts deviceOutputFeeds` hazır), hoparlör dinle anahtarları (CLAUDE.md sinyal zinciri 3 ve 5). Karar 28 (STEREO doğrudan hoparlöre) bu adımda kalkar. Bu adım çok büyük ve tasarım kararları içeriyor (sahne görünümü, bağlantı paneli nasıl çalışır): başlarken Mert'e plan ve sorular göster. Plan §5'i ve §6'yı (sanal sahne) önce oku.
3. ~~4. adım: bus, matrix ve gruplar~~ (9. oturumda yapıldı). Eski not: MIX/MATRIX send'leri (PRE EQ/PRE FADER/POST ON, VARI/FIXED, stereo çiftler, `buses.ts`), MIX → STEREO/MONO ve MATRIX, MIX/MATRIX master (fader, ON, BAL), metreleri; `signalPath.ts` BUS_IDS'e satır olarak eklenir, `outputPorts.ts` MIX/MTRX kaynaklarını taşır. Bitti ölçütü: 5 davul kanalını MIX 1'e göndermek, MIX 1'i MATRIX 1'e vermek, bir çıkış portuna atamak ve metrelerde görmek; MIX'i ana çıkış gibi kullanıp L/R'yi ayrı bus'lardan göndermek. Başlarken Mert'e kısa plan göster, işi parçalara böl.
3. ~~3. adım: patch sistemi~~ (9. oturumda yapıldı). Eski not: Bitti ölçütü: Dante 3'ü CH 1'e patchlemek CH 1'de Dante 3'ün sinyalini gösterir; patch'siz kanalda metre sessiz (bu ikisi zaten çalışıyor, `audio.mjs` ve `stereo.mjs`). Asıl iş: OUTPUT PORT ve Rio OUTPUT PATCH'in sese bağlanması, direct out ve insert'in gerçek dönüşü (rack'ten geri gelen sinyal), patch onay pencereleri (zaten var). Hoparlörler 5. adımda; o zamana kadar STEREO doğrudan hoparlöre gidiyor (karar 28). 3. adımın kendisi bir "çıkış portu → ölçülebilir sinyal" ölçütü istemiyor; çıkış portu metresi yok. Başlarken Mert'e kısa plan göster.
4. Küçük borçlar (Mert isterse): INPUT DELAY'in sesi geciktirmesi (kanal başına gecikme hattı); STEREO BAL ve ST IN pan yasası doğrulaması.

**Eski (8. oturum sonu) ilk işler: 2. adım başlıyor.**
1. `claude/jolly-wozniak-6mkemm` dalının `main`'e birleşip birleşmediğine bak (`git log origin/main`). Birleşmediyse Mert'e PR #7'yi birleştirmesini hatırlat; 2. adımı `main`'den (birleştikten sonra) yeni bir dalda yap.
2. **2. adım: ses motoru temeli** (plan §9 Adım 2). Bitti ölçütü: CH5'in ON'u açık ve fader'ı 0 dB iken STEREO metresi hareket eder, kapatınca durur. Plan: aşağıdaki "Ardından 2. adım" listesi. Önce Owner's Manual sonundaki Block Diagram'ı oku (CLAUDE.md: `src/audio/` için esas belge). İşi küçük parçalara böl (Mert'in token'ı sınırlı, her oturumda bitirilebilir bir parça): (a) giriş kanalı → STEREO/MONO (pan, TO ST/MONO, LCR/CSR `stereo.ts monoBusGains`), STEREO/MONO master fader/ON, çıkış metreleri; (b) MIX/MATRIX send'leri (PRE/POST noktaları, VARI/FIXED, stereo çiftler) ve bus'ların çıkışı; (c) OUTPUT PORT → Dante/Omni çıkışı ve Rio output patch'i. Her parça için model testleri + `scripts/e2e/audio.mjs` gibi sesli ölçüm.
3. Geçici dinleme yolu (`engine.ts connectTemporaryMonitor`, `listenMix.ts`) gerçek yol hazır olunca silinir; o zamana kadar dinlemek için ne duyulacağı 5. adıma (monitor/hoparlör) kadar açık: Mert'e sor (ör. geçici olarak STEREO bus'ı mı dinletelim?).
4. Yeni bir özellik eklerken `scripts/e2e/` betiklerinden ilgili olanı yeniden koş; dokunulan alan genişse hepsini (README'deki döngü, ~15 dk). `audio.mjs` ve `listen()` yardımcısı geçici yola bağlı; geçici yol silinince bu betikleri gerçek yola göre güncelle.

**Eski (7. oturum sonu) ilk işler:**
1. `claude/charming-gates-7e5e70` dalının `main`'e birleşip birleşmediğine bak (`git log origin/main`). Birleşmediyse bu daldan devam et ve Mert'e PR açmayı öner.
2. Mert'e 3.-6. oturumların özelliklerini Vercel'de test edip etmediğini sor (test listesi 6i-6y). Bildirdiği hata varsa önce Playwright ile yeniden üret, sonra düzelt.
3. **7. oturum sonu:** (a)-(f) bitti. Kalan: **(g) Function Tree son kontrolü** (RM s.4-5): her satır için var/yok listesi `docs/` altına; Mert'e göster; ancak ondan sonra 1. adım bitti sayılır. Ardından 2. adım (ses motoru). Eski metin: Sıra onaylı (karar 24), her oturumda bir küçük iş: ~~(a) LOGIN + PASSWORD + USER LEVEL kısıtları~~, ~~(b) CREATE USER KEY / SAVE KEY~~ (7. oturum), (c) kalan SETUP pencereleri (~~DATE/TIME, NETWORK, CONSOLE LOCK, parlaklık, WORD CLOCK/SLOT, CASCADE~~ 7. oturumda; kalan: MIDI/GPI'nin PROGRAM CHANGE ve CONTROL CHANGE sekmeleri RM s.168-172, DANTE SETUP RM s.226-234), (d) RECORDER + HELP, (e) I/O AMP/WIRELESS/EXTERNAL HA, (f) SURROUND + DANTE INPUT PATCH LIBRARY + patch onayı (PREFERENCE'taki PATCH/STEAL PATCH CONFIRMATION burada bağlanacak), (g) Function Tree son kontrolü. Eski metin: kalan SETUP + RECORDER + HELP + I/O AMP/WIRELESS/EXTERNAL HA + SURROUND + DANTE INPUT PATCH LIBRARY + patch onayı (PREFERENCE'taki PATCH/STEAL PATCH CONFIRMATION burada bağlanacak), sonra Function Tree son kontrolü.
4. ~~SAVE/LOAD~~ (6. oturumda yapıldı: `saveLoad.ts`, SETUP → SAVE/LOAD; dosya sürümü `SAVE_VERSION = 1`). **ConsoleState'e yeni bir alan eklersen** eski dosyalar yine yüklenir (eksik alanlar yeni konsoldan doldurulur); bir alanın anlamını değiştirirsen `SAVE_VERSION`'ı artır ve dönüştürme yaz.

1. ~~COPY / MOVE / DEFAULT~~ (3. oturumda yapıldı).
2. ~~RECALL SAFE~~ (3. oturumda yapıldı; etkisi SCENE LIST ile gelecek).
3. ~~MIX MINUS~~ (3. oturumda yapıldı).
4. ~~DCA ROLL-OUT~~ (3. oturumda yapıldı).
5. ~~DCA CUE~~ (5. oturumda yapıldı).
6. ~~INPUT DELAY~~ (3. oturumda yapıldı).
6b. ~~ST IN LR-MONO SELECT~~ (4. oturumda yapıldı).
7. ~~HPF/EQ ve DYNAMICS 1/2 pencereleri~~ (4. oturumda yapıldı; ses işlemez, RTA spektrumu yok).
8. ~~LIBRARY~~ (4. oturumda yapıldı; preset içerikleri Data List'i bekliyor).
9. ~~MONITOR ekranı~~ (4. oturumda yapıldı; ses 5. adımda).
10. ~~METER ekranı~~ (4. oturumda yapıldı; çıkış metreleri 2. adımda).
11. ~~VIRTUAL RACK ekranı, RACK MOUNTER, rack patch'i, GEQ EDIT, GEQ LIBRARY~~ (5. oturumda yapıldı). Kalanlar:
    - 11a. ~~EFFECT EDIT~~ (5. oturumda yapıldı). Kalan: TAP TEMPO (USER DEFINED key, SETUP'ı bekler), MIDI CLK'nin etkisi, FREEZE kayıt süresi ve ilerleme çubuğu, gerçek efekt ikonları.
    - 11b. ~~PEQ EDIT~~ (5. oturumda yapıldı). Rack kutusundaki PEQ grafiği hâlâ sabit resim.
    - 11c. ~~EQ/dinamik preset'leri~~ (5. oturumda yapıldı).
    - 11d. ~~PREMIUM RACK pencereleri~~ (6. oturumda yapıldı). Kalan: Dynamic EQ SIDECHAIN CUE'nun cue sistemine bağlanması; DUAL kutunun B satırına basınca B'nin açılması; gerçek işlemci grafikleri yerine CSS çizimi.
    - 11e. ~~AUTOMIXER~~ (6. oturumda yapıldı). Ses işlemez; metreler boş.
    - 11f. Rack ikonu insert penceresinde; V1.7 SEL ile rack pencereleri arasında geçiş (RM s.124 NOTE); patch onayı (PATCH CONFIRMATION, RM s.196) bütün patch ekranlarında yok.
12. ~~SCENE LIST~~ (6. oturumda yapıldı). Kalan: USER DEFINED key ile INC/DEC/DIRECT RECALL ve STORE/RECALL UNDO (USER SETUP ile), [SEL] basılıyken recall (geçici recall safe; fareyle iki tuş aynı anda yok), INC+DEC aynı anda (numarayı geri al), STORE tuşuna hızlı iki basış, STORE CONFIRMATION'ı kapatan PREFERENCE (RM s.195), CUSTOM FADER BANK ve FADER BANK SELECT recall'u, PREVIEW'da Dante patch/kayıt cihazı/temporary unmute kısıtları, GPI OUT ve PLAYBACK LINK'in etkisi (donanım, karar 22).
13. **SETUP alt pencereleri** (RM s.186-242): ~~USER SETUP~~ (6. oturumda yapıldı). Kalan USER SETUP işleri: USER LEVEL kısıtlarının uygulanması (Guest/User olarak oturum açılınca; "This operation is not allowed." mesajı, RM s.195), NAME DISPLAY seçeneklerinin kanal adı ekranına etkisi, IDENTIFY I/O DEVICE PORT, PATCH/STEAL PATCH CONFIRMATION, SCENE UP/DOWN'un LIST modu, LIST ORDER'ın kütüphane listeleri, SELECTED CH ASSIGN (monitor/osc/talkback: tuş basılıyken [SEL]), SET DEFAULT VALUE (basılıyken knob), PAGE CHANGE PREVIOUS/NEXT PAGE, custom fader bank'ın sahnelerde saklanması (V2.0, RM s.210). Kalan SETUP: CURRENT USER/LOGIN, PASSWORD CHANGE, CREATE USER KEY, SAVE KEY, SAVE/LOAD (karar 22: gerçekten çalışır), DANTE SETUP, WORD CLOCK/SLOT, MIDI/GPI, CASCADE, DATE/TIME, NETWORK, CONSOLE LOCK, SURROUND SETUP (karar 22: çiz, ayarları tut, cihaz yok).
14. **RECORDER ve HELP** (RM s.173-185, 243). **I/O DEVICE**'ın AMP, WIRELESS ve EXTERNAL HA sekmeleri (RM s.159-164).
15. **Son kontrol:** RM s.4-5 Function Tree'deki her satır için var/yok listesi çıkar (`docs/` altında). Mert'e göster; 1. adımı ancak ondan sonra bitti say.

**~~Ardından 2. adım (ses motoru)~~ (9. oturumda yapıldı):**
- Geçici dinleme yolunu kaldır.
- Gerçek yolu kur: Rio → DANTE INPUT PATCH → kanal → TO ST (pan, `monoBusGains`) → STEREO bus → çıkış.
- Bitti ölçütü (plan §9): CH5 ON ve fader 0 dB iken STEREO metresi hareket eder, kapatınca durur.

**12. oturum** (`claude/charming-fermi-ss7xi7`)
112. **7.2, kılavuz karşılaştırması:** USER DEFINED key'in SCENE işlevleri (INC/DEC RECALL, DIRECT RECALL, RECALL UNDO, STORE UNDO, INC, DEC, RECALL, STORE) 6. oturumda yapılmıştı (`userKeys.ts sceneKey`). RM s.86-89, s.196, s.201 ve OM s.14 ile tek tek karşılaştırıldı. Doğru olanlar: INC/DEC RECALL "anında" çağırır (RECALL CONFIRMATION'a bakmaz) ve boş numaraları atlar (RM s.89 NOTE); DIRECT RECALL anında; INC/DEC sonraki dolu numarayı seçer; RECALL seçili sahneyi onaylı çağırır. STORE CONFIRMATION kapalıyken [STORE]'a hızlı iki basış (RM s.87 NOTE) zaten çalışıyordu (ilk basış pencereyi açar, ikinci kaydeder).
113. **7.2, düzeltilenler:** (a) Paneldeki **[UNDO]** tuşu kılavuza göre yalnızca recall'u geri alır ve geri alınabildiği sürece LED'i yanar (OM s.14); önceki tahmin recall undo yoksa STORE UNDO yapıyordu. (b) **STORE UNDO** USER DEFINED key'den basılınca boş numaraya yapılan kaydı siliyordu; artık yalnızca üstüne kaydetmeden sonra çalışır (`scene.ts storeUndo`, RM s.88 A). (c) USER DEFINED key **STORE** artık panelin [STORE] tuşu gibi: ilk basış SCENE STORE, ikinci onay/kayıt, üçüncü OK (önceden her basış pencereyi yeniden açıyordu; TODO(verify)).
114. **7.2, eklenenler:** (a) **[INC]/[DEC] basılı tutunca** numara sürekli değişir (RM s.87 NOTE): `controls.tsx Key` `repeat` özelliği (basınca hemen, 500 ms sonra 80 ms'de bir; TODO(verify) zamanlama). (b) **SCENE UP/DOWN = LIST UP/DOWN** (RM s.196): SCENE ekranı açıkken [INC]/[DEC] listede gösterilen sıraya göre bir satır yukarı/aşağı (`scene.ts sceneListRows`, `listStep`; `sceneUi.ts pressIncDec`). [INC] (▲) = üstteki satır (TODO(verify)). SCENE ekranı kapalıyken ±1.
115. **7.2, test:** `scene.test.ts` +4 (STORE UNDO boş numarada etkisiz, 000'dan INC/DEC RECALL, LIST ORDER REVERSE, LIST UP/DOWN). Yeni `scenekeys.mjs` 34 kontrol (ilk koşuda 1 FAIL betiğin kendi beklentisindeydi: üstüne kaydetme o sahneyi geçerli yapar; düzeltildi). Regresyon: scene 35, usersetup 28, panel 52, saveload 15. Hâlâ yok: [SEL] basılıyken recall ve INC+DEC'e aynı anda basma (fareyle iki tuş), USER DEFINED key lambalarının sahne işlevlerinde yanıp yanmadığı (kılavuzda yok).

116. **7.3 custom fader bank sahnede** (RM s.210; RM s.74 GLOBAL RECALL SAFE "Custom fader bank" ve "FADER BANK SELECT: FADER BANK selection status, MASTER FADER assign status"): `SceneData`'ya `custom`, `master`, `banks` (Block A/C bank indeksi, Centralogic bankı). `snapshotScene(c, banks)` oturum açmış kullanıcının custom/master'ını alır; store, paneldeki bankları geçirir (`store.ts sceneBanks`). Recall: CUSTOM BANK Recall Safe ya da Focus kapalı değilse custom geri gelir; MASTER ataması FADER BANK SELECT C'ye bağlı (TODO(verify): hangi harf); bank seçimi `recalledBanks` ile A/B/C'den söndürülenlere uygulanır (fabrikada üçü de yanık, yani banklar değişmez). RECALL UNDO custom/master'ı geri getirir (banklar değil). GLOBAL PASTE'in CUSTOM FADER BANK'ı artık yapıştırıyor. Scene 000: custom boş, MASTER ST/MONO, banklar scene000.ts. Eski kayıtlar (alanlar yok) sorunsuz yüklenir.
117. **SENDS ON FADER'da SEND LEVEL knob'una basma** (OM s.30 NOTE, RM s.39 NOTE: "a window from which you can select the send-destination bus"): basılan knob'un bus'ı SOF hedefi olur ve o bus'ın MIX SEND/MATRIX SEND penceresi açılır; penceredeki ◀ ▶ SOF bus'ını da değiştirir (`Sections.tsx sofKnobPress`, `SendWindow.tsx setDest`). Hangi pencere olduğu TODO(verify).
118. **ST IN PAN modunda L/R ayrı** (RM s.33): SELECTED CHANNEL'daki PAN knob'u PAN modunda yalnızca seçili tarafı çevirir, BALANCE'ta ikisini (`stereo.ts panTargets`). Ses yolu zaten her tarafın kendi pan'ını kullanıyordu. **PAN LINK** de zaten çalışıyordu (`signalPath.ts:128`); §11'deki not eskiydi.
119. **Efekt ikonları** (RM s.140 EFFECT TYPE görüntüsü): `EffectIcon.tsx`, 54 tipin her biri aile rengiyle (REV-X lacivert, reverb turkuaz, delay yeşil, modülasyon sarı, diğerleri siyah, kombinasyonlar gri ve iki mini blok: "+" paralel, "->" seri, DYNAMICS & EQ cihaz yüzleri, M.BAND sarı grafik) ve kendi çizimimiz (karar 26). VIRTUAL RACK, EFFECT EDIT ve EFFECT TYPE'ta. İlk denemede ikonların çoğu siyah çıktı: `EffectType.type` büyük harfli ad; karşılaştırmalar büyük harfe çevrildi, ekran görüntüsüyle bakıldı. **Logo ve ABOUT:** karar 47 ve 52.
120. **7. adımın bitti kontrolü ve tam regresyon** (Opus kopyaları ve sahte mikrofon dosyasıyla): customfader 15, uigaps 17, scenekeys 34, scene 35, usersetup 28, saveload 15, edge 25, rack 42, rack2 41, proc 58, panel 52, screens 57, monmeter 34, fxreturn 20 (iki koşu), stage 64, cables 15, talkback 20+3, osc 26, p5 9, p5b 7, stereo 33, audio 31, outputs 20, buses 19, users 27, gpi 13, midi 11, monitor 17 (bkz. madde 121). Plan §9 Adım 7 listesi: scene store/recall (scene, scenekeys), library (proc, rack), custom fader bank (customfader, usersetup), user defined keys (usersetup, scenekeys), oscillator (osc), talkback (talkback), kaydet/yükle (saveload), Scene 000 (scene, customfader).
122. **Açılış patch'i kontrolü** (Mert sordu: "default olarak her şeyin patch'i doğru mu?"): yeni `factoryPatch.test.ts` açılan konsolu (Scene 000 + line check) RM s.16 tablosuyla port port karşılaştırıyor (88 giriş kanalı, bütün çıkış portları, tablo dışı her port NO ASSIGN, Dante: Rio 1-32 → DANTE 1-32, Rio çıkış patch'i boş, insert/direct out kapalı, Scene 000 recall'u). Fark yok. Rio çıkış patch'inin boş olması bilinçli: kılavuz varsayılan vermiyor (RM s.17, s.156), kutudan çıkmış Dante cihazı gibi.
123. **USER DEFINED tuş/knob denetimi** (Mert sordu: "tuşlar vs her şey kendi işini yapıyor değil mi?"): `userKeys.ts`/`userKnobs.ts`'teki her işlev RM s.199-205 ile karşılaştırıldı. Boş kalanlar ve hata: (a) **takılı kalan tuş**: basılı tutulan bir tuşa basıp fareyi bir [SEL] üstünde bırakınca tuş "basılı" kalıyor, sonraki her [SEL] onu kullanıyordu (Playwright'ta gerçek fareyle üretildi). `controls.tsx Key`: tuş, fare tuşu nerede bırakılırsa bırakılsın serbest kalır (`window` pointerup). Böylece "tuşu tut, [SEL]'e ya da knob'a kaydır, bırak" bir kez basış olur; knob'lar da bu bırakışı basış sayar (`holdState.ts`, `Encoder`, `ScreenKnob`). (b) **MONITOR/OSCILLATOR/TALKBACK SELECTED CH ASSIGN** hiçbir şey yapmıyordu: basılıyken [SEL] atamayı açar/kapar (MONITOR: MIX/MATRIX → DEFINE; TALKBACK: çıkış kanalları; OSCILLATOR: her kanal), ayar tuşta saklanır, tuşa tekrar basınca geri gelir (`heldKeys.ts`, `surface.userKeys.assignMemo`); basılıyken [SEL] LED'leri atamayı gösterir. SET BY SEL basılıyken [SEL] LED'leri parametreyi gösterir. (c) **SET DEFAULT VALUE**: SELECTED CHANNEL knob'u ya da OVERVIEW'da multifunction knob → Initial Data değeri (`params.ts resetParam`). **SET NOMINAL VALUE**: SCV SEND knob'u → 0 dB (`nominalSend`). (d) **DANTE INPUT PATCH LIB DIRECT RECALL** (DANTE iznine bağlı), **SURROUND PAN** tuşları (Surround modunda atama ve sabit pan konumları; lamba), **EXTERNAL HA** knob'u. Bilerek boş kalanlar: MIDI, NUENDO LIVE, RECORDER, EDITOR CONTROL, MIDI CC knob'u, RECORDER knob'u (donanım/yazılım yok); MONITOR SURROUND… ve METER SURROUND METER (surround monitör yok); **PAGE CHANGE PREVIOUS/NEXT PAGE** (kılavuz yalnızca "önceki/sonraki sayfayı gösterir" diyor, hangi sayfalar olduğu belli değil; §9 madde 2c); SURROUND PAN **PANNING TOGGLE** (kılavuzda tarifi yok). Test: `heldKeys.test.ts` 5, `surroundPan.test.ts` +1, yeni `heldkeys.mjs` 24 kontrol (gerçek fareyle), ilk koşuda hepsi geçti. Regresyon: usersetup 28, panel 52, gpi 13, edge 25, scene 35, scenekeys 34, chjob 53, screens 57, proc 58, uigaps 17, monitor 17, osc 26, talkback 20+3, rack 42, rack2 41, users 27, monmeter 34. ABOUT'a "Hold one, press another" eklendi.

121. **Test düzeltmeleri:** `fxreturn.mjs` iki seviye karşılaştırmasını sırayla ayrı pencerelerde ölçüyordu (madde 108'deki kusur); ~2 dB farkla FAIL verdi. `peaksOf` ile aynı pencerede ölçülüyor, iki koşuda 20/20. `monitor.mjs` uzun ardışık koşuda bir kez "METER screen CUE bar moves" FAIL verdi, tek başına iki kez geçti: yalnızca kick'in MIX 1 cue'su 2.5 sn'lik pencerede izleniyordu, kick'siz bir bölüme denk gelince çubuk kıpırdamıyor. Pencere 6 sn'ye çıkarıldı (çubuk oynayınca erken biter), 17/17.

## 8. Yapmayacaklarım (ve nedenleri)

- **Fiziksel konsolda olmayan kolaylık ekleme.** Örnekler: sürüklenebilir ekran knob'u, klavyeyle isim yazma, yardım metni, ipucu, tur. Neden: Mert'in kararı (karar 1, `CLAUDE.md` ilke 2-3).
- **Mert'e "mantıklı mı?" diye sorma.** Neden: karar 0. Kılavuzdan doğrula.
- **Ekran görüntüsü gönderme.** Neden: Mert istemiyor. Kendin test et, insan kontrolü gerekenleri yaz.
- **CSS ile 3D eğim ekleme.** Neden: iki deneme reddedildi (karar 7).
- **Yamaha logosu ekleme.** Neden: plan §12 madde 3'te hâlâ açık.
- **Boyutlandırma/ölçek değiştirme** 8. adıma kadar. Neden: karar 5.
- **Source player'a özellik ekleme** Mert sormadan. Örnekler: hız, solo, parça seçimi. Neden: konsol dışı tek parça, dar tutuluyor.
- **Donanıma bağlı parçaların davranışına kendi başına karar verme.** Örnekler: USB, talkback, MIDI, GPI, word clock, ağ. Neden: plan §4.3 ve §12 madde 2'de açık.
- **İki el işlemleri için yeni bir fare yöntemi önerme.** Neden: Mert "boşver" dedi (karar 57).
- **Delay'in sesi geciktirmesini ya da surround ses yolunu önerme.** Neden: Mert ikisine de "HAYIR" dedi (karar 54, 55).
- **İşlemsiz efektte ne duyulacağını yeniden tartışma.** Neden: `CLAUDE.md` karar verdi, işlenmemiş geçer.
- **Dinleme kaynağını kendi başına değiştirme.** Hoparlör PHONES ya da SAHNE'yi çalar (karar 34). Neden: Mert'in kararı.
- **`main`'e doğrudan push etme. Mert istemeden PR açma.** Neden: her oturum kendi dalında çalışır.
- **Kılavuz PDF'lerini ve telifli sesleri herkese açık yere koyma.**
- **Kılavuzla çelişen tahmin yazma.** Kılavuzda yoksa `TODO(verify)` ile yaz, Mert'e bildir.
- **Sahne kablolarını hoparlörlerin/plakaların altına çizme.** Neden: Mert "bağlantı üstte görünmeli" dedi (10. oturum).
- **Kısa, genel CSS sınıf adı kullanma** (`bs`, `on`, `tab`…): BUS SETUP'ın `.bs`'i klavyenin BS tuşunu bozdu (10. oturum). Dosyaya özgü önek kullan.
- **Kanal şeritlerine dinle butonu ya da benzeri bir "dinlet" kısayolu geri koyma.** Neden: Mert kaldırdı (karar 46); dinlemek için mix → port → jak → TONMEISTER IEM ya da sahne hoparlörü.

## 9. Açık sorular (Mert'in cevabını bekleyenler)

0. ~~**2. adımda dinleme**~~ **Çözüldü (9. oturum):** STEREO çıkışı hoparlöre (karar 28).
0b. ~~**2. adımın onayı**~~ Çözüldü: 2, 3 ve 4. adım onaylandı (karar 30, 31, 33).
11. ~~**Dinle butonu DCA/STEREO/MONO şeritlerinde de olsun mu?**~~ **Çözüldü (11. oturum):** dinle butonu tamamen kaldırıldı (karar 46).
12. **MIX tipi efektler (10. oturum, RM s.138):** Kılavuz "MIX type" efektlerde L+R'nin karışıp iki çıkışa gittiğini söylüyor ama hangi tiplerin MIX olduğunu listelemiyor; hepsi STEREO tipi sayıldı (TODO(verify)). Gerçek konsoldan ya da Yamaha belgesinden doğrulanmalı.
13. ~~**5. ve 6. adımın onayı**~~ **Çözüldü (11. oturum):** onaylandı (karar 43).
14. ~~**Talkback'in sesi**~~ **Çözüldü (11. oturum):** bilgisayarın mikrofonu (karar 45).
0c. ~~**Sahne kabloları SAVE/LOAD'a girsin mi?**~~ **Çözüldü (10. oturum):** evet (karar 39). Eski metin (9. oturum, 5.2 için): Sanal sahnedeki kablo bağlantıları ve dinle anahtarları SAVE/LOAD dosyasına kaydedilsin mi? Mert'e soruldu, cevap vermeden oturum kapandı. 5.2'ye başlarken yeniden sor (konsol hafızası değiller; sahne recall'u onları etkilemeyecek).

1. ~~**plan §7 fabrika patch'i**~~ **Çözüldü (12. oturum):** plana yazıldı (karar 51).
2. **Plan §12 açık konuları:** ~~Yamaha logosu~~ (karar 47), ~~repo görünürlüğü~~ (özel, karar 48), ~~EQ ve dinamiklerin ses işlemesi~~ (şimdilik hayır, karar 49). Kalan: donanıma bağlı parçaların sanal davranışı (karar 22 ile geçici olarak kapalı).
2b. ~~**İki parmaklı işlemler için giriş yöntemi**~~ **Çözüldü (13. oturum):** genişletilmez (karar 57). (12. oturum önerisi, §7 madde 2): Ctrl/Cmd ile tıklanan tuş basılı kalsın mı, ya da "tut-kaydır-bırak" [SEL] ve INC/DEC'e de genişletilsin mi?
2c. ~~**PAGE CHANGE PREVIOUS PAGE / NEXT PAGE**~~ **Çözüldü (13. oturum):** sekmeler (karar 58, §6 madde 125). Eski metin (RM s.201): "Display the previous/next page." Hangi ekranların sayfası var (sekmeler mi, ekran geçmişi mi)? Şu an bir şey yapmıyor.
3. **"plan Bölüm 13.2 madde 11":** `CLAUDE.md` bundan söz ediyor ama plan Bölüm 12'de bitiyor. Daha yeni bir plan sürümü var mı? Şimdilik plan §9 kullanılıyor.
4. **Cambridge MT lisansı ve şarkı adı:**
   - Vercel'de herkese açık yayında sesler indirilebilir olur. Lisans 8. adımdan önce kontrol edilmeli.
   - ~~Şarkı adı info kutusuna yazılsın mı?~~ Hayır (karar 50).
5. **refGain değerleri:** Tahmin (DI 15 dB, kick in 25, mikrofonlar 30-40). Mert kulakla kontrol edebilir.
6. **DCA fader'larının fabrika konumu:** Şu an −∞ (TODO(verify)). Bir kanalı DCA'ya atayınca kanal susuyor. Mert bunu "tamam" diye kabul etti ama gerçek konsoldan doğrulanmadı.
7. ~~CL Data List PDF'i~~ **Çözüldü (5. oturum):** Data List Reference Manual'ın sonunda (RM s.254-257). Ayrı PDF gerekmiyor; preset'ler sıradaki işlerde (11c). Mert'e bildirildi.
8. **Giriş metre ölçüm noktası:** Başlangıç değeri PRE FADER'dan PRE D.GAIN'e çevrildi (RM s.119 ekran görüntüsü fabrika durumunda). Mert'e bildirildi; gerçek konsoldan doğrulanmadı.
9. **Sıradaki iş:** §7'deki sıra öneri (11c, sonra 11a). Yeni oturumda sor.
10. **Rack tahminleri:** GEQ 9-16'nın fabrikada 31BandGEQ olması, GEQ ON'un fabrikada ve yeni takılınca açık olması, U76'nın altındaki rack doluyken takılamaması, otomikser patch düğmeleri, LINK'e tekrar basınca bağın kalkması (hepsi TODO(verify)).

15. ~~**8. adımın kalanı**~~ **Çözüldü (13. oturum):** karar 59-62. Eski metin: (b) ses dosyalarını daha düşük bit hızıyla yeniden kodlamak (66 MB → ~43 MB 80 kbps'te; AAC'den AAC'ye ikinci kayıp); (c) logonun yeri (şu an çıkış metrelerinin altında, karar 47); (d) "Yamaha ile bağlantısı yoktur" notu yalnızca ABOUT'ta mı, sayfanın altında da mı; (e) Cambridge MT lisansı: herkese açık sitede ham parçaların indirilebilmesi yeniden dağıtım sayılabilir (izin, Vercel parola koruması ya da kendi kayıtlar); (f) bu dalı `main`'e birleştirip yayına almak.

## 10. `TODO(verify)` listesi (gerçek bir CL5 ile kontrol edilecek)

`grep -rn "TODO(verify)" src docs public` ile hepsi bulunur (12. oturum: 275 satır, 102 dosya; 11. oturum sonu: 273 satır, 101 dosya; 10. oturum sonu: 263 satır, 98 dosya; 9. oturum sonu: 256 satır, 95 dosya; 6. oturum sonunda 195 satır, 69 dosya). Aşağıdaki liste konu özetidir; tam liste koddaki etiketlerdir.

- **EQ DSP (16. oturum, `audio/eqDsp.ts`):** filtre şekilleri kılavuzda yok: shelf'ler cookbook S = 1 ve FREQUENCY yarım kazanç noktası; bant LPF/HPF 2. derece Butterworth (−12 dB/oct); TYPE II'nin algoritması (sitede: tepe bantlarının kazancı, toplam eğri her bandın frekansında ayarına otursun diye düzeltilir); ATT'nin EQ OFF'ta da kapanması; EQ'nun iç taşması/Σ CLIP (modellenmedi: kayan noktalı, kırpmaz). Peaking Q'su cookbook tanımı.
- **Basılı tuşlar (12. oturum, `params.ts`, `surroundPan.ts`):** SET DEFAULT VALUE'da dinamik parametrelerinin fabrika tipinin değerini alması; SURROUND PAN sabit pan konumları (köşeler ve yanlar ±63); SELECTED CH ASSIGN ayarının tuş başına (bank:tuş) ve yalnızca oturum boyunca saklanması (dosyaya girmiyor).
- **Custom fader / bank seçimi (12. oturum, `scene.ts`):** MASTER fader atamasının FADER BANK SELECT C'ye bağlı olması; RECALL UNDO'nun bank seçimini geri getirmemesi; custom fader düzenlemesinin sahneye "E" koymaması (USER SETUP konsol hafızası gibi işleniyor).
- **SOF knob basışı (12. oturum, `Sections.tsx`):** açılan pencerenin MIX SEND/MATRIX SEND penceresi olması.
- **Logo yeri (12. oturum):** gerçekte ekranın üstünde; burada metrelerin altında (karar 47).
- **Sahne tuşları (12. oturum, `controls.tsx`, `scene.ts`, `userKeys.ts`):** [INC]/[DEC] tekrar zamanlaması (500 ms, 80 ms); LIST UP/DOWN'da [INC]'in üstteki satıra gitmesi; USER DEFINED key STORE'un [STORE] tuşu gibi çalışması.
- **Talkback (11. oturum, `talkback.ts`, `stage.ts`, `monitorPath.ts`, `engine.ts`):** TALKBACK LEVEL knob'unun aralığı ve yasası (sitenin seçimi: 6 = 0 dB, 5 dB/adım, +20 dB'ye kadar); DIMMER ve TALKBACK DIMMER ikisi açıkken derin olanın uygulanması; GC'nin seviyeye etkisi (yok sayıldı); OMNI IN'in talkback'e sinyal taşımaması (sitede OMNI IN'e kaynak yok).
- **Oscillator (11. oturum, `oscillator.ts`, `oscillatorDsp.ts`, `lrMono.ts`):** 2CH'de MONO bus'ın ODD(L) alması; oscillator anahtarının ST IN LR-MONO SELECT'ten sonra gelmesi (V3 işlevi OM s.63'te yok); pembe gürültünün seviyesi (RMS = aynı LEVEL'daki sinüsün RMS'i); HPF/LPF eğimi (12 dB/okt Butterworth); OUTPUT kapalıyken atanmış kanalın kendi girişine dönmesi (RM s.118 "If you turn this button on, the oscillator signal will be sent"). Eskiden beri: frekans/WIDTH/INTERVAL aralıkları (`monitor.ts`).
- **Rack ses yolu (10. oturum, `rackPath.ts`):** 1 IN efektin L+R girişini toplaması; 2 IN efektlerin hepsinin STEREO tipi sayılması (RM s.138'deki MIX tipi efektler listelenmiyor); döngü geçiş sayısı (RACK_PASSES 3).
- **Sanal sahne (10. oturum, `stage.ts`, `StageView.tsx`, `engine.ts`):** PHONES LEVEL knob'unun ses yasası (analog knob, kılavuzda yok); hoparlör SIGNAL lambası eşiği −60 dBFS; sub crossover'ı 100 Hz 24 dB/oktav. İkisi de konsol verisi değil, sitenin sahnesine ait.
- **Fader:** Yasası, panel çiziminden ölçüldü (`fader.ts`).
- **Fabrika adları ve görünüm (`scene000.ts`, `ChannelStrip.tsx`):**
  - Adlar: MATRIX "MT1", STEREO "ST L/R", MONO.
  - Renkler: ST IN, MATRIX, STEREO, MONO; DCA şerit rengi.
  - İkonlar: ST IN "Processor" ve diğer çıkışlar.
  - MIX'lerin ST'ye gönderimi.
- **Açılış durumu:**
  - Banklar ve CUSTOM bank içerikleri (`banks.ts`).
  - GAIN/PAN/ASSIGN başlangıcı ve açılış ekranı (`surface.ts`).
  - +48V MASTER (`console.ts`).
  - Centralogic STEREO bankı.
  - Bank tuşu ışıkları.
  - INSERT APPLY TO ALL.
- **Send'ler ve bus'lar:**
  - Fabrika send noktası: MIX PRE, MATRIX POST (`scene000.ts`).
  - PAN LINK fabrika değeri (`buses.ts`).
  - ←/→ sarması.
  - STEREO yapılınca çift bus'un neyi kopyaladığı.
- **TO STEREO/MONO:**
  - Pan yasası (sabit güç) ve CSR eğrisi (`stereo.ts`).
  - CSR fabrika değeri (%50) ve adımı.
  - LCR butonu fabrika değeri.
  - ST IN fabrika modu (BALANCE).
  - OUTPUT sekmesi içeriği.
- **INSERT/DIRECT OUT:** DIRECT OUT LEVEL fabrika değeri, aralığı ve adımı (`scene000.ts`, `params.ts`).
- **SENDS ON FADER:** Açılıştaki hedef bus, MIX 1 (`sendsOnFader.ts`).
- **CH LINK:** Yeni grubun varsayılan parametreleri (`chlink.ts`).
- **INPUT DELAY (`delay.ts`):** Knob adımı (1 ms, ince 1 sample); gösterilen ondalık sayısı; DELAY SCALE fabrika değeri (meter) ve frame hızı; SELECTED CHANNEL VIEW'dan açılan sekme (8ch); ms ölçeğinde SELECTED CHANNEL VIEW alanının görünümü.
- **LR-MONO (`lrMono.ts`, `meter.ts`):** MONO'da L+R toplamının zayıflatılıp zayıflatılmadığı (şu an genlik toplamı).
- **EQ (`eq.ts`, `EqWindow.tsx`):** Frekans/Q adımı (1/12 oktav ızgarası) ve GAIN/ATT adımı (0.5 dB); 1ch'de ATT ve HPF knob'unun hangi multifunction sırasına katıldığı (şu an iki sıraya da); HA HPF göstergesi (harici head amp yok, 80.0 sabit); ızgara sekmelerinde ST IN'in çift başına tek hücre olması; OVERVIEW'dan 8ch açılması; DEFAULT onay metni.
- **DYNAMICS (`dynamics.ts`):** DUCKING ve EXPANDER fabrika değerleri; tip değişince değerlerin sıfırlanması (şu an tipin kendi değerleri yüklenir); RATIO ara adımları; zaman knob'larının adım tablosu ve saniye gösterimi; GATE RANGE'in −∞'dan önceki son adımı (−72); giriş Dyn1 OUTGAIN alt sınırı (RM s.299'da "+8" yazıyor, +18 sayıldı); KEY IN CUE'nun yalnızca GATE/DUCKING'de olması; grafikte DUCKING/COMPANDER/DE-ESSER şekli ve soft knee genişliği; çıkış kanallarında KEY IN bloğunun hangi kanalları içerdiği.
- **USER DEFINED knob'ları (`Sections.tsx`):** A-C'nin fabrikada NO ASSIGN olması.
- **LIBRARY (`library.ts`, `LibraryWindow.tsx`):** kanal kütüphanesi numaralandırması (000-199); kanal kaydının hangi parametreleri tuttuğu (ad/renk/ikon/patch hariç tahmin); başlık uzunluğu (16); STORE/CLEAR onay metinleri; pencere açılınca vurgunun 001/000'da başlaması.
- **MONITOR (`monitor.ts`, `MonitorScreen.tsx`, `MonitorWindows.tsx`):** Dimmer ve trim adımları/aralıkları; oscillator frekans, WIDTH ve INTERVAL aralıkları; fader tipi knob adımı (8 adım); ekran knob'larının multifunction sütun eşlemesi (şu an herhangi bir knob); MONITOR OUT düğmesinin birden fazla portta ilkini göstermesi; talkback PORT SELECT kategorileri; KEY IN CUE'nun sekme değişince iptali; CUE metresine basınca METER ekranına geçilip geçilmediği.
- **METER (`meter.ts`, `MeterScreen.tsx`):** Ölçüm noktası başlangıç değerleri (PRE D.GAIN, POST ON; ekran görüntüsünden); RTA başlangıç değerleri; ST IN grubunun L/R metre çifti; çıkış ekranında CUE/MONITOR fader'ının gösterdiği değer.
- **DCA ROLL-OUT (`rollOut.ts`, `Blocks.tsx`, `ChannelStrip.tsx`):** Blok A ve LEFT fabrika değeri; DCA SEL'inin roll-out'ta yanması mı yanıp sönmesi mi; roll-out bloğundaki bank tuşuna basınca ne olduğu (şu an hiçbir şey); roll-out'un pencereyi hiç açmadan da SEL ile çalışması.
- **MIX MINUS (`MixMinusWindow.tsx`, `ChJobMenu.tsx`):** CH JOB'dan açılınca seçili kanalın baştan seçili gelmesi; OK'den sonra pencerenin kapanması; açılışta hedef bus'ın boş olması.
- **RECALL SAFE (`recallSafe.ts`):** Tekli parametre açılınca ALL'un sönmesi; WITH MIX/MATRIX SEND'in fabrika değeri (açık) ve ALL'dan bağımsız olması; FADER BANK SELECT A/B/C fabrika değeri (açık); APPLY TO ALL açılış durumu; SET ALL/CLEAR ALL'un DCA'ları etkileyip etkilemediği (şu an etkilemiyor); OUTPUT PATCH global'inin hangi çıkış butonlarını yaktığı; PARTIAL'ın SAFE kapalıyken yanıp yanmadığı (şu an yanmıyor); GLOBAL RECALL SAFE penceresinin görünümü (kılavuzda resmi yok).
- **COPY/MOVE/DEFAULT (`chsort.ts` başı):** Kılavuz kapsamı saymıyor. Tahmin: COPY ad/renk/ikon dahil her kanal parametresini kopyalar ama patch'leri (input patch, INSERT IN, insert/direct out portları) kopyalamaz; MOVE patch'ler ve link üyeliği dahil her şeyi taşır; DEFAULT patch'e ve link'e dokunmaz. COPY sonrası seçim kalır, MOVE sonrası temizlenir. COPY TARGET butonları açılışta ikisi de açık. Mono kaynak ST IN'e kopyalanınca iki tarafa da yazılır.
- **VIRTUAL RACK (`rack.ts`, `RackScreen.tsx`):** GEQ 9-16 fabrika modülü; GEQ ON fabrika ve yeni takma durumu; COMP/EQ601/OPENDECK/M.BAND giriş sayıları; seri efekt adlarındaki ok ("Rev->Chorus"); çıkış CH SELECT'inde ST IN kategorisi; birden fazla çıkış hedefinde düğmenin ilkini göstermesi; U76'nın altı doluyken; otomikser patch düğmeleri; açılan ilk sekme (GEQ 1-8); Dugan logosu yerine yazı.
- **EFFECT (`effect.ts`, `effectData.ts`):** Bütün parametre varsayılanları (kılavuzda yok; preset 1-27'nin değerleri bilinmiyor; M.BAND COMP RM s.140 görüntüsünden); knob adımları (ince adım = gösterilen basamak, normal ≈ aralığın 1/128'i, geometrikte 1/24 oktav); knob yerleşimi (M.BAND COMP dışında Data List sırası); seri tip başlıkları ("Rev->Chorus"); TEMPO aralığı (20-300) ve başlangıcı (120); MIX BAL. başlangıcı (%100); oran listeleri (dinamik RATIOS); NOTE değerlerinin kesirle gösterilmesi (konsolda nota simgesi); FREEZE "… SMP" adları; rack değişince efekt cue'sunun kapanması; EFFECT TYPE penceresinin seçimden sonra açık kalması; DEFAULT onay metni.
- **Preset'ler (`libraryPresets.ts`):** EQ preset'lerinde listede olmayan EQ ON/TYPE/ATT/HPF başlangıç değerinde; çıkış EQ'nun 3 preset'i (adlar ve değerler Data List'te yok).
- **PEQ (`peq.ts`, `PeqEditWindow.tsx`):** Aralıklar (kanal EQ'sununkiler kullanıldı); BYPASS ve HPF/LPF/notch ON başlangıçları (kapalı); multifunction sütun eşlemesi (bantlar 1-3 ve 5-7; HPF 2, LPF 6; notch 1-2, 4-5, 7-8); PEQ preset 000'ın adı.
- **PREMIUM (`premium.ts`, `PremiumEditWindow.tsx`):** Dynamic EQ dışındaki bütün başlangıç değerleri (ekran görüntüsündeki knob konumlarından); Portico5033'ün ikinci knob grubu (MF/HMF/HF sırası); pencere açılınca ilk grubun ilk knob'unun seçili gelmesi; ASSIST'in fabrikada açık olması ve pencereler arası ortak tutulması; multifunction knob erişim alanının görünümü (görüntüler kırpık); Dynamic EQ RATIO ara adımları; Buss Comp 369 threshold gösteriminin INPUT ADJUST'la hangi yönde kaydığı; kütüphane 000'ın her tipe çağrılması ve kütüphane başlığı; bir tipin kaydının yalnızca aynı tipe çağrılması; aynı modül farklı DUAL/STEREO takılınca değerlerin sıfırlanması; rack değişince cue'nun kapanması; DEFAULT onay metni.
- **USER SETUP (`userSetup.ts`, `UserSetupWindow.tsx`, `userKeys.ts`, `userKnobs.ts`):** Fabrika değerleri ekran görüntülerinden: bank A tuşları (RM s.197; TAP TEMPO'nun parametre 2'si WITH POPUP sayıldı), knob A-C BRIGHTNESS LAMP/PANEL/NAME (s.203), PREFERENCE (s.195 "for Guest" sayfası; RECALL CONFIRMATION kapalı, STORE açık); yeni işlev seçilince ilk parametrelerin seçilmesi; atama penceresinde multifunction knob'ların çerçeveli sütunu kaydırması; MIX/MATRIX ON FADER'ın hangi bus'ı açtığı; LAST DCA SEL; WITH CUE'nun cue'yu nasıl açıp kapattığı; ALT'ta send knob'u çevirince PRE/POST yönü; CUE trim ve monitor dimmer aralıkları; tap tempo ortalaması; fader bank snapshot'ın Centralogic'i de tutması; [FADER BANK]▶[SEL] LINK'te bankta seçilmiş kanal yoksa seçimin kalması; knob'a basınca açılan pencereler (GAIN/PAN/SEND için pencere açılmıyor); fader assign select penceresinin görünümü; CLEAR ALL onay metinleri.
- **SCENE (`scene.ts`, `globalPaste.ts`, `SceneListScreen.tsx`):** Sahnenin hangi parçaları tuttuğu (Dante INPUT PATCH ve Rio OUTPUT PATCH sahne dışı sayıldı; I/O cihaz head amp'ları sahnede); FIELDS eşlemesi (ör. phase/GC → HA, lrMono yalnızca ALL); rack'in A veya B Recall Safe'i açıksa bütün rack'in korunması; SCENE alanındaki başlığın seçili numaranın sahnesi olması; STORE penceresinin varsayılan başlık/yorumu (yüklü sahneninki); onay metinleri; panel UNDO tuşunun önce RECALL UNDO yapması; sıralamada boş numaraların gizlenmesi; INSERT'te korumalı sahnelerin de kayması; liste satırlarının yerleşimi (seçili 6. satır); FOCUS göstergelerinin kuralları ve WITH SEND'in sönük başlaması; FOCUS penceresindeki FOCUS düğmesinin kanal düzeyinde olması; GPI OUT port sayısı (5); fade adımı (0.5, ince 0.1) ve fader'ın adım uzayında doğrusal gitmesi; GLOBAL PASTE OUTPUT sekmesinin düğme yerleşimi (görüntü yok), başlangıç seçimi, korumalı sahnelerin atlanması, PASTE'in anında bitmesi.
- **AUTOMIXER (`automix.ts`, `AutomixerWindow.tsx`):** Yeni takılınca kanalların başlangıç durumu (group a, auto, weight 0, preset auto programlanmamış); group düğmesinin a→b→c dönmesi; preset düğmesinin ilk basışta programlayıp sonra modu gezmesi; weight adımı (1.0, ince 0.1) ve multifunction sütun eşlemesi; override düğmesinin "on" yazması; reset'in onay sorması; automixer kanal k'nin rack portu (L/R sırası); kanal adı alanının kaynağı.
- **GEQ (`geq.ts`, `GeqEditWindow.tsx`):** Kazanç adımı (0.5 dB); LINK'e basınca bağın kalkması; boş rack sekmesinin soluk olması; GEQ preset 000'ın adı ve tipi ("Initial Data", 31BandGEQ).
- **DCA/MUTE:**
  - Dimmer aralığı ve adımı (`groups.ts`).
  - Grup adı uzunluğu (`GroupAssignWindow.tsx`).
  - DCA üye listesinde görünen satır sayısı (`Overview.tsx`).
  - DCA şerit metresinin ne gösterdiği (`meters.ts`).
  - DCA fader fabrika konumu.
- **Dante ve Rio (`dante.ts`, `DanteWindows.tsx`):**
  - Rio çıkış adlandırması ve fabrika çıkış patch'i.
  - "Y001-001" biçimi.
  - PORT SELECT kategori adları.
  - AUTO SETUP onay metni.
- **Ekran ayrıntıları:**
  - OUTPUT PORT "SLOT ▸" sayfaları (`patch.ts`).
  - SHIFT LOCK sembolleri (`Keyboard.tsx`).
- **Ses ve metre:**
  - (9., 5.1) Mono kanalın PFL/AFL cue'sunun iki tarafa 0 dB gitmesi; MONITOR kaynağı MONO'nun L ve R'ye gitmesi; DEFINE'da mono bus'ların iki tarafa, stereo çiftlerin kendi tarafına gitmesi; MONO MONITOR = (L+R)/2; MONITOR OUT C'nin cue sırasında susması (`monitorPath.ts`).
  - (9., 4. adım) Mute group'ların (ve dimmer'ın) PRE send'leri de kesmesi (`signalPath.ts preSendMute`). STEREO MIX/MATRIX çiftinde BAL'ın yeri ve etkisi (`outputLevel`). Çıkış kanalı ON'unun PRE FADER matrix send'ini kesmemesi (diyagramda bağ yok). FIXED STEREO çiftin POST PAN'ı (ST IN BALANCE'ta tarafların ayrı kalması).
  - (9.) STEREO BAL yasası: ST IN BALANCE eğrisi (RM s.36) kullanıldı, ortada her taraf −3 dB (`stereo.ts balanceGain`). Gerçek konsolda master BAL ortada 0 dB olabilir.
  - (9.) Çıkış metrelerinin (panel metre bölümü, METER kutusu, master şeridi) METER ekranındaki çıkış ölçüm noktasını izlemesi (OM s.15 metre bölümü için yazıyor; METER kutusu için yazmıyor). Çıkış kanalının OVER/Σ lambası: herhangi bir noktada 0 dBFS. Metre bölümü LED renkleri (yeşil, OVER kırmızı).
  - (9.) Bus'larda kırpma yok (konsol iç çözünürlüğü); OVER 0 dBFS'te yanar.
  - `channels.json` refGain değerleri ve line check gain'leri (`lineCheck.ts`).
  - Giriş ölçüm noktası fabrika değeri (PRE FADER).
  - Metre düşüşü (30 dB/sn) ve OVER tutma süresi (0,5 sn) (`source.ts`).
- **Diğer:**
  - Kanal adı uzunluğu (8) ve sample name'ler (`icons.ts`).
  - Dijital gain adımı.
  - CSR adımı (`params.ts`).

- **7. oturum (`userSetup.ts`, `userLevel.ts`, `UserWindows.tsx`, `systemSetup.ts`, `SystemWindows.tsx`):** "PASSWORD MISMATCH" metni; SETUP'taki "Now, some operations are restricted." metni; şifrenin `*` ile gösterilmesi; CREATE/SAVE KEY onay metinleri; ekran altı mesajının süresi (3 sn); User için durum etiketi "USER"; otomikserin GEQ RACK 1 iznine bağlı olması; ALL dosyasının izinli parçalarının yüklenip yüklenmediği (şimdi FILE LOAD'un hepsi gerekiyor); LOAD'da oturumun korunması; SYSTEM SETUP düğmelerinin pencereyi hiç açmaması; NETWORK'te Guest/User OK davranışı; AUTHORIZATION penceresinin görünüşü; DATE/TIME yıl aralığı (2000-2099) ve biçimlerin fabrika değeri; parlaklık aralığı (1-10) ve fabrika değerleri; NETWORK knob'larının hangi multifunction knob'a düştüğü; WORD CLOCK durum ışıkları (başka kaynak seçilince) ve Dante MASTER göstergesi; CASCADE OUT port'unun OUTPUT PORT patch'iyle ilişkisi, MIDI çakışma diyaloğu, PORT SELECT'te kullanılan portun gösterimi. WORD CLOCK ve CASCADE pencereleri her kullanıcıya açılır, seçimler MIXER SETUP iznine bağlı. MIDI SETUP fabrika değerleri (RM s.166 görüntüsü), MIDI port düğmesinde SLOT1/NONE yazısı; GPI LATCH ve polarite fabrika değeri, GPI IN/OUT SETUP penceresindeki "USER DEFINED KEY [BANK A : No.1]" yardım metni (iki görüntüde de böyle), FADER START'ta [SEL]'e ikinci basışın seçimi kaldırması, eşik knob adımı.

- **7. oturum, ikinci yarı:** PROGRAM CHANGE ve CONTROL CHANGE başlangıç listeleri (yalnızca ilk satırlar görüntüde); CC tablosundaki adı basılmamış "LCR" modu; CC sabit satırları 96-101 adları; PC olaylarının satır yazısı; DANTE SETUP: SYSTEM/SYNC ışıkları, APPLY onay metni, SUPPORTED DEVICE listesinin tamamı ve CL/QL/XMV kanal sayıları, DVS/MANUAL INPUT/OUTPUT aralığı (0-64), REMOTE HA onay metinleri, aynı UNIT ID'nin reddedilmesi (konsol takıp DUPLICATE gösteriyor olabilir), fabrika REMOTE HA #1 = Rio WITH RECALL; RECORDER GAIN aralığı (-96…+24) ve fabrika değerleri, USB yokken transport'un tepkisi; HELP penceresinin görünüşü; EXTERNAL HA kazanç/HPF aralıkları ve fabrika değerleri, AD8HR'de SLOT yarıları; patch onayı metinleri ve STEAL tanımı (bağlantı kaldırmak sormaz); Dante kütüphanesi 000 içeriği; SURROUND'da aynı kanalın iki MIX'e verilebilmesi, onay metni; surround pan başlangıç değerleri (C/C, DIV 0, LFE −∞), LFE knob adımı, SURROUND PAN 1ch'te multifunction 1-4 eşlemesi, SCV'deki surround knob'larının dokununca davranışı.

## 11. Bilinen eksikler ve yarım işler

- **Ses yolu (9. oturum sonu):**
  - (4. adım sonu) MIX/MATRIX çalışıyor; ama yalnızca MIX TO ST açıksa STEREO üzerinden duyulur, MATRIX ve MIX çıkışları hoparlörler gelene kadar (5. adım) yalnızca metrede ve Rio jaklarında. STEREO MIX/MATRIX çiftinin BAL'ı uygulanmıyor (alan yok). DCA MUTE TARGET dışındaki send kuralları (mute group'un PRE send'leri kesmesi) tahmin. Surround modu send'lerde yok. SENDS ON FADER sırasındaki MIX fader'ı = send seviyesi zaten modelde (send.level).
  - (3. adım sonu) Çıkış portları ve Rio jakları sinyal taşıyor ama duyulmuyor (hoparlörler 5. adımda); konsolda jak metresi yok (RM s.156-157). Insert kuralı yalnızca "geçer / keser" (insert.ts insertPasses): rack'ten geri dönen sinyal işlenmeden aynen geçer, dış cihaza (Dante/OMNI) giden insert döngüsü kesilir.
  - (5.1 sonu) CUE ve MONITOR çalışıyor; MONITOR DELAY, KEY IN CUE ve EFFECT/PREMIUM CUE sinyali yok. Oscillator ve talkback 11. oturumda geldi. PHONES LEVEL knob'u 10. oturumda geldi (site kutusunda). Surround monitör yok.
  - (5.2 sonu) Sanal sahne çalışıyor. Eksikler: dinle butonu (5.3); Rio'nun AES/EBU çıkışları (17-24) ve konsolun DIGITAL OUT'u sahneye bağlanmaz; hoparlörde seviye ya da LIMIT lambası yok (yalnızca SIGNAL); kablolar hoparlör kartlarının üstünden geçer (zemin altına çizilmez).
  - INPUT DELAY ve OUTPUT PORT DELAY sesi geciktirmiyor (karar 54: kapsam dışı). HPF/EQ ATT dahil işlemciler ses işlemiyor (plan §4.2, karar 49).
  - Surround modu ses yolunda yok, bus'lar hep STEREO/MONO (karar 55: kapsam dışı).
  - CUE metreleri ve MIX/MATRIX metreleri boş.
- **SENDS ON FADER:**
  - ~~SEND LEVEL knob'una basınca açılan pencere~~ (12. oturumda yapıldı).
  - V1.7 GAIN/PAN/ASSIGN davranışı yok (RM s.208).
  - USER DEFINED key ataması yok.
- **BUS SETUP:**
  - ~~PAN LINK'in etkisi yok~~ (eski not: 9. oturumdan beri ses yolunda çalışıyor, `signalPath.ts`).
  - VARI PRE EQ ile PRE FADER farkı ses yoluyla gelecek.
  - SURROUND SETUP yok.
- **TO STEREO/MONO:**
  - ~~ST IN'in PAN modundaki ayrı L/R pan~~ (12. oturumda SELECTED CHANNEL knob'u için yapıldı; Block A'da L/R şeritleri zaten ayrıydı).
  - Birden fazla kanalı aynı anda seçme yok (RM s.34).
- **INSERT:**
  - Sınır aşılınca geçersiz portların üstü çizilmiyor.
  - ~~Rack'teki efektin ikonu yok~~ (12. oturum: VIRTUAL RACK, EFFECT EDIT, EFFECT TYPE'ta var; INSERT penceresinde hâlâ yok).
  - CH SELECT'te INSERT OUT kategorileri yok.
  - Surround modu yok.
- **DCA ROLL-OUT:** OVERVIEW ekranı roll-out'u göstermiyor (Centralogic'e açılınca ekranın da üyeleri göstermesi gerekebilir; kılavuzda yazmıyor). GEQ fader kontrolüyle ilgili NOTE, GEQ gelince.
- **RECALL SAFE:** Artık scene recall'da çalışıyor. OVERVIEW'da recall safe göstergesi yok.
- **COPY/MOVE/DEFAULT:** Link grubundaki bir kanala kopyalanınca değişiklik CH LINK kuralıyla gruptaki diğer kanallara da yayılır (store'daki withLinks); gerçek konsolda böyle mi, bilinmiyor.

  Ayrıca eksik:
  - Mute group'un USER DEFINED key ataması.
  - DCA MUTE TARGET'ın send'lere etkisi.
- **CH LINK:**
  - SEL basılıyken link'i geçici kaldırma fareyle yapılamıyor (tek işaretçi).
  - HA'nın +48V'yi de bağlayıp bağlamadığı belirsiz; şu an yalnızca gain bağlı.
- **EQ/DYNAMICS:** Ses işlemez (plan §4.2). RTA spektrumu çizilmez (ON/HOLD yalnızca yanar). GR metresi boş; IN/OUT yalnızca giriş kanallarında hareket eder (çıkış metreleri 2. adımda). KEY IN CUE cue çıkışına bağlı değil (MONITOR ile). Eski pencerelerin knob'ları kendi çevirme işlevini kaydetmiyor; TOUCH AND TURN onları knob kimliğindeki `@n` sütunuyla multifunction yolundan çevirir. Yeni bir knob eklerken kimliğe satır içi sütunu (`ad@n`) koy ya da `knobFocus`'a turn işlevi ver; aksi halde D knob'u yanlış knob'u çevirir (4. oturumda OUTPUT PORT, TO STEREO ızgarası ve Rio'da bu hata bulundu ve düzeltildi).
- **VIRTUAL RACK:** AUTOMIXER sesi işlemez ve sinyal geçirmez (6. adımda sessiz), metreleri ve level göstergesi boş. PREMIUM RACK: Dynamic EQ SIDECHAIN CUE yalnızca yanar; DUAL kutuya basınca hep A açılır. Rack IN/OUT metreleri 6. adımda gerçek oldu (VIRTUAL RACK, EFFECT EDIT); GEQ/PEQ/Premium düzenleme pencerelerinin kendi metreleri hâlâ boş; RTA çizilmez. Efekt ikonları gerçek grafik değil, tipin ilk harfleri.
- ~~**Ekranlar:** Henüz yalnızca başlıkla açılanlar~~ (eski not: SCENE LIST, RECORDER, HELP ve SETUP pencereleri 6.-7. oturumda yapıldı).
- **Tarayıcı:** Firefox'ta ses denenmedi.
- **MONITOR/METER:** RTA boş. (Monitor/cue 5. adımda, oscillator ve talkback 11. oturumda geldi; MONITOR ekranının metreleri 11. oturumda bağlandı.) MONITOR FADER'ın Centralogic STEREO bankından kontrolü ve FADER ASSIGN (USER SETUP) yok. Surround modu yok. [CUE]→[SEL] LINK (USER SETUP) yok.
- **LIBRARY:** Çıkış EQ preset'leri düz. Kanal kütüphanesi recall safe'e bakmıyor.
- **SCENE:** ~~CUSTOM FADER BANK'ın sahnede saklanması~~ (12. oturum). GPI OUT/PLAYBACK LINK etkisi (donanım), PREVIEW'un bazı kısıtları yok (§7 madde 12). [SEL] basılıyken recall ve INC+DEC fareyle yapılamıyor (§9 madde 2b). Sahneler sayfa yenilenince kaybolur; SETUP → SAVE/LOAD ile dosyaya kaydedilip yüklenir.
- **USER LEVEL (7. oturum):**
  - Kısıt, durum değişikliği üzerinden denetleniyor; düğmeler soluklaşmıyor (gerçek konsolda kısıtlı düğmelerin görünüşü doğrulanmadı).
  - Efekt rack'inde MIDI CLK ve FREEZE PLAY/REC'in kısıttan muaf olması (RM s.194) uygulanmadı.
  - USB'den anahtarla giriş, başka konsolda yapılmış anahtar için Administrator şifresi sorulması (RM s.192), açılışta şifre sorulup iptal edilince Guest'e düşme (RM s.191) yok.
  - DANTE SETUP kısıtı DANTE INPUT/OUTPUT patch'ini ve cihaz listesini kapsıyor; CONSOLE ID, LATENCY vb. DANTE SETUP penceresiyle gelecek.
- **CONSOLE LOCK:** Ekran parlaklığı (SCREEN) ve diğer parlaklık değerleri tutuluyor ama ekrana/LED'lere etki etmiyor.
- **7. oturum, ikinci yarı:**
  - MIDI/GPI: MIDI mesajı gönderilmez/alınmaz; program change listesi bir sahneyi çağırmaz (cihaz yok). FADER START tetik sinyali üretmez.
  - DANTE SETUP: REFRESH bir şey yapmaz (ağ değişmez); CONSOLE ID/SECONDARY PORT değişince "30 saniye ses kesilmesi" yok. REMOTE HA ASSIGN'da olmayan bir Rio'nun HA'sının konsoldan değiştirilememesi uygulanmadı (kılavuzda net değil).
  - RECORDER: CUE düğmeleri cue sistemine bağlı değil; metreler boş (ses yolu 2. adımda).
  - EXTERNAL HA: harici HA'ya patch'li kanalın GAIN/PATCH penceresinden kontrolü (RM s.164) yok.
  - USER DEFINED key'lerin HELP, RECORDER transport ve Nuendo atamaları bir şey yapmaz.
