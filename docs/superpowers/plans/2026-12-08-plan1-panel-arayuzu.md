# Plan 1: Panel arayüzü (tasarım önce) — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Panelin bütün ekranlarını (kenar çubuğu, projeler, kendi çalışmalarım, proje sayfası, ekipman, çalışma alanı ve cihaz sekmeleri) açık/koyu modda, tıklanabilir ve sahte veriyle çalışır halde yapmak. Giriş, veritabanı ve ses yok.

**Architecture:** pnpm monorepo, `apps/web` = Vite + React + TypeScript + React Router SPA. İş kuralları (katalog, kablolar, kurulum durumu, dosya biçimi) arayüzden bağımsız saf TypeScript olarak `apps/web/src/domain/` altında; veriler bir `WorkspaceRepo` arayüzünün arkasında, şimdilik tarayıcının `localStorage`'ında (Plan 2'de Supabase aynı arayüzü uygular). Görünüm CSS değişkenleriyle (token) açık/koyu iki temadan okur.

**Tech Stack:** pnpm 10, Node 22, TypeScript ~6.0, Vite 8, React 19, React Router 7, Zustand 5, Tailwind CSS 4, i18next + react-i18next, Vitest 5 + Testing Library (jsdom), oxlint, Playwright (betik, `playwright-core`).

**Spec:** `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` (§2, §4, §5, §8, §10, §14, §15 yapım sırası 1).

**Sonraki planlar:** Plan 2 Supabase girişi ve gerçek kayıt; Plan 3 temel ve CL5'in taşınması (`2026-12-08-plan3-temel-ve-cl5-tasima.md`, panelden sonraya kaydı); Plan 4 Rio ve cihazlar; Plan 5 tanıtım sayfası.

## Global Constraints

- Açık ve koyu mod; açık B'nin sadeliğinde, koyu A'nın koyuluğunda; durum ışıkları LED gibi: yeşil = bağlı/ses var, kehribar = eksik/uyarı, kırmızı = hata; her LED'in yanında metin (spec §14).
- Vurgu (seçim) rengi sade siyah/beyaz (Mert, 8 Aralık 2026; mor denendi, vazgeçildi): açıkta siyah, koyuda beyaz (`--accent` = `--btn`); yumuşak zemini `--accent-soft`. Ana düğme, seçili sekme, seçili kablo bundan okunur; tek token'dan (`--accent`) değişir. İkincil düğmeler nötr kalır.
- Panel metinleri Türkçe (i18n anahtarlarıyla; İngilizce dosyası Plan 5'te). Cihaz adları, jak etiketleri her zaman İngilizce (spec §5).
- İlk sürüm kataloğu: CL5; Rio3224-D/D2/D3 ve Rio1608-D/D2/D3; Analog splitter 32; kaynak "Band (multitrack)"; PA, Sub, Side fill, Wedge, IEM, Tonmeister IEM (spec §16).
- Sınırlar (Mert, spec §16): en fazla 2 mikser, her Rio modelinden 3, toplam 5 stage box, 15 IEM (Tonmeister dahil), 1 band; hoparlör/wedge sınırı henüz yok. Tek yer: `src/domain/limits.ts` + katalogdaki `maxPerWorkspace`.
- "Çanta" adı kullanılmaz: arayüzde **Ekipman** (spec §16).
- Hazır sahne yok (spec §16). Yeni proje boş ekipmanla başlar.
- Her cihazın adı kullanıcı tarafından değiştirilebilir ("Vokal monitörü"); kimlik ve kablolar değişmez.
- CL5'in OMNI jakları katalogda var ama `enabled: false` (spec §4.5).
- Kaynak ekipmana eklenince 1-26. çıkışları ilk stage box'ın girişlerine (1608'de 1-16) bağlı gelir (spec §6.3).
- Bir jak yalnızca bir kablo alır (giriş de çıkış da); bir kaynağı iki yere vermek splitter'la olur. Cihaz çıkarılınca onun bütün kabloları da çıkar (spec §4.5, §16).
- Proje otomatik kaydedilir; boş sayfa "Kaydet" denmedikçe kaydedilmez ve çıkarken uyarı verir (spec §2).
- İçe aktarılan dosya her zaman yeni kopya; daha yeni sürüm reddedilir (spec §8).
- Masaüstü öncelikli; 1024 px altı düzgün dağılır, telefon hedef değil (spec §3).
- Mikser ve cihaz sekmelerinin içi bu planda yer tutucudur: CL5 sekmesi "CL5 burada açılacak" der; Rio sekmesi jakları ve kablo takmayı gerçekten yapar (veride), ses yoktur.

