import * as cl5 from '@audiovibe/cl5'
import { useLiveCl5 } from './cl5Live'

/** CL5 konsolu (packages/devices/cl5). Konsolu AudioHost yükler ve kaydeder; sekme yalnızca gösterir. */
export default function Cl5Tab({ wsId, deviceId }: { wsId: string; deviceId: string }) {
  const live = useLiveCl5()
  return live?.wsId === wsId && live.deviceId === deviceId ? <cl5.CL5View /> : null
}
