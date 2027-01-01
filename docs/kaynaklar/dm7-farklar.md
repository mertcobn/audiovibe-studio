---
cihaz: Yamaha DM7
tur: kılavuz fark listesi
kilavuz: kilavuz-referans.pdf (RM), kilavuz.pdf (OM)
kod: packages/devices/dm7
alindi: proje dosyaları ekipman/yamaha-dm7/kilavuz-farklari.md, 28 Aralık 2026
---

> **Okurken:** Tarih sırasıyla yazıldı. Çelişki olursa en alttaki 26 Aralık 2026 bölümü geçerli.

# DM7 ekran menüleri · kılavuzla farklar

Claude, 19 Aralık 2026 (aşama 5). Kaynak: referans kılavuz `kilavuz-referans.pdf` (sayfa no = basılı no). Menüler kodda tek yerde: `packages/devices/dm7/src/ui/screen/specs.ts`, testi `src/menus.test.ts`.

## Kılavuzla aynı olanlar
- **Araç çubuğu (s.52):** sahne alanı → SCENE, metreler → METER, Patch, Rack, menü düğmesi (≡). Orta ekranda tıklanır.
- **Menü çubuğu (s.52):** Setup, Patch, Rack, I/O Device, Recorder, Live Rec, Monitor, Ch Job. Her biri kendi ekranını açar, × ile SELECTED CHANNEL VIEW'a dönülür.
- **Ekran sekmeleri:** PATCH (s.161) Input Ch / Output Ch / Output Port / Recording / Sub In · RACK (s.245) Premium / FX / EQ · MONITOR (s.225-244) MONITOR / CUE / OSCILLATOR / TALKBACK · METER (s.382) Input / Output / DCA · CH JOB (s.214-224) DCA GROUP ASSIGN / MUTE GROUP ASSIGN / CH LINK / CH COPY / CH DEFAULT / CH MOVE.
- **UTILITY HOME düğmeleri (s.285):** User Defined Keys, Monitor, Scene List, Assist (Beta), Save/Load, Loudness Meter, System, Manual (listede tanımlı, çizimde henüz yok, aşağıya bak).
- **PATCH Input Ch (s.161-162) çalışıyor:** 12 satır, ▲▼ ile CH 1-120; Input A düğmesi patch seçim penceresini açar ("Patch to CH 1: ch 1 (Input A)"), OMNI 1-32 ve DANTE 1-144 kategorileri, Clear Patch, Sequential Patch. Seçilen giriş sese hemen yansır, Rio head amp eşlemesi de yeni patch'i izler.
- **PATCH Output Port (s.166) çalışıyor:** OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4; kaynak MIX 1-48, MATRIX 1-12, ST L/R ya da kapalı. Sese yansır.

## Farklar (bilerek ya da henüz yapılmadı)
1. **Fabrika patch'i TODO(verify):** gerçek konsolda boş/fabrika durumunda Input A ne gösteriyor bilmiyoruz. Bizde elle seçilmemiş kanal: o UNIT ID'li Rio ağdaysa DANTE n, yoksa OMNI n (CH 1-32), yoksa ----. Kılavuz s.161 resminde CH 1-12 = OMNI 1-12. Gerçek cihazla ya da Mert'in bir `.dm7f` dosyasıyla doğrulanmalı.
2. **Rio patch'i TODO(verify):** DANTE n = UNIT ID'ye göre Rio girişi (Y1 → DANTE 1-32, Y2 → 33-64…). Gerçek DM7'de bu eşleme I/O DEVICE > DANTE PATCH ekranında (s.199) ya da Dante Controller'da yapılır; bizde sabit. Rio OUTPUT k = OMNI OUT k da sabit.
3. **Patch seçim penceresi kategorileri:** kılavuzda OMNI, DANTE, USB, PY Slot, Premium, FX… (s.162); bizde yalnızca OMNI ve DANTE (diğerlerinin sesi yok). HA Info (Take From Port / Take From Channel) yok: DM7 her zaman kendi kanal gain'ini porta yazar.
4. **AES/EBU IN 1-4** OMNI kategorisinde değil (kılavuz resminde OMNI ile aynı sayfada AES 1-4 var); AES girişlerinin sesi yok.
5. **Input B, Direct Out, Insert sütunları** çizili ama boş (----), basınca bir şey olmaz. Grid View ve Universe View yok.
6. **Output Ch, Recording, Sub In sekmeleri** ve PATCH dışındaki bütün ekranlar (SCENE, METER, RACK, SETUP, I/O DEVICE, RECORDER, LIVE REC, MONITOR, CH JOB) yalnızca başlık + sekmelerle açılır, içleri boş.
7. **SETUP ve I/O DEVICE** gerçekte alt ekran düğmeleriyle açılıyor; bizde alt ekranlar sekme olarak dizildi (GENERAL, USER SETUP, BUS SETUP, WORD CLOCK, MIDI/GPI, DATE/TIME, NETWORK, PY Slot, DM7 CONTROL SETUP / DANTE SETUP, DANTE I/O DEVICE, CONSOLE I/O, DANTE PATCH).
8. **Sol ekran (OVERVIEW)** ve **7" Utility ekranı** hâlâ resim: araç çubuğu ve menü yalnızca orta ekranda çalışıyor. Utility HOME ekranı çizilmedi (ekranda USER DEFINED KEYS duruyor).
9. **[HOME] tuşu ve TOUCH AND TURN** bağlı değil; değerler yalnızca ekrandaki düğmelerle değişir.
10. Menü çubuğu simgeleri (dişli, kulaklık…) çizilmedi, yalnızca yazılar var.

