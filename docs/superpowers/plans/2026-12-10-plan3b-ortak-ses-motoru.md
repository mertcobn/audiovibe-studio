# Plan 3b: Ortak ses motoru — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ses kaynağı, Rio, hoparlörler ve dinleme CL5'in içinden çıkar, panelde tek bir ses motorunda çalışır: sitenin sesleri → kablo → Rio → CL5 → Rio OUT → kablo → hoparlör/IEM → bilgisayarın hoparlörü. Ses sekmeden sekmeye geçince kesilmez.

**Architecture:** Yeni paket `packages/engine` (`@audiovibe/engine`) tek AudioContext'i, kaynak çaları, Rio'ları (head amp + AD), kabloları (Web Audio bağlantıları) ve dinlemeyi (PHONES / Sahne, hoparlör yerleşimi, sub crossover, hoparlör kısması) tutar. Cihazlar motora takılır: CL5'in mix worklet'i aynı AudioContext'te çalışır, girişini Rio'dan alır, Rio OUT 1-16, OMNI OUT 1-8 ve PHONES L/R'yi ayrı ses çıkışları olarak verir. Kablolar ve dinleme seçimleri projenin verisidir; motor bunlardan bağlantı planını saf bir fonksiyonla çıkarır (`routePlan`), sonra uygular.

**Tech Stack:** mevcut (Vite 8, React 19, Zustand 5, Vitest, AudioWorklet, `?worker&url`).

**Spec:** `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` §4.5, §6.1-6.4, §7, §17, §18. Plan 3a: `docs/superpowers/plans/2026-12-09-plan3a-cl5-sekmede.md`.

## Global Constraints

- Aynı kablolama → aynı ses, aynı seviye: PHONES'tan çıkan ses 3a'dakiyle aynıdır (giriş kısmında tepe ≈ -39 dBFS, şarkının ortasında ≈ -25 dBFS); Sahne dinlemesi eski `stageMix` ile aynı kazançları verir (L/R 1, orta √½, sub yalnız 100 Hz altı, 24 dB/okt, `SPEAKER_TRIM` 0.2).
- Tek AudioContext, 44 100 Hz. Çalışma alanı açıkken yaşar; çalışma alanından çıkınca askıya alınır. İlk `pointerdown` (capture) ile uyanır.
- Ses dosyaları tek kopya: `apps/web/public/cl5/audio/` (motor `setAudioBase` ile okur).
- CL5 paketinin "birebir konsol" kuralları (CLAUDE.md) sürer: konsolun içinde kalanlar konsol, PHONES LEVEL, TALKBACK LEVEL, OUTPUT PORT, Dante ekranları, ABOUT. CL5'ten çıkanlar: `model/stage.ts`, `ui/StageView.tsx`, `ui/stageStore.ts`, `ui/SourcePlayer.tsx`, site kutusundaki VIEW ve SPEAKERS PLAY.
- CL5'in Rio'su (Dante cihaz 1, Rio3224-D) = ekipmandaki ilk Rio3224 (D, D2, D3). Rio1608 ve sonraki Rio'lar kablo alır ama Plan 4'e kadar CL5'e ses vermez.
- Aynı anda tek CL5 çalar: son açılan CL5 sekmesi. Konsol, sekmesi kapalıyken de yüklü kalır ve çalar.
- Panel az konuşur: yeni metin yalnızca etiket ve düğme. Cihaz arayüzleri İngilizce, panel Türkçe.
- Kaydedilmiş eski CL5 durumlarındaki iç sahne (kablolar, dinle anahtarları, PHONES/STAGE) okunurken atılır; PHONES LEVEL ve TALKBACK LEVEL korunur.

## Review Focus

