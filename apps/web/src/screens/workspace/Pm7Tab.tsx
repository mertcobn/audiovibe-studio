import { useSyncExternalStore } from 'react'
import { pm7Views } from '@audiovibe/pm7'
import { pm7Live, replacePm7 } from '@audiovibe/pm7/host'
import { deviceType } from '../../domain/catalog'
import type { Device, Workspace } from '../../domain/workspace'
import { endLabel, otherEnd } from './JackBoard'

/**
 * Yamaha RIVAGE PM7 (packages/devices/pm7). Ön yüz: konsolu Pm7Host yükler ve kaydeder; sekme yalnız çalan
 * PM7'yi gösterir. Arka yüz: OMNI IN, OMNI OUT ve AES/EBU kablo alır.
 */
export default function Pm7Tab({ ws, device, rear, selected, onJack }: { ws: Workspace; device: Device; rear: boolean; selected: string | null; onJack: (jackId: string) => void }) {
  const live = useSyncExternalStore(pm7Live.subscribe, () => pm7Live.getState())
  const { View, RearView } = pm7Views
  if (rear) {
    const jacks = Object.fromEntries(deviceType(device.type).jacks.map((j) => {
      const other = otherEnd(ws, device, j)
      return [j.id, other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }]
    }))
    return RearView ? <RearView label={device.label} jacks={jacks} selected={selected} onJack={onJack} /> : null
  }
  if (live.deviceId !== device.id || !live.state) return null
  return <View label={device.label} jacks={{}} state={live.state} onStateChange={replacePm7} />
}
