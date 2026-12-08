// CONSOLE LOCK (RM p188, p210-211): lock and unlock, with the logged-in user's password when one is set.

import { useStore } from '../store'
import { currentPassword } from '../../model/userSetup'

const WRONG_PASSWORD = 'WRONG PASSWORD' // RM p191 NOTE

export const lock = (on: boolean) => useStore.getState().editSurface((s) => void ((s.locked = on), (s.popup = null)))

/** CONSOLE LOCK button: locks at once, or after the AUTHORIZATION window when the user has a password (RM p188). */
export function pressConsoleLock(): void {
  if (currentPassword(useStore.getState().console.users)) useStore.getState().openPopup({ kind: 'LOCK_AUTH' })
  else lock(true)
}

export function checkPassword(pw: string, then: () => void): void {
  const st = useStore.getState()
  if (pw === currentPassword(st.console.users)) then()
  else st.showNotice(WRONG_PASSWORD)
}

