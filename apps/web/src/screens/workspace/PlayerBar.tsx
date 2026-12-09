import { formatTime, pause, play, rioMeters, seekBy, seekTo, setLoop, stop, trackInputs, transport } from '@audiovibe/engine'
import { useEffect, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { listenOf, setHear, type Hear } from '../../domain/listen'
import type { Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { Segmented } from '../../ui/Segmented'

const SKIP = 10
/** Meter refresh, ms; the meters show −60…0 dBFS. */
const METER_MS = 100
const METER_FLOOR = -60
/** Red from here (the Rio's PEAK LED, −3 dBFS). */
const METER_PEAK = -3

/** One small meter per track: the level at the Rio input it plays into (nothing when the mixer does not hear it). */
function TrackMeters({ count }: { count: number }) {
  const { t } = useTranslation()
  const [levels, setLevels] = useState<number[]>([])
  useEffect(() => {
    const id = setInterval(() => {
      const rio = rioMeters.getState().levels
      setLevels(trackInputs().map((input) => (input ? (rio[input - 1] ?? -Infinity) : -Infinity)))
    }, METER_MS)
    return () => clearInterval(id)
  }, [])
  return (
    <div role="img" aria-label={t('player.meters')} className="flex h-7 items-end gap-px">
      {Array.from({ length: count }, (_, i) => {
        const l = levels[i] ?? -Infinity
        const h = Number.isFinite(l) ? Math.max(0, Math.min(1, (l - METER_FLOOR) / -METER_FLOOR)) : 0
        return (
          <div key={i} className="relative h-full w-1.5 overflow-hidden rounded-[1px] bg-hover">
            <div className="absolute inset-x-0 bottom-0" style={{ height: `${h * 100}%`, background: l >= METER_PEAK ? 'var(--led-err)' : 'var(--led-ok)' }} />
          </div>
        )
      })}
    </div>
  )
}
const ICONS = {
  start: 'M6 5h3v14H6zM20 5v14L10 12z',
  back: 'M12 5v14L3 12zM21 5v14l-9-7z',
  play: 'M7 4v16l13-8z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  stop: 'M6 6h12v12H6z',
  forward: 'M3 5v14l9-7zM12 5v14l9-7z',
}

function IconButton({ label, d, onClick, disabled }: { label: string; d: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className="grid size-9 place-items-center rounded-md text-ink hover:bg-hover disabled:opacity-40">
      <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden="true"><path d={d} /></svg>
    </button>
  )
}

/** "Sitenin sesleri" seçiliyken üst şerit: kaynak (26 kanal ölçeri), oynatıcı ve bilgisayarın hoparlöründen ne dinleneceği. */
export function PlayerBar({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const tr = useStore(transport)
  const ready = tr.status === 'ready'
  const hear = listenOf(ws).hear
  const onSeek = (e: PointerEvent<HTMLDivElement>) => {
    if (!ready) return
    const r = e.currentTarget.getBoundingClientRect()
    seekTo(((e.clientX - r.left) / r.width) * tr.duration)
  }
  const status = tr.status === 'loading' ? t('player.loading', { loaded: tr.loaded, total: tr.total }) : tr.status === 'error' ? t('player.error') : null
  return (
    <div role="region" aria-label={t('player.bar')} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-card px-4 py-2.5">
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 24 24" className="size-5 fill-current text-ink" aria-hidden="true"><path d="M9 3v11.6A3.5 3.5 0 1 0 11 18V8h6V3z" /></svg>
        <span className="text-sm font-semibold">{t('player.bar')}</span>
        <TrackMeters count={tr.total || 26} />
      </div>
      <div className="flex items-center">
        <IconButton label={t('player.start')} d={ICONS.start} onClick={() => seekTo(0)} disabled={!ready} />
        <IconButton label={t('player.back')} d={ICONS.back} onClick={() => seekBy(-SKIP)} disabled={!ready} />
        <IconButton label={tr.playing ? t('player.pause') : t('player.play')} d={tr.playing ? ICONS.pause : ICONS.play} onClick={() => (tr.playing ? pause() : play())} />
        <IconButton label={t('player.stop')} d={ICONS.stop} onClick={stop} disabled={!ready} />
        <IconButton label={t('player.forward')} d={ICONS.forward} onClick={() => seekBy(SKIP)} disabled={!ready} />
        <button type="button" aria-pressed={tr.loop} onClick={() => setLoop(!tr.loop)}
          className={`ml-1 rounded-md px-2 py-1 text-xs font-semibold ${tr.loop ? 'bg-accent text-accent-ink' : 'text-ink-soft hover:bg-hover'}`}>{t('player.loop')}</button>
      </div>
      <div className="flex min-w-40 flex-1 items-center gap-2">
        <span className="font-mono text-xs tabular-nums text-muted">{formatTime(tr.position)}</span>
        <div role="slider" aria-label={t('player.position')} aria-valuemin={0} aria-valuemax={Math.round(tr.duration)} aria-valuenow={Math.round(tr.position)}
          onPointerDown={onSeek} className={`h-1.5 flex-1 overflow-hidden rounded-full bg-hover ${ready ? 'cursor-pointer' : 'opacity-50'}`}>
          <div className="h-full bg-ink-soft" style={{ width: `${tr.duration ? (tr.position / tr.duration) * 100 : 0}%` }} />
        </div>
        <span className="font-mono text-xs tabular-nums text-muted">{formatTime(tr.duration)}</span>
        {status && <span className="text-xs text-muted">{status}</span>}
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted">{t('player.hear')}</span>
        <Segmented<Hear> label={t('player.hear')} value={hear} onPick={(h) => update(ws.id, (w) => setHear(w, h))}
          options={[{ value: 'phones', text: t('player.phones') }, { value: 'stage', text: t('player.stage') }]} />
      </div>
    </div>
  )
}
