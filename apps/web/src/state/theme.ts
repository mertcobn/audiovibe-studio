import { useCallback, useEffect, useState } from 'react'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'av.theme'
const SYNC_EVENT = 'av-theme-change'
const DARK_QUERY = '(prefers-color-scheme: dark)'

function readChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'
  } catch {
    return 'system'
  }
}

function writeChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    // Gizli modda ya da depolama doluyken tema yalnızca bu oturumda kalır.
  }
}

function systemPrefersDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches
}

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  if (choice === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return choice
}

export function applyTheme(theme: ResolvedTheme) {
  document.documentElement.dataset.theme = theme
}

/** Bu tarayıcıdaki seçim (bileşen dışından okumak için). */
export const getThemeChoice = (): ThemeChoice => readChoice()

/** Seçimi değiştirir; açık bütün `useTheme`'ler görür (hesaptan gelen tercih için). */
export function setThemeChoice(next: ThemeChoice) {
  writeChoice(next)
  window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }))
}

/** Seçim değişince haber verir. */
export function onThemeChoice(cb: () => void): () => void {
  window.addEventListener(SYNC_EVENT, cb)
  return () => window.removeEventListener(SYNC_EVENT, cb)
}

export function useTheme() {
  const [choice, setChoiceState] = useState<ThemeChoice>(readChoice)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)
  const resolved: ResolvedTheme = choice === 'system' ? (systemDark ? 'dark' : 'light') : choice

  useEffect(() => {
    applyTheme(resolved)
  }, [resolved])

  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const mq = matchMedia(DARK_QUERY)
    const onChange = () => setSystemDark(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  // Birden çok bileşen (kenar çubuğu, kullanıcı menüsü) aynı seçimi görsün.
  useEffect(() => {
    const onSync = (e: Event) => setChoiceState((e as CustomEvent<ThemeChoice>).detail)
    window.addEventListener(SYNC_EVENT, onSync)
    return () => window.removeEventListener(SYNC_EVENT, onSync)
  }, [])

  const setChoice = useCallback((next: ThemeChoice) => {
    writeChoice(next)
    setChoiceState(next)
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }))
  }, [])

  return { choice, resolved, setChoice }
}
