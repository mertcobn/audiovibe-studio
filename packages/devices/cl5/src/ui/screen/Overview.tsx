// OVERVIEW screen: main parameters of the eight Centralogic channels (RM p13-15).
// Row layout follows the screenshot on RM p13.

import { isDca, stripChannels, type StripTarget } from '../../model/banks'
import { ALL_CHANNEL_IDS, channelKind, channelLabel, isInput } from '../../model/ids'
import { formatPan, PAN_LIMIT } from '../../model/fader'
import { centralogicStrips, sendKnobIndices, sendLabel } from '../../model/surface'
import { useStore } from '../store'
import { HA_GAIN_MAX, HA_GAIN_MIN, knobAngle, sendIndexFor } from '../params'
import { headAmpOf } from '../../model/headamp'
import { ChannelNameCell } from './ChannelNameCell'
import { SendKnob } from './SendKnob'
import { editLinkedSends, sendPan, sendRole } from '../../model/buses'
import { openSendWindow, openToStereoWindow } from './popups/sendActions'
import { OverviewSurround } from './SurroundParts'
import { surroundOf } from '../../model/buses'
import { openInsertWindow } from './popups/insertChannels'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'
import { EqGraph, GrayCircle, ScreenButton, ScreenKnob } from './widgets'
import { OverIndicator } from './OverIndicator'
import { LrMonoToggle } from './LrMono'
import { openDynWindow, openEqWindow } from './popups/procChannels'
import { DynMeter } from './DynMeter'

/** Pressing a field of a channel selects it and opens the window. */
function openProc(id: string, open: () => void) {
  useStore.getState().editSurface((s) => void (s.selected = id))
  open()
}
import { patchLabel, SEND_GROUP_COLORS } from '../labels'

/**
 * First press assigns the row to the multifunction knobs. Pressing a row again opens its
 * window: GAIN → GAIN/PATCH 8ch (RM p13), TO ST PAN → TO STEREO/MONO (RM p34),
 * a send → MIX SEND / MATRIX SEND (RM p38).
 */
function focusProps(key: string, col: number) {
  const send = /^send:(\d+)$/.exec(key)
  const again =
    key === 'gain'
      ? () => useStore.getState().openPopup({ kind: 'GAIN_PATCH', tab: '8ch', param: 'analog' })
      : key === 'pan'
        ? () => openToStereoWindow(col)
        : send
          ? () => openSendWindow(Number(send[1]), col)
          : undefined
  return knobFocus(key, `${key}@${col}`, again)
}

/** DCA strip on OVERVIEW: the channel fields are blank and the assigned channels are listed (RM p14, p67). */
function DcaMembers({ g }: { g: number }) {
  const c = useStore((s) => s.console)
  const members = ALL_CHANNEL_IDS.filter((id) => c.channels[id].dca[g])
  // TODO(verify): rows shown at once; RM p67 says the list scrolls when 15 or more channels are assigned
  const ROWS = 14
  return (
    <div className="ov-col ov-dca">
      <div className="ov-dca-title">MEMBERS</div>
      {members.slice(0, ROWS).map((id) => (
        <div key={id} className={`ov-dca-member cn-${c.channels[id].color}`}>
          <span>{channelLabel(id)}</span>
          {c.channels[id].name}
        </div>
      ))}
      {members.length > ROWS && <div className="ov-dca-more">+{members.length - ROWS}</div>}
    </div>
  )
}

