// Source player: stands in for the band on stage. Not part of the CL5 (decision in docs/handoff.md).
// Sits under the left grille, styled apart from the console. Only on the CL5's own page: in
// audiovibe studio the panel plays the source (its bottom bar).

import { useState, type PointerEvent } from 'react'
import { useStore } from 'zustand'
import { formatTime, pause, play, seekBy, seekTo, setLoop, stop, transport } from '@audiovibe/engine'
import './sourcePlayer.css'

const SKIP_SECONDS = 10

const ICONS = {
  start: 'M6 5h3v14H6zM20 5v14L10 12z',
  back: 'M12 5v14L3 12zM21 5v14l-9-7z',
  play: 'M7 4v16l13-8z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  stop: 'M6 6h12v12H6z',
  forward: 'M3 5v14l9-7zM12 5v14l9-7z',
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="sp-icon">
      <path d={d} />
    </svg>
  )
}

function Info({ onClose }: { onClose: () => void }) {
  const channels = useStore(transport, (s) => s.channels)
  return (
    <div className="sp-info">
      <button type="button" className="sp-info-close" onClick={onClose}>
        ✕
      </button>
      <div className="sp-info-title">SOURCE PLAYER</div>
      <p>This player is not part of the CL5. It stands in for the band on stage.</p>
      <p>
        The tracks play all the time into the inputs of the virtual Rio3224-D. With the factory patch, Rio inputs 1-{channels.length || 26} reach CH 1-
        {channels.length || 26} through DANTE 1-{channels.length || 26}.
      </p>
      <p>
        Each Rio input has a working head amp. At the factory GAIN (-6 dB) the signal is very low: turn GAIN up to reach a healthy level. Too much gain
        clips the AD converter.
      </p>
      <div className="sp-info-list">
        {channels.map((c) => (
          <div key={c.input}>
            <span className="sp-in">IN {c.input}</span> {c.name}
          </div>
        ))}
      </div>
      <p className="sp-credit">Audio: Cambridge MT multitrack library.</p>
    </div>
  )
}

export function SourcePlayer() {
  const t = useStore(transport)
  const [info, setInfo] = useState(false)
  const ready = t.status === 'ready'
  const progress = t.duration ? t.position / t.duration : 0

  const onSeek = (e: PointerEvent<HTMLDivElement>) => {
    if (!ready) return
    // Ratio of the on-screen box: independent of the console's scale.
    const r = e.currentTarget.getBoundingClientRect()
    seekTo(((e.clientX - r.left) / r.width) * t.duration)
  }

  const status =
    t.status === 'loading' ? `LOADING ${t.loaded}/${t.total}` : t.status === 'error' ? 'AUDIO FAILED TO LOAD' : t.status === 'idle' ? 'LOADING' : ''

  return (
    <div className="source-player">
      {info && <Info onClose={() => setInfo(false)} />}
      <div className="sp-head">
        <span className="sp-title">SOURCE PLAYER</span>
        <span className="sp-status">{status}</span>
        <button type="button" className={`sp-info-btn ${info ? 'on' : ''}`} onClick={() => setInfo(!info)} aria-label="Info">
          i
        </button>
      </div>
      <div className={`sp-bar ${ready ? '' : 'disabled'}`} onPointerDown={onSeek}>
        <div className="sp-bar-fill" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="sp-time">
        <span>{formatTime(t.position)}</span>
        <span>{formatTime(t.duration)}</span>
      </div>
      <div className="sp-buttons">
        <button type="button" onClick={() => seekTo(0)} aria-label="Back to start" disabled={!ready}>
          <Icon d={ICONS.start} />
        </button>
        <button type="button" onClick={() => seekBy(-SKIP_SECONDS)} aria-label="Back 10 seconds" disabled={!ready}>
          <Icon d={ICONS.back} />
        </button>
        <button type="button" className="sp-play" onClick={() => (t.playing ? pause() : play())} aria-label={t.playing ? 'Pause' : 'Play'}>
          <Icon d={t.playing ? ICONS.pause : ICONS.play} />
        </button>
        <button type="button" onClick={stop} aria-label="Stop" disabled={!ready}>
          <Icon d={ICONS.stop} />
        </button>
        <button type="button" onClick={() => seekBy(SKIP_SECONDS)} aria-label="Forward 10 seconds" disabled={!ready}>
          <Icon d={ICONS.forward} />
        </button>
        <button type="button" className={`sp-loop ${t.loop ? 'on' : ''}`} onClick={() => setLoop(!t.loop)}>
          LOOP
        </button>
      </div>
    </div>
  )
}
