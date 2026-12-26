// Channel Strip section (Block A, Block C), Centralogic section and Master section.
// Layout and key labels: OM p10, p11, p13, p15.

import { gainParam, turnEncoder } from '../userKnobs'
import { bankStrips, masterStripTargets, BLOCK_A_BANKS, BLOCK_C_BANKS, CENTRALOGIC_INPUT_BANKS, CENTRALOGIC_OUTPUT_BANKS, stripChannels, type StripTarget } from '../../model/banks'
import { centralogicStrips, type KnobFunction } from '../../model/surface'
import { rolledStrips, type RollBlock } from '../../model/rollOut'
import { bankSelLink, useStore } from '../store'
import { turnChannels } from '../params'
import { ChannelStrip } from './ChannelStrip'
import { BLOCK_A_X, BLOCK_C_X, CENTRALOGIC_X, dx, dy, knobLean, MASTER_X, STRIP } from './geo'
import { knobInfo } from './knobInfo'
import { Print } from './Print'
import { GeqStrips } from './GeqStrips'
import { Encoder, Key } from './controls'
import { listDriven, turnMultifunction, pressMultifunction } from '../screen/multifunction'

/** Heights of the bank keys beside blocks A and C, in the overhead photo. */
const bankY = (i: number) => 741.4 + i * 33.42

/** GAIN/PAN/ASSIGN knob of a strip; its function follows the block's [GAIN/PAN/ASSIGN] key (OM p11). */
function StripKnob({ target, fn, x }: { target: StripTarget; fn: KnobFunction; x: number }) {
  const ids = stripChannels(target)
  return (
    <Encoder
      y={STRIP.knob}
      cap="dark"
      lean={knobLean(x)}
      onTurn={(d, fine) => {
        if (!ids.length) return
        // ASSIGN: the assignable encoder function of USER SETUP (RM p206-207)
        if (fn === 'assign') return turnEncoder(ids, d, fine)
        turnChannels(ids, fn === 'gain' ? gainParam() : fn, d, fine)
      }}
    />
  )
}

/** Middle of the keys beside blocks A and C, in the overhead photo. */
const BANK_X = { A: 808.5, C: 1715.4 }

