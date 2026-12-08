# SaaS Web Uygulaması — Teknik ve Tasarım Planı

> **Durum:** Taslak v0.1 · **Tarih:** 2026-12-07
> **Not:** Ürünün *ne yaptığı* henüz belirlenmedi. Bu belge her SaaS'ın ihtiyaç duyduğu temeli (mimari, kimlik doğrulama, çok kiracılık, faturalama, tasarım sistemi, altyapı) ayrıntılı olarak tanımlar. Ürüne özel bölümler **`[KARAR GEREKLİ]`** ile işaretlidir ve Bölüm 0'daki sorular yanıtlandıkça doldurulacaktır.

---

## İçindekiler

0. [Açık sorular](#0-açık-sorular)
1. [Ürün vizyonu ve kapsam](#1-ürün-vizyonu-ve-kapsam)
2. [Kullanıcı rolleri ve yetkiler](#2-kullanıcı-rolleri-ve-yetkiler)
3. [Bilgi mimarisi ve sayfa haritası](#3-bilgi-mimarisi-ve-sayfa-haritası)
4. [Tasarım sistemi](#4-tasarım-sistemi)
5. [Teknik mimari ve teknoloji yığını](#5-teknik-mimari-ve-teknoloji-yığını)
6. [Proje klasör yapısı](#6-proje-klasör-yapısı)
7. [Veri modeli](#7-veri-modeli)
8. [Kimlik doğrulama ve güvenlik](#8-kimlik-doğrulama-ve-güvenlik)
9. [Abonelik ve faturalama](#9-abonelik-ve-faturalama)
10. [API tasarımı](#10-api-tasarımı)
11. [Arka plan işleri, e-posta, dosyalar](#11-arka-plan-işleri-e-posta-dosyalar)
12. [Performans, SEO, çoklu dil](#12-performans-seo-çoklu-dil)
13. [Gözlemlenebilirlik](#13-gözlemlenebilirlik)
14. [Test stratejisi](#14-test-stratejisi)
15. [Ortamlar, CI/CD, dağıtım](#15-ortamlar-cicd-dağıtım)
16. [KVKK / GDPR uyumu](#16-kvkk--gdpr-uyumu)
17. [Yol haritası](#17-yol-haritası)
18. [Riskler](#18-riskler)
19. [Mimari karar kayıtları (ADR)](#19-mimari-karar-kayıtları-adr)

---

## 0. Açık sorular

Bunlar yanıtlanmadan Bölüm 1, 3.3 ve 7.3 tamamlanamaz.

| # | Soru | Neyi etkiler |
|---|------|--------------|
| S1 | Ürün hangi problemi çözüyor? Tek cümlelik değer önerisi nedir? | Her şey |
| S2 | Hedef müşteri kim? (bireysel / KOBİ / kurumsal) | Fiyatlandırma, onboarding, SSO ihtiyacı |
| S3 | Müşteri ekip olarak mı kullanacak, tek kişi mi? | Çok kiracılık modeli (organizasyon/workspace) |
| S4 | Pazar: yalnızca Türkiye mi, global mi? | Ödeme sağlayıcısı, dil, vergi, veri yeri |
| S5 | Gelir modeli: aylık abonelik, kullanım bazlı, freemium? | Faturalama tasarımı |
| S6 | Gerçek zamanlı özellik var mı? (canlı işbirliği, bildirim, sohbet) | WebSocket altyapısı |
| S7 | Mobil uygulama planlanıyor mu? | Public API'nin ilk günden gerekip gerekmediği |
| S8 | Yapay zekâ özelliği olacak mı? | LLM entegrasyonu, maliyet, kota |
| S9 | Marka var mı? (isim, logo, renk) | Tasarım sistemi token'ları |
| S10 | Bütçe ve zaman çizelgesi? Ekip kaç kişi? | Yol haritası, yönetilen servis seçimi |

---

## 1. Ürün vizyonu ve kapsam

### 1.1 Değer önerisi `[KARAR GEREKLİ — S1]`

> "**[Hedef kitle]** için **[problem]**'i **[yöntem]** ile çözen, **[alternatif]**'e göre **[fark]** sağlayan bir uygulama."

### 1.2 MVP kapsamı

**Her SaaS'ta olacak çekirdek (bu planla kesinleşmiş):**

- Kayıt / giriş (e-posta + şifre, magic link, Google ile giriş)
- E-posta doğrulama, şifre sıfırlama
- Organizasyon (workspace) oluşturma, ekip üyesi davet etme, rol atama
- Abonelik planları, ödeme, fatura geçmişi, plan yükseltme/düşürme
- Hesap ve organizasyon ayarları
- Uygulama içi bildirim merkezi (temel)
- Pazarlama sitesi: ana sayfa, fiyatlandırma, SSS, yasal sayfalar, blog (opsiyonel)
- Yönetici (süper admin) paneli: kullanıcı/organizasyon listesi, kimliğe bürünme (impersonation), plan müdahalesi

**Ürüne özel çekirdek özellikler:** `[KARAR GEREKLİ — S1]`
- Özellik A …
- Özellik B …

### 1.3 Kapsam dışı (MVP'de yok)

- Native mobil uygulama
- SAML/SCIM kurumsal SSO (Faz 3)
- Public API ve webhook'lar (Faz 3)
- Beyaz etiket (white-label) / özel alan adı

### 1.4 Başarı metrikleri

| Metrik | Tanım | Hedef (ilk 90 gün) |
|--------|-------|-------------------|
| Aktivasyon | Kayıttan sonra 24 saat içinde "aha anı" eylemini yapan kullanıcı oranı | ≥ %40 |
| Deneme → ücretli dönüşüm | 14 günlük denemeden ücretliye geçiş | ≥ %8 |
| Aylık churn | Ay içinde iptal eden ücretli hesap | ≤ %5 |
| Core Web Vitals | LCP / INP / CLS (75. yüzdelik) | < 2.5 sn / < 200 ms / < 0.1 |
| Uptime | Aylık erişilebilirlik | ≥ %99.9 |

---

## 2. Kullanıcı rolleri ve yetkiler

### 2.1 Roller

| Rol | Kapsam | Açıklama |
|-----|--------|----------|
| **Süper Admin** | Platform | Ekibimiz. Tüm organizasyonları görür, kimliğe bürünebilir. Ayrı panelde. |
| **Sahip (Owner)** | Organizasyon | Faturalamayı yönetir, organizasyonu silebilir, sahipliği devredebilir. Her organizasyonda en az 1. |
| **Yönetici (Admin)** | Organizasyon | Üye davet eder/çıkarır, ayarları değiştirir. Faturalamaya erişemez. |
| **Üye (Member)** | Organizasyon | Ürün özelliklerini kullanır. |
| **İzleyici (Viewer)** | Organizasyon | Salt okunur. (Opsiyonel, plana göre) |

### 2.2 Yetki matrisi

| Eylem | Owner | Admin | Member | Viewer |
|-------|:-----:|:-----:|:------:|:------:|
| Ürün verisini görüntüle | ✅ | ✅ | ✅ | ✅ |
| Ürün verisi oluştur/düzenle | ✅ | ✅ | ✅ | ❌ |
| Başkasının verisini sil | ✅ | ✅ | ❌ | ❌ |
| Üye davet et / çıkar | ✅ | ✅ | ❌ | ❌ |
| Rol değiştir | ✅ | ✅ (Owner hariç) | ❌ | ❌ |
| Organizasyon ayarları | ✅ | ✅ | ❌ | ❌ |
| Faturalama | ✅ | ❌ | ❌ | ❌ |
| Organizasyonu sil | ✅ | ❌ | ❌ | ❌ |

### 2.3 Uygulama yaklaşımı

- Yetkiler **koda gömülü sabit bir izin listesi** olarak tanımlanır (`permissions.ts`), roller bu izinlerin kümesidir. MVP'de özel rol oluşturma yok.
- Her sunucu eylemi ve API uç noktası `requirePermission(ctx, "member:invite")` ile başlar. **Arayüzde düğmeyi gizlemek yalnızca kullanım kolaylığıdır, güvenlik değil.**
- Plan bazlı kısıtlar (ör. "Free planda en fazla 3 üye") yetkilerden ayrı bir katmandır: `requireEntitlement(org, "seats", n)`.

---

## 3. Bilgi mimarisi ve sayfa haritası

### 3.1 Alan adı yapısı

| Adres | İçerik | Render |
|-------|--------|--------|
| `example.com` | Pazarlama sitesi | Statik (SSG) + ISR |
| `example.com/blog` | Blog (MDX) | SSG |
| `app.example.com` | Uygulama | Dinamik (SSR + istemci) |
| `docs.example.com` | Yardım merkezi (Faz 2) | SSG |
| `status.example.com` | Durum sayfası | Harici servis |

> Tek Next.js projesi içinde route grupları ile ayrılır; `app.` alt alan adı middleware ile `/(app)` grubuna yönlendirilir. Ayrı deploy gerekmez.

### 3.2 Sayfa haritası

```
PAZARLAMA (public)
├── /                         Ana sayfa
├── /pricing                  Fiyatlandırma
├── /features                 Özellikler (ürüne göre alt sayfalar)
├── /about                    Hakkımızda
├── /contact                  İletişim formu
├── /blog, /blog/[slug]       Blog
├── /changelog                Sürüm notları
└── /legal/{terms,privacy,kvkk,cookies,dpa}

KİMLİK (public, oturum açıksa /dashboard'a yönlenir)
├── /login
├── /signup
├── /verify-email
├── /forgot-password, /reset-password
└── /invite/[token]           Davet kabul

ONBOARDING (oturum açık, organizasyonu yok)
└── /onboarding               3 adım: profil → organizasyon → ilk eylem

UYGULAMA (oturum açık) — app.example.com
├── /[orgSlug]                         Dashboard
├── /[orgSlug]/<ürün modülleri>        [KARAR GEREKLİ]
├── /[orgSlug]/settings
│   ├── /general                       Ad, slug, logo
│   ├── /members                       Üyeler + davetler
│   ├── /billing                       Plan, ödeme yöntemi, faturalar
│   └── /danger                        Organizasyonu sil / devret
├── /account
│   ├── /profile                       Ad, avatar, dil, saat dilimi
│   ├── /security                      Şifre, 2FA, aktif oturumlar
│   └── /notifications                 E-posta tercihleri
└── /notifications                     Bildirim merkezi

SÜPER ADMIN — app.example.com/admin (ayrı yetki kontrolü)
├── /admin/users
├── /admin/organizations
├── /admin/subscriptions
└── /admin/audit-log
```

### 3.3 Uygulama düzeni (layout)

```
┌───────────────────────────────────────────────────────────────┐
│ [Org değiştirici ▾]   ⌘K Ara...                  🔔  [Avatar ▾] │  ← Üst çubuk (56px)
├──────────────┬────────────────────────────────────────────────┤
│ ▣ Dashboard  │  Sayfa başlığı                    [Birincil eylem] │
│ ▣ Modül A    │  Açıklama satırı                                │
│ ▣ Modül B    │ ─────────────────────────────────────────────── │
│              │                                                 │
│              │  İçerik alanı (max-width: 1280px, ortalı)       │
│              │                                                 │
│ ──────────── │                                                 │
│ ⚙ Ayarlar    │                                                 │
│ ? Yardım     │                                                 │
│ [Plan: Pro]  │                                                 │
└──────────────┴────────────────────────────────────────────────┘
  Kenar çubuğu 240px, daraltılınca 64px; < 768px'de çekmece (drawer)
```

- **Komut paleti (⌘K / Ctrl+K):** sayfalara gitme, arama, hızlı eylemler. Güçlü kullanıcılar için ilk günden.
- **Boş durumlar:** her liste sayfasında illüstrasyon + açıklama + birincil eylem düğmesi.
- **Breadcrumb** yalnızca 3+ seviye derinlikte.

---

## 4. Tasarım sistemi

### 4.1 İlkeler

1. **Netlik süsten önce gelir.** Her ekranın tek bir birincil eylemi vardır.
2. **Yoğunluk ayarlanabilir.** Tablolar "rahat/sıkı" modunu destekler.
3. **Hız hissi.** İyimser güncellemeler (optimistic UI), iskelet yükleyiciler, 100 ms altı geri bildirim.
4. **Erişilebilir varsayılan.** WCAG 2.2 AA zorunlu; klavyeyle her şey yapılabilir.
5. **Tutarlılık.** Tek bileşen kütüphanesi; sayfaya özel stil yazılmaz, token kullanılır.

### 4.2 Renk token'ları

Marka rengi belirlenene kadar nötr bir **indigo** birincil renk kullanılır `[KARAR GEREKLİ — S9]`. Renkler OKLCH ile tanımlanır (algısal olarak tutarlı açıklık), Tailwind v4 `@theme` ile CSS değişkenine dönüşür.

**Anlamsal token'lar** (bileşenler yalnızca bunları kullanır, ham renk değil):

| Token | Açık tema | Koyu tema | Kullanım |
|-------|-----------|-----------|----------|
| `--background` | `oklch(1 0 0)` | `oklch(0.145 0 0)` | Sayfa zemini |
| `--foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` | Ana metin |
| `--muted` | `oklch(0.97 0 0)` | `oklch(0.205 0 0)` | İkincil zemin |
| `--muted-foreground` | `oklch(0.50 0 0)` | `oklch(0.70 0 0)` | İkincil metin |
| `--card` | `oklch(1 0 0)` | `oklch(0.18 0 0)` | Kart zemini |
| `--border` | `oklch(0.92 0 0)` | `oklch(1 0 0 / 10%)` | Kenarlıklar |
| `--primary` | `oklch(0.51 0.23 277)` | `oklch(0.62 0.20 277)` | Birincil eylem |
| `--primary-foreground` | `oklch(0.98 0 0)` | `oklch(0.98 0 0)` | Birincil üstü metin |
| `--ring` | `--primary` %50 | `--primary` %50 | Odak halkası |
| `--success` | `oklch(0.60 0.15 150)` | `oklch(0.70 0.15 150)` | Başarı |
| `--warning` | `oklch(0.75 0.15 75)` | `oklch(0.80 0.14 75)` | Uyarı |
| `--destructive` | `oklch(0.58 0.22 27)` | `oklch(0.65 0.20 25)` | Silme, hata |

- Tüm metin/zemin çiftleri **≥ 4.5:1** kontrast; büyük metin ve ikonlar **≥ 3:1**. CI'da otomatik kontrol (bkz. 14).
- Koyu tema ilk günden: `class="dark"` + `prefers-color-scheme` varsayılanı, kullanıcı tercihi kaydedilir.
- Renk asla tek bilgi taşıyıcısı değildir (durum rozetlerinde ikon + metin de olur).

### 4.3 Tipografi

| Öğe | Değer |
|-----|-------|
| Yazı tipi (UI) | **Inter** (değişken font, `next/font` ile self-host, Türkçe karakter desteği tam) |
| Yazı tipi (kod/sayı) | **JetBrains Mono** — tablolarda `font-variant-numeric: tabular-nums` |
| Taban boyut | 14px (uygulama), 16px (pazarlama sitesi) |
| Ölçek | 12 · 13 · 14 · 16 · 18 · 20 · 24 · 30 · 36 · 48 · 60 |
| Satır yüksekliği | Gövde 1.5, başlıklar 1.2 |
| Ağırlıklar | 400 gövde, 500 etiket/düğme, 600 başlık |

| Rol | Boyut / ağırlık / satır |
|-----|------------------------|
| `display` (pazarlama hero) | 48–60 / 600 / 1.1, `letter-spacing: -0.02em` |
| `h1` sayfa başlığı | 24 / 600 / 1.25 |
| `h2` bölüm | 18 / 600 / 1.3 |
| `h3` kart başlığı | 16 / 600 / 1.4 |
| `body` | 14 / 400 / 1.5 |
| `small` / yardımcı | 13 / 400 / 1.45 |
| `caption` | 12 / 500 / 1.4 |

> Türkçe için `text-transform: uppercase` kullanılırken `lang="tr"` mutlaka set edilmeli (i → İ dönüşümü).

### 4.4 Boşluk, ızgara, köşe, gölge

- **Boşluk ölçeği (4px taban):** 0 · 1 · 2 · 4 · 6 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 80 · 96
- **Izgara:** 12 kolon, kolon arası 24px (masaüstü) / 16px (mobil)
- **Kırılma noktaları:** `sm 640` · `md 768` · `lg 1024` · `xl 1280` · `2xl 1536`
- **Köşe yarıçapı:** `--radius: 0.5rem` (8px); `sm` 4px, `md` 6px, `lg` 8px, `xl` 12px, `full` (avatar/rozet)
- **Gölgeler:** yalnızca 3 seviye — `sm` (kartlar, hover), `md` (açılır menüler), `lg` (modallar). Koyu temada gölge yerine kenarlık + hafif açık zemin.
- **Z-index katmanları:** `dropdown 50` · `sticky 100` · `overlay 200` · `modal 300` · `toast 400` · `tooltip 500`

### 4.5 Hareket (motion)

| Token | Süre | Eğri | Kullanım |
|-------|------|------|----------|
| `fast` | 120ms | `ease-out` | Hover, odak |
| `base` | 200ms | `cubic-bezier(0.2, 0, 0, 1)` | Açılır menü, sekme |
| `slow` | 300ms | `cubic-bezier(0.2, 0, 0, 1)` | Modal, çekmece |

- `prefers-reduced-motion: reduce` → tüm geçişler 0ms veya yalnızca opaklık.
- Sayfa geçişlerinde animasyon yok (hız hissi öncelikli).

### 4.6 Bileşen envanteri

Temel: **shadcn/ui** (Radix UI ilkelleri üzerine, kod projeye kopyalanır, tam kontrol bizde).

| Kategori | Bileşenler |
|----------|-----------|
| Eylem | Button (primary, secondary, outline, ghost, destructive, link; sm/md/lg; loading durumu), IconButton, DropdownMenu, CommandPalette |
| Form | Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, DatePicker, FileUpload (sürükle-bırak), Form (react-hook-form + zod entegrasyonu, alan altı hata mesajı) |
| Geri bildirim | Toast (sonner), Alert, Banner (plan limiti, deneme süresi), Progress, Skeleton, Spinner |
| Kaplama | Dialog, AlertDialog (yıkıcı eylem onayı — kaynak adını yazdırarak), Sheet/Drawer, Popover, Tooltip |
| Veri | DataTable (TanStack Table: sıralama, filtre, sayfalama, satır seçimi, kolon gizleme, sanal kaydırma), Card, Stat, Badge, Avatar/AvatarGroup, EmptyState, Chart (Recharts) |
| Gezinme | Sidebar, Tabs, Breadcrumb, Pagination, OrgSwitcher |

**Her bileşen için tanım kriteri:** tüm durumlar (default, hover, focus-visible, active, disabled, loading, error), açık/koyu tema, klavye etkileşimi, ARIA, Storybook hikâyesi (Faz 2).

### 4.7 Erişilebilirlik kontrol listesi

- [ ] Her etkileşimli öğe klavyeyle erişilebilir, görünür odak halkası (2px `--ring`, 2px ofset)
- [ ] "İçeriğe atla" bağlantısı
- [ ] Form alanlarında `<label>`, hatalar `aria-describedby` ile bağlı
- [ ] Modallarda odak tuzağı ve Esc ile kapanma (Radix sağlıyor)
- [ ] Dinamik içerikte `aria-live` (toast'lar)
- [ ] Minimum dokunma hedefi 24×24 px (WCAG 2.2), mobilde 44×44 hedeflenir
- [ ] Görsellerde `alt`, dekoratif olanlarda `alt=""`
- [ ] Ekran okuyucu ile test (NVDA + VoiceOver) her büyük sürümde

### 4.8 Ses tonu ve mikro metinler

- Sen dili, samimi ama profesyonel ("Projen oluşturuldu" — "Projeniz başarıyla oluşturulmuştur" değil).
- Düğmeler fiil: "Kaydet", "Üye davet et" — "Tamam", "Gönder" değil.
- Hata mesajı = ne oldu + ne yapmalı: "Bu e-posta zaten kayıtlı. Giriş yapmayı dene."

---

## 5. Teknik mimari ve teknoloji yığını

### 5.1 Mimari genel bakış

Başlangıç için **modüler monolit**: tek Next.js uygulaması, tek PostgreSQL veritabanı, ayrı bir arka plan iş işleyici. Mikroservis yok — ekip ve trafik bunu gerektirene kadar karmaşıklığa değmez.

```
                         ┌──────────────────────┐
     Tarayıcı ──HTTPS──► │  CDN / Edge (Vercel)  │ ── statik varlıklar, ISR önbelleği
                         └──────────┬───────────┘
                                    │
                         ┌──────────▼───────────┐
                         │   Next.js Uygulaması  │
                         │  ┌─────────────────┐  │
                         │  │ Middleware       │  │ ← oturum, alan adı yönlendirme, rate limit
                         │  ├─────────────────┤  │
                         │  │ RSC + Server     │  │ ← sayfalar, form eylemleri
                         │  │ Actions          │  │
                         │  ├─────────────────┤  │
                         │  │ Route Handlers   │  │ ← webhook'lar, public API
                         │  ├─────────────────┤  │
                         │  │ Domain katmanı   │  │ ← iş mantığı (framework'ten bağımsız)
                         │  └────────┬────────┘  │
                         └───────────┼───────────┘
            ┌──────────────┬─────────┼──────────┬──────────────┐
            ▼              ▼         ▼          ▼              ▼
     ┌────────────┐ ┌──────────┐ ┌────────┐ ┌──────────┐ ┌──────────┐
     │ PostgreSQL │ │  Redis   │ │ Nesne  │ │ İş kuyr. │ │ Harici   │
     │  (Neon)    │ │(Upstash) │ │depolama│ │(Trigger. │ │ servisler│
     │            │ │ cache,   │ │  (R2)  │ │ dev /    │ │ ödeme,   │
     │            │ │ ratelimit│ │        │ │ Inngest) │ │ e-posta  │
     └────────────┘ └──────────┘ └────────┘ └──────────┘ └──────────┘
```

### 5.2 Teknoloji seçimleri ve gerekçeleri

| Katman | Seçim | Gerekçe | Alternatif |
|--------|-------|---------|-----------|
| Dil | **TypeScript** (strict) | Uçtan uca tip güvenliği, tek dil | — |
| Framework | **Next.js (App Router)** | SSR/SSG/ISR tek yerde, Server Actions, en büyük ekosistem, pazarlama sitesi + uygulama tek projede | Remix/React Router v7, SvelteKit |
| Stil | **Tailwind CSS v4** | Token tabanlı, hızlı, shadcn ile uyumlu | CSS Modules |
| UI kütüphanesi | **shadcn/ui + Radix** | Erişilebilir ilkeller, kod bizde, kilitlenme yok | Mantine, Chakra |
| Form | **react-hook-form + zod** | Aynı zod şeması istemci ve sunucuda doğrulama | Conform |
| Sunucu durumu | **TanStack Query** (yalnızca istemci tarafı yoğun ekranlarda) | Önbellek, iyimser güncelleme; RSC çoğu durumu karşılar | SWR |
| İstemci durumu | **Zustand** (gerekirse) + URL durumu (**nuqs**) | Filtreler/sayfalama URL'de → paylaşılabilir linkler | Jotai |
| Veritabanı | **PostgreSQL 17** | İlişkisel, JSONB, tam metin arama, RLS, olgun | MySQL |
| DB barındırma | **Neon** | Serverless, dal (branch) başına veritabanı → her PR'a ayrı DB | Supabase, AWS RDS |
| ORM | **Drizzle ORM** | SQL'e yakın, hafif, serverless uyumlu, tip güvenli migration | Prisma |
| Kimlik doğrulama | **Better Auth** | Kendi DB'mizde, organizasyon/2FA/passkey eklentileri hazır, vendor lock-in yok | Auth.js, Clerk (ücretli, hızlı) |
| Ödeme | **Bölüm 9'a bakın** (pazara bağlı) | — | — |
| E-posta | **Resend + React Email** | Şablonlar React bileşeni, iyi teslim oranı | Postmark, AWS SES |
| Dosya depolama | **Cloudflare R2** | S3 uyumlu, çıkış (egress) ücreti yok | AWS S3 |
| Önbellek / rate limit | **Upstash Redis** | Serverless, HTTP tabanlı | — |
| Arka plan işleri | **Trigger.dev** veya **Inngest** | Serverless ortamda uzun işler, yeniden deneme, zamanlama | BullMQ + ayrı worker |
| Gerçek zamanlı (gerekirse) | **Pusher / Ably** veya **PartyKit** | Yönetilen WebSocket `[KARAR GEREKLİ — S6]` | Socket.io (self-host) |
| Barındırma | **Vercel** | Next.js için sıfır yapılandırma, önizleme ortamları | Coolify/Docker + Hetzner (maliyet), AWS |
| Hata izleme | **Sentry** | Kaynak haritaları, performans izleme | — |
| Ürün analitiği | **PostHog** | Olay analitiği, feature flag, oturum kaydı, A/B test — tek araç; AB'de barındırma seçeneği | Mixpanel |
| Log | **Axiom** veya Better Stack | Vercel entegrasyonu | Datadog |
| Paket yöneticisi | **pnpm** | Hızlı, disk dostu | — |
| Lint / format | **Biome** | ESLint + Prettier'ın yerine tek, hızlı araç | ESLint + Prettier |

> **Not:** Hepsi yönetilen servis → küçük ekip altyapıyla değil ürünle uğraşır. Aylık maliyet ilk aşamada ~0–100 USD aralığında (ücretsiz katmanlar). Trafik büyüyünce self-host'a geçiş yolu açık (hepsi açık standart: Postgres, S3, Redis).

### 5.3 Katmanlı kod mimarisi

```
UI (React bileşenleri)
   │  yalnızca çağırır
   ▼
Giriş noktaları (Server Actions, Route Handlers)
   │  doğrulama (zod) + kimlik + yetki kontrolü
   ▼
Servisler / Use-case'ler  (src/server/services)
   │  iş kuralları, transaction sınırları, olay yayınlama
   ▼
Veri erişimi (src/server/db/queries)
   │  Drizzle sorguları — HER sorgu organizationId ile kapsamlanır
   ▼
PostgreSQL
```

Kurallar:
- UI asla doğrudan DB'ye dokunmaz.
- Servisler Next.js'e bağımlı değildir (`headers()`, `cookies()` yok) → test edilebilir, ileride API/worker'dan da çağrılabilir.
- Her giriş noktası tek bir kalıpla yazılır:

```ts
// Örnek: güvenli eylem sarmalayıcı (next-safe-action benzeri)
export const inviteMember = orgAction
  .schema(z.object({ email: z.string().email(), role: z.enum(["admin", "member"]) }))
  .permission("member:invite")
  .action(async ({ input, ctx }) => {
    await requireEntitlement(ctx.org, "seats", ctx.org.memberCount + 1);
    return memberService.invite(ctx, input);
  });
```

---

## 6. Proje klasör yapısı

```
.
├── src/
│   ├── app/
│   │   ├── (marketing)/              # Pazarlama sitesi — layout: header + footer
│   │   │   ├── page.tsx
│   │   │   ├── pricing/
│   │   │   ├── blog/
│   │   │   └── legal/
│   │   ├── (auth)/                   # Giriş, kayıt — layout: ortalanmış kart
│   │   ├── (app)/                    # Uygulama — layout: sidebar + topbar
│   │   │   ├── onboarding/
│   │   │   ├── [orgSlug]/
│   │   │   │   ├── layout.tsx        # Org yükleme + üyelik kontrolü
│   │   │   │   ├── page.tsx
│   │   │   │   └── settings/
│   │   │   └── account/
│   │   ├── admin/                    # Süper admin
│   │   ├── api/
│   │   │   ├── auth/[...all]/        # Better Auth
│   │   │   ├── webhooks/{payments,email}/
│   │   │   └── v1/                   # Public API (Faz 3)
│   │   ├── layout.tsx                # Kök: fontlar, tema, sağlayıcılar
│   │   ├── not-found.tsx
│   │   └── global-error.tsx
│   ├── components/
│   │   ├── ui/                       # shadcn bileşenleri (temel)
│   │   ├── layout/                   # Sidebar, Topbar, OrgSwitcher
│   │   ├── marketing/                # Hero, PricingTable, FAQ
│   │   └── shared/                   # EmptyState, DataTable, ConfirmDialog
│   ├── features/                     # Özellik bazlı modüller (UI + action + şema)
│   │   ├── members/
│   │   │   ├── components/
│   │   │   ├── actions.ts
│   │   │   └── schemas.ts
│   │   ├── billing/
│   │   └── <ürün-modülü>/
│   ├── server/
│   │   ├── auth.ts                   # Better Auth yapılandırması
│   │   ├── db/
│   │   │   ├── schema/               # Drizzle tabloları (dosya başına alan)
│   │   │   ├── queries/
│   │   │   ├── migrations/
│   │   │   └── index.ts
│   │   ├── services/
│   │   ├── permissions.ts
│   │   ├── entitlements.ts
│   │   ├── payments/                 # Ödeme sağlayıcı adaptörü (arayüz + impl.)
│   │   ├── email/
│   │   ├── storage.ts
│   │   └── jobs/
│   ├── lib/                          # Saf yardımcılar (tarih, para, slug)
│   ├── hooks/
│   ├── i18n/
│   │   └── messages/{tr,en}.json
│   ├── emails/                       # React Email şablonları
│   ├── config/                       # Planlar, site meta, gezinme
│   ├── env.ts                        # Ortam değişkenleri — zod ile doğrulanır
│   └── middleware.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/                          # Playwright
├── public/
├── .github/workflows/
├── drizzle.config.ts
├── biome.json
├── next.config.ts
└── package.json
```

**Adlandırma:** dosyalar `kebab-case.tsx`, bileşenler `PascalCase`, DB tabloları `snake_case` çoğul, kolonlar `snake_case`.

---

## 7. Veri modeli

### 7.1 Çok kiracılık stratejisi

**Seçim: Paylaşımlı veritabanı, paylaşımlı şema, `organization_id` kolonu.**

| Seçenek | Artı | Eksi | Karar |
|---------|------|------|-------|
| Kiracı başına veritabanı | Tam izolasyon | Migration ve maliyet kabusu | ❌ |
| Kiracı başına şema | İyi izolasyon | Postgres'te binlerce şema yönetimi zor | ❌ |
| **Ortak tablo + `organization_id`** | Basit, ucuz, ölçeklenir | Sızıntı riski → **disiplin + RLS** ile kapatılır | ✅ |

Sızıntıya karşı iki kat savunma:
1. **Uygulama katmanı:** tüm sorgular `scopedDb(orgId)` yardımcısından geçer; doğrudan `db.select()` kodda lint kuralıyla yasaklanır.
2. **Veritabanı katmanı (Faz 2):** PostgreSQL Row Level Security — her transaction başında `SET LOCAL app.current_org = '...'`.

### 7.2 Çekirdek şema

```
users                         organizations                 members
─────────────────             ─────────────────             ─────────────────
id            uuid PK         id           uuid PK          id              uuid PK
email         citext UQ       name         text             organization_id FK → organizations
email_verified bool           slug         text UQ          user_id         FK → users
name          text            logo_url     text             role            enum(owner,admin,member,viewer)
image         text            created_at   timestamptz      created_at      timestamptz
locale        text ('tr')     deleted_at   timestamptz      UQ(organization_id, user_id)
timezone      text
is_super_admin bool
created_at    timestamptz

sessions                      accounts (OAuth/şifre)        verifications
─────────────────             ─────────────────             ─────────────────
id, user_id FK                id, user_id FK                id, identifier
token (hash) UQ               provider_id, account_id       value (hash)
active_organization_id        password_hash (argon2id)      expires_at
expires_at, ip, user_agent    access/refresh tokens

invitations                   subscriptions                 invoices
─────────────────             ─────────────────             ─────────────────
id, organization_id FK        id, organization_id FK UQ     id, organization_id FK
email, role                   provider (enum)               provider_invoice_id UQ
token_hash UQ                 provider_customer_id          amount_cents bigint
invited_by FK → users         provider_subscription_id UQ   currency char(3)
expires_at (7 gün)            plan_id text                  status
accepted_at                   status enum(trialing,active,  pdf_url
                                past_due,canceled,paused)   issued_at
                              seats int
                              current_period_end
                              cancel_at_period_end bool
                              trial_ends_at

audit_logs                    notifications                 api_keys (Faz 3)
─────────────────             ─────────────────             ─────────────────
id bigserial                  id, user_id FK                id, organization_id FK
organization_id FK            organization_id FK            name, prefix (ilk 8 kar.)
actor_user_id FK              type, data jsonb              key_hash UQ
action text ('member.invite') read_at                       scopes text[]
target_type, target_id        created_at                    last_used_at, expires_at
metadata jsonb
ip, user_agent
created_at  (index: org_id, created_at DESC)

webhook_events (gelen — idempotency)
─────────────────
id (sağlayıcının olay id'si) PK
provider, type, payload jsonb, processed_at
```

### 7.3 Ürüne özel tablolar `[KARAR GEREKLİ — S1]`

Kurallar (her yeni tablo için):
- `id uuid` (UUIDv7 — zaman sıralı, index dostu)
- `organization_id uuid NOT NULL` + index (veya bileşik index'in ilk kolonu)
- `created_at`, `updated_at` (`timestamptz`, varsayılan `now()`)
- Kullanıcıya görünen kaynaklarda `created_by`
- Silinebilir kaynaklarda soft delete: `deleted_at` (30 gün sonra kalıcı silme işi)
- Para her zaman `bigint` kuruş + `currency char(3)`; **asla float değil**

### 7.4 Migration politikası

- Drizzle Kit ile üretilen SQL migration'lar repoda; elle gözden geçirilir.
- **Geriye uyumlu değişiklik** (expand → migrate → contract): kolon silme/yeniden adlandırma iki deploy'a bölünür.
- Production migration'ı CI'da deploy'dan önce çalışır; her PR'ın Neon dalında önceden test edilir.
- Büyük tablolarda `CREATE INDEX CONCURRENTLY`.

---

## 8. Kimlik doğrulama ve güvenlik

### 8.1 Kimlik doğrulama akışları

| Yöntem | MVP | Ayrıntı |
|--------|:---:|---------|
| E-posta + şifre | ✅ | Argon2id; min. 10 karakter; HaveIBeenPwned k-anonimlik kontrolü |
| Magic link | ✅ | 15 dk geçerli, tek kullanımlık |
| Google OAuth | ✅ | |
| GitHub / Microsoft OAuth | Faz 2 | Hedef kitleye göre |
| 2FA (TOTP) + yedek kodlar | ✅ | Organizasyon sahibi tüm üyeler için zorunlu kılabilir (Faz 2) |
| Passkey (WebAuthn) | Faz 2 | |
| SAML SSO | Faz 3 | Kurumsal plan |

**Oturum:** Veritabanı tabanlı oturum (JWT değil → anında iptal edilebilir). Çerez: `HttpOnly; Secure; SameSite=Lax`, 30 gün kayan süre. "Tüm oturumları kapat" özelliği.

**Kayıt akışı:**
```
/signup → e-posta + şifre (veya Google)
   → doğrulama e-postası (Google'da atlanır)
   → /onboarding: ad → organizasyon adı (slug otomatik) → ürün içi ilk adım
   → /[orgSlug] dashboard  (14 gün deneme başlar, kart istenmez)
```

### 8.2 Güvenlik kontrol listesi

**Uygulama:**
- [ ] Tüm girdiler zod ile sunucuda doğrulanır (istemci doğrulaması yalnızca UX)
- [ ] Her eylemde kimlik + yetki + kiracı kontrolü (IDOR'a karşı: kaynağı `id` **ve** `organization_id` ile sorgula)
- [ ] CSRF: Server Actions Origin kontrolü yapıyor; Route Handler'larda `SameSite` + Origin kontrolü
- [ ] XSS: React varsayılan kaçışı; `dangerouslySetInnerHTML` yasak (lint), kullanıcı markdown'ı DOMPurify ile
- [ ] SQL enjeksiyonu: yalnızca parametreli sorgu (Drizzle); ham SQL yalnızca `sql` şablon etiketiyle
- [ ] Dosya yükleme: imzalı URL ile doğrudan R2'ye, MIME + boyut sunucuda doğrulanır, ayrı alan adından sunulur
- [ ] Rate limit (Upstash): giriş 5/dk/IP+e-posta, kayıt 3/saat/IP, şifre sıfırlama 3/saat, genel API 100/dk/kullanıcı
- [ ] Hesap numaralandırmaya karşı: "şifremi unuttum" her zaman aynı yanıt
- [ ] Gizli anahtarlar yalnızca ortam değişkeninde; `env.ts` ile başlangıçta doğrulanır; istemciye yalnızca `NEXT_PUBLIC_` önekli olanlar

**HTTP başlıkları:**
```
Content-Security-Policy: nonce tabanlı, default-src 'self'
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
X-Frame-Options: DENY
```

**Süreç:**
- [ ] Dependabot / Renovate + `pnpm audit` CI'da
- [ ] Hassas eylemler (`member.remove`, `billing.change`, `org.delete`, impersonation) audit log'a
- [ ] Süper admin kimliğe bürünme: banner gösterilir, audit log'a yazılır, 1 saat sınır
- [ ] Yayına çıkmadan önce OWASP ASVS Seviye 1 öz değerlendirme; ilk büyük müşteriden önce harici sızma testi

---

## 9. Abonelik ve faturalama

### 9.1 Ödeme sağlayıcı seçimi `[KARAR GEREKLİ — S4]`

> ⚠️ **Önemli:** Stripe, Türkiye'de kurulu şirketlere doğrudan hizmet vermiyor. Seçim şirketin nerede kurulu olduğuna ve hedef pazara bağlı.

| Senaryo | Öneri | Not |
|---------|-------|-----|
| TR şirketi, TR müşterileri | **iyzico** (abonelik API'si) veya PayTR | TL tahsilat, taksit; e-Fatura/e-Arşiv entegrasyonu ayrıca gerekir (Paraşüt, Logo vb.) |
| TR şirketi, global müşteriler | **Paddle** veya **Lemon Squeezy** (Merchant of Record) | Global KDV/VAT'ı onlar üstlenir, fatura onların adına; komisyon ~%5 + sabit ücret |
| Yurt dışı şirket (ABD/AB/UK) | **Stripe Billing** | En esnek, en iyi geliştirici deneyimi |

**Mimari önlem:** Ödeme sağlayıcı bir arayüz arkasında soyutlanır; sağlayıcı değişirse yalnızca adaptör değişir.

```ts
interface PaymentProvider {
  createCheckout(org: Org, planId: string, seats: number): Promise<{ url: string }>;
  createPortalSession(org: Org): Promise<{ url: string }>;
  changePlan(sub: Subscription, planId: string): Promise<void>;
  cancel(sub: Subscription, atPeriodEnd: boolean): Promise<void>;
  parseWebhook(req: Request): Promise<NormalizedEvent>; // imza doğrulaması dahil
}
```

### 9.2 Plan yapısı (taslak)

Planlar kodda tek bir yapılandırma dosyasında (`config/plans.ts`) — fiyatlandırma sayfası, yetki kontrolü ve checkout aynı kaynaktan okur.

| | Free | Pro | Business | Enterprise |
|---|---|---|---|---|
| Fiyat | 0 | `[?]` / kullanıcı / ay | `[?]` / kullanıcı / ay | Teklif |
| Yıllık indirim | — | %20 (2 ay bedava) | %20 | Özel |
| Üye sayısı | 1–3 | 10'a kadar | Sınırsız | Sınırsız |
| `<ürün limiti A>` | düşük | orta | yüksek | özel |
| Destek | Topluluk | E-posta | Öncelikli | Atanmış yönetici, SLA |
| SSO / audit log dışa aktarma | — | — | ✅ | ✅ |

### 9.3 Abonelik yaşam döngüsü

```
          kayıt
            │
            ▼
      ┌──────────┐  14 gün dolar, kart yok   ┌──────┐
      │ trialing │ ────────────────────────► │ free │ (veya kısıtlı mod)
      └────┬─────┘                           └──────┘
           │ ödeme eklendi
           ▼
      ┌──────────┐  ödeme başarısız  ┌──────────┐  7 gün + 3 deneme  ┌──────────┐
      │  active  │ ────────────────► │ past_due │ ─────────────────► │ canceled │
      └────┬─────┘ ◄──────────────── └──────────┘                    └──────────┘
           │        ödeme başarılı                                         ▲
           │ iptal (dönem sonunda)                                         │
           └───────────────────────────────────────────────────────────────┘
```

- **Gerçeğin kaynağı ödeme sağlayıcısıdır.** Yerel `subscriptions` tablosu yalnızca webhook'larla güncellenir.
- Webhook'lar: imza doğrulanır → `webhook_events` tablosuna olay id'si ile yazılır (tekrar gelirse atlanır — idempotency) → kuyruğa alınıp işlenir → 200 hemen döner.
- `past_due` durumunda uygulama içinde kalıcı banner + e-posta dizisi (dunning).
- Plan düşürmede limit aşılıyorsa (ör. 12 üye, yeni plan 10) → düşürme engellenir ve kullanıcıya ne yapması gerektiği söylenir.

---

## 10. API tasarımı

### 10.1 İç API (uygulamanın kendi kullanımı)

- **Okuma:** React Server Components doğrudan servis katmanını çağırır (ağ isteği yok).
- **Yazma:** Server Actions (`next-safe-action`) — tip güvenli, form ile progressive enhancement.
- **İstemci tarafı yoğun ekranlar** (sonsuz kaydırma, canlı filtre): Route Handler + TanStack Query.

Tutarlı eylem sonucu:
```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND"
                               | "VALIDATION" | "PLAN_LIMIT" | "RATE_LIMITED"
                               | "CONFLICT" | "INTERNAL";
                         message: string; fields?: Record<string, string> } };
```

### 10.2 Public REST API (Faz 3)

- `https://api.example.com/v1/...` (veya `app.example.com/api/v1`)
- Kimlik: `Authorization: Bearer sk_live_...` (organizasyon kapsamlı API anahtarı, yalnızca hash saklanır)
- JSON, `snake_case` alanlar, ISO-8601 tarihler, imleç tabanlı sayfalama (`?cursor=…&limit=50`)
- Hata biçimi RFC 9457 (Problem Details)
- `Idempotency-Key` başlığı POST'larda desteklenir
- Rate limit başlıkları: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`
- OpenAPI 3.1 belgesi zod şemalarından otomatik üretilir
- Giden webhook'lar: HMAC-SHA256 imzalı, üstel geri çekilmeli yeniden deneme (24 saate kadar)

---

## 11. Arka plan işleri, e-posta, dosyalar

### 11.1 Arka plan işleri

| İş | Tetikleyici | Not |
|----|------------|-----|
| İşlemsel e-posta gönderimi | Olay | Yeniden deneme 3× |
| Ödeme webhook'u işleme | Webhook | İdempotent |
| Deneme bitiş hatırlatması | Zamanlanmış (günlük) | 3 gün ve 1 gün kala |
| Soft-delete temizliği | Günlük 03:00 | 30 günden eski |
| Süresi dolmuş oturum/davet temizliği | Günlük | |
| Kullanım metriği toplama | Saatlik | Kullanım bazlı faturalama varsa |
| Veri dışa aktarma (KVKK) | İstek üzerine | ZIP → R2 → imzalı link e-postası |

### 11.2 E-posta

**İşlemsel (MVP):** hoş geldin, e-posta doğrulama, magic link, şifre sıfırlama, davet, deneme bitiyor, ödeme başarılı/başarısız, plan değişti, yeni cihazdan giriş.

- Gönderen: `bildirim@mail.example.com` (alt alan adı → ana alan adı itibarı korunur)
- SPF, DKIM, DMARC (`p=quarantine` ile başla → `reject`)
- Her e-postada düz metin sürümü; pazarlama e-postalarında tek tıkla abonelikten çıkma (`List-Unsubscribe`)
- Şablonlar TR + EN, marka token'larıyla aynı renk/tipografi

### 11.3 Dosyalar

- Yükleme: istemci → sunucudan imzalı PUT URL'i al → doğrudan R2'ye yükle → sunucuya onay
- Anahtar yapısı: `org/{orgId}/{kaynak}/{uuid}.{ext}` — kiracı izolasyonu yolda da
- Görseller: Next.js `<Image>` + Cloudflare Images veya R2 önünde dönüştürme
- Limitler plana göre (ör. Free 10 MB/dosya)

---

## 12. Performans, SEO, çoklu dil

### 12.1 Performans bütçesi

| Metrik | Bütçe |
|--------|-------|
| Pazarlama sayfası ilk yük JS | < 100 KB (gzip) |
| Uygulama ilk yük JS | < 200 KB (gzip) |
| LCP | < 2.5 sn (4G, orta seviye mobil) |
| INP | < 200 ms |
| CLS | < 0.1 |
| Sunucu yanıt süresi (p95) | < 300 ms |
| DB sorgusu (p95) | < 50 ms |

**Teknikler:** RSC ile varsayılan olarak sunucu bileşeni; `"use client"` yalnızca etkileşim gereken yaprak bileşenlerde · `next/font` · `next/image` (AVIF/WebP) · ağır bileşenlerde `dynamic()` · Suspense + streaming ile iskelet · DB'de doğru index'ler ve N+1 önleme · CI'da bundle boyutu kontrolü.

### 12.2 SEO (pazarlama sitesi)

- Her sayfada `generateMetadata`: başlık, açıklama, canonical, Open Graph, Twitter kartı
- Dinamik OG görselleri (`next/og`)
- `sitemap.xml`, `robots.txt` (uygulama alt alan adı `noindex`)
- Yapılandırılmış veri: `Organization`, `SoftwareApplication`, `FAQPage`, `BlogPosting`
- `hreflang` ile tr/en eşlemesi
- Anlamsal HTML, tek `h1`

### 12.3 Çoklu dil (i18n)

- **Kütüphane:** `next-intl`
- **Diller:** Türkçe (varsayılan), İngilizce `[KARAR GEREKLİ — S4]`
- Pazarlama: URL önekli (`/en/pricing`); Türkçe öneksiz
- Uygulama: URL öneksiz, kullanıcının `locale` tercihinden
- Tarih/sayı/para: `Intl` API'leri, kullanıcı saat dilimiyle (DB'de her şey UTC)
- Çeviri anahtarları tip güvenli; eksik anahtar CI'da hata

---

## 13. Gözlemlenebilirlik

| Alan | Araç | Ayrıntı |
|------|------|---------|
| Hatalar | Sentry | İstemci + sunucu, kaynak haritaları, sürüm etiketi, kullanıcı/org bağlamı (PII'siz) |
| Performans | Sentry Tracing + Vercel Speed Insights | Gerçek kullanıcı Web Vitals |
| Loglar | Axiom | Yapılandırılmış JSON log (pino); her istekte `requestId`, `userId`, `orgId` |
| Ürün analitiği | PostHog | Olay sözlüğü (aşağıda), huni, tutunma; çerez onayına bağlı |
| Uptime | Better Stack | `/api/health` (DB + Redis kontrolü), 1 dk aralık, durum sayfası |
| Uyarılar | Slack kanalı | Hata oranı artışı, 5xx > %1, ödeme webhook hataları, uptime |

**Olay sözlüğü (MVP):** `user_signed_up`, `email_verified`, `org_created`, `onboarding_completed`, `member_invited`, `invite_accepted`, `checkout_started`, `subscription_started`, `subscription_canceled`, `<aha_eylemi>` `[KARAR GEREKLİ]`. Adlandırma: `nesne_geçmiş_zaman_fiil`.

---

## 14. Test stratejisi

| Seviye | Araç | Kapsam | Hedef |
|--------|------|--------|-------|
| Statik | TypeScript strict, Biome | Tüm kod | 0 hata, CI'da zorunlu |
| Birim | Vitest | Saf fonksiyonlar, yetki/limit mantığı, para hesapları | Kritik modüllerde %90 |
| Entegrasyon | Vitest + gerçek Postgres (Testcontainers veya Neon dalı) | Servisler, sorgular, **kiracı izolasyonu testleri** | Her servis |
| Bileşen | Vitest + Testing Library | Karmaşık formlar, DataTable | Seçici |
| Uçtan uca | Playwright | Kritik akışlar (aşağıda) | Her PR'da |
| Erişilebilirlik | axe-core (Playwright içinde) | Tüm ana sayfalar | 0 ciddi ihlal |
| Görsel regresyon | Playwright ekran görüntüsü | Tasarım sistemi sayfası | Faz 2 |
| Yük | k6 | Ana uç noktalar | Lansmandan önce |

**Kritik E2E akışları:** kayıt → doğrulama → onboarding · giriş/çıkış · şifre sıfırlama · üye davet → kabul · ödeme (sağlayıcı test modu) · plan yükseltme/düşürme · yetkisiz erişim denemeleri (Member, Admin sayfasına girememeli; A organizasyonu B'nin verisini görememeli).

---

## 15. Ortamlar, CI/CD, dağıtım

### 15.1 Ortamlar

| Ortam | Tetikleyici | Veritabanı | Ödeme | E-posta |
|-------|------------|-----------|-------|---------|
| Yerel | `pnpm dev` | Docker Postgres veya Neon dev dalı | Test modu | Konsola / Mailpit |
| Önizleme | Her PR | PR'a özel Neon dalı (otomatik) | Test modu | Resend test |
| Staging | `main` birleştirme | Staging DB | Test modu | Gerçek (iç alıcılar) |
| Production | Sürüm etiketi / manuel onay | Prod DB (günlük yedek + PITR 7 gün) | Canlı | Gerçek |

### 15.2 CI hattı (GitHub Actions)

```
PR açıldı / güncellendi
 ├─ install (pnpm, önbellekli)
 ├─ paralel:
 │   ├─ biome check
 │   ├─ tsc --noEmit
 │   ├─ vitest (birim + entegrasyon, Postgres servisiyle)
 │   └─ next build + bundle boyutu raporu
 ├─ Neon dalı oluştur + migration uygula
 ├─ Vercel önizleme deploy
 └─ Playwright E2E + axe (önizleme URL'ine karşı)

main'e birleştirme
 ├─ yukarıdakilerin hepsi
 ├─ staging migration → staging deploy
 └─ smoke test

Prod sürümü
 ├─ prod migration (geriye uyumlu olması zorunlu)
 ├─ prod deploy
 ├─ Sentry sürüm + kaynak haritaları
 └─ smoke test → başarısızsa anında önceki deploy'a geri al (Vercel instant rollback)
```

### 15.3 Git akışı

- Trunk-based: kısa ömürlü dallar → `main`'e PR
- Conventional Commits (`feat:`, `fix:`, `chore:`) → otomatik changelog
- `main` korumalı: CI yeşil + 1 onay zorunlu
- Yarım özellikler feature flag (PostHog) arkasında birleştirilir

---

## 16. KVKK / GDPR uyumu

- [ ] **Aydınlatma metni** ve **gizlilik politikası** (kayıt formunda bağlantı)
- [ ] **Açık rıza** yalnızca zorunlu olmayan işlemler için (pazarlama e-postası, analitik çerezleri) — ayrı onay kutuları, önceden işaretli değil
- [ ] **Çerez bandı:** zorunlu / analitik / pazarlama kategorileri; onay öncesi analitik yüklenmez
- [ ] **Veri sahibi hakları:** hesap ayarlarından veri dışa aktarma (JSON/ZIP) ve hesap silme (self-servis)
- [ ] **Veri işleme sözleşmesi (DPA)** şablonu — B2B müşteriler için
- [ ] **Alt işleyenler listesi** (Vercel, Neon, Resend, Sentry, PostHog…) ve **yurt dışına aktarım** değerlendirmesi — KVKK m.9 kapsamında; mümkün olduğunda AB bölgesi seçilir
- [ ] **VERBİS** kaydı yükümlülüğü kontrolü (eşikler)
- [ ] **Saklama süreleri:** audit log 1 yıl, silinen hesap verisi 30 gün, fatura kayıtları yasal süre (10 yıl)
- [ ] **İhlal bildirimi** prosedürü (72 saat)
- [ ] Loglarda ve Sentry'de PII maskeleme

> Yasal metinler bir hukukçu tarafından gözden geçirilmelidir; bu liste teknik hazırlık içindir.

---

## 17. Yol haritası

Varsayım: 1–2 tam zamanlı geliştirici, 2 haftalık sprintler `[KARAR GEREKLİ — S10]`.

### Faz 0 — Keşif ve tasarım (1–2 hafta)
- Bölüm 0'daki soruların yanıtlanması, ürün özelliklerinin netleşmesi
- Kullanıcı akışları ve düşük çözünürlüklü wireframe'ler (kritik 8–10 ekran)
- Marka: isim, logo, birincil renk → token'ların kesinleşmesi
- Yüksek çözünürlüklü tasarım: dashboard, ana ürün ekranı, ayarlar, fiyatlandırma, ana sayfa

### Faz 1 — Temel altyapı (Sprint 1–2)
- Proje iskeleti, CI/CD, ortamlar, `env.ts`, Biome, Sentry
- Tasarım sistemi: token'lar, temel bileşenler, açık/koyu tema, `/design` önizleme sayfası
- DB şeması (çekirdek tablolar), migration hattı
- Kimlik doğrulama: kayıt, giriş, doğrulama, şifre sıfırlama, Google
- Organizasyon, üyelik, davet, roller, yetki altyapısı
- Uygulama düzeni: sidebar, topbar, org değiştirici

### Faz 2 — Ürün çekirdeği (Sprint 3–5)
- Ürüne özel özellikler `[KARAR GEREKLİ]`
- Onboarding akışı
- Bildirimler, audit log
- Boş durumlar, hata durumları, yükleme durumları

### Faz 3 — Para ve lansman hazırlığı (Sprint 6–7)
- Ödeme entegrasyonu, planlar, limitler, faturalama sayfası, dunning
- Pazarlama sitesi: ana sayfa, fiyatlandırma, yasal sayfalar
- İşlemsel e-postalar (TR/EN)
- KVKK: çerez bandı, veri dışa aktarma, hesap silme
- Süper admin paneli (temel)
- Güvenlik gözden geçirmesi, yük testi, erişilebilirlik denetimi

### Faz 4 — Beta ve lansman (Sprint 8)
- Kapalı beta (10–20 kullanıcı), geri bildirim döngüsü
- Analitik hunileri, durum sayfası, destek kanalı
- Genel lansman

### Lansman sonrası
- 2FA zorunluluğu, passkey, ek OAuth sağlayıcıları
- Public API + webhook'lar, API anahtarları
- SSO (SAML), gelişmiş roller
- Yardım merkezi, Storybook, görsel regresyon testleri
- RLS ile veritabanı seviyesinde kiracı izolasyonu

---

## 18. Riskler

| Risk | Olasılık | Etki | Önlem |
|------|:-------:|:----:|-------|
| Kiracılar arası veri sızıntısı | Orta | Kritik | `scopedDb`, lint kuralı, izolasyon testleri, Faz 2'de RLS |
| Ödeme sağlayıcısı uygunluğu (TR'de Stripe yok) | Yüksek | Yüksek | Erken karar (S4), adaptör soyutlaması |
| Kapsam kayması → lansman gecikmesi | Yüksek | Yüksek | MVP kapsamı yazılı ve dondurulmuş; yeni fikirler "lansman sonrası" listesine |
| Serverless soğuk başlatma / DB bağlantı sınırları | Orta | Orta | Neon pooler, HTTP sürücüsü, kritik yollarda önbellek |
| Yönetilen servis maliyetlerinin büyümesi | Düşük (başta) | Orta | Aylık maliyet takibi; her bileşen açık standart → taşınabilir |
| Vendor lock-in (Vercel) | Orta | Orta | Vercel'e özel API'lerden kaçın; Docker ile self-host yolu belgelenir |
| KVKK uyumsuzluğu | Orta | Yüksek | Bölüm 16 kontrol listesi, hukuk danışmanı |

---

## 19. Mimari karar kayıtları (ADR)

Her önemli karar `docs/adr/NNNN-baslik.md` olarak kayıt altına alınır (Bağlam → Karar → Sonuçlar → Değerlendirilen alternatifler).

| # | Karar | Durum |
|---|-------|-------|
| 0001 | Modüler monolit, Next.js App Router | Önerildi |
| 0002 | PostgreSQL + Drizzle ORM | Önerildi |
| 0003 | Ortak şema + `organization_id` ile çok kiracılık | Önerildi |
| 0004 | Better Auth ile kendi DB'mizde kimlik doğrulama (DB oturumları) | Önerildi |
| 0005 | Ödeme sağlayıcı adaptör arayüzü arkasında | Önerildi |
| 0006 | Ödeme sağlayıcısı seçimi | **Açık — S4'e bağlı** |
| 0007 | shadcn/ui + Tailwind v4, OKLCH token'ları | Önerildi |
| 0008 | Vercel + Neon + Upstash + R2 yönetilen altyapı | Önerildi |

---

### Sonraki adım

Bölüm 0'daki sorular (özellikle **S1 ürün ne yapıyor**, **S3 ekip kullanımı**, **S4 pazar/şirket yeri**) yanıtlandığında:
1. Bölüm 1, 3.2 (ürün modülleri), 7.3 (ürün tabloları) ve 9.2 (planlar) doldurulur,
2. ADR'ler "Kabul edildi" durumuna çekilir,
3. Faz 0 — wireframe'ler başlar.
