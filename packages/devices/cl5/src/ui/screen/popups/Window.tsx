// Popup window chrome: title bar with close (X) button, optional bottom tabs (OM p19).

import type { ReactNode } from 'react'
import { useStore } from '../../store'

export function Window(props: { title: string; children: ReactNode; tabs?: { label: string; on: boolean; onPress: () => void }[]; titleExtra?: ReactNode; blue?: boolean; yellow?: boolean; className?: string }) {
  return (
    <div className={`window ${props.blue ? 'window-blue' : ''} ${props.yellow ? 'window-yellow' : ''} ${props.className ?? ''}`}>
      <div className="win-title">
        <span>{props.title}</span>
        {props.titleExtra}
        <button type="button" className="win-close" onClick={() => useStore.getState().closePopup()}>
          ✕
        </button>
      </div>
      <div className="win-body">{props.children}</div>
      {props.tabs && (
        <div className="win-tabs" data-pages="window">
          {props.tabs.map((t) => (
            <button key={t.label} type="button" className={`win-tab ${t.on ? 'on' : ''}`} onClick={t.onPress}>
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Scrolling category list with ↑/↓ buttons; the selected item sits on the 4th row (RM p18 screenshot). */
export function CategoryList(props: { items: ReactNode[]; selected: number; onSelect: (i: number) => void }) {
  const ROWS = 7
  const CENTER = 3
  const rows = Array.from({ length: ROWS }, (_, r) => props.selected - CENTER + r)
  return (
    <div className="cat-list">
      <div className="cat-rows">
        {rows.map((i, r) => (
          <div key={r} className={`cat-row ${i === props.selected ? 'on' : ''}`} onClick={() => i >= 0 && i < props.items.length && props.onSelect(i)}>
            {i >= 0 && i < props.items.length ? props.items[i] : ''}
          </div>
        ))}
      </div>
      <div className="cat-arrows">
        <button type="button" onClick={() => props.onSelect(Math.max(0, props.selected - 1))}>
          ▲
        </button>
        <button type="button" onClick={() => props.onSelect(Math.min(props.items.length - 1, props.selected + 1))}>
          ▼
        </button>
      </div>
    </div>
  )
}

/** Port/channel select button: two text lines, small third line, and a black info bar below. */
export function PortButton(props: { top: string; bottom: string; sub?: string; info?: string; on?: boolean; onPress?: () => void; disabled?: boolean }) {
  return (
    <div className="port-cell">
      <button type="button" className={`port-btn ${props.on ? 'on' : ''}`} onClick={props.onPress} disabled={props.disabled}>
        <span className="pb-top">{props.top}</span>
        <span className="pb-bottom">{props.bottom}</span>
        {props.sub !== undefined && <span className="pb-sub">{props.sub}</span>}
      </button>
      <div className="port-info">{props.info}</div>
    </div>
  )
}

/** Confirmation dialog box with OK / CANCEL (OM p19). */
export function ConfirmDialog(props: { title?: string; message: string; onOk: () => void; onCancel: () => void }) {
  return (
    <div className="dialog-shade">
      <div className="dialog">
        <div className="dialog-title">{props.title ?? 'CONFIRMATION'}</div>
        <div className="dialog-msg">{props.message}</div>
        <div className="dialog-btns">
          <button type="button" className="dialog-btn" onClick={props.onOk}>
            OK
          </button>
          <button type="button" className="dialog-btn" onClick={props.onCancel}>
            CANCEL
          </button>
        </div>
      </div>
    </div>
  )
}
