// One channel strip of Block A, Block C, the Centralogic section or the Master section.
// Parts top to bottom: knob, [SEL], [CUE], meter LEDs, [ON], channel name display,
// channel color indicator, fader (OM p11, p13, p15).

import type { ReactNode } from 'react'
import { isDca, isMonitor, type StripTarget } from '../../model/banks'
import { stripLabel } from '../labels'
import { formatStep } from '../../model/fader'
import { isStripSelected, type SurfaceState } from '../../model/surface'
import type { ConsoleState } from '../../model/console'
import { stripChannel, stripCue, stripFader, stripName, stripOn, holdSel, releaseSel, touchStripFader, useStore } from '../store'
import { Fader, Key, StripMeter } from './controls'
import { CUE_KEY, ON_KEY, SEL_KEY, STRIP, stripTransform } from './geo'
import type { KnobInfo } from './knobInfo'
import { useGrDb, useStripLed } from '../meters'
import { activeUser } from '../../model/userSetup'
import { sofSlot } from '../../model/sendsOnFader'
import { groupMuted, onLamp } from '../../model/groups'
import { cueLamp } from '../../model/monitor'
import { groupOf } from '../../model/chlink'
import { stereoPartner } from '../../model/ids'
import { stripChannels } from '../../model/banks'
import { sendDestId } from '../../model/buses'
import { heldSelLamp } from '../userKeys'

/** `x`: middle of the strip in the overhead photo (geo.ts). `knobInfo`: the knob's value on the name display. */
export function ChannelStrip(props: { target: StripTarget; knob: ReactNode; x: number; knobInfo?: KnobInfo; red?: boolean }) {
  const { target } = props
  const c = useStore((s) => s.console)
  const surface = useStore((s) => s.surface)
  const { sel, toggleStripCue, toggleStripOn, setStripFader } = useStore.getState()
  const empty = target === ''
  const ch = stripChannel(c, target)
  const color = isDca(target) ? 'yellow' : ch?.color ?? 'off' // TODO(verify): DCA strip color
  // SENDS ON FADER: fader, [ON] and display show the send to the selected bus (OM p30, RM p40)
  const slot = sofSlot(surface.sof, target)
  const send = slot !== undefined && ch ? ch.sends[slot] : undefined
  const fader = send ? send.level : stripFader(c, target)
  const on = send ? send.on : stripOn(c, target)
  // [ON] blinks while a DCA or mute group mutes the channel (RM p69, p72)
  const lamp = send || isDca(target) || !ch ? (on ? 'on' : 'off') : onLamp(c, stripChannels(target)[0])
  // highlighted display (RM p197): the send is off in SENDS ON FADER, a DCA of the channel is off, a mute group mutes it
  const muted = !!ch && groupMuted(c, stripChannels(target)[0]) && !ch.tempUnmute
  const { lit: selLit, blink: linkBlink } = selKey(c, surface, target)
  const led = useStripLed(target)
  // [CUE] blinks while a DCA group the channel belongs to is cued (RM p67)
  const cueBlink = !isDca(target) && !!ch && stripChannels(target).some((id) => cueLamp(c, id) === 'blink')

  const style = useStore((s) => activeUser(s.console.users).preference.nameDisplay)
  const top = send
    ? { label: `⊙${c.channels[sendDestId(surface.sof.dest)].name}`, value: formatStep(fader) }
    : style === 'ENCODER INFO' ? props.knobInfo : undefined

  return (
    <div className={`strip ${empty ? 'strip-empty' : ''}`} style={{ transform: stripTransform(props.x) }}>
      {props.knob}
      <Key label="SEL" led="sel" {...SEL_KEY} lit={selLit} blink={linkBlink} onPress={() => sel(target)} onDown={() => target && holdSel(target)} onUp={() => releaseSel(target)} className="key-sel" />
      <Key label="CUE" led="cue" {...CUE_KEY} lit={stripCue(c, target) || cueBlink} blink={cueBlink && !stripCue(c, target)} onPress={() => !empty && toggleStripCue(target)} className="key-cue" />
      <StripMeter levelDb={led} />
      <Key label="ON" led="on" {...ON_KEY} lit={!empty && lamp !== 'off'} blink={lamp === 'blink'} onPress={() => !empty && toggleStripOn(target)} className="key-on" />
      {/* RM p40: the knob and its value, the name, the channel and the fader's level; highlighted while the send is off or a group mutes the channel */}
      <div className={`name-display ${(send && !send.on) || muted ? 'nd-inverse' : ''}`} style={{ top: STRIP.display }}>
        {!empty && (
          <>
            {top && <><div className="nd-top">{top.label}</div><div className="nd-knob">{top.value}</div></>}
            {style === 'GR METER' && !send && ch && <GrBars id={stripChannels(target)[0]} />}
            <Name text={stripName(c, target)} />
            <Foot label={stripLabel(target)} value={style === 'NAME ONLY' && !send ? '' : formatStep(fader)} />
          </>
        )}
      </div>
      <div className={`color-indicator ${empty ? '' : `cc-${color}`}`} style={{ top: STRIP.color }} />
      <Fader step={fader} x={STRIP.faderX} y={STRIP.fader} height={STRIP.faderH} red={props.red} onChange={(v) => !empty && setStripFader(target, v)} onTouch={() => touchStripFader(target)} />
    </div>
  )
}

