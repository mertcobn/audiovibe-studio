// Channel Strip section (Block A, Block C), Centralogic section and Master section.
// Layout and key labels: OM p10, p11, p13, p15.

import { gainParam, turnEncoder } from '../userKnobs'
import { bankStrips, masterStripTargets, BLOCK_A_BANKS, BLOCK_C_BANKS, CENTRALOGIC_INPUT_BANKS, CENTRALOGIC_OUTPUT_BANKS, stripChannels, type StripTarget } from '../../model/banks'
import { centralogicStrips, type KnobFunction } from '../../model/surface'
import { rolledStrips, type RollBlock } from '../../model/rollOut'
import { bankSelLink, stripChannel, useStore } from '../store'
import { HA_GAIN_MAX, HA_GAIN_MIN, knobAngle, turnChannels } from '../params'
import { headAmpOf } from '../../model/headamp'
import { PAN_LIMIT } from '../../model/fader'
import { ChannelStrip } from './ChannelStrip'
import { GeqStrips } from './GeqStrips'
import { Encoder, Key } from './controls'
import { turnMultifunction, pressMultifunction } from '../screen/multifunction'

export const STRIP_W = 50
export const CL_STRIP_W = 84

/** GAIN/PAN/ASSIGN knob of a strip; its function follows the block's [GAIN/PAN/ASSIGN] key (OM p11). */
function StripKnob({ target, fn }: { target: StripTarget; fn: KnobFunction }) {
  const c = useStore((s) => s.console)
  const ch = stripChannel(c, target)
  const ids = stripChannels(target)
  let angle = -135
  const ha = ids[0] ? headAmpOf(c, ids[0]) : undefined
  if (fn === 'gain' && ha) angle = knobAngle(ha.gain, HA_GAIN_MIN, HA_GAIN_MAX)
  if (ch && fn === 'pan') angle = knobAngle(ch.pan, -PAN_LIMIT, PAN_LIMIT)
  return (
    <Encoder
      size={30}
      angle={angle}
      onTurn={(d, fine) => {
        if (!ids.length) return
        // ASSIGN: the assignable encoder function of USER SETUP (RM p206-207)
        if (fn === 'assign') return turnEncoder(ids, d, fine)
        turnChannels(ids, fn === 'gain' ? gainParam() : fn, d, fine)
      }}
    />
  )
}

function KnobFunctionKey({ block }: { block: 'A' | 'C' }) {
  const fn = useStore((s) => s.surface.knobFunction[block])
  const next: Record<KnobFunction, KnobFunction> = { gain: 'pan', pan: 'assign', assign: 'gain' }
  return (
    <div className="gpa">
      {(['gain', 'pan', 'assign'] as const).map((f) => (
        <div key={f} className="gpa-row">
          <div className={`led-rect ${fn === f ? 'lit' : ''}`} />
          <span>{f.toUpperCase()}</span>
        </div>
      ))}
      <Key led="bank" onPress={() => useStore.getState().setKnobFunction(block, next[fn])} width={30} height={22} />
    </div>
  )
}

/**
 * Strips of a block while a DCA group is rolled out to it, else null. Its bank select keys all
 * light and do not change the bank (RM p68 NOTE). TODO(verify) what a press does there.
 */
function useRolled(block: RollBlock) {
  const c = useStore((s) => s.console)
  const r = useStore((s) => s.surface.rollOut)
  return rolledStrips(c, r, block)
}

