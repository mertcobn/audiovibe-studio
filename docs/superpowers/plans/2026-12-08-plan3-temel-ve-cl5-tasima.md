# Plan 1: Temel ve CL5'in olduğu gibi taşınması — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Yeni tek depoyu (monorepo) kurmak, CL5'i geçmişiyle birlikte `packages/devices/cl5` altına **davranışı değişmeden** taşımak, cihaz sözleşmesinin ilk sürümünü (v0) ve deneme sayfalarını (`/lab/cl5`) Vercel önizlemesinde çalışır hale getirmek.

**Architecture:** pnpm workspaces. CL5 kendi Vite projesi olarak `packages/devices/cl5` içinde yaşamaya devam eder (kendi geliştirme sunucusu = kendi deneme sayfası; 53 Playwright betiği aynen çalışır) ve dışarıya bağlanabilir bir giriş noktası (`mountable`) verir. `apps/web` bir Vite + React + React Router SPA'dır; şimdilik yer tutucu ana sayfa ve `/lab` sayfalarını içerir. `packages/device-kit` cihaz sözleşmesi v0'ı (kimlik, jaklar, durum ve kayıt) ve her cihazın geçmesi gereken ortak testleri taşır. Ses kısmı sözleşmeye Plan 2'de (ortak motor) eklenir.

**Tech Stack:** pnpm 10, TypeScript ~6.0, Vite 8, React 19, React Router 7, Zustand 5, Immer 11, Vitest 5, oxlint, Playwright (betikler, `playwright-core`), Vercel.

