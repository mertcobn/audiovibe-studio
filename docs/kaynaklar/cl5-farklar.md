---
cihaz: Yamaha CL5
tur: kılavuz fark listesi
kilavuz: cl5_en_om_e0.pdf (OM), cl5_3_1_en_rm_d1.pdf (RM)
kod: packages/devices/cl5
alindi: proje dosyaları cl5-denetim/cl5-tam-denetim.md, 28 Aralık 2026
---

> **Okurken:** 1., 2. ve 3. bölümlerdeki maddeler 26 Aralık 2026’da kapandı. Hâlâ açık olanlar baştaki 26 Aralık notunda.

# CL5 tam denetim (10 Aralık 2026, main a95f454)

**11 Aralık 2026 güncellemesi:** 1. bölümün 1-7. maddeleri düzeltildi (✅), tarayıcı betiklerinin hepsi güncellendi ve geçiyor.

Ne yapıldı: kılavuzla (OM e0, RM V3.1) bölüm bölüm karşılaştırma (panel ve ekranlar; routing ve I/O; scene, kayıt, ayarlar), bütün birim testleri, CL5'in 53 tarayıcı test betiği gerçek sesle. Kod değiştirilmedi.
Ses işlemcileri bugünkü listede (`docs/cl5-ses-isleme-durumu.md`); yeniden sayılmadı, oradaki 🟡'ler hâlâ geçerli.

**Güven:** (Y) kodda baştan sona izlendi · (O) büyük ihtimalle, tam izlenmedi.

> 26 Aralık 2026: 1., 2. ve 3. bölümdekiler kapandı. 1 Ocak 2027: INSERT'te Dante portları ve Dante SECONDARY/BIT/LATENCY etkisi de kapandı (en alttaki bölüm). Açık kalanlar: arama sonrası gecikme, RMio64-D/XMV/ULXD, SAVE/LOAD SELECT ve .CLF (Mert beklemeye aldı).

## Testlerin durumu
- Birim testleri hepsi geçiyor: CL5 751, panel 292, motor 39, Rio'lar 105, device-kit 6.
- CL5 tarayıcı betikleri (53): 30'u ilk seferde temiz geçti. 22'si kırıldı ama **hepsi eskimiş betik**, uygulama hatası değil. Sebepler: knob tekerlek hızı 9 Aralık'ta iki katına çıktı (Mert'in isteği), Rio ölçerleri ortak motora taşındı, TALKBACK LEVEL ve site kutusu yer değiştirdi, 8ch pencereleri artık seçili kanalın grubunu açıyor, DEVICE SELECT listesi knob'la kayıyor. Bu farkları düzelten kopyalarla yeniden çalışınca 20'si tamamen geçti; kalanların da tek sebebi yine eski seçiciler.
- Sonuç: tarayıcıda yeni bir hata bulunmadı. 11 Aralık'ta betikler depoda güncellendi.

## 1. Çalışmıyor (öncelik sırasıyla)
1. ✅ **KEY IN, efekt ve Premium Rack CUE'su kulaklığı susturuyor.** Cue açık sayılıyor ama cue bus'ına hiçbir şey gelmiyor (`model/monitorPath.ts` `cueFeeds`, "other" grubu yok). RM s.62, 110, 141. (Y)
2. ✅ **OMNI IN ile ilgili üç eski varsayım:** MONITOR kaynağı OMNI 1-2…7-8 sessiz (`monitorPath.ts:151`), INPUT TO TALKBACK OMNI'den sessiz (`model/talkback.ts:21`), OMNI'den insert dönüşü kanalı kesiyor (`model/insert.ts:155`). OMNI IN artık panelden ses taşıyor. RM s.105, 114, 21-23. (Y)
3. ✅ **OUTPUT PORT ayarları (gecikme, gain, faz) her scene recall'da sıfırlanıyor.** Sahnenin parçası gibi saklanıyor (`model/patch.ts:151`, `scene.ts:365`); kılavuzda sahne verisi değil, ayrı SETUP verisi. RM s.86, 213. (O)
4. ✅ **PREVIEW açıkken proje kaydı önizlenen sahneyi kaydediyor.** Sayfa yenilenince önizlenen sahne canlı konsol olur (`device.ts:44`). RM s.100-101. (Y)
5. ✅ **Eski bir sahne çağrılınca sonradan eklenen Rio'nun head amp'ları siliniyor** (`scene.ts:372`). Projeye Rio sonradan eklenince olur. (O)
6. ✅ **İki CL5 aynı Rio çıkışını patch'lerse hoparlör ikisinin toplamını çalıyor.** Düzeltme: yalnız FOH (ilk CL5) sürer. Gerçekte Rio çıkışı tek kaynağa abone olur (`apps/web/src/domain/listen.ts:169`). RM s.155-156. (Y)
7. ✅ **REMOTE HA ASSIGN "WITH RECALL" yok sayılıyor:** recall head amp'ları her zaman değiştiriyor. RM s.234. (Y)
8. ✅ **NAME DISPLAY tercihi (NAME ONLY / GR METER / ENCODER INFO) hiçbir şey değiştirmiyor;** DCA kapalı ya da mute grubu açıkken ad ekranı ters (vurgulu) görünmüyor (`ui/panel/ChannelStrip.tsx:53`). RM s.196-197, OM s.11. (Y)
9. ✅ **Parlaklık ayarları hiçbir şeyi karartmıyor** (ekran, LED, ad ekranları). RM s.224. (Y)
10. ✅ **SENDS ON FADER'da send knob'una ikinci basış o bus'ın cue'sunu açmıyor** (FAA düğmesinden açıyor). OM s.12. (Y)
11. ✅ **"Knob'a basınca pencere aç" tercihi GAIN, PAN ve SEND knob'larında çalışmıyor** (yalnız HPF/EQ ve DYNAMICS). RM s.196. (Y)
12. ✅ **ALT (LATCH) ekran değişince ya da pencere açılınca kapanmıyor.** RM s.197. (Y)