## Sırada (öneri)
- Fabrika patch'ini gerçek bir `.dm7f` ya da konsol fotoğrafıyla doğrula (aşama 6).
- MONITOR (CUE/PHONES) ve CH JOB (DCA/MUTE GROUP ASSIGN) ekranlarının içi: modelde DCA ve mute grubu zaten var.
- Utility HOME ekranı ve sol ekranın araç çubuğu.

## Güncelleme · 19 Aralık 2026 akşam (canlı ekranlar + menü içerikleri)
Üç dokunmatik ekran canlı çizim; bütün menü ekranlarının içi dolu ve çalışıyor. Yukarıdaki 6, 8, 9 ve 10. maddeler kapandı.
- **SCENE (s.73-90):** Scene List (Store klavye ile ad, Update, Recall, Recall Undo, Duplicate, Delete, Clear Mix Data, 500 sahne), FOCUS (8 kategori: HA, EQ, Dynamics, Fader/ON, Send, Name, DCA/Mute, Output), FADE TIME (fader'lar süre boyunca kayar), Recall Safe (CH 1-120, MIX 1-48), Global Paste. Fark: FOCUS kılavuzdaki gibi kanal × parametre tablosu değil, kategori düzeyinde. PLAYBACK LINK yalnız görünüm (USB yok).
- **METER (s.382):** Input 120 kanal (Pre Fader / Post On), Output MIX 1-48, MATRIX 1-12, ST L/R, DCA 1-24.
- **CH JOB (s.214-224):** DCA ve MUTE GROUP ASSIGN (duyulur), CH LINK A-H (HA, EQ, dinamik, fader, ON, send'ler birlikte), CH COPY, CH DEFAULT, CH MOVE.
- **MONITOR (s.225-244):** kaynak STEREO / MIX 1-48, PHONES, DIMMER, MONO, CUE (MIX/LAST, PFL/AFL, seviye; CUE'lanan kanal kulaklıkta duyulur), OSCILLATOR (sine/pink, frekans, seviye, MIX/ST atama; duyulur), TALKBACK (açık/kapalı, seviye, atama; mikrofon olmadığı için ses yok).
- **RACK (s.245-250, eklenti listesi s.350):** FX Rack 1-16, 19 eklenti (HD/R3/N2 reverb'ler, Early Ref., Mono/Stereo/Ping Pong/LCR delay, Chorus, Flanger, Phaser, HQ.Pitch, Auto Pan, Tremolo), 6 parametre. Fark: gerçekte FX çıkışı bir giriş kanalına patch'lenir; bizde STEREO'ya Return seviyesiyle döner, giriş MIX 1-48'den seçilir. Premium Rack 1-8: CL5'in Portico 5033/5043, U76, Opt-2A, EQ-1A, Dynamic EQ, Buss Comp 369 işlemcileri kanala insert (DaNSe ve DM7'ye özgü diğerleri yok). EQ Rack 1-16: 31 bant GEQ, MIX/STEREO/MATRIX'e takılır (PEQ yok).
- **SETUP:** GENERAL (parlaklık 1-4 ekranları gerçekten karartır, 8 anahtar), USER SETUP, BUS SETUP (VARI/FIXED duyulur; STEREO PAIR yalnız ayar), WORD CLOCK, MIDI/GPI, DATE/TIME (canlı saat, biçim), NETWORK, PY Slot (boş), DM7 CONTROL SETUP. Çoğu anahtar kaydedilir ama sese etkisi yok.
- **I/O DEVICE:** DANTE SETUP (Console ID, Secondary, Latency, bit), DANTE I/O DEVICE (ağdaki Rio'lar ve 32 HA'sı, dokununca TOUCH AND TURN), CONSOLE I/O (OMNI IN 1-32 HA), DANTE PATCH (salt okunur, sabit eşleme).
- **RECORDER:** STEREO'yu tarayıcı belleğine kaydeder, kaydı çalar (sayfa kapanınca silinir, USB yok). **LIVE REC / DAW REMOTE:** yalnız görünüm, kanal arm düğmeleri; DAW bağlantısı yok.
- **PATCH:** Output Ch (her çıkış kanalının çaldığı portlar). Recording ve Sub In boş.

## Güncelleme · 19 Aralık 2026 gece (eksik işlemciler)
- **PEQ:** EQ rack'leri 31BandGEQ ya da 8BandPEQ olabiliyor (8 bant frekans/gain/Q, ATT), duyuluyor. PRECISE/AGGRESSIVE gibi EQ tipleri, RTA, EQ A/B LINK yok.
- **DaNSe:** Premium rack'te. TIGHTNESS, LOW/HIGH FREQ, THRESHOLD, GAIN1-6, LINK, LEARN var ve duyuluyor. Yamaha algoritmayı yayınlamıyor: biz aynı kontrollerle 6 bantlı gürültü bastırıcı yaptık. REVERT yok.
- **FX dönüşü:** gerçek DM7 gibi FX çıkışları PATCH'te giriş kanalına bağlanıyor (kategori FX, FX1 L…FX16 R). Fabrikada CH 113-120 = FX1-4 L/R (gerçek fabrika ayarı doğrulanmadı). Eski kayıtlarda bu kanallar boş kalır, PATCH'ten elle bağlanır.
- **Talkback:** açılınca seçilen MIX/STEREO'ya gidiyor. Kaynak TALKBACK jakı (mikrofon olmadığı için test sesi) ya da INPUT 1-32. +48V, GC, HPF, Talkback Output yok.
- **LIVE REC / DAW REMOTE:** sitenin DAW kaynağına (audiovibe Send) bağlı: bağlantı durumu ve gelen track adları görünüyor. DAW'a kayıt ve DAW'ı uzaktan yönetme yok (eklenti bunu yapmıyor).

## Güncelleme · 26 Aralık 2026 (kapanan eksikler)
Yukarıdaki maddelerle çelişirse bu bölüm geçerlidir.
- **Kapandı:** recorder kaydı sayfa kapanınca kalır (aynı tarayıcıda) · SETUP: PREFERENCE, DELAY COMPENSATION, PAN LINK, Console Lock, +48V Active, parlaklık · FOCUS ve RECALL SAFE kanal kanal · PLAYBACK LINK · talkback +48V, GC, HPF · Premium Rack 64 yuva, Vintage Phaser, HQ. Pitch, Equalizer601, Dynamic EQ4, Portico 5045, Comp276, MBC4 · kanal pencereleri ve kütüphanesi · PATCH'te Direct Out, Insert, Recording, Sub In.
- **Açık:** AUTOMIXER · Send Point seçimi · MONITOR delay, Center CH, plug-in insert · DCA Roll-out · GPI/MIDI sahne olayları · SURROUND · DM7 Control donanımı · Direct Out, insert ve delay noktası seçimi · recorder'da sample rate yalnız etiket. (1 Ocak 2027'de çoğu kapandı, en alta bak.)
- **Kapsam dışı (Mert):** gerçek `.dm7f` dosyası.
- **Gerçek cihazla doğrulanmalı:** delay compensation taban gecikmesi, fabrika değerleri.

## Denetim · 28 Aralık 2026 (CH PARAMETER Gain ve Delay ekranları, RM s.254-261)
Cümle cümle karşılaştırma; davranışı değiştiren düzeltme yok, eksikler yeni ekran düğmesi istediği için açık bırakıldı (Mert: tasarıma dokunma).
- **Aynı:** 1ch Gain ekranında A.Gain, D.Gain, +48V, GC, faz (s.254). GC açıkken toplam seviye sabit kalır (`model/eq.ts` `digitalDb` = D.Gain + açıldığı andaki A.Gain − A.Gain). A.Gain −6…+66 dB (veri sayfası), D.Gain −96…+24 dB (RM'de aralık yazmıyor: tahmin).
- **Rio ile GC artık paylaşılıyor:** DM7 kanalında açılan GC Rio'nun ekranına, Rio'da açılan GC DM7'ye gider (`apps/web/.../dm7Rio.ts`). Rio'nun kendi HPF'i DM7'ye giden seste duyulur.
- **Açık, s.255-256:** GANG düğmesi yok. Kılavuz: eşli (stereo) kanalda GANG açıksa iki tarafın A.Gain ve D.Gain farkı korunarak birlikte değişir. Bizde eşli kanallar her zaman aynı değeri alır (`model/chjob.ts` `PAIRED`), fark bırakılamaz.
- **Açık, s.255:** GC açıkken A.Gain'in GC açıldığı andaki yerini gösteren mavi işaret çizilmiyor.
- **Açık, s.260-261:** Delay ekranında DELAY SCALE penceresi (birim seçimi), delay noktası (Pre Filter, Pre DYN1, Pre Fader, Post Fader) ve eşli kanal GANG düğmesi yok; delay yalnız ms.

## Denetim · 28 Aralık 2026 gece (işlem bölümleri)
- **Düzeltildi:** DCA'nın [ON]'u kapalıyken ya da mute grubu susturunca kanalın [ON] tuşu ve SELECTED CHANNEL VIEW'daki ON düğmesi yanıp söner ("Using DCAs" 5. adım, "Temporary Unmute Function During Mute"); MUTE SAFE kanal mute grubu açıkken de yanık görünür ve tuşu doğru çalışır. Yanıp sönme hızı tahmin.
- **Açık (yeni ekran öğesi gerekir):** ST/LCR modu ve CSR yok ("ST Mode and LCR Mode"); Channel Link'te 8 grup var, kılavuzda girişler için 52, çıkışlar için 30.
- Oscillator, Solo, Mix Minus okundu, var.
- **28 Aralık son tur:** CUE: Mix CUE / Last CUE geçişi bütün cue'ları temizler, SOLO ON onay sorar (yazı "SOLO ON?" tahmin), düzeltildi. I/O DEVICE ve Dante (s.169-200): With Recall, Refresh, Clear All, DEVICE LIST/IDENTIFY, Rio REMOTE ONLY, OMNI IN M/S ve S-GAIN, OMNI OUT gecikme/faz/empedans, DDM girişi yok (yeni ekran öğesi gerekir, açık). UTILITY okunmadı.

## Ekleme · 28 Aralık 2026 akşam (Mert: yerleşime dokunma, orijinalde kesin olanı ekle)
Bu bölüm yukarıdaki "açık" maddelerle çelişirse geçerlidir.
- **Eklendi, RM s.255-256:** eşli kanalda Input penceresinde GANG. Açıkken A.Gain ve D.Gain farkı korunarak birlikte değişir, kapalıyken her taraf kendi değerinde kalır (`model/chjob.ts` `gangPair`, durum `chGang.gain`). Fabrika değeri (açık) tahmin.
- **Eklendi, RM s.254:** GC açıkken A.Gain çubuğunda GC'nin açıldığı yeri gösteren mavi işaret.
- **Eklendi, RM s.260-261:** Delay penceresinde DELAY SCALE penceresi (`setup.delayScale`), her kanal için delay noktası (Pre Filter, Pre DYN1, Pre Fader, Post Fader) ve eşli kanalda delay GANG. Ölçekli değer düğmenin altında. Pre Filter ve Pre DYN1 seste gerçekten yer değiştirir (`audio/dm7Worklet.ts` `runDelay`).
  - Tahmin: DELAY SCALE'in birimleri (meter, feet, sample, ms, frame ve 6 kare hızı) DM7 RM'de yazmıyor, CL5 RM s.41'den alındı; fabrika birimi (meter) ve fabrika delay noktası (Pre Fader) de tahmin. Post Fader'da fader öncesi send'ler de gecikmeli duyulur.
- **Eklendi, RM s.264-265 ve s.330:** TO STEREO penceresi (Pan alanına ikinci dokunuş açar): ST/LCR modu, TO ST A, TO ST B, TO ST PAN, LCR'de CSR. LCR'de STEREO A ve B birlikte açılıp kapanır, merkez STEREO B'ye gider (`model/lcr.ts`). Pan ve CSR eğrileri DM7 RM'de yok, CL5'inkiler (tahmin). LR Nominal düğmesi ve MIX'in TO STEREO send noktası eklenmedi.
- **Eklendi, RM s.219-220 ve s.339:** CH LINK'te girişler için 52, çıkışlar için 30 grup; INPUT / OUTPUT düğmeleri; çıkışlarda (MIX ve MATRIX) fader ve ON birlikte gider. Grup harfleri A-Z sonra a-z (Z'den sonrası tahmin).
- **Eklendi, RM s.73-74 ve s.289:** sahne Protect (kilit) simgesi her satırda; kilitli sahne üzerine kaydedilmez, güncellenmez, silinmez. Current scene düğmesi (⧗ başlığı ve UTILITY'deki Current), sıralama düğmeleri (No., Title, Comment, Time Stamp; ikinci basış ters çevirir). UTILITY SCENE LIST'te de aynısı. ⧗ başlığının Current düğmesi olması tahmin.
- **Eklendi, RM s.297-299:** LOUDNESS METER'de ayar simgesi ve LOUDNESS METER SETUP: Units (LUFS/LKFS), Target Level (LU değerleri buna göre), Tolerance. Fabrika Target −23 ve Tolerance ±1 tahmin; Tolerance'ın ekranda neyi değiştirdiği yazmadığı için yalnız ayar olarak duruyor. Scale ve Format seçenekleri RM'de sayılmadığı için eklenmedi.
- **Eklendi, RM s.285:** UTILITY durum çubuğunda SOLO göstergesi.
- **UTILITY okundu (s.285-311).** Gerisi sitede var. Eklenmeyen: durum çubuğunda USB, PS-A/B, ALT, VSC, DAW, ONLINE, PLAY/REC (sitede karşılığı yok), SAVE/LOAD'da Make Dir, Format, Clear Lock Image, alt klasörler (USB yok), MAINTENANCE ekranları (fader/LED kalibrasyonu, port trim; donanım işi).
- **Hâlâ açık, I/O DEVICE (s.169-200):** Device Mount (With Recall, Refresh, Clear All), DEVICE LIST/IDENTIFY, SUPPORTED DEVICE, DVS/MANUAL, DDM girişi, OMNI IN'de HPF/M/S/S-GAIN, OMNI OUT ve AES ekranları, Rio'nun REMOTE ONLY düğmesi. Bunlar ya ağdaki gerçek cihazlarla çalışır ya da Rio'nun kendi dosyalarına dokunmayı gerektirir (aynı anda başka görev Rio üzerindeydi).

## FX rack ayarları (31 Aralık 2026)

- Ping Pong Delay'in tekrarları gerçekten soldan sağa gider. Mono Delay, Ping Pong, Auto Pan ve Tremolo'da Mix Bal.; delay'lerde ve Early Ref.'te Hi. Ratio; Early Ref.'te Diffusion; Auto Pan ve Tremolo'da Phase; Chorus, Flanger, HQ.Pitch, Auto Pan ve Tremolo'da HPF ve LPF sesi değiştirir. `audio/rackParams.test.ts` her türün her ayarını dener.
- Tahmin, TODO(verify): Early Ref.'in geri beslemesi (yüzde 25). DM7 bu miktarı göstermiyor.

## Ekleme · 1 Ocak 2027: eksik efektler, Tap ve Key In

Kaynak: DM7 Reference Manual s.67 (Key In), 250-252 (FX ve Premium penceresi), 348-352 (plug-in listesi), 403 (TAP Tempo tuşu), 430-456 (ayarlar).
- **FX Rack'e eklendi:** Space Simulator, Gate Reverb, Reverse Gate, Cross Delay, Tempo Cross Delay, Echo, Symphonic, Analog Delay Modern, Analog Delay Retro, Rotary Speaker. Ayar adları ve aralıkları kılavuzdaki gibi. Premium Rack'e de Analog Delay (E1010).
- **Pencere:** tür listesi artık kılavuzdaki MOUNT düğmesinin arkasında; kalan yere ayarların hepsi sığıyor.
- **Tap:** Tempo 1-4 ve BPM pencerede; sağdaki USER DEFINED KEYS'in [BANK] tuşu TAP TEMPO 1-4'ü getirir. Sync açıkken gecikme süresi ve hız notaya göre temposunu izler (eski delay ve modülasyon türlerinde de).
- **Key In:** Premium'da yalnız Dynamic EQ4'te (RM s.451): kaynak CH 1-120 ya da MIX 1-48; bant KEY IN = EXT olunca onu dinler, KEY IN CUE kulaklığa verir.
- **TODO(verify), gerçek cihaz ister:** efektlerin tınısı ve kılavuzun yazmadığı başlangıç değerleri; Tempo Cross Delay'in ayarları (kılavuzda tablosu yok); Cross Delay TYPE "2"; BPM aralığı (20-300 CL5'ten); fabrikada TAP Tempo'nun hangi bankta olduğu.
- **Listede olup sitede hâlâ olmayan Premium türleri:** REV-X, Max100, Dual Phaser, OpenDeck.

## Ekleme · 1 Ocak 2027: noktalar, monitör, Roll-out, recorder, loudness

Kaynak: DM7 Reference Manual, BUS SETUP (Send Point), PATCH, D.OUT, INSERT, MONITOR, PHONES, PREFERENCE, RECORDER ve LOUDNESS METER sayfaları.
- **Gönderi noktası:** SETUP > BUS SETUP > Send Point (Input / Output): her kanal ve her MIX/MATRIX için pre noktası (Pre Filter, Pre Dyna1, Pre Proc, Mid Proc, Pre Fader), post noktası (Post Fader, Post ON) ve Follow (ON, Fader, DCA). MIX'in Send düğmesi MATRIX gönderilerini açar (seviye, ON, PRE).
- **Direct Out ve insert noktası:** PATCH Input Ch sütunları (Set All ile), D.OUT penceresi (7 nokta, Follow) ve INSERT penceresi.
- **MONITOR:** A ve B'de delay, Out Mode (LCR, DOWNMIX, MONO), Center, CUE ve COMM Interrupt, L/R/C plug-in; Monitor Source Define penceresi; PHONES'ta Center, kesme noktaları ve plug-in. Dimmer ve MONO artık kulaklığı değil monitör çıkışını etkiler (kılavuzun blok şeması).
- **DCA Roll-out:** DCA'nın üyeleri fader'lara açılır; yeri PREFERENCE'ta.
- **RECORDER:** Save File kaydı seçili Rec Format'ın hızında ve biçiminde indirir.
- **LOUDNESS METER:** sınır Target + Tolerance; aşılınca Short-Term değeri kırmızı olur.
- **TODO(verify), gerçek cihaz ister:** noktaların ve Follow'un fabrika değerleri; monitörde Center'ın kaynağı (bizde MONO yapılmış STEREO B); Roll-out'un ikinci seçeneği (This Bay); loudness'ta aşma rengi.
- **Açık:** BUS SETUP'ın MT 1-12 sekmesi; Dimmer on CUE/TB; Source Select Mode Mix; CUE insert; çıkış kanalı insert'leri.

## Ekleme · 1 Ocak 2027: User Key, Dante cihazları, CONSOLE I/O

- **USER SETUP (s.98-99, 112-115):** oturum açma (Administrator, Guest, 10 yer, USB'den .DM7U), Save Key, Change Password, CREATE USER KEY, GUEST USER LEVEL. Yetkiler gerçekten engeller, ekranın altında "Permission Denied" çıkar (`model/users.ts` `enforce`). Anahtarlar projedeki mikserde durur; ayar dosyasına (.dm7f, JSON, SAVE/LOAD) yazılmaz. .DM7U sitenin kendi biçimidir, gerçek DM7 açmaz (biçimi yayınlanmamış).
- **DANTE SETUP › Device Mount (s.174-178):** 24 yer, With Recall, Refresh, Clear All, DEVICE SELECT (No Assign, Device List, Supported Device, DVS, Manual), Device Identify. Ağ projenin açık Rio'larıdır; ağa gelen Rio kendiliğinden ilk boş yere takılır. Listelerde yalnız sitedeki cihazlar var (Rio3224-D, -D2, -D3; Mert).
- **DANTE I/O DEVICE (s.179-180, 191):** durum (Virtual, Conflict, Not Ctrl), HA penceresi, HPF ve FREQUENCY, REMOTE ONLY; Rio'nun kendi paneliyle iki yönlü.
- **DANTE PATCH (s.199-200):** giriş kaynağı ve çıkış seçimi, Auto Setup, Clear All. Seçilmemiş girişler eskisi gibi UNIT ID'ye göre gider, eski projelerin sesi değişmez. Yukarıdaki "sabit yönlendirme" notu (madde 2) bununla kapandı.
- **CONSOLE I/O (s.181-190):** OMNI IN (+48V, A.Gain, GC, faz, HPF, Freq, M/S, S-Gain), OMNI OUT, AES/EBU ve DANTE OUT (Delay Assign 20 yer, Delay, faz, Gain, View Assign, Delay Scale, Output Load Impedance). Hepsi sese yansır; AES'te SRC ve örnekleme frekansı yalnız ayardır.
- **Gerçek cihazda bakılacak (TODO(verify)):** S-Gain aralığı (RIVAGE PM'den), 600 Ω'un seviyeye etkisi, D2'nin REMOTE ONLY ile açılması, onay pencerelerinin yazıları, yanlış parolada çıkan yazı, UNIT ID'nin ekranda - / + ile seçilmesi (gerçekte TOUCH AND TURN).
- **Bilerek farklı:** EQ Rack yetkisi 16 yer (sitede 16 EQ var, kılavuzda 32). Bir AES/EBU jakı sitede tek sinyal taşır; çiftin iki kanalı çıkış ayarlarını paylaşır. Automixer yetkisi yok (Mert automixer'ı istemedi).
- **Hâlâ açık:** DANTE PATCH Library, PY OUT (kart yok), D3'ün I/O DEVICE: OUTPUT penceresi (s.193; çıkış jakları DANTE PATCH'e götürür), DM7'nin kendi Custom Fader, User Defined Knobs ve Keys ekranları.

## Ekleme · 1 Ocak 2027: DM7 Control (CTL-DM7)

- **Ünite:** 12 USER DEFINED KEY × 4 banka, 4 USER DEFINED KNOB, MONITOR (LEVEL, DIM A/B, MONO, MAIN/ALT1/ALT2), fader E ve F, PANNER, SCENE MEMORY, jog wheel, F1, F2, E1-E4, LCD'lerdeki menü (knob 1 ve 2 birlikte; farede art arda 1,5 sn içinde). Hepsi DM7'nin tuşları ve ekranlarıyla iki yönlü.
- **DM7 ekranları:** DM7 CONTROL SETUP (s.156-158), USER DEFINED KEYS / KNOBS (s.106-111) ve CUSTOM FADER (s.104-105) yalnız DM7 CONTROL hedefiyle; MONITOR'da Speaker Select, Setup Speaker ve ayrı DIM A / DIM B (s.228). Ünite bağlıyken MONITOR'un seviye göstergesi kapalıdır (s.228).
- **PANNER'ın hedefi yok:** gerçekte AFC Image (Theatre Package) ya da 5.1 Surround'u oynatır; ikisi de sitede yok. Çubuk, encoder ve tuşlar hareket eder ama sesi değiştirmez.
- **Listede olmayan işlevler:** Automixer, Surround, GPI, MIDI, GEQ bankası, Global Paste, Bookmark, Set By SEL, Fader Bank Snapshot, Split, Peak Hold, Live Rec işaretleyici ve kolay kayıt, Theatre / Broadcast paketi işlevleri.
- **Gerçek cihazda bakılacak (TODO(verify)):** PREVIEW (DM7 kılavuzlarında anlatılmıyor; RIVAGE PM'deki gibi yapıldı), jog wheel'in adımı, LEVEL knob'larının eğrisi, F1/F2 ve A-C bankalarının fabrika ayarı, menüdeki sürüm yazısı.
- **Hâlâ açık:** DM7'nin kendi tuşları, knob'ları ve fader bankaları için aynı atama ekranları.
