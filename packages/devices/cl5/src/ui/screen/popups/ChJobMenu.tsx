// CH JOB menu (RM p65 screenshot): CH ASSIGN (CH LINK, DCA GROUP, MUTE GROUP, RECALL SAFE),
// MIX MINUS and CH SORT (COPY, MOVE, DEFAULT).

import { useStore } from '../../store'
import { createSortSelection, type SortMode } from '../../../model/chsort'
import { safeUnitOf } from '../../../model/recallSafe'
import { isInput } from '../../../model/ids'
import { stripChannels } from '../../../model/banks'

function MenuButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <button type="button" className="cj-btn" onClick={onPress}>
      {label}
      <span className="sb-popup" />
    </button>
  )
}

export function ChJobMenu() {
  const { openPopup, closePopup } = useStore.getState()
  // The selected input channel starts out removed, as when the window is opened with its [SEL]
  // key held (RM p84 step 1). TODO(verify) for the CH JOB route.
  const openMixMinus = () => {
    const unit = safeUnitOf(useStore.getState().surface.selected)
    openPopup({ kind: 'MIX_MINUS', removed: isInput(stripChannels(unit)[0]) ? [unit] : [], dest: null })
  }
  const sort = (mode: SortMode) => () => openPopup({ kind: 'CH_SORT', ...createSortSelection(mode) })
  const assign = (tab: 'dca' | 'mute') => () => openPopup({ kind: 'GROUP_ASSIGN', tab, group: 0, muteSafe: false, nameEdit: false })
  return (
    <div className="cj">
      <div className="cj-title">
        <span>CH JOB</span>
        <button type="button" className="cj-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="cj-box">
        <div className="cj-sub">CH ASSIGN</div>
        <MenuButton label="CH LINK" onPress={() => openPopup({ kind: 'CH_LINK', output: false, set: false, picked: [] })} />
        <hr />
        <MenuButton label="DCA GROUP" onPress={assign('dca')} />
        <MenuButton label="MUTE GROUP" onPress={assign('mute')} />
        <hr />
        <MenuButton label="RECALL SAFE" onPress={() => openPopup({ kind: 'RECALL_SAFE', unit: safeUnitOf(useStore.getState().surface.selected), setBySel: false, global: false })} />
      </div>
      <div className="cj-box">
        <MenuButton label="MIX MINUS" onPress={openMixMinus} />
      </div>
      <div className="cj-box">
        <div className="cj-sub">CH SORT</div>
        <div className="cj-row">
          <MenuButton label="COPY" onPress={sort('copy')} />
          <MenuButton label="MOVE" onPress={sort('move')} />
        </div>
        <MenuButton label="DEFAULT" onPress={sort('default')} />
      </div>
    </div>
  )
}
