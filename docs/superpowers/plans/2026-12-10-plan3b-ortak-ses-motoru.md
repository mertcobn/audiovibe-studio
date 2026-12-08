# Plan 3b: Ortak ses motoru — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ses kaynağı, Rio, hoparlörler ve dinleme CL5'in içinden çıkar, panelde tek bir ses motorunda çalışır: sitenin sesleri → kablo (→ splitter) → Rio girişi → Dante → CL5 → Rio OUT → kablo → hoparlör/IEM → bilgisayarın hoparlörü. Ses sekmeden sekmeye geçince kesilmez. Rio'nun ayarları CL5'e, CL5'inkiler Rio'ya yansır.

**Architecture:** Yeni paket `packages/engine` (`@audiovibe/engine`): tek AudioContext, kaynak çalar ve Rio girişleri (head amp + AD, 3a'daki `rioWorklet`), bilgisayarın hoparlörü (kısma, sub crossover) ve dinleme kuralları (saf `listenRows`, 3a'daki `stageMix`'in genelleşmişi). Karışım satır tabanlı kalır (3a'daki gibi: her çıkış, Rio girişlerinin kazanç satırı), böylece seviyeler birebir korunur. CL5'in mix worklet'i motorun AudioContext'inde çalışır; hangi parçanın hangi Rio girişine takılı olduğunu ve neyin dinlendiğini motordan okur. Panel bunları projenin kablolarından ve dinleme seçimlerinden üretip motora verir.

**Tech Stack:** mevcut (Vite 8, React 19, Zustand 5, Vitest, AudioWorklet, `?worker&url`).

**Spec:** `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` §4.5, §6.1-6.4, §7, §17, §18; Mert'in 10 Aralık 2026 kuralları (`docs/handoff.md` "Sinyal yolu kuralları").

## Global Constraints

- Aynı kablolama → aynı ses, aynı seviye: PHONES 3a'daki gibi (giriş kısmında tepe ≈ -39 dBFS, şarkının ortasında ≈ -25 dBFS); Sahne dinlemesi eski `stageMix` kazançlarıyla (sol/sağ 1, orta √½ iki yana, sub yalnız 100 Hz altı 24 dB/okt, `SPEAKER_TRIM` 0.2).
- Tek AudioContext, 44 100 Hz; çalışma alanı açıkken yaşar, çıkınca askıya alınır; ilk `pointerdown` (capture) ile uyanır.
- Ses dosyaları tek kopya: `apps/web/public/cl5/audio/`.
- CL5'in Rio'su (Dante cihaz 1) = ekipmandaki ilk Rio (kaynağın takıldığı Rio, `wireSource`). Kaynak ona doğrudan ya da splitter üzerinden gelebilir. Öbür Rio'lar kablo alır, Plan 4'e kadar CL5'e ses vermez.
- Aynı anda tek CL5 çalar: son açılan CL5. Konsol, sekmesi kapalıyken de yüklü kalır ve çalar.
- CL5'ten çıkanlar: `model/stage.ts`, `ui/StageView.tsx`, `ui/stageStore.ts`, `ui/stage.css`, `ui/SourcePlayer.tsx`, site kutusundaki VIEW ve SPEAKERS PLAY. Kalanlar: PHONES LEVEL, TALKBACK LEVEL, info, ABOUT.
- Eski CL5 kayıtlarındaki iç sahne (kablolar, dinle anahtarları, PHONES/STAGE) okunurken atılır; PHONES LEVEL ve TALKBACK LEVEL korunur.
- Panel az konuşur; cihaz arayüzleri İngilizce, panel Türkçe.

## Review Focus

1. Sekme değiştirince ses kesilmez; çalışma alanından çıkınca durur; başka projeye geçince o projenin kablolarıyla çalar.
2. Kaynak kablosu çıkarılınca o kanal susar; Kick In IN 30'a taşınınca CL5'te IN 30'u dinleyen kanalda duyulur.
3. İki CL5'li projede ikinci CL5'e geçince birinci susar, ikinci kendi ayarıyla çalar; kayıtlar karışmaz.
4. Rio'suz ya da kaynaksız projede konsol çalışır, ses yoktur, hata yoktur.
5. D2'de gain değişince CL5'te o girişin gain'i değişir, CL5'te değişince D2'nin ekranında görünür; ikisi birbirini sonsuz döngüye sokmaz.

