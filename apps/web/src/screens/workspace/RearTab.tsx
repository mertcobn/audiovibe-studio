import { RioRearView } from '@audiovibe/rio3224d'
import { Rio3224D2RearView } from '@audiovibe/rio3224d2'
import { Rio3224D3RearView } from '@audiovibe/rio3224d3'
import type { Device } from '../../domain/workspace'

/** Rio'nun arka paneli (sekmede ön/arka çevirme). Arkasında ses jakı yok: Dante ve güç. */
export default function RearTab({ device }: { device: Device }) {
  if (device.type === 'rio3224d2') return <Rio3224D2RearView label={device.label} />
  if (device.type === 'rio3224d3') return <Rio3224D3RearView label={device.label} />
  return <RioRearView label={device.label} />
}
