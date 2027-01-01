import { useSyncExternalStore } from 'react'
import { Dm7CtlRearView, Dm7CtlView } from '@audiovibe/dm7'
import { dm7Live, replaceDm7 } from '@audiovibe/dm7/host'
import { deviceOn } from '../../domain/units'
import { controlOwner, setDeviceState, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'

/** Yamaha DM7 Control: DM7'sinin ikinci yüzü, aynı konsolu oynatır. Arkasında güç düğmesi çalışır. */
export default function Dm7CtlTab({ ws, device, rear }: { ws: Workspace; device: Device; rear: boolean }) {
  const live = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState())
  const update = usePanel((s) => s.update)
  const on = deviceOn(ws, device.id)
  if (rear) return <Dm7CtlRearView label={device.label} on={on} onPower={(power) => update(ws.id, (w) => setDeviceState(w, device.id, { power }))} />
  if (!live.state || live.deviceId !== controlOwner(ws, device.id)?.id) return null
  return <Dm7CtlView label={device.label} off={!on} jacks={{}} state={live.state} onStateChange={(s) => replaceDm7(() => s)} />
}
