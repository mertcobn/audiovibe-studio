// SELECTED CHANNEL VIEW screen (RM p7-11, OM p20-21).
// Field positions follow the screenshot on OM p20.

import { OverIndicator } from './OverIndicator'
import { editLinkedSends, sendPan, sendRole } from '../../model/buses'
import { SendKnob } from './SendKnob'
import { openSendWindow, openToStereoWindow } from './popups/sendActions'
import { openInsertWindow } from './popups/insertChannels'
import { insertOutSource, portOfSource } from '../../model/insert'
import { portName } from '../../model/patch'
import { channelKind, isInput } from '../../model/ids'
import { formatPan, formatStep, FADER_TOP_STEP, PAN_LIMIT } from '../../model/fader'
import { centralogicStrips, sendKnobIndices, sendLabel } from '../../model/surface'
import { stripChannels } from '../../model/banks'
import { useStore } from '../store'
import { formatFreq, HA_GAIN_MAX, HA_GAIN_MIN, knobAngle, sendIndexFor, type ParamKey } from '../params'
import { headAmpOf } from '../../model/headamp'
import { EqGraph, Field, GrayCircle, Indicator, ScreenButton, ScreenKnob } from './widgets'
import { patchLabel, SEND_GROUP_COLORS } from '../labels'
import { ChannelNameCell } from './ChannelNameCell'
import { EqKnobs } from './EqKnobs'
import { safeStatus, safeUnitOf } from '../../model/recallSafe'
import { delayUnitLabel, formatDelay } from '../../model/delay'
import { LrMonoField } from './LrMono'
import { openChannelLibrary } from './popups/libraryActions'
import { dynParamPos, dynParams, formatDynParam, PARAM_CAPTION, thresholdMin } from '../../model/dynamics'
import { openDynWindow, openEqWindow, withPartner } from './popups/procChannels'
import { DynMeter } from './DynMeter'
import { ScvSurround } from './SurroundParts'
import { surroundOf } from '../../model/buses'
import { onLamp, pressChannelOn, toggleMuteSafe } from '../../model/groups'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'
import { faderTurn } from './monitorUi'
import { knobWithHeldKey } from '../userKeys'


