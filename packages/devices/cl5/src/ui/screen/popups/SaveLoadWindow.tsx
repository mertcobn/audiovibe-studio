// SAVE/LOAD window (SETUP screen, RM p211-216), drawn as on the RM p212 screenshot: yellow title,
// PATH and VOLUME NAME/FREE SIZE, the green file list (FILE NAME, COMMENT, READ ONLY, TYPE,
// TIME STAMP) and the buttons below it. The console saves to and loads from a USB flash drive; the
// site has none, so SAVE downloads the whole console as a JSON file and LOAD opens one (CLAUDE.md
// rule 6). SAVE also downloads the console as a CL settings file (.CLF, RM p211) that CL Editor and a
// real console read, and LOAD opens a .CLF: only the values whose place in the file is known travel
// (model/clfConsole.ts, docs/kaynaklar/cl5-clf-bicimi.md). The list shows the files saved or loaded since the page opened. COPY, PASTE, DELETE,
// MAKE DIR and FORMAT work on the drive itself, which the site does not have: they stay dim.
// Load/Save do not work in PREVIEW mode (RM p101).

import { keepReadOnly } from '../../../model/scene'
import { consoleNow } from '../../../model/systemSetup'
import { useRef } from 'react'
import { useStore } from '../../store'
import { useFrontPanel } from '../../frontPanelStore'
import { parseConsole, saveFileName, serializeConsole, withDanteSetup } from '../../../model/saveLoad'
import { Window } from './Window'
import { clfToConsole, consoleToClf, isClf } from '../../../model/clfConsole'
import clfTemplateUrl from '../../../model/clf-fixtures/01-bos.CLF?url'

/** The empty CL Editor file that a saved .CLF starts from (fetched once). */
let clfTemplate: Promise<Uint8Array> | null = null
const getTemplate = () => (clfTemplate ??= fetch(clfTemplateUrl).then(async (r) => new Uint8Array(await r.arrayBuffer())))

const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

