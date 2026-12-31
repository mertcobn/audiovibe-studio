---
cihaz: Behringer X32
tur: kılavuz fark listesi
kilavuz: 8849399545886.pdf
kod: packages/devices/x32
alindi: proje dosyaları x32/x32-menu-farklari.md, 28 Aralık 2026
---

> **Okurken:** Tarih sırasıyla yazıldı. Çelişki olursa en alttaki kontrol geçerli.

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

---
## Beşinci kontrol (28 Aralık 2026): hızlı başlangıç rehberi ve ön panel
Kaynak: X32 Quick Start Guide (QSG, İngilizce bölüm, kitapçık s.12-19 = PDF s.7-10) ve kullanım kılavuzu (UM) bölüm 1 (s.5-12), bölüm 2 çağrılar (s.13-18), ekranın üst çubuğu (s.44), özellikler (s.68-70). İki belgedeki panel çizimleri çizgi resim, renk vermiyor; panelin renkleri ve yerleşimi fotoğraftan ölçüldüğü için çizim değişmedi.

Düzeltilenler:
- SENDS ON FADER (QSG s.16, UM s.8): önceden yalnız bus seçiliyken çalışıyordu ve seçim değişince takip etmiyordu. Şimdi iki yönlü: bus seçiliyse soldaki giriş fader'ları o bus'a send; giriş seçiliyse sağdaki BUS 1-8 / 9-16 fader'ları o girişin send'leri. Başka bus ya da giriş seçince takip eder. Kısa basış yanıp söner, 1 saniyeden uzun basılı tutunca sabit yanar.
- Bus ölçerinin alt ışığı Pre (UM s.16 (31), QSG s.15): seçili kanal o bus'a fader öncesi gidiyorsa yanar; önce hiç yanmıyordu.
- Kanal LCD'si (QSG s.13 "Ch01, Aux5"): kanal kendi girişini çalmıyorsa kaynağı yazar. "Aux5" kılavuzda; "In5", "User5", "USB L" kısaltmaları tahmin.
- Ekranın üst çubuğu (UM s.44, QSG s.15): "A: 48K B: —" yazıyordu (A, AES50-A demek). Şimdi dört bölme: A: - ve B: - (AES50 boş), L: 48K (iç saat ve hız, yeşil kare), C: X-USB (kart, yeşil kare).
- SELECT basılı + UTILITY (QSG s.12): o kanalın ad ekranı açılır.
- DCA SELECT basılı + kanal SELECT'leri (QSG s.15): fareyle yapılamıyordu (fare iki tuşa basamaz). Shift + tıkla tuşu basılı bırakır.
- Jump to Page (QSG s.15): ASSIGN'da yeni kategori, her ekran sekmesine bir hedef; SET A/B/C basılıyken bir Jump tuşuna basmak onu açık ekrana atar.
- Açılış (QSG s.19): UNDO basılı açılırsa fabrika ayarı (sahneler kalır, tahmin), sonra UNDO eski ayarları getirir. Safe Main Levels açılışta main LR ve C fader'larını -oo yapar (önce yalnız sahne yüklerken koruyordu).
- M/C SOLO ölçeri (UM s.43): bir şey solo'dayken solo bus'ı gösterir.
- CLEAR SOLO: solo varken yanar (kılavuzda yok, gerçek konsoldaki gibi; tahmin).

Aynı bulunanlar: kanal şeridi düğmeleri ve VIEW'lar (UM s.13), katman tuşları ve adları (s.14, s.16), MAIN şeridi, CLEAR SOLO, mute grupları ve MUTE GRP ile atama, ASSIGN set'leri, SCENES tuşları, monitor ve talkback, kanal LED halkasının seçili kanalda olmayan ayarda sönmesi, ekran düğmesinin koyu gri kapalı / sarı açık olması, ana ölçerin 24 bölmesi (-57 dB ile clip), Initialize ve Safe Shutdown, kilit.

Sitede olmayan donanım ya da yapılmayanlar: AES50 A/B ve S16 bağlantısı, kart çıkışı, P16 (Ultranet), AES/EBU çıkışı, lamba girişi, USB VIEW basılı açılışla güncelleme (sitede firmware yok), LCD'de seçilen simgenin resmi (74 simge çizilmedi, LCD düz simge gösteriyor), örnekleme hızı değişince yeniden başlatma isteği.