1. Sekme değiştirince ses kesilmez, çalışma alanından çıkınca durur, başka projeye geçince o projenin kablolarıyla çalar (eski bağlantılar kalmaz).
2. Kablo çıkarılınca o hoparlör anında susar; aynı jaka ikinci kablo takılamaz (motor iki kaynağı toplamaz).
3. İki CL5'li projede ikinci CL5 sekmesine geçince birinci susar, ikinci kendi ayarıyla çalar; hiçbiri ötekinin kaydına yazılmaz.
4. Rio olmayan projede (yalnız CL5) konsol çalışır, ses yoktur, hata yoktur; Rio sonradan eklenince kaynak kabloları takılı gelir ve ses başlar.
5. "Sitenin sesleri" kapatılınca kaynak kabloları düşer ve ses durur; açılınca boş Rio girişlerine yeniden takılır.

---

### Task 1: Motor paketi, kaynak çalar ve Rio

**Files:**
- Create: `packages/engine/{package.json,tsconfig.json,vitest.config.ts}`, `packages/engine/src/{index.ts,context.ts,source.ts,sourceWorklet.ts,rio.ts,rioWorklet.ts,meters.ts}`
- Move: `packages/devices/cl5/src/audio/source.ts` + `source.test.ts` → `packages/engine/src/` (CL5 içinden import yolları güncellenir)
- Test: `packages/engine/src/{source.test.ts,rio.test.ts}`

