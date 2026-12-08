import { RioView, type RioJack } from '@audiovibe/rio3224d'
import { deviceType } from '../../domain/catalog'
import type { Device, Workspace } from '../../domain/workspace'
import { endLabel, otherEnd } from './JackBoard'

/** Rio3224-D'nin kendi görünümü (packages/devices/rio3224d). Kabloları panel tutar; Rio yalnız fişleri çizer ve tıklamayı bildirir. */
export default function RioTab({ ws, device, selected, onJack }: { ws: Workspace; device: Device; selected: string | null; onJack: (jackId: string) => void }) {
  const jacks: Record<string, RioJack> = {}
  for (const j of deviceType(device.type).jacks) {
    const other = otherEnd(ws, device, j)
    jacks[j.id] = other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }
  }
  return <RioView label={device.label} jacks={jacks} selected={selected} onJack={onJack} />
}
