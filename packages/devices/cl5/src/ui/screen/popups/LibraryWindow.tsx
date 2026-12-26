// Library window (OM p23-26 screenshots): numbered list with read-only "R" items and an info
// column, the knob that moves the highlight, STORE / RECALL / CLEAR, the LIBRARY STORE and
// LIBRARY TITLE EDIT keyboard windows and the confirmation dialogs. Output channel library:
// CURRENT TYPE with "CONFLICT" (OM p24-25).

import { useState } from 'react'
import { channelKind } from '../../../model/ids'
import {
  canRecall, clearEntry, dynSlots, entryInfo, isConflict, libOrder, LIB_RANGE, LIB_TITLE, LIB_TITLE_MAX, renameEntry, storeEntry,
  type LibData, type LibEntry, type LibKind,
} from '../../../model/library'
import { activeUser } from '../../../model/userSetup'
import type { LibUi } from '../../../model/surface'
import { useStore } from '../../store'
import { applyKey, type TextEdit } from '../../textEdit'
import { ScreenKnob } from '../widgets'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { Keyboard } from './Keyboard'
import { ConfirmDialog } from './Window'
import { editLib, moveLibSel } from './libraryActions'

const ROWS = 11
/** The highlighted item sits on the 6th row unless the list starts or ends (OM p24-25 screenshots). */
const HIGHLIGHT_ROW = 5

const CURRENT_TYPE: Record<string, string> = { mix: 'MIX', matrix: 'MATRIX', stereo: 'STEREO', monobus: 'MONO' }

