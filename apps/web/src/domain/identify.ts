// "Which Rio is this?": the CL5 makes a Rio's LEDs blink while its button on the I/O DEVICE screen is
// held (RM p156). Here the Rio is on another tab, so it goes on blinking for a while after.

export const IDENTIFY_MS = 10_000
/** Half a blink. */
export const BLINK_MS = 400

const until = new Map<string, number>()
const subs = new Set<() => void>()

export function identify(deviceId: string, now = Date.now()): void {
  until.set(deviceId, now + IDENTIFY_MS)
  subs.forEach((f) => f())
}

/** Ms the device goes on blinking; 0: it does not. */
export const identifyLeft = (deviceId: string, now = Date.now()): number => Math.max(0, (until.get(deviceId) ?? 0) - now)

export function onIdentifyChange(cb: () => void): () => void {
  subs.add(cb)
  return () => void subs.delete(cb)
}
