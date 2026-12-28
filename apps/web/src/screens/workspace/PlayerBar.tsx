import { DawStatus } from './DawStatus'
import { formatTime, pause, play, seekBy, seekTo, setLoop, stop, transport } from '@audiovibe/engine'
import { type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { listenOf, mixerPhones, mixerRole, phonesMixer, phonesRio, PHONES_RIOS, setHear, setPhones, soundTogether } from '../../domain/listen'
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

/** "Sitenin sesleri" ya da "Yüklediğim sesler" seçiliyken üst şerit: kaynak (kanal ölçerleri), oynatıcı ve bilgisayarın hoparlöründen ne dinleneceği. */
export function PlayerBar({ ws, onMixer }: { ws: Workspace; onMixer?: (mixerId: string) => void }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const tr = useStore(transport)
  const ready = tr.status === 'ready'
  const hear = listenOf(ws).hear
  // Two mixers: PHONES of FOH or of the monitor console, picked like the stage (Mert, 9 Aralık 2026)
  const roles = ws.devices.filter((d) => mixerRole(ws, d.id))
  const phones = roles.length
    ? roles.map((d) => ({ value: d.id, text: t(`player.${mixerRole(ws, d.id)}`) }))
    : [{ value: 'phones', text: t('player.phones') }]
  // a Rio3224-D3's own PHONES jack (RM p.16, p.27-28)
  const rioPhones = ws.devices.filter((d) => PHONES_RIOS.includes(d.type)).map((d) => ({ value: d.id, text: `${d.label} PHONES` }))
  const hearValue = hear === 'stage' ? 'stage' : (phonesRio(ws) ?? (roles.length ? (phonesMixer(ws) ?? 'phones') : 'phones'))
  const pick = (v: string) => {
    update(ws.id, (w) => (v === 'stage' ? setHear(w, 'stage') : v === 'phones' ? mixerPhones(w) : setPhones(w, v)))
    // CL5 + X32 cannot sound together: FOH / MON brings that console on screen
    if (roles.some((d) => d.id === v) && !soundTogether(ws)) onMixer?.(v)
  }
  const seekAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (r.width > 0) seekTo(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * tr.duration)
  }
  // tıkla ya da sürükle; klavyede oklar 10 sn, Home/End baş ve son
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!ready) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    seekAt(e)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (ready && e.currentTarget.hasPointerCapture?.(e.pointerId)) seekAt(e)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!ready) return
    const to = { ArrowLeft: tr.position - SKIP, ArrowDown: tr.position - SKIP, ArrowRight: tr.position + SKIP, ArrowUp: tr.position + SKIP, Home: 0, End: tr.duration }[e.key]
    if (to === undefined) return
    e.preventDefault()
    seekTo(Math.min(tr.duration, Math.max(0, to)))
  }
  // DAW: the plugin plays live, nothing to start or seek; only where it is heard
  const daw = ws.sources.includes('daw')
  const title = daw ? 'source.daw' : ws.sources.includes('upload') ? 'source.upload' : 'player.bar'
  const status = tr.status === 'loading' ? t('player.loading', { loaded: tr.loaded, total: tr.total }) : tr.status === 'error' ? t('player.error') : null
  return (
    <div role="region" aria-label={t(title)} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-card px-4 py-2.5">
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 24 24" className="size-5 fill-current text-ink" aria-hidden="true"><path d="M9 3v11.6A3.5 3.5 0 1 0 11 18V8h6V3z" /></svg>
        <span className="text-sm font-semibold">{t(title)}</span>
      </div>
      {daw ? <div className="flex flex-1 items-center"><DawStatus /></div> : <>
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
          aria-valuetext={formatTime(tr.position)} tabIndex={ready ? 0 : -1}
          onPointerDown={onDown} onPointerMove={onMove} onKeyDown={onKey} className={`h-1.5 touch-none outline-none focus-visible:ring-2 focus-visible:ring-accent flex-1 overflow-hidden rounded-full bg-hover ${ready ? 'cursor-pointer' : 'opacity-50'}`}>
          <div className="h-full bg-ink-soft" style={{ width: `${tr.duration ? (tr.position / tr.duration) * 100 : 0}%` }} />
        </div>
        <span className="font-mono text-xs tabular-nums text-muted">{formatTime(tr.duration)}</span>
        {status && <span className="text-xs text-muted">{status}</span>}
      </div>
      </>}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted">{t('player.hear')}</span>
        <Segmented<string> label={t('player.hear')} value={hearValue} onPick={pick}
          options={[...phones, ...rioPhones, { value: 'stage', text: t('player.stage') }]} />
      </div>
    </div>
  )
}
