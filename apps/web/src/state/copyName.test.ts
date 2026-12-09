import { copyName } from './store'

it('copies are numbered instead of nested', () => {
  expect(copyName('Prova', ['Prova'])).toBe('Prova (kopya)')
  expect(copyName('Prova (kopya)', ['Prova', 'Prova (kopya)'])).toBe('Prova (kopya 2)')
  expect(copyName('Prova (kopya 2)', ['Prova', 'Prova (kopya)', 'Prova (kopya 2)'])).toBe('Prova (kopya 3)')
})
