// REMOTE ONLY of the Rios as the mixer on screen has it (the PM7's DANTE I/O DEVICE, OM p.140), by device id. A Rio's
// tab reads it; a Rio that is not here has no mixer with the button.

const now = new Map<string, boolean>()
const subs = new Set<() => void>()

export const remoteOnly = (deviceId: string): boolean | undefined => now.get(deviceId)

/** All of them at once; what is not in the list any more goes. */
export function setRemoteOnly(list: readonly (readonly [string, boolean])[]): void {
  if (list.length === now.size && list.every(([id, on]) => now.get(id) === on)) return
  now.clear()
  for (const [id, on] of list) now.set(id, on)
  subs.forEach((f) => f())
}

export function onRemoteOnly(cb: () => void): () => void {
  subs.add(cb)
  return () => void subs.delete(cb)
}