Sonraki iş: bölüm 4 efekt açıklamaları (UM s.21-28). İlk 28 efektin ayarları kılavuzdakinden az. Örnek: Stereo Delay (s.21) kılavuzda TIME 3 saniyeye kadar, FACTOR L/R, OFFSET LR, FEED LO/HI CUT, MODE ST/X/M; sitede Time L/R (1500 ms'ye kadar), Feed, Lo/Hi Cut, Mix. Mood Filter (s.25) kılavuzda Notch modu, 7 dalga, 4 POLE, ENV MOD; sitede LP/HP/BP. Chorus, Flanger, Phaser, Pitch, Rotary, Tremolo ve ikili efektler de aynı durumda.

---
## Altıncı kontrol (30 Aralık 2026 gecesi): efekt ayarları X32'nin kendi listesinde
Kaynak: UM bölüm 4 (s.21-28) ve X32'nin OSC protokolündeki /fx/n/par sırası (açık kaynak X32 araçları, github.com/pmaillot/X32-Behringer kopyası dx9s/X32-Behringer, fxparse1.c ve fxparse.c).

Düzeltilenler (her türün ayar sayısı, sırası ve aralığı gerçek X32 gibi):
- Hall, Plate (12), Ambience (10), Room ve Chamber (16): PRE DELAY, DECAY (Hall 0.2-5 s, Plate 0.5-10 s, Ambience 0.2-7.3 s, Room ve Chamber 0.3-29 s), SIZE, DAMPING, DIFFUSE, LEVEL, LO CUT, HI CUT, BASS MULT, SPREAD, SHAPE, MOD SPEED; Plate'te X-OVER ve MOD; Ambience'ta MODULATE ve TAIL GAIN; Room'da ECHO L/R ve FEED; Chamber'da REFL L/R ve GAIN.
- Stereo Delay (s.21, 12): MIX, TIME 3 saniyeye kadar, MODE ST/X/M, FACTOR L/R, OFFSET L/R, LO/HI CUT, FEED LO CUT, FEED L/R, FEED HI CUT. Sesi de böyle: sağ ve sol zaman TIME × FACTOR, OFFSET sağ ile sol arasına fark koyar, X çapraz geri besleme, M mono.
- 3-Tap Delay (15): TIME, GAIN/PAN BASE, FEED, LO/HI CUT, FACTOR/GAIN/PAN A ve B, X-FEED, MONO, DRY.
- Chorus (11), Flanger (12), Phaser (12), Mood Filter (14: Notch, 7 dalga, 4 POLE, SIDE CHAIN, DRIVE, ENV MOD), Rotary (8: DISTANCE, BALANCE, STOP, SLOW/FAST), Tremolo/Panner (9: PHASE, WAVE, ENV SPEED/DEPTH), Stereo Pitch (6), Gated ve Reverse Reverb (10 ve 9: HiSv Freq/Gain), Dimensional Chorus (7: ACTIVE, MODE, DRY, MODE 1-4).
- Delay/Chamber, Chorus/Chamber, Flanger/Chamber, Delay/Chorus, Delay/Flanger (12): BALANCE -100..+100, PHASE, WAVE, SIZE, DAMPING, LO CUT, MIX.
- Precision Limiter (8: STEREO LINK, AUTO GAIN, OUT GAIN -18..0), Tube Stage (10: EVEN/ODD EAR, LO/HI CUT, iki raf filtresi), Guitar Amp (9: BUZZ, PUNCH, CRUNCH, 0-10 ölçek), Rhythm Delay'de DRY aç/kapa, Modulation Delay'de BALANCE -100..+100.
- .scn içe aktarma artık X32'nin yazdığı değerleri okuyor (5k74, 20k0, ON/OFF, ST, 1/2 gibi liste adları); önceden efekt ayarlarını 6'ya kesiyordu.
- Eski projelerde bu türlerin kayıtlı ayarları fabrika değerine döner (sıra değiştiği için).
- Efektin sesinde bir takılma düzeltildi: geri beslemeli bir döngü sayı taşırınca gecikme hattı sonsuza kadar susuyordu.

Efektler (31 Aralık 2026): menüdeki her ayar sesi değiştirir (`audio/modFx.ts`, `modFx.test.ts` her türün her ayarını dener).
- Chorus ve Flanger'da sağ ve solun DEPTH/DELAY'i ayrı, PHASE, WAVE, SPREAD ve kesimler (Flanger'da geri beslemeninkiler de) çalışır.
- Phaser, Mood Filter ve Tremolo / Panner'da ENV, ATTACK, HOLD, RELEASE sesin seviyesini izler. Mood Filter'da yedi WAVE, 4 POLE, gerçek Notch ve SIDE CHAIN (yalnız sol işlenir, sağ giriş süzgeci yönetir) var.
- Stereo Pitch, Gated ve Reverse Reverb ve Rotary iki girişi de duyar. Reverse Reverb gerçekten ters.
- Limiter'da STEREO LINK ve AUTO GAIN, Dimensional Chorus'ta MODE, Hall'da SPREAD, Tube Stage'te kesimler ve raf frekansları, Guitar Amp'ta BUZZ / PUNCH / CRUNCH üç ayrı bant.
- Tahmin olanlar, TODO(verify): fabrika değerleri, zarfın ne kadar etkilediği (süzgeçte en çok dört oktav, hızda dört kat), Auto Gain'in hedefi (−18 dBFS, en çok ±12 dB) ve efektlerin tınısı. Behringer hesabını yayımlamıyor.
Rich Plate Reverb türü eklendi (16 ayar, ATTACK ile). Kalan: Wave Designer ve DeEsser'ın ikili ayarları. .scn artık türleri X32'nin adıyla yazıp okuyor (stereo GEQ: GEQ, ikili: GEQ2, LEC, ULC, AMP, DRV, PIT2…) ve FX 1-4'ün sağ kaynağını da yazıyor (önceden sol kaynağı iki kez yazıyordu).