**Spec:** `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` (§7, §9, §15). Bu plan tasarımın "Yapım sırası" 1. adımını ve 2. adımın ilk yarısını (CL5'i olduğu gibi taşıma) kapsar.

**Sonraki planlar (bu plana dahil değil):**
- Plan 2: Ortak ses motoru, sözleşmeye ses kısmı, CL5'ten Rio / kaynak / sahne / hoparlörlerin çıkarılıp `devices/*` olması (regresyon ölçütü §7).
- Plan 3: Rio birebir görünüm (Mert).
- Plan 4: Panel (tanıtım, Supabase giriş, projeler, kendi çalışmalarım, çanta, çalışma alanı, dosya biçimi, dil).

## Global Constraints

- CL5'in davranışı bu planda **hiç değişmez**: "birebir konsol" ilkeleri, `CLAUDE.md` kuralları, kılavuz sayfa numaralı yorumlar korunur (spec §7).
- Regresyon: taşınmış CL5 bugünkü **619 Vitest testinin** ve `scripts/e2e` betiklerinin hepsini geçer (spec §7).
- Depo **özel** kalır; kılavuz PDF'leri ve telifli ses dosyaları herkese açık bir yere kopyalanmaz (CL5 CLAUDE.md kural 5).
- Kod İngilizce, belgeler ve Mert'e açıklamalar sade Türkçe (spec §15, §13).
- Cihaz klasör adı `kebab-case`, paket adı `@av/<cihaz>` (ör. `@av/cl5`); spec §15.
- Adres sabit yazılmaz; şimdilik Vercel'in verdiği `<proje>.vercel.app` (spec §9).
- `/lab` sayfaları yalnızca önizleme ortamında açıktır (spec §9): `VITE_LAB=1` ortam değişkeni yalnızca Vercel **Preview** ortamında tanımlanır.
- Mert tamamen web üzerinden çalışır; Mert'in yapacağı her adım "nereye tıklayacağı" ile tarif edilir. Her görevin sonunda Mert dener ve onaylar, onaydan sonra `main`'e birleşir (spec §13).
- Her iş ayrı dalda, küçük commit'ler; commit'ten önce ilgili paketin `test`, `build`, `lint` komutları temiz.

## Review Focus

1. **Sayfalar arası gidip gelme (SPA):** `/lab` → `/lab/cl5` → `/lab` → `/lab/cl5`. CL5'in sesi ikinci kez başlatılmamalı (çift ses, iki kat abonelik, iki `pointerdown` dinleyicisi). Beklenen: ses tek, hata yok. Test: Görev 4 Adım 1 `mountTwice` ve Görev 6 Adım 1 `navigate-back`.
2. **Ses dosyası adresleri:** CL5 `apps/web` içinde `/lab/cl5` gibi iç içe bir yolda açılınca `audio/ch01.m4a` göreli adresle aranırsa 404 olur. Beklenen: dosyalar verilen `assetBase` altından mutlak adresle istenir. Test: Görev 4 Adım 1 `assetUrl`.
3. **İki React kopyası:** `apps/web` ve `@av/cl5` farklı React kopyası yüklerse "Invalid hook call" hatası olur. Beklenen: tek React. Test: Görev 6 Adım 1 smoke (konsol hatası FAIL sayılır).
4. **Lab'ın yayında görünmesi:** `VITE_LAB` tanımsızken `/lab` açılmamalı. Beklenen: ana sayfaya yönlenir. Test: Görev 5 Adım 1 `lab hidden`.
5. **Eski CL5 kayıt dosyaları:** taşıma sonrası bugünkü `cl5-demo-learning` dosyaları hâlâ açılmalı. Beklenen: aynı sonuç. Test: mevcut `saveLoad.test.ts` + Görev 3 sözleşme testi `parse(older fixture)`.

---

## Dosya yapısı (bu planın sonunda)

```
<repo>/
├── package.json                 # kök: workspace betikleri (test, build, lint, e2e)
├── pnpm-workspace.yaml          # apps/*, packages/*, packages/devices/*
├── tsconfig.base.json
├── .gitignore
├── CLAUDE.md                    # proje kuralları + "neyi oku" rehberi
├── vercel.json                  # SPA yönlendirmesi, claude/** dallarında otomatik deploy kapalı
├── docs/
│   ├── superpowers/specs/2026-12-07-mikser-paneli-design.md
│   ├── superpowers/plans/2026-12-08-temel-ve-cl5-tasima.md
│   ├── device-contract.md       # cihaz sözleşmesi v0 (insan + yapay zekâ için)
│   └── handoff.md               # oturumlar arası devir notu
├── scripts/
│   ├── copy-device-assets.mjs   # packages/devices/*/public → apps/web/public/devices/<ad>/
│   └── new-device.mjs           # şablondan yeni cihaz klasörü
├── apps/web/                    # Vite + React + React Router SPA
│   ├── index.html, vite.config.ts, package.json, tsconfig.json
│   ├── src/main.tsx, src/routes.tsx, src/devices.ts
│   ├── src/pages/Home.tsx, src/pages/LabIndex.tsx, src/pages/LabDevice.tsx
│   └── e2e/lab.mjs              # Playwright smoke
└── packages/
    ├── device-kit/
    │   ├── package.json, tsconfig.json
    │   ├── src/contract.ts      # tipler
    │   ├── src/contractTests.ts # runDeviceContractTests
    │   ├── src/index.ts
    │   └── template/            # new-device.mjs'in kopyaladığı iskelet
    └── devices/cl5/             # eski CL5_Web, geçmişiyle (git subtree)
        ├── CLAUDE.md            # mevcut + "bu klasörde çalışırken" notu
        ├── src/... (değişmeden), src/mount.ts, src/device.ts
        └── public/audio/...
```

---

### Görev 0: Mert'in hazırlıkları (kod yok)

**Files:** yok.

- [ ] **Adım 1: CL5'in açık EQ dalına karar**
  CL5_Web'de `claude/gifted-heisenberg-w5xy90` dalı (16. oturum, EQ ve HPF sesi işler) `main`'de değil (spec §12.7). Mert'e sor: "EQ dalını önce `main`'e alalım mı?" Evet ise PR açılır, Mert onaylayınca birleşir. Taşıma her durumda CL5_Web `main`'inden yapılır.
  Beklenen: Mert'in cevabı handoff'a yazılı.

- [ ] **Adım 2: Yeni depo**
  Mert GitHub'da yeni, **özel**, boş (README'siz) bir depo açar. Ad spec §12.5'te açık; Mert başka bir ad vermezse `audiovibe-studio`. Tarif: github.com → sağ üstte "+" → "New repository" → ad → "Private" → "Create repository".
  Sonra Claude oturumunda depo `add_repo` ile `push` yetkisiyle eklenir.
  Beklenen: `git ls-remote https://github.com/mertcobn/<ad>` boş depo döner.

---

### Görev 1: Depo iskeleti

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `CLAUDE.md`, `docs/handoff.md`, `vercel.json`
- Create: `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` (bu oturumdaki dosyanın kopyası), `docs/superpowers/plans/2026-12-08-temel-ve-cl5-tasima.md` (bu plan)