export function SelectedChannelView() {
  const selected = useStore((s) => s.surface.selected)
  const sendBank = useStore((s) => s.surface.sendBank)
  const c = useStore((s) => s.console)
  const surface = useStore((s) => s.surface)
  const { editSurface, editChannels } = useStore.getState()
  const ch = c.channels[selected]
  const ha = headAmpOf(c, selected)
  const input = isInput(selected)
  const kind = channelKind(selected)
  const ids = withPartner(selected) // L and R of a stereo channel are edited together (RM p6)

  useKnobFocusSubscription()
  // the fader on the screen follows TOUCH AND TURN once touched (RM p11)
  const faderFocus = knobFocus('scv:fader', 'scv:fader', undefined, (d, fine) => toggle((x) => void (x.fader = faderTurn(x.fader, d, fine))))
  const toggle = (fn: (x: typeof ch) => void) => editChannels(ids, fn)
  const safeUnit = safeUnitOf(selected)
  const scale = c.setup.delayScale
  const sendIdx = sendKnobIndices(sendBank)
  const surround = sendBank === 0 && input && surroundOf(c.buses).on
  const rowChannels = centralogicStrips(surface.centralogic.overviewBank)

  return (
    <div className="scv">
      {/* SEND field (RM p7) */}
      <Field style={{ left: 4, top: 4, width: 220, height: 584 }} className="scv-send">
        <div className="tabs">
          <ScreenButton variant="tab" on={sendBank === 0} onPress={() => editSurface((s) => void (s.sendBank = 0))}>
            MIX1-16
          </ScreenButton>
          <ScreenButton variant="tab" on={sendBank === 1} onPress={() => editSurface((s) => void (s.sendBank = 1))}>
            MIX17-24
            <br />
            /MATRIX
          </ScreenButton>
          {/* LIBRARY opens the channel library (RM p48, p57) */}
          <ScreenButton variant="tab" onPress={openChannelLibrary}>
            LIBRARY
          </ScreenButton>
        </div>
        <div className="send-grid">
          {/* Surround mode: the MIX1-6 sends make way for the surround pan (RM p44) */}
          {surround && <ScvSurround id={selected} />}
          {Array.from({ length: 8 }, (_, row) => surround && row < 3 ? null : (
            <div key={row} className={`send-row ${row % 2 === 1 ? 'group-end' : ''}`}>
              {[0, 1].map((side) => {
                const k = row * 2 + side
                const idx = sendIdx[k]
                const si = sendIndexFor(selected, idx)
                const send = si === undefined ? undefined : ch.sends[si]
                const role = sendRole(c.buses, idx)
                const color = SEND_GROUP_COLORS[Math.floor(k / 4)]
                return (
                  <div key={side} className={`send-cell ${side ? 'right' : 'left'}`}>
                    {send ? (
                      <>
                        <div className="send-top">
                          {role === 'pan' ? <span className="send-pan">{kind === 'stin' && ch.panMode === 'balance' ? 'BAL' : 'PAN'}</span> : <span className="pre-ind">{send.pre && role === 'level' ? 'PRE' : ''}</span>}
                          <span className="send-num">{sendLabel(idx).replace(/^\D+/, '')}{role === 'pan' && '-'}</span>
                        </div>
                        <div className="send-mid">
                          {/* FIXED bus: no ON; STEREO pair: one ON, on the right, for the two buses (RM p7) */}
                          {role === 'level' ? (
                            <ScreenButton
                              variant="on"
                              on={send.on}
                              onPress={() =>
                                useStore.getState().editConsole((x) => {
                                  for (const id of ids) editLinkedSends(x, id, idx, (s) => void (s.on = !send.on))
                                })
                              }
                            >
                              ON
                            </ScreenButton>
                          ) : (
                            <span className="send-no-on" />
                          )}
                          <SendKnob
                            color={color}
                            send={send}
                            pan={sendPan(c, selected, idx)}
                            role={role}
                            // Opens the SEND 8ch window (RM p7); SET NOMINAL VALUE / SET DEFAULT VALUE held:
                            // the send to nominal / default instead (RM p202)
                            onPress={() => {
                              if (!knobWithHeldKey(ids, `${role === 'pan' ? 'sendpan' : 'send'}:${si}` as ParamKey)) openSendWindow(idx)
                            }}
                          />
                        </div>
                        <div className="send-name">{c.channels[sendTargetId(idx)]?.name}</div>
                      </>
                    ) : (
                      <div className="send-empty">
                        <GrayCircle />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </Field>

      {/* GAIN/PATCH field (RM p8) */}
      <Field title={ha ? 'A.GAIN' : 'PATCH'} style={{ left: 228, top: 4, width: 134, height: 82 }}>
        <div className="gain-field">
          {ha ? (
            // Pressing the GAIN knob opens the GAIN/PATCH 1ch window (RM p8)
            <ScreenKnob color="white" angle={knobAngle(ha.gain, HA_GAIN_MIN, HA_GAIN_MAX)} value={ha.gain} onPress={() => useStore.getState().openPopup({ kind: 'GAIN_PATCH', tab: '1ch', param: 'analog' })} />
          ) : (
            <GrayCircle />
          )}
          <div className="patch-btn">
            <ScreenButton popup onPress={() => useStore.getState().openPopup({ kind: 'PATCH_NAME', channel: selected, tab: 'patch', category: -1 })}>
              {patchLabel(c, selected)}
              <br />
              ----
            </ScreenButton>
          </div>
        </div>
        <div className="gain-status">
          {ha && (
            <>
              <span className={ha.phantom ? 'lit' : ''}>+48V</span>
              <span className={ha.hpf ? 'lit' : ''}>HPF</span>
              <span>D.GAIN {ch.digitalGain.toFixed(1)}</span>
            </>
          )}
        </div>
        <span className="field-ind">
          <OverIndicator id={selected}>OVER</OverIndicator>
        </span>
      </Field>

      {/* PAN/BALANCE field (RM p8) */}
      <Field title={kind === 'mono' || kind === 'mix' || (kind === 'stin' && ch.panMode === 'pan') ? 'PAN' : 'BAL'} style={{ left: 228, top: 90, width: 134, height: 80 }}>
        <div className="pan-field">
          {kind === 'matrix' || kind === 'monobus' ? (
            <GrayCircle />
          ) : (
            <ScreenKnob color="red" angle={knobAngle(ch.pan, -PAN_LIMIT, PAN_LIMIT)} value={formatPan(ch.pan)} onPress={() => openToStereoWindow()} />
          )}
          {(kind === 'mono' || kind === 'stin') && ch.lcr ? (
            // LCR mode: one switch for the STEREO and MONO sends (RM p35)
            <div className="st-mono">
              <ScreenButton variant="plain" on={ch.lcrOn} onPress={() => toggle((x) => void (x.lcrOn = !x.lcrOn))}>
                LCR
              </ScreenButton>
            </div>
          ) : (input || kind === 'mix') && (
            <div className="st-mono">
              <ScreenButton variant="red" on={ch.toStereo} onPress={() => toggle((x) => void (x.toStereo = !x.toStereo))}>
                ST
              </ScreenButton>
              <ScreenButton variant="red" on={ch.toMono} onPress={() => toggle((x) => void (x.toMono = !x.toMono))}>
                MONO
              </ScreenButton>
            </div>
          )}
        </div>
      </Field>

      {/* DYNAMICS 1 / 2 fields (RM p10) */}
      {[0, 1].map((d) => {
        const shown = d === 0 || input
        const dyn = ch.dynamics[d]
        // Parameter read-outs of the current type (RM p10); the meter moves with the sound (RM p13)
        const params = dynParams(dyn.type).filter((p) => p !== 'threshold')
        return (
          <Field
            key={d}
            title={`DYNAMICS ${d + 1}`}
            style={{ left: 366, top: d === 0 ? 4 : 90, width: 316, height: d === 0 ? 82 : 80 }}
            onOpen={shown ? () => openDynWindow(d as 0 | 1, '1ch') : undefined}
          >
            {shown && (
              <>
                <span className="field-ind" style={{ left: 86 }}>
                  <Indicator>OVER</Indicator>
                </span>
                <div className="dyn-meter-box">
                  <DynMeter id={selected} d={d as 0 | 1} on={dyn.on} threshold={dyn.threshold} line={dyn.type !== 'GATE'} className="dyn-meter" />
                  <span className="dyn-thr-val">{dyn.threshold}dB</span>
                </div>
                <ScreenButton variant="on" on={dyn.on} className="dyn-on" onPress={() => toggle((x) => void (x.dynamics[d].on = !x.dynamics[d].on))}>
                  ON
                </ScreenButton>
                <div className="dyn-knobs">
                  <ScreenKnob color="gray" angle={knobAngle(dyn.threshold, thresholdMin(dyn.type), 0)} value={dyn.threshold} caption="THRESHOLD" />
                  {params.map((p) => (
                    <ScreenKnob key={p} color="white" size={18} angle={-135 + dynParamPos(dyn, p, input, d as 0 | 1) * 270} value={formatDynParam(dyn, p)} caption={PARAM_CAPTION[p]} />
                  ))}
                </div>
              </>
            )}
          </Field>
        )
      })}

      {/* INPUT DELAY field (RM p9) */}
      <Field title="DELAY" style={{ left: 228, top: 174, width: 66, height: 66 }}>
        {input && (
          // Pressing the field opens the INPUT DELAY window (RM p40 step 3)
          <div className="delay-field" onClick={() => useStore.getState().openPopup({ kind: 'INPUT_DELAY', tab: '8ch' })}>
            <span className="sb-popup" />
            <div className={`delay-val ${ch.delay.on ? 'on' : ''}`}>
              {scale.unit === 'ms' ? ch.delay.ms.toFixed(2) : formatDelay(ch.delay.ms, scale)}
              <br />
              <small>{scale.unit === 'ms' ? 'ms' : delayUnitLabel(scale)}</small>
            </div>
            <div className="delay-ms">{scale.unit === 'ms' ? '' : `${ch.delay.ms.toFixed(2)}ms`}</div>
          </div>
        )}
      </Field>

      {/* HPF field (RM p9) */}
      <Field title="HPF" style={{ left: 298, top: 174, width: 124, height: 66 }} onOpen={() => openEqWindow('1ch')}>
        {input ? (
          <div className="hpf-field">
            <ScreenKnob color="green" angle={knobAngle(Math.log(ch.hpf.freq), Math.log(20), Math.log(600))} value={formatFreq(ch.hpf.freq)} />
            <ScreenButton variant="on" on={ch.hpf.on} onPress={() => toggle((x) => void (x.hpf.on = !x.hpf.on))}>
              ON
            </ScreenButton>
          </div>
        ) : (
          <div className="hpf-field">
            <GrayCircle />
          </div>
        )}
      </Field>

      {/* EQ graph field (RM p10) */}
      <Field style={{ left: 426, top: 174, width: 256, height: 92 }} className="eqg-field" onOpen={() => openEqWindow('1ch')}>
        <EqGraph eq={ch.eq} hpf={input ? ch.hpf : undefined} width={250} height={86} labels />
      </Field>

      {/* EQ parameter field (RM p9) */}
      <Field title="EQ" style={{ left: 228, top: 244, width: 194, height: 344 }} onOpen={() => openEqWindow('1ch')}>
        <span className="field-ind" style={{ left: 70 }}>
          <Indicator>OVER</Indicator>
        </span>
        <ScreenButton variant="on" on={ch.eq.on} className="eq-on" onPress={() => toggle((x) => void (x.eq.on = !x.eq.on))}>
          ON
        </ScreenButton>
        <EqKnobs bands={ch.eq.bands} />
      </Field>

      {/* ST IN channels have no insert or direct out (RM p20); the LR-MONO SELECT field takes their place (RM p43) */}
      {kind === 'stin' ? (
        <LrMonoField id={selected} style={{ left: 426, top: 270, width: 112, height: 136 }} />
      ) : (
        <>
          {/* INSERT field (RM p10) */}
          <Field title="INSERT" style={{ left: 426, top: 270, width: 112, height: 76 }}>
            <ScreenButton popup className="ins-popup" onPress={() => openInsertWindow('1ch')} />
            <div className="ins-ports">
              {/* INSERT 1 OUT and IN */}
              <div className="port-box">{portName(portOfSource(c.patch, insertOutSource(selected, 1)))}</div>
              <div className="port-box">{portName(ch.insertIn[0])}</div>
            </div>
            <ScreenButton variant="on" on={ch.insertOn} className="ins-on" onPress={() => toggle((x) => void (x.insertOn = !x.insertOn))}>
              ON
            </ScreenButton>
          </Field>

          {/* DIRECT OUT field (RM p10), input channels only */}
          <Field title={input ? 'DIRECT OUT' : undefined} style={{ left: 426, top: 350, width: 112, height: 56 }}>
            {input && (
              <>
                <ScreenButton popup className="do-popup" onPress={() => openInsertWindow('1ch')} />
                <div className="do-level">{formatStep(ch.directOutLevel)}</div>
                <ScreenButton variant="on" on={ch.directOutOn} className="do-on" onPress={() => toggle((x) => void (x.directOutOn = !x.directOutOn))}>
                  ON
                </ScreenButton>
              </>
            )}
          </Field>
        </>
      )}

      {/* RECALL SAFE field (RM p10) */}
      <Field title="RECALL SAFE" className="rsafe-field" style={{ left: 426, top: 410, width: 112, height: 54 }}>
        <ScreenButton
          popup
          className="do-popup"
          onPress={() => useStore.getState().openPopup({ kind: 'RECALL_SAFE', unit: safeUnit, setBySel: false, global: false })}
        />
        {/* PARTIAL lights only if some of the channel parameters are safe (RM p10) */}
        <div className={`partial ${safeStatus(c.recallSafe, safeUnit) === 'some' ? 'lit' : ''}`}>PARTIAL</div>
        <ScreenButton
          variant="on"
          on={c.recallSafe.channels[safeUnit].safe}
          className="do-on"
          onPress={() => useStore.getState().editConsole((x) => void (x.recallSafe.channels[safeUnit].safe = !x.recallSafe.channels[safeUnit].safe))}
        >
          ON
        </ScreenButton>
      </Field>

      {/* FADER field (RM p11) */}
      <Field title="FADER" style={{ left: 426, top: 468, width: 112, height: 120 }}>
        <div className="fader-field">
          <div className={`mini-fader ${faderFocus.selected ? 'touched' : ''}`} onClick={faderFocus.onPress}>
            {['10', '0', '10', '30', '∞'].map((m, i) => (
              <span key={i} style={{ top: `${i * 24}%` }}>
                {m}
              </span>
            ))}
            <div className="mini-cap" style={{ bottom: `${(ch.fader / FADER_TOP_STEP) * 88}%` }} />
          </div>
          <div className="fader-right">
            <OverIndicator id={selected}>ΣCLIP</OverIndicator>
            <div className="fader-val">{formatStep(ch.fader)}</div>
            <ScreenButton variant="on" on={onLamp(c, selected) !== 'off'} blink={onLamp(c, selected) === 'blink'} className="fader-on" onPress={() => useStore.getState().editConsole((x) => ids.forEach((id) => pressChannelOn(x, id, !!useStore.getState().preview)))}>
              ON
            </ScreenButton>
          </div>
        </div>
      </Field>

      {/* DCA/MUTE field (RM p11) */}
      <DcaMuteField id={selected} />

      {/* Channel select row */}
      <div className="ch-row">
        {rowChannels.map((t, i) => {
          const id = stripChannels(t)[0]
          return <ChannelNameCell key={i} target={t} highlight={id !== undefined && stripChannels(t).includes(selected)} />
        })}
      </div>
    </div>
  )
}

function DcaMuteField({ id }: { id: string }) {
  const ch = useStore((s) => s.console.channels[id])
  const { editChannels } = useStore.getState()
  const tab = useStore((s) => s.surface.dcaMuteTab)
  const groups = useStore((s) => s.console.muteGroups)
  // the selected tab pressed again opens DCA/MUTE GROUP ASSIGN MODE (RM p11 1)
  const setTab = (t: 'dca' | 'mute') =>
    t === tab
      ? useStore.getState().openPopup({ kind: 'GROUP_ASSIGN', tab: t, group: 0, muteSafe: false, nameEdit: false })
      : useStore.getState().editSurface((s) => void (s.dcaMuteTab = t))
  return (
    <Field style={{ left: 542, top: 270, width: 140, height: 318 }} className="dcamute">
      <div className="tabs">
        <ScreenButton variant="tab" on={tab === 'dca'} onPress={() => setTab('dca')}>
          DCA
        </ScreenButton>
        <ScreenButton variant="tab" on={tab === 'mute'} onPress={() => setTab('mute')}>
          MUTE
        </ScreenButton>
      </div>
      <div className="dm-body">
        <div className="dm-indicators">
          {(tab === 'dca' ? ch.mute : ch.dca).map((on, i) => (
            <span key={i} className={`dm-ind ${on ? 'lit' : ''}`}>
              {i + 1}
            </span>
          ))}
        </div>
        {tab === 'dca' ? (
          <div className="dm-grid dca">
            {ch.dca.map((on, i) => (
              <ScreenButton key={i} on={on} variant="plain" className="dm-btn" onPress={() => editChannels([id], (x) => void (x.dca[i] = !x.dca[i]))}>
                {i + 1}
              </ScreenButton>
            ))}
          </div>
        ) : (
          <div className="dm-grid mute">
            {ch.mute.map((on, i) => (
              <ScreenButton key={i} on={on} variant="plain" className={`dm-btn ${on && groups[i].dimmer > -Infinity ? 'dm-dim' : ''}`} onPress={() => editChannels([id], (x) => void (x.mute[i] = !x.mute[i]))}>
                {i + 1}
              </ScreenButton>
            ))}
            <ScreenButton variant="plain" on={ch.muteSafe} className="dm-safe" onPress={() => useStore.getState().editConsole((x) => toggleMuteSafe(x, id))}>
              SAFE
            </ScreenButton>
          </div>
        )}
      </div>
    </Field>
  )
}

/** Channel id of the bus an input-style send index goes to. */
function sendTargetId(idx: number): string {
  const l = sendLabel(idx)
  return l.startsWith('MIX') ? l : `MTRX${l.slice(6)}`
}

