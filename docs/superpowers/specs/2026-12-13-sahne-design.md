# Sahne: gerçekçi sahne kurulumu — tasarım

Tarih: 13 Aralık 2026 · Durum: Mert'in onayını bekliyor · Yol haritası: F3'ün yerini alır (aşağıda §10)

## 1. Amaç ve neden

Mert (12 Aralık 2026): "gerçek bir sahne kurma… ekipmanlar dinamik şekilde eklensin… gerçek görünen bir sahne içi görüntüsü olsun, mevcut route'a göre kablolar çekilip dinlensin, aynı gerçek hayattaki gibi."

Bugün hoparlör, wedge ve IEM ayrı birer sekmede duruyor. Her birinde bir jak listesi ve "Dinle" düğmesi var, kabloyu da jak jak tıklayarak takıyorsun. Kullanıcı sahnesini göremiyor: neyin nerede durduğunu, hangi kablonun nereye gittiğini bilemiyor. Dinlerken de yalnızca sol, orta ya da sağ fark ediyor.

Yeni durumda sahnedeki her şey (PA, sub, side fill, wedge, IEM) tek bir **Sahne** sekmesinde olacak. Eklenen her şey gerçek sahnedeki yerine kendiliğinden gider. Kabloları kullanıcı sahnede çeker. Kullanıcı sahnede nerede durduğunu seçer ve sesi oradan duyar. Böylece "IEM ekleyip tıklama" işi ortadan kalkar ve her şey tek yerde olur.

## 2. Hedefler, hedef olmayanlar, istenmeyenler

**Hedefler**
- Tek bir Sahne sekmesi olacak. Hoparlör, wedge ve IEM ayrı sekme olmaktan çıkar.
- Eklenen cihaz kendi yerine gider. Sahne, eklendikçe bozulmadan büyür.
- PA eklenince L ve R birlikte gelir. Sub eklenirken dizilim seçilir: L/R yığın, orta dizi, endfire veya cardioid.
- Kabloyu kullanıcı sahnede sürükleyerek çeker ve kablo sahnede çizilir.
- Dinleme, kullanıcının sahnede durduğu yere göre olur.
- Cihaz sayılarına sınır konur. Sınırlar en kalabalık sahnede bile sayfanın akıcı kalacağı biçimde seçilir.

**Hedef olmayanlar (bu işte yok)**
- 3D/WebGL. Mert 2'yi seçti: salondan bakış, SVG.
- Serbest yerleştirme, yani cihazı istediğin yere bırakmak. Yalnızca sıra değiştirilebilir (§5.3).
- Uzaklığa göre gecikme (ms). Ses motoru dinlemeyi bir kazanç tablosuyla yapıyor. Gecikme ayrı bir iş olarak §11'de duruyor.
- Hazır sahne ya da şablon. Mert: kurulumu kullanıcı yapar.
- Yeni hoparlör markaları ve modelleri.

**İstenmeyenler (teknik olarak çalışsa bile başarısız sayılır)**
- Ekle düğmesi kabloyu da takarsa. Mert'in 13 Aralık kararı A: kablo kendiliğinden takılmaz.
- Sahne kalabalıklaştıkça cihazların üst üste binmesi, kabloların okunmaz bir yumağa dönmesi ya da düzenin kayması.
- Sahne sekmesi açıkken CL5'in ya da sesin takılması.
- Açıklama cümleleri, ipuçları, gri örnek yazılar. Panel az konuşur: etiket ve düğme yeter (CLAUDE.md).

## 3. Mert'in kararları

| Tarih | Karar |
|---|---|
| 12 Ara | PA eklenince L ve R hoparlör birlikte eklenir. Sub için dizilim seçilir (endfire, cardioid). Wedge ve IEM kendi yerine gider. Sahne dinamik büyür. Sınırları Claude belirler. |
| 13 Ara | **Kablolar: A.** Cihaz kablosuz gelir, kabloyu kullanıcı sahnede çeker. Mikserdeki routing'e bakılarak kablo kendiliğinden takılmaz. |
| 13 Ara | **Görünüm: 2.** Sahneye FOH'tan, hafif yukarıdan bakılır. Cihazlar gerçekçi çizimlerdir, kablolar yerdedir. Bir düğmeyle aynı sahnenin kuşbakışı planına geçilir. |
| 13 Ara | **Dinleme: nerede durduğuna göre** (Claude önerdi, Mert itiraz etmedi). Bugünkü tek cihazı dinleme ("Dinle") de kalır. |

## 4. Yaklaşımlar

