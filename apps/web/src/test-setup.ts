import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'
import i18n from './i18n'

// Testler Türkçe metinle yazıldı; jsdom'un tarayıcı dili İngilizce.
void i18n.changeLanguage('tr')

// İlk açılan cihaz sekmesi (tembel yüklenen Rio/CL5 kodu) paylaşılan makinede (CI) 1 sn'yi geçebiliyor.
configure({ asyncUtilTimeout: 5000 })

// Bir test, arkada yüklenen cihaz kodunu (AudioHost'un CL5'i) beklemeden bitebilir; dosya kapanmadan yükleme bitsin,
// yoksa vitest "EnvironmentTeardownError" ile ara sıra kırılır.
afterAll(() => vi.dynamicImportSettled())
