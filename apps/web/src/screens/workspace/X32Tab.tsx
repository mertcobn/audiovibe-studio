import { useSyncExternalStore } from 'react'
import { X32RearView, X32View, x32Live } from '@audiovibe/x32'
import { deviceType } from '../../domain/catalog'
import type { Device, Workspace } from '../../domain/workspace'
import { endLabel, otherEnd } from './JackBoard'

/**
 * Behringer X32 (packages/devices/x32). Ön yüz: konsolu X32Host yükler ve kaydeder; sekme yalnız
 * çalan X32'yi gösterir. Arka yüz: girişler, çıkışlar ve AUX/MONITOR kablo alır.
 */
export default function X32Tab({ ws, device, rear, selected, onJack }: { ws: Workspace; device: Device; rear: boolean; selected: string | null; onJack: (jackId: string) => void }) {
  const liveId = useSyncExternalStore(x32Live.subscribe, () => x32Live.getState().deviceId)
  if (rear) {
    const jacks: Record<string, { plugged: boolean; to?: string }> = {}
    for (const j of deviceType(device.type).jacks) {
      const other = otherEnd(ws, device, j)
      jacks[j.id] = other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }
    }
    return <X32RearView label={device.label} jacks={jacks} selected={selected} onJack={onJack} />
  }
  return liveId === device.id ? <X32View label={device.label} jacks={{}} /> : null
}
