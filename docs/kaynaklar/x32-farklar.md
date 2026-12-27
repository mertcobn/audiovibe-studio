---
cihaz: Behringer X32
tur: kılavuz fark listesi
kilavuz: 8849399545886.pdf
kod: packages/devices/x32
alindi: proje dosyaları x32/x32-menu-farklari.md, 28 Aralık 2026
---

> **Okurken:** Tarih sırasıyla yazıldı. Çelişki olursa en alttaki "Dördüncü kontrol" geçerli.

# X32 ekran menüleri: sitedeki hâli ile gerçek konsol farkları

Kaynak: proje dosyalarındaki X32 kullanım kılavuzu (bölüm 7, s. 43-66) ve X32 firmware 4.00 sürüm notları (13 Kasım 2019). Kılavuz firmware 2.x/3.x döneminden; 4.x'te değişenler ayrıca yazıldı.
Kısaltma: E1…E6 = ekranın altındaki 6 düğme (çevir / bas).

## Genel
- **LAYER ▲▼**: gerçekte HOME'un home, gate, dyn, sends sekmelerinde düğmelerin 2. sırasını açar. Sitede bu sekmelerde 2. sıra yok.

## HOME (seçili kanal)
- **home**: Gerçek: E1 gain / bas: link · E2 gate eşiği / aç-kapa · E3 insert öncesi-sonrası / aç-kapa · E4 dinamik EQ öncesi-sonrası / bas: EQ aç-kapa · E5 kompresör eşiği / aç-kapa · E6 pan / bas: LR. Sitede E1'e basınca 48V açılıyor, E3 FX yuvası seçiyor, E4 yalnız EQ.
- **home 2. sıra** (sitede yok): E1 kanal seçimi / 48V · E2 bas: faz · E3 DCA seç / ata · E4 mute grubu seç / ata · E5 bas: solo · E6 fader / bas: mute.
- **config**: Gerçek: E1 gain / link · E2 low cut frekansı / aç-kapa · E3 kaynak · E4 gecikme (delay) / aç-kapa · E5 insert konumu / aç-kapa · E6 insert seçimi. Sitede: kaynak, gain, 48V, faz, low cut, renk (renk SETUP › scribble strip'te olur).
- **gate**: Gerçek: E1 eşik / aç-kapa · E2 tür (GATE, DUCK, EXP2, EXP3, EXP4) · E3 attack · E4 hold · E5 release · E6 range. 2. sıra: E4 key filtre frekansı / aç-kapa · E5 filtre türü / bas: key solo · E6 key kaynağı. Sitede sıra farklı (range 2. düğmede, tür 6.'da), türlerde yalnız 3 seçenek, 2. sıra yok.
- **dyn**: Gerçek 1. sıra: E1 eşik / aç-kapa · E2 ratio / COMP-EXP · E3 attack / PEAK-RMS · E4 hold / LIN-LOG · E5 release / AUTO · E6 gain. 2. sıra: E2 mix · E3 knee / EQ öncesi-sonrası · E4 key filtre / aç-kapa · E5 filtre türü / key solo · E6 key kaynağı. Sitede: eşik, ratio, knee, attack, release, gain; hold, mix, peak/rms, lin/log, auto, key filtre yok.
- **eq**: Gerçek: E1 low cut / aç-kapa · E2 frekans · E3 gain · E4 Q / bas: bandı sıfırla · E5 bant türü / bas: hepsini sıfırla · E6 bant seçimi / bas: EQ aç-kapa. Sitede: bant, tür, frekans, gain, Q, EQ.
- **sends**: Gerçek: E1-E4 dört send seviyesi / bas: send aç-kapa · E6 çevir: ikişer kaydır, bas: dörder kaydır. 2. sıra: E1 ilk iki send'in alma noktası · E3 sonraki ikisinin. Sitede E5 bank, E6 bus tap.
- **main**: Gerçek: E1 pan / bas: LR · E2 mono seviye / bas: mono · E5 bas: solo · E6 fader / bas: mute. Sitede düğme yerleri farklı, solo yok.

## METERS
- Gerçekte 5 sekme: channel, mix bus, aux/fx, in/out, **rta**. Sitede RTA sekmesi yok.

## ROUTING
- Sekmeler: gerçekte home, out 1-16, aux out, **p16 out, card out, aes50-a, aes50-b, xlr out** (4.x: sekmeler işlevine göre gruplandı, user in / user out eklendi). Sitede yalnız home, out 1-16, aux out.
- **home**: Gerçek: E1-E4 kanalların 1-8, 9-16, 17-24, 25-32 bloğunu besleyen 8'li kaynak (Local 1-8 …) / bas: bağla · E5 Aux In 1-4 kaynağı. Sitede kanal kanal liste.
- **out 1-16 / aux out**: Gerçek: E1 çıkış · E3 kategori · E4 kaynak / bas: ata · E5 alma noktası · E6 gecikme / aç-kapa. Sitede yalnız çıkış + kaynak.

## SETUP
- Sekmeler: gerçekte global, config, **remote, network**, scribble strip, preamps, **card**. Sitede remote, network, card yok.
- **global**: Gerçek: E1 sistem komutu (shutdown, reboot, update) · E2 sample rate / senkron · E4 sıfırlama · E5 saat-tarih · E6 ekran/LED parlaklığı. Sitede dim, solo, monitör, kulaklık, talk seviyeleri var (bunlar MONITOR ekranının işi).
- **config**: Gerçek: E1 tercihler listesi · E4 link/pan tercihleri · E5 bus ön ayarı (4.x: hepsi pre / hepsi post da var). Sitede bus bus tap listesi.
- **scribble strip**: E3 simge (icon) sitede boş.
- **preamps**: Gerçek: E1 8'li blok, LAYER ile üst/alt sıra, E2-E5 gain / 48V, E6 kutucuklar. Sitede 4'lü bloklar.

## LIBRARY
- Gerçek (channel, effects, routing): E1 yüklenecek parçalar listesi (aç-kapa) · E2 ön ayar seç / bas: yükle · E3 yuva seç / bas: kaydet · E4 bas: sil. Sitede E1 yuva, E2 kaydet, E3 yükle, E4 sil; yüklenecek parça seçimi yok.

## EFFECTS
- Sekmeler: gerçekte home, **fx1 … fx8**. Sitede home, edit.
- **home**: Gerçek: E1 sol giriş kaynağı · E2 sağ giriş kaynağı · E5 efekt türü / bas: ata · E6 yuva seç / bas: düzenle. Sitede E1 yuva, E2 tür, E3 kaynak, E6 düzenle.
- **fx sekmesi**: E6'ya basınca home'a döner (sitede yok).

## MUTE GRP
- Aynı (6 düğme 6 grup). Fark yok.

## UTILITY
- Gerçekte tek başına sayfa değil, açık ekrana kısayol: HOME/preamp → LIBRARY channel, ROUTING → LIBRARY routing, EFFECTS → LIBRARY effects, SCENES → kopyala/yapıştır/yükle/kaydet. Sitede kendi kopyala/yapıştır sayfası var.

## SCENES
- Sekmeler: gerçekte home, **scenes, bits (snippets), param safe, chan safe, midi**. Sitede yalnız home.
- **home**: Gerçek: E1 sahne seç / bas: GO · E2 atla (skip) · E3 cue ekle · E4 sahne · E5 snippet · E6 geri al. Sitede kaydet/yükle/sil home'da.
- **scenes**: E1 yükle · E2 kaydet · E3 düzenle · E4 içe aktar · E5 dışa aktar · E6 safe kutuları.

## MONITOR
- **monitor**: Gerçek: E1 monitör seviyesi · E2 solo seçenekleri listesi (çevir, bas) · E3 gecikme / aç-kapa · E4 dim miktarı / dim · E5 trim / mono · E6 monitör kaynağı. Sitede solo seçenekleri ayrı düğmelerde, gecikme, trim, kaynak yok.
- **talk a / talk b**: E2 dahili/harici mikrofon, E3'e basınca auto-dim (sitede yok).
- 4.x: lamba ayarı monitörde yeni sekmede.

## USB
- **config**: Gerçek: E1 klasör · E2 trim / bas: L-R · E3 kategori · E4 kaynak · E5 alma noktası · E6 klasörden çalma. Sitede E1 dosya işlemleri, E3/E4 sol/sağ kaynak, alma noktası yok.

## ASSIGN
- **set a/b/c**: Gerçek: E1 LCD rengi / ters · E2 kontrol (encoder 1-4, buton 5-12) · E3 kategori · E4 parametre · E5 ek parametre. Sitede kontrol, hedef, ×10 atlama, sıfırla.

---
## Durum (11 Aralık 2026, düzeltildi)
Yukarıdakilerin hepsi sitede kılavuzdaki gibi: sekmeler, 6 düğmenin sırası ve basınca ne yaptığı, LAYER ile 2. sıra, UTILITY kısayolu, EVET/HAYIR soruları (PAGE ◀ hayır, ▶ evet), param/chan safe, kütüphanede yüklenecek parça seçimi. Sese de geçenler: kanal gecikmesi, insert öncesi/sonrası, kompresör EQ öncesi/sonrası, mix, gate EXP2/3/4, key filtre.

Menüde var ama sese etkisi yok ya da eksik kalanlar: RTA sekmesi, bits (snippets), sahne home'unda cue listesi, key kaynağı (yalnız kanalın kendisi duyulur), PEAK/RMS, LIN/LOG, AUTO, link, monitör kaynağı ve gecikmesi, çıkışların tap noktası ve OUT gecikmesi, P16/kart/AES50/XLR çıkışları (sitede bu donanım yok), SETUP system komutları, FX sağ giriş kaynağı, firmware 4.x'in user in/out ve lamba sekmeleri, kütüphanenin USB içe/dışa aktarımı.
Bilerek farklı: USB config'in 1. düğmesi tarayıcıdaki dosya işlemleri (dosya ekle/indir/sil), SCENES › scenes'te 3. düğme "Delete" (gerçekte Edit ekranından silinir).

---
## İkinci kontrol (19 Aralık 2026)
Kılavuz bölüm 7 ile sitedeki ekranlar yeniden karşılaştırıldı. Düzeltilenler:
- METERS: rta sekmesi eklendi (1 seçenek kutuları, 2 çubuk/spektrograf, 4 kazanç/otomatik, 5 EQ üstü saydamlık/öncesi-sonrası, 6 kaynak). Ölçtüğü: X32'nin çaldığı ses (monitör); kaynak seçimi kayıtlı ama henüz ölçüme geçmiyor. channel sekmesine gate ve kompresör GR, aux/fx'e aux out, in/out'a giriş ölçerleri eklendi.
- HOME config: 3. enkoder kaynağı çevirince yalnız seçer, basınca bağlar (önceden çevirince hemen değişiyordu).
- HOME gate/dyn 2. sıra: key kaynağı çevir seç, bas ata.
- HOME eq: 2. enkoder basınca RTA çubuk/spektrograf, 3. basınca RTA öncesi/sonrası.
- SETUP global: 5. enkoder saat/tarih (bas: saat, dakika, gün, ay, yıl; çevir: değiştir). Üstteki saat de buna uyar.
- SETUP config: 1. tercihler listesi, 4. link/pan tercihleri, 5. bus ön ayarı. Eski "Mix Bus tap" listesi kalktı (kılavuz: bus tek tek Sends ekranında, 2. sırada). Tercih adları kılavuzda yok; X32'nin tercih adlarından alındı, konsolda doğrulanmalı.
- EFFECTS home: 2. enkoder sağ giriş kaynağı (kayıtlı; efektler hâlâ sol kaynağı duyar).
- MONITOR oscillator: tür ve hedef çevir seç, bas ata; Freq 1'deki boş sarı etiket kalktı.
Kalan: SCENES home'da cue/sahne/snippet (E3-E5), bits (snippets) sekmesi, MIDI sekmesinin cue olayları, sahne içe/dışa aktarma.

---
## Üçüncü kontrol (26 Aralık 2026): menüdeki ayarlar sese bağlandı
- RTA: 100 bant, çubuk ve 10 sn spektrograf; kaynak (seçili kanal, monitör, kanal/bus/main) ve EQ öncesi/sonrası ölçülür; HOME ve eq sekmesinde EQ eğrisinin, GEQ'nun altında.
- Gate/dyn: key kaynağı, key solo, PEAK/RMS, LIN/LOG, AUTO. Link (kanal ve bus). Sends: 6 tap noktası, linkli bus'ta pan.
- Çıkışlar: tap noktaları (+M), OUT gecikmesi, direct out. Monitör: kaynak, trim, gecikme, master fader.
- Efektler: 28 tür, altıdan çok ayar LAYER ile; FX 1-4 Insert olabilir; sağ giriş duyulur; FX 5-8'e reverb/delay yüklenmez.
- Bits: snippet kaydet/yükle. SETUP config tercihleri çalışır.
Kalan: cue listesi, MIDI olayları, USB içe/dışa aktarma, P16/kart/AES50/XLR (sitede donanım yok), system komutları, öbür efekt türleri.
Kaynaklar: X32 kılavuzu bölüm 5 ve 7; pmaillot X32 emülatörü (github.com/pmaillot/X32-Behringer); drewbrashler.com/2017/x32-output-tap

---
## Dördüncü kontrol (26 Aralık 2026, ikinci tur): kalan eksikler
- SCENES: home'da cue listesi (yeni, alt numara, adlandır, sil, atla; cue'ya sahne ve snippet), SETUP config › Show Control (Cues / Scenes / Snippets), MIDI sekmesinde cue olayları.
- MIDI: ASSIGN düğmeleri (CC, nota, program), CH 1 program 1-100 ile sahne, DAW REMOTE (Mackie, HUI, Generic CC). Bilgisayarın MIDI kapıları; Chrome, Edge, Firefox. Safari'de yok.
- SETUP global System: kapat, yeniden başlat, güncelle (dosya yok der), kilitle. HOME 3 saniye: kilitle / aç.
- ROUTING user sekmesi (user in 32, user out 48), MONITOR talkback'te lamba.
- Efektler: 60 tür; dual türlerde A sol, B sağ.
Kalan: USB içe/dışa aktarma ve gerçek konsol dosyaları (beklemede), P16/kart/AES50 (sitede donanım yok).
Doğrulanmalı: yeni efektlerin tınısı ve fabrika değerleri, DAW REMOTE'ta banka ve transport tuşlarının sırası, Combinator'un metre seçeneği ve bant kilidi (konmadı).
