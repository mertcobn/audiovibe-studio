# Google girişi kurulumu (Supabase + Google + Vercel)

Kod hazır. Bu adımlar bir kez yapılır; bitince sitede "Google ile giriş yap" çalışır, projeler hesabında saklanır.
Adımlar bitene kadar site eskisi gibi "Önizlemeyi aç" ile açılır, hiçbir şey bozulmaz.

Aşağıda `<site>` = Vercel'in verdiği adres, ör. `https://audiovibe-studio.vercel.app` (Vercel → projen → üstteki "Domains").

## 1. Supabase projesi
1. supabase.com → **Sign in** (GitHub ile) → **New project**.
2. Ad: `audiovibe-studio`. **Database Password**: "Generate" de, bir yere kaydet. **Region**: Central EU (Frankfurt). **Create new project**. 1–2 dakika bekle.

## 2. Tabloyu oluştur
1. Sol menüde **SQL Editor** → **New query**.
2. GitHub'da depodaki `supabase/migrations/0001_workspaces.sql` dosyasını aç, **Raw** → hepsini kopyala, SQL Editor'e yapıştır → **Run**.
3. "Success. No rows returned" görmelisin. (Dosyanın sonundaki `grant` satırları girişli kullanıcıya tabloyu kullanma izni verir; yeni Supabase projeleri bunu kendiliğinden vermiyor.)

## 3. İki değeri al
1. Supabase'de üstteki **Connect** düğmesi (ya da **Project Settings → API Keys**).
2. **Project URL** (`https://xxxx.supabase.co`) ve **Publishable key** (`sb_publishable_…`) değerlerini bir yere kopyala.
   - **Secret key**'i hiçbir yere koyma; ona gerek yok.

## 4. Google giriş istemcisi
1. console.cloud.google.com → üstte proje seçici → **New project** → ad `audiovibe-studio` → **Create**, sonra bu projeyi seç.
2. Arama çubuğuna **Google Auth Platform** yaz → **Get started**:
   - App name: `audiovibe studio`, User support email: kendi e-postan → **Next**
   - Audience: **External** → **Next**
   - Contact information: kendi e-postan → **Next** → kutuyu işaretle → **Create**
3. Sol menüde **Audience** → **Publish app** → **Confirm**. (Yapmazsan yalnızca "Test users" listesine eklediğin kişiler girebilir.)
4. Sol menüde **Clients** → **Create client**:
   - Application type: **Web application**, Name: `audiovibe web`
   - **Authorized JavaScript origins** → Add URI → `<site>`
   - **Authorized redirect URIs** → Add URI → `https://xxxx.supabase.co/auth/v1/callback` (3. adımdaki Project URL + `/auth/v1/callback`)
   - **Create** → çıkan **Client ID** ve **Client secret**'ı kopyala.

## 5. Google'ı Supabase'e bağla
1. Supabase → **Authentication** → **Sign In / Providers** → **Google** → aç (Enable).
2. Client ID ve Client Secret'ı yapıştır → **Save**.

## 6. Dönüş adresleri
1. Supabase → **Authentication** → **URL Configuration**.
2. **Site URL**: `<site>` → **Save**.
3. **Redirect URLs** → **Add URL**: `<site>/**` → **Save URLs**.
   - Vercel'in dal önizlemelerinde de giriş çalışsın istersen bir tane daha ekle: `https://*-<vercel-hesap-adın>.vercel.app/**`

## 7. Vercel'e iki değeri ver
1. Vercel → projen → **Settings** → **Environment Variables**.
2. Ekle (Environments: hepsi seçili):
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = Publishable key
3. **Deployments** → en üstteki → sağdaki **⋯** → **Redeploy**. (Değerler ancak yeniden yayınla siteye girer.)

## 8. Dene
Siteyi aç → **Google ile giriş yap** → hesabını seç → panel açılır, sağ üstte fotoğrafın görünür.
Bu tarayıcıda önizlemeyle yaptığın projeler ilk girişte hesabına taşınır.

## 9. Hesabı sil (bir kez)
Profil sayfasındaki "Hesabı sil" bu adım olmadan "Hesap silinemedi." der.
1. Supabase → **SQL Editor** → **New query**.
2. GitHub'da `supabase/migrations/0003_delete_account.sql` → **Raw** → hepsini kopyala, yapıştır → **Run**.
3. "Success. No rows returned" görmelisin.

## 10. Google giriş ekranına gizlilik adresi
1. console.cloud.google.com → **Google Auth Platform** → **Branding**.
2. **Application home page**: `<site>`; **Application privacy policy link**: `<site>/privacy` → **Save**.

## 11. Boyut ve adet sınırı (bir kez)
Biri veritabanını çok büyük ya da çok sayıda projeyle doldurup herkesin kaydını durduramasın diye.
1. Supabase → **SQL Editor** → **New query**.
2. GitHub'da `supabase/migrations/0004_limits.sql` → **Raw** → hepsini kopyala, yapıştır → **Run**.
3. "Success. No rows returned" görmelisin. (Proje başına 2 MB, kişi başına 300 proje; bugünkü projeler 100 KB'ın altında.)
4. **Authentication** → **Rate Limits**: varsayılan değerler kalsın (sıfır ya da çok büyük yapılmasın).

## Alan adı değişince
- Vercel → **Settings → Domains** → yeni adı ekle.
- Supabase → **URL Configuration**: Site URL'yi yeni adres yap, Redirect URLs'e `https://yeni-adres/**` ekle.
- Google → **Clients** → istemcin → Authorized JavaScript origins'e yeni adresi ekle. (Redirect URI değişmez; o Supabase'in adresi.)
- Projeler hesapta olduğu için hiçbir şey taşınmaz.