## Review Focus

1. **Cihaz çıkarınca kablolar:** Rio çıkarılınca ona bağlı IEM kabloları kalırsa kurulum durumu yanlış "bağlı" der. Beklenen: kablolar da gider, IEM kehribar olur. Test: Görev 2 `removeDevice drops its cables`.
2. **Dolu girişe ikinci kablo:** IEM L doluyken başka çıkış IEM L'ye takılırsa eski kablo sessizce kaybolmamalı. Beklenen: seçenek listede soluk, `connect` hata döndürür. Test: Görev 2 `connect refuses a used input`.
3. **Bozuk/yabancı dosya içe aktarma:** rastgele JSON ya da CL5 dışı dosya sayfayı çökertmemeli. Beklenen: açıklayıcı hata mesajı. Test: Görev 3 `parse rejects garbage` + Görev 7 UI testi.
4. **Kaydedilmemiş boş sayfadan çıkma:** kullanıcı başka projeye tıklayınca emeği gitmemeli. Beklenen: "Kaydetmeden çık?" uyarısı. Test: Görev 6 `leave unsaved work asks`.
5. **localStorage yok/dolu:** gizli modda `localStorage` hata fırlatabilir. Beklenen: uygulama açılır, kayıt yapılamadığı bir uyarıyla söylenir. Test: Görev 4 `repo survives storage errors`.

---

## Dosya yapısı

```
package.json, pnpm-workspace.yaml, tsconfig.base.json, .gitignore, CLAUDE.md, vercel.json
docs/handoff.md
apps/web/
  index.html, vite.config.ts, package.json, tsconfig.json
  src/main.tsx, src/App.tsx, src/routes.tsx
  src/styles/tokens.css            # açık/koyu tema değişkenleri
  src/i18n/{index.ts,tr.json}
  src/domain/catalog.ts            # cihaz türleri ve jakları
  src/domain/limits.ts             # cihaz sınırları
  src/domain/workspace.ts          # Workspace tipi, cihaz ekle/çıkar, kablo tak/çıkar
  src/domain/status.ts             # kurulum durumu (LED'ler)
  src/domain/fileFormat.ts         # dışa/içe aktarma
  src/domain/*.test.ts
  src/data/repo.ts                 # WorkspaceRepo arayüzü + localStorage uygulaması
  src/data/sample.ts               # ilk açılışta örnek projeler
  src/state/store.ts               # Zustand: liste, açık çalışma, tema
  src/ui/                          # Button, Led, Card, Chip, Dialog, Tabs, ThemeToggle…
  src/screens/Shell.tsx            # kenar çubuğu + içerik
  src/screens/Home.tsx, ProjectPage.tsx, NewProject.tsx, BagEditor.tsx
  src/screens/workspace/{Workspace.tsx,DeviceTab.tsx,MixerTab.tsx,StageboxTab.tsx,ListenerTab.tsx,SourceTab.tsx,AddDeviceTab.tsx}
  e2e/panel.mjs                    # Playwright tıklama turu
```

---

### Task 1 (Görev 1): Depo ve uygulama iskeleti, temalar

