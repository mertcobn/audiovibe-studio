// One channel strip of Block A, Block C, the Centralogic section or the Master section.
// Parts top to bottom: knob, [SEL], [CUE], meter LEDs, [ON], channel name display,
// channel color indicator, fader (OM p11, p13, p15).

import type { ReactNode } from 'react'
import { isDca, type StripTarget } from '../../model/banks'
import { stripLabel } from '../labels'
import { formatStep } from '../../model/fader'
import { isStripSelected, type SurfaceState } from '../../model/surface'
import type { ConsoleState } from '../../model/console'
import { stripChannel, stripCue, stripFader, stripName, stripOn, holdSel, releaseSel, touchStripFader, useStore } from '../store'
import { Fader, Key, StripMeter } from './controls'
import { useStripLed } from '../meters'
import { sofSlot } from '../../model/sendsOnFader'
import { onLamp } from '../../model/groups'
import { cueLamp } from '../../model/monitor'
import { groupOf } from '../../model/chlink'
import { stereoPartner } from '../../model/ids'
import { stripChannels } from '../../model/banks'
import { sendDestId } from '../../model/buses'
import { heldSelLamp } from '../userKeys'

const FADER_HEIGHT = 300

export function ChannelStrip(props: { target: StripTarget; knob: ReactNode; number: string; width: number }) {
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
  const { lit: selLit, blink: linkBlink } = selKey(c, surface, target)
  const led = useStripLed(target)
  // [CUE] blinks while a DCA group the channel belongs to is cued (RM p67)
  const cueBlink = !isDca(target) && !!ch && stripChannels(target).some((id) => cueLamp(c, id) === 'blink')

  return (
    <div className={`strip ${empty ? 'strip-empty' : ''}`} style={{ width: props.width }}>
      <div className="strip-num">{props.number}</div>
      <div className="strip-knob">{props.knob}</div>
      <Key label="SEL" led="sel" lit={selLit} blink={linkBlink} onPress={() => sel(target)} onDown={() => target && holdSel(target)} onUp={() => releaseSel(target)} className="key-sel" />
      <Key label="CUE" led="cue" lit={stripCue(c, target) || cueBlink} blink={cueBlink && !stripCue(c, target)} onPress={() => !empty && toggleStripCue(target)} className="key-cue" />
      <StripMeter levelDb={led} />
      <Key label="ON" led="on" lit={!empty && lamp !== 'off'} blink={lamp === 'blink'} onPress={() => !empty && toggleStripOn(target)} className="key-on" />
      <div className={`name-display ${send?.on ? 'nd-inverse' : ''}`}>
        {!empty && (
          <>
            {send ? (
              // SENDS ON FADER layout: label + send level, name, ⊙destination (RM p40)
              <>
                <div className="nd-label">
                  {stripLabel(target)} <span className="nd-sof-level">{formatStep(fader)}</span>
                </div>
                <div className="nd-name">{stripName(c, target)}</div>
                <div className="nd-value">⊙{c.channels[sendDestId(surface.sof.dest)].name}</div>
              </>
            ) : (
              <>
                <div className="nd-label">{stripLabel(target)}</div>
                <div className="nd-name">{stripName(c, target)}</div>
                <div className="nd-value">{formatStep(fader)}</div>
              </>
            )}
          </>
        )}
      </div>
      <div className={`color-indicator ${empty ? '' : `cc-${color}`}`} />
      <Fader step={fader} height={FADER_HEIGHT} onChange={(v) => !empty && setStripFader(target, v)} onTouch={() => touchStripFader(target)} />
      <div className="strip-num strip-num-bottom">{props.number}</div>
    </div>
  )
}

/** [SEL] LED of a strip: what it shows depends on the open CH JOB window. */
function selKey(c: ConsoleState, surface: SurfaceState, target: StripTarget): { lit: boolean; blink: boolean } {
  const pop = surface.popup
  const ch = stripChannel(c, target)
  if (target === '') return { lit: false, blink: false }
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
