import { useEffect, useSyncExternalStore } from 'react'
import { Dm7View, dm7Views } from '@audiovibe/dm7'
import { dm7Live, replaceDm7, setDm7Daw } from '@audiovibe/dm7/host'
import { dawStore } from '../../daw/useDaw'
import { deviceType } from '../../domain/catalog'
import type { Device, Workspace } from '../../domain/workspace'
import { endLabel, otherEnd } from './JackBoard'

/**
 * Yamaha DM7 (packages/devices/dm7). Ön yüz: konsolu Dm7Host yükler ve kaydeder; sekme yalnız çalan
 * DM7'yi gösterir; `sidecar`: DM7 Control sağına takılı. Arka yüz: INPUT, OMNI OUT ve AES/EBU kablo alır.
 */
export default function Dm7Tab({ ws, device, rear, sidecar, selected, onJack }: { ws: Workspace; device: Device; rear: boolean; sidecar: boolean; selected: string | null; onJack: (jackId: string) => void }) {
  const live = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState())
  const daw = useSyncExternalStore(dawStore.subscribe, dawStore.get)
  // LIVE REC / DAW REMOTE ekranları sitenin DAW kaynağını gösterir
  useEffect(() => {
    const n = daw.status === 'connected' ? Math.max(0, ...daw.channels.map((c) => c + 1), ...Object.keys(daw.names).map((c) => Number(c) + 1)) : 0
    setDm7Daw({ status: daw.status, tracks: Array.from({ length: n }, (_, k) => daw.names[k] ?? `Track ${k + 1}`) })
  }, [daw])
  const { RearView } = dm7Views
  if (rear) {
    const jacks: Record<string, { plugged: boolean; to?: string }> = {}
    for (const j of deviceType(device.type).jacks) {
      const other = otherEnd(ws, device, j)
      jacks[j.id] = other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }
    }
    return RearView ? <RearView label={device.label} jacks={jacks} selected={selected} onJack={onJack} /> : null
  }
  if (live.deviceId !== device.id || !live.state) return null
  return <Dm7View label={device.label} sidecar={sidecar} jacks={{}} state={live.state} onStateChange={(s) => replaceDm7(() => s)} />
}
