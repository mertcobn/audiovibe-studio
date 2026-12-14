# DAW eklentisi: "audiovibe Send" (tasarım)

13 Aralık 2026. Roadmap D1'in yerini alır (sanal ses kartı yolu bırakıldı). Kod yok, yalnız tasarım.

## 1. Niyet ve neden

Mert (13 Aralık 2026): "DAW üzerinden siteye ses gönderme." Kullanıcı DAW'da mix yapar (EQ, kompresör,
efekt), ama dinlediği ortam site olur: PA, wedge, IEM, FOH. "Dawdaki handleleri de duymak isterim mixer
çıkışında."

- Herkes için, Mac ve Windows, bütün tarayıcılar (Safari dahil).
- Kanal sayısı mikserin girişleri kadar (X32 32, CL5 72; iki mikserle 144).
- Gecikme önemli değil ("konser yapılmayacak"), **abartılı olmasın**; asıl ölçüt akıcılık ve performans.
- Sanal ses kartı (BlackHole vb.) yolu bırakıldı: tarayıcılar çok kanallı girişte zayıf (Windows Chrome
  ~2 kanal), ayrıca sürücü kurdurur.

## 2. Mert'in kararları

1. **Kendi DAW eklentimiz**, JUCE ile tek kod: VST3 + AU (Mac), VST3 (Windows). AAX (Pro Tools) sonraki
   aşama (Avid onayı + PACE imzası gerekir).
2. **Eklenti sinyali olduğu gibi gönderir.** Eklentide seviye, pan, mute yok: "fader gain pan zaten
   sitede". Kanala son insert olarak takılınca DAW'daki işlemler duyulur; DAW fader'ı duyulmaz, bilerek.
3. **Taşıma yolu (seçenek 1):** Chrome, Edge, Firefox eklentiye doğrudan bağlanır (`ws://127.0.0.1`);
   Safari'de eklentinin sunduğu küçük bir **köprü penceresi** açılır ve ses ondan siteye geçer.
4. Ses internete çıkmaz; her şey kullanıcının bilgisayarında kalır.
5. **Her kanal mono** (Mert, 13 Aralık 2026 20:43): stereo kanalda eklenti yalnız **sol** kanalı gönderir;
   stereo isteyen DAW'da kanalı ikiye böler, her birine ayrı eklenti takar. Eklentide Mono/Stereo seçimi yok.
6. **DAW kanalları mixere kendiliğinden bağlanır**, projenin kurulumuna göre: Rio varsa Rio girişlerine,
   X32 ise doğrudan X32 girişlerine, ikisine de gidiyorsa splitter üzerinden (yüklediğim seslerin
   bugünkü kuralları: `wireSource`/`plugInOrder`/`shareSource`). Kullanıcı kabloyu sonra taşıyabilir.
7. Deneme DAW'ları: **Reaper ve Logic** (Mert'te kurulu).

## 3. Amaçlar, amaç dışı, başarısızlık sayılacaklar

**Amaçlar**
- DAW'da play → sitede seçilen girişlere ses gelir, sitenin mikserinden geçip sahnede duyulur.
- 72 kanal (hatta 144) takılmadan; sitenin mevcut performansı bozulmaz.
- DAW kanal adı (ve rengi) sitede kaynağın jak adında görünür; ses gelen kaynağın ışığı yanar.

**Amaç dışı (bu sürümde yok)**
- DAW fader/pan/otomasyonunu taklit etmek (eklenti okuyamaz; Mert de istemiyor).
- Siteden DAW'a geri ses (kayıt) ya da DAW transport kontrolü.
- İnternet üzerinden uzaktaki bir DAW'dan ses.
- AAX (2. aşamada değil, 3. aşamada).
- Linux eklentisi.