**Files:** kök dosyalar, `apps/web/{package.json,vite.config.ts,index.html,tsconfig.json}`, `src/main.tsx`, `src/App.tsx`, `src/styles/tokens.css`, `src/ui/{Button,Led,Card,Chip,ThemeToggle}.tsx`, `src/state/theme.ts`, `src/state/theme.test.ts`, `src/i18n/*`, `CLAUDE.md`, `docs/handoff.md`, `vercel.json`

**Interfaces:**
- Produces: `type ThemeChoice = 'system' | 'light' | 'dark'`; `useTheme(): { choice, resolved: 'light'|'dark', setChoice }` — seçim `localStorage['av.theme']`'da, `<html data-theme>` ayarlanır. `<Led state="ok"|"warn"|"error"|"off" label />`.
- Token'lar (`tokens.css`, `:root[data-theme=light]` / `[data-theme=dark]`): `--bg --panel --sidebar --card --border --ink --muted --btn --btn-ink --accent --led-ok --led-warn --led-err --led-off`. Değerler tuvaldeki "5 · Birleşik yön" ekranından (açık: `#fbfaf7 #f1efe9 #fff #dedad1 #1d1e20 #6b6e73`, LED `#16b35e #f0a01e #e5484d`; koyu: `#121417 #0d0f12 #1b1e22 #2a2e34 #e9ecef #8f98a2`, LED `#3ee08f #ffb02e #ff5c5c`). `--accent` = `--btn`. Yazı tipi IBM Plex Sans, logo IBM Plex Mono.

- [ ] Adım 1: Kök workspace (`apps/*`, `packages/*`), `apps/web` Vite React TS, Tailwind 4 (`@tailwindcss/vite`), Vitest jsdom, oxlint.
- [ ] Adım 2: Test `theme.test.ts`: `system` iken `prefers-color-scheme: dark` → `resolved === 'dark'`; `setChoice('light')` → `document.documentElement.dataset.theme === 'light'` ve `localStorage['av.theme'] === 'light'`; `localStorage` hata fırlatırsa çökmez.
- [ ] Adım 3: Çalıştır, FAIL gör. Adım 4: Uygula. Adım 5: `pnpm --filter web test && pnpm --filter web build && pnpm --filter web lint` → PASS.
- [ ] Adım 6: `CLAUDE.md` (proje, neyi oku, çalışma kuralları — spec §13, §15), `docs/handoff.md`, `vercel.json` (SPA rewrite). Commit `chore: monorepo and web app skeleton with light/dark tokens`.

### Task 2 (Görev 2): Katalog ve çalışma alanı modeli

**Files:** `src/domain/{catalog.ts,workspace.ts}` + testleri

