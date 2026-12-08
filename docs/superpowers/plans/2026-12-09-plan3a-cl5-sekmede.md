# Plan 3a: CL5 sekmede — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** CL5_Web konsolu, kendi sahnesi, kaynak çalarıyla ve sesiyle CL5 sekmesinde çalışsın; ayarları projeyle kaydedilsin; CL5 dosyası dışa/içe aktarılsın.

**Architecture:** CL5_Web (main 6c72fd6) olduğu gibi `packages/devices/cl5` paketine taşınır; tek başına da açılır (kendi Vite sunucusu, kendi testleri ve betikleri). Paket bir giriş dosyası (`src/device.ts`) verir: konsol bileşeni, kayıt al/yükle, değişikliğe abone ol, sesi başlat/durdur. Panel CL5'i tembel yükler. CL5'in mağazaları tek kopya olduğu için aynı anda tek CL5 açıktır: sekme açılınca o cihazın kaydı yüklenir, kapanınca alınır.

**Tech Stack:** mevcut (Vite 8, React 19, Zustand 5, Vitest); CL5'te Immer.

**Spec:** `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` §7, §8, §15, §19. Mert 9 Aralık 2026: 3a önce (CL5 olduğu gibi), 3b sonra (sahne/Rio/kaynak panele, ortak ses motoru).

## Global Constraints

- CL5'in davranışı değişmez: taşınmış paket bugünkü Vitest testlerinin hepsini geçer; betikler paketin kendi sunucusunda çalışır (spec §7 regresyon ölçütü).
- CL5 stilleri paneli etkilemez: `:root`, `html`, `body`, `#root` kuralları yalnızca tek başına sayfada; değişkenler `.cl5-root` altında (çakışan adlar: `--panel`, `--led-off`).
- 26 ses dosyası tek kopya: `apps/web/public/cl5/audio/`; paketin kendi sunucusu da oradan okur.
- Kılavuz PDF'leri taşınmaz (CL5_Web'de kalır, depo gizli).
- Kayıt: `Workspace.deviceState[deviceId]` = CL5'in kayıt dosyası nesnesi (`app: 'cl5-demo-learning'`).

## Review Focus

1. İki CL5'li projede sekme değişince her CL5 kendi ayarıyla açılır, biri ötekinin üstüne yazmaz.
2. Konsolda değişiklik yokken kayıt tetiklenmez (taslak "Kaydedilmedi" olmaz, hesaba boşuna yazılmaz).
3. Bozuk/yabancı CL5 kaydı sekmeyi çökertmez: fabrika durumu açılır.
4. Çalışma alanından çıkınca ses durur.
5. Panelin renkleri ve yazı tipi CL5 açıldıktan sonra değişmez.

---

### Task 1: Paketi taşı
**Files:** `packages/devices/cl5/**` (CL5_Web'in `src`, `scripts`, `index.html`, yapılandırması, `CLAUDE.md`, `docs` kılavuzlar hariç), `apps/web/public/cl5/audio/*`.
- [ ] Kopyala, paket adı `@audiovibe/cl5`, `publicDir` → `../../../apps/web/public/cl5`.
- [ ] `pnpm --filter @audiovibe/cl5 test` (619+) ve `build` yeşil; commit.

### Task 2: Paketin giriş dosyası
**Interfaces (Produces):** `src/device.ts`:
- `CL5_CANVAS = { width: 2546, height: 1300 }`
- `CL5View(): JSX.Element` — ölçeklemeden, tuvali doğal boyutunda çizer (panelde FitFrame ölçekler), kök `.cl5-root`.
- `exportState(): unknown` — kayıt dosyası nesnesi; `exportFile(): string`; `fileName(): string`
- `importState(data: unknown): boolean` — yükler; bozuksa fabrika durumu, `false`.
- `resetState(): void` — fabrika + line check.
- `onStateChange(cb: () => void): () => void`
- `startAudio(audioBase: string): void`, `suspendAudio(): void`
- `parseFile(text: string): { ok: true; state: unknown } | { ok: false; error: string }`
- [ ] Testler: export→reset→import aynı durumu verir; bozuk veri false + fabrika; onStateChange yalnızca değişiklikte çağrılır.

### Task 3: Panel sekmesi ve kayıt
**Files:** `apps/web/src/domain/workspace.ts` (`deviceState?: Record<string, unknown>`), `fileFormat.ts` (dışa/içe aktar taşır), `supabaseRepo.ts` (`data.deviceState`), `screens/workspace/Cl5Tab.tsx` (tembel), `DeviceTab.tsx`.
- [ ] Sekme açılınca `importState(ws.deviceState[id])` ya da `resetState()`; değişiklikte en geç 2 sn'de bir `update(ws.id, setDeviceState)`; sekme kapanınca son durum yazılır ve ses askıya alınır.
- [ ] Testler (CL5 sahte modülle): iki CL5 arasında geçiş durumları karıştırmaz; değişiklik yokken update çağrılmaz.

### Task 4: Dosya menüleri
- [ ] "<ad> dosyasını dışa aktar" çalışır (kayıtlı durum ya da fabrika).
- [ ] "Mikser dosyasını içe aktar": CL5 dosyası → yeni proje (adı dosya adı), içinde CL5 ve o durum. Yabancı dosya → hata.
- [ ] e2e: CL5 sekmesi konsolu gösterir, bir ayar sayfa yenilenince kalır, dışa aktar dosya indirir.
