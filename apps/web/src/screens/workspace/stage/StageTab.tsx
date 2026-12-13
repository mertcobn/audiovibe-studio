/**
 * Sahne sekmesi (sade tasarım `docs/superpowers/specs/2026-12-13-sahne-sade-design.md`): üstte ekleme düğmeleri,
 * altta sahnenin üstten planı. Açılınca PA L/R ve Sub L/R yoksa eklenir.
 */
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { rioOutMeters } from '@audiovibe/engine'
import { deviceType } from '../../../domain/catalog'
import { ADDABLE, addStageItem, canAddStage, needsBasics, withBasics } from '../../../domain/stage'
import { hotCables } from '../../../domain/stageSignal'
import type { Workspace } from '../../../domain/workspace'
import { usePanel } from '../../../state/PanelProvider'
import { Button } from '../../../ui/Button'
import { StageView } from './StageView'

export default function StageTab({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const edit = (fn: (w: Workspace) => Workspace) => update(ws.id, fn)
  const missing = needsBasics(ws)

  // PA ve sub hazır gelir (Mert, 13 Aralık 2026)
  useEffect(() => {
    if (missing) update(ws.id, withBasics)
  }, [missing, update, ws.id])

  // sinyali olan kablolar saniyede 10 kez (sekme açıkken)
  const [hot, setHot] = useState<ReadonlySet<string>>(() => new Set())
  const wsRef = useRef(ws)
  wsRef.current = ws
  useEffect(() => {
    let last = ''
    const id = setInterval(() => {
      const next = hotCables(wsRef.current, rioOutMeters.getState().jacks)
      const key = [...next].sort().join('|')
      if (key !== last) {
        last = key
        setHot(next)
      }
    }, 100)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div role="group" aria-label={t('stage.add')} className="flex flex-wrap items-center gap-1.5">
        {ADDABLE.map((k) => {
          const name = deviceType(k).name
          return (
            <Button key={k} className="whitespace-nowrap" aria-label={t('equipment.add', { name })} disabled={!canAddStage(ws, k)}
              onClick={() => edit((w) => addStageItem(w, k))}>+ {name}</Button>
          )
        })}
      </div>
      <div className="min-h-[420px] flex-1 overflow-auto rounded-lg border border-border">
        <StageView ws={ws} hot={hot} edit={edit} />
      </div>
    </div>
  )
}
