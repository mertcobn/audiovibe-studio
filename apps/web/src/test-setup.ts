import '@testing-library/jest-dom/vitest'
import i18n from './i18n'

// Testler Türkçe metinle yazıldı; jsdom'un tarayıcı dili İngilizce.
void i18n.changeLanguage('tr')
