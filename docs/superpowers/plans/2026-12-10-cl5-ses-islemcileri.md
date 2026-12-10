# CL5 ses işlemcileri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `docs/cl5-ses-isleme-durumu.md` listesinde ❌ ve 🟡 olan bütün ses işlemcileri sesi gerçekten işlesin (Mert, 10 Aralık 2026: "tüm ses işlemcilerini yap, performansı gözet"). Surround ve recorder kapsam dışı kalır.

**Architecture:** Ses `mixWorklet`'te işlenir. Her düğümün (giriş kanalı, bus) zinciri uzar: toplam → HPF → PRE EQ sütunu → ATT + EQ → Dynamics 1 → Dynamics 2 → DELAY → POST EQ sütunu (bundan sonra okuyan her şey: PRE FADER, POST ON, send'ler, insert/direct out). Rack işlemcileri (GEQ, PEQ, Premium, efektler, automixer) rack'in girişinden çıkışına ayrı bir "rack işlemcisi" olarak çalışır (reverb gibi: girişi bir satır, çıkışı kaynak sütunları). Port ve monitör gecikmeleri tap'lerde gecikme hattıdır. Model ayarları saf fonksiyonlarla DSP ayarına çevrilir (`audio/*Dsp.ts`), değişmeyen ayar gönderilmez, kapalı/BYPASS işlemci hiç hesaplanmaz.

