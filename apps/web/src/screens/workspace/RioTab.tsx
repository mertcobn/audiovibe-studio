import { RioView, type RioJack } from '@audiovibe/rio3224d'
import { parseRio3224D2State, Rio3224D2View, type Rio3224D2State } from '@audiovibe/rio3224d2'
import { parseRio3224D3State, Rio3224D3View, type Rio3224D3State } from '@audiovibe/rio3224d3'
import { rioMeters, rioOutMeters } from '@audiovibe/engine'
import { useEffect, useMemo, useState } from 'react'
import { deviceOn } from '../../domain/listen'
import { networkRios } from '../../domain/units'
import { deviceType } from '../../domain/catalog'
import { setDeviceState, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { endLabel, otherEnd } from './JackBoard'
import { rioLevels } from './rioSync'

/** LED refresh, ms. */
const LED_MS = 100

/** The Rio's LEDs: a Rio on the mixer's network shows the engine's input meters and the mixer's output jack meters. */
function useLevels(unit: number | undefined): Record<string, number> | undefined {
  const [levels, setLevels] = useState<Record<string, number>>()
  useEffect(() => {
    if (unit === undefined) return
    const id = setInterval(() => setLevels(rioLevels(rioMeters.getState().inputs, rioOutMeters.getState().jacks, unit)), LED_MS)
    return () => {
      clearInterval(id)
      setLevels(undefined)
    }
  }, [unit])
  return levels
}

/**
 * Rio'nun kendi görünümü (packages/devices/rio3224d, rio3224d2, rio3224d3). Kabloları panel tutar; Rio yalnız
 * fişleri çizer ve tıklamayı bildirir. D2 ve D3'ün ayarları (gain, +48V, HPF, SETUP…) projenin
 * `deviceState`'inde saklanır; gain, +48V ve HPF CL5'le aynı tutulur (AudioHost). Mixer'ın ağındaki her
 * Rio LED'lerinde sinyali gösterir.
 */
export default function RioTab({ ws, device, selected, onJack }: { ws: Workspace; device: Device; selected: string | null; onJack: (jackId: string) => void }) {
  const update = usePanel((s) => s.update)
  const levels = useLevels(networkRios(ws, (id) => deviceOn(ws, id)).find((r) => r.device.id === device.id)?.unit)
  const jacks: Record<string, RioJack> = {}
  for (const j of deviceType(device.type).jacks) {
    const other = otherEnd(ws, device, j)
    jacks[j.id] = other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }
  }
  const saved = ws.deviceState?.[device.id]
  const d2 = useMemo(() => parseRio3224D2State(saved), [saved])
  const d3 = useMemo(() => parseRio3224D3State(saved), [saved])
  const save = (s: Rio3224D2State | Rio3224D3State) => update(ws.id, (w) => setDeviceState(w, device.id, s))
  if (device.type === 'rio3224d2') {
    return <Rio3224D2View label={device.label} jacks={jacks} selected={selected} onJack={onJack} state={d2} onStateChange={save} levels={levels} />
  }
  if (device.type === 'rio3224d3') {
    return <Rio3224D3View label={device.label} jacks={jacks} selected={selected} onJack={onJack} state={d3} onStateChange={save} levels={levels} />
  }
  return <RioView label={device.label} jacks={jacks} selected={selected} onJack={onJack} levels={levels} />
}