function BankColumn(props: { banks: { label: string }[]; current: number; onSelect: (i: number) => void; block: 'A' | 'C' }) {
  const rolled = useRolled(props.block) !== null
  return (
    <div className="bank-col">
      <KnobFunctionKey block={props.block} />
      <div className="bank-keys">
        {props.banks.map((b, i) => (
          <div key={b.label} className="bank-key">
            <div className="bank-label">{b.label}</div>
            <Key led="bank" lit={rolled || props.current === i} onPress={() => !rolled && props.onSelect(i)} width={30} height={22} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function BlockA() {
  const bank = useStore((s) => s.surface.blockABank)
  const fn = useStore((s) => s.surface.knobFunction.A)
  useStore((s) => s.console.users)
  const strips = useRolled('A') ?? bankStrips(BLOCK_A_BANKS[bank])
  return (
    <div className="section block">
      <div className="strips">
        {strips.map((t, i) => (
          <ChannelStrip key={i} target={t} width={STRIP_W} number={String(i + 1)} knob={<StripKnob target={t} fn={fn} />} />
        ))}
      </div>
      <BankColumn block="A" banks={BLOCK_A_BANKS} current={bank} onSelect={(i) => (useStore.getState().editSurface((s) => void (s.blockABank = i)), bankSelLink(bankStrips(BLOCK_A_BANKS[i]), BLOCK_A_BANKS[i].label.startsWith('CUSTOM')))} />
    </div>
  )
}

export function BlockC() {
  const bank = useStore((s) => s.surface.blockCBank)
  const fn = useStore((s) => s.surface.knobFunction.C)
  useStore((s) => s.console.users)
  const strips = useRolled('C') ?? bankStrips(BLOCK_C_BANKS[bank])
  return (
    <div className="section block">
      <div className="strips">
        {strips.map((t, i) => (
          <ChannelStrip key={i} target={t} width={STRIP_W} number={String(i + 1)} knob={<StripKnob target={t} fn={fn} />} />
        ))}
      </div>
      <BankColumn block="C" banks={BLOCK_C_BANKS} current={bank} onSelect={(i) => (useStore.getState().editSurface((s) => void (s.blockCBank = i)), bankSelLink(bankStrips(BLOCK_C_BANKS[i]), BLOCK_C_BANKS[i].label.startsWith('CUSTOM')))} />
    </div>
  )
}

/** Master section: STEREO and MONO at Initial Data (OM p15). Knobs follow Block C's [GAIN/PAN/ASSIGN] key on CL5. */
export function MasterSection() {
  const fn = useStore((s) => s.surface.knobFunction.C)
  useStore((s) => s.console.users)
  return (
    <div className="section block master">
      <div className="strips">
        {masterStripTargets().map((t, i) => (
          <ChannelStrip key={`${i}${t}`} target={t} width={STRIP_W} number={'AB'[i]} knob={<StripKnob target={t} fn={fn} />} />
        ))}
      </div>
    </div>
  )
}

export function CentralogicStrips() {
  const cl = useStore((s) => s.surface.centralogic)
  useStore((s) => s.console.users)
  const strips = useRolled('B') ?? centralogicStrips(cl.faderBank)
  // GEQ EDIT FADER ASSIGN takes over the faders and [ON] keys (RM p130)
  const geq = useStore((s) => s.surface.popup?.kind === 'GEQ_EDIT' && s.surface.popup.assign !== null)
  if (geq) return <GeqStrips width={CL_STRIP_W} />
  return (
    <div className="section block centralogic">
      <div className="strips">
        {strips.map((t, i) => (
          <ChannelStrip
            key={i}
            target={t}
            width={CL_STRIP_W}
            number={String(i + 1)}
            knob={<Encoder size={32} onTurn={(d, fine) => turnMultifunction(i, d, fine)} onPress={() => pressMultifunction(i)} />}
          />
        ))}
      </div>
    </div>
  )
}

/** Centralogic Bank Select keys with [INPUT]/[OUTPUT] (OM p13). Hold 2 s to retain (OM p28). */
export function CentralogicBankKeys() {
  const cl = useStore((s) => s.surface.centralogic)
  const { centralogicBank, editSurface } = useStore.getState()
  // Rolled out to the Centralogic section: every bank key lights, the IN/OUT keys do nothing (RM p68 NOTE)
  const rolled = useRolled('B') !== null
  const setMode = (mode: 'input' | 'output') => !rolled && editSurface((s) => void (s.centralogic.mode = mode))
  const bank = (i: number, long: boolean) => !rolled && centralogicBank(i, long)
  const isLit = (key: number) => {
    if (rolled) return { lit: true, blink: false }
    const fader = cl.faderBank.mode === cl.mode && cl.faderBank.key === key
    const ov = cl.overviewBank.mode === cl.mode && cl.overviewBank.key === key
    return { lit: fader || ov, blink: cl.retained && fader }
  }
  return (
    <div className="cl-banks">
      <div className="cl-io">
        <div className="cl-io-key">
          <span>INPUT</span>
          <Key led="bank" lit={cl.mode === 'input'} onPress={() => setMode('input')} width={40} height={26} />
        </div>
        <div className="cl-io-key">
          <span>OUTPUT</span>
          <Key led="bank" lit={cl.mode === 'output'} onPress={() => setMode('output')} width={40} height={26} />
        </div>
      </div>
      {CENTRALOGIC_INPUT_BANKS.map((b, i) => {
        const st = isLit(i)
        return (
          <div key={b.label} className="cl-bank-row">
            <span className={`cl-l ${cl.mode === 'input' ? 'on' : ''}`}>{b.label}</span>
            <Key led="bank" lit={st.lit} blink={st.blink} onPress={() => bank(i, false)} onLongPress={() => bank(i, true)} width={30} height={22} />
            <span className={`cl-r ${cl.mode === 'output' ? 'on' : ''}`}>{CENTRALOGIC_OUTPUT_BANKS[i].label}</span>
          </div>
        )
      })}
    </div>
  )
}
