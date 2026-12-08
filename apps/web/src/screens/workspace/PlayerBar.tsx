import { formatTime, pause, play, seekBy, seekTo, setLoop, stop, transport } from '@audiovibe/engine'
import type { PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { listenOf, setHear, type Hear } from '../../domain/listen'
import type { Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { Segmented } from '../../ui/Segmented'

const SKIP = 10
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

/** "Sitenin sesleri" seçiliyken alt çubuk: oynatıcı ve bilgisayarın hoparlöründen ne dinleneceği. */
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
    <div role="region" aria-label={t('player.bar')} className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-3 py-2">
      <div className="flex items-center">
        <IconButton label={t('player.start')} d={ICONS.start} onClick={() => seekTo(0)} disabled={!ready} />
        <IconButton label={t('player.back')} d={ICONS.back} onClick={() => seekBy(-SKIP)} disabled={!ready} />
        <IconButton label={tr.playing ? t('player.pause') : t('player.play')} d={tr.playing ? ICONS.pause : ICONS.play} onClick={() => (tr.playing ? pause() : play())} />
        <IconButton label={t('player.stop')} d={ICONS.stop} onClick={stop} disabled={!ready} />
        <IconButton label={t('player.forward')} d={ICONS.forward} onClick={() => seekBy(SKIP)} disabled={!ready} />
        <button type="button" aria-pressed={tr.loop} onClick={() => setLoop(!tr.loop)}
          className={`ml-1 rounded-md px-2 py-1 text-xs font-semibold ${tr.loop ? 'bg-accent text-accent-ink' : 'text-ink-soft hover:bg-hover'}`}>{t('player.loop')}</button>
      </div>
      <span className="w-12 text-right font-mono text-xs tabular-nums text-muted">{formatTime(tr.position)}</span>
      <div role="slider" aria-label={t('player.position')} aria-valuemin={0} aria-valuemax={Math.round(tr.duration)} aria-valuenow={Math.round(tr.position)}
        onPointerDown={onSeek} className={`h-2 min-w-32 flex-1 overflow-hidden rounded-full bg-hover ${ready ? 'cursor-pointer' : 'opacity-50'}`}>
        <div className="h-full bg-accent" style={{ width: `${tr.duration ? (tr.position / tr.duration) * 100 : 0}%` }} />
      </div>
      <span className="w-12 font-mono text-xs tabular-nums text-muted">{formatTime(tr.duration)}</span>
      {status && <span className="text-xs text-muted">{status}</span>}
      <div className="ml-auto flex items-center gap-2 text-sm">
        <span className="text-muted">{t('player.hear')}</span>
        <Segmented<Hear> label={t('player.hear')} value={hear} onPick={(h) => update(ws.id, (w) => setHear(w, h))}
          options={[{ value: 'phones', text: t('player.phones') }, { value: 'stage', text: t('player.stage') }]} />
      </div>
    </div>
  )
}
