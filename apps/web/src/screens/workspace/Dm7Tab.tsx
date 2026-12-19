import { useSyncExternalStore } from 'react'
import { dm7Views } from '@audiovibe/dm7'
import { dm7Live, replaceDm7 } from '@audiovibe/dm7/host'
import { deviceType } from '../../domain/catalog'
import type { Device, Workspace } from '../../domain/workspace'
import { endLabel, otherEnd } from './JackBoard'

/**
 * Yamaha DM7 (packages/devices/dm7). Ön yüz: konsolu Dm7Host yükler ve kaydeder; sekme yalnız çalan
 * DM7'yi gösterir. Arka yüz: INPUT, OMNI OUT ve AES/EBU kablo alır.
 */
export default function Dm7Tab({ ws, device, rear, selected, onJack }: { ws: Workspace; device: Device; rear: boolean; selected: string | null; onJack: (jackId: string) => void }) {
  const live = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState())
  const { View, RearView } = dm7Views
  if (rear) {
    const jacks: Record<string, { plugged: boolean; to?: string }> = {}
    for (const j of deviceType(device.type).jacks) {
      const other = otherEnd(ws, device, j)
      jacks[j.id] = other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }
    }
    return RearView ? <RearView label={device.label} jacks={jacks} selected={selected} onJack={onJack} /> : null
  }
  if (live.deviceId !== device.id || !live.state) return null
  return <View label={device.label} jacks={{}} state={live.state} onStateChange={(s) => replaceDm7(() => s)} />
}
