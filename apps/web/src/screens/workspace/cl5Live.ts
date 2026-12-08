import { useSyncExternalStore } from 'react'

/**
 * Hangi CL5 şu an konsolda yüklü (AudioHost). CL5'in mağazası tek kopya: yüklü olanın güncel durumu
 * konsoldadır, kayıtta değil. Sekme kapansa da yüklü kalır; ses sürer.
 */
type Live = { wsId: string; deviceId: string } | null
let live: Live = null
const subs = new Set<() => void>()

export const setLiveCl5 = (v: Live) => {
  live = v
  subs.forEach((s) => s())
}
export const isLiveCl5 = (wsId: string, deviceId: string) => live?.wsId === wsId && live.deviceId === deviceId
export const useLiveCl5 = () => useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => live)
