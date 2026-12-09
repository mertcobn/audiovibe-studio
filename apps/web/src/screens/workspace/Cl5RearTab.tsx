import { CL5RearView, type RearJack } from '@audiovibe/cl5'
import { deviceType } from '../../domain/catalog'
import type { Device, Workspace } from '../../domain/workspace'
import { otherEnd } from './JackBoard'

/**
 * CL5'in arka paneli: OMNI IN/OUT 1-8 kablo alır (OM s.16). Kabloları panel tutar, görünüm fişleri
 * çizer ve tıklamayı bildirir.
 */
export default function Cl5RearTab({ ws, device, selected, onJack }: { ws: Workspace; device: Device; selected: string | null; onJack: (jackId: string) => void }) {
  const jacks: Record<string, RearJack> = {}
  for (const j of deviceType(device.type).jacks) jacks[j.id] = { plugged: !!otherEnd(ws, device, j) }
  return <CL5RearView jacks={jacks} selected={selected} onJack={onJack} />
}
