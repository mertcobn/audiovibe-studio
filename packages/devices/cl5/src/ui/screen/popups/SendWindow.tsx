// MIX SEND / MATRIX SEND window: the sends of eight channels to one destination (RM p38-39).

import { stripChannels } from '../../../model/banks'
import { editLinkedSends, isFixedDest, isMatrixDest, isStereoDest, sendDestId, sendPan, sendSlot, setAllSendPoint, stepDest } from '../../../model/buses'
import { FADER_TOP_STEP, formatPan, PAN_LIMIT } from '../../../model/fader'
import { MIX_COUNT } from '../../../model/ids'
import { centralogicStrips } from '../../../model/surface'
import { useStore } from '../../store'
import { knobAngle } from '../../params'
import { SEND_GROUP_COLORS, sendValue } from '../../labels'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { GrayCircle, ScreenButton, ScreenKnob } from '../widgets'
import { ChannelHead } from './GainPatchWindow'
import { Window } from './Window'

/** Knob color of a destination: the SELECTED CHANNEL send knob group (pink, blue, cyan, purple). */
function destColor(dest: number) {
  const k = dest < 16 ? dest : dest - 16
  return SEND_GROUP_COLORS[Math.floor(k / 4)]
}

/** Channels of the eight columns: the Centralogic OVERVIEW bank (both sides of a stereo pair). */
function sendColumns(): string[][] {
  return centralogicStrips(useStore.getState().surface.centralogic.overviewBank).map(stripChannels)
}

function Column({ ids, dest, col }: { ids: string[]; dest: number; col: number }) {
  const c = useStore((s) => s.console)
  useKnobFocusSubscription()
  const id = ids[0]
  const slot = id === undefined ? undefined : sendSlot(id, dest)
  if (id === undefined || slot === undefined) return <div className="snd-col blank" />
  const send = c.channels[id].sends[slot]
  const fixed = isFixedDest(c.buses, dest)
  const stereo = isStereoDest(c.buses, dest)
  // Both buses of a STEREO pair move together (RM p223)
  const edit = (fn: (s: typeof send) => void) =>
    useStore.getState().editConsole((x) => {
      for (const i of ids) editLinkedSends(x, i, dest, fn)
    })
  const color = destColor(dest)
  return (
    <div className="snd-col">
      <ChannelHead id={id} />
      <div className="snd-btns">
        {!fixed && (
          <ScreenButton variant="on" on={send.pre} className="snd-btn" onPress={() => edit((s) => void (s.pre = !s.pre))}>
            PRE
          </ScreenButton>
        )}
        <ScreenButton variant="on" on={send.on} className="snd-btn" onPress={() => edit((s) => void (s.on = !s.on))}>
          ON
        </ScreenButton>
      </div>
      <div className="snd-knob">
        {stereo && !fixed && (
          <ScreenKnob color={color} size={34} angle={knobAngle(sendPan(c, id, dest), -PAN_LIMIT, PAN_LIMIT)} value={formatPan(sendPan(c, id, dest))} caption="PAN" {...knobFocus('snd:pan', `pan@${col}`)} />
        )}
      </div>
      <div className="snd-knob">
        {fixed ? (
          <GrayCircle size={40} />
        ) : (
          <ScreenKnob
            color={color}
            size={40}
            angle={knobAngle(send.level, 0, FADER_TOP_STEP)}
            value={sendValue(send.level)}
            caption="LEVEL"
            dim={!send.on}
            darkScale={!send.pre}
            {...knobFocus('snd:level', `level@${col}`)}
          />
        )}
      </div>
    </div>
  )
}

export function SendWindow() {
  const popup = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  useStore((s) => s.surface.centralogic.overviewBank)
  if (popup?.kind !== 'SEND') return null
  const { dest } = popup
  const matrix = isMatrixDest(dest)
  const destId = sendDestId(dest)
  const title = matrix ? `MATRIX SEND [to MATRIX${dest - MIX_COUNT + 1}]` : `MIX SEND [to MIX ${dest + 1}]`
  const setDest = (d: number) => {
    const st = useStore.getState()
    st.editPopup((p) => void (p.kind === 'SEND' && (p.dest = d)))
    // in SENDS ON FADER mode the window selects the send-destination bus (RM p39 NOTE)
    if (st.surface.sof.active) st.sofSelect(d)
  }
  const allPoint = (pre: boolean) => useStore.getState().editConsole((x) => setAllSendPoint(x, dest, pre))
  const fixed = isFixedDest(c.buses, dest)
  return (
    <Window
      title={title}
      titleExtra={
        !fixed && (
          <div className="snd-all">
            <button type="button" className="win-tool" onClick={() => allPoint(true)}>
              ALL PRE
            </button>
            <button type="button" className="win-tool" onClick={() => allPoint(false)}>
              ALL POST
            </button>
          </div>
        )
      }
      tabs={[{ label: '8ch', on: true, onPress: () => {} }]}
    >
      <div className="snd-dest">
        <span className="snd-sendto">↑SEND TO</span>
        <button type="button" className="snd-arrow" onClick={() => setDest(stepDest(dest, -1))}>
          ←
        </button>
        <div className={`snd-dest-ind bg-${c.channels[destId].color}`}>
          <div>{destId}</div>
          <div>{c.channels[destId].name}</div>
        </div>
        <button type="button" className="snd-arrow" onClick={() => setDest(stepDest(dest, 1))}>
          →
        </button>
      </div>
      <div className="snd-cols">
        {sendColumns().map((ids, i) => (
          <Column key={i} ids={ids} dest={dest} col={i} />
        ))}
      </div>
    </Window>
  )
}