1. **Kuşbakışı plan (2D SVG).** En ucuz ve en sağlam yol, büyüdükçe bozulmaz. Ama "gerçek sahne" hissini vermiyor. Bu yüzden yalnızca ikinci görünüm olarak kalıyor.
2. **Salondan bakış (eğik SVG) + plan düğmesi. Seçildi.** Tek bir sahne modeli var, konumlar metre cinsinden. Bu model iki biçimde çiziliyor: eğik bakış ve plan. Hafif kalıyor, DOM'da 1000'den az öğe oluyor. Kablo sürükleme planda kolay. Bedeli şu: her cihaz türü için iki çizim (eğik ve plan) gerekiyor.
3. **Gerçek 3D (three.js).** En gerçekçisi bu. Ama sayfaya yaklaşık 600 kB ekliyor, ekran kartını yoruyor ve CL5 ile birlikte açıkken dizüstünde çökme riski taşıyor. Kablo sürüklemek de zorlaşıyor. Elendi.

## 5. Sahne modeli

### 5.1 Tek gerçek: cihazlar, kablolar ve küçük bir `stage` kaydı

Cihazlar ve kablolar bugünkü gibi `ws.devices` ve `ws.cables` içinde kalır. Kablo yine `from` çıkıştan `to` girişe gider. Çalışma alanına yeni ve isteğe bağlı bir alan eklenir:

```ts
interface Stage {
  pa: 'point' | 'array'                  // PA türü: zemine konan kutu (point) ya da asılı line array
  subs: SubArray                         // sub dizilimi
  order: string[]                        // wedge ve IEM yerlerinin soldan sağa sırası (cihaz kimlikleri)
  at: 'foh' | 'side' | string            // dinleyenin durduğu yer: FOH, yan sahne ya da bir wedge/IEM kimliği
  plan?: boolean                         // kuşbakışı plan açık mı
}
type SubArray = { kind: 'stacks' | 'center' | 'endfire' | 'cardioid'; boxes: number }
```

**Konumlar saklanmaz.** Konumları saf bir fonksiyon her seferinde hesaplar: `layoutStage(ws) → { size, items, jacks }` (`domain/stage.ts`). Aynı cihazlar her zaman aynı düzeni verir. Bu yüzden düzen kaymaz ve eski projeler de kendiliğinden yerleşir. Kullanıcının değiştirebildiği tek şey `order` (sıra).

### 5.2 Sahnenin bölgeleri

Seyirci tarafı aşağıdadır. Bu bölgeler gerçekteki yerleşimdir:

```
              ┌──────────────── UPSTAGE ────────────────┐
   Rio/split  │            [ davul platformu ]           │  Rio/split
              │                                          │
 MONİTÖR ─ ── │   IEM yerleri (2. sıra): ● ● ● ●         │
 dünyası(SR)  │                                          │
 IEM verici   │   wedge'ler (ön sıra):  ◣ ◣ ◣ ◣ ◣ ◣       │
              └──────────────── DOWNSTAGE ───────────────┘
 PA L / side fill L / sub L      orta sub dizisi       PA R / side fill R / sub R
                                    ……  seyirci  ……
                                      [ FOH ]
```

