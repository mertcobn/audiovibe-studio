# CL5 Demo Learning

Yamaha CL5 konsolunun routing mantığını tarayıcıda, gerçek konsolun önündeymiş gibi öğreten bir web sitesi. Site gerçek ses sinyali akıtır: kullanıcı kurduğu routing'in çalışıp çalışmadığını duyarak test eder.

> **audiovibe studio içinde (9 Aralık 2026):** Bu klasör `mertcobn/CL5_Web` (main 6c72fd6) deposunun taşınmış hâlidir. Kılavuzlar (`docs/manuals/`) burada yok, CL5_Web deposunda kalır. Sesler `apps/web/public/cl5/audio/` altındadır (`vite.config.ts` `publicDir`). Panelin kullandığı yüz `src/device.ts`. Komutlar: `pnpm --filter @audiovibe/cl5 dev|test|build`.

Tam plan: `docs/plan.md`. Her oturumun başında oku. Ardından `docs/handoff.md`'yi oku: önceki oturumların ne yaptığı, kararlar, sıradaki işler ve yapılmayacaklar orada. Oturum sonunda onu güncelle. Plandaki **Karar** maddeleri bağlayıcıdır. **Öneri** maddeleri uygulanabilir ama Mert onaylamadıysa önemli bir yön değişikliği yapmadan önce sor. **Açık** maddeler için kendi başına karar verme, Mert'e sor.