**Başarısızlık sayılır (çalışsa bile)**
- DAW'ın sesi takılırsa, çıtırdarsa ya da eklenti DAW'ı yavaşlatırsa (ses iş parçacığında ağ/kilit).
- Sitede ses ara ara kopar ya da zamanla kanallar birbirinden kayarsa (faz).
- Kullanıcı kurulumda yönetici şifresi/kök sertifika gibi güven zorlayan bir adımla karşılaşırsa.
- Bir kanalın sesi kullanıcı kablo takmadan bir yere giderse ("kurmayan dinleyemez").

## 4. Yaklaşımlar (taşıma) ve seçim

| Yol | Nasıl | Artı | Eksi |
|---|---|---|---|
| **1. Doğrudan + Safari köprüsü (seçilen)** | Eklenti 127.0.0.1'de küçük bir HTTP/WebSocket sunucusu açar. Chrome/Edge/Firefox doğrudan bağlanır. Safari'de site `http://127.0.0.1:<port>/bridge` penceresini açar; pencere aynı kökenden WebSocket'e bağlanır ve blokları `window.opener.postMessage` ile siteye aktarır. | Ek kurulum yok, sertifika yok, eklentinin içinde. | Safari'de fazladan pencere; arka plandaki pencerenin kısılması denenmeli. |
| 2. Yerel kök sertifika | Kurulum programı kendi CA'mızı sisteme ekler, `wss://` ile her tarayıcı tek yoldan. | Tek yol. | Yönetici şifresi, "kök sertifika" uyarısı, Firefox ayrı depo; güveni zorlar. |
| 3. WebRTC | Eşleşme mesajı internetten (ör. Supabase Realtime), ses yerel ICE ile. | Safari resmi destekler. | En karmaşık; 72 kanal PCM SCTP'de belirsiz, sıkıştırma gerekebilir. |

Seçim: 1 (Mert onayladı). Safari köprüsü denemede kötü çıkarsa yedek 3'tür.

Araştırma notları (13 Aralık 2026):
- Chrome "Local Network Access": genel bir https sayfasından loopback'e WebSocket bir kez izin sorar
  (`loopback-network` izni, kullanıcı hareketiyle istenmeli). `ws://` loopback hedefine (`127.0.0.1`,
  `localhost`, `[::1]`) karma içerik sayılmaz. Kaynak: developer.chrome.com "Local Network Access".
- Safari/WebKit: loopback'i karma içerikten muaf tutan hata (WebKit 171934) hâlâ açık; Safari 18'de
  localhost isteği engelleri görüldü (WebKit 279249, kısmen düzeltildi). Doğrudan bağlantıya güvenilmez:
  köprü.
- Firefox loopback'i güvenli sayar (doğrudan bağlantı).

## 5. Eklenti (JUCE)

### 5.1 Kullanıcının gördüğü
Küçük bir pencere, açıklama cümlesi yok (panel kuralı: etiket ve düğme yeter):
- **Kanal**: 1…144 (seçici). Aynı numarayı iki eklenti seçerse ikincisinde kırmızı "Kanal 5 kullanımda".
- Mono/Stereo seçimi **yok**: eklenti her zaman girişin ilk (sol) kanalını gönderir.
- **Durum ışığı**: Bağlı (site dinliyor) / Bekliyor (site açık değil) / ses var ışığı.
- Kanal adı: DAW'dan otomatik (JUCE `updateTrackProperties`: VST3, AU'da host verirse). Ayrıca düzenlenmez.
- Metinler İngilizce (cihaz/eklenti adları kuralı); "Send", "Channel", "Connected",
  "Waiting".

### 5.2 Ses yolu
- Eklenti sesi **değiştirmeden geçirir** (giriş = çıkış). Kullanıcı DAW çıkışını kendisi kısar/kapatır;
  eklenti DAW çıkışını susturmaz (Claude'un kararı: kullanıcı istediği an DAW'dan da dinleyebilsin).
- Ses iş parçacığında yalnız kopyalama: her `processBlock` bloğu kilitsiz, tek yazar/tek okur bir halka
  belleğe (instance başına) yazılır. Ağ, ayırma (malloc), kilit, log yok.