- **Ön sıra (downstage):** wedge'ler. Her wedge bir müzisyen yeridir ve müzisyene, yani upstage'e doğru bakar.
- **İkinci sıra:** IEM kullanan müzisyenlerin yerleri. Burada bodypack ikonu durur.
- **Monitör dünyası (stage right, sahnenin yanı):** IEM vericileri bir rack içinde durur. Projede ikinci mikser (MON) varsa o da buradadır. IEM'in kablosu buradaki vericinin L/R girişine takılır, gerçekte de böyledir.
- **Kanatlar (sahnenin iki yanı):** PA L ve R. Türü `point` ise yere konmuş bir kutu (sub'ların üstünde), `array` ise asılı bir dizi olarak çizilir. Side fill de kanatlarda, sahneye bakar.
- **Sub'lar:** dizilime göre yerleşir (§6.2).
- **Upstage:** davul platformu (süs) ve stage box'lar (Rio, splitter). Rio'ların OUT jakları burada kablo verir.
- **FOH:** seyircinin arkasında, ilk mikserin masası. CL5 OMNI OUT ve X32 OUT kabloları buradan yola çıkar. Gerçekte bunlar multicore'la sahneye gelir. Çizimde FOH'tan sahneye tek bir kalın "multi" kablo gider ve kablolar sahne kenarında oradan ayrılır.

### 5.3 Büyüme kuralları (`layoutStage`)

- Ön sıradaki yer sayısı = wedge sayısı, ikinci sıradaki = IEM sayısı. Yerler eşit aralıklıdır ve her yer en az 1,6 m genişliktedir.
- Sahne genişliği = max(10 m, kalabalık sıranın yer sayısı × 1,6 m + kanatlar). En çok 24 m olur. Derinlik sabit 8 m'dir, monitör dünyası ve kanatlar sahnenin dışında kalır.
- Görünüm `viewBox`'ı sahne büyüdükçe hesaplanır ve sekmeye sığdırılır (bugünkü `FitFrame` gibi). Cihaz çizimleri metre cinsinden ölçeklenir, ama ekrandaki boyutun bir alt sınırı vardır, böylece hep tıklanabilir kalırlar.
- **Sıra değiştirme:** bir wedge ya da IEM yerini sürükleyip başka bir yere bırakınca yer değiştirir (`order`). Serbest bırakma yoktur, böylece düzen bozulamaz.
- Yeni wedge ya da IEM, sıranın ortasına en yakın boş yere değil, sona eklenir. Sona eklemek, kullanıcının kurduğu sırayı korur. Bu Claude'un kararı.

## 6. Ekleme ve sınırlar

### 6.1 Sahne sekmesinin ekleme çubuğu

Sahnenin üstünde düğmeler durur: **PA · Sub · Side fill · Wedge · IEM · Tonmeister IEM**. Bunlar artık `+ Cihaz` kataloğunda ve ekipman sayfasındaki "Sahne" adımında yer almaz, çünkü her şey tek yerde olacak. Ekipman sayfasında mikser, stage box, splitter ve kaynak kalır.

- **PA:** iki cihaz ekler: `PA L` ve `PA R` (tür `pa`, adlar İngilizce). Hemen ardından küçük bir seçim gelir: `Point source` / `Line array` (`stage.pa`). Tek PA çıkarılırsa çifti de çıkar.
- **Sub:** önce dizilim seçilir: `L/R stacks` · `Center array` · `End-fire` · `Cardioid`. Sonra kutu sayısı (aşağıdaki tablo). Dizilim sonradan Sahne'de değiştirilebilir. Kablo verilen giriş sayısı dizilimle belirlenir: L/R ve cardioid'de iki taraf olduğu için iki `sub` cihazı (`Sub L`, `Sub R`), orta ve endfire'da ise tek `sub` cihazı (`Sub`) olur. Hangi kutuda kaç giriş olduğu bir aygıt sorunu değil, dizinin kendi iç bağlantısıdır (LINK). Kutular arası link kablosu çizimde kendiliğinden görünür, kullanıcı yalnızca dizinin girişine kablo çeker. Dizilim değişip giriş sayısı ikiden bire inerse, `Sub L`'nin kablosu `Sub`'a geçer. `Sub R`'nin kablosu ise çıkar, ve bunu kullanıcıya bugünkü cihaz çıkarma uyarısı gibi bir onayla sorar. Birden ikiye çıkarsa kablo `Sub L`'de kalır.
- **Side fill:** L ve R çifti olarak eklenir.
- **Wedge, IEM, Tonmeister IEM:** her basış bir tane ekler. Eklenen, sıranın sonuna gider.

### 6.2 Sub dizilimleri

| Dizilim | Kutu | Yer | Sahnede (yan, arka) bas | Not |
|---|---|---|---|---|
| L/R stacks | taraf başı 1-4 | PA'nın altında, iki kanatta | tam | bugünkü davranış |
| Center array | 2-8 | sahne önünde, ortada yan yana | biraz az (−3 dB) | |
| End-fire | 2-4 sıra | ortada, ileriye doğru arka arkaya | çok az (−12 dB) | ileriye toplar |
| Cardioid | taraf başı 3-4 | iki kanatta üst üste, biri ters | çok az (−15 dB) | ters kutu çizimde arkaya bakar |

Desibel değerleri bir site tahminidir. Gerçekte frekansa ve aralığa bağlıdırlar. Tek bir tabloda tutulurlar ve `TODO(verify)` ile işaretlenirler.

### 6.3 Sınırlar (Claude'un kararı)

| Ne | En çok | Neden |
|---|---|---|
| PA | 1 çift (L+R) | bir ana sistem |
| Sub kutusu | toplam 8 | sahnede 8 kutu fazlasıyla yeterli, çizim sade kalır |
| Side fill | 1 çift | |
| Wedge | 16 | CL5'in 24 MIX'i var ama sahnede 16 wedge zaten büyük bir sahne. 16 yerle sahne 24 m'ye sığar |
| IEM (Tonmeister dahil) | 15 | bugünkü sınır, değişmez |

En kalabalık sahnede ses verenler: 2 PA + 2 sub girişi + 2 side fill + 16 wedge + 15 IEM = 37 cihaz, 52 kablo. Çizim, perspektif ve çizgilerle 1000'den az SVG öğesi eder. Ölçüm bunu doğrulayacak (§9).

## 7. Kablo çekme ve çizim

- **Çekme:** bir cihazın girişine (wedge'in IN'i, PA L'nin IN'i, IEM vericisinin L/R'si) basılı tutup Rio'ya ya da FOH'a sürüklenir. Bırakınca o cihazın çıkış listesi açılır (`OUT 1…16`, `OMNI OUT 1…8`, X32 `OUT/AUX OUT`). Dolu jaklar dolu görünür. Bir çıkış seçilince bugünkü `connect` çağrılır, kurallar ve hata metinleri aynı kalır. Ters yön de çalışır: Rio'dan başlayıp cihaza sürükleyebilirsin. Klavyeyle de olur: girişi seç, Enter, listeden çıkışı seç. Bu, testlerin ve erişilebilirliğin yolu.
- **Kablo çıkarma:** bir kabloya tıklayınca seçilir, `Çıkar` ya da Delete tuşuyla çıkar.
- **Hangi sinyal:** çıkış listesinde ve kablonun üstünde, o çıkışa mikserde ne patch'lendiği yazar (ör. `OUT 3 · MIX 3`). Bunun için cihaz sözleşmesine isteğe bağlı bir `outputLabel(state, jack)` eklenir. CL5 bunu OUTPUT PORT'tan, X32 OUT routing'den okur. Bilinmiyorsa yalnızca jak adı yazar. Bu adım 5. aşamada gelir (§8). Kablo, routing'den bağımsız olarak çekilebilir.
- **Çizim:** kablolar yerde, sahne kenarlarındaki "kablo yollarından" gider. Upstage'deki Rio'dan çıkan kablo önce sahnenin yan kenarına iner, oradan yere paralel ilerler, sonra cihaza kıvrılır. Aynı yoldan giden kablolar yan yana demet olur. Çizgiler köşeleri yumuşatılmış dik parçalardır, böylece yumak oluşmaz. Sinyal varken kablo hafifçe parlar. Bunun için bugünkü ölçer verisi kullanılır, saniyede en çok 10 güncelleme.
- **Renkler:** sahne de CL5 gibi kendi görünümüne sahip bir çizim, ama renkler yine yalnızca `tokens.css` içinde tutulur. `--stage-*` token'ları eklenir: zemin, kablo, ışık. Sahne açık ve koyu modda aynı görünür (spec §14: cihaz görünümleri modla değişmez).

## 8. Dinleme

- Sahnenin altında, oynatıcının yanında bir **Neredesin** seçimi olur: `FOH` · `Yan sahne` · her wedge ya da IEM yeri (o cihazın adıyla). Plan görünümünde bir yere tıklamak da aynı işi görür. Seçilen yerde bir dinleyici simgesi durur. Seçim `stage.at` içinde saklanır.
- **Kazanç hesabı** (`domain/stageListen.ts`, saf ve testli): her ses veren cihaz için uzaklık (1/r, en yakın 1 m'de sabitlenir), yönelim (hoparlörün arkası −10 dB, PA'nın sahne içine düşen yanı −12 dB) ve sub dizilim etkisi (§6.2) hesaplanır. Yön, dinleyicinin baktığı yöne göre bulunur: FOH sahneye, müzisyen seyirciye, yan sahne sahnenin ortasına bakar. Sonuç her cihaz için bir sol ve sağ kazançtır (eşit güçlü pan).
- **IEM:** bir IEM yerindeyken `IEM takılı` açılırsa yalnızca o IEM duyulur (bugünkü kural). Kapalıyken müzisyen sahneyi kulağı açık duyar.
- **Ses motoru:** `Listener` tipine isteğe bağlı `gains: [l, r]` eklenir. Varsa `place` yerine bu kullanılır (`packages/engine/src/listen.ts` `listenRows`). CL5 ve X32 zaten `listenRows` çağırdığı için onlarda değişiklik gerekmez. Kazançlar yalnızca cihazlar, kablolar ya da `at` değişince yeniden hesaplanır.
- **Bugünkü "Dinle":** her cihazın küçük menüsünde `Yalnız bunu dinle` olarak kalır (bugünkü `toggleListen`). PHONES dinleme de aynı kalır.
- **Gecikme yok:** bu işte yok (§2). Uzaktaki hoparlör yalnızca daha kısık gelir.

## 9. Performans

- Sahne sekmesi `lazy` yüklenir. Ana paket büyümez.
- `layoutStage` ve kazanç hesabı cihazlar ve kablolar değişmedikçe yeniden çalışmaz (memo).
- Kablo sürüklerken yalnızca sürüklenen çizgi `requestAnimationFrame` ile güncellenir. Sahnenin geri kalanı yeniden çizilmez.
- Kablo parlaması CSS opaklığıyla yapılır, saniyede 10 güncellemeyi geçmez ve görünmeyen sekmede durur.
- Ölçüm: `scripts/perf/measure.mjs`'e "dolu sahne" adımı eklenir (37 cihaz, 52 kablo). Hedefler: açılış < 100 ms, kablo sürüklerken kare süresi < 16 ms, Sahne sekmesi açıkken CL5 çalıyorken ana iş parçacığında artış < 3 puan.

## 10. Eski projeler, dosyalar ve kayıt

- `stage` yoksa açılışta kurulur (`normalizeWorkspace`): `pa: 'point'`, `subs` var olan sub sayısından `stacks`, `order` cihaz sırasından, `at: 'foh'`.
- Eski `listen.side` bilgisi (elle L/R) PA ve side fill'de L/R adını belirler. Fazla PA'lar (çiftten fazlası) silinmez, sınır yalnızca eklemeyi engeller. Bunlar kanatta ikinci kutu olarak çizilir.
- Dosya dışa/içe aktarma ve Supabase: `stage` JSON'a eklenir, veritabanı değişmez. Bozuk `stage` açılış değerine düşer (`parseStage`, `parseListen` gibi).
- `listen` kaydı kalır. Durulan yerin bilgisi `stage.at`'te tutulur.
- Ana ekrandaki kablolama çizimi (`sketch.ts`) değişmez.
- F3 "Sahne haritası" bu işin içinde kapanır.

## 11. Yapım sırası (her aşama ayrı dal ve ayrı birleştirme)

1. **Model:** `domain/stage.ts` (`Stage`, `layoutStage`, ekleme kuralları, PA çifti, sub dizilimleri, sınırlar, normalize ve parse). Tamamen birim testli. Ekranda değişiklik yok.
2. **Sahne sekmesi:** salondan bakış ve plan düğmesi, ekleme çubuğu, sıra değiştirme, cihaz menüsü (ad, çıkar, yalnız dinle). Hoparlör, wedge ve IEM sekmeleri kalkar. Ekipman sayfasındaki "Sahne" adımı kalkar. İlk iş olarak bir çizim taslağı ekran görüntüsüyle Mert'e gösterilir (spec §14: görsel tasarım Mert'le konuşulur).
3. **Kablolar:** sürükleyerek ve klavyeyle çekme, çıkış listesi, kablo çizimi ve demetler, çıkarma.
4. **Dinleme:** Neredesin, kazanç hesabı, motordaki `gains`, sub dizilim etkisi, IEM takılı.
5. **Cila:** çıkış etiketleri (`outputLabel`, CL5 ve X32), kablo parlaması, perf ölçümü, panel e2e turuna Sahne adımı.

## 12. Uygulayıcıya bırakılanlar

- Çizimlerin ayrıntısı (kutu biçimleri, gölge, eğim açısı). 2. aşamadaki taslakla Mert'e onaylatılır.
- Kablo yollarının tam geometrisi ve demet aralığı.
- Uzaklık kazancının sabitleri, yeter ki §6.2 tablosuyla tek yerde dursunlar.
- i18n anahtarlarının adları. Cihaz ve dizilim adları İngilizce kalır.

## 13. Claude'un kararları (Mert kontrol etsin)

- Sınırlar: wedge 16, toplam sub kutusu 8, PA ve side fill birer çift, IEM 15.
- Yeni wedge/IEM sıranın sonuna eklenir. Serbest yerleştirme yok, yalnızca sıra değişir.
- IEM'in kablosu monitör dünyasındaki vericiye takılır. Bodypack müzisyen yerinde durur.
- Sahnedeki cihazlar (PA, sub, wedge, IEM) yalnızca Sahne sekmesinden eklenir, ekipman sayfasından kalkar.
- Sub dizisinin kutuları arasındaki link kabloları kendiliğinden çizilir. Kullanıcı yalnızca dizinin girişine kablo çeker.
- Gecikme bu işte yok.
