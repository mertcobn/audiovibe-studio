# Plan 2: Google girişi ve hesapta kayıt — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Panele Google ile girilsin; projeler ve çalışmalar tarayıcı yerine kullanıcının hesabında (Supabase) saklansın.

**Architecture:** Supabase istemcisi ortam değişkenleri varsa kurulur. Giriş bir `AuthAdapter` arkasında (testler sahte adaptör verir). Girişten sonra o kullanıcıya özel bir mağaza (`createPanelStore` + `supabaseRepo`) açılır. Ortam değişkenleri yoksa (yerel geliştirme, testler) eski önizleme yolu çalışır.

**Tech Stack:** @supabase/supabase-js 2, React 19, Zustand 5, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` (§4.2, §4.3 Profil, §15 Veri ve Adres, §16 misafir yok).

## Global Constraints

- Mert 9 Aralık 2026: "idareten" yalnızca Google girişi; e-posta girişi sonra. Alan adı belli değil: kodda adres yok, yönlendirme `window.location.origin` + ortam değişkeni.
- Ortam değişkenleri: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (eski adı `VITE_SUPABASE_ANON_KEY` da okunur). Gizli anahtar (service role) hiçbir zaman istemciye girmez.
- Misafir yok: Supabase ayarlıysa "Önizlemeyi aç" görünmez.
- Tablo `workspaces`, Row Level Security: kullanıcı yalnızca kendi satırları.
- Panel az konuşur; yeni metinler i18n anahtarıyla.

## Review Focus

1. Ağ hatası: liste/kayıt başarısız olunca panel açılır, kenar çubuğunda kayıt uyarısı çıkar; sonraki kayıt başarılı olursa uyarı kalkar.
2. Giriş açılırken (oturum okunurken) giriş sayfası bir an görünüp kaybolmaz; boş ekran bekler.
3. Önizlemede yapılmış yerel projeler ilk girişte hesaba taşınır, kaybolmaz, iki kere taşınmaz.
4. Kaydedilmemiş taslak varken "Çıkış yap" uyarır (Plan 1 ertelenen M2).
5. Girişten önce açılmak istenen adres girişten sonra açılır (Plan 1 ertelenen M8).

---

### Task 1: Hesapta kayıt (supabaseRepo + SQL)

**Files:** Create `supabase/migrations/0001_workspaces.sql`, `apps/web/src/data/supabaseRepo.ts`, `apps/web/src/data/supabaseRepo.test.ts`, `apps/web/src/data/migrateLocal.ts` (+ test).

**Interfaces:**
- Produces: `supabaseRepo(client: SupabaseLike): LocalRepo` — satır `{ id, kind, name, notes, data: { devices, cables, sources }, format_version: 1, created_at, updated_at }`; `user_id` veritabanında `auth.uid()` varsayılanı. Hata olursa `available=false`, başarıda tekrar `true`. `list()` hata verirse `[]`.
- Produces: `moveLocalToAccount(local: WorkspaceRepo, remote: LocalRepo): Promise<number>` — yerel her kaydı hesaba yazar, başarılı olanı yerelden siler.

- [ ] Testler (sahte istemciyle): list yeni→eski ve normalize eder; save upsert eder; remove siler; hata → available false, sonra başarı → true; taşıma iki kez çağrılınca ikinci kez 0 taşır.
- [ ] Uygula, testler yeşil, commit.

### Task 2: Oturum (AuthAdapter) ve giriş sayfası

**Files:** Create `apps/web/src/state/auth.ts`, `apps/web/src/data/supabase.ts`; Modify `state/session.ts`, `screens/Login.tsx`, `screens/RequireSession.tsx`, `ui/UserMenu.tsx`, `routes.tsx` (hesaba özel mağaza), `i18n/tr.json`.

**Interfaces:**
- Produces: `interface AuthAdapter { current(): Promise<UserProfile | null>; onChange(cb): () => void; signInWithGoogle(next: string): Promise<void>; signOut(): Promise<void> }`, `setAuthAdapter(a: AuthAdapter | null)`.
- `useSession()` → `{ status: 'loading' | 'signed-out' | 'preview' | 'signed-in'; profile; canPreview: boolean; signIn(next?); startPreview(); signOut() }`.
- `RequireSession`: 'loading' → boş; 'signed-out' → `/login?next=<adres>`; 'signed-in' → kullanıcıya özel `PanelProvider` (önce yerel kayıtları taşır).

- [ ] Testler (sahte adaptörle): girişsiz `/p/x` → `/login?next=/p/x`; Google düğmesi adaptörü `next` ile çağırır; adaptör ayarlıyken "Önizlemeyi aç" yok; girişten sonra profil adı ve fotoğrafı menüde; kaydedilmemiş taslakla "Çıkış yap" önce sorar.
- [ ] Uygula; test, build, lint, e2e yeşil; commit.

### Task 3: Kurulum belgesi

**Files:** `docs/supabase-kurulum.md` (Mert için tıklama adımları: Supabase projesi, SQL, Google istemcisi, yönlendirme adresleri, Vercel ortam değişkenleri, alan adı değişince yapılacaklar), `docs/handoff.md`.
