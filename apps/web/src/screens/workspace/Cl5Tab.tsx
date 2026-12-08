import * as cl5 from '@audiovibe/cl5'
import { useEffect, useRef, useState } from 'react'
import { setDeviceState } from '../../domain/workspace'
import { usePanelStore } from '../../state/PanelProvider'
import { setLiveCl5 } from './cl5Live'

/** Konsoldaki değişiklik en geç bu kadar sonra projeye yazılır; sekme kapanınca hemen. */
export const CL5_SAVE_MS = 1500

/**
 * CL5 konsolu (packages/devices/cl5). Açılınca bu cihazın kaydını yükler, değişince kaydeder,
 * kapanınca son durumu yazar ve sesi susturur. Aynı anda tek CL5 açık olur (konsolun mağazası tek kopya).
 */
export default function Cl5Tab({ wsId, deviceId, initial }: { wsId: string; deviceId: string; initial: unknown }) {
  const store = usePanelStore()
  const first = useRef(initial)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (first.current === undefined) cl5.resetState()
    else cl5.importState(first.current)
    setLiveCl5({ wsId, deviceId })
    cl5.startAudio(`${import.meta.env.BASE_URL}cl5/audio/`)
    setReady(true)

    let timer: ReturnType<typeof setTimeout> | null = null
    const save = () => {
      if (!timer) return
      clearTimeout(timer)
      timer = null
      const s = store.getState()
      // Taslak atıldıysa ya da proje silindiyse yazılacak yer yok.
      if (s.draft?.id !== wsId && !s.workspaces.some((w) => w.id === wsId)) return
      s.update(wsId, (w) => setDeviceState(w, deviceId, cl5.exportState()))
    }
    const off = cl5.onStateChange(() => {
      if (!timer) timer = setTimeout(save, CL5_SAVE_MS)
    })
    return () => {
      off()
      save()
      setLiveCl5(null)
      cl5.suspendAudio()
    }
  }, [store, wsId, deviceId])

  return ready ? <cl5.CL5View /> : null
}