- Kanal metadatası (ad, renk, numara) ses iş parçacığı dışında atomik olarak güncellenir.
- DAW çevrimdışı bounce yaparken (`isNonRealtime()`) gönderim durur (gerçek zamandan hızlı akardı).
- DAW durunca (transport stop) bazı DAW'lar processBlock çağırmaya devam eder (sessizlik), bazıları
  çağırmaz. İkisi de olağan: site sessizlik ya da "veri yok" görür, ikisinde de sessiz çalar.

### 5.3 Hub (yerel sunucu)
Ayrı uygulama yok. Aynı süreçteki bütün eklenti örnekleri tek bir **hub**'ı paylaşır (süreç içi
singleton, ilk örnek açar, son örnek kapanınca kapanır):
- `127.0.0.1` üzerinde **sabit port aralığı** (ör. 47410–47419; ilk boş olan). DAW eklentileri ayrı
  süreçlerde çalıştırıyorsa (Bitwig sandbox, Logic'in AU barındırma süreci, FL'nin köprüsü) her süreç
  kendi hub'ını aralıktaki bir sonraki porta açar; site aralığın hepsini dener ve hepsini birleştirir.
- Hub'ın ağ iş parçacığı ~her 5 ms'de bir örneklerin halkalarından okur, **bir çerçeve** yapar ve bağlı
  tarayıcılara gönderir.
- Yalnız `127.0.0.1`'e bağlanır (dış ağa kapalı). WebSocket el sıkışmasında `Origin` denetlenir: yalnız
  `https://audiovibe.dev`, `https://www.audiovibe.dev`, köprü sayfası için `http://127.0.0.1:47410-47419`;
  yalnız geliştirme derlemesinde ayrıca `http://localhost:5173` (liste derlemeye gömülü). Vercel önizleme
  adresleri bağlanamaz (her dağıtımda değişir; `*.vercel.app` izni başka sitelere kapı açardı). Başka sitelerin kullanıcının DAW sesini dinlemesi engellenir.
- `GET /bridge` (Safari köprü sayfası, aşağıda) ve `GET /hello` (sürüm, port, örnek sayısı; JSON) sunar.
  Başka bir şey sunmaz.
- JUCE'un kendi soket sınıfları ya da küçük bir başlık-kütüphane WebSocket sunucusu; seçim yapımcıya
  (lisansı MIT/BSD/Boost olmalı).

### 5.4 Saat ve hizalama
- Her blok, DAW'ın verdiği **zaman konumuyla** (`AudioPlayHead` örnek konumu; yoksa örneğin kendi sayacı)
  etiketlenir. Hub aynı konumdaki blokları çerçevede yan yana koyar, böylece kanallar birbirinden kaymaz
  (sitede faz).
- Çerçeveye girmeyen geç blok (≥ 1 çerçeve gecikmiş örnek) atılır, o kanal o çerçevede sessiz sayılır.
- DAW ve tarayıcının ses saatleri ayrı (iki ayrı ses aygıtı, ±50 ppm sapma). Saat farkı tarayıcıda
  düzeltilir (§6.3).

### 5.5 Çerçeve biçimi (WebSocket ikili mesaj)
Küçük, sabit başlık + planar örnekler. Öneri (yapımcı ince ayar yapabilir, sürüm alanını korur):
```
u8  version (1)
u8  flags   (bit0: DAW çalıyor, bit1: hub kapanıyor)
u16 count   (bu çerçevedeki kanal sayısı)
u32 rate    (gönderilen hız: hep 44100; ileride değişirse diye alan)
u64 pos     (ilk örneğin DAW konumu)
u16 frames  (kanal başına örnek)
u16 seq
[count × u8 kanal numarası (0-143)]
[count × frames × int16]   (planar, kanal kanal)
```
Kanal metadatası (ad, renk, örnek kimliği) ayrı, seyrek bir JSON metin mesajıyla değişince
gönderilir.

### 5.6 Biçim ve bant genişliği
- **16-bit tam sayı** (Claude'un kararı): sitenin motoru zaten 16-bit bloklarla çalışıyor (`rioWorklet`
  `Int16Array`), 96 dB dinamik izleme için yeter. Eklentide float → int16 (TPDF dither ile, kırpma).