**Tech Stack:** TypeScript, AudioWorklet, Vitest (Node'da worklet koşturma: `mixWorklet.test.ts` kalıbı).

**Spec:** `docs/cl5-ses-isleme-durumu.md`, `packages/devices/cl5/CLAUDE.md` (temel ilke 1 bu işle değişir).

## Global Constraints

- Kapalı (OFF) ya da BYPASS işlemci sıfır iş yapar; fabrika/line check durumunda CPU artmaz.
- Ekrandaki eğri ile duyulan aynı fonksiyondan gelir (dinamikte `dynResponse`, EQ'larda biquad yanıtı).
- Her parça ayrı commit; parça bitince CL5 testleri + `tsc -b` + oxlint + panel testleri + build; sonra main'e `--no-ff` birleşir ve gönderilir.
- Performans: `node packages/devices/cl5/scripts/bench/mix.mjs` (bu planda yazılır) her parçadan önce/sonra; fabrika durumunda ±%10'dan fazla artış yok.
- Kılavuzda olmayan şekiller `TODO(verify)` ile işaretlenir.

## Review Focus

- Kapalı dinamik/rack sessizliği bozmaz, açılırken tık yapmaz (parametre geçişleri yumuşak).
- Ducker'ın KEY IN'i başka kanaldan: düğüm sırası anahtar kanalı önce koşturur; döngüde kilitlenmez.
- Gate RANGE -∞'da tam sessizlik, NaN/Infinity üretmez.
- GEQ/PEQ'yu insert ile MIX'e takınca ses tek kez işlenir (rack girişinden çıkışına).
- Bütün ayarlar sıfırken (EQ düz, GEQ düz) bugünkü ses bire bir aynı kalır.

---

### Task 0: Ölçüm aracı
- Create: `packages/devices/cl5/scripts/bench/mix.mjs`: worklet'i Node'da line check durumuyla ve "her şey açık" durumuyla 10 sn ses için koşturur, ms yazar.
- [ ] Önce ölçümünü `docs/perf/2026-12-10-islemciler-once.txt`'e yaz.

### Task 1: Dinamikler (girişte 2, çıkışta 1)
**Files:** Create `src/audio/dynDsp.ts` (+test); Modify `src/audio/mixWorklet.ts`, `src/audio/engine.ts`, `src/model/nodeGraph.ts`, `src/ui/audioBridge.ts`, `src/ui/screen/popups/ProcParts.tsx`, `DynamicsWindow.tsx`.
**Interfaces:** `dynSettings(d: DynamicsState, fs): DynSettings | null` (null = kapalı); `class Dynamics { set(s); process(x, key, out, frames): number /* en düşük kazanç */ }`; worklet mesajı `{ t: 'dyn', dyn: (DynSettings|null)[][], keys: (SparseRow|'pre'|'eq')[][] }`; ölçer `dynMeters` (GR dB, düğüm × 2) ve `eqOutMeters`.
- [ ] Test: kompresör -8 dB eşik, 4:1, 0 dBFS sinüs → kararlı çıkış ≈ -8 + 8/4 = -6 dB (±0.5); kapalıyken giriş = çıkış (bit bit).
- [ ] Test: gate eşik -26, range -∞, -40 dBFS sinüs → çıkış < -100 dB; -10 dBFS → değişmez.
- [ ] Test: ducking KEY IN = CH2 → CH2 sesliyken CH1 range kadar kısılır; düğüm sırası CH2'yi CH1'den önce koşturur.
- [ ] Test: de-esser yalnız eşiği geçen tizi kısar (8 kHz kısılır, 200 Hz değişmez).
- [ ] Test: compander H/S ve expander `dynResponse` eğrisine uyar (kararlı durumda ±1 dB).
- [ ] Uygula, `nodeOrder`'a anahtar bağımlılığını ekle, GR ve EQ OUT ölçerlerini ekranlara bağla.

### Task 2: GEQ (31 bant, Flex15) ve 8 bant PEQ rack'leri
**Files:** Create `src/audio/rackDsp.ts` (+test); Modify `src/model/rackPath.ts` (rack çıkışı = işlenmiş kaynak sütunu), `mixWorklet.ts`, `engine.ts`.
**Interfaces:** `rackProcs(c): (RackProc|null)[]` (her rack yarısı: L/R için filtre listesi + kazanç); işlenmiş çıkışlar yeni kaynak sütunları `rackOutColumn(inputs, kind, n, side)`.
- [ ] Test: düz GEQ'de rack çıkışı = giriş; 1 kHz bandı -12 → 1 kHz'de -12 dB (±1), 100 Hz'de ±0.5.
- [ ] Test: PEQ bant, HPF/LPF, notch yanıtı ekranda çizilenle aynı (±0.1 dB).
- [ ] Test: rack ON kapalı/BYPASS → giriş geçer, işlem yapılmaz.

### Task 3: Küçükler: head amp HPF, GC, stereo MIX/MATRIX BAL
- [ ] Test: Rio/OMNI HA HPF açıkken 40 Hz ≥ 6 dB kısılır (80 Hz, -12 dB/oct). TODO(verify) frekans.
- [ ] Test: GC açıkken analog gain değişimi kanal seviyesini değiştirmez (RM GC tanımı).
- [ ] Test: stereo MIX çiftinde BAL sağa → L kısılır (STEREO BAL ile aynı yasa).

### Task 4: Gecikmeler
- [ ] Test: input delay 10 ms → POST EQ sütunu 441 örnek gecikir; çıkış kanalı delay, output port delay ve monitor delay (AUTO BYPASS kuralıyla) aynı şekilde.

### Task 5: Reverb'lerin kalan düğmeleri
- [ ] Test: HI. RATIO düşükken kuyrukta tiz daha hızlı söner; LO. RATIO, DIFF., ROOM SIZE, DENSITY, E/R, HPF/LPF, GATE ölçülebilir fark yapar.

### Task 6: Diğer efekt tipleri
- [ ] Sırayla: delay ailesi (MONO/STEREO/MOD/LCR/ECHO), modülasyon (CHORUS/FLANGE/SYMPHONIC/PHASER/TREMOLO/AUTO PAN/ROTARY/RING MOD), filtre ve bozucular, pitch, freeze, birleşikler (REV+…, DELAY+…), COMP276/260, EQUALIZER601, M.BAND. Her tip için en az bir ölçülen davranış testi.

### Task 7: Premium Rack ve Automixer
- [ ] Premium: her model için yaklaşık eşdeğer (EQ modelleri biquad, kompresörler Task 1 çekirdeği + karakter); her biri için bir davranış testi.
- [ ] Automixer: gain sharing (Dugan tipi), man/auto/mute, weight, override, grup MUTE; GAIN ölçerleri.

### Task 8: Kapanış
- [ ] Sonra ölçümü, `docs/cl5-ses-isleme-durumu.md` ve CLAUDE.md temel ilke 1, yol haritası E8, devir notu.
