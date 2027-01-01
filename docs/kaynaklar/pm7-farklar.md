---
cihaz: Yamaha RIVAGE PM7 (CSD-R7)
tur: kılavuz fark listesi
kilavuz: 50923541.pdf (OM)
kod: packages/devices/pm7
alindi: proje dosyaları ekipman/yamaha-pm7/kilavuz-farklari.md, 28 Aralık 2026
---

> **Okurken:** Adı geçen görseller yalnız proje dosyalarında, `ekipman/yamaha-pm7/`.

# PM7: kılavuz ve fotoğrafla farklar (26 Aralık 2026)

Kaynaklar: Operation Manual (OM, `50923541.pdf`, resimlerinin çoğu PM10), Yamaha'nın dört CSD-R7 fotoğrafı, `rivage_drawing_CSD-R7.pdf`, blok şema E0, Setup Guide.
Görseller: `denetim-on.png`, `denetim-arka.png` (üstte gerçek, altta site), `denetim-ekranlar.png` (solda kılavuz, sağda site).

## ✅ Denetimde bulunup düzeltilenler
- Ön panel (fotoğraf): knob'lar, fader kafaları, 9-12 tuşları, talkback jakı, ibreli knob'lar, USB yuvaları.
- Ön kenar hiç yoktu (Yamaha çizimi, OM s. 72): PHONES A/B jakları ve LEVEL knob'ları, BRIGHTNESS, kulaklık askısı. PHONES A ve B ayrı ayrı duyulur, B'nin insert'leri de.
- Ön kenarın görünüşü (gerçek bir CSD-R7'nin PHONES panelini önden gösteren satış ilanı fotoğrafı, 30 Aralık 2026): gümüş kulaklık askısı, siyah kablo koruyucular, krom jaklar, siyah vidalar, açık gri-mavi plaka, 0 ve 10'a giden ölçek çizgileri. Havalandırma delikleri ve sol ayak bloğu OM s. 72 ile System Setup Guide s. 26'dan.
- Ön kenarın altı (1 Ocak 2027, Mert'in ekran görüntüsü): yan yanaklar kol dayamada bitiyor, ön yüz altta boşta kalıyor, sol ayak yarıda kesiliyordu. Yanaklar dibe kadar iner, taban ve ayaklar bütün; delikli yüz sağ uçla aynı saç rengi (Yamaha çizimi, ön görünüş).
- Ekran (OM): menü çubuğunun simgeleri, yanan menü, durum lambaları, [E]; METER, MONITOR, DCA/MUTE pencereleri; rack, recorder, Automixer ve plug-in panellerinin renkleri; BUS SETUP'ta N-1 OWNER başlığı (s. 146).
- Dynamics, EQ ve HPF'in fabrika değerleri, knob dönüş aralıkları, COMP260'ın altın knob'ları, eğri renkleri.
- RACK MOUNT > OUTBOARD: dış cihaz insert'i takılır, portları seçilir, ses oradan geçer.
- DIRECT OUT "POST ON", oradaki insert'lerden sonra alınır.
- Recorder'ın şarkıları ve listeleri sayfa yenilenince kalır (bu tarayıcıda).

## ✅ Sonra kapananlar (26 Aralık 2026)
- I/O RACK penceresi ve kart ayarları (OM s. 112-119), görsel `karsilastirma-io-rack.png`.
- USB girişleri DIRECT IN, RTA ve KEY IN'de.
- MIDI program/control change, MTC, MMC, clock, TC IN, FADER START, GPI OUT lambaları; görsel `karsilastirma-midi-gpi.png`.
- Recorder: gerçek WAV/MP3, seçilen sample rate, ID3.

## ⬜ Açık: çalışmayan ya da eksik
- SAVE/LOAD (OM s. 344-353) ve CSV: çizili, çalışmaz. Mikser dosyaları bütün mikserlerde beklemede (Mert, 19 Aralık).
- H3000: 17 program da çalar, ama yalnız 101'in değerleri kılavuzdan. Öbür 16'sı tahmin; Data List (s.14) yalnız adlarını, çevrimiçi kılavuz (s.686) yalnız 101'i verir.
- GPI: tarayıcıda jak olmadığı için dışarı sinyal gitmez, yalnız lambalar gösterir.
- Plug-in SEND dönüşü bir blok (2,7 ms) geç gelir.
- Recorder: kayıt en çok 30 dk; ses motoru 44,1 kHz, daha yüksek sample rate ek ses taşımaz.

## ⬜ Açık: kaynağı bulunamadı, tahmin (kodda TODO(verify))
- Efektlerin, SILK'in, EQ ve dynamics'in tınısı: kendi hesabımız, gerçek cihazla karşılaştırılmadı.
- Ön kenardaki BRIGHTNESS knob'u: Yamaha'nın CSD-R7 çiziminde var, OM s. 72 ve System Setup Guide s. 26 ise yalnız CS-R10 ve CS-R10-S'te gösteriyor. O yeri gösteren fotoğraf bulunamadı; olduğu gibi bırakıldı.
- Ön kenarın havalandırma delikli bölümünün rengi: fotoğraf yalnız plakanın çevresini gösteriyor.
- Çıkış sayaçlarının yeri (kılavuz PM10 gösterir), çıkışların fabrika dynamics türü (COMP260 varsayıldı).
- HOLD, DECAY, KEY IN Q ve RATIO knob'larında ibrenin ara konumları; sönük GT/C2 yazısının parlaklığı.
- Fabrika sahne adı, fabrika çıkış patch'i, LCD kısaltmaları, MONITOR DEFINE'ların fabrika değerleri.
- OUTBOARD'da stereo kanalın ikinci port çifti; recorder'ın GAIN aralığı ve sarma hızı.
- Tam liste: `packages/devices/pm7/CLAUDE.md`.

## Bilerek farklı
- CH 120, MIX 60, MATRIX 24: CSD-R7'nin kılavuzdaki sayıları. Blok şema E0'daki 144/72/36 sonraki yazılımın.
- SURROUND ve Dual Console ilk sürümde yok (plan).
- CUE B sayacı kılavuzdaki gibi çizili; PM7 fotoğrafında yok.
- STEREO A/B'nin renk çubuğu bizde RED; fotoğrafta soluk pembe (`#ffd0cd`).
- Ekran ve LCD aynı değeri gösterir; Yamaha'nın fotoğrafında ikisi birbirini tutmuyor.

## Denetim · 28 Aralık 2026 (değer aralıkları, OM s.106-417 metni)
- Uyumlu: FADE TIME 0,0-60,0 sn, playback OFFSET 0,0-99,0 sn ve 0,1 sn adım (CL5'ten farklı, doğru), Overlay −20…+10 dB, FADER START UPSTROKE −138…+10 dB, GEQ ±15/±12/±6 dB, CSR %0-100.
- Açık: CH PARAMETER GAIN/SILK'te (s.195) stereo kanal GANG düğmesi (analog ve dijital gain farkı korunur). DM7'deki gibi yeni ekran düğmesi gerektirir.
- Not: kılavuz PAD'in +11/+12 dB arasında devreye girdiğini yazar (s.195); sitede PAD'in duyulur bir etkisi yok, kılavuz da etki yazmıyor.
- **28 Aralık gece:** koda dayanmayan sayfalar tarandı. GEQ/PEQ RTA (s.189) ve Alternate (s.372) var. Açık: Virtual Sound Check (s.307-311).
- **28 Aralık son tur:** s.79-98 okundu, var. Açık: giriş kanalı eşleme (CHANNEL PAIRING, s.96-97).

## Ekleme · 28 Aralık 2026 akşam (Mert: yerleşime dokunma, orijinalde kesin olanı ekle)
- **Eklendi, OM s.96-97:** giriş kanalı eşleme. SELECTED CHANNEL VIEW'daki eşleme (kalp) düğmesi CHANNEL PAIRING penceresini açar; LINK TO ile yön (tek/çift ya da çift/tek komşu) seçilir, OK eşler; düğmeye yeniden basmak eşlemeyi kaldırır. Eşin adı düğmenin yanındaki kutuda görünür. Eşli kanallar ayarlarını paylaşır (ad, renk, simge, pan, safe'ler hariç), her taraf stereo bus'ın kendi tarafına gider, denge L kanalın pan'ıyla (`model/links.ts` `pairChannels`, `chSide`; `model/gains.ts`). Yeni eş, düğmeye basılan kanalın ayarlarını alır (tahmin).
- **Eklendi, OM s.195:** GAIN/SILK'te stereo kanal GANG (L kanalın şeridinde). Açıkken A.GAIN ve D.GAIN farkı korunur, kapalıyken her taraf kendinde. Fabrika değeri (açık) tahmin.
- **Açık:** Virtual Sound Check (s.307-311). HY4 RECORDING PATCH (REC OUT, PLAYBACK IN, kanal seçim düğmeleri, ALL, VSC ON) DAW çalma sesini PM7'nin ses motoruna taşımayı gerektiriyor; sitenin DAW kaynağı şu an PM7'ye çalma sesi vermiyor. Yalnız düğme koymak "çalışıyor gibi görünüp çalışmayan" bir şey olurdu, eklenmedi.

## Ekleme · 29-30 Aralık 2026 gece (buradaki pencere yerleşimi, sınır ve CSV tahminleri en alttaki bölümde kapandı; Mert: HY SLOT2, Dante, Rio'lar çalışmıyor)
- **Eklendi, OM s.130-140:** HY SLOT2'nin DEVICE RACK'i (24 yer, DEVICE RACK USAGE), DEVICE SELECT (NO ASSIGN, DEVICE LIST, SUPPORTED DEVICE ve UNIT ID, DVS ve MANUAL klavyeyle), DANTE SETUP (DANTE CONTROLLER ID, SECONDARY PORT ve CANCEL/APPLY, DANTE PATCH BY, BIT, LATENCY, PREFERRED MASTER, durum lambaları), DANTE PATCH (INPUT ve OUTPUT ızgarası; ID OFF ya da DANTE CONTROLLER'da gri), DANTE I/O DEVICE (head amp'lar kanaldan, WITH RECALL, çıkışlar), REFRESH, CLEAR ALL. Ses DANTE PATCH'e göre yönlenir; takılı olmayan Rio duyulmaz.
- **Tahmin (TODO(verify)):** pencerelerin yerleşimi ve renkleri (kılavuzun bu sayfalarının resimleri yok), SUPPORTED DEVICE listesi ve sırası (CL listesinden), fabrika DANTE SETUP değerleri (CL'nin fabrika ekranı), ızgarada satır/sütun yönü, Rio'nun cihaz etiketinin sonundaki MAC.
- **Bilerek:** ağa gelen Rio kendiliğinden takılır (DEVICE LIST'ten takılmış gibi); kasten çıkarılan REFRESH'e kadar takılmaz.
- **Eklendi, OM s.344-353:** SAVE/LOAD (SAVE SELECT'in bütün sekmeleri: ALL, SCENE, INPUT/OUTPUT, PLUG-IN/GEQ, OVERLAY, NAME/ASSIGN, SETUP, dosya adı ve yorum klavyeyle, üzerine yazma sorusu, LOAD sorusu, READ ONLY, DELETE, sıralama) ve CSV FILE EXPORT/IMPORT (kanal adları, renk, simge, giriş patch'i). USB bellek bu bilgisayar (DM7'nin USB1'i gibi). Tahmin: .PM7ALL sitenin kendi biçimi (gerçek biçim yayımlanmamış), CSV sütunları (Data List yok).
- **Eklendi, OM s.387-394:** MAINTENANCE'ta FADER CALIB (MOTOR DRIVE, POSITIONING adımları), TOUCH CALIB (dört çarpı), PORT TRIM (giriş 0,1 dB, çıkış 0,01 dB; aralıklar tahmin), SYSTEM LOG (mesaj türleri, kaydırma, EXPORT LOGS), LICENSE (kılavuzdaki listenin yerine sitenin kullandığı parçalar).
- TWINLANe'de boş M yuvasına basınca RACK SELECT açılır (s.112): RPio622 çevrimdışı kurulur, soluk çizilir, ağa gelene kadar ses vermez (yerleşim TODO(verify)).

## Çevrimiçi kılavuzla karşılaştırma · 31 Aralık 2026 (Mert: "bunları direkt siteden niye bakamıyorsun", "tasarımsal farklılıkları düzelt")
Kaynaklar: **OM26** = Yamaha'nın çevrimiçi kılavuzunun PDF'i (manual.yamaha.com, 1079 sayfa, 11/2026; resimleri tarayıcıyla açılır, sayfa numaraları onundur) ve **DL** = RIVAGE PM Data List (68 s., proje dosyalarında `mikser-kaynaklari/pm7/`). OM26 sonraki yazılımı ve CS-R10/R5/R3'ü de anlatır: yalnız oradan gelen farklar hata sayılmadı.

Düzeltilenler:
- **Dante pencereleri** (OM26 s.300-330): DEVICE RACK, DEVICE SELECT, SUPPORTED DEVICE listesi, DANTE SETUP, DANTE PATCH ızgarası, I/O DEVICE; yer, renk ve yön resimdeki gibi.
- **I/O SELECT** (OM26 s.281-288; eski adıyla RACK SELECT): BLANK, RPio622, RPio222; çevrimdışı rack VIRTUAL yazar.
- **SAVE/LOAD, SAVE SELECT, LOAD SELECT, CSV** (OM26 s.866-894, DL s.57-59): her veri düğmesinin dosyası ve tür kodu, LOAD SELECT'te kaynak ve hedef, CSV'nin sözcükleri.
- **PORT TRIM** (OM26 s.1029; ±1,50 dB, DL) ve **SYSTEM LOG** (OM26 s.1032): pencere, sütunlar, dosya adı.
- **REC FORMAT / RATE** (OM26 s.741): CANCEL ve OK'li pencere.
- **MIDI CONTROL CHANGE** (DL s.43-44): listenin tamamı (surround ve DE-ESSER TYPE hariç).
- **Sınır değerleri** (DL s.63-66): LPF 20 Hz-20 kHz, COMP260 release 6,2-999 ms, KEY IN Q 0,1-10, mute grubu dimmer en çok -3,0 dB, S-GAIN MONO … STEREO … EXP.ST.
- **DELAY COMPENSATION** (OM26 s.290): fabrikada yalnız INPUT INSERTS açık (resimdeki durum).
- **CH JOB menüsü** (OM26 s.596, 601): altı düğme, bu sırayla: DCA GROUP ASSIGN, MUTE GROUP ASSIGN, CH LINK, CH COPY, CH DEFAULT, CH MOVE.
- **CH MOVE sorusu** (s.608): sarı pencere, Yamaha'nın sözleri. **Sahne soruları** (s.788, 793): overlay'li STORE'un sarı uyarısı, UPDATE'in başlığı SCENE STORE CONFIRMATION.
- **MONITOR / CUE** (s.403-412): küçük EQ grafiğinde P işareti ve üç çizgi; DIRECT INPUT sayfasında SET BY SEL ve CLEAR ALL yok.
- **Mute grubu lambaları** (s.590): dimmer -∞ değilse turuncu.

Bakıldı, aynı: SETUP, SYSTEM CONFIG, WORD CLOCK, NETWORK, BUS SETUP, PATCH, OSCILLATOR, TALKBACK, SCENE LIST, SCENE STORE, OVERLAY, USER SETUP, PROGRAM CHANGE, RECORDER, H3000 paneli, RACK MOUNT, DYNAMICS. CH PARAMETER'ın ve plug-in'lerin bütün sayfaları tek tek açılmadı (eski kılavuzun resimlerinden çizilmişlerdi).

Sonraki yazılımın olduğu için eklenmedi: GLOBAL PASTE sekmesi ve grupları, COPY PARAMETER PRESETS, dynamics C/D bankları, FET LIMITER ve DIODE BRIDGE COMP, MIX BALANCE, DCA SENDS ON FADER, NAMES ve AUTO A.G./D.G. ayarları, IMMERSIVE SOUND, WITH SYSTEM SETTINGS, DEVICE SYNC'te ALL ve CLEAR ALL, Dante'de 25-48.

Hâlâ tahmin (iki kaynakta da yok): H3000'in 16 programının değerleri; fabrika DANTE SETUP değerleri ve sonradan gelen cihazların listedeki sırası; CSV sütun başlıkları; SAVE klavyesi penceresi; LOAD'da ilk hedef numara; EXP.ST'nin duyulan etkisi; MONITOR EQ penceresinin resmi; recorder'ın sarma hızı ve GAIN aralığı; CC değerlerinin adımları; efekt, SILK ve EQ tınıları; fabrika sahne adı, çıkış patch'i ve MONITOR DEFINE'lar.

## Kalan eksikler kapandı · 1 Ocak 2027 (Mert: "tüm hepsini planla uygula test et")
- **Dante I/O DEVICE** (OM s.140-141): Rio'nun HPF ve FREQUENCY'si iki yönlü (Rio3224-D2/-D3'ün kendi adımlarıyla), duyulur; REMOTE ONLY Rio'nun panelini kilitler. Eski Rio3224-D'de HPF 80 Hz sabit, FREQUENCY yok: TODO(verify).
- **DEVICE IDENTIFY**: seçili Rio'nun lambaları yanıp söner.
- **SAVE/LOAD ve CSV** (OM s.344-353): MAKE DIR, üst klasör, COPY, PASTE, yeniden adlandırma, yorum. Dosyaların içi tarayıcıda, projenin o PM7'sine ait bellekte durur; LOAD listedeki dosyayı açar. VOLUME NAME "(C:)" bilgisayardan dosya getirir (sitenin yolu, konsolda bellek seçer).
- **CSV** (DL s.57-59): InInsPatch, OutInsPatch, PortRackPatch, RecordingPatch. Sütun başlıkları TODO(verify).
- **Çevrimdışı rack'te kart** (OM s.125-127): VIRTUAL rack'e basınca kendi penceresi açılır; RY, MY, HY CARD SELECT, sol üstteki rack resmi I/O SELECT'i açar. CS1'in MY yuvaları da seçilir. Kartlar yalnız kurulumda görünür: portları PATCH'e girmez, ses vermez; gerçek RPio622 gelince onun kartları geçer. MY CARD SELECT PAGE 2'nin kartları kılavuzda yok: sayfa boş, TODO(verify). MY kartlarının ön yüzleri tek tip çizildi.

## Plug-in sesleri (31 Aralık 2026)

- REV-X ve Stereo Reverb iki girişi de duyar. MBC4 STEREO, sol ile sağ farklıyken fazla bastırmaz.
- HQ.Pitch ve Dual Pitch MODE, OpenDeck REC/REPR DEC, Gate Reverb Type C ve D, Stereo Reverb STAGE, Equalizer601'in birinci derece türleri (HPF-1, LSH-1, LPF-1, HSH-1) kendi seslerini verir.
- RupertComp754 RESPONSE göstergenin hızıdır, sesi değiştirmez: ibre NORM'da 300 ms, FAST'te 50 ms'de gider (süreler tahmin).

## Panel ve ekran uyumu · 1 Ocak 2027 (Mert: "11 hatanın hepsini düzelt")
- **SENDS ON FADER** (OM s.222-223, 356): FADER LEVEL knob'ları ve ON düğmeleri çalışır; knob bus'ın çıkış seviyesidir, fader'la dönmez. L ve C ekranının pencereleri ayrı kapanır. SEND TO, dokunulan send'i izler.
- **[TOUCH AND TURN]** menü, rack ve plug-in pencerelerindeki knob'ları da çevirir.
- **SELECTED CHANNEL VIEW** (OM s.99-105): RECALL SAFE (ALL / PARTIAL / OFF), LIBRARY, isim, INPUT A/B patch ve DELAY süresi kendi penceresini açar; CUE düğmesi kanalın cue bus'ını yazar; GR, HA, DIGITAL GAIN, EQ ve DYNAMICS ölçerleri kendi noktalarını gösterir.
- **OVERVIEW**: cue'daki kanalın adı beyaz, isolate çerçeveli; cue bus'ı yazılı.
- **SEL LINK** (OM s.354): beş LINK düğmesi çalışır; ayrılan ekran ya da tuş grubu kendi seçimini tutar.
- TODO(verify): SEL LINK'in fabrika ayarı (sitede hepsi bağlı); CH LIBRARY'nin neyi geri çağırmadığı (sitede isim, ikon, renk ve safe'ler dışarıda).
