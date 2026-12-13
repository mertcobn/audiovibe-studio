# audiovibe.dev → studio geçişi (tasarım, kısa)

13 Aralık 2026 · Mert'in kararı: A yolu.

## Amaç
audiovibe.dev açılınca sade bir tanıtım ekranı gelsin; asıl iş paneli bulup girmek (giriş = Google). Pluginler bir yerden bulunabilsin. About, uzun yazılar ve eski CL5 (CL5_Web, /cl5) tamamen kalksın. Tema studio'nunki.

## Yaklaşımlar
- **A (seçildi):** audiovibe.dev doğrudan studio'nun Vercel projesine ("web") bağlanır. Studio'nun girişsiz tanıtım sayfası ana sayfa olur. Tek kod, tek tema.
- B: audiovibe.dev (Next.js) studio renklerinde yeniden yapılır, "Panele gir" studio.audiovibe.dev'e gider. İki kod, iki tema, iki adres; elenmiş.

## Yapılacaklar (kod)
1. Tanıtım sayfası sadeleşir: başlık, kısa satır, "Başla", masaüstü notu ve panel örneği kalır; "Neler var", "Nasıl" ve alttaki ikinci çağrı bölümü kalkar.
2. Üst şeritte "Plugins" bağlantısı (Giriş yap'ın yanında, sade yazı).
3. Girişsiz açılan `/plugins` sayfası: 4 plugin (Gainer, Formant, Saturate, Compress), her biri görsel, ad, kısa alt başlık, "VST3 · AU · macOS · Windows", "Yakında". Uzun açıklama yok, indirme yok. Görseller audiovibe.dev reposundan (`public/images`).
4. Eski `/cl5` adresi (yalnız `/cl5` ve `/cl5/`; `/cl5/audio/` studio'nun kendi sesleri, dokunulmaz) `/`'e kalıcı yönlenir (`apps/web/vercel.json` redirects), eski bağlantılar boşa düşmesin.
5. Panel metinleri i18n (TR/EN); plugin adları İngilizce.

## Mert'in yapacakları (panelde)
- Vercel: audiovibe.dev'i audiovibe-dev projesinden kaldır, "web" projesine ekle (www varsa o da).
- Supabase → Authentication → URL Configuration: Site URL `https://audiovibe.dev`, Redirect URLs `https://audiovibe.dev/**`. Eski vercel.app adresi bir süre kalır.
- Her şey çalışınca audiovibe-dev ve cl5_web Vercel projeleri silinebilir (repolar GitHub'da kalır).

## Kapsam dışı
- Plugin indirme, plugin detay sayfası, kişisel sayfa/About.
- audiovibe.dev reposunda değişiklik (emekliye ayrılır).