export function LibraryWindow(props: {
  kind: LibKind
  ui: LibUi
  /** Channel whose settings STORE takes and whose type RECALL checks. */
  id: string
  d?: 0 | 1
  /** Channels RECALL loads into (a range picked in the 8ch / grid tabs, OM p24). */
  targets: string[]
  /** Store needs a single source channel (OM p25 NOTE). */
  single: boolean
  snapshot: () => LibData[LibKind]
  recall: (e: LibEntry) => void
  /** Replaces the channel-based RECALL check (GEQ library). */
  canRecall?: (e: LibEntry) => boolean
  onClose: () => void
}) {
  const { kind, ui, id } = props
  const lib = useStore((s) => s.console.libraries[kind]) as Record<number, LibEntry>
  useKnobFocusSubscription()
  const [first, last] = LIB_RANGE[kind]
  const reverse = useStore((s) => activeUser(s.console.users).preference.listOrder === 'REVERSE') // RM p196
  const order = libOrder(kind, reverse)
  const top = Math.max(0, Math.min(order.indexOf(ui.sel) - HIGHLIGHT_ROW, order.length - ROWS))
  const sel = lib[ui.sel]
  const { editLibraries } = useStore.getState()
  const recallOk = props.canRecall
    ? !!sel && props.canRecall(sel)
    : canRecall(kind, sel, id, props.d ?? 0) && props.targets.every((t) => canRecall(kind, sel, t, props.d ?? 0))
  const storeOk = props.single && !sel?.readOnly
  const clearOk = !!sel && !sel.readOnly
  const [edit, setEdit] = useState<TextEdit>({ text: '', cursor: 0, sel: null })

  const openKeyboard = (mode: 'store' | 'title', title: string) => {
    setEdit({ text: title, cursor: title.length, sel: null })
    editLib((l) => void (l.keyboard = mode))
  }

  return (
    <div className="lib-shade">
      <div className="lib">
        <div className="lib-title">
          <span>{LIB_TITLE[kind]}</span>
          <button type="button" className="win-close" onClick={props.onClose}>
            ✕
          </button>
        </div>
        <div className="lib-body">
          {kind === 'outputCh' && (
            <div className="lib-current">
              <span>CURRENT TYPE</span>
              <b>{CURRENT_TYPE[channelKind(id)]}</b>
              {isConflict(sel, id) && <em>CONFLICT</em>}
            </div>
          )}
          <div className="lib-list">
            <div className="lib-head">{LIB_TITLE[kind]}</div>
            {Array.from({ length: ROWS }, (_, r) => {
              const n = order[top + r]
              if (n === undefined) return <div key={r} className="lib-row empty" />
              const e = lib[n]
              const hi = n === ui.sel
              return (
                <div key={r} className={`lib-row ${hi ? 'hi' : ''} ${e ? '' : 'free'}`} onClick={() => editLib((l) => void (l.sel = n))}>
                  <span className="lib-num">{String(n).padStart(3, '0')}</span>
                  <span
                    className="lib-name"
                    // Pressing the title of a user item opens LIBRARY TITLE EDIT (OM p26 NOTE)
                    onClick={() => e && !e.readOnly && hi && openKeyboard('title', e.title)}
                  >
                    {e?.title ?? ''}
                    <span className="sb-popup" />
                  </span>
                  <span className="lib-ro">{e?.readOnly ? 'R' : ''}</span>
                  <span className="lib-info">
                    {e ? entryInfo(kind, e) : ''}
                    {e && kind === 'dynamics' && <i className="lib-slots">{dynSlots(e as LibEntry<'dynamics'>)}</i>}
                  </span>
                </div>
              )
            })}
          </div>
          <div className="lib-bottom">
            <ScreenKnob
              color="white"
              size={34}
              angle={-135 + ((ui.sel - first) / (last - first)) * 270}
              value={String(ui.sel).padStart(3, '0')}
              {...knobFocus('lib', 'lib', undefined, (det) => moveLibSel(det))}
            />
            <button type="button" className="lib-btn" disabled={!storeOk} onClick={() => openKeyboard('store', sel?.title ?? '')}>
              STORE
            </button>
            {/* Recall loads the item at once (OM p25 step 6) */}
            <button type="button" className="lib-btn" disabled={!recallOk} onClick={() => sel && useStore.getState().permit((l) => l.libraryList.recall) && props.recall(sel)}>
              RECALL
            </button>
            <button type="button" className="lib-btn small" disabled={!clearOk} onClick={() => editLib((l) => void (l.confirm = 'clear'))}>
              CLEAR
            </button>
          </div>
        </div>
        {ui.keyboard && (
          <div className="lib-kb">
            <div className="lib-kb-title">{ui.keyboard === 'store' ? 'LIBRARY STORE' : 'LIBRARY TITLE EDIT'}</div>
            <div className="lib-kb-row">
              <span className="lib-kb-num">{String(ui.sel).padStart(3, '0')}</span>
              <span className="lib-kb-text">
                {edit.text.slice(0, edit.cursor)}
                <span className="lib-kb-cursor" />
                {edit.text.slice(edit.cursor)}
              </span>
              {ui.keyboard === 'store' ? (
                <button type="button" className="lib-btn" onClick={() => editLib((l) => void (l.confirm = 'store'))}>
                  STORE
                </button>
              ) : (
                <button
                  type="button"
                  className="lib-btn"
                  onClick={() => {
                    editLibraries((ls) => renameEntry(ls, kind, ui.sel, edit.text))
                    editLib((l) => void (l.keyboard = null))
                  }}
                >
                  OK
                </button>
              )}
              <button type="button" className="lib-btn" onClick={() => editLib((l) => void (l.keyboard = null))}>
                CANCEL
              </button>
            </div>
            <Keyboard onKey={(k) => setEdit(applyKey(edit, k, LIB_TITLE_MAX))} onEnter={() => editLib((l) => void (l.confirm = ui.keyboard === 'store' ? 'store' : null))} />
          </div>
        )}
        {ui.confirm === 'store' && (
          // STORE asks for confirmation (OM p25 step 6). TODO(verify): dialog text
          <ConfirmDialog
            title="LIBRARY STORE"
            message={`Store to #${String(ui.sel).padStart(3, '0')}?`}
            onOk={() => {
              editLibraries((ls) => storeEntry(ls, kind, ui.sel, edit.text, props.snapshot()))
              editLib((l) => {
                l.confirm = null
                l.keyboard = null
              })
            }}
            onCancel={() => editLib((l) => void (l.confirm = null))}
          />
        )}
        {ui.confirm === 'clear' && (
          // CLEAR asks for confirmation (OM p26 step 4). TODO(verify): dialog text
          <ConfirmDialog
            title="LIBRARY CLEAR"
            message={`Clear #${String(ui.sel).padStart(3, '0')}?`}
            onOk={() => {
              editLibraries((ls) => clearEntry(ls, kind, ui.sel))
              editLib((l) => void (l.confirm = null))
            }}
            onCancel={() => editLib((l) => void (l.confirm = null))}
          />
        )}
      </div>
    </div>
  )
}
