import { expect, it, vi } from 'vitest'
import type { Lang } from '../i18n'
import { startPrefsSync, type LocalPrefs, type Prefs } from './prefs'
import type { ThemeChoice } from './theme'

function local(theme: ThemeChoice, lang: Lang) {
  const t = new Set<() => void>()
  const l = new Set<() => void>()
  const me: { theme: ThemeChoice; lang: Lang; io: LocalPrefs } = {
    theme,
    lang,
    io: {
      theme: () => me.theme,
      lang: () => me.lang,
      setTheme: (v: ThemeChoice) => { me.theme = v; t.forEach((f) => f()) },
      setLang: (v: Lang) => { me.lang = v; l.forEach((f) => f()) },
      onTheme: (f: () => void) => { t.add(f); return () => t.delete(f) },
      onLang: (f: () => void) => { l.add(f); return () => l.delete(f) },
    },
  }
  return me
}

it('signing in: the account\'s theme and language win over this browser\'s, nothing is written back', () => {
  const me = local('light', 'tr')
  const save = vi.fn(async (_p: Required<Prefs>) => {})
  startPrefsSync({ account: { theme: 'dark', lang: 'en' }, save, local: me.io })
  expect([me.theme, me.lang]).toEqual(['dark', 'en'])
  expect(save).not.toHaveBeenCalled()
})

it('an account with no choice yet takes this browser\'s', () => {
  const me = local('dark', 'en')
  const save = vi.fn(async (_p: Required<Prefs>) => {})
  startPrefsSync({ account: {}, save, local: me.io })
  expect(save).toHaveBeenCalledWith({ theme: 'dark', lang: 'en' })
})

it('a change made while signed in goes to the account; stopping ends it', () => {
  const me = local('light', 'tr')
  const save = vi.fn(async (_p: Required<Prefs>) => {})
  const stop = startPrefsSync({ account: { theme: 'light', lang: 'tr' }, save, local: me.io })
  me.io.setTheme('dark')
  expect(save).toHaveBeenLastCalledWith({ theme: 'dark', lang: 'tr' })
  me.io.setLang('en')
  expect(save).toHaveBeenLastCalledWith({ theme: 'dark', lang: 'en' })
  me.io.setLang('en')
  expect(save).toHaveBeenCalledTimes(2)
  stop()
  me.io.setTheme('system')
  expect(save).toHaveBeenCalledTimes(2)
})

it('a failed save does not break the page', async () => {
  const me = local('light', 'tr')
  const save = vi.fn(async () => { throw new Error('offline') })
  startPrefsSync({ account: {}, save, local: me.io })
  await Promise.resolve()
  expect(save).toHaveBeenCalled()
})