## 2. Kısmen çalışıyor
- Rio D2/D3 ile senkronda yalnız gain, +48V, HPF açık/kapalı gidiyor; Rio'nun HPF frekansı ve GC'si sese yansımıyor (CL5 sabit 80 Hz). (O)
- OUTPUT PORT kanal listesinde INSERT OUT kategorileri yok; insert'in PORT SELECT'inde Dante: ✅ 1 Ocak 2027. RM s.20, 23.
- Ekrandaki ON düğmeleri (SELECTED CHANNEL VIEW) mute grubu/DCA mantığını atlıyor, yanıp sönmüyor. RM s.11. (O)
- FAA durum göstergesi yalnız ALT ve kullanıcı adını gösteriyor; OSC, TALKBACK, CUE yok. OM s.20.
- PREVIEW'dan çıkış her şeyi geri getirmiyor (harici HA, custom fader bank); RECALL UNDO fader bank seçimini geri almıyor.
- SAVE/LOAD yalnız "ALL": SAVE SELECT / LOAD SELECT, dosya adı/yorum, READ ONLY dosya yok. RM s.212-215.
- Sahnelerde 001'den itibaren salt okunur "R" işareti yok. RM s.88.
- [SEL] basılıyken recall o kanala geçici Recall Safe uygulamıyor. RM s.73.
- Premium Rack kütüphanesi bütün modüllerde tek liste; kılavuzda her modülün kendi kütüphanesi var. RM s.213.
- LIST ORDER (REVERSE) yalnız sahne listesini ters çeviriyor, kütüphaneleri değil.
- Multifunction knob'a basmak çok sütunlu listelerde sonraki sütuna geçmiyor. OM s.19.
- WORD CLOCK sesi etkilemiyor (UNLOCK görünse de ses çalar); Dante SECONDARY/BIT/LATENCY: ✅ 1 Ocak 2027.
- SETUP'taki sürüm göstergesi boş (MAIN/SUB/DANTE). Zaman damgası tarih biçimi ayarını izlemiyor.
- Bir fare tekerleği çentiği sahne numarasını 2 atlatıyor (knob hızı iki katına çıkınca SCENE seçimi de hızlandı).
- Arama sonrası ses ~1-1,5 sn gecikmeyle geliyor (akışlı çalma; döngü sonunda da aynı). Hata değil, fark edilebilir.
- Bugünkü listeden kalanlar: REV-X DECAY, Premium STEREO LINK, Dynamic EQ SIDECHAIN CUE ve canlı eğri, M.BAND/COMP efekt pencerelerinin GR çubukları.

