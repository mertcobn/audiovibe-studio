# Mikser Paneli: Tasarım Belgesi

Tarih: 7-8 Aralık 2026
Hazırlayanlar: Mert ve Claude (soru-cevap görüşmesi)
Durum: Onaylandı (Mert, 8 Aralık 2026: "gelişebilir şekilde onaylıyorum"). Belge yaşayan bir belgedir, karar değiştikçe güncellenir. İşlev ve mimari konuşuldu; görsel tasarım (UI/UX, renk, tipografi) henüz konuşulmadı, §14.
Önceki belge: `/home/user/PLAN.md` (genel SaaS taslağı). Bu belge onun yerini alır; PLAN.md'den alınanlar §9'da açıkça belirtilmiştir.
Taslak ekranlar: https://claude.ai/artifact/TaRcFbJwaXPQ33gHnrgpPH (1 · Çanta, 2 · Çalışma alanı, 3 · Panel)

Etiketler (CL5 projesindeki gibi):

* **Karar**: Mert'in söylediği ya da onayladığı şey.
* **Öneri**: Claude'un önerdiği, Mert'in tek tek onaylamadığı şey. Uygulanabilir; önemli bir yön değişikliğinden önce Mert'e sorulur.
* **Açık**: Henüz karara bağlanmadı. Kendi başına karar verme, Mert'e sor.

---

## 1. Amaç ve neden

**Karar.** Ses mühendisleri, öğrenciler ve mikserle uğraşan herkesin kullanacağı bir web sitesi. Kullanıcı giriş yapar, çantasına mikser ve cihazlar ekler (Rio, IEM, hoparlör…), sahnesini kurar, gerekirse mikser dosyasını yükler ve mikseri tüm ayrıntılarıyla kullanır: route yapar, kablo çeker, dinler.

**Karar.** Neden: bugün bu iş üreticilerin masaüstü programlarında, dağınık ve kısıtlı biçimde yapılıyor. Bu site hepsini tek bir yerde, web üzerinden ve kullanımı kolay biçimde toplar.

**Karar.** Mikserler ayrı ayrı geliştirilir; bu site onları ve sahnedeki cihazları yöneten **kullanıcı paneli**dir.

**Karar.** Şimdilik ücretsiz. Ödeme, abonelik, plan yok.

## 2. Kitle ve iki çalışma biçimi

**Karar.** İki ayrı çalışma mantığı vardır, panelin sol kenar çubuğunda iki ayrı liste olarak durur:

1. **Projeler** (profesyoneller). Claude'daki projeler gibi soldan seçilir. Ad örneği: "13 Aralık 2026 · XX grubu konseri". Proje açılınca bir çanta kurulur (şu mikser, şu kadar Rio, şu kadar IEM…), sonra cihazlar sekme sekme açılır ve sahne konserden önce eksiksiz kurulup test edilir. Proje hesapta saklanır; kullanıcı silmedikçe aylar sonra açılıp kaldığı yerden devam edilir.
2. **Boş sayfa → Kendi çalışmalarım** (öğrenciler, meraklılar). Boş bir çalışma alanı açılır, kullanıcı istediğini ekler, kurcalar, çıkar. İsterse çalışmasını projelerden ayrı olan "Kendi çalışmalarım" listesine kaydeder.

**Öneri.** İki biçim aynı çalışma alanını kullanır (sekmeler, kablolar, dinleme aynıdır). Fark yalnızca giriş ve kayıttadır:

| | Proje | Boş sayfa |
|---|---|---|
| Başlangıç | Ad + çanta adımı | Doğrudan boş çalışma alanı, "+ Cihaz" |
| Kayıt | Otomatik (değişiklikten birkaç saniye sonra) | Kullanıcı "Kaydet" deyince "Kendi çalışmalarım"a; demezse sayfadan çıkınca kaybolur (çıkarken uyarı) |
| Notlar, kurulum durumu | Var | Yok |

**Öneri.** Bir çalışma sonradan projeye dönüştürülebilir, bir proje çalışma olarak kopyalanabilir (aynı veri biçimi, §8).

## 3. Hedefler, hedef olmayanlar, istenmeyenler

**Hedefler**
* Mühendis bir konserin sahnesini önceden, gerçekteki gibi kurup duyarak test edebilir.
* Öğrenci mikseri açıp kurcalayabilir; isterse en küçük kurulumla (mikser + Rio + 1 IEM) dinleyebilir.
* Projeler aylarca saklanır.
* Kullanım kolay; UI/UX önemli (**Karar**, Mert: "ui ux önemli").

**Hedef olmayanlar (ilk sürüm)**
* CL5 dışında mikser (**Karar**: ilk sürümde seçilebilen tek mikser CL5; diğerlerini Mert sonra ekler). **DM3 iptal** (**Karar**, 8 Aralık 2026): DM3_Web bu planın parçası değildir, hiçbir yerde hesaba katılmaz.
* Aynı çalışma alanında birden fazla mikser (§6.4).
* DAW'dan sanal ses kartıyla ses almak (§6.3, **Karar**: bir sonraki iş).
* Ortak çalışma alanı, aynı projeyi iki kişinin aynı anda düzenlemesi (**Karar**).
* Ödeme, abonelik, ekip/organizasyon, roller (**Karar**).
* Mobil ve tablet. CL5 yalnızca masaüstü/dizüstü; **Öneri**: panel de masaüstü öncelikli, tanıtım sayfası ve giriş ekranları telefonda düzgün görünür.
* Girişsiz mikser kullanımı (**Karar**: her şey girişten sonra).

