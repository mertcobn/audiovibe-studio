// DCA ROLL-OUT window (RM p69): ROLL-OUT BLOCK, ALIGN and the DCA group buttons.
// Opened with the DCA ROLL-OUT button of DCA/MUTE GROUP ASSIGN MODE (RM p66).

import { DCA_COUNT } from '../../../model/ids'
import { pressRollOut, type RollBlock } from '../../../model/rollOut'
import { useStore } from '../../store'

function edit(fn: (s: ReturnType<typeof useStore.getState>['surface']['rollOut']) => void) {
  useStore.getState().editSurface((s) => fn(s.rollOut))
}

export function RollOutWindow() {
  const r = useStore((s) => s.surface.rollOut)
  const dcas = useStore((s) => s.console.dcas)
  const close = () => useStore.getState().closePopup()
  const block = (b: RollBlock, cls: string) => (
    <button type="button" className={`ro-blk ${cls} ${r.block === b ? 'on' : ''}`} onClick={() => edit((x) => void (x.block = b))}>
      <span className="ro-faders" />
      {b}
    </button>
  )
  return (
    <div className="ga ro">
      <div className="ga-title">
        <span>DCA ROLL-OUT</span>
        <button type="button" className="ga-x" onClick={close}>
          ✕
        </button>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Select block and alignment for DCA ROLL-OUT.
        <br />
        Then press DCA button to ROLL-OUT.
      </div>
      <div className="ro-body">
        <div className="ro-blockbox">
          {/* Top view of the CL5 with its three fader blocks (RM p69 screenshot) */}
          <div className="ro-console">
            {block('A', 'ro-a')}
            {block('B', 'ro-b')}
            {block('C', 'ro-c')}
            <div className="ro-screen" />
            <div className="ro-label">CL5</div>
          </div>
          <div className="ro-align">
            <div className="ro-align-btns">
              {(['left', 'right'] as const).map((a) => (
                <button key={a} type="button" className={`ro-al ${r.align === a ? 'on' : ''}`} onClick={() => edit((x) => void (x.align = a))}>
                  {a.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="ro-align-label">ALIGN</div>
          </div>
          <div className="ro-blocklabel">ROLL-OUT BLOCK</div>
        </div>
        <div className="ro-dcas">
          {Array.from({ length: DCA_COUNT }, (_, g) => (
            <button key={g} type="button" className={`ro-dca ${r.dca === g ? 'on' : ''}`} onClick={() => edit((x) => pressRollOut(x, g))}>
              <small>{`DCA${String(g + 1).padStart(2, ' ')}`}</small>
              {dcas[g].name}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="chs-close ga-close" onClick={close}>
        CLOSE
      </button>
    </div>
  )
}