## 3. Eksik
- MONITOR fader'ı fiziksel fader'lara (MASTER/CUSTOM) atanamıyor; Centralogic'te MONITOR şeridi yok. OM s.15, RM s.102-106. (O)
- Panel kısayolları: EQ [Q]+[GAIN] birlikte → gain 0 dB; SCENE [INC]+[DEC] birlikte → mevcut sahneye dön; [SEL] basılı + send knob → MIX MINUS. OM s.12, 14; RM s.84.
- PREVIEW'da SCENE alanı kırmızı olmuyor. OM s.20.
- SELECTED CHANNEL VIEW fader'ı TOUCH AND TURN ile çevrilemiyor. RM s.11.
- CL5'ten CL5'e Dante sesi yok (FOH → monitör Dante split ses taşımaz). RM s.154-155.
- Panelde eklenemeyen I/O cihazları: Rio1608-D, Ri8-D, Ro8-D, RMio64-D, XMV amfiler, ULXD (listede var, hep VIRTUAL).
- DIGITAL OUT ve Rio AES/EBU çıkışları kablo almıyor. OM s.16.
- Rio3224-D (ilk nesil) kendi ayarını tutmuyor (yol haritası E2).
- Gerçek Yamaha dosyası (.CLF) yok; Mert'ten örnek dosya bekleniyor (C1).

## Kapsam dışı (kararla)
Surround, RECORDER, MIDI gönderme/alma, MY kart slotları, CASCADE sesi, GPI donanımı, INITIALIZE/kalibrasyon.

## Önerilen sıra
1. Tarayıcı betiklerini güncelle (bugün hepsi eski; bozulmaları yakalamıyor).
2. Ses kesen/yanlış duyulan hatalar: 1, 2, 6 (birkaç saatlik iş).
3. Veri kaybettirenler: 3, 4, 5, 7.
4. Panel davranışları: 8-12 ve kısayollar.
5. Kısmen/eksik listesinden Mert'in seçtikleri.

## Denetim · 28 Aralık 2026 (SELECTED CHANNEL VIEW SEND ve PAN 8'li pencereleri)
- RM'de pencerenin hangi 8 kanalı açacağına dair yazılı kural yok. Yazan: pencereler "in groups of eight channels" çalışır (TO STEREO/MONO 8ch, GAIN/PATCH, HPF/EQ 8ch). s.38'deki resim seçili kanalın 8'li grubunu gösteriyor; site de öyle açıyor. Sonuç: resimle ve "8'li grup" ifadesiyle uyumlu, yazılı kural olmadığı için yine de **tahmin**.

## Denetim · 28 Aralık 2026 (değer aralıkları, RM'de sayıyla yazanlar)
- Uyumlu: FADE TIME 0,0-60,0 sn (s.97), playback OFFSET 0,0-99,0 sn ve 0,5 sn adım (s.100), PFL ve DCA TRIM −30…+20 dB (s.112), PAD +17/+18 dB arasında (s.29), GEQ ±15 dB, TO STEREO CSR %0-100.
- Düzeltildi (yalnız kaynak notu): PAD geçişindeki küçük tık RM'ye dayandırılmıştı; RM'nin gürültü notu phantom ile dengesiz kaynak içindir, PAD tıkını yazmaz. Tık kaldı, kodda `TODO(verify)` olarak işaretlendi (`model/headamp.ts`).
- **28 Aralık gece:** Talkback/Oscillator (s.114-118), Meters (s.119-123), çıkış kanalları (s.49-51) okundu, aynı. DCA ve mute grubu (s.66-73): PREVIEW'da mute'lu kanalın [ON] tuşu artık bir şey yapmaz (s.73), düzeltildi.

## 1 Ocak 2027: INSERT'te Dante, DANTE SETUP'ın etkisi (Mert istedi)
- **INSERT PORT SELECT'te DANTE1-32 ve DANTE33-64** (listenin sonunda). Kılavuzun bu penceresinde yok (RM V3.1 s.23, V5.8 s.26); V5.8 s.22'de INSERT OUT'un DANTE'ye OUTPUT PORT'tan verilmesi var. Dönüş, o DANTE girişine patch'li Rio kanalından gelir; INSERT IN HA o Rio'nun head amp'ıdır.
- **LATENCY**: Dante'den gelen giriş seçilen süre kadar geç gelir, DANTE çıkışına ayrıca eklenir (RM s.226-230).
- **BIT**: 24 seçilince ses 24 bite yuvarlanır; kulakla duyulmaz, gerçekte de öyle.
- **SECONDARY PORT ve CONSOLE ID'de APPLY**: pencerenin yazdığı gibi Dante sesi 30 saniye susar, SYSTEM SYNC lambaları söner.
- **DAISY CHAIN + çok cihaz**: kılavuzun LATENCY tablosundaki cihaz sayısı aşılırsa Dante sesi kesik gelir. Tahmin `TODO(verify)`: kesintinin sıklığı ve boyu (saniyede 4, 12 ms; `audio/glitchDsp.ts`).
- Aynı işte bulunan hata: OMNI'den insert dönüşü ses motorunda yanlış sütunu okuyordu; düzeltildi (`audio/engine.ts` `processingMessages`).
