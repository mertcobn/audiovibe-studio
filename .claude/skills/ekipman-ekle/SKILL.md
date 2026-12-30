---
name: ekipman-ekle
description: audiovibe studio'ya yeni mikser, stage box, splitter ya da cihaz eklerken veya CL5, X32, DM7'yi birebir yaparken kullan; Mert "MODEL ekle, yap" dediğinde ya da görünüm, tuş, menü, ses, Rio/Dante işi istediğinde.
---

# Ekipman ekle (audiovibe studio)

Bu skill CL5, X32 ve DM7 işlerinde Mert'in söylediklerinden ve tekrar eden hatalardan çıkarıldı (9-20 Aralık 2026). Adım adım teknik rehber depoda `docs/yeni-ekipman.md`'dedir. Bu skill onu **ne zaman bitmiş sayılacağı**, **Mert'in değişmez kuralları** ve **bilinen tuzaklar** ile tamamlar. İkisi çelişirse bu skill kazanır. Mert'in bu konuşmada yazdığı her şey ikisinden de üstündür.

## 0. İlk iş (her başlıkta, başka bir şey okumadan)

1. Proje hafızası: `studio.md`, `devices-status.md` (memory araçlarıyla; dosya değil).
2. Depoda: `CLAUDE.md`, `docs/handoff.md` içinde **yalnız "Şu an" bölümü** (`grep -n` ile bul, `sed -n` ile oku; dosya 45 KB+, bütün okuma), `docs/roadmap.md` E bölümü, `docs/yeni-ekipman.md`, `docs/device-contract.md`.
3. En yakın örnek paketin `CLAUDE.md`'si: mikser → `packages/devices/dm7` (en güncel ve en eksiksiz örnek, Dante'li) ya da `packages/devices/x32` (Dante'siz, girişler doğrudan mikserde); stage box → `rio3224d2`; pasif jaklı cihaz → `splitter32`.
4. Veri: proje dosyalarında `/mnt/project-files/ekipman/<marka-model>/` (`bilgi.md`, `kilavuz*.pdf`, `foto-*.jpg|png`, `ornek-*`).
5. Kontrol listesini (`update_progress_checklist`) bu okumalarla aynı adımda gönder.

## 1. Mert'in değişmez kuralları (bunlar çiğnenirse iş "bitmedi" sayılır)

### 1.1 "Birebir" ne demek
- Görünüm gerçek cihazın **%100 aynısı**. Mert'in sözleri: "basit bir varyasyonu gibi", "%75-80 değil %100 istiyorum", "renkler bi garip, logolar yazılar yok". Renkler, logolar (marka logosu dahil, ör. Behringer, YAMAHA), model yazısının yazı tipi, bütün düğme etiketleri, bölüm yazıları, numaralar, fader skalaları, LED'ler, vidalar, USB girişleri, havalandırma delikleri, ekranların içeriği.
- **Fotoğraf yok.** Ne panel zemini olarak ne parça olarak; depoya da siteye de fotoğraf girmez (Mert 19 Ara: "fotoğraf olmasın ama yine birebir aynı şekilde tasarım"). Her şey SVG + cihazın kendi css'i ile çizilir. Logolar fotoğraftan potrace ile vektöre çevrilir (görsel kopyalanmaz). Fotoğraf yalnız ölçü ve karşılaştırma içindir.
- **Bakış açısı: karşıdan, operatörün oturduğu yerden** (Mert 20 Ara, DM7 örnek: "açısı, bakışı güzel olmuş"; CL5 da buna çevrildi). Tam tepeden düz 2 boyutlu görünüm değil, fotoğraf gibi eğik çekilmiş perspektif de değil: üreticinin ön fotoğrafındaki gibi gövde, yan duvarlar, kol dayama görünür; kontroller düz ve kullanılabilir kalır. Örnek kodlar: `packages/devices/dm7/src/ui/panel/Body.tsx`, `packages/devices/cl5/src/ui/Console.tsx` (`ConsoleBody`).
- **Beyaz ya da düz renk zemin yok**; çizimin arkası şeffaf.
- **Oranlar gerçek**: cihazlar arası boy farkı gerçek ölçülere uymalı (Mert 20 Ara: "dm7 biraz dar mı, cl5 kadar büyük değil mi normalde"). Veri sayfasındaki genişlik/derinliği tasarım belgesine yaz, tuval boyunu ona göre seç.
- Ekran yazılarının boyu ve yazı tipi gerçek ekrandan ölçülür (DM7: Source Sans 3, `@fontsource` ile paketli; boylar fotoğrafla ölçüldü, eskisi %30 küçüktü). Yazı esnemez, kaymaz, taşmaz, üst üste binmez.

### 1.2 "Çalışıyor" ne demek
- **Her fiziksel kontrol çalışır**: her tuş, knob, fader, ekran, dokunmatik alan, menü düğmesi. Mert 19 Ara: "hiçbir tuş, ekran vs çalışmadan mixer nasıl bitecek, CL5 gibi birebir aynısı çalışır halde olması gerekmiyor muydu". Görünümü bitip içi boş bir mikseri asla "bitti" diye raporlama.
- Basılan şey **duyulmalı**: EQ, dinamik, efekt, insert, Premium, GEQ, monitör, CUE, osilatör, talkback, bus, matrix, sahne çağırma. "Durumda saklanıyor ama duyulmuyor" olan her madde açık listeye yazılır. Mert her mikserde sorar: "efektler, sinyal işlemciler çalışıyor mu, komple aynı CL5 gibi?" CL5 DSP'si yeniden kullanılır (`@audiovibe/cl5/dsp/*`, Premium `@audiovibe/cl5/model/premium`).
- Ekranlar **canlı**: durumdan çizilir (kanal adı, gain, fader, sayaç, seçili kanal); resim değil.
- Menüler ve ekranlar **kılavuzla birebir**: sekme adları, sıraları, yerleşim, pencereler, düğme yazıları. Kılavuzdaki her ekran açılır, içi dolu olur.

### 1.3 Kontrol hissi (Mert'in elle yaşadığı hatalar)
- **Fader yalnız başından tutulur**: raya basmak ya da tıklamak oynatmaz; baş tutulduğu noktadan izler; SHIFT ince ayar; tekerlek yalnız başın üstündeyken (Mert 10 Ara, CL5 ve DM7'de aynı).
- **Knob elde kalmaz**: bırakınca durur (X32'de "tıkladım dönüyor, elimde kalıyor, tekrar tıklamadıkça değişmeye devam ediyor" hatası). `pointerup` her zaman `window`'a bağlanır, kayıp pointer'da da bırakılır; kalıp `packages/devices/x32/src/ui/controls.tsx` (`useHold`). Tekerlek ±1 adım; sürükleme yukarı/aşağı.
- Basılı tutulacak tuşlar (SHIFT+tuş, SEL basılıyken komşu SEL) gerçek cihazdaki gibi çalışır.

### 1.4 Kaynak ve kablo kuralları (gerçek dünyadaki gibi)
- **Dante'li konsol (CL5, DM7, Rio alan her mikser)**: kaynak varsayılan olarak **Rio'dan Dante ile** gelir. Arkadaki INPUT'a kendiliğinden takılmaz. Hiç Rio yoksa panel bir şey yazmaz (Mert, 30 Aralık 2026), Rio girişleri yetmiyorsa "n kanal için Rio girişi yok". Arka INPUT yalnız kullanıcı elle bağlarsa ya da splitter üzerinden. Yeni mikser `apps/web/src/domain/catalog.ts` `DANTE_MIXERS`'a eklenir.
- **Dante'siz mikser (X32 gibi)**: kaynak doğrudan mikserin IN'ine takılır, Rio yok.
- **Dante'li + Dante'siz birlikte (CL5 FOH + X32 MON)**: Analog splitter 32 **zorunlu** ve kendiliğinden eklenir (kaynak → IN, A → Rio, B → X32); eski projelere açılışta eklenir, sonuncusu silinemez. Yeni mikser bu kurala `needsSplitter`/`shareSource` (`apps/web/src/domain/workspace.ts`) ile uyar.
- Rio head amp'ını mikser yönetir; Rio panelindeki gain ile mikserin gain'i iki yönlü eşitlenir. Rio UNIT ID'si kanal eşlemesini belirler (DM7: Y1 → ilk Dante bloğu, Y2 → sonraki).
- **FOH ya da MON kullanıcının seçimi.** Yalnız açık olan mikser çalar; oynatıcıdaki FOH/MON düğmesi çalan mikseri değiştirir. İki mikserin aynı anda çalması **istenmiyor** (Mert 11 Ara).
- PHONES kablosuz duyulur (gerçekte de main/CUE'yu verir). Hoparlörden duymak için kablo gerekir.
- **Hazır kurulum yok**: tek tıkla "bitmiş" proje kurulmaz; cihaz eklemek boş bir cihaz açar, kabloları kullanıcı çeker (Mert 12 Ara).

### 1.5 Kaynak arama: tahmin yok
- Önce kılavuz (yalnız ilgili sayfalar). Kılavuz yetmezse **web**: üreticinin eğitim videoları (YouTube), forumlar, bayi sayfaları, kullanıcı ekran görüntüleri. Mert 20 Ara: "gerek YouTube gerek forumlar satıcılar eğitim videoları, gerçeklerini bulup doğrudan düzelt". Bulunanı koda/CLAUDE.md'ye kaynağıyla yaz (ör. "DM7 eğitim videosu #5, 10:47", "RM s.342").
- Hiçbir yerde bulunamayan davranış tahminle değiştirilmez: kodda `TODO(verify)`, fark listesinde "bulunamadı: <nerelere bakıldı>", roadmap'te "gerçek cihazda denenmeli". Mert'e "internette yok mu araştırdın mı" dedirtme (MON METER örneği): araştırdığın yerleri raporda say.
- usa.yamaha.com ve www.youtube.com ağda açık; başka bir site proxy'de kapalıysa aynı bilgiyi veren açık bir kaynak dene, yoksa raporda söyle.

### 1.6 Kendin bak, kendin karşılaştır
- Mert'in sözü: "Ekran görüntüsünü sen alıp karşılaştıracaksın", "her tuşa bas, ekran görüntüsü al, yanlış hatalı yerleri düzelt".
- Her görünüm ve ekran işinde Playwright ile ekran görüntüsü al (kendi bakışın için `deviceScaleFactor: 1`, Mert'e gidecek görsel için 2), fotoğrafla **bölge bölge** karşılaştır. En güvenilir yol: fotoğraf kırpıntısını sitenin görüntüsünün üstüne yarı saydam bindirmek (kayık yazı, yanlış boy, eksik parça hemen görünür).
- Ekran yazıları için otomatik denetim: her ekran, sekme, pencere için taşma / ekran dışı / üst üste yazı taraması (örnek `packages/devices/dm7/e2e/screen-text.mjs`). Yeni mikserde bunun kopyası yazılır ve temiz çıkana kadar düzeltilir.
- Her yeni ekran test edilmekle kalmaz, **ekran görüntüsüyle de bakılır** (DM7 1-7 listesinde bu atlandı, hafızaya "yalnız test edildi" diye düştü; tekrarlama).
- Karşılaştırma görseli: üstte fotoğraf, altta site, genişlik ≤ 2000 px, proje dosyalarına `ekipman/<marka-model>/karsilastirma-<ne>.png`. Aynı görseli tekrar tekrar açma.

### 1.7 Panel ve metin
- Panel az konuşur: açıklama cümlesi, ipucu, gri örnek yazı, reklam cümlesi yok; etiket ve düğme yeter.
- Panel metinleri Türkçe, i18n anahtarıyla (`src/i18n/tr.json` ve `en.json` birebir). Cihaz, jak, menü adları her zaman İngilizce, cihazda yazdığı gibi.
- Renk yalnız `apps/web/src/styles/tokens.css`'te; cihaz renkleri cihazın kendi css'inde.

### 1.8 Askıda / istenmeyen
- **Mikser dosyası içe/dışa aktarma (.scn, .CLF, .dm7f…) ASKIDA** (Mert 19 Ara: "sonra yapacağız"). Kendiliğinden başlama; Mert açıkça isterse yap. Gerçek biçim yayımlanmamışsa sitenin kendi biçimi olduğunu açıkça söyle.
- Gerçek donanıma bağlantı yok.
- Kılavuzlar, fotoğraflar, telifli sesler depoya ya da herkese açık bir yere konmaz; yalnız proje dosyalarında kalır.

## 2. Çalışma düzeni

- **Onay**: "<model> ekle, yap" ya da "yap / bana sorma / ben kaçtım" = her şeye onay. Tasarım ve plan için onay bekleme. Mert genelde bilgisayar başında değil; bekleyen başlık durmuş başlıktır. Yalnız hedefi değiştiren bir seçim (ör. fotoğrafın siteye çıkması gibi telif riski) için tek bir karar kartı aç ve önerdiğin seçenekle çalışmaya devam et.
- **Dal ve birleştirme**: her iş kendi `claude/<konu>` dalında; kontroller geçince main'e `--no-ff` birleştir ve gönder (Vercel her main push'unda kurar). PR yalnız Mert isterse. Auto mode main'e birleştirmeyi engellerse önce koordinatöre `message_coordinator` ile sor; Mert'in kalıcı onay mesajları: `cmsg_013jr8sJ4izWtfhv49SehpscALWWq71bAKezqgqA7ypHbe` ("daha bana soru sorma her şeyi mainle birleştir") ve `cmsg_013jr8sJ4izWtfhv49SehpscRTfDosQJ6BkpAYRtikVnCf`. Koordinatör ekleyince bir kez daha dene. Paralel başlıklar da main'e birleştirir: `docs/handoff.md` çakışmalarında iki tarafı da koru.
- **superpowers becerileri** her işte (Mert'in isteği): `brainstorming` → `writing-plans` → `executing-plans` → her görevde `test-driven-development` → bitirmeden `verification-before-completion`. Hata olursa `systematic-debugging`.
- **Alt ajan yok**: Mert ya da bir skill istemedikçe.
- **Token** (Mert'in kotası sınırlı, en çok önem verdiği şeylerden): 
  - Bir aşama = bir başlık; büyük işi aşamalara böl, aşamaları koordinatör ayrı başlıklarda açar; aşama bitince başlığı kapat (resolve).
  - PDF'i bütün okuma: önce içindekiler (`pdftotext -f 1 -l 4`), sayfa haritasını `bilgi.md`'ye ve tasarım belgesine yaz, sonra yalnız o sayfalar (`pdftotext -f N -l M`, resim gerekirse `pdftoppm -f N -l N -r 100`). **Basılı sayfa no ile PDF sayfa no farklı olabilir**: ilk okumada ofseti bul ve `bilgi.md`'ye yaz.
  - Uzun çıktıların kuyruğunu oku (`| tail`), büyük dosyaları `grep`le.
  - Kırılan testi tek başına yeniden çalıştır; bütün takımı yalnız aşama sonunda.
- **Kullanım biterse**: kaldığın yer plan dosyasındaki işaretli kutulardır; `send_later` ile yeniden dene (Mert'in son kuralı: saatte bir; eski kural 30 dk). Mert "token yenilenince devam etme, dur" derse dur.
- **Hafıza**: her karar öğrenildiği anda `devices-status.md`'ye kısa yazılır (Mert'in onayı, bilerek farklı bırakılan şey, açıklar). Uzun bilgi repoya (paket `CLAUDE.md`, tasarım, roadmap).

## 3. Aşamalar ve her birinin bitiş ölçütü

Her aşama ayrı başlık. Plan dosyası `docs/superpowers/plans/<tarih>-<slug>.md` içinde aşamalar işaretli kutularla (örnek: `2026-12-19-dm7.md`).

| # | Aşama | Bitti sayılması için |
|---|---|---|
| 1 | Veri denetimi + tasarım + plan + paket iskeleti | Eksik veri tek mesajda istendi (zorunlu eksik yoksa devam); sayfa haritası `bilgi.md`'de; tasarım `docs/superpowers/specs/<tarih>-<slug>-design.md` (kapsam, jak listesi, Rio/Dante/splitter kuralı, ses, durum alanları, TODO(verify)); `model.ts` + `deviceModelContract` testi geçiyor; CI listelerine paket eklendi. |
| 2 | Görünüm birebir (ön + arka) | 1.1'deki her madde; logolar potrace; karşıdan bakış; bölge bölge bindirme yapıldı; karşılaştırma görselleri proje dosyalarında; fark listesi boş ya da "bilerek farklı" gerekçeli. |
| 3 | Bütün fiziksel kontroller | Her tuş/knob/fader için jsdom testi ya da kontrol listesi testi (örnek `dm7/src/ui/panelChecklist.test.tsx`: kılavuzun üst panel listesindeki her kontrol bir durum değiştirir); 1.3 kontrol hissi. |
| 4 | Ses + panel bağlantısı | Worklet (CL5 DSP), `Host`/`Tab`, katalog, `deviceViews`, `deviceModels`, ikon; kaynak kuralı 1.4; uçtan uca sinyal testi (örnek `dm7/src/audio/signalFlow.test.ts`); tarayıcı turu `apps/web/e2e/<slug>.mjs` ses ve ölçer hareketini doğruluyor. |
| 5 | Rio / Dante (Dante'li mikserde) | UNIT ID eşlemesi, Rio HA iki yönlü, Rio çıkışları gerçek Dante çıkış patch'iyle, uyarılar; eski projeler açılıyor. |
| 6 | Ekranlar canlı + menüler tek yerden | Menüler tek dosyada (örnek `ui/screen/specs.ts`) ve testli (`src/menus.test.ts`); kılavuzdaki her ekran açılıyor ve içi dolu; dokunmatik alanlar çalışıyor. |
| 7 | Gerçeğiyle birebir geçiş (kılavuz + web) | Her ekran/menü kılavuz sayfasıyla ve web kaynaklarıyla karşılaştırıldı; fark listesi `ekipman/<marka-model>/kilavuz-farklari.md` (✅ kapandı / ⬜ açık / bilerek farklı + kaynak); "duyulmuyor" maddeleri kapatıldı ya da listede. |
| 8 | Yazı ve görsel denetim | Yazı denetim betiği temiz; her tuşa basılıp ekran görüntüsü alındı; önce/sonra görselleri proje dosyalarında. |

Bir mikser ancak 2-8 bittiğinde "hazır" denir. Daha önce Mert "ne kaldı" derse eksikleri maddeleyip açıkça "henüz bitmedi" de.

## 4. Kontroller (birleştirmeden önce, hepsi)

- Paket: `cd packages/devices/<slug> && npx vitest run && npx tsc -b && npx oxlint src`
- Panel: `cd apps/web && npx vitest run && npx tsc -b && pnpm lint && pnpm build`
- Tarayıcı turu: `node apps/web/e2e/<slug>.mjs` (sesli adımlar `E2E_OPUS` ister); CL5, X32 ve diğer mikserlerin turları bozulmamalı (`panel.mjs`, `x32.mjs`, `dm7.mjs`).
- Yazı denetimi: `node packages/devices/<slug>/e2e/screen-text.mjs` (paketin vite sunucusu açıkken).
- `*.tsbuildinfo` değişikliklerini geri al. Yeni paket `.github/workflows/ci.yml`'de birim testi, tip denetimi ve (arayüz varsa) lint listelerinde.
- CI sonucu: `gh api "repos/mertcobn/audiovibe-studio/actions/runs?branch=<dal>"`.
- Bilinen kırılgan test: panelde "leaving one saved work…" tam takımda zamanlamadan düşebilir, tek başına geçer; tek başına çalıştırıp doğrula, gizleme.
- Başka bir mikseri bozma: CL5'e, X32'ye, Rio'lara dokunan değişiklikte onların testleri ve turları da koşar.

## 5. Bilinen tuzaklar (yaşandı, tekrarlama)

1. Görünümü bitirip "mikser hazır" demek → Mert'i en çok kızdıran hata (19 Ara). Çalışmayan tuş varken "bitti" yok.
2. Logoyu ya da marka yazısını atlamak ("Behringer logosunu koymadım") → logolar her zaman çizilir.
3. Model yazısını herhangi bir yazı tipiyle yazmak → fotoğraftan vektörleştir.
4. Fotoğrafı zemin yapmak → kesin hayır.
5. Tepeden düz 2B ya da fotoğraf gibi eğik bakış → karşıdan operatör bakışı, kontroller kullanılabilir.
6. Mikseri yanlış oranda çizmek (DM7 dar kaldı) → veri sayfası ölçüleri.
7. Menüyü kılavuz resmine bakmadan "makul" bir düzenle yapmak → sekme mi, alt ekran düğmesi mi, tek sayfa mı, kılavuzdaki gibi (DM7 MONITOR 4 satırlı tek sayfa, SETUP sekmesiz GENERAL ekranı çıktı).
8. Eşit olmayan ölçekle büyütülen menü penceresinde yazının boyuna uzaması → yazıyı geri sıkıştır ya da düzeni gerçek orana göre kur.
9. Düğme yazısı ortalanmamış (`dominantBaseline="central"` kullan), taşan sekme adları.
10. Kaynağı Rio'suz projede arka INPUT'a kendiliğinden takmak (Dante'li mikserde) → Rio'dan gelir, yoksa uyar.
11. "Kılavuzda net değil" diye bırakıp web'e bakmamak → video/forum/bayi ara, bulamazsan nerelere baktığını yaz.
12. Kanal adlarını sitenin seslerine göre sabitlemek → kullanıcı kendi sesini yüklerse mikser fabrika ayarında açılır (adlar, renkler, logolar fabrika); yalnız sitenin sesleri seçiliyse hazır isimler ve line check.
13. Sesi olmayan ama çizilmiş düğme ("yalnız çizildi") → ya bağla ya da açık listesine yaz ve raporda söyle.
14. handoff.md'yi ya da PDF'i bütün okumak, aynı görseli tekrar tekrar açmak → token kaybı.
15. Mert'e yerel komut söylemek → o web'den çalışır: "nereye tıklanır" anlat.

## 6. Mert'e rapor

- Sade Türkçe, kısa (Mert uzun süredir yoksa 80 kelimeden az). Önce sonuç, sonra nerede görülür: site → proje → hangi sekme → hangi düğme.
- Karşılaştırma görselini ekle (`attached_outputs`), tek satırla göster.
- Açık kalanlar ve "gerçek cihazda denenmeli" olanlar; kaynağı bulunamayanlarda nerelere bakıldığı.
- Mert'ten bir şey gerekiyorsa en başta. Soru sorma alışkanlığı yok: yalnız hedefi değiştiren seçimde karar kartı.
- Bitince başlığı kapat; sonuç hemen gönderilir, toplu rapor için bekletilmez.
