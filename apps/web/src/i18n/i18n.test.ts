import en from './en.json'
import tr from './tr.json'
import i18n, { detectLanguage, LANG_KEY, setLanguage } from './index'

function keys(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`])).sort()
}

afterEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('tr')
})

it('English has exactly the same keys as Turkish', () => {
  expect(keys(en)).toEqual(keys(tr))
})

it('a saved choice wins over the browser language', () => {
  localStorage.setItem(LANG_KEY, 'en')
  expect(detectLanguage(['tr-TR'])).toBe('en')
})

it('a Turkish browser opens in Turkish, any other in English', () => {
  expect(detectLanguage(['tr-TR', 'en'])).toBe('tr')
  expect(detectLanguage(['de-DE'])).toBe('en')
  expect(detectLanguage([])).toBe('en')
})

it('setLanguage switches, remembers and marks the page', async () => {
  await setLanguage('en')
  expect(i18n.language).toBe('en')
  expect(localStorage.getItem(LANG_KEY)).toBe('en')
  expect(document.documentElement.lang).toBe('en')
})