- 72 kanal × 44,1 kHz × 2 bayt ≈ **6,4 MB/s**; 144 kanal ≈ 12,7 MB/s. Loopback'te sorun değil; asıl maliyet
  tarayıcıdaki işleme (§6). Sıkıştırma yok.
- Yalnız ses taşıyan (son 0,5 sn'de sessizlik olmayan) kanallar çerçeveye girer; sessiz kanal bant
  genişliği harcamaz. Hub "kanal sustu" bilgisini metadatayla verir.
- **Örnekleme hızı dönüşümü hub'ın ağ iş parçacığında** (DAW hızı → 44,1 kHz; ses iş parçacığında değil,
  DAW'ın ses işini etkilemez). C++'ta SIMD ile ucuz; 48/88,2/96 kHz DAW'da tarayıcıya hep 44,1 kHz gider,
  bant genişliği ve tarayıcı yükü DAW hızından bağımsız olur. Desteklenen DAW hızları 44,1–96 kHz
  (192 kHz'de eklenti "Unsupported rate" gösterir, ses geçirir ama göndermez). Bant genişliği hesabı
  44,1 kHz ile: 72 kanal ≈ 6,4 MB/s, 144 kanal ≈ 12,7 MB/s.

### 5.7 Kurulum, imza, maliyet
| Kalem | Ne zaman | Maliyet |
|---|---|---|
| JUCE 8 Starter lisansı | baştan | Ücretsiz (yıllık gelir/fon < 20 000 $; splash zorunluluğu yok). Üstünde Indie: 40 $/ay ya da 800 $ kalıcı (< 300 000 $). Eklenti kaynak kodu depoda gizli kalır, AGPL gerekmez. |
| Apple Developer Program | 2. aşamadan önce (herkese dağıtım) | 99 $/yıl. Eklenti `.pkg` olarak imzalanır ve notarize edilir; yoksa Logic/Gatekeeper indirilmiş eklentiyi açmaz. |
| Windows imzası | isteğe bağlı, 2. aşama | `.vst3` imzasız da yüklenir; yalnız kurulum programında SmartScreen uyarısı. OV sertifika yıllık ~200-400 $ (donanım anahtarlı) ya da Azure Artifact Signing (aylık ~10 $; Türkiye'den bireysel uygunluk belirsiz, denenecek). İlk dağıtım: imzasız `.zip` + kısa "nereye kopyalanır" sayfası. |
| AAX (Pro Tools) | 3. aşama | Avid geliştirici hesabı + PACE imza araçları başvurusu; iLok USB (~50 $). |

Derleme: depoda `packages/daw-plugin/` (C++/CMake, JUCE `FetchContent` ile sabit sürüm). GitHub Actions'ta
`macos-latest` (universal: arm64 + x86_64; VST3 + AU) ve `windows-latest` (x64 VST3) işleri. Depo gizli
olduğu için Actions dakikaları sınırlı (macOS dakikası 10 kat sayılır): eklenti işi yalnız
`packages/daw-plugin/**` değişince çalışır. İmza anahtarları Actions sırlarında.

Dağıtım: sitenin `/plugins` sayfası ("audiovibe Send", şimdi "Yakında") indirme bağlantısını verir.
Dosyalar GitHub Releases'ta değil (depo gizli), Vercel'de statik dosya ya da Supabase Storage'da
(yapımcının kararı; boyut ~10-20 MB).

## 6. Site

### 6.1 Panelde
- Ses kaynağında **DAW** artık seçilebilir (`SOON_SOURCES`'tan çıkar). Yüklediğim seslerle birlikte
  seçilemez (`EXCLUSIVE` listesine girer: aynı anda tek "çok kanallı kaynak"). Sitenin sesleriyle de
  birlikte olmaz (Claude'un kararı: karışık iki zaman çizelgesi anlamsız).
- Kaynak cihazı "DAW" (`id: 'daw'`), jakları `DAW 1` … `DAW N`, N = kaynağın kendiliğinden takılabildiği
  giriş sayısı (Rio'ların girişleri toplamı, Rio yoksa X32'nin 32 girişi; en çok 144; mikser yoksa 32).
  Eklentide N'den büyük numara seçilirse o kanal sitede duyulmaz. Jak etiketi DAW'dan gelen kanal adıyla zenginleşir (`DAW 5 · Kick In`); ad
  projeye kaydedilmez (canlı bilgi).
- Kablolama (Mert): DAW jakları yüklediğim sesler gibi **kendiliğinden takılır**: `wireSource` DAW
  kaynağında `plugInOrder` ile DAW 1…N'yi boş girişlere sırayla (ilk Rio dolunca sonraki Rio; Rio yoksa
  X32 IN 1…); `shareSource` X32 + Rio varsa splitter üzerinden (kaynak → splitter IN n, A n → Rio, B n →
  X32; splitter 32 kanal). Bütün jaklar takılır (ses gelsin gelmesin), böylece eklentide kanal 5 seçen
  kişi sesi hemen Rio IN 5'te bulur. Kullanıcının taşıdığı kablolara dokunulmaz (bugünkü kural).
- Bağlantı göstergesi: kaynak seçicinin yanında küçük ışık + durum: `Bağlı · 24 kanal` / `Eklenti
  bulunamadı` / `İzin gerekiyor` / `Safari köprüsü kapalı`. i18n anahtarlarıyla, açıklama cümlesi yok.
- Chrome'un `loopback-network` izni kullanıcı hareketi ister: DAW kaynağı seçildiğinde ya da "Bağlan"
  düğmesine basıldığında istenir. Reddedilirse durum `İzin gerekiyor` + "Bağlan" düğmesi.
- Safari (ve doğrudan bağlantı kurulamayan her tarayıcı): "Köprüyü aç" düğmesi → `window.open('http://
  127.0.0.1:<port>/bridge', 'avbridge', 'width=280,height=120')`. Açılır pencere engelini aşmak için
  yalnız düğmeyle açılır. Köprü kapanınca durum değişir, düğme geri gelir.
- Oynatıcı (play/durdur/başa sar) DAW kaynağında devre dışı: zaman çizelgesi DAW'ın. Dinle düğmeleri
  (FOH/MON, sahne) aynen çalışır.

### 6.2 Bağlantı işçisi (yeni: `packages/engine/src/daw/worker.ts`)
- Bağlantıyı **ana iş parçacığı değil**, ayrı bir Web Worker tutar (Chrome/Edge/Firefox: işçi doğrudan
  WebSocket açar). Ana iş parçacığı yalnız durum ve metadatayı alır (saniyede birkaç mesaj).
- Safari: köprü penceresi blokları `postMessage(frame, origin, [frame.buffer])` (aktarılabilir) ile
  sitenin penceresine yollar; site penceresi bunları **olduğu gibi** işçiye aktarır (`transfer`, kopya
  yok). Bu, Safari'de ana iş parçacığına ~200 mesaj/sn ekler (hafif). Köprü sayfası `/bridge` en küçük
  HTML+JS: WebSocket aç, gelen her ikili mesajı `opener`'a aktar, `opener` kapanınca kapan.
- Site köprüden gelen mesajın `origin`'ini `http://127.0.0.1:<aralık>` ile denetler.
- Safari köprüsü de aralığı tarar: `/bridge` sayfası diğer portlardaki hub'lara da (aynı köken ailesi
  `http://127.0.0.1:47410-47419`) WebSocket açar ve hepsini aynı `opener`'a aktarır; tek pencere yeter.
  Hub'ların `Origin` listesine bu loopback kökenleri de girer (yalnız `/bridge` sayfasının kendisi).
- Port keşfi: işçi aralıktaki portları `/hello` ile tarar (başta ve 2 sn'de bir, bağlı değilken), bulduğu
  her hub'a bağlanır. Aynı kanal numarası iki hub'dan gelirse ilk gelen kazanır, ikincisi "kullanımda".

### 6.3 Titreşim tamponu ve saat düzeltme (işçide)
- Her hub için bir **titreşim tamponu**. Motorun dosya bloğu (4096 örnek ≈ 93 ms) canlı ses için büyük;
  canlı yol kendi küçük halkasını kullanır (§6.4). Hedef doluluk **~60 ms** (Claude'un kararı;
  "abartılı değil" ve akıcı arasında). Toplam gecikme DAW tamponu + ~5 ms hub + ~60 ms ≈ **70–90 ms**.
  **14 Ara 2026 güncellemesi (Reaper çıtırtısı):** hedef **150 ms**. Hub bir kareyi ancak son ~60 ms'de
  yazan bütün kanallar oraya varınca keser (en çok 150 ms bekler; Reaper kanalları farklı iş
  parçacıklarında, önden işler). Hub iş parçacığı yüksek öncelikte, tarayıcı çıkışı `latencyHint:
  'playback'`. Toplam gecikme ≈ **200–350 ms** (Mert: akıcılık önce).
- **Saat düzeltme işçide**: gelen ses zaten 44,1 kHz (§5.6). İki saat arasındaki küçük farkı (±200 ppm
  içinde) **yeni, küçük bir değişken oranlı ara değerleyici** düzeltir (kübik/Hermite; oran 1'e çok yakın
  olduğundan kalite yeter, kanal başına örnek başına ~4 çarpma). Mevcut `stream/resample.ts` kullanılmaz:
  sabit oranlı ve 44,1→44,1'de yalnız kopyalar. Oran tampon doluluğuna göre yavaşça (PI denetleyici,
  ~10 sn zaman sabiti) ayarlanır; duyulmaz.
- **Bütün hub'lar tek zaman çizelgesinde**: DAW eklentileri birkaç süreçte çalışsa da hepsi aynı DAW
  saatini ve konumunu (`pos`) paylaşır. İşçi bütün hub'lardan gelen blokları `pos`'a göre tek bir
  titreşim tamponunda hizalar, **tek** oran denetleyici kullanır (kanallar süreçler arasında da fazda
  kalır). Konum vermeyen DAW'da hub'lar ayrı ayrı hizalanır (bilinen sınır).
- Tampon boşalırsa (DAW durdu ya da takıldı) eksik kısım sessizlikle doldurulur, ses yeniden gelince
  hedef doluluğa kadar beklenir (tık yok: 5 ms yumuşak geçiş). DAW durunca ışıklar söner.

### 6.4 Worklet'e bağlama (performans)
Mevcut yol: akış işçisi (`stream/worker.ts`) dosya bloklarını kendi `MessagePort`'undan worklet'e yazar,
worklet zaman çizelgesi (`pos`) üzerinden çalar. Canlı ses bu modele uymuyor (oynatma konumu yok).

Öneri:
- `rioWorklet`'e **canlı mod**: `{ t: 'live'; on: boolean }`, açıkken worklet dosya izlerini çalmaz; her
  iz için küçük bir **halka** (ör. 8192 örnek, Int16) tutar. Yeni mesaj `{ t: 'liveBlocks'; frames: n;
  tracks: Int16Array /* planar, tracks × n */ ; map: Uint8Array }`; DAW işçisi bunu worklet'in akış
  portundan yollar (aynı `port` mesajıyla bağlanır; mevcut akış işçisi DAW seçiliyken susar).
- Worklet her `process()`'te halkadan 128 örnek okur; halka boşsa sessizlik. Head amp gain, HPF, AD
  kırpması, ölçerler, `map` aynen (izler DAW kanal numaralarıdır; `map` kablolardan gelir, mevcut
  `trackFeeds` mantığı).
- İşçi worklet'e ~128 örnek değil, **~10 ms'lik (441 örnek)** paketler yollar: mesaj sayısı 100/sn,
  worklet tarafında kopya tek `set`.
- **SharedArrayBuffer yok** (site cross-origin isolated değil; COOP/COEP eklemek Supabase/Google girişini
  ve köprü penceresinin `opener`'ını bozar). MessagePort yeter: 100 mesaj/sn × ≤ 144 × 441 × 2 bayt.
- Idle kapısı: DAW bağlıyken `setSoundHold('daw', true)`; bağlantı yokken AudioContext askıya alınabilir.
- Sessiz kanal: worklet hesap yapmaz (mevcut "girişi sessiz işlemci hesap yapmaz" kuralı korunur).

Bütçe (ölçülecek, 4 çekirdekli bulut VM, `scripts/perf/measure.mjs`'e DAW senaryosu eklenir): 72 kanal
canlı akışta ana iş parçacığı artışı ≤ %2 (Chrome), DAW işçisi ≤ %10 bir çekirdek (hız dönüşümü hub'da,
işçide yalnız ara değerleme; 72 × 44 100 × ~4 ≈ 13 M çarpma/sn), worklet'te yükleme
sesleri çalarkenkinden fazla değil. Eklenti: 72 örnek DAW'da toplam CPU artışı ≤ %1.

### 6.5 Güvenlik ve CSP
- `vercel.json` CSP `connect-src`'e `ws://127.0.0.1:47410-47419` (CSP port aralığı desteklemez: 10 port
  tek tek ya da `ws://127.0.0.1:*`) ve `http://127.0.0.1:*` (`/hello`) eklenir.
- Köprü penceresi `window.open` ile açılır; sitede COOP başlığı yok, eklenmemeli (`opener` gerekir). Bu
  satır `docs/handoff.md`'ye ve CSP yorumuna yazılır.
- Hub yalnız loopback dinler, `Origin` denetler; köprü sayfası yalnız `postMessage(…, siteOrigin)` yapar
  (site kökeni sorgu parametresinden değil, gömülü listeden).
- KVKK metni: "DAW sesi yalnız bu bilgisayarda kalır, sunucuya gönderilmez" satırı eklenir.

### 6.6 Kanal adları ve ışık
- DAW kanal adı jak etiketinde görünür (§6.1). Mikser kanal adına (CL5 kanal adı, X32 scribble strip)
  otomatik yazmak **2. aşamada**: kablo + Rio patch yolu izlenerek o kanalın adı fabrika adındaysa DAW
  adıyla değişir (yüklediğim seslerde açık olan D2 ile aynı mekanizma; birlikte yapılır).
- Kaynağın ses ışığı: mevcut kaynak ölçer yolu (`peak`) DAW izleri için de çalışır.

## 7. Aşamalar

**0. Deneme (Mac, tek kanal) — atılacak kod**
- Mac'te JUCE ile en küçük eklenti (AU + VST3): tek kanal, hub, `/bridge`. Sitenin dev sürümünde
  geçici bir sayfa sesi doğrudan çalar (motor değişikliği yok).
- Ölçülecekler: Chrome, Safari (köprü), Firefox'ta bağlantı kuruluyor mu; Safari'de köprü penceresi arka
  plandayken ses kopuyor mu; uçtan uca gecikme; Logic ve Reaper'da (Mert'in Mac'i) yükleniyor mu.
- Derleme GitHub Actions macOS'ta; Mert'in Mac'ine kurulum imzasız olduğu için karantina kaldırma
  gerekir: bunu Remote Control oturumu Mert'in Mac'inde yapar (Mert'e komut yazdırılmaz).
- Çıkış ölçütü: üç tarayıcıda ses geliyor, Safari köprüsü arka planda ≥ 10 dk kopmadan. Safari köprüsü
  tutmazsa WebRTC (yol 3) denemesi açılır, Mert'e sorulur.

**1. Çok kanal, panelde (Mac + Windows, imzasız)**
- Tam eklenti (kanal seçici, durum), hub çok örnek + çok süreç, çerçeve biçimi.
- Site: DAW kaynağı, işçi, titreşim tamponu + saat düzeltme, worklet canlı mod, panel durumu, CSP.
- Testler: domain (DAW kaynağı, jaklar, EXCLUSIVE), işçi (çerçeve çözme, tampon, oran denetleyici;
  sahte saatle), worklet canlı mod; eklenti tarafında JUCE birim testleri (halka bellek, çerçeve);
  e2e: CI'da sahte hub (Node betiği aynı protokolü konuşur) + Chromium; 72 kanal 10 dk akış, kopma yok.
- Performans ölçümü (§6.4 bütçe).
- Kabul: Mac'te Logic ve Reaper, Windows'ta Reaper (kurulum ve deneme Remote Control oturumuyla) 72 kanal
  10 dk kopmadan; Chrome, Edge,
  Firefox, Safari. Ayrı süreçte eklenti çalıştıran bir DAW (ör. Bitwig ya da Reaper'ın "ayrı süreçte
  çalıştır" ayarı) ile çok hub denenir.

**2. Herkese dağıtım**
- Apple Developer (99 $/yıl) ile imza + notarization, `.pkg` kurulum; Windows `.zip` (ya da imzalı
  kurulum). `/plugins` sayfasında indirme. Kanal adlarının mikser kanal adına yazılması (D2 ile).

**3. AAX (Pro Tools)**
- Avid/PACE başvurusu, iLok, AAX derlemesi.

## 8. Riskler

| Risk | Etki | Önlem |
|---|---|---|
| Safari köprü penceresini arka planda kısar | Safari'de kopma | Aşama 0'da ölç; tutmazsa WebRTC. |
| Chrome LNA izni kullanıcıyı şaşırtır ya da politikayla kapalı (şirket bilgisayarı) | Bağlanamaz | Durum + "Bağlan" düğmesi; kapalıysa köprü yolu Chrome'da da çalışır (yedek). |
| DAW'lar eklentileri ayrı süreçlerde çalıştırır | Hub bölünür | Port aralığı + sitede birleştirme. |
| İki saat arasında kayma | Zamanla tık/boşluk | Oran denetleyici; uzun süreli test (1 saat). |
| Bazı DAW'lar zaman konumu vermez ya da durunca processBlock çağırmaz | Kanallar kayar | Konum yoksa örnek sayacı; hub hizalamayı ilk çerçevede kilitler. |
| macOS'ta imzasız eklenti açılmaz | Deneme zorlaşır | Aşama 0-1'de Remote Control ile karantina; aşama 2'de imza. |
| 144 kanal Safari köprüsünde ana iş parçacığını yorar | Panel ağırlaşır | Aktarılabilir buffer; ölç; gerekirse Safari'de üst sınır. |
| Başka bir site loopback portuna bağlanmayı dener | Gizlilik | `Origin` denetimi, yalnız loopback. |
| JUCE gelir sınırı (20 000 $) aşılırsa | Lisans | Indie'ye geçiş (40 $/ay). |

## 9. Yapımcıya bırakılanlar
- WebSocket sunucu kütüphanesi (izin verici lisans), port aralığının tam değeri, çerçeve boyutu
  (5 ms öneri), hedef tampon ince ayarı (60 ms öneri), oran denetleyicinin katsayıları.
- Kurulum dosyasının biçimi ve indirme dosyalarının nerede barınacağı (Vercel statik ya da Supabase Storage).
- Eklenti penceresinin görünüşü (sade, sitenin koyu temasına yakın; renkler eklentide sabit olabilir,
  site token kuralı eklentiye uygulanmaz).

## 10. Claude'un kararları (Mert kontrol etsin)
- Eklenti DAW çıkışını susturmaz; kullanıcı DAW çıkışını kendisi kapatır.
- 16-bit taşıma, sıkıştırma yok; hedef gecikme ~70–90 ms.
- DAW kaynağı, yüklediğim sesler ve sitenin sesleriyle birlikte seçilemez.
- DAW kanal adı önce yalnız jak etiketinde; mikser kanal adına yazma 2. aşamada.
- Oynatıcı DAW seçiliyken devre dışı.