/** Width of the display's letters: a long name is written narrower, so eight characters fit. */
const NAME_W = 39
const LETTER_W = 8.1
export function Name({ text }: { text: string }) {
  const k = Math.min(1, NAME_W / (Math.max(1, text.length) * LETTER_W))
  return <div className="nd-name" style={k < 1 ? { transform: `translateX(-50%) scaleX(${k.toFixed(3)})` } : undefined}>{text}</div>
}

/** Bottom line of a name display: the channel, the fader's value. */
function Foot({ label, value }: { label: string; value: string }) {
  return (
    <div className="nd-foot">
      <span className="nd-label">{label}</span>
      <span className="nd-value">{value}</span>
    </div>
  )
}

/** NAME DISPLAY = GR METER: gain reduction of DYNAMICS 1 and 2 (RM p199 PREFERENCE), 0 … 30 dB from the right. TODO(verify) its scale */
function GrBars({ id }: { id: string }) {
  const gr = [useGrDb(id, 0), useGrDb(id, 1)]
  return (
    <div className="nd-gr">
      {gr.map((db, i) => <div key={i}><i style={{ width: `${Math.round((Math.min(30, Math.abs(db)) / 30) * 100)}%` }} /></div>)}
    </div>
  )
}

/** [SEL] LED of a strip: what it shows depends on the open CH JOB window. */
function selKey(c: ConsoleState, surface: SurfaceState, target: StripTarget): { lit: boolean; blink: boolean } {
  const pop = surface.popup
  const ch = stripChannel(c, target)
  if (target === '' || isMonitor(target)) return { lit: false, blink: false }
  // DCA/MUTE GROUP ASSIGN MODE: member channels light (RM p73)
  if (pop?.kind === 'GROUP_ASSIGN') {
    if (!ch) return { lit: false, blink: false }
    const lit = pop.tab === 'dca' ? ch.dca[pop.group] : pop.muteSafe ? ch.muteSafe : ch.mute[pop.group]
    return { lit, blink: false }
  }
  // RECALL SAFE MODE with SET BY SEL: Recall Safe channels light (RM p74)
  if (pop?.kind === 'RECALL_SAFE' && pop.setBySel) return { lit: !isDca(target) && c.recallSafe.channels[target].safe, blink: false }
  // MIX MINUS: the channels taken out light (RM p84)
  if (pop?.kind === 'MIX_MINUS') return { lit: pop.removed.includes(target), blink: false }
  // CH COPY / MOVE / DEFAULT MODE: the picked channels light (RM p84)
  if (pop?.kind === 'CH_SORT') return { lit: pop.source === target || pop.dests.includes(target), blink: false }
  // While a SELECTED CH ASSIGN or SET BY SEL key is held, [SEL] shows each channel's state (RM p200-202)
  const heldLamp = heldSelLamp(c, surface, target)
  if (heldLamp !== undefined) return { lit: heldLamp, blink: false }
  // A DCA strip's [SEL] lights while its group is rolled out (RM p68). TODO(verify) lit or flashing
  if (isDca(target)) return { lit: surface.rollOut.dca === Number(target.slice(3)) - 1, blink: false }
  // SEL keys of the selected channel's link group blink (RM p77 NOTE)
  const g = groupOf(c, surface.selected)
  const blink =
    !!ch && !!g && stripChannels(target).some((id) => id !== surface.selected && stereoPartner(surface.selected) !== id && g.members.includes(id))
  return { lit: blink || isStripSelected(surface, target), blink }
}
