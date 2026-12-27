# audiovibe studio

Mikser simülatörleri için web kullanıcı paneli. Kullanıcı giriş yapar, proje açar, ekipmanına mikser (CL5) ve cihazlar (Rio3224-D, IEM, hoparlör…) ekler, ses kaynağını seçer, her cihaz ayrı sekmede açılır, kablo çekilir, yönlendirilir, dinlenir.

## Amaç
Kullanıcı konserden önce mikseri ve cihazları (Rio…) burada kurar, ayarlar, route eder; sonra mikser dosyasını alıp gerçek konsola yükler. Bugün CL5, yarın Behringer X32 gibi başka mikserler (spec §17).
Panel az konuşur: açıklama cümlesi, ipucu, gri örnek yazı yok; etiket ve düğme yeter.
CL5, Rio, splitter gibi cihazlar kendi görünümleriyle ayrı cihaz projeleridir; panel onları çizmez, sekmeye sığdırır.

## Önce bunları oku
- Tasarım (bağlayıcı): `docs/superpowers/specs/2026-12-07-mikser-paneli-design.md` (özellikle §14 görsel kararlar, §15 cihaz sözleşmesi ve yapım sırası)
- Şu anki durum ve sıradaki işler: `docs/handoff.md` en üstteki "Şu an" bölümü (son plan: `docs/superpowers/plans/2026-12-09-plan4-cl5-birebir.md`)
- Nerede kaldık: `docs/handoff.md`
- Bütün işler, öncelik ve sıra: `docs/roadmap.md`
- Orijinal kılavuzlar (hangi PDF ne, hangi sayfada ne var) ve mikser mikser bilinen farklar: `docs/kaynaklar/README.md`. Kılavuzla karşılaştırma işi buradan başlar.
- Yeni ekipman (mikser, stage box, splitter…): Mert "<model> ekle, yap" deyince `docs/yeni-ekipman.md` baştan sona uygulanır ve `.claude/skills/ekipman-ekle/SKILL.md` (bitiş ölçütleri, Mert'in kuralları, bilinen tuzaklar; çelişirse skill kazanır); veri `ekipman/<marka-model>/` (proje dosyaları), şablon `docs/ekipman-bilgi-sablonu.md`.

## Yapı
- pnpm monorepo. `apps/web` = Vite + React 19 + TypeScript SPA (Next.js değil: CL5'in AudioWorklet importları ve e2e betikleri Vite'a bağlı).
- İş kuralları `apps/web/src/domain/` altında, arayüzden bağımsız saf TypeScript.
- Renkler yalnızca `apps/web/src/styles/tokens.css` içinde (açık/koyu). Bileşenlerde sabit renk yazma; vurgu rengi `--accent` token'ından okunur.
- Cihazlar `packages/devices/<slug>` altında; ortak dilleri `@audiovibe/device-kit` ve `docs/device-contract.md` (spec §15).

## Giriş ve veri
- Supabase + Google (Plan 2). `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` yoksa panel geçici önizlemeyle açılır (yerel ve testler). Kurulum: `docs/supabase-kurulum.md`.

## Komutlar
- `pnpm --filter web dev` · `pnpm --filter web test` · `pnpm --filter web build` · `pnpm --filter web lint`

## Çalışma kuralları
- Her adım ayrı dal; Mert onaylar, sonra main'e birleşir. PR yalnızca Mert isteyince.
- Önce test (TDD). Panel metinleri Türkçe ve i18n anahtarlarıyla (`src/i18n/tr.json`); cihaz ve jak adları her zaman İngilizce.
- Mert web üzerinden çalışır (Claude Code web, GitHub, Vercel): ona yerel komut çalıştırmasını söyleme, "nereye tıklanır" anlat. Sade Türkçe açıkla.
- Depo gizli kalır. CL5 kılavuz PDF'lerini ve telifli ses dosyalarını herkese açık bir yere koyma.