Kılavuzlar: `docs/manuals/` (Owner's Manual e0 ve Reference Manual d1, V3.1). Hedef sürüm Owner's Manual (e0). Reference Manual yalnızca parametre ayrıntıları için kullanılır.

## Temel ilkeler

1. **Birebir aynı konsol.** Arayüz ve davranış CL5 ile birebir aynıdır. Bütün işlemciler sesi gerçekten işler (Mert, 10 Aralık 2026: "tüm ses işlemcilerini yap"): giriş/çıkış EQ'su, HPF, ATT, dinamikler, INPUT DELAY, OUTPUT PORT DELAY, MONITOR DELAY, head amp HPF ve GC, GEQ/PEQ, efekt rack'lerinin 54 tipi, Premium Rack ve Automixer (durum listesi `docs/cl5-ses-isleme-durumu.md` deponun kökünde). Kılavuzda eğrisi verilmeyen yerler `TODO(verify)` ile işaretli. Surround ses yolu ve recorder yoktur (kapsam dışı). Yanlış patch yapan duymaz, doğru yapan duyar. Bir davranışın "mantıklı" olup olmadığı tartışılmaz: kılavuzda ve gerçek konsolda nasılsa birebir öyle yapılır (Mert'in kararı). Mert'e "mantıklı mı?" diye sorma, kılavuzdan sayfa numarasıyla doğrula.
2. **Sandbox.** Görev, ders, ipucu, tur, yardım paneli yok. Konsol fabrika durumunda (Scene 000) açılır; üstüne bir "line check" uygulanmıştır: CH1-26 kaynak parçalarının adlarını ve ikonlarını taşır, Rio gain'leri düşük bir başlangıç seviyesindedir, fader'ları ve STEREO master 0 dB'dedir (`src/model/lineCheck.ts`). Bu yüzden sahne "E" (edited) gösterir.
3. **Ekstralar.** Konsolun kendisine hiçbir şey eklenmez (kanal şeritlerindeki "bas-dinle" butonu Mert'in kararıyla 6 Ekim 2026'da kaldırıldı). Bir şeyi dinlemek için gerçekteki gibi bir mix'i sahnedeki bir hoparlöre ya da FOH'taki **TONMEISTER IEM**'e gönderirsin. Sahne, hoparlörler, kablolar, dinle anahtarları ve PHONES/Sahne seçimi Plan 3b'den beri panelindir (audiovibe studio); ses motoru (kaynak, Rio girişleri, bilgisayar hoparlörü) `packages/engine`'dedir, CL5 mix worklet'ini onun bağlamında kurar. Konsolun parçası sayılmayan bir de **source player** vardır: yalnız CL5'in kendi sayfasında, soldaki ızgaranın altında (panelde alt çubuktaki oynatıcı onun yerini tutar). Site kutusu ve ABOUT kaldırıldı (Mert, Plan 4, 9 Aralık 2026): PHONES LEVEL ve TALKBACK LEVEL yok (Mert, 26 Aralık 2026: ses düğmesi oynatıcıda var; ön kenar şeridi kaldırıldı): PHONES tam açık, TALKBACK jakı 0 dB çalar, eski dosyalardaki değerleri okunmaz (`src/model/frontPanel.ts`). Knob'lar: sonsuz encoder'ların sınırı ve skalası yoktur, çizgileri elle döner; MONITOR LEVEL sınırlı pot'tur (skala, uç durdurucu; `Encoder` `pot`). MONITOR LEVEL MONITOR OUT'ta MONITOR FADER ile seri, PHONES LEVEL LINK açıkken PHONES'ta da çalışır (RM s.103). Bilgisayarın mikrofonu TALKBACK jakına takılı mikrofon sayılır (Mert'in kararı; tarayıcı izni talkback ilk açılınca istenir). Bunların dışında fiziksel konsolda yapılamayan hiçbir kolaylık eklenmez; Mert böyle bir şey isterse bile önce bunun gerçekte mümkün olmadığını söyle. Örnek: dokunmatik ekrandaki knob'lar fareyle sürüklenmez, dokunulup multifunction knob ile çevrilir.
4. **Cihaz.** Yalnızca masaüstü ve dizüstü. Mobil destek yok.
5. **Dil.** Arayüz metinleri İngilizce, konsoldaki gibi.
6. **Kaydetme.** Hesap ve sunucu yok. Durum, sürüm numaralı JSON dosyası olarak indirilir ve yüklenir.
7. **Marka.** Yamaha logosu kullanılır (Mert, 7 Ekim 2026): kendi çizimimiz, Yamaha'nın görsellerini kopyalama. Repo özel kalır.

## Mimari

1. `src/model/`: Saf TypeScript. Konsolun tüm durumu (patch tabloları, kanal ve bus parametreleri). UI ve sesten bağımsız. Testlerin çoğu burada.
2. `src/audio/`: Model durumundan Web Audio grafiğini kurar. Esas belge: Owner's Manual sonundaki Block Diagram.
3. `src/ui/`: React bileşenleri. Üst panel ve dokunmatik ekran aynı model üzerinde çalışır.
4. `public/audio/`: `ch01.m4a` ile `ch26.m4a` arası dosyalar (Cambridge MT multitrack, mono, 44.1 kHz, hepsi aynı uzunlukta) ve `channels.json` (Rio girişi, ad, referans gain).

Teknolojiler: Vite, React, TypeScript, Zustand, Web Audio API (gerekirse AudioWorklet), Vitest. Yayın: Vercel.

## Üst panelin çizimi (26 Aralık 2026)

PM7 yöntemi: her parça Yamaha'nın fotoğraflarından ölçülür (proje dosyalarında `cl5-aci/`; dik panel ön fotoğraftan, fader masası üst fotoğraftan), tamamı SVG, depoda fotoğraf yok.
- Bakış (Mert, 26 Aralık 2026: "kafası bize kalksın"): fader masası düz ölçülerle yazılır, sonra bütünü menteşeden (`HINGE_Y`) `SLANT` 0,72 ile kısalır (`Console.tsx` `.deck`, `Body.tsx` masa grubu); masadaki knob'lar ayakta (`STAND`). Masa dışındaki eğri ve renk durakları `seen()` ile taşınır, `flat()` tersi.
- Tuval 2706×1310. Ölçüler `src/ui/panel/geo.ts`: masa için `dx`/`dy`/`d` üst fotoğrafın pikselini tuvale çevirir, `stripTransform` düz çizilen şeridi eğimine oturtur; dik panel tuval pikseliyle yazılır (`ux`).
- Kımıldamayan her şey `panel/Body.tsx`'te (bir kez çizilir), oynayanlar `panel/controls.tsx`'te (`Key`, `Encoder` `look`, `Fader`), renkler `console.css`'te. YAMAHA ve CL5 yazısı `panel/logos.ts`.
- Dokunmatik ekran gerçek oranında 499×366; içi 840×628 çizilip küçültülür (tam ekran ve yakınlaştırma sekmede).
- İsim ekranı RM s.40 ve s.199: knob işlevi, değeri, ad, kanal + seviye; PREFERENCE'taki NAME DISPLAY (ENCODER INFO / NAME ONLY / GR METER) çalışır. SENDS ON FADER'da send kapalıyken koyu. Boş değerler: `knobInfo.ts` DYN eşikleri, delay, ATT; GR METER skalası `TODO(verify)`.
- Tarayıcı betikleri sınıf adlarına bağlı (`.strip`, `.key-sel`, `.sel-box`, `.bank-key`, `.nd-name`…); değiştirme.

## Arka panelin çizimi (1 Ocak 2027)

Yamaha'nın arka fotoğrafının pikselleriyle yazıldı (usa.yamaha.com, CL Series ürün sayfası, 3001×1985; kopyası proje dosyalarında `cl5-aci/cl5-arka-yamaha.jpg`, karşılaştırma `cl5-aci/karsilastirma-arka.png`). Tuval 2840×812, sol üst köşesi fotoğrafta (72, 640).
- Tuval boyu değişirse panelin `apps/web/src/domain/catalog.ts` `rear` / `view` ölçüsü de değişir, yoksa sekmede sağdan kesilir (`cl5Canvas.test.ts` yakalar).
- `src/ui/RearPanel.tsx` yerler, `rearParts.tsx` parçalar ve metal tonları, `RearTypePlate.tsx` tip etiketi (3,4 kat büyütülmüş pikselle), `rear.css` yazı renkleri. Kimlikler `cl5r-`; parça ve geçiş adı aynı olursa parça görünmez (testi var).
- Arkadan bakınca 1 sağda: OMNI 8…1, SLOT 3-2-1, MIDI ve WORD CLOCK önce OUT.
- Kablo yalnız OMNI IN/OUT 1-8 ve DIGITAL OUT'a takılır; fiş `@audiovibe/device-kit/ui`'nin `Plug`'ı (öteki mikserlerle aynı).
- Fan etiketinde tellerin kapattığı yazılar fotoğrafta okunmuyor: model numarası eksik, voltaj satırı `TODO(verify)`.

## Sinyal zinciri kararları

1. Sesler Rio girişlerinden gelir (tek başına sayfada sanal Rio3224-D Y001'in 1-26'sı; panelde ağdaki her Rio, `setIoDevices`, port tabanlı kaynak sütunları `src/model/sourceBasis.ts`), fabrikada DANTE 1-26 üzerinden CH 1-26'ya patchlidir. Rio girişlerinin head amp GAIN'i çalışır: dosya, `channels.json`'daki `refGain` ayarında kaydedildiği seviyede çalar, her dB gain bir dB seviye ekler, 0 dBFS'te AD kırpar. DANTE INPUT PATCH ekranı çalışır, bozulursa kanal sessiz kalır.
2. Çıkış iki aşamalıdır: konsol çıkışı OUTPUT PORT ekranında bir porta atanır, Dante çıkışları Rio3224-D'nin output patch'inde fiziksel çıkışlara bağlanır.
3. Hoparlörleri (PA L ve R, SUB L ve R, SIDE FILL L ve R, 4 wedge, 2 stereo IEM ve FOH'ta stereo TONMEISTER IEM) kullanıcı sanal bağlantı panelinde bağlar. Zincirde bir halka eksikse hoparlör sessizdir.
4. Efekt rack'i girişinden kendi tipinin sesini üretir (reverb'ler `src/audio/reverbDsp.ts`, diğerleri `src/audio/fxTypes.ts`; seçim `src/model/rackEffect.ts`); çıkış = giriş × (100 − MIX BAL)% + efekt × MIX BAL% (RM s.141), BYPASS'ta giriş geçer. Efekt sesi mixer'da ayrı bir kaynak sütunudur, bus'lara, portlara, sahneye her sinyal gibi gider. GEQ, PEQ, Premium Rack ve Automixer birimleri kendi çıkış sütununu verir (`src/model/rackProc.ts`, `src/audio/rackDsp.ts`).
5. Hoparlör dinleme (panelde; hesap `packages/engine/src/listen.ts`): açık dinle anahtarları toplanır. PA, sub ve side fill'lerin L'si sola, R'si sağa; wedge'ler ortaya; IEM mixleri stereo. Sub'lar yalnızca bası çalar (aktif sub'ın kendi filtresi, 100 Hz).
6. EQ ve HPF: her giriş kanalı ve her bus mikserde bir düğümdür (`src/model/nodeGraph.ts`): girişini toplar, HPF'den geçirip PRE EQ kolonunu, ATT ve 4 banttan geçirip POST EQ kolonunu verir. PRE EQ noktasından okuyanlar (VARI [PRE EQ] send, PRE EQ direct/insert out) EQ'yu duymaz, sonrasından okuyanlar duyar. Ekrandaki EQ eğrileri aynı filtrelerin yanıtından çizilir.
7. Sinyal yolu gerçek: kanal → TO ST/MONO ve MIX/MATRIX send'leri → bus'lar → çıkış portları → Rio jakları (`src/model/signalPath.ts`, `outputPorts.ts`, `monitorPath.ts`, `src/audio/mixWorklet.ts`). Bilgisayarın hoparlörü panelin anahtarıyla seçilen kaynağı çalar (Mert, 5. adım): **PHONES** (konsolun kulaklık çıkışı : MONITOR kaynağı, cue açıkken cue; açılışta bu) ya da **Sahne** (dinle anahtarı açık hoparlörler; jak sinyalleri `src/model/jacks.ts`).

## Yapım sırası

1. Komple arayüz kabuğu (ses yok)
2. Ses motoru temeli
3. Patch sistemi
4. Bus, matrix ve gruplar
5. Dinleme ve sanal sahne
6. Rack'ler
7. Kalan fonksiyonlar
8. Cila ve yayın

Her adımın bitti ölçütü `docs/plan.md` Bölüm 9 ve 13.2 madde 11'de. Bir adımı bitti saymadan önce ölçütü kontrol et.

## Çalışma kuralları

1. Her iş ayrı bir dalda yapılır, küçük ve anlamlı commit'lerle.
2. Model katmanındaki her routing kuralı için Vitest testi yaz. Commit'ten önce `npm test` ve `npm run build` çalıştır.
3. Kılavuzdan bir sayı ya da kural kullandığında kod yorumuna sayfa numarasını yaz (ör. `// RM p.23`).
4. Kılavuzda bulunmayan bir değer gerekirse (ör. Scene 000 fader konumları) tahmini değeri tek bir yerde topla, `TODO(verify)` ile işaretle ve Mert'e bildir.
5. Kılavuz PDF'lerini ve telifli ses dosyalarını herkese açık bir yere kopyalama.
6. Mert kod yazmayı yeni öğreniyor. Her oturumun sonunda ne yaptığını ve nasıl test edeceğini sade Türkçe ile özetle.

## Renkler (26 Ara 2026)
Knob kapakları, tuş ışıkları, LED'ler, isim ekranı, kanal renkleri ve gövde tonları Yamaha fotoğraflarından ölçüldü (`console.css`, `Body.tsx`). `--cap` değerleri ölçülen rengin kendisi değildir: üstlerine kapak ışığı (`cl5k-dish`, `cl5k-hollow`) biner, ekrandaki ortalama fotoğrafınkine eşit olsun diye ayarlandılar. Işığı değiştirirsen kapakları yeniden ayarla.
