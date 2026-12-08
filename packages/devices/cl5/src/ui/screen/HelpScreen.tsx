// HELP window (RM p243). It shows a Help file loaded from a USB flash drive; the site loads none
// (CLAUDE.md principle 2: no help texts), so the index and main areas stay empty.
// TODO(verify): the window's look (the manual has no screenshot) and what it shows without a file.

import { useStore } from '../store'

export function HelpScreen() {
  const close = () => useStore.getState().functionButton('HELP')
  return (
    <div className="window window-blue help-win">
      <div className="win-title">
        <span>HELP</span>
        <span className="geq-title-gap" />
        {/* previous chapter, back, forward in the link history (RM p243) */}
        <button type="button" className="win-tool gray" disabled>
          ⏮
        </button>
        <button type="button" className="win-tool gray" disabled>
          ◀
        </button>
        <button type="button" className="win-tool gray" disabled>
          ▶
        </button>
        <button type="button" className="win-close" onClick={close}>
          ✕
        </button>
      </div>
      <div className="help-body">
        {/* multifunction knobs 1-2 scroll the index, 3-8 the main area (RM p243) */}
        <div className="help-index" />
        <div className="help-main" />
      </div>
    </div>
  )
}
