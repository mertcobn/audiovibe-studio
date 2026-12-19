// The RECORDER screen's 2-track recorder (RM p.201): records what STEREO plays into the browser's memory
// and plays a take back. The view drives this store; the audio engine registers the backend while the
// DM7 plays (audio/engine.ts), so the console's view never loads the audio code.

import { createStore } from 'zustand/vanilla'

export interface Take { name: string; url: string; seconds: number }
export interface RecorderBackend {
  start(): void
  stop(): Promise<{ url: string; seconds: number } | null>
  play(url: string): void
  pause(): void
}

export const dm7Recorder = createStore<{ mode: 'stop' | 'rec' | 'play'; takes: Take[]; playing: number }>(() => ({ mode: 'stop', takes: [], playing: -1 }))

let backend: RecorderBackend | null = null
export function setRecorderBackend(b: RecorderBackend | null): void {
  backend = b
}

export function recRecord(): void {
  if (!backend || dm7Recorder.getState().mode !== 'stop') return
  backend.start()
  dm7Recorder.setState({ mode: 'rec' })
}

export async function recStop(): Promise<void> {
  const st = dm7Recorder.getState()
  if (st.mode === 'rec' && backend) {
    dm7Recorder.setState({ mode: 'stop' })
    const r = await backend.stop()
    if (r) {
      const takes = dm7Recorder.getState().takes
      dm7Recorder.setState({ takes: [...takes, { name: `REC${String(takes.length + 1).padStart(3, '0')}`, ...r }] })
    }
  } else if (st.mode === 'play') {
    backend?.pause()
    dm7Recorder.setState({ mode: 'stop', playing: -1 })
  }
}

export function recPlay(k: number): void {
  const t = dm7Recorder.getState().takes[k]
  if (!t || !backend || dm7Recorder.getState().mode === 'rec') return
  backend.play(t.url)
  dm7Recorder.setState({ mode: 'play', playing: k })
}

/** Playback reached the end. */
export function recEnded(): void {
  dm7Recorder.setState({ mode: 'stop', playing: -1 })
}