**İstenmeyenler (teknik olarak çalışsa bile başarısızlık sayılır)**
* CL5'in "gerçek konsolla birebir aynı" ilkesinin bozulması: panel konsola ekstra kolaylık eklemez. Cihazlar da gerçek dünyadaki gibi davranır (**Karar**: mikserler, Rio'lar vs. İngilizce ve gerçek dünyadaki gibi).
* Kablo eksikken ses gelmesi. Zincirde bir halka eksikse ses yoktur (CL5'teki kural aynen geçerli).
* Sitenin bir kullanıcının aşırı kullanımıyla çökmesi (**Karar**: sınır konacak, §10).
* Bugünkü CL5'in herhangi bir davranışının taşıma sırasında bozulması (bkz. §7, regresyon).

## 4. Sitenin yapısı

### 4.1 Tanıtım sayfası

**Karar.** Girişsiz ziyaretçi klasik, tek sayfalık bir tanıtım sayfası görür, sonra giriş yapıp kullanır.

**Öneri.** İçerik: ne olduğu (bir cümle), birkaç ekran görüntüsü (çanta, çalışma alanı, CL5), "Giriş yap / Kayıt ol". Uydurma kullanıcı yorumu ya da rakam yok.

### 4.2 Giriş

**Karar.** Supabase Auth: e-posta ve Google ile giriş. Yayın Vercel.

**Öneri.** E-posta doğrulaması ve şifre sıfırlama (Supabase'in hazır akışları). Giriş sonrası açılış ekranı: son açılan proje ya da çalışma; hiç yoksa boş panel ve "+ Yeni proje / Boş sayfa aç".

### 4.3 Panel

Taslak ekran: "3 · Panel".

* Sol kenar çubuğu: "+ Yeni proje", "Boş sayfa aç", **Projeler** listesi (her satırda ad ve kısa çanta özeti), **Kendi çalışmalarım** listesi, en altta hesap ve ayarlar.
* Proje sayfası (**Öneri**, Mert istemedi, gerekçe: aylar sonra dönen kullanıcı kurulumun nerede kaldığını tek bakışta görsün): ad, "Çalışma alanını aç", çanta özeti, kurulum durumu (ör. "Wedge 3–4: kablo yok"), serbest notlar.
* **Profil** (**Karar**, Mert: sağ üstte Google profil fotoğrafı; ayrıntılar Claude'un önerisi): sağ üstte avatar ve menü (Profil, Tema, Çıkış yap); `/account` sayfasında fotoğraf, ad, e-posta, üyelik tarihi, proje ve çalışma sayısı, tema ve dil tercihi, hesabı sil. Giriş bağlanana kadar misafir yer tutucusu.
* Liste işlemleri (**Öneri**): yeniden adlandır, kopyala, sil (onaylı), dışa aktar, içe aktar.

### 4.4 Çanta

Taslak ekran: "1 · Çanta" (taslakta DM3 ve Tio da görünüyor; ilk sürümde yoklar).

**Karar.** Kullanıcı çantasına mikser ve cihazları ekler; her eleman parça parça eklenip çıkarılabilir, sonradan da.

**Karar.** Hazır sahneler (senaryolar) olabilir.

**Karar.** Mikser dosyası yüklemek isteğe bağlıdır.

**Öneri.** İlk sürümün kataloğu (bugün CL5'te olan cihazlardan): mikser **CL5** (tek seçenek); stage box **Rio3224-D**; **kaynak: sahnedeki grup** (§6.3); PA hoparlör, sub, side fill, wedge, IEM (stereo), Tonmeister IEM. Katalog bir yapılandırma dosyasından okunur; yeni cihaz eklemek yeni bir paket + katalog satırıdır.

**Öneri.** İlk hazır sahneler: "Sadece mikser" (CL5), "Kulaklıkla dinle" (CL5 + Rio + kaynak + 1 IEM), "Kulüp sahnesi" (CL5 + Rio + kaynak + PA L/R, 2 sub, side fill L/R, 4 wedge, 2 IEM, Tonmeister). Hazır sahne çantayı doldurur ve kaynak kablolarını takılı getirir (kaynak her zaman bağlı gelir, §6.3); hoparlör kablolarını takılı getirip getirmediği **Açık** (§12).

### 4.5 Çalışma alanı ve sekmeler

Taslak ekran: "2 · Çalışma alanı".

**Karar.** Çantadaki her eleman çalışma alanında ayrı bir sekmedir. Kullanıcı yönlendirmesini ve kablosunu sekmelerde yapar. Her sekmede o cihaz için ne gerekiyorsa o vardır.

**Karar.** Sahne isteğe bağlıdır. Sahnesi olmayan kullanıcı mikseri kurcalar ama çıkışları yönlendirip dinleyemez. Dinlemek isteyen en az 1 IEM ekler, Rio'nun sayfasından çıkışını alıp IEM'e bağlar ve dinler.

Sekme içerikleri (**Öneri**; her cihazın gerçek karşılığına göre):

* **CL5 sekmesi**: konsolun kendisi, bugünkü arayüzüyle. Konsolun içindeki STAGE görünümü ve sabit hoparlör envanteri kalkar; onların yerini cihaz sekmeleri alır (§7).
  **Karar (8 Aralık 2026).** CL5'in arkasındaki kendi jakları (OMNI IN 1-8, OMNI OUT 1-8) unutulmaz ama ilk sürümde kablo almaz, boş kalır. İleride kullanılacak: Rio'ya girmeden konsolun girişlerine bir tuşla kaynak bağlamak ve çıkışlarını hoparlörlere bağlamak. Model ve dosya biçimi bu jakları baştan tanır (cihazın jak listesinde yer alırlar), yalnızca arayüzde ve kablo takmada kapalıdır.
* **Rio3224-D sekmesi**: Rio görüntüsü; giriş ve çıkış jakları, output patch (Dante kanalı → fiziksel çıkış), head amp gain'leri, bu cihazın bağlantıları. Jaka tıkla → çantadaki hedef cihazın girişini seç → kablo takılır (taslaktaki gibi).
* **Kaynak sekmesi (sahnedeki grup)**: §6.3.
* **Hoparlör, wedge, IEM sekmesi**: hangi jaktan beslendiği, sinyal lambası, dinle anahtarı.
* **"+ Cihaz" sekmesi**: çantaya hızlıca eleman ekler.

**Öneri.** Kablo her iki uçtan da takılıp çıkarılabilir: çıkış jakının bulunduğu sekmeden (Rio OUT 3 → IEM 1 L) ya da girişin bulunduğu sekmeden (IEM 1 L ← Rio OUT 3). Bir giriş yalnızca bir kablo alır; dolu girişler listede soluk gösterilir.

**Açık.** Bütün kabloları bir arada gösteren bir sahne haritası sekmesi gerekir mi (§12)?

## 5. Dil

**Karar.** Panel Türkiye'den girilince Türkçe, başka yerden girilince İngilizce. CL5, Rio ve diğer cihazların arayüzü her zaman İngilizcedir, gerçek dünyadaki gibi.

**Öneri.** Ülke Vercel'in istek başlığından (`x-vercel-ip-country`) okunur; kullanıcı panelde dili elle değiştirebilir, tercih hesabına kaydedilir ve ülkeye üstün gelir. Kütüphane: `i18next` + `react-i18next`. Ülke bilgisi SPA'da istek başlığından okunamadığı için Vercel'in edge middleware'i ya da küçük bir `/api/country` fonksiyonu (`x-vercel-ip-country`) kullanılır. Tanıtım sayfası da iki dillidir.

## 6. Ses ve sinyal akışı

### 6.1 Ortak ses motoru

**Karar.** Yol A: panel, mikser ve cihazlar tek bir uygulamadır ve tarayıcıda **tek bir ortak ses motoru** çalışır. Sinyal sekmeden sekmeye gerçek bir kablo gibi gecikmesiz akar.

Bugün (CL5): kaynak dosyalar Rio girişlerine gelir → Dante → CL5 → OUTPUT PORT → Dante → Rio output patch → Rio jakları → sahnedeki kablolar → hoparlörler → dinle anahtarları → bilgisayarın hoparlörü (PHONES ya da STAGE). Bu zincirin tamamı CL5 projesinin içinde: `src/model/stage.ts`, `src/ui/StageView.tsx`, `src/ui/stageStore.ts`, `src/audio/engine.ts`, `src/audio/rioWorklet.ts`, `src/audio/mixWorklet.ts`, `src/audio/source.ts`.

### 6.2 Yeni yapı (Öneri)

* **Tek AudioContext**, çalışma alanı açıkken yaşar.
* **Dante ağı katmanı**: konsol ve stage box'lar ağdaki ayrı cihazlardır. CL5 64 Dante giriş/çıkışını ağa açar; Rio kendi giriş ve output patch'iyle ağdan okur ve ağa yazar. Rio artık CL5'in parçası değil, çantadaki bir cihazdır. Birden fazla Rio, gerçekteki gibi ağda ayrı cihazlardır.
* **Kablolar** çalışma alanının ortak verisidir (çıkış jakı → cihaz girişi). Ses motoru bu listeden beslemeleri kurar. Zincirde bir halka eksikse cihaz sessizdir.
* **Bilgisayarın hoparlörü**: bugünkü PHONES / STAGE seçimi ve dinle anahtarları çalışma alanı seviyesine çıkar. PHONES = CL5'in kulaklık çıkışı. CL5'teki TALKBACK (bilgisayarın mikrofonu) korunur.
* **Sahnesiz kullanım** (**Öneri**): sahnedeki grubun sesleri Rio'ya kabloyla gelir (§6.3). Çantada Rio yoksa konsolun girişine kaynak gelmez; kullanıcı konsolu kurcalar ama ses yoktur. Bu Mert'in "kurmayan dinleyemeyecek" kararıyla ve gerçek dünyayla uyumludur. "Sadece mikser" hazır sahnesinde bu, kartta açıkça yazar.

### 6.3 Kaynak: sahnedeki grup

**Karar.** İki mod olacak:

1. **Sabit sesler (ilk sürüm).** Bugün CL5'te olan, Mert'in yüklediği 26 kanallık multitrack. Kaynak, Rio'ya **kabloyla bağlı** gelir ve kullanıcı böyle kullanır. Rio görüntüsü yapılır; Rio'nun kendi sekmesinde ayar ve kaynak değiştirilebilir, ses oradan gerçek hayattaki gibi mixer'a gider.
2. **DAW'dan sanal ses kartı (bir sonraki iş, ilk sürümde yok).** Kullanıcı DAW'ının çıkışlarını kanal kanal siteye gönderir, sesler mixer'ın kanallarına girer. Önce Mac, sonra Windows.

**Öneri (mod 1).**
* Kaynak çantada bir cihazdır ("Band / sahnedeki grup"). 26 çıkışı vardır (her biri bir mikrofon ya da DI hattı, adlarıyla: kick, snare…).
* Varsayılan kablolama bugünkü gibidir: kaynak çıkış 1-26 → Rio IN 1-26. Kaynak çantaya eklendiğinde (ya da hazır sahne seçildiğinde) bu kablolar takılı gelir.
* Kullanıcı Rio sekmesinde bir girişin kablosunu değiştirebilir (ör. kick'i IN 30'a taşımak). CL5'in OMNI IN jaklarına takmak ileride gelir (§4.5).
* Source player (oynat/duraklat, durdur, başa al, ±10 sn, konum, loop, info) kaynak sekmesinde ve çalışma alanının alt çubuğunda durur, CL5'in değil.
* Rio'nun head amp gain'i bugünkü gibi çalışır (`channels.json` refGain, AD kırpması).

**Öneri (mod 2, şimdi yalnızca yolu açık bırakmak için).** Tarayıcı bir ses kartı gibi görünemez; DAW'ın sesini almanın yolu, bilgisayarda kurulu bir sanal ses aygıtıdır (Mac'te ör. BlackHole). Site bu aygıtı çok kanallı ses girişi olarak açar ve kanalları kaynak çıkışları gibi sunar. İlk sürümde yapılacak tek şey: kaynak bir "cihaz" olarak soyutlanır, böylece "sabit sesler" ve "DAW girişi" aynı yere takılan iki farklı kaynak cihazı olur. Tarayıcıların çok kanallı giriş desteği mod 2'ye başlamadan önce denenmelidir (risk, §12).

### 6.4 Birden fazla mikser

**Karar.** Gelecekte çalışma alanında birden fazla mikser hem ayrı ayrı seçilebilir hem de aynı Dante ağında olabilir; ileride Dante Controller benzeri bir ekrandan route bile yapılabilir. **Şimdilik ayrı kalır ama geliştirmeye açık bırakılır.** Mert'in önceki notu: en fazla 2 mikser, sekme değişince diğerini durdurmak gibi optimizasyonlar.

**Karar (Claude'un önerisi, Mert uygula dedi).** İlk sürümde çalışma alanında **tek mikser** vardır. Ses motoru ve Dante ağı katmanı baştan çok cihazlı ağa göre kurulur (cihaz kimlikleri, ağdaki kanal adresleri), böylece ikinci mikser ve Dante Controller benzeri route ekranı motoru yeniden yazmadan eklenir.

## 7. CL5'in taşınması

**Karar.** Her şey girişten sonra başlar. audiovibe.dev/cl5 şu an bir demo. CL5 yeni yapıya taşınır.

**Öneri.**
* Taşıma başlarken CL5_Web deposu **dondurulur**: demo olduğu gibi yayında kalır, yeni geliştirme yalnızca yeni depoda yapılır. Dondurmadan önce CL5'in açık dalı (`claude/gifted-heisenberg-w5xy90`, EQ işi) Mert'in kararına göre `main`'e alınır ya da bırakılır; taşıma `main`'den yapılır.
* CL5 yeni depoda `devices/cl5` olur: konsol modeli, ses kodu ve arayüzü taşınır. "Birebir konsol" ilkeleri, `CLAUDE.md` kuralları ve kılavuz sayfa numaralı testler aynen korunur; kılavuz PDF'leri yeni depoya da yalnızca özel depoda kalacak şekilde taşınır.
* CL5'ten çalışma alanına çıkarılanlar: sanal sahne (`stage.ts`, `StageView.tsx`, `stageStore.ts`), Rio (`rioWorklet.ts`, Rio output patch, head amp gain), kaynak ve source player, site kutusundaki VIEW / SPEAKERS PLAY. Konsolun içinde kalanlar: konsolun kendisi (panel, dokunmatik ekran, OUTPUT PORT, Dante ekranları, PHONES LEVEL ve TALKBACK LEVEL knob'ları, ABOUT).
* Konsolun SAVE/LOAD ekranı konsolun içinde kalır; ayrıca çalışma alanı konsolun durumunu projeye kendisi kaydeder.
* **Regresyon ölçütü** (**Karar**: evet, ama gelişime açık): taşınmış CL5, bugünkü Vitest testlerinin (619) ve Playwright betiklerinin hepsini geçer; "Kulaklıkla dinle" ve "Kulüp sahnesi" hazır sahneleri bugünkü demonun duyulan sonucunu birebir verir (aynı patch → aynı ses, aynı seviye). Bu ölçüt taşımanın kendisi içindir; sonrasında Mert'in kararıyla çok şey eklenip değişecek, testler o değişikliklerle birlikte güncellenir.
* audiovibe.dev/cl5 demosu panel yayına girene kadar yerinde kalır. Sonrası **Açık** (§12).

## 8. Kayıt ve paylaşım

**Karar.** Projeler hesapta kalıcıdır. Paylaşım ortak alanla değil, dosyayla yapılır: kullanıcı bir biçimde dışa aktarır, öğrenci yükler, kendi hesabında düzeltir, tekrar dışa aktarıp geri gönderir. Dosyanın nasıl iletileceği kullanıcıya kalmıştır.

**Öneri.** Tek dosya biçimi (JSON, sürüm numaralı):

```json
{
  "app": "audiovibe-workspace",
  "version": 1,
  "kind": "project",
  "name": "13 Aralık 2026 · XX grubu konseri",
  "notes": "…",
  "bag": [
    { "id": "cl5-1", "type": "CL5" },
    { "id": "rio-1", "type": "Rio3224-D" },
    { "id": "band-1", "type": "source-multitrack" },
    { "id": "iem-1", "type": "IEM" }
  ],
  "cables": [
    { "from": "band-1:OUT1", "to": "rio-1:IN1" },
    { "from": "rio-1:OUT1", "to": "iem-1:L" }
  ],
  "devices": {
    "cl5-1": { "console": "CL5'in bugünkü kayıt biçimindeki console nesnesi" },
    "rio-1": { "outputPatch": "…", "gain": "…" }
  },
  "listen": { "play": "PHONES", "switches": ["iem-1"] }
}
```

* `kind`: `project` ya da `work`.
* İçe aktarılan dosya her zaman **yeni bir kopya** olarak açılır, var olanın üzerine yazmaz.
* Daha eski sürümle kaydedilmiş dosyalar açılır (eksik alanlar varsayılanla doldurulur, CL5'teki `saveLoad.ts` mantığı); daha yeni sürüm reddedilir ve kullanıcıya açıklanır.
* Bugünkü CL5 kayıt dosyaları (`app: "cl5-demo-learning"`) içe aktarılabilir: bir çalışma olarak açılır. Dosyadaki `stage` bölümü cihazlara (Rio, kaynak, PA, sub, side fill, wedge, IEM, Tonmeister) ve kablolara dönüştürülür. OMNI OUT'a takılı kablolar ilk sürümde taşınamaz (jaklar kapalı, §4.5); içe aktarırken kullanıcıya hangi kabloların alınmadığı söylenir.

## 9. Teknik mimari

**Karar.** Yayın Vercel. Giriş Supabase (e-posta + Google). Yol A (tek uygulama, ortak ses motoru).

**Öneri.**

* **Yeni, özel tek kod deposu (monorepo)**, pnpm workspaces. Adı **Açık** (§12).
  * `apps/web`: **Vite + React + React Router** tek sayfa uygulaması (SPA), TypeScript. Tanıtım sayfası, giriş, panel, çalışma alanı. (8 Aralık 2026 değişikliği, Öneri: ilk öneri Next.js idi. CL5'in ses motoru Vite'a özgü `?worker&url` importlarıyla AudioWorklet'lerini yüklüyor ve 53 Playwright betiği Vite geliştirme sunucusunun dosya adreslerine bağlı. Next.js bunları desteklemediği için ikisi de yeniden yazılırdı. Vite'ta CL5 olduğu gibi çalışır; Supabase girişi istemci tarafında sorunsuz çalışır.)
  * `packages/engine`: ortak ses motoru (AudioContext, Dante ağı, kablo grafiği, dinleme, source player).
  * `packages/device-kit`: cihaz sözleşmesinin kod karşılığı (tipler), ortak testler, yeni cihaz şablonu (§15).
  * `packages/devices/<cihaz>`: her cihaz kendi klasöründe (**Karar**, 8 Aralık 2026). Mikser de bir cihazdır: `devices/cl5`, `devices/rio3224d`, `devices/source-multitrack`, `devices/iem`, `devices/speaker`… İleride marka marka IEM'ler gibi yeni cihazlar da buraya gelir.
  * `packages/file-format`: dosya biçimi, sürüm dönüşümleri, eski CL5 dosyası dönüştürücü.
  * **Deneme sayfaları** (`/lab/<cihaz>`, `apps/web` içinde; ayrıca her cihaz paketi kendi Vite geliştirme sunucusuyla tek başına açılır): her cihaz panelsiz ve girişsiz tek başına açılır, Mert görünümü ve davranışı kontrol eder; Vercel her dal için önizleme adresi verir. Yalnızca önizleme ortamlarında açıktır.
* **Çalışma alanı tamamen tarayıcıda** çalışır. Sunucu yalnızca giriş, liste ve kayıt içindir.
* CL5 bugünkü yapısını korur: React, Zustand, Immer, Web Audio (AudioWorklet), Vitest, oxlint. Uygulamada tembel yüklenir (`React.lazy`): yalnızca çantada varsa indirilir.
* **Ses dosyaları** (CL5: 40 MB m4a, 26 dosya) bir kez barındırılır. Lisans uyarısı CL5'teki gibi ABOUT'ta. Yeri (Vercel statik / Supabase Storage) **Açık**; Vercel'de statik başlamak varsayılan.
* **Veri (Supabase Postgres)**:
  * `profiles` (kullanıcı id, dil tercihi, oluşturulma tarihi)
  * `workspaces` (id, sahibi, tür: project | work, ad, notlar, `data jsonb` = §8 biçimi, `format_version`, oluşturma/güncelleme tarihi)
  * Row Level Security: kullanıcı yalnızca kendi satırlarını görür ve değiştirir. Paylaşım dosyayla olduğu için başka erişim kuralı yok.
* **Kayıt**: proje değişiklikten birkaç saniye sonra otomatik kaydedilir (tek satır güncellemesi). Ses durumu (metreler vb.) kaydedilmez.
* **Adres** (**Karar**): henüz belli değil, kesin değişecek. Şimdilik Vercel'in verdiği geçici adres (`<proje>.vercel.app`) kullanılır. Alan adı gelince Vercel'e eklenir ve Supabase ile Google giriş ayarlarındaki yönlendirme adresleri güncellenir; kodda adres sabit yazılmaz, ortam değişkeninden okunur.
* PLAN.md'den kalanlar: TypeScript strict, Tailwind, shadcn/ui (panel için; CL5 kendi çizimleriyle kalır), Sentry, Vitest + Playwright, güvenlik başlıkları, KVKK/GDPR temel kontrol listesi (hesap silme, gizlilik metni; veri dışa aktarma dosya biçimiyle zaten var; çerez bandı yalnızca analitik eklenirse). PLAN.md'den çıkanlar: organizasyon/üye/rol, faturalama, ödeme, public API, iş kuyruğu, dosya yükleme altyapısı.

## 10. Sınırlar

**Karar.** Site zorlanmasın diye sınır olacak (kimse 20.000 mikser ekleyemez). Sayılar sonra belirlenecek.

**Öneri.** İki tür sınır, tek bir yapılandırma dosyasında: çalışma alanı başına cihaz sınırları (ilk sürümde 1 mikser; stage box, hoparlör/monitör/IEM sayıları) ve hesap başına kayıt sınırları (proje sayısı, çalışma sayısı, tek projenin veri boyutu). Sınırlar hem arayüzde (ekle düğmesi pasif, açıklama) hem sunucuda uygulanır. Başlangıç sayıları uygulayıcı tarafından makul seçilir ve Mert'e sorulur.

## 11. Yaklaşımlar

Belirleyici soru: cihazlar arasında ses nasıl akacak?

* **A. Tek uygulama, ortak ses motoru** (seçildi, **Karar**). Cihazlar arası gerçek kablo ve gerçek ses ancak tek ses motoruyla sağlıklı yapılır. Bedeli: CL5'in yeni depoya taşınması ve sahne kodunun dışarı çıkarılması.
* **B. Her mikser ayrı site, panelde gömülü pencere** (elendi). CL5 deposu değişmeden kalırdı, ama her pencerenin ayrı ses motoru olur; sesi bir sekmeden diğerindeki IEM'e taşımak zor, gecikmeli ve kırılgan.
* **C. Panel yalnızca kurulumu tutar, mikser sahnesiyle ayrı sayfada açılır** (elendi). En ucuzu, ama "her cihaz kendi sekmesinde" kararını karşılamıyor.

## 12. Açık konular

Planlamayı engellemeyenler (uygulama sırasında Mert'e sorulur):

1. Sahne haritası sekmesi (bütün kabloları bir arada görmek) gerekir mi?
2. Hazır sahneler hoparlör kablolarını da takılı mı getirir?
3. Sınır sayıları.
4. audiovibe.dev/cl5 demosunun panel yayına girdikten sonraki durumu.
5. Yeni deponun adı; panelin kalıcı alan adı.
6. Kullanıcı hesabını silerse projeleri ne olur.
7. CL5'in açık EQ dalı taşımadan önce `main`'e alınacak mı?

Riskler:

* Mod 2 (DAW girişi): tarayıcıların çok kanallı ses girişini ne kadar desteklediği denenmeden mod 2'ye başlanmamalı.
* Tek tarayıcı sekmesinde CL5 + ortak motor + birçok cihazın performansı; CL5'in bugünkü performans ölçümleri taşımadan sonra tekrarlanmalı.

## 13. Çalışma biçimi ve uygulayıcıya bırakılanlar

**Öneri (çalışma biçimi).** CL5'teki gibi: her adım ayrı dalda, küçük commit'ler, her adımın sonunda Mert dener ve onaylar, onaydan sonra `main`'e birleşir. Mert tamamen web üzerinden çalışır (Claude Code web, GitHub web, Vercel); kendi bilgisayarında komut çalıştırmaz. Supabase projesi, Google giriş istemcisi ve Vercel projesi gibi hesapları Mert açar; Claude adım adım, nereye tıklanacağını söyleyerek tarif eder. Her oturum sonunda handoff belgesi güncellenir; açıklamalar sade Türkçe.

Uygulayıcıya bırakılanlar:
* Vite, React Router, Supabase istemcisi ve monorepo araçlarının sürümleri, klasör adlandırması.
* Panel bileşen kütüphanesinin ayrıntıları, renk ve tipografi (taslaktaki koyu, cihaz paneli görünümü başlangıç noktasıdır; CL5'in görünümü değişmez).
* Otomatik kayıt aralığı; aynı proje iki tarayıcı sekmesinde açıksa son yazanın kazanması ve kullanıcıya uyarı.
* Hata izleme ve test ayrıntıları; CL5'teki Playwright betiklerinin yeni yapıya taşınması.

## 15. Cihaz sözleşmesi ve cihaz geliştirme biçimi

**Karar (8 Aralık 2026).** Mert cihazları (Rio birebir görünümüyle, ileride marka marka IEM'ler vb.) parça parça yapacak ve projeye ekletecek. Bunun için bütün cihazların ortak bir dili olmalı. Cihazlar ayrı depolarda değil, ana depoda `devices/` klasörü altında kendi klasörlerinde yapılır.

Gerekçe (Mert'in iki kaygısına göre):
* **Ortak dil kaymasın**: kurallar bir MD'nin kopyalarında değil, tek yerde ve kodda (tiplerle) zorlanır; ayrı depolarda kayar ve birleştirme anında ortaya çıkar.
* **Token harcanmasın**: her cihaz klasöründe kısa bir `CLAUDE.md` vardır: "yalnızca `docs/device-contract.md` ile bu klasörü oku". Bir cihaz üzerinde çalışan oturum projenin geri kalanını okumaz.

**Öneri.** Ortak dil üç parçadır:

1. **Cihaz sözleşmesi** (`docs/device-contract.md` + `packages/device-kit` tipleri). Her cihaz şunları tanımlar:
   * kimlik: marka, model, kategori (mixer, stage box, kaynak, IEM, hoparlör…)
   * jak listesi: her jak için ad, yön (giriş/çıkış), tür (analog, AES/EBU, Dante, OMNI…), mono/stereo, ilk sürümde açık/kapalı
   * durum: kaydedilen ayarlar, sürüm numarası, eski sürümden dönüşüm
   * ses: jaklarından giren sesi ortak motorda nasıl işlediği (giriş jakları → çıkış jakları)
   * sekme ekranı: cihazın sekmesinde görünen React bileşeni
   * katalog bilgisi: çantadaki adı, resmi, sınırı
   * Dante: ağa açtığı kanallar (varsa)
2. **Cihaz şablonu**: yeni cihaz bu şablondan başlar; klasör adları, dosya düzeni (`model/`, `audio/`, `ui/`, `CLAUDE.md`, testler) ve deneme sayfası kaydı hazır gelir. Adlandırma: klasör `kebab-case` (ör. `rio3224d`), kod İngilizce, belgeler Türkçe.
3. **Ortak testler**: her cihazın geçmesi gereken set: jak listesi tutarlı mı, kayıt aç-kapa sonrası durum aynı mı, kablosuz giriş sessiz mi, eski sürüm dosyası açılıyor mu. Buna ek olarak cihazın kendi kılavuz testleri (CL5'teki gibi sayfa numaralı).

**Karar (8 Aralık 2026, Mert: "önce tasarım panel sitesi").** Yapım sırası:
1. **Panelin arayüz tasarımı (UI/UX)**: görsel dil, panel, projeler, kendi çalışmalarım, çanta, çalışma alanı ve sekmeler; tıklanabilir ama içi sahte veriyle (giriş, veritabanı, ses yok). Görsel tasarım burada Mert'le konuşulur (§14).
2. **Giriş ve veri**: Supabase + Google girişi (Mert ekleyecek), projelerin gerçekten kaydedilmesi.
3. **Temel ve CL5'in taşınması**: ortak motor, cihaz sözleşmesi, şablon, deneme sayfaları; CL5 `devices/cl5` olur; sahne, Rio, kaynak ve hoparlör kodu kendi cihaz klasörlerine geçer (regresyon ölçütü §7).
4. **Rio birebir görünüm** (Mert) ve diğer cihazlar.
5. **Tanıtım sayfası** ve yayın.
Cihaz işleri (3 ve sonrası, ör. IEM markaları) panel işinden bağımsız ilerleyebilir.

## 14. Görsel tasarım

**Karar (8 Aralık 2026).** Görsel tasarım siteyi yaparken, ilgili ekran yapılırken Mert'le konuşulacak; plan bunu her ekran adımında bir "görsel tasarımı Mert'le konuş" maddesi olarak taşır.

**Karar (8 Aralık 2026, görsel yön).** Taslaktaki üç yönden (A Konsol gecesi, B Stüdyo gündüzü, C Rack donanımı) birleşim:
* **Açık ve koyu mod** olacak, kullanıcı geçiş yapar. Açık mod B'nin sadeliğinde (kâğıt gibi açık zemin, ince kenarlıklar, az süs); koyu mod A'nın koyuluğunda.
* **Durum ışıkları** her iki modda C'nin LED'leri gibi: parlayan yeşil (bağlı / ses var), kehribar (eksik / uyarı), kırmızı (hata / kırpma). Renk tek bilgi taşıyıcısı değildir, yanında metin olur.
* **Seçim / vurgu rengi** sade siyah/beyaz (**Karar**, Mert, 8 Aralık 2026; mor denendi, vazgeçildi): açık modda siyah, koyu modda beyaz. Renkli tek öğe LED'ler olur. Açık ve koyu modun genel tonları onaylandı. Sonradan tek token'dan değiştirilebilir.

**Öneri.** İlk açılışta mod işletim sisteminin tercihinden gelir; kullanıcının seçimi hesabına kaydedilir. Mikser ve cihazların kendi görünümü (CL5 vb.) modla değişmez.

**Açık.** Panelin, tanıtım sayfasının ve cihaz sekmelerinin görsel dilinin geri kalanı (renkler, yazı tipi, yoğunluk, cihazların nasıl çizildiği, kabloların nasıl gösterildiği) Mert'le ayrıca konuşulacak. Taslak ekranlardaki koyu görünüm yalnızca yer tutucudur. CL5'in kendi görünümü değişmez.

## 16. İkinci tur kararları (Mert, 8 Aralık 2026)

Bu bölüm önceki bölümlerle çeliştiğinde bu bölüm geçerlidir.

* **"Çanta" adı kalkar.** Arayüzde ve belgelerde **Ekipman** denir (Claude'un önerisi; Mert "daha düzgün bir isim" istedi). Önceki bölümlerde "çanta" geçen yerler "ekipman" diye okunur.
* **Hazır sahne yok.** §4.4'teki hazır sahneler ve §6.5'teki "Kulaklıkla dinle"/"Kulüp sahnesi" ölçütü kalkar. Kullanıcı kendi sahnesini kurar ve kaydeder. İleride Mert isterse eklenebilir.
* **Sınırlar (§10):** bir projede/çalışmada en fazla **3 mikser** (FOH, monitör, kayıt; Mert, 26 Aralık 2026; şimdilik birbirine bağlı değil), **her Rio modelinden 3**, toplam **5 stage box**, **15 IEM** (Tonmeister dahil), **1 band**. Hoparlör ve wedge için sınır henüz yok, sonra bakılacak.
* **Cihaz adları değiştirilebilir.** "IEM 1", "Wedge 2" varsayılan addır; kullanıcı "Vokal monitörü" gibi kendi adını verir. İleride markalı IEM'ler gelince marka/model ayrı, kullanıcının verdiği ad ayrı durur.
* **Rio modelleri:** Rio3224-D, Rio3224-D2, Rio3224-D3 (32 giriş, 16 analog çıkış, 8 AES çıkış) ve Rio1608-D, Rio1608-D2, Rio1608-D3 (16 giriş, 8 çıkış). Yeni nesil kataloğa tek satırla eklenir. Kaynak: Yamaha R Series sayfaları.
* **Analog splitter** kataloğa girer (32 kanal; her kanalda IN → A ve B çıkışı). Bir jak tek kablo alır (giriş de çıkış da); bir kaynağı iki yere (ör. FOH ve monitör mikserine) vermek splitter'la olur.
* **Kurulum durumu** yalnızca kablolardan kesin bilinenleri söyler ("IEM 1 bağlı", "Wedge 3: kablo yok", "Band hiçbir yere bağlı değil"). "Gain kırpıyor" gibi bilinemeyen şeyler yazılmaz. Kullanıcının serbest notları durur.
* **Dante** ileride yapılacak: jak türlerinde `dante` yeri ayrıldı; mikser ↔ Rio bağlantısı şimdilik ağ üzerinden kendiliğinden sayılır, ileride Dante ağı sekmesi/kontrolü gelir (§6.2).
* **Örnek proje yok.** Panel boş açılır; listede yalnızca kullanıcının kendi oluşturduğu projeler ve çalışmalar görünür. İlk sürümün eklediği örnekler bir kez temizlenir.
* **Misafir kullanıcı yok.** Site önce giriş sayfasını açar; panele yalnızca Google ile giriş yapınca ulaşılır. Plan 2'de Google bağlanana kadar giriş sayfasında geçici bir "Önizlemeyi aç" düğmesi vardır (yalnızca denemek için, kayıtlar o tarayıcıda); Plan 2'de kalkar. Profil, menü ve hesap sayfası girişten gelen ad, e-posta ve fotoğrafı gösterir; önizlemede boş bir insan simgesi ve "—" görünür.

## 17. Amaç ve panelin dili (Mert, 8 Aralık 2026)

* **Amaç:** kullanıcı çalışma alanında mikseri ve Rio'yu kullanır, ayarlarını öğrenir, ilerideki bir konser için önceden çalışır. Sonunda mikser dosyasını (ör. CL5 sahne dosyası) dışa aktarıp gerçek konsola yükler ve zaman kazanır. İleride başka mikserler gelir (ör. Behringer X32): kullanıcı X32 projesi açar, girişleri/çıkışları ayarlar, kanalları adlandırır, route yapar, X32 dosyasını alıp gerçek X32'ye yükler. Bütün projenin amacı bu.
* **Rio da CL5 gibi ayrı bir cihaz projesidir** (`packages/devices/rio…`), kendi gerçek görünümüyle. Panel Rio'nun jaklarını kendisi çizmez: Rio sekmesi, CL5 sekmesi gibi cihazın kendi görünümünü sığdırır ve tam ekran yapar. Kablolar Rio'nun kendi görünümünde gösterilir (ör. DAW'dan 5 kanal geliyorsa 5 kablo takılı, hazır 26 kanallık kaynak bağlıysa 26 kablo takılı). Analog splitter da aynı şekilde kendi görünümüyle gelir. Kendi görünümü olmayan basit cihazlar (IEM, hoparlör, kaynak) panelde sade bir jak listesiyle bağlanır.
* **Kaynak iki türlüdür:** sitenin içindeki (değiştirilebilir) hazır ses kaynağı ya da dışarıdan gelen ses (DAW ya da başka bir yer; kullanıcı ne gönderirse).
* **Panel az konuşur.** Açıklama cümleleri, ipuçları, kutulardaki gri örnek yazılar ve "Nereye bağlansın?" gibi yönlendirmeler yazılmaz; etiketler ve düğmeler yeter. Gerekirse kullanıcı testlerinden sonra eklenir. Uyarılar (kayıt yapılamıyor, kablolar da çıkacak, kaydetmeden çık) kalır.


## 18. Mert'in 9 Aralık 2026 kararları

- **Band cihaz değil.** "Band (multitrack)" ekipman listesinden çıktı. Yerine ekipman sayfasında (ve boş sayfada "+ Cihaz" sekmesinde) **Ses kaynağı** seçimi var; birden fazlası seçilebilir:
  1. **Sitenin sesleri:** sitenin hazır (değiştirilebilir) multitrack'i, 26 kanal.
  2. **DAW (sanal ses kartı):** Pro Tools, Logic vb. bilgisayardan gelen ses.
  3. **Yüklediğim sesler:** kullanıcının siteye yüklediği sesler. İleride: sıkıştırılıp küçültülür, kanal başı süre sınırı (ör. 5 dk).
  Kaynağın Rio'ya hangi kanallarla bağlanacağı cihazın kendi görünümünde gösterilir (§17). Eski kayıtlar ve dosyalardaki band cihazı "Sitenin sesleri"ne çevrilir, band kabloları düşer.
- **Ekleme akışı:** cihaz eklemek sekmeyi değiştirmez; kullanıcı art arda istediği kadar ekler, sonra sekmesine geçer.
- **Sekmeler:** sürükleyerek sıralanır (sıra = cihaz sırası, kaydedilir); sağ tık menüsü: Adını değiştir, Sola taşı, Sağa taşı. Çok sekme sığmazsa yatay kayar (fare tekerleği de kaydırır).
- **Cihaz çıkarma** her cihaz sekmesinde de var (boş sayfa ve kendi çalışmalarım dahil).
- **Analog splitter markalı olabilir:** Rio modelleri gibi marka/model eklenecek; Mert modelleri söyleyince katalog genişler. Şimdilik genel "Analog splitter 32".

## 19. Dosya menüleri (Mert, 9 Aralık 2026)

- **Dışa aktar** (proje sayfası ve kayıtlı çalışma) bir menüdür:
  - "Projeyi dışa aktar" / "Çalışmayı dışa aktar": audiovibe dosyası (çalışıyor).
  - Projedeki her mikser için "<mikserin adı> dosyasını dışa aktar" (ör. "FOH CL5", "Monitör CL5"): **Yakında.** O mikserin gerçek konsolda açılan kendi sahne dosyası olacak: CL5 ise Yamaha CL dosyası, Behringer ise X32 dosyası.
- **İçe aktar** (kenar çubuğu) bir menüdür:
  - "Projeyi içe aktar": audiovibe dosyası (çalışıyor).
  - "Mikser dosyasını içe aktar": **Yakında.** Gerçek konsoldan alınmış bir dosya (ör. Yamaha CL), site o mikseri destekliyorsa o mikserle açılır ve kullanıcı doğrudan üzerinde değişiklik yapar.
- Plan 3 (CL5) bu iki "Yakında" girişini doldurur: CL5 sahne dosyasını yazma/okuma. Her yeni mikser (X32…) kendi dosya biçimini cihaz sözleşmesi (§15) üzerinden getirir.
- Ekipman sayfasındaki eski "CL5 sahne dosyası · Yakında" kartı kaldırıldı; yeri bu menüler.
