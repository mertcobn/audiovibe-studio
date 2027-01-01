import type { JackState } from '@audiovibe/device-kit'
import { LedForce } from '@audiovibe/device-kit/ui'
import { rioMeters, rioOutMeters } from '@audiovibe/engine'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { deviceOn } from '../../domain/listen'
import { BLINK_MS, identifyLeft, onIdentifyChange } from '../../domain/identify'
import { onRemoteOnly, remoteOnly } from '../../domain/remoteOnly'
import { networkBoxes } from '../../domain/units'
import { DANTE_MIXERS, deviceType, RACK_TYPE } from '../../domain/catalog'
import { deviceModel } from '../../domain/deviceModels'
import { setDeviceState, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { deviceViews } from './deviceViews'
import { endLabel, otherEnd } from './JackBoard'
import { rioLevels } from './rioSync'

/** LED refresh, ms. */
const LED_MS = 100

/** The Rio's LEDs: a Rio on the mixer's network shows the engine's input meters and the mixer's output jack meters. */
function useLevels(box: string | undefined): Record<string, number> | undefined {
  const [levels, setLevels] = useState<Record<string, number>>()
  useEffect(() => {
    if (box === undefined) return
    const id = setInterval(() => setLevels(rioLevels(rioMeters.getState().inputs, rioOutMeters.getState().jacks, box)), LED_MS)
    return () => {
      clearInterval(id)
      setLevels(undefined)
    }
  }, [box])
  return levels
}

/** While the CL5 identifies this Rio: its LEDs all on, all off, in turn (null: not now). */
function useIdentify(deviceId: string): boolean | null {
  const [lit, setLit] = useState<boolean | null>(null)
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined
    const start = () => {
      clearInterval(id)
      if (!identifyLeft(deviceId)) return
      setLit(true)
      id = setInterval(() => {
        const left = identifyLeft(deviceId) > 0
        setLit((v) => (left ? !v : null))
        if (!left) clearInterval(id)
      }, BLINK_MS)
    }
    start()
    const off = onIdentifyChange(start)
    return () => {
      off()
      clearInterval(id)
      setLit(null)
    }
  }, [deviceId])
  return lit
}

/**
 * Kendi görünümü olan cihazın ön ya da arka paneli (packages/devices/<slug>; Rio3224-D, D2, D3, splitter). Görünüm
 * `deviceViews`'ten, ayarların okunması `deviceModels`'ten gelir. Kabloları panel tutar; cihaz yalnız
 * fişleri çizer ve tıklamayı bildirir. Ayarı olan cihazın (D2, D3: gain, +48V, HPF, SETUP…) ayarları
 * projenin `deviceState`'inde saklanır; gain, +48V ve HPF CL5'le aynı tutulur (AudioHost). Mixer'ın
 * ağındaki her Rio LED'lerinde sinyali gösterir.
 */
export default function RioTab({ ws, device, selected, onJack, rear = false }: { ws: Workspace; device: Device; selected: string | null; onJack: (jackId: string) => void; rear?: boolean }) {
  const update = usePanel((s) => s.update)
  const onNet = networkBoxes(ws, (id) => deviceOn(ws, id)).get(device.id)
  const levels = useLevels(onNet)
  const blink = useIdentify(device.id)
  const only = useSyncExternalStore(onRemoteOnly, () => remoteOnly(device.id))
  const jacks: Record<string, JackState> = {}
  for (const j of deviceType(device.type).jacks) {
    const other = otherEnd(ws, device, j)
    jacks[j.id] = other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }
  }
  const settings = deviceModel(device.type)?.settings
  const saved = ws.deviceState?.[device.id]
  const state = useMemo(() => settings?.parse(saved), [settings, saved])
  const views = deviceViews(device.type)
  if (!views) return null
  const View = rear ? views.RearView : views.View
  if (!View) return null
  // on a Dante mixer's network the mixer sends its head amps: D2 HA READ ONLY, D3 leaves REFRESH's mute (their manuals)
  const mixer = ws.devices.some((d) => (device.type === RACK_TYPE ? d.type === 'pm7' : DANTE_MIXERS.has(d.type)) && deviceOn(ws, d.id))
  const common = { label: device.label, jacks, selected, onJack, levels, synced: !!onNet && mixer, remoteOnly: only }
  const view = settings ? <View {...common} state={state} onStateChange={(s: unknown) => update(ws.id, (w) => setDeviceState(w, device.id, s))} /> : <View {...common} />
  return <LedForce value={blink}>{view}</LedForce>
}