function OverviewColumn({ target, col }: { target: StripTarget; col: number }) {
  const c = useStore((s) => s.console)
  useKnobFocusSubscription()
  const sendBank = useStore((s) => s.surface.sendBank)
  const id = stripChannels(target)[0]
  if (isDca(target)) return <DcaMembers g={Number(target.slice(3)) - 1} />
  if (!id) return <div className="ov-col blank" /> // empty strip
  const ch = c.channels[id]
  const ha = headAmpOf(c, id)
  const input = isInput(id)
  const surround = sendBank === 0 && input && surroundOf(c.buses).on
  const kind = channelKind(id)

  return (
    <div className="ov-col">
      <div className="ov-gain">
        {ha ? (
          <>
            <ScreenKnob color="white" size={30} angle={knobAngle(ha.gain, HA_GAIN_MIN, HA_GAIN_MAX)} value={ha.gain} {...focusProps('gain', col)} />
            <div className="ov-ha">
              <span className={`ov-tag ${ha.phantom ? 'lit' : ''}`}>+48V</span>
              <span className={`ov-tag ${ch.phase ? 'lit' : ''}`}>ø</span>
            </div>
          </>
        ) : (
          <div className="ov-patch">{patchLabel(c, id)}</div>
        )}
        {input && (
          <span className="ov-over">
            <OverIndicator id={id}> </OverIndicator>
          </span>
        )}
      </div>
      <div className="ov-insdel">
        {input && <span className={`ov-tag big ${ch.delay.on ? 'lit' : ''}`}>DELAY</span>}
        {/* ST IN: LR-MONO SELECT button in place of INS/D.OUT (RM p43) */}
        {kind === 'stin' && <LrMonoToggle id={id} />}
        {/* Pressing the INSERT/DIRECT OUT field opens its 8ch window (RM p20, p24) */}
        {kind !== 'stin' && (
          <span className="ov-tag stack ov-press">
            <span className={ch.insertOn ? 'lit' : ''} onClick={() => openInsertWindow('ins8')}>
              INS
            </span>
            {kind === 'mono' && (
              <span className={ch.directOutOn ? 'lit' : ''} onClick={() => openInsertWindow('do8')}>
                D.OUT
              </span>
            )}
          </span>
        )}
      </div>
      {/* EQ and DYNAMICS fields open their windows (RM p58, p61). TODO(verify): which tab opens */}
      <div className="ov-eq" onClick={() => openProc(id, () => openEqWindow('8ch'))}>
        <EqGraph eq={ch.eq} hpf={input ? ch.hpf : undefined} width={76} height={32} />
      </div>
      {[0, 1].map((d) => (
        <div key={d} className="ov-dyn" onClick={() => (d === 0 || input) && openProc(id, () => openDynWindow(d as 0 | 1, '8ch'))}>
          {(d === 0 || input) && (
            <>
              <span className="ov-dyn-thr">{ch.dynamics[d].threshold}dB</span>
              <DynMeter id={id} d={d as 0 | 1} on={ch.dynamics[d].on} threshold={ch.dynamics[d].threshold} line={ch.dynamics[d].type !== 'GATE'} className="ov-dyn-meter" />
            </>
          )}
        </div>
      ))}
      <div className="ov-sends">
        {/* Surround mode: the surround graph replaces the MIX1-6 sends (RM p45) */}
        {surround && <OverviewSurround id={id} />}
        {Array.from({ length: 8 }, (_, row) => surround && row < 3 ? null : (
          <div key={row} className={`ov-send-row g${Math.floor(row / 2)}`}>
            {[0, 1].map((side) => {
              const k = row * 2 + side
              const idx = sendKnobIndices(sendBank)[k]
              const si = sendIndexFor(id, idx)
              const send = si === undefined ? undefined : ch.sends[si]
              if (!send) return <div key={side} className="ov-send-empty" />
              // FIXED buses show the SEND ON/OFF button with the bus number instead of the knob on OVERVIEW (RM p15)
              if (sendRole(c.buses, idx) === 'fixed')
                return (
                  <ScreenButton key={side} variant="on" on={send.on} className="ov-send-onoff" onPress={() => useStore.getState().editConsole((x) => {
                    for (const i of stripChannels(target)) editLinkedSends(x, i, idx, (s) => void (s.on = !send.on))
                  })}>
                    {sendLabel(idx).replace(/^\D+/, '')}
                  </ScreenButton>
                )
              return <SendKnob key={side} color={SEND_GROUP_COLORS[Math.floor(k / 4)]} size={24} send={send} pan={sendPan(c, id, idx)} role={sendRole(c.buses, idx)} focus={focusProps(`send:${idx}`, col)} />
            })}
          </div>
        ))}
      </div>
      <div className="ov-tost">
        {kind === 'matrix' || kind === 'monobus' ? (
          <GrayCircle size={26} />
        ) : (
          <ScreenKnob color="red" size={26} angle={knobAngle(ch.pan, -PAN_LIMIT, PAN_LIMIT)} value={formatPan(ch.pan)} {...focusProps('pan', col)} />
        )}
        {(input || kind === 'mix') && (
          <div className="ov-stmono">
            {(kind === 'mono' || kind === 'stin') && ch.lcr ? (
              <span className={`ov-st ${ch.lcrOn ? 'lit' : ''}`}>LCR</span>
            ) : (
              <>
                <span className={`ov-st ${ch.toStereo ? 'lit' : ''}`}>ST</span>
                <span className={`ov-st ${ch.toMono ? 'lit' : ''}`}>MONO</span>
              </>
            )}
          </div>
        )}
      </div>
      {/* Pressing the DCA/MUTE GROUP field opens DCA/MUTE GROUP ASSIGN MODE (RM p65 NOTE) */}
      <div className="ov-dcamute ov-press-field" onClick={() => useStore.getState().openPopup({ kind: 'GROUP_ASSIGN', tab: 'dca', group: 0, muteSafe: false, nameEdit: false })}>
        <div>
          {ch.dca.slice(0, 8).map((on, i) => (
            <span key={i} className={on ? 'lit' : ''}>
              {i + 1}
            </span>
          ))}
        </div>
        <div>
          {ch.dca.slice(8).map((on, i) => (
            <span key={i} className={on ? 'lit' : ''}>
              {(i + 9) % 10}
            </span>
          ))}
        </div>
        {/* Mute groups: red, orange with a dimmer level; S at the right end for mute safe (RM p15, p70) */}
        <div className="mute">
          {ch.mute.map((on, i) => (
            <span key={i} className={on ? (c.muteGroups[i].dimmer > -Infinity ? 'dim' : 'lit') : ''}>
              {i + 1}
            </span>
          ))}
          {ch.muteSafe && <span className="safe">S</span>}
        </div>
      </div>
    </div>
  )
}

