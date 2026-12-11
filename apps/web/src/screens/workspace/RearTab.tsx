import type { Device } from '../../domain/workspace'
import { deviceViews } from './deviceViews'

/** Kendi görünümü olan cihazın arka paneli (sekmede ön/arka çevirme). Rio'nun arkasında ses jakı yok: Dante ve güç. */
export default function RearTab({ device }: { device: Device }) {
  const RearView = deviceViews(device.type)?.RearView
  return RearView ? <RearView label={device.label} jacks={{}} /> : null
}