**Interfaces (Produces):**
- `getContext(): AudioContext | null`, `startEngine(audioBase: string): Promise<void>` (bir kez kurar, sonra yalnız uyandırır), `setEngineActive(on: boolean): void`
- `transport` (zustand vanilla store, 3a'daki `TransportState` aynen), `play() / pause() / stop() / seekTo(s) / seekBy(d) / setLoop(on)`
- `sourceOutputs(): { node: AudioNode; output: number; name: string }[]` — 26 parça, `channels.json` sırasıyla (`input` alanı artık yalnız varsayılan kablolama için okunur)
- `createRio(id: string, inputs: number): RioNode` — `RioNode = { input(k: number): [AudioNode, number]; output: AudioNode /* k. çıkış = IN k+1, HA + AD sonrası */; setGains(dB: number[]): void; refGain(k: number, dB: number): void; dispose(): void }`
- `inputMeters` store: `{ [rioId: string]: number[] }` dBFS; `jackMeters` store: `{ ['cihazId:jakId']: number }` (cihazlar yazar)

- [ ] **Step 1:** `rio.test.ts`: `headAmpFactor` ile Rio kazancı 3a'daki `pushGains` sonucuyla aynı (refGain 25, HA 25 → 1; HA -∞ → 0); `sourceWorklet` mesaj tipleri `track/play/pause/seek/loop` 3a'dakiyle aynı.
- [ ] **Step 2:** Testleri çalıştır, başarısız olduğunu gör.
- [ ] **Step 3:** 3a'daki `rioWorklet.ts`'i ikiye böl: `sourceWorklet` (parçaları çalar, konum ve bitiş bildirir, 26 mono çıkış), `rioWorklet` (N giriş, jak başına HA çarpanı ve 0 dBFS kırpma, giriş tepe değerleri). `refGain` artık parçanın değil, takıldığı girişin: kablo takılınca motor `refGain(k, track.refGain)` çağırır.
- [ ] **Step 4:** `pnpm --filter @audiovibe/engine test` yeşil.
- [ ] **Step 5:** Commit `feat(engine): shared audio context, source player and Rio stage box`.

### Task 2: Kablo ve dinleme planı (saf fonksiyonlar)

**Files:**
- Create: `packages/engine/src/{routePlan.ts,listen.ts}` + testleri
- Modify: `apps/web/src/domain/workspace.ts`, `catalog.ts`, `status.ts`, `fileFormat.ts`, `data/supabaseRepo.ts` (yeni alan `listen`)

**Interfaces (Produces):**
- Kaynak uçları: `'builtin:CH1'…'builtin:CH26'` (katalogda eklenemez sahte cihaz `builtin`, 26 çıkış jakı, adları `BAND_CHANNELS`).
- `Workspace.listen?: { hear: 'phones' | 'stage'; on: string[]; side: Record<string, 'L' | 'C' | 'R'> }`; `defaultListen()` = PHONES, PA ve Sub açık.
- `wireSource(ws: Workspace): Workspace` — "Sitenin sesleri" seçiliyse ve CL5'in Rio'su varsa CH k → o Rio'nun IN (`channels.json` `input`), yalnız boş girişlere. `toggleSource`, `addDevice`, `normalizeWorkspace` bunu çağırır; kaynak kapanınca `builtin:` kabloları düşer.
- `sideOf(ws, device): 'L' | 'C' | 'R' | 'ST'` — IEM ve Tonmeister `ST`; wedge `C`; PA, Sub, Side fill: tek sayılı `L`, çift sayılı `R`; `listen.side` bunu ezer.
- `routePlan(ws): { cables: { from: string; to: string }[]; listen: { jack: string; to: 'main' | 'sub'; l: number; r: number }[]; hear: 'phones' | 'stage' }` — yalnız iki ucu da var olan, etkin jaklar; `stage` iken açık dinleyicilerin girişleri, `phones` iken boş `listen`.

- [ ] **Step 1:** Testler:
  - `wireSource`: Rio3224-D + builtin → 26 kablo `builtin:CHk → rio3224d-1:INk`; dolu IN atlanır; yalnız Rio1608 → kablo yok; kaynak kapanınca 0 kablo.
  - `routePlan` ↔ eski `stageMix`: PA 1 ← OUT1, PA 2 ← OUT2, Sub 1 ← OUT3, Wedge 1 ← OUT4, IEM 1 L/R ← OUT5/6; hepsi açık → `listen` kazançları eski `stageMix` satırlarıyla aynı (L 1, R 1, wedge √½ iki yana, sub `to: 'sub'`).
  - Dinle kapalı hoparlör ve kablosuz giriş `listen`'de yok.
  - `fileFormat`: `listen` dışa/içe aktarılır; olmayan eski dosya `defaultListen()` açılır.
- [ ] **Step 2:** Çalıştır, başarısız.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** `pnpm --filter @audiovibe/engine test` ve `pnpm --filter web test` yeşil.
- [ ] **Step 5:** Commit `feat(engine): route and listen plans from the project's cables`.

### Task 3: Motor planı uygular

**Files:**
- Create: `packages/engine/src/{patchbay.ts,computer.ts}`
- Test: `packages/engine/src/patchbay.test.ts` (sahte AudioContext: `connect/disconnect` çağrılarını kaydeder)

**Interfaces:**
- Consumes: Task 1 `createRio`, `sourceOutputs`; Task 2 `routePlan`.
- Produces:
  - `registerDevice(id: string, io: { inputs?: Record<string, [AudioNode, number]>; outputs?: Record<string, [AudioNode, number]> }): () => void` — cihaz jaklarını motora bildirir (`'IN1'`, `'OUT3'`, `'PHONES_L'`…).
  - `applyPlan(plan: RoutePlan, phones: { deviceId: string } | null): void` — önceki bağlantılardan farkı uygular (yalnız değişen kablo sökülür/takılır).
  - Bilgisayar çıkışı (`computer.ts`): `main` ve `sub` toplayıcılar; sub'da 100 Hz, 2 kat Butterworth alçak geçiren; `SPEAKER_TRIM` 0.2; `hear: 'phones'` iken yalnız aktif mikserin `PHONES_L/R`'si.
  - Splitter: `IN n` → `A n` ve `B n` kazanç 1 (motor içinde, ayrı cihaz kodu yok).

- [ ] **Step 1:** Testler: kablo eklenince tek `connect`, çıkarılınca tek `disconnect`; aynı plan iki kez uygulanınca çağrı yok; proje değişince eski bağlantıların hepsi sökülür; `phones` ↔ `stage` geçişi yalnız bilgisayar çıkışını değiştirir; splitter A/B aynı sinyal.
- [ ] **Step 2:** Çalıştır, başarısız.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** Testler yeşil.
- [ ] **Step 5:** Commit `feat(engine): patchbay applies cables and listening`.

### Task 4: CL5 motora takılır, sahnesi çıkar

**Files:**
- Modify: `packages/devices/cl5/src/audio/{engine.ts,mixWorklet.ts}`, `ui/{audioBridge.ts,Console.tsx,SiteBar.tsx}`, `model/saveLoad.ts`, `device.ts`, `main.tsx`, `CLAUDE.md`
- Delete: `model/stage.ts`, `model/stage.test.ts`, `ui/StageView.tsx`, `ui/stageStore.ts`, `ui/stage.css`, `ui/SourcePlayer.tsx`, `scripts/e2e/stage.mjs` (yerini panel e2e'si alır)
- Create: `src/model/frontPanel.ts` (PHONES LEVEL, TALKBACK LEVEL ve kazanç yasaları, `stage.ts`'ten taşınır, testleriyle)
- Package: `@audiovibe/cl5` bağımlılığı `@audiovibe/engine`

**Interfaces:**
- Consumes: `getContext`, `createRio` çıkışı, `registerDevice`, `inputMeters`, `jackMeters`.
- Produces (`device.ts`, 3a'ya ek/değişen):
  - `attachAudio(o: { deviceId: string; rio: RioNode | null; rioDeviceId: string | null }): void` — mix worklet'i motorun AudioContext'inde kurar (bir kez), girişlerini `rio.output`'tan alır, `registerDevice(deviceId, { outputs: OMNIOUT1-8, PHONES_L, PHONES_R })` ve Rio OUT 1-16'yı `registerDevice(rioDeviceId, { outputs: OUT1-16 })` ile bildirir; HA kazançlarını `rio.setGains`'e yollar; Rio OUT ve OMNI OUT seviyelerini `jackMeters`'a yazar. `rio === null` → konsol sessiz, hata yok.
  - `detachAudio(): void`
  - `startAudio` / `suspendAudio` kalkar (motorun işi).
- Mix worklet: girişler = 32 Rio girişi + konsol kaynakları (parça eşlemesi `byRow`'dan kalkar, `shift = 0`); `play: number[]` artık her biri ayrı mono çıkışa giden tap'ler: Rio OUT 1-16, OMNI OUT 1-8, PHONES L/R (PHONES × PHONES LEVEL). `speakers`/`subs` tap'leri kalkar.
- Kayıt dosyası: `stage` yerine `frontPanel: { phonesLevel, talkbackLevel }`; eski dosyadaki `stage`'den yalnız bu ikisi okunur.
- Tek başına sayfa (`pnpm --filter @audiovibe/cl5 dev`): motoru açar, kaynak CH k → Rio IN k, PHONES dinlenir; küçük bir oynat/duraklat düğmesi (İngilizce, site kutusunda).

- [ ] **Step 1:** Testler: `mixWorklet.test.ts` 26 parça yerine 32 Rio girişiyle aynı bus seviyelerini verir; PHONES çıkışı eski `computerOut(PHONES)` satırıyla aynı; `saveLoad.test.ts` eski `stage`'li dosyayı açar, PHONES LEVEL korunur, kablolar yok sayılır; `device.test.ts` export→import aynı.
- [ ] **Step 2:** Çalıştır, başarısız.
- [ ] **Step 3:** Uygula; `Console.tsx` VIEW geçişi ve `StageView` kalkar, `SiteBar` yalnız PHONES LEVEL, TALKBACK LEVEL, info ve ABOUT; info metni sahneyi anlatan cümlelerden arındırılır.
- [ ] **Step 4:** `pnpm --filter @audiovibe/cl5 test`, `build`; tek başına sayfada betikler (`scripts/e2e`, stage.mjs hariç) geçer; `cables.mjs`, `breakaudio.mjs`, `talkback.mjs` sahneye dokunuyorsa PHONES'a göre güncellenir.
- [ ] **Step 5:** Commit `refactor(cl5): play through the shared engine; stage, Rio and source leave the console`.

### Task 5: Panelde ses: çalışma alanı, alt çubuk, dinleyici sekmeleri

**Files:**
- Create: `apps/web/src/screens/workspace/{AudioHost.tsx,PlayerBar.tsx,ListenControls.tsx}`
- Modify: `Workspace.tsx`, `DeviceTab.tsx`, `Cl5Tab.tsx`, `cl5Live.ts`, `JackBoard.tsx` (kaynak uçlarının adı: "Sitenin sesleri Kick In"), `i18n` Türkçe ve İngilizce metinler
- Test: `apps/web/src/screens/workspace/audioHost.test.tsx` (motor ve CL5 sahte modülle)

**Interfaces:**
- Consumes: motor (`startEngine`, `createRio`, `applyPlan`, `transport`, oynatma işlevleri, `jackMeters`), Task 2 `routePlan`, `wireSource`, `sideOf`, Task 4 `attachAudio`.
- Produces:
  - `AudioHost` (çalışma alanı açıkken bir kez): motoru başlatır; projedeki her Rio için `createRio`; ws her değiştiğinde `applyPlan(routePlan(ws), aktif CL5)`; çıkınca `setEngineActive(false)`.
  - Aktif CL5: 3a'daki yükle/kaydet mantığı `Cl5Tab`'dan `AudioHost`'a geçer (1,5 sn kayıt, `isLiveCl5`). Açılışta ilk CL5 yüklenir; başka bir CL5 sekmesi açılınca önceki kaydedilir, yenisi yüklenir. `Cl5Tab` yalnız `CL5View`'u çizer.
  - `PlayerBar` (çalışma alanının altında, "Sitenin sesleri" seçiliyken): oynat/duraklat, durdur, başa al, −10 / +10 sn, konum çubuğu, loop; sağında **Dinle: PHONES | Sahne**.
  - Hoparlör, sub, side fill, wedge, IEM, Tonmeister sekmesinde `ListenControls`: dinle anahtarı (kulaklık simgesi), PA/Sub/Side fill'de L | C | R, sinyal LED'i (`jackMeters`, -60 dBFS üstü yeşil, 0'da kırmızı).

- [ ] **Step 1:** Testler: sekme değişince `setEngineActive(false)` çağrılmaz, çalışma alanından çıkınca çağrılır; iki CL5 arasında geçiş durumları karıştırmaz ve yalnız aktif olan `attachAudio` alır; kablo eklenince `applyPlan` yeni planla çağrılır; Rio'suz projede `attachAudio({ rio: null })`; PlayerBar yalnız "Sitenin sesleri" seçiliyken görünür.
- [ ] **Step 2:** Çalıştır, başarısız.
- [ ] **Step 3:** Uygula. Görsel düzeni Mert'le konuş (spec §14): alt çubuk ve dinle anahtarının yeri, ekran görüntüsüyle.
- [ ] **Step 4:** `pnpm --filter web test`, `lint`, `build`; ana paket uyarısı yoksa `vite.config.ts` değişmez.
- [ ] **Step 5:** Commit `feat(workspace): one engine for the project: player bar, listening, speakers`.

### Task 6: Uçtan uca ve seviye ölçütü

**Files:** `apps/web/e2e/panel.mjs`, `docs/handoff.md`, spec §20 (Mert'in bu plandaki kararları)

- [ ] **Step 1:** e2e adımları ekle:
  - "CL5 + Rio3224-D + Sitenin sesleri": PHONES çıkışının tepe seviyesi giriş kısmında -39 ± 1,5 dBFS (3a ile aynı ölçüm, `AnalyserNode`'la).
  - Rio sekmesine geçince ses sürer (seviye düşmez).
  - Wedge 1 ← Rio OUT 1 kablosu, CL5'te OUTPUT PATCH ile OUT 1'e bir mix; Dinle: Sahne, Wedge 1 dinle açık → ses var; kablo çıkarılınca sessiz.
  - "Sitenin sesleri" kapatılınca ses durur.
  - Çalışma alanından çıkınca AudioContext `suspended`.
- [ ] **Step 2:** `pnpm --filter web e2e` hepsi geçer; ekran görüntüleri `apps/web/e2e/out/`.
- [ ] **Step 3:** `handoff.md`'ye "Plan 3b" bölümü; CL5 `CLAUDE.md`'ye "sahne panelde" notu.
- [ ] **Step 4:** Commit, `main`'e birleştir, it; Vercel yayınını Mert'e söyle.