interface DriveFile {
  name: string
  stamp: Date
}
/** The "USB flash drive": files saved or loaded since the page opened (newest first). */
const drive: DriveFile[] = []
const ROWS = 14
const two = (n: number) => String(n).padStart(2, '0')
const stampDate = (d: Date) => `${two(d.getMonth() + 1)}/${two(d.getDate())}/${d.getFullYear()}`
const stampTime = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`

export function SaveLoadWindow() {
  const p = useStore((s) => s.surface.popup)
  const preview = useStore((s) => s.preview !== null)
  const input = useRef<HTMLInputElement>(null)
  if (p?.kind !== 'SAVE_LOAD') return null
  const { editPopup, loadConsole } = useStore.getState()
  // factory: on, as lit on the RM p212 screenshot. TODO(verify)
  const withDante = p.withDante ?? true
  const say = (message: string) => editPopup((x) => x.kind === 'SAVE_LOAD' && void (x.message = message))
  const remember = (name: string, stamp: Date) => {
    const at = drive.findIndex((f) => f.name === name)
    if (at >= 0) drive.splice(at, 1)
    drive.unshift({ name, stamp })
  }
  const save = () => {
    const now = consoleNow(useStore.getState().console.system.clock)
    const name = saveFileName(now)
    const clfName = name.replace(/\.json$/, '.CLF')
    const c = useStore.getState().console
    download(new Blob([serializeConsole(c, now, useFrontPanel.getState().panel)], { type: 'application/json' }), name)
    remember(name, now)
    editPopup((x) => x.kind === 'SAVE_LOAD' && void ((x.message = `Saved ${name}`), (x.row = 0)))
    // then the .CLF, listed under the JSON
    void getTemplate()
      .then((t) => {
        download(new Blob([consoleToClf(c, t) as BlobPart], { type: 'application/octet-stream' }), clfName)
        drive.splice(drive[0]?.name === name ? 1 : 0, 0, { name: clfName, stamp: now })
        say(`Saved ${name}, ${clfName}`)
      })
      .catch(() => say(`${clfName} could not be saved`))
  }
  const load = async (file: File | undefined) => {
    // FILE LOAD permissions (RM p195 5): the file holds every type, so each one must be permitted.
    // TODO(verify): whether the console loads the permitted parts of an ALL file
    if (!file || !useStore.getState().permit((l) => Object.values(l.fileLoad).every(Boolean))) return
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (isClf(bytes)) {
      let next
      try {
        next = clfToConsole(useStore.getState().console, bytes)
      } catch {
        return say(`${file.name}: not a CL5 file this site can read`)
      }
      loadConsole(next)
      remember(file.name, new Date(file.lastModified || Date.now()))
      return useStore.getState().openPopup({ kind: 'SAVE_LOAD', message: `Loaded ${file.name}`, withDante, row: 0 })
    }
    const r = parseConsole(new TextDecoder().decode(bytes))
    if (!r.ok) return say(r.error)
    const own = useStore.getState().console
    const next = withDanteSetup(own, r.console, withDante)
    loadConsole({ ...next, scenes: keepReadOnly(own.scenes, next.scenes) })
    useFrontPanel.getState().loadPanel(r.frontPanel)
    remember(file.name, new Date(file.lastModified || Date.now()))
    useStore.getState().openPopup({ kind: 'SAVE_LOAD', message: `Loaded ${file.name}`, withDante, row: 0 })
  }
  const dim = (label: string) => (
    <button type="button" className="sb svl-tool" disabled>
      {label}
    </button>
  )
  return (
    <Window title="SAVE / LOAD" yellow className="svl-win" titleExtra={<span className="svl-tools">{dim('COPY')}{dim('PASTE')}{dim('DELETE')}{dim('MAKE DIR')}</span>}>
      <div className="svl-body">
        <div className="svl-top">
          <button type="button" className="sb svl-up" disabled aria-label="up">
            ↰
          </button>
          <div className="svl-path">
            <span className="svl-cap">PATH</span>
            <span className="svl-pathval">\</span>
          </div>
          <div className="svl-vol">
            <span className="svl-cap">VOLUME NAME</span>
            <span className="svl-volval">AUDIOVIBE</span>
            <span className="svl-cap">FREE SIZE</span>
            <span className="svl-volval">----</span>
          </div>
        </div>
        <div className="svl-list" role="table">
          <div className="svl-row svl-head" role="row">
            <span className="svl-c0" />
            <span className="svl-c1">FILE NAME</span>
            <span className="svl-c2">COMMENT</span>
            <span className="svl-c3">READ<br />ONLY</span>
            <span className="svl-c4">TYPE</span>
            <span className="svl-c5">TIME<br />STAMP</span>
          </div>
          {Array.from({ length: ROWS }, (_, i) => {
            const f = drive[i]
            return (
              <div key={i} role="row" className={`svl-row ${f && p.row === i ? 'sel' : ''}`} onClick={() => f && editPopup((x) => x.kind === 'SAVE_LOAD' && void (x.row = i))}>
                <span className="svl-c0">{f ? '▤' : ''}</span>
                <span className="svl-c1">{f?.name ?? ''}</span>
                <span className="svl-c2" />
                <span className="svl-c3" />
                <span className="svl-c4">{f ? 'ALL' : ''}</span>
                <span className="svl-c5">{f ? <>{stampDate(f.stamp)}<br />{stampTime(f.stamp)}</> : ''}</span>
              </div>
            )
          })}
        </div>
        <div className="svl-bottom">
          <span className="svl-knob" aria-hidden="true" />
          <button type="button" className="sb svl-btn" disabled={preview} onClick={save}>
            SAVE
          </button>
          <button type="button" className="sb svl-btn" disabled={preview} onClick={() => input.current?.click()}>
            LOAD
          </button>
          <button type="button" className={`sb svl-dante ${withDante ? 'on' : ''}`} aria-pressed={withDante} onClick={() => editPopup((x) => x.kind === 'SAVE_LOAD' && void (x.withDante = !withDante))}>
            WITH
            <br />
            DANTE SETUP
            <br />
            AND I/O DEVICE
          </button>
          <span className="svl-gap" />
          <button type="button" className="sb svl-btn" disabled>
            CREATE
            <br />
            USER KEY
          </button>
          <button type="button" className="sb svl-btn" disabled>
            FORMAT
          </button>
          {/* emptied after each pick: the browser reports a file only when the pick changes, so the same file could not be loaded twice */}
          <input
            ref={input}
            type="file"
            accept=".json,application/json,.CLF,.clf"
            hidden
            onChange={(e) => {
              void load(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        {(preview || p.message) && <p className="svl-msg">{preview ? 'Not available in PREVIEW mode.' : p.message}</p>}
      </div>
    </Window>
  )
}