**Interfaces:**
- Produces: kök betikler `pnpm test` (her pakette `test`), `pnpm build`, `pnpm lint`; workspace kalıpları `apps/*`, `packages/*`, `packages/devices/*`.

- [ ] **Adım 1: `pnpm-workspace.yaml` ve kök `package.json` yaz**
  Kök `package.json`: `"private": true`, `"packageManager": "pnpm@10"`, betikler `"test": "pnpm -r --if-present test"`, `"build": "pnpm -r --if-present build"`, `"lint": "pnpm -r --if-present lint"`. Kökte bağımlılık yok.

- [ ] **Adım 2: `tsconfig.base.json`**
  CL5'in `tsconfig.app.json` derleyici seçenekleri (target es2023, moduleResolution bundler, strict lint seçenekleri, `jsx: react-jsx`) temel alınır; `strict: true` eklenir. Paketler bunu `extends` eder.

- [ ] **Adım 3: `CLAUDE.md` (kök)**
  İçerik başlıkları: Proje bir cümlede (spec §1); "Neyi oku": bir cihaz üzerinde çalışıyorsan yalnızca `docs/device-contract.md` + o cihazın klasörü ve `CLAUDE.md`'si; panel üzerinde çalışıyorsan `apps/web` + spec; Çalışma kuralları (spec §13: dal, küçük commit, test/build/lint, Mert onayı, sade Türkçe özet, Mert web üzerinden çalışır); Etiketler (Karar/Öneri/Açık). En fazla ~60 satır.

- [ ] **Adım 4: `vercel.json`**
  Yalnızca SPA yönlendirmesi: `{"rewrites":[{"source":"/((?!assets/|devices/).*)","destination":"/index.html"}]}`. CL5_Web'deki gibi `claude/**` dallarında deploy'u **kapatma**: Mert `/lab` sayfalarını dal önizlemelerinde kontrol edecek. Vercel proje ayarları Görev 8'de.

- [ ] **Adım 5: `docs/handoff.md`**
  CL5'in handoff yapısı (Kısa durum, Kararlar, Sıradaki işler, Açık sorular) boş başlıklarla; Görev 0'ın kararları yazılır.

- [ ] **Adım 6: Doğrula ve commit**
  Run: `pnpm install && pnpm test`
  Expected: hata yok (henüz paket yok, "No projects matched" kabul).
  ```bash
  git add -A && git commit -m "chore: monorepo skeleton, CLAUDE.md, design spec and plan"
  ```

---

### Görev 2: CL5'i geçmişiyle taşı

