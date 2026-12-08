import { RioView, type RioJack } from '@audiovibe/rio3224d'
import { parseRio3224D2State, Rio3224D2View, type Rio3224D2State } from '@audiovibe/rio3224d2'
import { rioMeters, rioOutMeters } from '@audiovibe/engine'
import { useEffect, useMemo, useState } from 'react'
import { mixerRio } from '../../domain/listen'
import { deviceType } from '../../domain/catalog'
import { setDeviceState, type Device, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { endLabel, otherEnd } from './JackBoard'
import { rioLevels } from './rioSync'

/** LED refresh, ms. */
const LED_MS = 100

/** The Rio's LEDs: the mixer's Rio shows the engine's input meters and the mixer's output jack meters. */
function useLevels(on: boolean): Record<string, number> | undefined {
  const [levels, setLevels] = useState<Record<string, number>>()
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setLevels(rioLevels(rioMeters.getState().levels, rioOutMeters.getState().levels)), LED_MS)
    return () => {
      clearInterval(id)
      setLevels(undefined)
    }
  }, [on])
  return levels
}

/**
 * Rio'nun kendi görünümü (packages/devices/rio3224d, rio3224d2). Kabloları panel tutar; Rio yalnız
 * fişleri çizer ve tıklamayı bildirir. D2'nin ayarları (gain, +48V, HPF, SETUP…) projenin
 * `deviceState`'inde saklanır; gain, +48V ve HPF CL5'le aynı tutulur (AudioHost). Mixer'ın Rio'su
 * LED'lerinde sinyali gösterir.
 */
export default function RioTab({ ws, device, selected, onJack }: { ws: Workspace; device: Device; selected: string | null; onJack: (jackId: string) => void }) {
  const update = usePanel((s) => s.update)
  const levels = useLevels(mixerRio(ws)?.id === device.id)
  const jacks: Record<string, RioJack> = {}
  for (const j of deviceType(device.type).jacks) {
    const other = otherEnd(ws, device, j)
    jacks[j.id] = other ? { plugged: true, to: endLabel(ws, other) } : { plugged: false }
  }
  const saved = ws.deviceState?.[device.id]
  const state = useMemo(() => parseRio3224D2State(saved), [saved])
  if (device.type === 'rio3224d2') {
    const save = (s: Rio3224D2State) => update(ws.id, (w) => setDeviceState(w, device.id, s))
    return <Rio3224D2View label={device.label} jacks={jacks} selected={selected} onJack={onJack} state={state} onStateChange={save} levels={levels} />
  }
  return <RioView label={device.label} jacks={jacks} selected={selected} onJack={onJack} levels={levels} />
}