**Interfaces:**
```ts
type Category = 'mixer' | 'stagebox' | 'source' | 'iem' | 'speaker'
interface JackSpec { id: string; label: string; direction: 'in'|'out'; kind: 'analog'|'aes'|'omni'|'dante'|'line'; enabled: boolean }
interface DeviceType { type: string; brand: string; model: string; name: string; category: Category; jacks: JackSpec[]; maxPerWorkspace?: number }
const CATALOG: DeviceType[]          // CL5, Rio3224-D, band-multitrack, pa, sub, sidefill, wedge, iem, tonmeister
function deviceType(type: string): DeviceType
interface Device { id: string; type: string; label: string }      // label: 'IEM 1', 'Rio3224-D 2'
interface Cable { from: string; to: string }                       // 'rio-1:OUT1' → 'iem-1:L'
interface Workspace { id: string; kind: 'project'|'work'; name: string; notes: string; devices: Device[]; cables: Cable[]; createdAt: string; updatedAt: string }
function addDevice(ws: Workspace, type: string): { ok: true; ws: Workspace; device: Device } | { ok: false; error: 'limit' }
function removeDevice(ws: Workspace, deviceId: string): Workspace
function connect(ws: Workspace, from: string, to: string): { ok: true; ws: Workspace } | { ok: false; error: 'used' | 'direction' | 'disabled' | 'unknown' }
function disconnect(ws: Workspace, to: string): Workspace
function cableInto(ws: Workspace, to: string): Cable | undefined
```
Jaklar: CL5 `OMNIIN1-8` in / `OMNIOUT1-8` out, `enabled:false`; Rio3224-D `IN1-32` in, `OUT1-16` out (analog), `OUT17-24` out (aes, `enabled:false`); band `OUT1-26` out (etiketler `channels.json`'daki adlarla; bilinmiyorsa `CH 1`…); pa/sidefill/wedge/sub `IN` in; iem/tonmeister `L`,`R` in. CL5 `maxPerWorkspace: 1`, band `maxPerWorkspace: 1`. Etiket numarası türüne göre artar ("IEM 1", "IEM 2"). Kaynak eklenince ilk stage box varsa `OUT n → <rio>:IN n` (n=1..26) bağlanır; stage box sonra eklenirse ve band boştaysa aynı bağlama yapılır.

- [ ] Adım 1: Testler: `catalog jack ids unique per type`; `CL5 omni jacks disabled`; `second CL5 hits limit`; `labels count up per type`; `adding band auto-wires to first Rio IN1-26`; `adding Rio after band auto-wires`; `connect refuses a used input` (Review 2); `connect refuses out→out` (`direction`); `connect refuses disabled jack`; `removeDevice drops its cables` (Review 1); `disconnect frees input`.
- [ ] Adım 2: FAIL gör. Adım 3: Uygula (saf fonksiyonlar, girdiyi değiştirmez). Adım 4: PASS. Adım 5: Commit `feat(domain): device catalog and workspace cabling model`.

### Task 3 (Görev 3): Kurulum durumu ve dosya biçimi

**Files:** `src/domain/{status.ts,fileFormat.ts}` + testleri (hazır sahneler Mert'in kararıyla çıkarıldı, spec §16)

**Interfaces:**
```ts
type LedState = 'ok' | 'warn' | 'error' | 'off'
interface StatusLine { led: LedState; text: string; deviceId?: string }
function setupStatus(ws: Workspace): { overall: LedState; lines: StatusLine[] }
function exportWorkspace(ws: Workspace): string                       // JSON, spec §8
function importWorkspace(text: string, now: Date, newId?: string): { ok: true; ws: Workspace } | { ok: false; error: string }
function exportFileName(ws: Workspace): string   // '<ad>.audiovibe.json'
const FORMAT = { app: 'audiovibe-workspace', version: 1 }
```
Durum kuralları (yalnızca kablodan bilinenler; spec §16): dinleyici cihaz (hoparlör/IEM) girişi boş → `warn` "<label>: kablo yok"; bütün girişleri bağlı → `ok` "<label> bağlı"; band'in hiçbir çıkışı bağlı değil → `warn` "<label> hiçbir yere bağlı değil"; hiç dinleyici yok → `off` "Dinleme cihazı yok"; ekipman boş → `off` "Ekipman boş". `overall` = en kötü satır (`error`>`warn`>`ok`>`off`). Ses olmadığı için `error` bu planda üretilmez. İçe aktarma: yeni `id`, adın sonuna " (kopya)" yok, `createdAt = now`; `app` farklı → "Bu bir audiovibe dosyası değil."; `version > 1` → "Bu dosya daha yeni bir sürümle kaydedilmiş."; bilinmeyen cihaz türü → "Bilinmeyen cihaz: <type>"; geçersiz JSON → "Dosya okunamadı."; yapı ya da kablo kurala aykırı → "Dosya bozuk."; sınırdan fazla cihaz → "Dosyada sınırdan fazla cihaz var."

- [ ] Adım 1: Testler: boş ekipman `off`; yalnız mikser `off` "Dinleme cihazı yok"; IEM kablosuz `warn`, yarım `warn` ("R kablo yok"), L ve R bağlı `ok`; özel ad kullanılır; band bağlı değil `warn`; round-trip aynı cihaz/ad/kablo, farklı id; `parse rejects garbage` (`'{'`, `'null'`, `'{"app":"x"}'`, CL5 dosyası, yeni sürüm, bilinmeyen cihaz, bozuk kablo, sınır aşımı) hata fırlatmaz (Review 3).
- [ ] Adım 2: FAIL. Adım 3: Uygula. Adım 4: PASS. Adım 5: Commit `feat(domain): setup status and file format`.

### Task 4 (Görev 4): Veri katmanı ve durum

**Files:** `src/data/{repo.ts,sample.ts}`, `src/state/store.ts` + testleri

**Interfaces:**
```ts
interface WorkspaceRepo {
  list(): Promise<Workspace[]>            // updatedAt'e göre yeni → eski
  get(id: string): Promise<Workspace | null>
  save(ws: Workspace): Promise<void>
  remove(id: string): Promise<void>
}
function localRepo(storage?: Storage): WorkspaceRepo & { available: boolean }   // anahtar 'av.workspaces.v1'
// store.ts (Zustand)
interface PanelState {
  workspaces: Workspace[]; storageOk: boolean
  draft: Workspace | null                  // kaydedilmemiş boş sayfa
  load(): Promise<void>
  createProject(name: string): Promise<Workspace>   // boş ekipman
  openBlank(): Workspace                   // draft oluşturur
  saveDraft(name: string): Promise<Workspace>   // kind 'work'
  update(id: string, fn: (ws: Workspace) => Workspace): void   // proje: 800 ms sonra kaydet; draft: yalnızca bellek
  duplicate(id: string): Promise<Workspace>; remove(id: string): Promise<void>
  importFile(text: string): Promise<{ ok: true; ws: Workspace } | { ok: false; error: string }>
}
```
Örnek proje eklenmez (spec §16); ilk sürümün eklediği örnekler `load()` sırasında temizlenir.

- [ ] Adım 1: Testler: `repo survives storage errors` (setItem fırlatan sahte Storage → `available:false`, `list()` boş döner, çökmez) (Review 5); `save then list newest first`; `update autosaves project after 800 ms` (sahte zaman); `draft is not persisted until saveDraft`; `importFile adds a new copy`.
- [ ] Adım 2: FAIL. Adım 3: Uygula. Adım 4: PASS. Adım 5: Commit `feat(data): local workspace repo and panel store`.

### Task 5 (Görev 5): Kabuk, kenar çubuğu, proje sayfası, yeni proje ve ekipman

**Files:** `src/screens/{Shell,Home,ProjectPage,NewProject,EquipmentEditor,Account}.tsx`, `src/ui/{Avatar,UserMenu}.tsx`, `src/state/profile.ts`, `src/ui/{Dialog,Tabs,Input}.tsx`, `src/routes.tsx` + `src/screens/shell.test.tsx`

**Profil (Mert, 8 Aralık 2026: "kullanıcı bağlanacak, sağ üstte Google profil fotoğrafı"; ayrıntılar Claude'un kararı):**
```ts
interface UserProfile { id: string; name: string; email: string | null; avatarUrl: string | null; createdAt: string | null }
type SessionStatus = 'signed-out' | 'preview' | 'signed-in'
function useSession(): { status; profile: UserProfile | null; startPreview(); signOut() }   // Plan 2: Supabase + Google
```
**Değişiklik (Mert, 8 Aralık 2026): misafir kullanıcı yok.** `/login` giriş sayfası; panel rotaları `RequireSession` arkasında. Google düğmesi Plan 2'ye kadar pasif; geçici "Önizlemeyi aç" (sessionStorage `av.preview`) Plan 2'de kalkar. Önizlemede avatar boş insan simgesi, menüde "Önizleme", "Çıkış yap" önizlemeyi bitirir.
- Sağ üstte (içerik alanının üst çubuğunda) yuvarlak avatar: `avatarUrl` varsa fotoğraf, yoksa ad baş harfi. Tıklayınca menü: Profil, Tema (sistem/açık/koyu), Çıkış yap (`connected=false` iken pasif, "Giriş eklenince").
- `/account` Profil sayfası: fotoğraf, ad, e-posta, üyelik tarihi, sayılar (proje, çalışma), tercihler (tema, dil: Türkçe; İngilizce "yakında"), en altta "Hesabı sil" (pasif). `connected=false` iken üstte bilgi kutusu: "Hesap henüz bağlı değil. Google ile giriş eklenince burası dolacak."
- Kenar çubuğunun altındaki "Hesap ve ayarlar" kalkar; hesap sağ üsttedir.

**Interfaces:** Rotalar: `/account` Profil, `/` Home (boş durum: "Bir proje seç ya da yeni proje aç"), `/p/:id` ProjectPage, `/p/:id/equipment` EquipmentEditor, `/new` NewProject (ad + notlar; boş ekipman), `/w/:id` ve `/blank` Workspace (Görev 6).

Ekranlar tuval taslaklarının ("3 · Panel", "1 · Çanta" (artık Ekipman), "5 · Birleşik yön") düzenini izler:
- Kenar çubuğu: logo, tema düğmesi (sistem/açık/koyu döngüsü), "+ Yeni proje", "Boş sayfa aç", **Projeler** (her satırda `setupStatus().overall` LED'i + ad), **Kendi çalışmalarım**, `storageOk=false` ise altta kehribar uyarı "Kayıt yapılamıyor: tarayıcı depolamasına erişilemiyor".
- Proje sayfası: başlık (tıklayınca düzenlenir), "Çalışma alanını aç", Ekipman özeti (tür × sayı) + "Düzenle", Kurulum durumu (LED satırları), Notlar (düzenlenebilir, otomatik kayıt), menü: Kopyala, Dışa aktar (dosya indirir `<ad>.audiovibe.json`), Sil (onay diyaloğu, adını göstererek).
- Ekipman: kategorilere göre katalog (ekle "+", sınırda düğme pasif ve `limitFor` açıklaması: "En fazla 2 mikser", "Bu modelden en fazla 3", "En fazla 5 stage box", "En fazla 15 IEM"), sağda eklenen cihazlar (adı tıklayınca değiştirilir; çıkar ✕, çıkarınca kablolarının da gideceği onaylanır), CL5 dosyası yükleme alanı yer tutucu ("CL5 bağlandığında").

- [ ] Adım 1: Testler (Testing Library, MemoryRouter): `avatar shows initial and menu has disabled sign-out when not connected`; `account page counts projects and works`; `sidebar lists projects and works separately`; `new project starts with empty equipment and opens its page`; `rename project updates sidebar`; `delete asks for confirmation`; `third mixer add button disabled with reason`; `rename device in equipment`; `removing Rio from equipment warns about cables`.
- [ ] Adım 2: FAIL. Adım 3: Uygula. Adım 4: PASS + build + lint. Adım 5: Commit `feat(web): shell, sidebar, project page, new project and bag`.

### Task 6 (Görev 6): Çalışma alanı ve sekmeler

**Files:** `src/screens/workspace/*` + `workspace.test.tsx`

**Interfaces:** `Workspace` ekranı: üstte ad + (proje ise "Kaydedildi" LED'i; boş sayfaysa "Kaydet" düğmesi → ad sorulur → `saveDraft`), sekme şeridi (`devices` sırasıyla, her sekmede kategori LED'i + label; sonda "+ Cihaz"), alt çubukta kaynak oynatıcı yer tutucusu ("Ses, CL5 bağlandığında") ve PHONES/STAGE anahtarı (pasif).
- Sekmede cihaz adına tıklayınca yeniden adlandırılır (`renameDevice`).
- `MixerTab` (Mert, 8 Aralık 2026): `FitFrame` — CL5 tuvali (2546 × 1300) sekmeye sığacak şekilde ölçeklenir, sağ altta tam ekran düğmesi; içi şimdilik yer tutucu, CL5 Plan 3'te bu çerçeveye girer. Eski not: koyu, konsol boyutunda yer tutucu kutu "Yamaha CL5 burada açılacak" + arka panel bölümü: OMNI IN/OUT jakları gri, "Yakında".
- `StageboxTab` (Rio): taslaktaki "2 · Çalışma alanı" gibi: modelin jak ızgarası (3224: IN 1-32, OUT 1-16; 1608: IN 1-16, OUT 1-8) (bağlı olan LED'li, üstünde karşı uç etiketi), jaka tıkla → sağ panelde hedef listesi (dolu girişler soluk, sebebiyle), seçince kablo takılır; bağlı jaka tıklayınca "Kabloyu çıkar". OUT 17-24 gri.
- `SplitterTab`: IN n → A n / B n satırları, aynı tıkla-tak düzeni.
- `SourceTab` (band): 26 çıkış listesi (kanal adı → bağlı olduğu giriş), aynı tıkla-tak düzeni.
- `ListenerTab` (IEM, hoparlör…): girişleri, her girişin kablosu (kaynağı seç / çıkar), durum LED'i, dinle anahtarı (pasif, "Ses bağlandığında").
- `AddDeviceTab`: katalog ızgarası, ekleyince yeni sekmeye geçer.
- Boş sayfadan kaydetmeden ayrılırken (`draft` değişmişse) `useBlocker` ile "Kaydetmeden çıkılsın mı?" diyaloğu.

- [ ] Adım 1: Testler: `tabs follow devices and + Cihaz adds a tab`; `click Rio OUT1 then IEM 1 L creates a cable and IEM LED turns green when L and R connected`; `used input is shown disabled with reason`; `unplug from listener tab`; `leave unsaved work asks` (Review 4); `save blank page moves it to Kendi çalışmalarım`.
- [ ] Adım 2: FAIL. Adım 3: Uygula. Adım 4: PASS + build + lint. Adım 5: Commit `feat(web): workspace with device tabs and cabling`.

### Task 7 (Görev 7): İçe aktarma, uçtan uca tur, yayın

**Files:** `src/screens/ImportButton.tsx`, `apps/web/e2e/panel.mjs`, `docs/handoff.md`

- [ ] Adım 1: Kenar çubuğuna "İçe aktar" (dosya seç) → `importFile`; hata satır içi gösterilir. Test: `import of a foreign file shows the error` (Review 3).
- [ ] Adım 2: `e2e/panel.mjs` (Chromium `/opt/pw-browsers/chromium`, `pnpm --filter web dev` port 5200): yeni proje → ekipmana CL5, Rio3224-D3, band, IEM ekle → çalışma alanı → Rio OUT1/OUT2 → IEM 1 L/R → kenar çubuğu LED'i yeşil → koyu moda geç → sayfa yenile → kablolar ve mod duruyor → dışa aktar → içe aktar → iki proje; konsol hatası yok. Her iki modda ekran görüntüsü (deviceScaleFactor 1) alınıp kontrol edilir. Beklenen: `N pass, 0 FAIL`.
- [ ] Adım 3: `pnpm test && pnpm build && pnpm lint` kökte temiz.
- [ ] Adım 4: `docs/handoff.md` güncel; dal push; Mert için Vercel kurulum tarifi (Root `apps/web`, Vite, build `cd ../.. && pnpm install && pnpm --filter web build`, output `dist`). PR, Mert'in onayıyla `main`'e.
- [ ] Adım 5: Commit `feat(web): import, e2e tour, handoff`.
