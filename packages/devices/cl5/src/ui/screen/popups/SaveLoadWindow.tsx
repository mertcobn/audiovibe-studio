// SAVE/LOAD window (SETUP screen, RM p211-216). The console saves to and loads from a USB flash
// drive; the site has none, so SAVE downloads the whole console as a JSON file and LOAD opens one
// (CLAUDE.md rule 6). Load/Save do not work in PREVIEW mode (RM p101).

import { consoleNow } from '../../../model/systemSetup'
import { useRef } from 'react'
import { useStore } from '../../store'
import { useFrontPanel } from '../../frontPanelStore'
import { parseConsole, saveFileName, serializeConsole } from '../../../model/saveLoad'
import { Window } from './Window'

export function SaveLoadWindow() {
  const p = useStore((s) => s.surface.popup)
  const preview = useStore((s) => s.preview !== null)
  const input = useRef<HTMLInputElement>(null)
  if (p?.kind !== 'SAVE_LOAD') return null
  const { editPopup, loadConsole } = useStore.getState()
  const say = (message: string) => editPopup((x) => x.kind === 'SAVE_LOAD' && void (x.message = message))
  const save = () => {
    const now = consoleNow(useStore.getState().console.system.clock)
    const blob = new Blob([serializeConsole(useStore.getState().console, now, useFrontPanel.getState().panel)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = saveFileName(now)
    a.click()
    URL.revokeObjectURL(url)
    say(`Saved ${a.download}`)
  }
  const load = async (file: File | undefined) => {
    // FILE LOAD permissions (RM p195 5): the file holds every type, so each one must be permitted.
    // TODO(verify): whether the console loads the permitted parts of an ALL file
    if (!file || !useStore.getState().permit((l) => Object.values(l.fileLoad).every(Boolean))) return
    const r = parseConsole(await file.text())
    if (!r.ok) return say(r.error)
    loadConsole(r.console)
    useFrontPanel.getState().loadPanel(r.frontPanel)
    useStore.getState().openPopup({ kind: 'SAVE_LOAD', message: `Loaded ${file.name}` })
  }
  return (
    <Window title="SAVE/LOAD">
      <div className="svl-body">
        <p className="svl-note">The whole console: current scene, scene list, libraries, USER SETUP and setup. The PHONES LEVEL and TALKBACK LEVEL knobs are saved too.</p>
        <div className="svl-btns">
          <button type="button" className="sb svl-btn" disabled={preview} onClick={save}>
            SAVE
          </button>
          <button type="button" className="sb svl-btn" disabled={preview} onClick={() => input.current?.click()}>
            LOAD
          </button>
          {/* emptied after each pick: the browser reports a file only when the pick changes, so the same file could not be loaded twice */}
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              void load(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        {preview && <p className="svl-msg">Not available in PREVIEW mode.</p>}
        {p.message && <p className="svl-msg">{p.message}</p>}
      </div>
    </Window>
  )
}
