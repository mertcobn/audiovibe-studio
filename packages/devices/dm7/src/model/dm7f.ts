// A DM7 settings file on a USB drive (RM p.368: "All internal data can be saved to the USB drive in a single
// operation as a settings file. The extension of the saved file is .dm7f"; names up to 16 characters, comments up to 54).
// Yamaha does not publish the .dm7f layout (binary, read only by the DM7 and DM7 Editor), so a .dm7f written here is
// this site's own: a JSON header naming it, then the console's settings. The DM7 and DM7 Editor will not open it,
// and a .dm7f from a real console is refused with an error instead of being misread.
import { parseDm7State, type Dm7State } from './state'

export const DM7F_FORMAT = 'audiovibe-dm7f'
export const DM7F_VERSION = 1
export const DM7F_NAME_MAX = 16
export const DM7F_COMMENT_MAX = 54

/** The file's bytes as text: header + settings (no saved files, no screen state). */
export function encodeDm7f(s: Dm7State, comment = ''): string {
  const { files: _f, ui: _u, ...data } = s
  return JSON.stringify({ format: DM7F_FORMAT, version: DM7F_VERSION, model: 'DM7', comment: comment.slice(0, DM7F_COMMENT_MAX), data })
}

/** A .dm7f read back: the settings, or null when it is not one of this site's files (a real console's included). */
export function decodeDm7f(text: string): Dm7State | null {
  try {
    const f = JSON.parse(text) as { format?: unknown; data?: unknown }
    if (f.format !== DM7F_FORMAT || !f.data || typeof f.data !== 'object') return null
    return parseDm7State({ ...(f.data as object), files: [] })
  } catch {
    return null
  }
}

/** A file name the console accepts: 16 characters, with the .dm7f extension. */
export const dm7fName = (name: string) => `${name.replace(/[^\w-]/g, '_').slice(0, DM7F_NAME_MAX) || 'DM7'}.dm7f`
