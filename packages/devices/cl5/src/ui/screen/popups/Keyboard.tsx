// Keyboard window used to enter names (OM p21-22).

import { useState } from 'react'

const ROWS_LOWER = [
  ["'", '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '\\'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
]
// SHIFT LOCK on: uppercase characters and symbols (OM p22). TODO(verify): exact symbol set.
const ROWS_UPPER = [
  ['"', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '|'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '{', '}'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':', '"'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '<', '>', '?'],
]

export function Keyboard(props: { onKey: (key: string) => void; onEnter?: () => void; onTab?: () => void }) {
  const [shift, setShift] = useState(false)
  const rows = shift ? ROWS_UPPER : ROWS_LOWER
  const k = (label: string, key = label, cls = '') => (
    <button key={label + key} type="button" className={`kb-key ${cls}`} onClick={() => props.onKey(key)}>
      {label}
    </button>
  )
  return (
    <div className="keyboard">
      <div className="kb-top">
        <div className="kb-edit">
          {k('COPY', 'COPY', 'wide')}
          {k('CUT', 'CUT', 'wide')}
          {k('PASTE', 'PASTE', 'wide')}
          {k('CLEAR', 'CLEAR', 'wide')}
        </div>
        <div className="kb-insdel">
          {k('INS')}
          {k('DEL')}
        </div>
        {k('BS', 'BS', 'kb-bs')}
      </div>
      <div className="kb-row">{rows[0].map((c) => k(c))}</div>
      <div className="kb-row">
        <button type="button" className="kb-key tab" onClick={() => props.onTab?.()}>
          TAB
        </button>
        {rows[1].map((c) => k(c))}
      </div>
      <div className="kb-row indent">{rows[2].map((c) => k(c))}</div>
      <div className="kb-row">
        <button type="button" className={`kb-key shift ${shift ? 'on' : ''}`} onClick={() => setShift(!shift)}>
          SHIFT LOCK
        </button>
        {rows[3].map((c) => k(c))}
        <button type="button" className="kb-key enter" onClick={() => props.onEnter?.()}>
          ENTER
        </button>
      </div>
      <div className="kb-row last">
        {k('SPACE', 'SPACE', 'space')}
        {k('←', 'LEFT', 'arrow')}
        {k('→', 'RIGHT', 'arrow')}
      </div>
    </div>
  )
}
