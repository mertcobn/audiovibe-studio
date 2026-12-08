# Hazır promptlar

Bu dosyadaki metinleri kopyalayıp Claude'a yapıştır. Kopyalarken kod bloğunun içini al, üç ters tırnakları alma.

---

## Oturum sonu (sohbeti kapatmadan önce gönder)

```
Bu sohbeti kapatıp yeni bir sohbet açacağım. Bir sonraki oturum hiçbir şeyi baştan keşfetmek zorunda kalmasın. Şunları yap:

1. docs/handoff.md'yi baştan sona güncelle. Eksik hiçbir şey kalmasın:
   - Kısa durum: yapım sırasında neredeyiz, hangi dal ve PR, testlerin durumu, Vercel durumu.
   - Bu oturumda ne yaptın ve NEDEN öyle yaptın (önemli tasarım seçimleri ve gerekçeleri).
   - Benim bu oturumda verdiğim tüm kararlar. Sohbette "tamam", "ok", "öyle kalsın" dediğim her şey dahil. Emin olmadığın bir şey varsa "açık sorular"a yaz, karar diye yazma.
   - Kılavuzdan öğrendiğin yeni bilgiler, sayfa numaralarıyla.
   - Kod haritası: yeni eklenen ya da değişen dosyalar.
   - Sıradaki işler: sırayla, her birinin nedeni ve kılavuz sayfasıyla. Gerekirse sırayı yeniden düzenle.
   - Yapmayacakların ve nedenleri.
   - Açık sorular ve güncel TODO(verify) listesi (koddan grep ile çıkar).
   - Bilinen hatalar ya da yarım kalan işler.
2. Bu oturumda bir karar değiştiyse CLAUDE.md'yi ve docs/plan.md'yi de güncelle. plan.md'de bir "Öneri" ya da "Açık" maddeyi ancak ben açıkça karar verdiysem değiştir.
3. docs/test-checklist.md'yi bu oturumda eklenenlerle güncelle. Çalışmayan ya da henüz yapılmayan şeyleri "Henüz yapılmayanlar"a yaz.
4. npm test, npm run build ve npm run lint çalıştır. Hepsi temizse commit at ve push et. Temiz değilse ne olduğunu bana söyle.
5. Bana sade Türkçe ile kısaca şunları yaz:
   - Bu oturumda ne yapıldı.
   - Benim yapmam gereken bir şey var mı (örneğin PR'ı birleştirmek). Varsa adım adım anlat.
   - Yeni sohbette ilk mesaj olarak ne yazmam gerektiği.
```

---

## Oturum başı (yeni sohbetin ilk mesajı)

```
Devam ediyoruz. Önce CLAUDE.md'yi, docs/plan.md'yi ve docs/handoff.md'yi oku. handoff.md'deki "Sıradaki işler" listesinden devam et. Başlamadan önce bana kısaca nerede kaldığımızı ve şimdi ne yapacağını söyle.
```

Not: Çalışılan dal `main` değilse (örneğin PR henüz birleştirilmediyse), bu mesajın başına şunu ekle: "`<dal adı>` dalından devam et."