**Files:**
- Create (subtree): `packages/devices/cl5/**` (CL5_Web `main`'in tamamı)
- Modify: `packages/devices/cl5/package.json` (ad, `vercel.json` kaldırılır)
- Delete: `packages/devices/cl5/vercel.json`, `packages/devices/cl5/package-lock.json`
- Modify: `packages/devices/cl5/CLAUDE.md` (en üste 5 satırlık not)

**Interfaces:**
- Produces: paket `@av/cl5`; betikler `dev` (port 5199), `build`, `test`, `lint` aynen.

- [ ] **Adım 1: Subtree ile içe al**
  Run: `git subtree add --prefix=packages/devices/cl5 https://github.com/mertcobn/CL5_Web main`
  Expected: `packages/devices/cl5/src/model/console.ts` var; `git log --oneline -- packages/devices/cl5 | wc -l` > 1 (geçmiş geldi).
  Not: depo sığ kopyaysa subtree başarısız olur; `git fetch --depth=1000` ile yeterli geçmiş alınır.

- [ ] **Adım 2: Paketi workspace'e uydur**
  `package.json`: `"name": "@av/cl5"`, `"dev": "vite --port 5199"`, diğer betikler aynen. `package-lock.json` ve `vercel.json` silinir. `vite.config.ts`'te `base`: `command === 'serve' && !isPreview ? '/' : './'` (yayın artık `/cl5/` altında değil; `apps/web` kendi yolunu verecek, Görev 4).

- [ ] **Adım 3: `CLAUDE.md` notu**
  En üste: "Bu klasör monorepo'nun `packages/devices/cl5` paketidir. Kök `CLAUDE.md` ve `docs/device-contract.md` geçerlidir. Bu klasörde çalışırken projenin geri kalanını okuma." Gerisi değişmez.

- [ ] **Adım 4: Regresyon (birim)**
  Run: `pnpm --filter @av/cl5 test && pnpm --filter @av/cl5 build && pnpm --filter @av/cl5 lint`
  Expected: Vitest **619 passed** (ya da EQ dalı birleştiyse o günkü sayı; handoff'taki sayıyla aynı), build ve lint temiz.

- [ ] **Adım 5: Regresyon (tarayıcı, tam tur)**
  `packages/devices/cl5/scripts/e2e/README.md`'deki tarife göre: dev sunucusu `pnpm --filter @av/cl5 dev &`, Opus kopyaları, betik listesinin tamamı.
  Expected: her betik `0 FAIL`. Sonuç tablosu handoff'a yazılır.

- [ ] **Adım 6: Commit**
  ```bash
  git add -A && git commit -m "chore(cl5): move CL5_Web into packages/devices/cl5 with history"
  ```

---

### Görev 3: Cihaz sözleşmesi v0 (`@av/device-kit`) ve CL5'in uyumu

**Files:**
- Create: `packages/device-kit/{package.json,tsconfig.json,src/contract.ts,src/contractTests.ts,src/index.ts}`
- Create: `docs/device-contract.md`
- Create: `packages/devices/cl5/src/device.ts`, `packages/devices/cl5/src/device.test.ts`
- Create: `packages/devices/cl5/src/fixtures/older-v1.json` (bugünkü sürüm 1 biçiminde, `stage` olmayan küçük bir dosya)

**Interfaces:**
- Produces (`@av/device-kit`):
  ```ts
  export type DeviceCategory = 'mixer' | 'stagebox' | 'source' | 'iem' | 'speaker'
  export type JackKind = 'analog' | 'aes' | 'omni' | 'dante' | 'headphone'
  export interface JackSpec {
    id: string            // cihaz içinde benzersiz, ör. 'OMNIIN1'
    label: string         // panelde yazan, İngilizce, ör. 'OMNI IN 1'
    direction: 'in' | 'out'
    kind: JackKind
    channels: 1 | 2
    enabled: boolean      // ilk sürümde kablo alıyor mu (spec §4.5: CL5 OMNI jakları false)
  }
  export interface DeviceManifest {
    type: string          // dosya biçimindeki tür, ör. 'CL5'
    brand: string
    model: string
    category: DeviceCategory
    jacks: JackSpec[]
    dante?: { inputs: number; outputs: number }
  }
  export type ParseResult<S> = { ok: true; state: S } | { ok: false; error: string }
  export interface DeviceCodec<S> {
    version: number
    initial(): S
    serialize(state: S): unknown          // JSON'a yazılabilir değer
    parse(data: unknown): ParseResult<S>  // eski sürümü doldurur, yeni sürümü reddeder
  }
  export interface DeviceDefinition<S> {
    manifest: DeviceManifest
    codec: DeviceCodec<S>
  }
  export function runDeviceContractTests<S>(def: DeviceDefinition<S>, fixtures?: { older?: unknown[] }): void
  ```
- Produces (`@av/cl5`): `export const cl5Device: DeviceDefinition<Cl5State>` ve `export interface Cl5State { console: ConsoleState; stage: StageState }`.

- [ ] **Adım 1: `runDeviceContractTests` içindeki testleri yaz (device-kit)**
  `contractTests.ts` bir Vitest `describe` bloğu üretir; testler:
  - `jack ids are unique` — `new Set(ids).size === ids.length`
  - `jack labels are non-empty`
  - `codec round-trips` — `parse(JSON.parse(JSON.stringify(serialize(initial()))))` `ok: true` ve `serialize(state)` ilk serileştirmeyle `toEqual`
  - `codec rejects a newer version` — `parse({ ...serialize(initial()), version: codec.version + 1 })` → `ok: false`
  - `codec rejects garbage` — `parse(null)`, `parse(42)`, `parse({})` → `ok: false`, hata fırlatmaz
  - `codec opens older files` — her `fixtures.older` için `ok: true`
  Not: `serialize` çıktısının üst seviyede `version` alanı taşıması sözleşmenin parçasıdır (`docs/device-contract.md`'ye yazılır).

- [ ] **Adım 2: CL5 sözleşme testini yaz**
  `packages/devices/cl5/src/device.test.ts`:
  ```ts
  import { runDeviceContractTests } from '@av/device-kit'
  import { cl5Device } from './device'
  import older from './fixtures/older-v1.json'
  runDeviceContractTests(cl5Device, { older: [older] })
  it('OMNI jacks exist but take no cable yet (spec §4.5)', () => {
    const omni = cl5Device.manifest.jacks.filter((j) => j.kind === 'omni')
    expect(omni).toHaveLength(16)
    expect(omni.every((j) => !j.enabled)).toBe(true)
  })
  it('exposes 64 Dante inputs and outputs', () => {
    expect(cl5Device.manifest.dante).toEqual({ inputs: 64, outputs: 64 })
  })
  ```

- [ ] **Adım 3: Testin başarısız olduğunu gör**
  Run: `pnpm --filter @av/cl5 test -- device.test`
  Expected: FAIL, `./device` bulunamadı.

- [ ] **Adım 4: `contract.ts`, `contractTests.ts`, `index.ts` (device-kit) ve `device.ts` (cl5) yaz**
  `cl5Device.codec` mevcut `serializeConsole` / `parseConsole` (`src/model/saveLoad.ts`) üzerine ince bir sarmalayıcıdır: `version = SAVE_VERSION`, `serialize` = `JSON.parse(serializeConsole(state.console, new Date(0), state.stage))`, `parse(data)` = `parseConsole(JSON.stringify(data))` sonucunu `ParseResult`'a çevirir. `saveLoad.ts` değişmez. Jaklar: `OMNIIN1-8` (in), `OMNIOUT1-8` (out), `kind: 'omni'`, `channels: 1`, `enabled: false`; etiketler `OMNI IN n` / `OMNI OUT n` (OM p16). `brand: 'Yamaha'`, `model: 'CL5'`, `type: 'CL5'`, `category: 'mixer'`.
  `@av/cl5` `package.json`'a `"@av/device-kit": "workspace:*"` eklenir.

- [ ] **Adım 5: Testler geçiyor mu**
  Run: `pnpm --filter @av/device-kit test; pnpm --filter @av/cl5 test`
  Expected: CL5 testleri 619 + yeni sözleşme testleri, hepsi PASS.

- [ ] **Adım 6: `docs/device-contract.md`**
  Başlıklar: Sözleşme nedir (spec §15, iki kaygı); Bir cihaz klasörünün düzeni (`src/model`, `src/audio`, `src/ui`, `src/device.ts`, `src/device.test.ts`, `CLAUDE.md`, `public/`, `lab/` girişi); Tipler (yukarıdaki Interfaces bloğu, her alan için bir satır açıklama); Kurallar (kod İngilizce, kılavuz sayfa numarası yorumda, `TODO(verify)`, sürüm artırma ve eski sürüm dönüşümü); "v0: ses kısmı Plan 2'de eklenecek" notu. En fazla ~120 satır.

- [ ] **Adım 7: Commit**
  ```bash
  git add -A && git commit -m "feat(device-kit): device contract v0 with shared tests; CL5 conforms"
  ```

---

### Görev 4: CL5'i başka bir uygulamaya bağlanabilir yap

**Files:**
- Create: `packages/devices/cl5/src/mount.ts`, `packages/devices/cl5/src/mount.test.ts`
- Create: `packages/devices/cl5/src/assets.ts`
- Modify: `packages/devices/cl5/src/audio/engine.ts:119,178` (ses adresleri `assetUrl` üzerinden)
- Modify: `packages/devices/cl5/src/ui/audioBridge.ts:63` (`startAudio` bir kez çalışır)
- Modify: `packages/devices/cl5/src/main.tsx` (kendi başına açılış `mountCl5` üzerinden)
- Modify: `packages/devices/cl5/package.json` (`"exports": { ".": "./src/mount.ts", "./device": "./src/device.ts" }`)

**Interfaces:**
- Produces:
  ```ts
  // assets.ts
  export function setAssetBase(base: string): void          // ör. '/devices/cl5/'
  export function assetUrl(path: string): string            // assetUrl('audio/ch01.m4a')
  // mount.ts
  export interface Cl5MountOptions { assetBase: string }
  export function mountCl5(el: HTMLElement, opts: Cl5MountOptions): () => void  // geri dönen fonksiyon React kökünü söker
  ```
  Ses motoru ve store'lar modül seviyesinde tektir (bugünkü gibi); `mountCl5` ikinci kez çağrıldığında sesi yeniden başlatmaz, yalnızca arayüzü yeniden bağlar.

- [ ] **Adım 1: Testleri yaz**
  `mount.test.ts` (Vitest, `environment: 'jsdom'` yalnızca bu dosya için `// @vitest-environment jsdom`):
  - `assetUrl` — `setAssetBase('/devices/cl5/')` sonra `assetUrl('audio/ch01.m4a') === '/devices/cl5/audio/ch01.m4a'`; `setAssetBase('/devices/cl5')` (sonda `/` yok) aynı sonucu verir.
  - `mountTwice` — `startAudio`'yu taklit eden sayaç (`vi.mock('./ui/audioBridge')` ile `startAudio` sayılır): `const u1 = mountCl5(a, o); u1(); mountCl5(b, o)` → `startAudio` **1** kez çağrılmış.
  - `unmount removes the UI` — `u()` sonrası `el.childElementCount === 0`.
  `jsdom` `@av/cl5`'e devDependency olarak eklenir.

- [ ] **Adım 2: Başarısız olduğunu gör**
  Run: `pnpm --filter @av/cl5 test -- mount`
  Expected: FAIL, `./mount` bulunamadı.

- [ ] **Adım 3: Uygula**
  - `assets.ts`: varsayılan taban `import.meta.env.BASE_URL`; `setAssetBase` sondaki `/`'ı normalleştirir.
  - `engine.ts` satır 119 ve 178: `` `${import.meta.env.BASE_URL}audio/...` `` → `assetUrl('audio/...')`. Başka değişiklik yok.
  - `audioBridge.ts`: modül seviyesinde `let started = false`; `startAudio` başında `if (started) return; started = true`.
  - `mount.ts`: `setAssetBase(opts.assetBase)`, `startAudio()`, `createRoot(el).render(<StrictMode><App/></StrictMode>)`, `console.css` import edilir; dönen fonksiyon `root.unmount()`.
  - `main.tsx`: `mountCl5(document.getElementById('root')!, { assetBase: import.meta.env.BASE_URL })`.

- [ ] **Adım 4: Testler ve regresyon**
  Run: `pnpm --filter @av/cl5 test && pnpm --filter @av/cl5 build && pnpm --filter @av/cl5 lint`
  Expected: hepsi PASS. Sonra tarayıcı betiklerinden ses çalanlar: `audio stereo outputs buses monitor stage saveload` → `0 FAIL`.

- [ ] **Adım 5: Commit**
  ```bash
  git add -A && git commit -m "feat(cl5): mountable entry, configurable asset base, start audio once"
  ```

---

### Görev 5: `apps/web` iskeleti ve `/lab`

**Files:**
- Create: `apps/web/{package.json,index.html,vite.config.ts,tsconfig.json}`
- Create: `apps/web/src/{main.tsx,routes.tsx,devices.ts,labEnabled.ts}`
- Create: `apps/web/src/pages/{Home.tsx,LabIndex.tsx,LabDevice.tsx}`
- Create: `apps/web/src/routes.test.tsx`

**Interfaces:**
- Consumes: `mountCl5(el, { assetBase })` (Görev 4), `cl5Device.manifest` (Görev 3).
- Produces:
  ```ts
  // devices.ts — deneme sayfalarının ve ileride çantanın okuduğu kayıt
  export interface LabDevice {
    slug: string                       // URL'deki ad, klasör adıyla aynı: 'cl5'
    manifest: DeviceManifest
    mount: (el: HTMLElement) => Promise<() => void>   // paket tembel yüklenir (dynamic import)
  }
  export const labDevices: LabDevice[]
  // labEnabled.ts
  export const labEnabled: boolean      // import.meta.env.VITE_LAB === '1'
  ```
  Rotalar: `/` → `Home`; `/lab` → `LabIndex`; `/lab/:slug` → `LabDevice`; `labEnabled` false iken `/lab*` → `/`'a yönlenir.

- [ ] **Adım 1: Testleri yaz** (`routes.test.tsx`, jsdom, React Router `createMemoryRouter`)
  - `home renders` — `/` açılınca "audiovibe" metni görünür.
  - `lab lists devices` — `labEnabled = true` iken `/lab` sayfasında `Yamaha CL5` bağlantısı `/lab/cl5`'e gider.
  - `lab hidden` — `labEnabled = false` iken `/lab` ve `/lab/cl5` → konum `/` olur.
  - `unknown device` — `/lab/yok` → "Böyle bir cihaz yok" metni ve `/lab` bağlantısı.
  `labEnabled` testte `vi.mock('./labEnabled')` ile değiştirilir; `mount` sahte fonksiyondur.

- [ ] **Adım 2: Başarısız olduğunu gör**
  Run: `pnpm --filter web test`
  Expected: FAIL (dosyalar yok).

- [ ] **Adım 3: Uygula**
  - `package.json`: ad `web`; bağımlılıklar `react`, `react-dom` (CL5 ile **aynı sürüm**), `react-router`, `@av/cl5: workspace:*`, `@av/device-kit: workspace:*`; betikler `dev` (port 5200), `build` (`node ../../scripts/copy-device-assets.mjs && tsc -b && vite build`), `test`, `lint`.
  - `vite.config.ts`: `resolve.dedupe: ['react', 'react-dom', 'zustand']` (Review Focus 3).
  - `Home.tsx`: yer tutucu: "audiovibe" başlığı ve "Yakında" metni. Görsel tasarım yok (spec §14: Mert'le panel yapılırken konuşulacak).
  - `LabDevice.tsx`: `useEffect` içinde `device.mount(ref.current)` çağrılır, dönen söküm fonksiyonu temizlemede çağrılır. Sayfanın üstünde yalnızca küçük bir "← Lab" bağlantısı; CL5'in kendi ekranına hiçbir şey eklenmez.
  - `devices.ts`: CL5 girdisi: `slug: 'cl5'`, `mount: async (el) => (await import('@av/cl5')).mountCl5(el, { assetBase: '/devices/cl5/' })`.

- [ ] **Adım 4: `scripts/copy-device-assets.mjs`**
  Her `packages/devices/<ad>/public/` klasörünü `apps/web/public/devices/<ad>/` altına kopyalar (önce hedefi siler). `apps/web/public/devices/` `.gitignore`'a eklenir (ses dosyaları depoda bir kez dursun).
  Run: `node scripts/copy-device-assets.mjs && ls apps/web/public/devices/cl5/audio | wc -l`
  Expected: `27` (26 m4a + channels.json).

- [ ] **Adım 5: Testler**
  Run: `pnpm --filter web test && pnpm --filter web build && pnpm --filter web lint`
  Expected: PASS; build çıktısında `dist/devices/cl5/audio/ch01.m4a` var.

- [ ] **Adım 6: Commit**
  ```bash
  git add -A && git commit -m "feat(web): Vite SPA shell with /lab pages and device registry"
  ```

---

### Görev 6: `/lab/cl5` tarayıcı testi

**Files:**
- Create: `apps/web/e2e/lab.mjs`, `apps/web/e2e/README.md`

**Interfaces:**
- Consumes: `/lab/cl5` (Görev 5). CL5'in `scripts/e2e/lib.mjs`'teki Opus yönlendirmesi ve hata yakalama kalıbı örnek alınır (kopyalanmaz, aynı yaklaşım).

- [ ] **Adım 1: Betiği yaz**
  `VITE_LAB=1 pnpm --filter web dev` (port 5200) üzerinde, Chromium `/opt/pw-browsers/chromium`. Kontroller (her biri PASS/FAIL satırı):
  - `smoke` — `/lab/cl5` açılır; CL5 konsolunun kök öğesi görünür; sayfa hatası ve konsol hatası yok.
  - `audio files` — ağ isteklerinde `/devices/cl5/audio/channels.json` 200 döner; hiçbir istek `/lab/audio/` altına gitmez.
  - `sound` — bir tıklamadan sonra (`resumeAudio`) 3 sn içinde CL5'in `transport` durumu `status: 'ready'` ve `playing: true` (store sayfanın yüklediği modül adresinden alınır, CL5 `lib.mjs`'teki `storeUrl` kalıbı).
  - `navigate-back` — "← Lab" → `/lab` → tekrar `/lab/cl5`; sayfada **tek** CL5 kökü var, konsol hatası yok, `transport.playing` hâlâ `true`, `AudioContext` sayısı 1 (`window.__audioContexts` yerine: sayfaya önceden `AudioContext` yapıcısını sayan bir `addInitScript` eklenir).
  Son satır: `N pass, M FAIL`.

- [ ] **Adım 2: Çalıştır**
  Run: `node apps/web/e2e/lab.mjs`
  Expected: `4 pass, 0 FAIL`. Başarısızsa ilgili göreve dönülür (navigate-back → Görev 4 Adım 3).

- [ ] **Adım 3: Commit**
  ```bash
  git add -A && git commit -m "test(web): Playwright smoke for /lab/cl5 including navigate-back"
  ```

---

### Görev 7: Cihaz şablonu ve `new-device`

**Files:**
- Create: `packages/device-kit/template/**`, `scripts/new-device.mjs`, `scripts/new-device.test.mjs`

**Interfaces:**
- Consumes: `DeviceDefinition`, `runDeviceContractTests` (Görev 3); `labDevices` (Görev 5).
- Produces: `node scripts/new-device.mjs <slug> --brand <B> --model <M> --category <C>` → `packages/devices/<slug>/` (package.json `@av/<slug>`, `CLAUDE.md`, `src/device.ts`, `src/device.test.ts`, `src/mount.ts` (boş bir `<div>` ve cihaz adını çizer), `lab/index.html` + `vite.config.ts` (tek başına açılış)) ve `apps/web/src/devices.ts`'e bir girdi ekler.

- [ ] **Adım 1: Testi yaz** (`scripts/new-device.test.mjs`, `node --test`)
  - geçici bir kopyada `new-device demo --brand Test --model Demo --category iem` çalıştırılır; `packages/devices/demo/src/device.ts` var; `devices.ts` `slug: 'demo'` içerir.
  - aynı slug ikinci kez → çıkış kodu ≠ 0, "zaten var" mesajı, dosyalar değişmez.
  - slug `Kebab_Değil` → çıkış kodu ≠ 0 (yalnızca `[a-z0-9-]`).

- [ ] **Adım 2: Başarısız olduğunu gör**
  Run: `node --test scripts/new-device.test.mjs` → FAIL.

- [ ] **Adım 3: Şablonu ve betiği yaz**
  Şablon `CLAUDE.md`: "Yalnızca `docs/device-contract.md` ve bu klasörü oku. Gerçek cihazın kılavuzundan sayfa numarasıyla çalış. Arayüz metinleri İngilizce."

- [ ] **Adım 4: Uçtan uca dene, sonra temizle**
  Run: `node scripts/new-device.mjs demo --brand Test --model Demo --category iem && pnpm install && pnpm --filter @av/demo test && pnpm --filter web build`
  Expected: sözleşme testleri PASS, build temiz. Sonra `demo` silinir (`git checkout -- apps/web/src/devices.ts && rm -rf packages/devices/demo`).

- [ ] **Adım 5: Commit**
  ```bash
  git add -A && git commit -m "feat(device-kit): device template and new-device script"
  ```

---

### Görev 8: Vercel ve devir

**Files:**
- Modify: `docs/handoff.md`

- [ ] **Adım 1: Mert Vercel projesini açar** (tarif)
  vercel.com → "Add New…" → "Project" → yeni depoyu seç → "Root Directory": `apps/web` → Framework: Vite → Build Command: `cd ../.. && pnpm install && pnpm --filter web build` → Output: `dist` → Deploy. Sonra Settings → Environment Variables → `VITE_LAB` = `1`, yalnızca **Preview** işaretli.
  Expected: Production adresi `/` sayfasında "Yakında" gösterir; `/lab` ana sayfaya döner.

- [ ] **Adım 2: Önizlemede kontrol**
  Bu dal için Vercel önizleme adresi → `/lab/cl5`. Mert dener: konsol açılıyor, ses geliyor, eski bir CL5 kayıt dosyası SAVE/LOAD'dan açılıyor.
  Expected: Mert "oluyor" der. Sorun varsa yeniden üretilir ve ilgili göreve dönülür.

- [ ] **Adım 3: CL5_Web'i dondur**
  Mert'in onayıyla CL5_Web'in `README.md` en üstüne: "Bu proje `<yeni depo>` içindeki `packages/devices/cl5` klasörüne taşındı. Buradaki demo (audiovibe.dev/cl5) olduğu gibi kalır; yeni geliştirme orada yapılır." Ayrı PR, Mert birleştirir.

- [ ] **Adım 4: Handoff ve PR**
  `docs/handoff.md`: yapılanlar, test sayıları (Vitest, e2e tablosu, lab.mjs), Vercel adresleri, sıradaki iş = Plan 2. PR açılır; Mert onaylayınca `main`'e birleşir.
  ```bash
  git add -A && git commit -m "docs: handoff after foundation and CL5 move"
  ```
