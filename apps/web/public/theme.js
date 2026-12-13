// İlk boyamada yanlış renk yanıp sönmesin diye temayı React'ten önce uygula.
// Ayrı dosya: güvenlik başlığı (CSP) satır içi betiğe izin vermez.
try {
  var c = localStorage.getItem('av.theme') || 'system'
  if (c === 'system') c = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = c
} catch (e) {}
