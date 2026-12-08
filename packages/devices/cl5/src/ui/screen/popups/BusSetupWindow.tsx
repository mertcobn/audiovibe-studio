// BUS SETUP window: SIGNAL TYPE, bus type / pre-fader send point and PAN LINK per bus pair (RM p223).

import { destPair, isMatrixDest, surroundOf, setPairStereo, setPairType, togglePanLink, type MixBusType } from '../../../model/buses'
import { MIX_COUNT } from '../../../model/ids'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'
import { ScreenButton } from '../widgets'
import { Window } from './Window'

type BS = Extract<Popup, { kind: 'BUS_SETUP' }>

/** First destination of each row: MIX 1/2 … 15/16, or MIX 17/18 … 23/24 and MATRIX 1/2 … 7/8. */
function rowDests(tab: 0 | 1): number[] {
  return Array.from({ length: 8 }, (_, i) => (tab === 0 ? i * 2 : i < 4 ? 16 + i * 2 : MIX_COUNT + (i - 4) * 2))
}

/** Row colors follow the SELECTED CHANNEL send knob groups (RM p223 screenshot). */
const ROW_COLORS = ['pink', 'pink', 'blue', 'blue', 'cyan', 'cyan', 'purple', 'purple']

const TYPES: { type: MixBusType; label: string }[] = [
  { type: 'VARI_PRE_EQ', label: 'VARI\n[PRE EQ]' },
  { type: 'VARI_PRE_FADER', label: 'VARI\n[PRE FADER]' },
  { type: 'FIXED', label: 'FIXED' },
]

function Row({ dest, color }: { dest: number; color: string }) {
  const pair = useStore((s) => destPair(s.console.buses, dest))
  const { editConsole } = useStore.getState()
  const matrix = isMatrixDest(dest)
  const n = matrix ? dest - MIX_COUNT + 1 : dest + 1
  return (
    <div className={`bs-row bs-${color}`}>
      <div className="bs-name">
        {matrix ? 'MATRIX' : 'MIX'} {n}/{n + 1}
      </div>
      <div className="bs-pair">
        <ScreenButton variant="on" on={pair.stereo} onPress={() => editConsole((c) => setPairStereo(c, dest, true))}>
          STEREO
        </ScreenButton>
        <ScreenButton variant="on" on={!pair.stereo} onPress={() => editConsole((c) => setPairStereo(c, dest, false))}>
          MONOx2
        </ScreenButton>
      </div>
      <div className="bs-types">
        {TYPES.filter((t) => !matrix || t.type !== 'FIXED').map((t) => (
          <ScreenButton key={t.type} variant="on" on={pair.type === t.type} onPress={() => editConsole((c) => setPairType(c.buses, dest, t.type))}>
            {t.label}
          </ScreenButton>
        ))}
      </div>
      <div className="bs-link">
        {/* PAN LINK appears for STEREO + VARI pairs (RM p224) */}
        {pair.stereo && pair.type !== 'FIXED' && (
          <ScreenButton variant="on" on={pair.panLink} onPress={() => editConsole((c) => togglePanLink(c.buses, dest))}>
            PAN LINK
          </ScreenButton>
        )}
      </div>
    </div>
  )
}

export function BusSetupWindow() {
  const popup = useStore((s) => s.surface.popup) as BS
  const buses = useStore((s) => s.console.buses)
  const sr = surroundOf(buses)
  const setTab = (tab: 0 | 1) => useStore.getState().editPopup((p) => p.kind === 'BUS_SETUP' && void (p.tab = tab))
  return (
    <Window
      title="BUS SETUP"
      blue
      tabs={[
        { label: 'MIX1-16', on: popup.tab === 0, onPress: () => setTab(0) },
        { label: 'MIX17-24/MATRIX', on: popup.tab === 1, onPress: () => setTab(1) },
      ]}
    >
      <div className="bs">
        <div className="bs-sub">{popup.tab === 0 ? 'MIX BUS 1-16 SETUP' : 'MIX BUS 17-24 / MATRIX BUS SETUP'}</div>
        <div className="bs-head">
          <span className="bs-h-name" />
          <span className="bs-h-pair">SIGNAL TYPE</span>
          <span className="bs-h-types">
            <small>FOR INPUT CHANNELS</small>
            PRE FADER SEND POINT / BUS TYPE
          </span>
          <span className="bs-h-link">PAN LINK</span>
        </div>
        {/* Surround mode: MIX1-6 are the surround bus (RM p188 screenshot) */}
        {popup.tab === 0 && sr.on && (
          <div className="bs-sr">
            <span>SURROUND MODE</span>
            {sr.assign.map((a, i) => (
              <span key={i} className="bs-srcell">
                MIX{i + 1}
                <b>{a}</b>
              </span>
            ))}
          </div>
        )}
        {rowDests(popup.tab)
          .map((d, i) => [d, i])
          .filter(([d]) => !(popup.tab === 0 && sr.on && d < 6))
          .map(([d, i]) => (
            <Row key={d} dest={d} color={ROW_COLORS[i]} />
          ))}
      </div>
    </Window>
  )
}
