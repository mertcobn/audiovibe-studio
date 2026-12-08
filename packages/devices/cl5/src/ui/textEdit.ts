// Text editing for the keyboard window (OM p21-22).

export interface TextEdit {
  text: string
  /** Cursor position. */
  cursor: number
  /** Selection [start, end) when a range is highlighted. */
  sel: [number, number] | null
}

let clipboard = ''

/** Applies a keyboard window key to the edit state (OM p21-22). */
export function applyKey(e: TextEdit, key: string, max: number): TextEdit {
  const { text, cursor, sel } = e
  const cutSel = () => (sel ? { text: text.slice(0, sel[0]) + text.slice(sel[1]), cursor: sel[0] } : { text, cursor })
  switch (key) {
    case 'COPY':
      if (sel) clipboard = text.slice(sel[0], sel[1])
      return e
    case 'CUT': {
      if (!sel) return e
      clipboard = text.slice(sel[0], sel[1])
      return { ...cutSel(), sel: null }
    }
    case 'PASTE': {
      const b = cutSel()
      const t = (b.text.slice(0, b.cursor) + clipboard + b.text.slice(b.cursor)).slice(0, max)
      return { text: t, cursor: Math.min(t.length, b.cursor + clipboard.length), sel: null }
    }
    case 'CLEAR':
      return { text: '', cursor: 0, sel: null }
    case 'INS':
      if (text.length >= max) return e
      return { text: text.slice(0, cursor) + ' ' + text.slice(cursor), cursor, sel: null }
    case 'DEL':
      if (sel) return { ...cutSel(), sel: null }
      return { text: text.slice(0, cursor) + text.slice(cursor + 1), cursor, sel: null }
    case 'BS':
      if (sel) return { ...cutSel(), sel: null }
      if (cursor === 0) return e
      return { text: text.slice(0, cursor - 1) + text.slice(cursor), cursor: cursor - 1, sel: null }
    case 'LEFT':
      return { text, cursor: Math.max(0, cursor - 1), sel: null }
    case 'RIGHT':
      return { text, cursor: Math.min(text.length, cursor + 1), sel: null }
    default: {
      const ch = key === 'SPACE' ? ' ' : key
      const b = cutSel()
      if (b.text.length >= max) return { ...b, sel: null }
      // A typed character is inserted at the cursor, or replaces the highlighted range (OM p22)
      const t = (b.text.slice(0, b.cursor) + ch + b.text.slice(b.cursor)).slice(0, max)
      return { text: t, cursor: b.cursor + 1, sel: null }
    }
  }
}