/** Pressing the channel number/name field opens PATCH/NAME (RM p17, p27). */
function openPatchName(t: StripTarget) {
  const id = stripChannels(t)[0]
  if (!id) return
  const { sel, openPopup } = useStore.getState()
  sel(t)
  openPopup({ kind: 'PATCH_NAME', channel: id, tab: 'patch', category: -1 })
}

export function Overview() {
  const cl = useStore((s) => s.surface.centralogic)
  const selected = useStore((s) => s.surface.selected)
  const ovStrips = centralogicStrips(cl.overviewBank)
  const faderStrips = centralogicStrips(cl.faderBank)
  const hl = (t: StripTarget) => t !== '' && stripChannels(t).includes(selected)
  return (
    <div className="overview">
      {/* Top row: channels on the multifunction knobs; bottom row: channels on the faders (RM p12) */}
      <div className="ov-names top">
        {ovStrips.map((t, i) => (
          <ChannelNameCell key={i} target={t} highlight={hl(t)} onPress={() => openPatchName(t)} />
        ))}
      </div>
      <div className="ov-cols">
        {ovStrips.map((t, i) => (
          <OverviewColumn key={i} target={t} col={i} />
        ))}
      </div>
      <div className="ov-names bottom">
        {faderStrips.map((t, i) => (
          <ChannelNameCell key={i} target={t} highlight={hl(t)} />
        ))}
      </div>
    </div>
  )
}