---

### Task 1: Motor paketi

**Files:** Create `packages/engine/{package.json,tsconfig.json,vitest.config.ts,src/index.ts,src/context.ts,src/source.ts,src/rioWorklet.ts,src/listen.ts}`; move `packages/devices/cl5/src/audio/{source.ts,source.test.ts,rioWorklet.ts}` there.

**Interfaces (Produces):**
- `startEngine(audioBase: string): Promise<void>` (bir kez kurar, sonra yalnız uyandırır), `setEngineActive(on: boolean)`, `getContext(): AudioContext | null`, `onEngineReady(cb: (ctx, tracks: AudioNode) => void)`.
- `transport` store ve `play/pause/stop/seekTo/seekBy/setLoop` (3a'dakiler aynen).
- `routing` store: `{ trackInput: (number | null)[] }` — parça k'nın takılı olduğu Rio girişi (1-32) ya da null (takılı değil: sessiz). `setTrackInputs(a)`. Varsayılan `channels.json` `input`.
- `setHeadAmpGains(dB: number[])` (Rio girişi başına; parça çarpanı = `headAmpFactor(gain[giriş], refGain)`, takılı değilse 0).
- `inputMeters` store: Rio girişi başına dBFS (3a'daki `rioMeters.levels`).
- `computerOut(): { main: AudioNode; sub: AudioNode }` — kısma 0.2, sub'da 100 Hz 2 kat Butterworth.
- `listening` store: `{ hear: 'phones' | 'stage'; listeners: Listener[] }`, `Listener = { place: 'L' | 'R' | 'C' | 'ST'; sub: boolean; inputs: (string | null)[] }` (girişin takılı olduğu jak: `'RIO3'`, `'OMNIOUT1'`).
- `listenRows(listeners, jacks: Record<string, number[]>, inputs: number): { main: [number[], number[]]; sub: [number[], number[]] }`.

- [x] Test: `listenRows` eski `stageMix` ile aynı (PA L/R, wedge √½, sub, IEM stereo); takılı olmayan giriş ve sessiz dinleyici katkı vermez; `source.test.ts` taşınmış hâliyle geçer.
- [x] Uygula; `pnpm --filter @audiovibe/engine test` yeşil; commit.

### Task 2: CL5 motoru kullanır, sahne CL5'ten çıkar

**Files:** `packages/devices/cl5/src/audio/engine.ts`, `ui/{audioBridge.ts,Console.tsx,SiteBar.tsx}`, `model/saveLoad.ts`, `ui/screen/popups/SaveLoadWindow.tsx`, `device.ts`, `main.tsx`, `CLAUDE.md`; create `model/frontPanel.ts` (+ test); delete the stage files above and `scripts/e2e/stage.mjs`.

**Interfaces:**
- CL5 `engine.ts`: AudioContext, kaynak ve Rio girişi motordan; mix worklet motorun bağlamında, çıkışları `computerOut()`'a. Parça→giriş eşlemesi `routing`'den (`pushMix`/`pushGains` ona da abone). `transport`, `rioMeters` motordan yeniden dışa verilir (ekranlar değişmez).
- `audioBridge`: bilgisayar çıkışı = `hear === 'phones'` ise PHONES × PHONES LEVEL, değilse `listenRows(listening.listeners, stageJacks(rioOut, omni))`.
- `frontPanel` store: `{ phonesLevel, talkbackLevel }` (kazanç yasaları `stage.ts`'ten).
- Kayıt dosyası: `frontPanel` alanı; eski dosyanın `stage`'inden yalnız bu ikisi okunur.
- `device.ts`: `startAudio(audioBase)` motoru başlatır ve CL5'i bağlar; `suspendAudio()` yalnız bu CL5'i susturur (mix worklet bağlantısını keser), motor çalışmaya devam eder.
- Tek başına sayfa: motor + varsayılan kablolama + PHONES; site kutusunda küçük PLAY/STOP.

- [x] Test: `saveLoad` eski `stage`'li dosyayı açar (PHONES LEVEL korunur); `frontPanel` kazançları eski testlerle aynı; CL5 testlerinin hepsi (stage hariç) geçer; build yeşil.
- [x] Commit.

### Task 3: Panelde ses

**Files:** `apps/web/src/domain/listen.ts` (+ test), `domain/workspace.ts` (`listen` alanı), `fileFormat.ts`, `data/supabaseRepo.ts`; `screens/workspace/{AudioHost.tsx,PlayerBar.tsx,ListenControls.tsx,Cl5Tab.tsx,DeviceTab.tsx,Workspace.tsx}`, i18n.

**Interfaces:**
- `Workspace.listen?: { hear: 'phones' | 'stage'; on: string[]; side: Record<string, 'L' | 'C' | 'R'> }`; varsayılan PHONES, PA ve Sub dinle açık.
- `mixerRio(ws): Device | undefined` (ilk Rio); `trackInputs(ws): (number | null)[]` (kaynak → [splitter →] o Rio'nun IN'i); `listeners(ws): Listener[]` (o Rio'nun OUT n'i → `'RIO n'`; IEM/Tonmeister `ST`, wedge `C`, PA/Sub/Side fill tek sayı `L` çift `R`, `side` ezer; sub kategorisi `sub`).
- `AudioHost`: çalışma alanı açıkken; CL5 varsa CL5 modülünü yükler, aktif CL5'in kaydını yükler/kaydeder (3a mantığı `Cl5Tab`'dan buraya), motoru başlatır, ws değiştikçe `setTrackInputs` ve `listening`'i günceller; çıkınca kaydeder ve `setEngineActive(false)`.
- `PlayerBar` (alt çubuk, "Sitenin sesleri" seçiliyken): oynat/duraklat, durdur, başa al, ±10 sn, konum, loop; **Dinle: PHONES | Sahne**.
- Dinleyici sekmesinde `ListenControls`: dinle anahtarı, PA/Sub/Side fill'de L | C | R.

- [x] Test: saf fonksiyonlar (splitter üzerinden, taşınmış kanal, ikinci Rio sessiz, tek/çift yerleşim); sekme değişince CL5 kaydı karışmaz ve ses durmaz; iki CL5 arasında geçiş; PlayerBar yalnız kaynak seçiliyken.
- [x] Commit.

### Task 4: Rio ↔ CL5 head amp ve LED'ler

**Files:** `apps/web/src/screens/workspace/{AudioHost.tsx,RioTab.tsx}`; CL5 `device.ts` (`getHeadAmps(): HeadAmp[]`, `setHeadAmps(ha: HeadAmp[])`, `onHeadAmpChange`).

- [x] D2 ayarı (gain, +48V, HPF) değişince CL5'in Dante cihaz 1 head amp'ı aynı olur; CL5'te değişince D2'nin kaydı güncellenir. Eşitse yazılmaz (döngü yok). Rio3224-D (ilk nesil) kendi ayarı olmadığından yalnız CL5'ten.
- [x] Rio görünümüne `levels`: IN n = motorun giriş ölçeri, OUT n = CL5'in Rio OUT ölçeri (yalnız CL5'in Rio'sunda).
- [x] Test + commit.

### Task 5: Uçtan uca, belgeler, birleştirme

- [x] e2e: CL5 + Rio + Sitenin sesleri → PHONES tepe seviyesi giriş kısmında -39 ± 1,5 dBFS; Rio sekmesine geçince ses sürer; Wedge ← Rio OUT 1, Dinle: Sahne → ses var, kablo çıkınca sessiz; çalışma alanından çıkınca `suspended`.
- [x] `handoff.md`, CL5 `CLAUDE.md`; commit, main'e birleştir, push.