function KnobFunctionKey({ block }: { block: 'A' | 'C' }) {
  const x = BANK_X[block]
  const fn = useStore((s) => s.surface.knobFunction[block])
  const next: Record<KnobFunction, KnobFunction> = { gain: 'pan', pan: 'assign', assign: 'gain' }
  return (
    <div className="gpa">
      {(['gain', 'pan', 'assign'] as const).map((f, i) => {
        const y = 579.2 + i * 11.7
        return (
          <div key={f} className="gpa-row">
            <div className={`led-rect ${fn === f ? 'lit' : ''}`} style={{ left: dx(x - 4.6, y), top: dy(y) }} />
            <Print x={dx(x + 4.4, y)} y={dy(y)} s={8.8} a="start">{f.toUpperCase()}</Print>
          </div>
        )
      })}
      <Key led="bank" x={dx(x, 624.6)} y={dy(624.6)} onPress={() => useStore.getState().setKnobFunction(block, next[fn])} />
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
  const x = BANK_X[props.block]
  return (
    <div className="bank-col">
      <KnobFunctionKey block={props.block} />
      <div className="bank-keys">
        {props.banks.map((b, i) => (
          <div key={b.label} className="bank-key">
            <Print x={dx(x - 0.6, bankY(i) - 12.4)} y={dy(bankY(i) - 12.4)} s={9.8}>{b.label}</Print>
            <Key led="bank" x={dx(x, bankY(i))} y={dy(bankY(i))} lit={rolled || props.current === i} onPress={() => !rolled && props.onSelect(i)} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function BlockA() {
  const bank = useStore((s) => s.surface.blockABank)
  const fn = useStore((s) => s.surface.knobFunction.A)
  const sof = useStore((s) => s.surface.sof.dest)
  const c = useStore((s) => s.console)
  const strips = useRolled('A') ?? bankStrips(BLOCK_A_BANKS[bank])
  return (
    <div className="section block">
      <div className="strips">
        {strips.map((t, i) => (
          <ChannelStrip key={i} target={t} x={BLOCK_A_X[i]} knobInfo={knobInfo(c, t, fn, sof)} knob={<StripKnob target={t} fn={fn} x={BLOCK_A_X[i]} />} />
        ))}
      </div>
      <BankColumn block="A" banks={BLOCK_A_BANKS} current={bank} onSelect={(i) => (useStore.getState().editSurface((s) => void (s.blockABank = i)), bankSelLink(bankStrips(BLOCK_A_BANKS[i]), BLOCK_A_BANKS[i].label.startsWith('CUSTOM')))} />
    </div>
  )
}

export function BlockC() {
  const bank = useStore((s) => s.surface.blockCBank)
  const fn = useStore((s) => s.surface.knobFunction.C)
  const sof = useStore((s) => s.surface.sof.dest)
  const c = useStore((s) => s.console)
  const strips = useRolled('C') ?? bankStrips(BLOCK_C_BANKS[bank])
  return (
    <div className="section block">
      <div className="strips">
        {strips.map((t, i) => (
          <ChannelStrip key={i} target={t} x={BLOCK_C_X[i]} knobInfo={knobInfo(c, t, fn, sof)} knob={<StripKnob target={t} fn={fn} x={BLOCK_C_X[i]} />} />
        ))}
      </div>
      <BankColumn block="C" banks={BLOCK_C_BANKS} current={bank} onSelect={(i) => (useStore.getState().editSurface((s) => void (s.blockCBank = i)), bankSelLink(bankStrips(BLOCK_C_BANKS[i]), BLOCK_C_BANKS[i].label.startsWith('CUSTOM')))} />
    </div>
  )
}

/** Master section: STEREO and MONO at Initial Data (OM p15). Knobs follow Block C's [GAIN/PAN/ASSIGN] key on CL5. */
export function MasterSection() {
  const fn = useStore((s) => s.surface.knobFunction.C)
  const sof = useStore((s) => s.surface.sof.dest)
  const c = useStore((s) => s.console)
  return (
    <div className="section block master">
      <div className="strips">
        {masterStripTargets().map((t, i) => (
          <ChannelStrip key={`${i}${t}`} target={t} x={MASTER_X[i]} red knobInfo={knobInfo(c, t, fn, sof)} knob={<StripKnob target={t} fn={fn} x={MASTER_X[i]} />} />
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
  if (geq) return <GeqStrips />
  return (
    <div className="section block centralogic">
      <div className="strips">
        {strips.map((t, i) => (
          <ChannelStrip
            key={i}
            target={t}
            x={CENTRALOGIC_X[i]}
            knob={<Encoder y={STRIP.knob} cap="light" steps={listDriven} lean={knobLean(CENTRALOGIC_X[i])} onTurn={(d, fine) => turnMultifunction(i, d, fine)} onPress={() => pressMultifunction(i)} />}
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
          <Print x={dx(1195, 676.8)} y={dy(676.8)} s={10} w={25}>INPUT</Print>
          <Key led="bank" x={dx(1195.2, 690)} y={dy(690)} lit={cl.mode === 'input'} onPress={() => setMode('input')} width={43} height={28} />
        </div>
        <div className="cl-io-key">
          <Print x={dx(1233.8, 676.8)} y={dy(676.8)} s={10} w={34}>OUTPUT</Print>
          <Key led="bank" x={dx(1234.4, 690)} y={dy(690)} lit={cl.mode === 'output'} onPress={() => setMode('output')} width={43} height={28} />
        </div>
      </div>
      {CENTRALOGIC_INPUT_BANKS.map((b, i) => {
        const st = isLit(i)
        const y = 741.4 + i * 33.4
        // two lines from the first space on: "MIX 9-16", "CUSTOM B1"
        const out = /^(DCA|MIX|CUSTOM) (.+)$/.exec(CENTRALOGIC_OUTPUT_BANKS[i].label)
        return (
          <div key={b.label} className="cl-bank-row">
            <Print x={dx(1199.2, y)} y={dy(y)} s={10} a="end">{b.label}</Print>
            <Key led="bank" x={dx(1214.3, y)} y={dy(y)} lit={st.lit} blink={st.blink} onPress={() => bank(i, false)} onLongPress={() => bank(i, true)} />
            {out ? (
              <>
                <Print x={dx(1229, y)} y={dy(y - 2.6)} s={9.6} a="start">{out[1]}</Print>
                <Print x={dx(1229, y)} y={dy(y + 3.4)} s={9.6} a="start">{out[2]}</Print>
              </>
            ) : (
              <Print x={dx(1229, y)} y={dy(y)} s={9.6} a="start">{CENTRALOGIC_OUTPUT_BANKS[i].label}</Print>
            )}
          </div>
        )
      })}
    </div>
  )
}
