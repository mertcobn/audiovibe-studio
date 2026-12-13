import type { Lang } from '../i18n'

/**
 * KVKK aydınlatma metni / Privacy Notice. Hukuki taslaktır (10 Aralık 2026): yayından önce bir hukukçuya okutulmalı.
 * Veri sorumlusu "Audio Vibe" (Mert, 10 Aralık 2026). Adres verilmedi; `address` dolunca sayfada görünür.
 */
export const CONTROLLER = {
  name: 'Audio Vibe',
  email: 'audio.vibe@outlook.com',
  address: null as string | null,
}

export const PRIVACY_UPDATED = '2026-12-10'

export interface Section { title: string; body: string[] }

const { name, email } = CONTROLLER

export const PRIVACY: Record<Lang, { title: string; updated: string; intro: string; sections: Section[] }> = {
  tr: {
    title: 'KVKK Aydınlatma Metni',
    updated: 'Son güncelleme',
    intro: `Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10. maddesi uyarınca, audiovibe studio'yu ("site") kullanırken kişisel verilerinizin nasıl işlendiğini açıklar.`,
    sections: [
      {
        title: '1. Veri sorumlusu',
        body: [`Veri sorumlusu ${name}'dir. İletişim: ${email}`],
      },
      {
        title: '2. İşlenen kişisel veriler',
        body: [
          'Kimlik ve iletişim: Google hesabınızdaki ad, e-posta adresi ve profil fotoğrafının adresi; hesabınıza verilen kullanıcı kimliği ve üyelik tarihi.',
          'Kullanım içeriği: oluşturduğunuz projeler ve çalışmalar (ad, notlar, cihazlar, kablolar, cihaz ayarları).',
          'İşlem güvenliği: oturum bilgileri ile sitenin barındırma ve veritabanı hizmetlerinin tuttuğu teknik kayıtlar (IP adresi, tarayıcı bilgisi, istek zamanı).',
          'Yüklediğiniz ses dosyaları sunucuya gönderilmez; yalnızca kendi tarayıcınızda saklanır. Önizleme kayıtları da yalnızca tarayıcınızda tutulur. DAW eklentisinden gelen ses yalnızca bu bilgisayarın içinde kalır. Giriş yaptıysanız tema ve dil tercihiniz, başka cihazda da aynı açılsın diye hesabınızda saklanır.',
        ],
      },
      {
        title: '3. İşleme amaçları',
        body: [
          'Hesabınızı oluşturmak ve girişinizi sağlamak; projelerinizi ve çalışmalarınızı hesabınızda saklamak ve size göstermek; sitenin güvenliğini sağlamak, hataları bulmak ve kötüye kullanımı önlemek; başvurularınızı yanıtlamak ve yasal yükümlülükleri yerine getirmek.',
        ],
      },
      {
        title: '4. Hukuki sebepler',
        body: [
          'Kişisel verileriniz KVKK m. 5/2-c (bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması), m. 5/2-ç (hukuki yükümlülüğün yerine getirilmesi) ve m. 5/2-f (temel hak ve özgürlüklerinize zarar vermemek kaydıyla meşru menfaat) hukuki sebeplerine dayanılarak işlenir.',
        ],
      },
      {
        title: '5. Toplama yöntemi',
        body: [
          'Veriler, Google ile giriş yaptığınızda Google\'dan ve siteyi kullanırken sizin girdiğiniz bilgilerden elektronik ortamda, otomatik yollarla toplanır.',
        ],
      },
      {
        title: '6. Aktarım ve yurt dışı',
        body: [
          'Veriler; giriş için Google, veritabanı ve kimlik doğrulama için Supabase, barındırma için Vercel hizmetleri kullanılarak işlenir. Bu hizmet sağlayıcıların sunucuları yurt dışında bulunabilir. Aktarım, KVKK m. 9 ve ilgili mevzuatta öngörülen şartlara uygun olarak yapılır.',
          'Veriler; yasal bir zorunluluk olmadıkça bunların dışında üçüncü kişilerle paylaşılmaz, satılmaz ve reklam amacıyla kullanılmaz. Sitede reklam ya da izleme çerezi yoktur.',
        ],
      },
      {
        title: '7. Saklama süresi',
        body: [
          'Veriler hesabınız açık olduğu sürece saklanır. Profil sayfasındaki "Hesabı sil" ile hesabınızı sildiğinizde hesabınız ve projeleriniz silinir. Hizmet sağlayıcıların yedeklerinde ve teknik kayıtlarında kalan kopyalar, bu sağlayıcıların saklama sürelerinin sonunda silinir.',
        ],
      },
      {
        title: '8. Haklarınız',
        body: [
          'KVKK m. 11 uyarınca; verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi isteme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini, silinmesini veya yok edilmesini isteme, bu işlemlerin aktarılan kişilere bildirilmesini isteme, otomatik sistemlerle analiz sonucu aleyhinize bir sonuç çıkmasına itiraz etme ve kanuna aykırı işleme nedeniyle zarara uğradıysanız zararın giderilmesini talep etme haklarına sahipsiniz.',
          `Başvurularınızı ${email} adresine e-postayla iletebilirsiniz. Başvurular en geç 30 gün içinde ücretsiz olarak yanıtlanır.`,
        ],
      },
    ],
  },
  en: {
    title: 'Privacy Notice',
    updated: 'Last updated',
    intro: 'This notice explains how your personal data is processed when you use audiovibe studio (the "site"), under Turkish Personal Data Protection Law No. 6698 ("KVKK"), Article 10.',
    sections: [
      {
        title: '1. Data controller',
        body: [`The data controller is ${name}. Contact: ${email}`],
      },
      {
        title: '2. Personal data we process',
        body: [
          'Identity and contact: your name, email address and profile photo address from your Google account; the user ID given to your account and the date you joined.',
          'Content: the projects and work you create (names, notes, devices, cables, device settings).',
          'Security: session data and technical logs kept by the site\'s hosting and database services (IP address, browser details, time of request).',
          'Audio files you upload are not sent to our servers; they stay in your own browser. Preview data also stays only in your browser. Audio from the DAW plugin stays inside this computer. When you are signed in, your theme and language choice is kept with your account so that it opens the same on another device.',
        ],
      },
      {
        title: '3. Why we process it',
        body: [
          'To create your account and sign you in; to store your projects and work in your account and show them to you; to keep the site secure, find errors and prevent abuse; to answer your requests and meet legal obligations.',
        ],
      },
      {
        title: '4. Legal grounds',
        body: [
          'Your data is processed under KVKK Article 5/2-c (necessary to set up or perform a contract), 5/2-ç (legal obligation) and 5/2-f (legitimate interest, provided it does not harm your fundamental rights and freedoms).',
        ],
      },
      {
        title: '5. How we collect it',
        body: [
          'Data is collected electronically and automatically: from Google when you sign in with Google, and from what you enter while using the site.',
        ],
      },
      {
        title: '6. Sharing and transfers abroad',
        body: [
          'Data is processed using Google (sign-in), Supabase (database and authentication) and Vercel (hosting). Their servers may be outside Türkiye. Transfers follow KVKK Article 9 and related regulations.',
          'Apart from these, data is not shared with third parties unless the law requires it, is never sold and is not used for advertising. The site has no advertising or tracking cookies.',
        ],
      },
      {
        title: '7. How long we keep it',
        body: [
          'Data is kept while your account is open. When you delete your account with "Delete account" on the profile page, your account and projects are deleted. Copies left in the service providers\' backups and technical logs are deleted at the end of their retention periods.',
        ],
      },
      {
        title: '8. Your rights',
        body: [
          'Under KVKK Article 11 you may ask whether your data is processed and request information about it; learn the purpose of processing and whether it is used for that purpose; know the third parties it is transferred to; ask for incomplete or wrong data to be corrected, or for your data to be deleted or destroyed, and for these actions to be passed on to those it was transferred to; object to an outcome against you that results only from automated analysis; and claim compensation if you suffer damage from unlawful processing.',
          `Send your requests by email to ${email}. Requests are answered free of charge within 30 days at the latest.`,
        ],
      },
    ],
  },
}
